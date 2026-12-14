// art.js — all Canvas 2D painting for 晚潮渔灯: the dusk-to-night sky,
// layered hills, the stone bridge, reeds, the dock, the lantern keeper
// and every fish (drawn from its data: body colour, pattern, glow).
'use strict';

function lerp(a, b, t){ return a + (b - a) * t; }
function clamp(v, lo, hi){ return Math.max(lo, Math.min(hi, v)); }
function hexRgb(hex){
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function mixColor(c1, c2, t){
  const a = hexRgb(c1), b = hexRgb(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}
/* phase 0 = sunset, 0.5 = deep night, 1 = dawn. Returns the palette. */
function skyPalette(phase){
  const dusk  = { top:'#3a4a7d', mid:'#c96f4a', low:'#f2b25c', sun:'#ffd98a', hill1:'#4a5578', hill2:'#33415e', hill3:'#22314a', water1:'#2e5a72', water2:'#17384e', glow:0.5 };
  const night = { top:'#0b1633', mid:'#1b2c52', low:'#33507a', sun:'#f4f0dc', hill1:'#1d2c4a', hill2:'#152238', hill3:'#0e192c', water1:'#173a56', water2:'#0b2238', glow:1.0 };
  const dawn  = { top:'#5a7ab0', mid:'#e8a37c', low:'#f7d9a0', sun:'#fff0bc', hill1:'#5d6f92', hill2:'#42557a', hill3:'#2c4062', water1:'#3a6d8a', water2:'#1f4a66', glow:0.25 };
  const [a, b, t] = phase < 0.5 ? [dusk, night, phase * 2] : [night, dawn, (phase - 0.5) * 2];
  const out = {};
  for (const k of Object.keys(a)) out[k] = k === 'glow' ? lerp(a[k], b[k], t) : mixColor(a[k], b[k], t);
  out.night = phase > 0.32 && phase < 0.72;
  out.darkness = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
  return out;
}

const STARS = Array.from({ length: 130 }, (_, i) => ({
  x: ((i * 137.5) % 1000) / 1000, y: ((i * 89.3) % 420) / 1000,
  r: 0.6 + ((i * 31) % 10) / 7, tw: (i % 7) * 0.9,
}));
const FIREFLIES = Array.from({ length: 26 }, (_, i) => ({
  seed: i * 1.618, speed: 0.14 + (i % 5) * 0.035, lane: (i % 9) / 9,
}));

function drawBackdrop(ctx, W, H, horizon, phase, spotId, t){
  const pal = skyPalette(phase);
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, pal.top); sky.addColorStop(0.62, pal.mid); sky.addColorStop(1, pal.low);
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon + 2);

  // stars fade in with darkness
  if (pal.darkness > 0.25){
    for (const s of STARS){
      const a = (pal.darkness - 0.25) * (0.55 + 0.45 * Math.sin(t * 1.7 + s.tw));
      ctx.fillStyle = `rgba(255,250,230,${clamp(a, 0, 0.95)})`;
      ctx.beginPath(); ctx.arc(s.x * W, s.y * horizon, s.r, 0, 7); ctx.fill();
    }
  }
  // sun sinks / moon arcs across
  const sunX = W * (0.72 - phase * 0.34);
  const sunY = horizon - Math.sin(Math.PI * clamp(phase, 0, 1)) * horizon * 0.52 - horizon * 0.06;
  const sunR = phase > 0.3 && phase < 0.75 ? 30 : 40;
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, sunR * 4.2);
  halo.addColorStop(0, phase > 0.3 && phase < 0.75 ? 'rgba(240,240,220,0.5)' : 'rgba(255,190,100,0.55)');
  halo.addColorStop(1, 'rgba(255,190,100,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - sunR * 4.2, sunY - sunR * 4.2, sunR * 8.4, sunR * 8.4);
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, sunR, 0, 7); ctx.fill();
  if (pal.darkness > 0.5){ // moon craters
    ctx.fillStyle = 'rgba(180,185,200,0.5)';
    for (const [dx, dy, r] of [[-9, -6, 6], [10, 8, 4.5], [4, -13, 3.5], [-13, 10, 3]]){
      ctx.beginPath(); ctx.arc(sunX + dx, sunY + dy, r, 0, 7); ctx.fill();
    }
  }
  // drifting clouds
  ctx.fillStyle = `rgba(255,235,215,${0.16 + 0.1 * (1 - pal.darkness)})`;
  for (let i = 0; i < 5; i++){
    const cx = ((i * 0.23 + t * 0.004 * (1 + i * 0.2)) % 1.25 - 0.12) * W;
    const cy = horizon * (0.14 + i * 0.11), cw = 90 + i * 34;
    for (const [ox, oy, r] of [[0, 0, 0.32], [-0.34, 0.08, 0.22], [0.36, 0.06, 0.24], [0.05, -0.12, 0.24]]){
      ctx.beginPath(); ctx.ellipse(cx + ox * cw, cy + oy * cw * 0.4, r * cw, r * cw * 0.34, 0, 0, 7); ctx.fill();
    }
  }
  // birds at dusk/dawn
  if (pal.darkness < 0.55){
    ctx.strokeStyle = 'rgba(30,35,60,0.75)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++){
      const bx = W * 0.18 + i * 46 + Math.sin(t * 0.4 + i) * 8;
      const by = horizon * 0.3 + (i % 3) * 17 + Math.cos(t * 0.7 + i * 2) * 4;
      const flap = Math.sin(t * 6 + i * 1.7) * 5;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by + flap); ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
      ctx.stroke();
    }
  }
  // three hill layers (deterministic silhouettes)
  const hill = (base, amp, color, seed) => {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, horizon + 2);
    for (let x = 0; x <= W; x += 14){
      const y = base - amp * (0.55 + 0.45 * Math.sin(x * 0.004 + seed) * Math.cos(x * 0.0016 + seed * 2));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, horizon + 2); ctx.closePath(); ctx.fill();
  };
  hill(horizon - 6, horizon * 0.34, pal.hill1, 1.7);
  hill(horizon - 2, horizon * 0.22, pal.hill2, 4.2);
  // pagoda on the far hill
  drawPagoda(ctx, W * 0.865, horizon - horizon * 0.205, horizon * 0.16, pal.hill3, pal.darkness);
  hill(horizon + 2, horizon * 0.1, pal.hill3, 8.9);
  // fishing village on the far shore: roofs, lit windows, pines
  for (const [hx, hw, hh] of [[0.045, 54, 30], [0.115, 42, 24], [0.175, 60, 34], [0.615, 46, 26], [0.675, 56, 30]]){
    const x = W * hx, base = horizon + 3;
    ctx.fillStyle = pal.hill3;
    ctx.fillRect(x, base - hh, hw, hh);
    ctx.beginPath();
    ctx.moveTo(x - 7, base - hh); ctx.lineTo(x + hw / 2, base - hh - 15); ctx.lineTo(x + hw + 7, base - hh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = `rgba(255,205,110,${0.35 + 0.6 * pal.darkness})`;
    ctx.fillRect(x + hw * 0.22, base - hh * 0.62, 7, 9);
    ctx.fillRect(x + hw * 0.62, base - hh * 0.62, 7, 9);
    // window light shimmering on the water
    ctx.fillStyle = `rgba(255,205,110,${0.1 + 0.16 * pal.darkness})`;
    for (let i = 0; i < 4; i++)
      ctx.fillRect(x + hw * 0.3 + Math.sin(t * 2.4 + i * 1.8 + hx * 40) * 4, horizon + 8 + i * 11, 16 - i * 2.5, 2);
  }
  for (const [px, s] of [[0.26, 0.8], [0.3, 0.62], [0.56, 0.7], [0.745, 0.85], [0.79, 0.6]])
    drawPine(ctx, W * px, horizon + 4, 58 * s, pal.hill3);

  if (spotId === 'moon') drawStoneBridge(ctx, W, horizon, pal, t);
  if (spotId === 'deep') drawCliffPines(ctx, W, horizon, pal);
  return pal;
}

function drawPagoda(ctx, x, baseY, h, color, darkness){
  ctx.fillStyle = color;
  const tiers = 4, tw = h * 0.62;
  for (let i = 0; i < tiers; i++){
    const y = baseY - (i + 1) * (h / tiers);
    const w = tw * (1 - i * 0.17);
    ctx.fillRect(x - w * 0.3, y + h / tiers * 0.32, w * 0.6, h / tiers * 0.68);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y + h / tiers * 0.36);
    ctx.quadraticCurveTo(x, y - h / tiers * 0.12, x + w / 2, y + h / tiers * 0.36);
    ctx.quadraticCurveTo(x, y + h / tiers * 0.2, x - w / 2, y + h / tiers * 0.36);
    ctx.fill();
  }
  ctx.fillRect(x - 1.5, baseY - h - 12, 3, 14);
  if (darkness > 0.3){ // lit windows
    ctx.fillStyle = `rgba(255,205,110,${0.55 + 0.4 * darkness})`;
    for (let i = 0; i < tiers; i++)
      ctx.fillRect(x - 3, baseY - (i + 1) * (h / tiers) + h / tiers * 0.52, 6, 7);
  }
}

function drawStoneBridge(ctx, W, horizon, pal, t){
  const bx = W * 0.52, bw = W * 0.62, deckY = horizon - 34;
  ctx.fillStyle = pal.hill3;
  ctx.beginPath();
  ctx.moveTo(bx - bw / 2, horizon + 4);
  ctx.quadraticCurveTo(bx, deckY - 52, bx + bw / 2, horizon + 4);
  ctx.lineTo(bx + bw / 2 - 26, horizon + 4);
  ctx.quadraticCurveTo(bx, deckY - 6, bx - bw / 2 + 26, horizon + 4);
  ctx.closePath(); ctx.fill();
  // arch opening
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath(); ctx.ellipse(bx, horizon + 6, bw * 0.2, 44, 0, Math.PI, 0); ctx.fill();
  ctx.restore();
  // railing posts + lanterns on the bridge
  ctx.fillStyle = pal.hill3;
  for (let i = 0; i <= 10; i++){
    const px = bx - bw / 2 + 18 + (bw - 36) * (i / 10);
    const py = deckY - 26 * Math.sin(Math.PI * (i / 10)) - 4;
    ctx.fillRect(px - 2, py - 13, 4, 14);
    if (i % 2 === 0){
      const flick = 0.75 + 0.25 * Math.sin(t * 7 + i * 2.4);
      const g = ctx.createRadialGradient(px, py - 18, 1, px, py - 18, 26);
      g.addColorStop(0, `rgba(255,205,110,${0.85 * flick})`); g.addColorStop(1, 'rgba(255,205,110,0)');
      ctx.fillStyle = g; ctx.fillRect(px - 26, py - 44, 52, 52);
      ctx.fillStyle = '#ffd98a'; ctx.beginPath(); ctx.arc(px, py - 18, 4.5, 0, 7); ctx.fill();
      ctx.fillStyle = pal.hill3;
    }
  }
}

function drawCliffPines(ctx, W, horizon, pal){
  ctx.fillStyle = pal.hill3;
  ctx.beginPath();
  ctx.moveTo(W * 0.78, horizon + 4); ctx.lineTo(W * 0.86, horizon - 120);
  ctx.lineTo(W * 0.94, horizon - 150); ctx.lineTo(W, horizon - 96); ctx.lineTo(W, horizon + 4);
  ctx.closePath(); ctx.fill();
  for (const [px, py, s] of [[0.845, -128, 1], [0.9, -156, 1.25], [0.955, -118, 0.9], [0.815, -96, 0.75]]){
    drawPine(ctx, W * px, horizon + py, 64 * s, pal.hill3);
  }
}
function drawPine(ctx, x, baseY, h, color){
  ctx.fillStyle = color;
  ctx.fillRect(x - 2.5, baseY - h * 0.42, 5, h * 0.42);
  for (let i = 0; i < 4; i++){
    const y = baseY - h * (0.34 + i * 0.17), w = h * (0.62 - i * 0.12);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y); ctx.quadraticCurveTo(x, y - h * 0.2, x + w / 2, y);
    ctx.quadraticCurveTo(x, y - h * 0.05, x - w / 2, y); ctx.fill();
  }
}

/* One fish, facing right (flip for left). len = body length in px.
   wiggle bends the tail; alpha for underwater silhouettes. */
function drawFish(ctx, x, y, len, fish, opts){
  const o = Object.assign({ flip: false, alpha: 1, wiggle: 0, silhouette: false, t: 0 }, opts || {});
  const h = len * 0.36;
  ctx.save();
  ctx.translate(x, y);
  if (o.flip) ctx.scale(-1, 1);
  ctx.globalAlpha = o.alpha;
  const body = o.silhouette ? '#12283e' : fish.body;
  const belly = o.silhouette ? '#1a344e' : fish.belly;
  const fin = o.silhouette ? '#0e2034' : fish.fin;
  const bend = Math.sin(o.wiggle) * len * 0.07;

  if (!o.silhouette && fish.pattern === 'glow'){
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, len * 0.85);
    g.addColorStop(0, 'rgba(140,220,255,0.5)'); g.addColorStop(1, 'rgba(140,220,255,0)');
    ctx.fillStyle = g; ctx.fillRect(-len, -len * 0.8, len * 2, len * 1.6);
  }
  // tail fin
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-len * 0.34, 0);
  ctx.quadraticCurveTo(-len * 0.52, -h * 0.62 + bend, -len * 0.58, -h * 0.72 + bend);
  ctx.quadraticCurveTo(-len * 0.47, bend * 0.6, -len * 0.58, h * 0.72 + bend);
  ctx.quadraticCurveTo(-len * 0.52, h * 0.62 + bend, -len * 0.34, 0);
  ctx.fill();
  // dorsal fin
  ctx.beginPath();
  ctx.moveTo(-len * 0.16, -h * 0.42);
  ctx.quadraticCurveTo(len * 0.02, -h * 0.86, len * 0.2, -h * 0.4);
  ctx.quadraticCurveTo(len * 0.02, -h * 0.3, -len * 0.16, -h * 0.42);
  ctx.fill();
  // body
  const grad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  grad.addColorStop(0, body); grad.addColorStop(0.55, body); grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-len * 0.4, bend * 0.4);
  ctx.quadraticCurveTo(-len * 0.1, -h * 0.58, len * 0.28, -h * 0.34);
  ctx.quadraticCurveTo(len * 0.5, -h * 0.1, len * 0.52, 0);
  ctx.quadraticCurveTo(len * 0.5, h * 0.12, len * 0.28, h * 0.36);
  ctx.quadraticCurveTo(-len * 0.1, h * 0.58, -len * 0.4, bend * 0.4);
  ctx.fill();
  if (!o.silhouette){
    ctx.save();
    ctx.clip();
    if (fish.pattern === 'stripes'){
      ctx.fillStyle = 'rgba(40,55,70,0.4)';
      for (let i = 0; i < 5; i++) ctx.fillRect(-len * 0.26 + i * len * 0.15, -h * 0.6, len * 0.055, h * 1.2);
    } else if (fish.pattern === 'spots'){
      ctx.fillStyle = 'rgba(45,50,35,0.45)';
      for (let i = 0; i < 14; i++){
        const sx = -len * 0.34 + ((i * 53) % 80) / 100 * len * 0.82;
        const sy = -h * 0.38 + ((i * 37) % 70) / 100 * h * 0.76;
        ctx.beginPath(); ctx.ellipse(sx, sy, len * 0.045, h * 0.13, 0.4, 0, 7); ctx.fill();
      }
    } else if (fish.pattern === 'koi'){
      ctx.fillStyle = fish.id === 'goldkoi' ? 'rgba(232,140,50,0.75)' : 'rgba(232,90,70,0.85)';
      for (const [sx, sy, r] of [[-0.22, -0.12, 0.16], [0.05, 0.14, 0.13], [0.3, -0.16, 0.11], [-0.02, -0.3, 0.1]]){
        ctx.beginPath(); ctx.ellipse(sx * len, sy * h * 2, r * len, r * len * 0.62, sx * 3, 0, 7); ctx.fill();
      }
    } else if (fish.pattern === 'rainbow'){
      const rg = ctx.createLinearGradient(0, -h * 0.3, 0, h * 0.3);
      rg.addColorStop(0, 'rgba(87,200,180,0.55)'); rg.addColorStop(0.5, 'rgba(242,150,160,0.65)');
      rg.addColorStop(1, 'rgba(242,193,78,0.5)');
      ctx.fillStyle = rg; ctx.fillRect(-len * 0.45, -h * 0.22, len, h * 0.44);
      ctx.fillStyle = 'rgba(50,60,55,0.5)';
      for (let i = 0; i < 18; i++){
        ctx.beginPath();
        ctx.arc(-len * 0.36 + ((i * 47) % 84) / 100 * len * 0.85, -h * 0.4 + ((i * 29) % 76) / 100 * h * 0.8, 1.8, 0, 7);
        ctx.fill();
      }
    } else if (fish.pattern === 'scales'){
      ctx.strokeStyle = 'rgba(70,60,30,0.28)'; ctx.lineWidth = 1.4;
      for (let row = 0; row < 3; row++) for (let i = 0; i < 7; i++){
        ctx.beginPath();
        ctx.arc(-len * 0.3 + i * len * 0.11 + (row % 2) * len * 0.05, -h * 0.26 + row * h * 0.26, len * 0.055, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
      }
    } else if (fish.pattern === 'glow'){
      ctx.fillStyle = 'rgba(190,235,255,0.9)';
      for (let i = 0; i < 7; i++){
        ctx.beginPath(); ctx.arc(-len * 0.3 + i * len * 0.12, Math.sin(i * 1.4) * h * 0.16, 2.4, 0, 7); ctx.fill();
      }
      if (fish.id === 'lantern'){ // the little head-lamp
        ctx.strokeStyle = fin; ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.moveTo(len * 0.34, -h * 0.34);
        ctx.quadraticCurveTo(len * 0.5, -h * 0.85, len * 0.62, -h * 0.7); ctx.stroke();
        const lg = ctx.createRadialGradient(len * 0.64, -h * 0.66, 1, len * 0.64, -h * 0.66, len * 0.3);
        lg.addColorStop(0, 'rgba(160,255,225,0.95)'); lg.addColorStop(1, 'rgba(160,255,225,0)');
        ctx.fillStyle = lg; ctx.fillRect(len * 0.3, -h * 1.4, len * 0.7, len * 0.7);
        ctx.fillStyle = '#c8ffe9';
        ctx.beginPath(); ctx.arc(len * 0.64, -h * 0.66, 4.2, 0, 7); ctx.fill();
      }
    }
    // gill curve + pectoral fin
    ctx.strokeStyle = 'rgba(40,45,40,0.35)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(len * 0.3, 0, h * 0.34, -1.15, 1.15); ctx.stroke();
    ctx.fillStyle = fin; ctx.globalAlpha = o.alpha * 0.9;
    ctx.beginPath();
    ctx.moveTo(len * 0.16, h * 0.16);
    ctx.quadraticCurveTo(len * 0.02, h * 0.62, -len * 0.08, h * 0.58);
    ctx.quadraticCurveTo(len * 0.04, h * 0.3, len * 0.16, h * 0.16);
    ctx.fill();
    ctx.globalAlpha = o.alpha;
    // whiskers for catfish / dragon carp
    if (fish.id === 'catfish' || fish.id === 'dragon'){
      ctx.strokeStyle = fish.id === 'dragon' ? '#e8d9b0' : 'rgba(220,228,232,0.85)';
      ctx.lineWidth = 2; ctx.lineCap = 'round';
      for (const s of [-1, 1]){
        ctx.beginPath(); ctx.moveTo(len * 0.5, s * h * 0.08);
        ctx.quadraticCurveTo(len * 0.72, s * h * 0.3, len * 0.86, s * h * (fish.id === 'dragon' ? 0.05 : 0.42));
        ctx.stroke();
      }
    }
    // eye + mouth
    ctx.fillStyle = '#1c2430';
    ctx.beginPath(); ctx.arc(len * 0.38, -h * 0.1, Math.max(2.2, len * 0.028), 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.arc(len * 0.39, -h * 0.13, Math.max(0.9, len * 0.011), 0, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(40,45,40,0.5)'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(len * 0.5, h * 0.06, len * 0.035, 0.4, 2.2); ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

/* The angler on the dock. rodBend 0..1, castPose -1..1 swings the rod. */
function drawAngler(ctx, x, dockY, scale, rodBend, castPose, t, lampGlow){
  ctx.save();
  ctx.translate(x, dockY); ctx.scale(scale, scale);
  const bob = Math.sin(t * 1.6) * 1.2;
  // lantern post + glow
  const flick = 0.82 + 0.18 * Math.sin(t * 9.3) * Math.sin(t * 3.7);
  const glowR = 150 * lampGlow;
  const g = ctx.createRadialGradient(-52, -118, 4, -52, -118, glowR);
  g.addColorStop(0, `rgba(255,205,110,${0.5 * flick})`);
  g.addColorStop(0.4, `rgba(255,180,90,${0.2 * flick})`);
  g.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = g; ctx.fillRect(-52 - glowR, -118 - glowR, glowR * 2, glowR * 2);
  ctx.strokeStyle = '#2c2118'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-52, 0); ctx.lineTo(-52, -128); ctx.lineTo(-38, -128); ctx.stroke();
  ctx.fillStyle = '#3a2c1c'; ctx.fillRect(-46, -128, 16, 5);
  ctx.fillStyle = `rgba(255,214,130,${flick})`;
  ctx.beginPath(); ctx.ellipse(-38, -112, 8, 11, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(120,70,20,0.8)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.ellipse(-38, -112, 8, 11, 0, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-46, -112); ctx.lineTo(-30, -112); ctx.stroke();

  // legs + boots
  ctx.fillStyle = '#33415e';
  ctx.fillRect(-9, -44, 8, 40); ctx.fillRect(3, -44, 8, 40);
  ctx.fillStyle = '#241a12';
  ctx.fillRect(-12, -6, 13, 6); ctx.fillRect(2, -6, 13, 6);
  // coat (teal oilskin) with sway
  const sway = Math.sin(t * 1.6 + 0.6) * 1.6;
  ctx.fillStyle = '#2e6b62';
  ctx.beginPath();
  ctx.moveTo(-13, -96 + bob); ctx.quadraticCurveTo(0, -102 + bob, 13, -96 + bob);
  ctx.lineTo(16 + sway, -40); ctx.quadraticCurveTo(0, -34, -16 + sway, -40);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#26564f';
  ctx.fillRect(-16 + sway, -48, 32, 5);
  ctx.fillStyle = '#f2c14e'; ctx.fillRect(-3, -48, 7, 5);
  // head + straw hat
  ctx.fillStyle = '#e8b98d';
  ctx.beginPath(); ctx.arc(1, -108 + bob, 10.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#d9a94e';
  ctx.beginPath(); ctx.ellipse(1, -114 + bob, 21, 5.5, -0.06, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(1, -118 + bob, 11, 7, 0, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#b97e1e'; ctx.fillRect(-10, -117 + bob, 22, 3.4);
  // arms reach to the rod grip; grip swings with castPose
  const gripX = 26 + castPose * 16, gripY = -78 + bob - Math.abs(castPose) * 10 + rodBend * 7;
  ctx.strokeStyle = '#2e6b62'; ctx.lineWidth = 8.5;
  ctx.beginPath(); ctx.moveTo(9, -90 + bob); ctx.quadraticCurveTo(20, -84 + bob, gripX, gripY); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(7, -84 + bob); ctx.quadraticCurveTo(16, -74 + bob, gripX - 9, gripY + 6); ctx.stroke();
  ctx.fillStyle = '#e8b98d';
  ctx.beginPath(); ctx.arc(gripX, gripY, 4.6, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX - 9, gripY + 6, 4.4, 0, 7); ctx.fill();
  ctx.restore();
  return { gripX: x + (26 + castPose * 16) * scale, gripY: dockY + (-78 - Math.abs(castPose) * 10 + rodBend * 7) * scale };
}

/* Rod from grip toward angle; bend curves the tip toward the fish.
   Returns the tip position the line hangs from. */
function drawRod(ctx, grip, angle, length, bend, tipPull){
  const segs = 14;
  let px = grip.x, py = grip.y;
  const pts = [[px, py]];
  for (let i = 1; i <= segs; i++){
    const f = i / segs;
    const a = angle + bend * f * f * 0.85;
    px += Math.cos(a) * (length / segs);
    py += Math.sin(a) * (length / segs);
    if (tipPull && i === segs){ px = lerp(px, tipPull.x, bend * 0.35); py = lerp(py, tipPull.y, bend * 0.35); }
    pts.push([px, py]);
  }
  ctx.lineCap = 'round';
  for (let i = 1; i <= segs; i++){
    ctx.strokeStyle = i % 3 === 0 ? '#8a6a42' : '#6b4e2e';
    ctx.lineWidth = lerp(5.2, 1.4, i / segs);
    ctx.beginPath(); ctx.moveTo(pts[i - 1][0], pts[i - 1][1]); ctx.lineTo(pts[i][0], pts[i][1]); ctx.stroke();
  }
  // reel
  ctx.fillStyle = '#c8ccd4';
  ctx.beginPath(); ctx.arc(grip.x - 4, grip.y + 9, 6.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a828e';
  ctx.beginPath(); ctx.arc(grip.x - 4, grip.y + 9, 3, 0, 7); ctx.fill();
  return { x: pts[segs][0], y: pts[segs][1], pts };
}

function drawReeds(ctx, x, baseY, h, t, color, count, seed){
  ctx.strokeStyle = color; ctx.lineCap = 'round';
  for (let i = 0; i < count; i++){
    const rx = x + ((i * 37 + seed * 13) % 90) - 45;
    const rh = h * (0.65 + ((i * 29 + seed) % 40) / 100);
    const sway = Math.sin(t * 1.1 + i * 1.3 + seed) * 5;
    ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(rx, baseY);
    ctx.quadraticCurveTo(rx + sway * 0.4, baseY - rh * 0.6, rx + sway, baseY - rh);
    ctx.stroke();
    if (i % 3 === 0){ // cattail head
      ctx.fillStyle = '#6b4e2e';
      ctx.beginPath(); ctx.ellipse(rx + sway * 0.92, baseY - rh * 0.94, 3.4, 11, sway * 0.02, 0, 7); ctx.fill();
      ctx.strokeStyle = color;
    }
  }
}
