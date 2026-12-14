// game.js — 晚潮渔灯 Dusk Tide Angler: cast, wait, hook, fight, collect.
// One state machine drives the whole loop; art.js paints, audio.js sings,
// fish-data.js holds every species, spot, bait and upgrade.
'use strict';

const $ = id => document.getElementById(id);
const canvas = $('scene'), ctx = canvas.getContext('2d');
let W = 900, H = 620, DPR = 1;
function resize(){
  const r = canvas.parentElement.getBoundingClientRect();
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = Math.max(560, r.width); H = Math.max(420, r.height);
  canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
}
window.addEventListener('resize', resize);

/* ---------------- save data ---------------- */
const SAVE_KEY = 'dusk-tide-angler-v1';
const todayStr = () => new Date().toISOString().slice(0, 10);
function freshSave(){
  return {
    coins: 60, spot: 'reed', bait: 'worm',
    unlocked: { reed: true }, tiers: { rod: 0, line: 0, lamp: 0 },
    dex: {}, totalCatch: 0, totalEarned: 0, bestValue: 0,
    day: todayStr(), todayCatch: 0, todayEarned: 0, dayLog: [],
    questRound: 1, quests: null, muted: false,
  };
}
let save = freshSave();
try {
  const raw = localStorage.getItem(SAVE_KEY);
  if (raw) save = Object.assign(freshSave(), JSON.parse(raw));
} catch (e) { /* private mode: play unsaved */ }
if (save.day !== todayStr()){
  save.day = todayStr(); save.todayCatch = 0; save.todayEarned = 0;
  save.dayLog = []; save.quests = null;
}
function persist(){ try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

/* ---------------- quests ---------------- */
function makeQuests(round){
  const k = 1 + (round - 1) * 0.6;
  return [
    { id:'any',    text:`钓上 ${Math.round(5 * k)} 条鱼`,        goal:Math.round(5 * k),    have:0, reward:Math.round(70 * k),  done:false },
    { id:'rare',   text:`钓上 ${Math.round(2 * k)} 条珍贵(★★★+)鱼`, goal:Math.round(2 * k), have:0, reward:Math.round(140 * k), done:false },
    { id:'earn',   text:`渔获卖出 ${Math.round(320 * k)} 铜钱`,  goal:Math.round(320 * k),  have:0, reward:Math.round(110 * k), done:false },
  ];
}
if (!save.quests) save.quests = makeQuests(save.questRound);
function questProgress(fish, value){
  let changed = false;
  for (const q of save.quests){
    if (q.done) continue;
    if (q.id === 'any') q.have += 1;
    if (q.id === 'rare' && fish.rarity >= 3) q.have += 1;
    if (q.id === 'earn') q.have += value;
    if (q.have >= q.goal){
      q.done = true; save.coins += q.reward; changed = true;
      toast(`委托完成「${q.text}」 +${q.reward} 铜钱`);
      Sound.quest();
    }
  }
  if (save.quests.every(q => q.done)){
    save.questRound += 1;
    save.quests = makeQuests(save.questRound);
    toast(`新一轮委托来了（第 ${save.questRound} 轮）`);
  }
  return changed;
}

/* ---------------- game state ---------------- */
const G = {
  mode: 'idle',           // idle|charging|flying|waiting|bite|fighting|caught
  t: 0, phase: 0.1,      // time of day 0 sunset .. 0.5 night .. 1 dawn
  power: 0, powerDir: 1,
  bobber: null,           // {x,y,baseY,dip}
  fly: null,              // {x0,y0,x1,y1,t,dur}
  waitT: 0, biteAt: 0, nibbleAt: 0, nibbling: 0,
  target: null,           // {fish, cm, kg, value, x, y, dir}
  biteT: 0, perfect: false,
  fight: null,            // {distance, tension, stamina, runT, running, slackT, strainT, jumpT, jumpY}
  reeling: false, castPose: 0, rodBend: 0,
  particles: [], ripples: [], floaters: [],
  ambient: [], message: '', shake: 0,
};
const PHASE_NAMES = [[0.22, '🌇', '黄昏'], [0.72, '🌙', '夜里'], [1.01, '🌅', '清晨']];
function phaseName(){ return PHASE_NAMES.find(p => G.phase < p[0]) || PHASE_NAMES[0]; }
function isNight(){ return G.phase > 0.3 && G.phase < 0.74; }
function horizonY(){ return H * 0.455; }
function dockY(){ return H * 0.635; }
function anglerX(){ return Math.min(168, W * 0.19); }
function rodTier(){ return upgradeById('rod').tiers[save.tiers.rod]; }
function lineTier(){ return upgradeById('line').tiers[save.tiers.line]; }
function lampTier(){ return upgradeById('lamp').tiers[save.tiers.lamp]; }

for (let i = 0; i < 8; i++){
  G.ambient.push({
    x: Math.random(), depth: 0.18 + Math.random() * 0.68,
    dir: Math.random() < 0.5 ? -1 : 1, speed: 0.012 + Math.random() * 0.02,
    len: 34 + Math.random() * 46, seed: Math.random() * 9,
  });
}

/* ---------------- helpers ---------------- */
let toastTimer = 0;
function toast(text){
  const el = $('toast');
  el.textContent = text; el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
function setHint(html){ $('hint').innerHTML = html; }
function spawnParticles(x, y, n, color, speed, gravity, size){
  for (let i = 0; i < n; i++){
    const a = Math.random() * Math.PI * 2, v = (0.3 + Math.random() * 0.7) * speed;
    G.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.55,
      life: 0.55 + Math.random() * 0.6, t: 0, color, gravity, size: size * (0.6 + Math.random() * 0.8),
    });
  }
}
function splash(x, y, big){
  spawnParticles(x, y, big ? 42 : 20, 'rgba(210,240,250,0.95)', big ? 190 : 120, 520, big ? 3.4 : 2.6);
  G.ripples.push({ x, y, r: 6, max: big ? 130 : 74, t: 0 });
  G.ripples.push({ x, y, r: 2, max: big ? 84 : 48, t: -0.14 });
  Sound.splash(big);
}
function floater(x, y, text, color){
  G.floaters.push({ x, y, text, color: color || '#ffe9a8', t: 0 });
}

/* ---------------- picking a fish ---------------- */
function pickFish(){
  const bait = baitById(save.bait);
  const pool = FISH.filter(f => f.spot === save.spot && (!f.nightOnly || isNight()));
  const boost = bait.rareBoost + (isNight() ? lampTier().nightBoost : 0);
  let total = 0;
  const weights = pool.map(f => {
    const w = RARITY_WEIGHTS[f.rarity] * Math.pow(1 + boost * 0.55, f.rarity - 1);
    total += w; return w;
  });
  let roll = Math.random() * total, fish = pool[0];
  for (let i = 0; i < pool.length; i++){ roll -= weights[i]; if (roll <= 0){ fish = pool[i]; break; } }
  const frac = Math.pow(Math.random(), 1.55);            // big ones are rare
  const cm = Math.round(lerp(fish.sizeCm[0], fish.sizeCm[1], frac));
  const kg = +(cm * fish.kgPerCm * (0.82 + frac * 0.45)).toFixed(2);
  const value = Math.max(2, Math.round(fish.base * (0.55 + frac * 1.25)));
  return { fish, cm, kg, value, frac };
}

/* ---------------- the loop: cast → wait → hook → fight ---------------- */
function startCharge(){
  if (G.mode !== 'idle') return;
  const bait = baitById(save.bait);
  if (bait.price > save.coins){
    save.bait = 'worm'; renderBaits(); persist();
    toast(`${bait.name}买不起了，先用蚯蚓吧`);
  }
  G.mode = 'charging'; G.power = 0; G.powerDir = 1;
  setHint('松开抛竿！<b>蓄力越满抛得越远</b>，远处大鱼多');
}
function castTarget(power){
  const reach = clamp(power * rodTier().power, 0.12, 1.12);
  return {
    x: lerp(W * 0.36, W * 0.95, clamp(reach, 0, 1)),
    y: horizonY() + (H - horizonY()) * lerp(0.52, 0.16, clamp(reach, 0, 1)),
    reach,
  };
}
function releaseCast(){
  if (G.mode !== 'charging') return;
  const bait = baitById(save.bait);
  if (bait.price > 0){ save.coins -= bait.price; renderHud(); persist(); }
  const target = castTarget(G.power);
  const grip = { x: anglerX() + 44, y: dockY() - 118 };
  G.fly = { x0: grip.x + 120, y0: grip.y - 130, x1: target.x, y1: target.y, t: 0, dur: 0.62 + G.power * 0.3, reach: target.reach };
  G.mode = 'flying'; G.castPose = 1;
  Sound.cast();
  setHint('浮漂落水……<b>盯着它</b>');
}
function landBobber(){
  const f = G.fly;
  G.bobber = { x: f.x1, y: f.y1, baseY: f.y1, dip: 0 };
  G.fly = null; G.mode = 'waiting'; G.waitT = 0;
  const bait = baitById(save.bait);
  const farBonus = 1 - clamp(f.reach, 0, 1) * 0.25;
  G.biteAt = (2.6 + Math.random() * 3.6) * farBonus / bait.biteSpeed;
  G.nibbleAt = G.biteAt * (0.35 + Math.random() * 0.3);
  G.target = pickFish();
  G.target.x = f.x1 + (Math.random() < 0.5 ? -1 : 1) * W * 0.24;
  G.target.y = f.y1 + 46 + Math.random() * 40;
  splash(f.x1, f.y1, false);
  setHint('鱼在靠近……浮漂<b>猛地沉下去</b>时立刻点击/按空格提竿！');
}
function startBite(){
  G.mode = 'bite'; G.biteT = 0;
  G.bobber.dip = 16;
  splash(G.bobber.x, G.bobber.y, false);
  Sound.bite();
  setHint('<b>咬钩了！</b>快点击 / 按空格提竿！');
}
function hookFish(){
  if (G.mode !== 'bite') return;
  G.perfect = G.biteT < 0.28;
  const f = G.target.fish;
  G.fight = {
    distance: 62 + G.target.frac * 26 + f.rarity * 3,
    tension: 34, stamina: 100 * f.fight.stamina * (G.perfect ? 0.78 : 1),
    maxStamina: 100 * f.fight.stamina,
    runT: 1.1 + Math.random(), running: false, slackT: 0, strainT: 0,
    jumpT: 0, jumpY: 0, reelSoundT: 0,
  };
  G.mode = 'fighting'; G.reeling = false;
  G.target.x = G.bobber.x; G.target.y = G.bobber.y + 30;
  splash(G.bobber.x, G.bobber.y, true);
  Sound.hook();
  if (G.perfect) floater(G.bobber.x, G.bobber.y - 70, '完美提竿！', '#8fe3cf');
  setHint('<b>按住</b>收线拉近 · 鱼冲刺时<b>松开</b>放线，别让拉力爆红！');
}
function endFight(result){
  const t = G.target;
  G.mode = 'idle'; G.bobber = null; G.fight = null; G.reeling = false;
  if (result === 'snap'){
    Sound.snap(); toast(`线断了！${t.fish.name}带着钩跑了……升级鱼线吧`);
    spawnParticles(t.x, t.y - 10, 16, 'rgba(255,220,160,0.9)', 130, 300, 2.4);
  } else if (result === 'escape'){
    Sound.escape(); toast(`${t.fish.name}挣脱了……松线太久它就跑远了`);
    splash(t.x, t.y - 24, true);
  }
  G.target = null;
  setHint('按住 <b>鼠标 / 空格</b> 蓄力，松开抛竿');
}
function landCatch(){
  const t = G.target, fish = t.fish;
  const bonus = G.perfect ? Math.round(t.value * 0.1) : 0;
  const earned = t.value + bonus;
  const entry = save.dex[fish.id];
  const isNew = !entry;
  const isRecord = entry && t.cm > entry.best;
  save.dex[fish.id] = {
    count: (entry ? entry.count : 0) + 1,
    best: Math.max(entry ? entry.best : 0, t.cm),
  };
  save.coins += earned;
  save.totalCatch += 1; save.totalEarned += earned;
  save.todayCatch += 1; save.todayEarned += earned;
  save.bestValue = Math.max(save.bestValue, earned);
  save.dayLog.unshift({ name: fish.name, cm: t.cm, value: earned, rarity: fish.rarity });
  save.dayLog = save.dayLog.slice(0, 14);
  G.mode = 'caught';
  splash(anglerX() + 90, dockY() + 26, true);
  spawnParticles(anglerX() + 90, dockY() - 60, 30, fish.rarity >= 4 ? '#f2c14e' : '#8fe3cf', 170, 380, 3);
  Sound.catchJingle(fish.rarity);
  setTimeout(() => Sound.coin(), 420);
  questProgress(fish, earned);
  persist(); renderAll();
  showCatchCard(t, earned, bonus, isNew, isRecord);
}
function updateFight(dt){
  const f = G.fight, fish = G.target.fish;
  const strength = fish.fight.strength * (0.75 + G.target.frac * 0.55);
  f.runT -= dt;
  if (f.runT <= 0){
    f.running = !f.running && f.stamina > 6;
    f.runT = f.running ? 0.9 + Math.random() * 1.1 : 1.2 + Math.random() * 1.6;
    if (f.running && Math.random() < 0.55) f.jumpT = 0.001; // leaps while running
  }
  const control = rodTier().control, lineStr = lineTier().strength;
  if (G.reeling){
    const pull = (f.running ? 3.4 : 12) * control * (1.25 - strength * 0.22);
    f.distance -= Math.max(1.2, pull) * dt;
    f.tension += (f.running ? 46 * strength : 17) / lineStr * dt;
    f.stamina -= (f.running ? 3 : 9) * dt;
    f.reelSoundT -= dt;
    if (f.reelSoundT <= 0){ Sound.reelClick(); f.reelSoundT = 0.09; }
  } else {
    f.tension -= 42 * dt;
    if (f.running) f.distance += 11 * strength * dt;
    else f.distance += 1.6 * dt;
    f.stamina -= 1.1 * dt;
  }
  if (f.stamina <= 0){ f.stamina = 0; f.running = false; f.distance -= 16 * dt; }
  f.tension = clamp(f.tension, 0, 118);
  f.distance = clamp(f.distance, -4, 122);
  // danger: line snaps if tension stays maxed; fish escapes if line slack
  if (f.tension >= 100){ f.strainT += dt; if (Math.random() < dt * 6) Sound.strain(); }
  else f.strainT = Math.max(0, f.strainT - dt * 2);
  if (f.tension < 7 && f.distance > 55) f.slackT += dt;
  else f.slackT = Math.max(0, f.slackT - dt * 1.6);
  G.shake = f.tension > 82 ? (f.tension - 82) / 18 * 3.2 : 0;
  // fish position: distance maps onto the water between dock and bobber
  const nearX = anglerX() + 105, farX = Math.max(nearX + 140, G.bobber.x);
  const targetX = lerp(nearX, farX, clamp(f.distance / 100, 0, 1));
  G.target.x = lerp(G.target.x, targetX, Math.min(1, dt * 3.2));
  const depthY = horizonY() + (H - horizonY()) * lerp(0.34, 0.14, clamp(f.distance / 100, 0, 1));
  if (f.jumpT > 0){
    f.jumpT += dt / 0.78;
    f.jumpY = Math.sin(Math.PI * clamp(f.jumpT, 0, 1)) * 92;
    if (f.jumpT >= 1){ f.jumpT = 0; f.jumpY = 0; splash(G.target.x, depthY, true); }
  }
  G.target.y = depthY + 26 - f.jumpY + Math.sin(G.t * 5) * 3;
  if (Math.random() < dt * (f.running ? 9 : 2.5))
    G.ripples.push({ x: G.target.x, y: depthY + 4, r: 4, max: f.running ? 90 : 52, t: 0 });
  if (f.strainT > 0.65) return endFight('snap');
  if (f.slackT > 2.6 || f.distance >= 121) return endFight('escape');
  if (f.distance <= 0) return landCatch();
}

/* ---------------- catch card + help ---------------- */
function showCatchCard(t, earned, bonus, isNew, isRecord){
  const fish = t.fish;
  $('catchCard').innerHTML = `
    ${isNew ? '<div class="new">图鉴新发现！</div>' : isRecord ? '<div class="new" style="background:#c98f1d">新纪录！</div>' : ''}
    <h2>${fish.name}</h2>
    <div class="sub">${fish.en} · ${RARITY_NAMES[fish.rarity]} <span class="stars">${starsHtml(fish.rarity)}</span></div>
    <canvas id="catchCanvas" width="760" height="300"></canvas>
    <div class="stats">
      <div class="stat"><b>${t.cm} cm</b><span>体长</span></div>
      <div class="stat"><b>${t.kg} kg</b><span>重量</span></div>
      <div class="stat"><b>🪙 ${earned}</b><span>卖得铜钱${bonus ? `（含完美+${bonus}）` : ''}</span></div>
      <div class="stat"><b>第 ${save.todayCatch} 条</b><span>今日渔获</span></div>
    </div>
    <p class="desc">${fish.desc}</p>
    <button class="go" id="catchGo">收进鱼篓，继续钓</button>`;
  $('overlay').classList.add('show');
  const c = $('catchCanvas').getContext('2d');
  const grad = c.createLinearGradient(0, 0, 0, 300);
  grad.addColorStop(0, '#2e5a72'); grad.addColorStop(1, '#123049');
  c.fillStyle = grad;
  c.beginPath(); c.roundRect(6, 6, 748, 288, 18); c.fill();
  for (let i = 0; i < 26; i++){
    c.fillStyle = `rgba(200,235,250,${0.12 + (i % 5) * 0.05})`;
    c.beginPath(); c.arc(40 + (i * 67) % 680, 36 + (i * 41) % 230, 2 + (i % 4), 0, 7); c.fill();
  }
  drawFish(c, 380, 152, 430, fish, { wiggle: 0.6 });
  $('catchGo').onclick = () => {
    $('overlay').classList.remove('show');
    G.mode = 'idle'; G.target = null; G.bobber = null; G.fight = null;
    setHint('按住 <b>鼠标 / 空格</b> 蓄力，松开抛竿');
    Sound.ui();
  };
  $('catchGo').focus();
}
function showHelp(){
  $('catchCard').innerHTML = `
    <h2 style="font-size:24px">怎么钓鱼</h2>
    <div class="help" style="text-align:left; margin-top:12px">
      <p>🎣 <b>抛竿</b>：按住鼠标或 <kbd>空格</kbd> 蓄力，松开抛竿。蓄力越满抛得越远，远处大鱼、稀有鱼更多。</p>
      <p>👀 <b>等鱼</b>：看水下鱼影靠近浮漂，浮漂轻点是试探，<b>猛地沉下去</b>并出现「！」就是咬钩，立刻点击/空格提竿，越快越完美。</p>
      <p>💪 <b>溜鱼</b>：按住收线把鱼拉近，拉力条会上涨；鱼冲刺（水花大、拉力猛涨）时松开线。拉力爆红太久会<b>断线</b>，松线太久鱼会<b>跑掉</b>。把距离拉到 0 就上岸！</p>
      <p>🪙 <b>经营</b>：渔获自动卖钱。右侧日志看今日账本与委托，图鉴收集 18 种鱼，渔具铺升级鱼竿/鱼线/渔灯、解锁深潭与月桥，换更好的鱼饵钓传说鱼。</p>
      <p>🌙 <b>昼夜</b>：黄昏→夜里→清晨循环。有些鱼只在夜里出现，渔灯越亮夜里越容易遇见稀有鱼。按 <kbd>M</kbd> 静音，进度自动保存。</p>
    </div>
    <button class="go" id="helpGo">知道了，去钓鱼</button>`;
  $('overlay').classList.add('show');
  $('helpGo').onclick = () => { $('overlay').classList.remove('show'); Sound.ui(); };
}

/* ---------------- scene painting ---------------- */
function drawWater(pal){
  const hz = horizonY();
  const grad = ctx.createLinearGradient(0, hz, 0, H);
  grad.addColorStop(0, pal.water1); grad.addColorStop(1, pal.water2);
  ctx.fillStyle = grad; ctx.fillRect(0, hz, W, H - hz);
  // sun/moon glitter path
  const gx = W * (0.72 - G.phase * 0.34);
  for (let i = 0; i < 46; i++){
    const fy = hz + 8 + (i / 46) * (H - hz - 16);
    const spread = 14 + (fy - hz) * 0.34;
    const wob = Math.sin(G.t * 2.2 + i * 1.7) * spread * 0.5;
    const len = 12 + ((i * 37) % 40) * (0.4 + (fy - hz) / (H - hz));
    ctx.fillStyle = `rgba(255,${pal.darkness > 0.55 ? '240,235' : '205,140'},${0.05 + 0.16 * (1 - i / 46)})`;
    ctx.fillRect(gx + wob - len / 2, fy, len, 2.2);
  }
  // gentle wave lines
  ctx.strokeStyle = 'rgba(190,225,240,0.13)'; ctx.lineWidth = 1.6;
  for (let row = 0; row < 7; row++){
    const y = hz + 26 + row * (H - hz - 40) / 7;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 26){
      const yy = y + Math.sin(x * 0.02 + G.t * 1.4 + row * 1.9) * 2.4;
      x === 0 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }
  // lily pads near the reeds
  for (const [lx, ly, r] of [[0.3, 0.86, 26], [0.37, 0.92, 19], [0.88, 0.9, 23], [0.8, 0.83, 15]]){
    const x = W * lx + Math.sin(G.t * 0.8 + lx * 9) * 3, y = H * ly;
    ctx.fillStyle = pal.darkness > 0.5 ? '#1d4638' : '#2e6b4a';
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.34, 0, 0.35, Math.PI * 2 - 0.35); ctx.lineTo(x, y); ctx.fill();
    if (r > 20){
      ctx.fillStyle = '#f2a8c0';
      for (let p = 0; p < 5; p++){
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(p * 1.26) * 5, y - 4 + Math.sin(p * 1.26) * 2.4, 4.6, 3, p, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, y - 4, 2.6, 0, 7); ctx.fill();
    }
  }
}
function drawDock(pal){
  const dy = dockY(), ax = anglerX();
  // posts into the water
  ctx.fillStyle = '#3a2a1c';
  for (const px of [26, ax + 66, ax + 128]) ctx.fillRect(px, dy, 11, H - dy - 8);
  // planks
  for (let i = 0; i < 9; i++){
    const px = i * ((ax + 150) / 9);
    ctx.fillStyle = i % 2 ? '#6b4e30' : '#77562f';
    ctx.fillRect(px, dy, (ax + 150) / 9 - 2, 13);
    ctx.fillStyle = 'rgba(255,220,170,0.16)';
    ctx.fillRect(px, dy, (ax + 150) / 9 - 2, 2.5);
  }
  ctx.fillStyle = '#4c3620'; ctx.fillRect(0, dy + 13, ax + 150, 6);
  // fish creel basket + bucket
  ctx.fillStyle = '#8a6a3a';
  ctx.beginPath();
  ctx.moveTo(ax - 78, dy); ctx.lineTo(ax - 70, dy - 34); ctx.lineTo(ax - 38, dy - 34); ctx.lineTo(ax - 30, dy);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(70,50,24,0.75)'; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++){ ctx.beginPath(); ctx.moveTo(ax - 76 + i * 2, dy - 9 - i * 9); ctx.lineTo(ax - 32 - i * 2, dy - 9 - i * 9); ctx.stroke(); }
  ctx.fillStyle = '#5a7a8c'; ctx.fillRect(ax + 92, dy - 26, 30, 26);
  ctx.fillStyle = '#7fa5b8'; ctx.fillRect(ax + 92, dy - 26, 30, 5);
  if (save.todayCatch > 0){ // a tail sticking out of the creel
    ctx.save(); ctx.translate(ax - 54, dy - 38); ctx.rotate(-0.7 + Math.sin(G.t * 7) * 0.16);
    ctx.fillStyle = '#9db8c4';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-15, -11); ctx.lineTo(-12, 0); ctx.lineTo(-15, 11); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}
function drawAmbientFish(pal){
  const hz = horizonY();
  for (const a of G.ambient){
    a.x += a.dir * a.speed * 0.016;
    if (a.x > 1.08) a.x = -0.08; if (a.x < -0.08) a.x = 1.08;
    const x = a.x * W, y = hz + 34 + a.depth * (H - hz - 70) + Math.sin(G.t * 1.3 + a.seed) * 5;
    const dummy = { body:'#000', belly:'#000', fin:'#000', pattern:'plain', id:'' };
    drawFish(ctx, x, y, a.len, dummy, { flip: a.dir < 0, alpha: 0.34, silhouette: true, wiggle: G.t * 4 + a.seed });
  }
}
function drawLine(tip, toX, toY, sag){
  ctx.strokeStyle = 'rgba(245,250,255,0.95)'; ctx.lineWidth = 2.1;
  ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + toX) / 2, Math.max(tip.y, toY) + sag, toX, toY);
  ctx.stroke();
}
function drawBobber(x, y, dip){
  const yy = y + dip + Math.sin(G.t * 2.6) * 2;
  ctx.fillStyle = 'rgba(20,40,60,0.35)';
  ctx.beginPath(); ctx.ellipse(x, y + 5, 13, 3.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e86a5e';
  ctx.beginPath(); ctx.arc(x, yy, 7.5, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f7f2e4';
  ctx.beginPath(); ctx.arc(x, yy, 7.5, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = '#8c3a30'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, yy - 7); ctx.lineTo(x, yy - 17); ctx.stroke();
  ctx.fillStyle = '#f2c14e'; ctx.beginPath(); ctx.arc(x, yy - 19, 3.4, 0, 7); ctx.fill();
  return yy;
}
function drawFightHud(){
  const f = G.fight, fish = G.target.fish;
  const bw = Math.min(430, W * 0.52), bx = W / 2 - bw / 2, by = 18;
  ctx.fillStyle = 'rgba(10,22,38,0.82)';
  ctx.beginPath(); ctx.roundRect(bx - 16, by - 8, bw + 32, 118, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(242,193,78,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.fillStyle = '#f4ead8'; ctx.font = '700 17px "PingFang SC","Microsoft YaHei",sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${fish.name} ${'★'.repeat(fish.rarity)}`, bx, by + 16);
  ctx.textAlign = 'right';
  ctx.fillStyle = f.running ? '#e86a5e' : '#8fe3cf';
  ctx.fillText(f.running ? '它在冲刺！松线！' : '按住收线！', bx + bw, by + 16);
  // tension bar with safe zone
  const ty = by + 28;
  ctx.fillStyle = '#0c1a2c'; ctx.beginPath(); ctx.roundRect(bx, ty, bw, 15, 7); ctx.fill();
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, '#57c8b4'); grad.addColorStop(0.55, '#f2c14e'); grad.addColorStop(0.82, '#e8863a'); grad.addColorStop(1, '#e83a2e');
  ctx.fillStyle = grad;
  ctx.beginPath(); ctx.roundRect(bx, ty, bw * clamp(f.tension / 100, 0, 1), 15, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(bx + bw * 0.82, ty - 2, 2, 19);
  ctx.font = '12px "PingFang SC",sans-serif'; ctx.fillStyle = '#cbbfa5'; ctx.textAlign = 'left';
  ctx.fillText('拉力', bx, ty + 30);
  ctx.fillStyle = '#e86a5e'; ctx.textAlign = 'right'; ctx.fillText('断线!', bx + bw, ty + 30);
  // distance + stamina
  const dy2 = ty + 50;
  ctx.fillStyle = '#0c1a2c'; ctx.beginPath(); ctx.roundRect(bx, dy2, bw * 0.62, 11, 5); ctx.fill();
  ctx.fillStyle = '#57a8c8';
  ctx.beginPath(); ctx.roundRect(bx, dy2, bw * 0.62 * (1 - clamp(f.distance / 100, 0, 1)), 11, 5); ctx.fill();
  ctx.fillStyle = '#cbbfa5'; ctx.textAlign = 'left'; ctx.fillText('拉近', bx, dy2 + 26);
  const sx = bx + bw * 0.68;
  ctx.fillStyle = '#0c1a2c'; ctx.beginPath(); ctx.roundRect(sx, dy2, bw * 0.32, 11, 5); ctx.fill();
  ctx.fillStyle = '#a8c86a';
  ctx.beginPath(); ctx.roundRect(sx, dy2, bw * 0.32 * clamp(f.stamina / f.maxStamina, 0, 1), 11, 5); ctx.fill();
  ctx.fillStyle = '#cbbfa5'; ctx.fillText('鱼的体力', sx, dy2 + 26);
  if (f.strainT > 0.1){
    ctx.fillStyle = `rgba(232,58,46,${0.55 + 0.45 * Math.sin(G.t * 22)})`;
    ctx.font = '700 21px "PingFang SC",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('⚠ 线要断了！松开！', W / 2, by + 140);
  } else if (f.slackT > 0.7){
    ctx.fillStyle = '#f2c14e'; ctx.font = '700 19px "PingFang SC",sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('线太松，它要跑了！收线！', W / 2, by + 140);
  }
}
function drawScene(){
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  if (G.shake) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
  const hz = horizonY(), dy = dockY(), ax = anglerX();
  const pal = drawBackdrop(ctx, W, H, hz, G.phase, save.spot, G.t);
  drawWater(pal);
  drawAmbientFish(pal);
  // target fish shadow while waiting / fighting
  if (G.target && (G.mode === 'waiting' || G.mode === 'bite' || G.mode === 'fighting')){
    const t = G.target;
    const jumping = G.mode === 'fighting' && G.fight.jumpT > 0;
    const len = clamp(64 + t.cm * 1.35, 72, 196);
    if (jumping || G.mode === 'fighting'){
      drawFish(ctx, t.x, t.y, len, t.fish, {
        flip: true, wiggle: G.t * (G.fight && G.fight.running ? 13 : 7),
        alpha: jumping ? 1 : 0.92,
      });
    } else {
      drawFish(ctx, t.x, t.y, len, t.fish, {
        flip: t.x > G.bobber.x, wiggle: G.t * 4.5, alpha: 0.5, silhouette: true,
      });
    }
  }
  // ripples
  for (const r of G.ripples){
    if (r.t < 0) continue;
    const f = r.t / 1.5;
    ctx.strokeStyle = `rgba(205,238,250,${0.5 * (1 - f)})`; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(r.x, r.y, r.r + (r.max - r.r) * f, (r.r + (r.max - r.r) * f) * 0.3, 0, 0, 7); ctx.stroke();
  }
  drawDock(pal);
  // reeds framing the scene
  const reedColor = pal.darkness > 0.5 ? '#17382c' : '#2e5a42';
  drawReeds(ctx, W * 0.335, H - 4, H * 0.3, G.t, reedColor, 13, 3);
  drawReeds(ctx, W * 0.965, H - 2, H * 0.36, G.t, reedColor, 15, 7);
  drawReeds(ctx, W * 0.06, H - 2, H * 0.24, G.t, reedColor, 10, 11);
  // fireflies at night
  if (pal.darkness > 0.45){
    for (const ff of FIREFLIES){
      const fx = W * (0.12 + 0.8 * ((ff.lane + G.t * ff.speed * 0.14) % 1));
      const fy = hz + 16 + ff.lane * (H - hz) * 0.42 + Math.sin(G.t * 1.8 + ff.seed * 4) * 13;
      const a = (pal.darkness - 0.45) * (0.25 + 0.5 * Math.abs(Math.sin(G.t * 2.1 + ff.seed * 7)));
      const g = ctx.createRadialGradient(fx, fy, 0, fx, fy, 9);
      g.addColorStop(0, `rgba(255,240,160,${a})`); g.addColorStop(1, 'rgba(255,240,160,0)');
      ctx.fillStyle = g; ctx.fillRect(fx - 13, fy - 13, 26, 26);
    }
  }
  // angler + rod + line
  G.castPose = lerp(G.castPose, G.mode === 'charging' ? -0.85 : 0, 0.12);
  const bendTarget = G.mode === 'fighting' ? clamp(G.fight.tension / 100, 0.08, 1)
    : G.mode === 'charging' ? G.power * 0.35 : G.mode === 'bite' ? 0.4 : 0.05;
  G.rodBend = lerp(G.rodBend, bendTarget, 0.16);
  const grip = drawAngler(ctx, ax, dy, clamp(H / 640, 0.82, 1.12), G.rodBend, G.castPose, G.t, lampTier().glow);
  const rodAngle = -0.62 + G.castPose * 0.55 + (G.mode === 'fighting' ? 0.14 : 0);
  const tipPull = G.mode === 'fighting' ? { x: G.target.x, y: G.target.y } : null;
  const rod = drawRod(ctx, grip, rodAngle, Math.min(272, W * 0.31), G.rodBend, tipPull);
  if (G.mode === 'charging'){
    const target = castTarget(G.power);
    ctx.strokeStyle = 'rgba(255,233,168,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
    ctx.beginPath(); ctx.moveTo(rod.x, rod.y);
    ctx.quadraticCurveTo((rod.x + target.x) / 2, Math.min(rod.y, target.y) - 150 - G.power * 90, target.x, target.y);
    ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = 'rgba(255,233,168,0.8)';
    ctx.beginPath(); ctx.ellipse(target.x, target.y, 20 + Math.sin(G.t * 6) * 3, 6.5, 0, 0, 7); ctx.stroke();
    // power bar
    const bw = 240, bx = ax - 40, by = dy + 34;
    ctx.fillStyle = 'rgba(10,22,38,0.8)';
    ctx.beginPath(); ctx.roundRect(bx - 8, by - 22, bw + 16, 46, 12); ctx.fill();
    ctx.fillStyle = '#f4ead8'; ctx.font = '13px "PingFang SC",sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('蓄力', bx, by - 6);
    ctx.fillStyle = '#0c1a2c'; ctx.beginPath(); ctx.roundRect(bx, by, bw, 13, 6); ctx.fill();
    const pg = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    pg.addColorStop(0, '#57c8b4'); pg.addColorStop(0.7, '#f2c14e'); pg.addColorStop(1, '#e86a5e');
    ctx.fillStyle = pg; ctx.beginPath(); ctx.roundRect(bx, by, bw * G.power, 13, 6); ctx.fill();
  }
  if (G.mode === 'flying' && G.fly){
    const f = G.fly, k = clamp(f.t / f.dur, 0, 1);
    const x = lerp(f.x0, f.x1, k);
    const y = lerp(f.y0, f.y1, k) - Math.sin(Math.PI * k) * (120 + f.reach * 80);
    drawLine(rod, x, y, 26 * (1 - k));
    drawBobber(x, y, 0);
  }
  if (G.bobber && (G.mode === 'waiting' || G.mode === 'bite')){
    const dip = G.mode === 'bite' ? 15 : G.bobber.dip;
    const yy = drawBobber(G.bobber.x, G.bobber.y, dip);
    drawLine(rod, G.bobber.x, yy - 14, 34);
    if (G.mode === 'bite'){
      const pulse = 1 + Math.sin(G.t * 16) * 0.14;
      ctx.fillStyle = '#e83a2e'; ctx.font = `900 ${Math.round(52 * pulse)}px "PingFang SC",sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#fff3cf'; ctx.lineWidth = 6;
      ctx.strokeText('!', G.bobber.x, G.bobber.y - 52);
      ctx.fillText('!', G.bobber.x, G.bobber.y - 52);
      ctx.strokeStyle = 'rgba(232,58,46,0.8)'; ctx.lineWidth = 3.4;
      ctx.beginPath(); ctx.arc(G.bobber.x, G.bobber.y - 8, 26 + (G.biteT / 0.95) * 30, 0, 7); ctx.stroke();
    }
  }
  if (G.mode === 'fighting' && G.target){
    drawLine(rod, G.target.x + 30, G.target.y - 4, clamp(46 - G.fight.tension * 0.45, 2, 46));
    drawFightHud();
  }
  // particles + floaters
  for (const p of G.particles){
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '700 19px "PingFang SC",sans-serif'; ctx.textAlign = 'center';
  for (const fl of G.floaters){
    ctx.globalAlpha = clamp(1 - fl.t / 1.5, 0, 1);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y - fl.t * 42);
  }
  ctx.globalAlpha = 1;
}

/* ---------------- sidebar UI ---------------- */
function renderHud(){
  $('hudCoins').textContent = save.coins;
  $('hudCatch').textContent = save.todayCatch;
  $('hudDex').textContent = `${Object.keys(save.dex).length}/${FISH.length}`;
  $('hudSpot').textContent = spotById(save.spot).name;
  const [ic, name] = [phaseName()[1], phaseName()[2]];
  $('hudClockIc').textContent = ic; $('hudClock').textContent = name;
}
function renderSpots(){
  $('spotList').innerHTML = SPOTS.map(s => {
    const open = !!save.unlocked[s.id];
    const here = save.spot === s.id;
    const got = FISH.filter(f => f.spot === s.id && save.dex[f.id]).length;
    return `<button class="spot ${here ? 'on' : ''}" data-spot="${s.id}">
      <span class="ic">${s.icon}</span>
      <span><h3>${s.name} <small style="color:var(--ink-dim)">${s.en}</small></h3><p>${s.desc}</p></span>
      <span class="tag ${open ? '' : 'lock'}">${here ? '垂钓中' : open ? `图鉴 ${got}/6` : `🪙 ${s.unlock} 解锁`}</span>
    </button>`;
  }).join('');
  document.querySelectorAll('[data-spot]').forEach(btn => btn.onclick = () => {
    const s = spotById(btn.dataset.spot);
    if (G.mode !== 'idle' && G.mode !== 'caught'){ toast('先把这一竿钓完再换地方'); return; }
    if (!save.unlocked[s.id]){
      if (save.coins < s.unlock){ toast(`还差 ${s.unlock - save.coins} 铜钱才能去${s.name}`); Sound.ui(); return; }
      save.coins -= s.unlock; save.unlocked[s.id] = true;
      toast(`解锁新钓点：${s.name}！`); Sound.buy();
    }
    save.spot = s.id; persist(); renderAll(); Sound.ui();
  });
}
function renderQuests(){
  $('questList').innerHTML = save.quests.map(q => `
    <div class="quest ${q.done ? 'done' : ''}">
      <div class="qtop"><span>${q.done ? '✓ ' : ''}${q.text}</span><span class="rew">🪙 ${q.reward}</span></div>
      <div class="bar"><i style="width:${clamp(q.have / q.goal * 100, 0, 100)}%"></i></div>
      <div style="font-size:11.5px;color:var(--ink-dim);margin-top:4px">${Math.min(q.have, q.goal)} / ${q.goal}</div>
    </div>`).join('');
}
function renderLog(){
  const el = $('dayLog');
  if (!save.dayLog.length){
    el.innerHTML = `<p class="empty">今天还没开张。抛下第一竿，渔获会一条条记在这本账上——卖了多少钱，一目了然。</p>`;
    return;
  }
  el.innerHTML = save.dayLog.map(r => `
    <div class="logrow"><span>${r.name} <span class="stars">${'★'.repeat(r.rarity)}</span>
      <span class="dim">${r.cm}cm</span></span><span class="v">🪙 ${r.value}</span></div>`).join('')
    + `<div class="logrow" style="border:0;font-weight:700"><span>今日共 ${save.todayCatch} 条</span>
       <span class="v">合计 🪙 ${save.todayEarned}</span></div>`;
}
function renderDex(){
  const got = Object.keys(save.dex).length;
  $('dexTitle').textContent = `鱼 类 图 鉴 · 已收集 ${got} / ${FISH.length}`;
  $('dexGrid').innerHTML = FISH.map(f => {
    const e = save.dex[f.id];
    return `<div class="fishcard ${e ? '' : 'unknown'}">
      <canvas width="300" height="112" data-fish="${f.id}"></canvas>
      <h4>${e ? f.name : '？？？'} <span class="stars">${starsHtml(f.rarity)}</span></h4>
      <div class="meta">${spotById(f.spot).name} · ${RARITY_NAMES[f.rarity]}${f.nightOnly ? ' · 夜里出没' : ''}<br>
      ${e ? `钓到 ${e.count} 条 · 最大 ${e.best}cm` : '尚未钓到'}</div>
    </div>`;
  }).join('');
  document.querySelectorAll('[data-fish]').forEach(cv => {
    const f = fishById(cv.dataset.fish), c = cv.getContext('2d');
    const grad = c.createLinearGradient(0, 0, 0, 112);
    grad.addColorStop(0, '#27506e'); grad.addColorStop(1, '#10283e');
    c.fillStyle = grad; c.beginPath(); c.roundRect(0, 0, 300, 112, 10); c.fill();
    if (save.dex[f.id]) drawFish(c, 150, 57, 215, f, { wiggle: 0.5 });
    else drawFish(c, 150, 57, 215, f, { wiggle: 0.5, silhouette: true, alpha: 0.85 });
  });
}
function renderBaits(){
  $('baitRow').innerHTML = BAITS.map(b => `
    <button class="bait ${save.bait === b.id ? 'on' : ''}" data-bait="${b.id}">
      <div class="ic">${b.icon}</div><h4>${b.name}</h4><p>${b.desc}</p>
    </button>`).join('');
  document.querySelectorAll('[data-bait]').forEach(btn => btn.onclick = () => {
    save.bait = btn.dataset.bait; persist(); renderBaits(); Sound.ui();
    toast(`换上${baitById(save.bait).name}`);
  });
}
function renderShop(){
  $('shopList').innerHTML = UPGRADES.map(u => {
    const tier = save.tiers[u.id], cur = u.tiers[tier], next = u.tiers[tier + 1];
    const pips = u.tiers.map((_, i) => i <= tier ? '●' : '○').join('');
    return `<div class="shoprow">
      <span class="ic">${u.icon}</span>
      <span><h3>${u.name} · ${cur.name} <span class="pips">${pips}</span></h3>
      <p>${next ? `下一级「${next.name}」：${next.desc}` : '已是最高级，渔港传说！'}</p></span>
      ${next ? `<button class="buy" data-up="${u.id}" ${save.coins < next.price ? 'disabled' : ''}>🪙 ${next.price}</button>`
             : '<button class="buy" disabled>满级</button>'}
    </div>`;
  }).join('');
  document.querySelectorAll('[data-up]').forEach(btn => btn.onclick = () => {
    const u = upgradeById(btn.dataset.up), next = u.tiers[save.tiers[u.id] + 1];
    if (!next || save.coins < next.price) return;
    save.coins -= next.price; save.tiers[u.id] += 1;
    persist(); renderAll(); Sound.buy();
    toast(`${u.name}升级为「${next.name}」！`);
  });
}
function renderAll(){ renderHud(); renderSpots(); renderQuests(); renderLog(); renderDex(); renderBaits(); renderShop(); }

/* ---------------- input ---------------- */
function pressDown(){
  Sound.unlock(); Sound.startAmbience();
  if (G.mode === 'idle') startCharge();
  else if (G.mode === 'bite') hookFish();
  else if (G.mode === 'fighting') G.reeling = true;
}
function pressUp(){
  if (G.mode === 'charging') releaseCast();
  else if (G.mode === 'fighting') G.reeling = false;
}
canvas.addEventListener('pointerdown', e => { e.preventDefault(); pressDown(); });
window.addEventListener('pointerup', pressUp);
window.addEventListener('keydown', e => {
  if (e.code === 'Space'){ e.preventDefault(); if (!e.repeat) pressDown(); }
  if (e.code === 'KeyM') toggleSound();
  if (e.code === 'Digit1') switchPane('paneDay');
  if (e.code === 'Digit2') switchPane('paneDex');
  if (e.code === 'Digit3') switchPane('paneShop');
});
window.addEventListener('keyup', e => { if (e.code === 'Space') pressUp(); });
function switchPane(id){
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('on', t.dataset.pane === id));
  document.querySelectorAll('.pane').forEach(p => p.classList.toggle('on', p.id === id));
  if (id === 'paneDex') renderDex();
}
document.querySelectorAll('.tab').forEach(t => t.onclick = () => { switchPane(t.dataset.pane); Sound.ui(); });
function toggleSound(){
  save.muted = !save.muted; persist();
  Sound.setMuted(save.muted);
  $('btnSound').textContent = save.muted ? '🔇 静音' : '🔊 音效';
}
$('btnSound').onclick = () => { Sound.unlock(); toggleSound(); };
$('btnHelp').onclick = () => { Sound.unlock(); showHelp(); };
if (save.muted){ Sound.setMuted(true); $('btnSound').textContent = '🔇 静音'; }

/* ---------------- main loop ---------------- */
let lastTs = 0, clockT = 0;
function frame(ts){
  requestAnimationFrame(frame);
  const dt = clamp((ts - lastTs) / 1000 || 0.016, 0.001, 0.05);
  lastTs = ts; G.t += dt;
  G.phase = (G.phase + dt / 720) % 1;      // a full dusk→night→dawn in 12 min
  clockT += dt;
  if (clockT > 2){ clockT = 0; renderHud(); }

  if (G.mode === 'charging'){
    G.power += G.powerDir * dt / 1.15;
    if (G.power >= 1){ G.power = 1; G.powerDir = -1; }
    if (G.power <= 0.06){ G.power = 0.06; G.powerDir = 1; }
  } else if (G.mode === 'flying'){
    G.fly.t += dt;
    if (G.fly.t >= G.fly.dur) landBobber();
  } else if (G.mode === 'waiting'){
    G.waitT += dt;
    const t = G.target;
    t.x = lerp(t.x, G.bobber.x + Math.sin(G.t * 0.9) * 26, dt * 0.55);
    t.y = lerp(t.y, G.bobber.y + 34, dt * 0.55);
    G.bobber.dip = lerp(G.bobber.dip, 0, dt * 6);
    if (G.nibbleAt > 0 && G.waitT >= G.nibbleAt){
      G.nibbleAt = -1; G.bobber.dip = 7;
      G.ripples.push({ x: G.bobber.x, y: G.bobber.y, r: 4, max: 46, t: 0 });
      Sound.nibble();
      setHint('浮漂轻点……是试探，<b>别急</b>，等它猛地沉下去');
    }
    if (G.waitT >= G.biteAt) startBite();
  } else if (G.mode === 'bite'){
    G.biteT += dt;
    if (G.biteT > 0.95){
      toast('提竿慢了，鱼把饵吃了……');
      Sound.escape();
      G.mode = 'idle'; G.bobber = null; G.target = null;
      setHint('按住 <b>鼠标 / 空格</b> 蓄力，松开抛竿');
    }
  } else if (G.mode === 'fighting'){
    updateFight(dt);
  }
  for (const p of G.particles){ p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += p.gravity * dt; }
  G.particles = G.particles.filter(p => p.t < p.life);
  for (const r of G.ripples) r.t += dt;
  G.ripples = G.ripples.filter(r => r.t < 1.5);
  for (const fl of G.floaters) fl.t += dt;
  G.floaters = G.floaters.filter(fl => fl.t < 1.5);
  drawScene();
}
resize(); renderAll();
setHint('按住 <b>鼠标 / 空格</b> 蓄力，松开抛竿');
requestAnimationFrame(frame);

/* Small handle for automated play-testing in a real browser. */
window.__duskTide = {
  snapshot(){ return { mode: G.mode, coins: save.coins, todayCatch: save.todayCatch,
    dex: Object.keys(save.dex).length, spot: save.spot, phase: +G.phase.toFixed(3),
    target: G.target ? G.target.fish.id : null,
    tension: G.fight ? Math.round(G.fight.tension) : null,
    distance: G.fight ? Math.round(G.fight.distance) : null,
    running: G.fight ? G.fight.running : null }; },
  forceBite(){ if (G.mode === 'waiting') startBite(); },
  setPhase(p){ G.phase = p; renderHud(); },
  grant(coins){ save.coins += coins; persist(); renderAll(); },
};
