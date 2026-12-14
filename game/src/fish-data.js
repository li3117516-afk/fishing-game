// fish-data.js — every species, spot, bait and upgrade in 晚潮渔灯.
// Pure data plus tiny pure helpers; the game logic lives in game.js.
'use strict';

/* Rarity 1..5 drives the star row, the bite weights and the price.
   sizeCm is [smallest, largest]; kgPerCm converts length to weight.
   fight: strength = how hard it runs, stamina = how long it lasts. */
const FISH = [
  // ---- 芦苇湾 Reed Bay (starter spot) ----
  { id:'crucian',  name:'鲫鱼',     en:'Crucian Carp',   spot:'reed', rarity:1, sizeCm:[12,28],  kgPerCm:0.016, base:6,
    body:'#b8a86a', belly:'#e8dcb0', fin:'#8a7a44', pattern:'scales', fight:{strength:0.55, stamina:0.5},
    desc:'芦苇根边最常见的老朋友，熬汤一绝。' },
  { id:'whitebait',name:'银白条',   en:'Silver Whitebait',spot:'reed', rarity:1, sizeCm:[8,16],  kgPerCm:0.006, base:4,
    body:'#cfd8dc', belly:'#f4f8f9', fin:'#90a8b4', pattern:'plain',  fight:{strength:0.4, stamina:0.35},
    desc:'成群在水面翻银光，咬钩快得像闪电。' },
  { id:'carp',     name:'青鲤',     en:'River Carp',     spot:'reed', rarity:2, sizeCm:[25,55],  kgPerCm:0.030, base:16,
    body:'#7d8f57', belly:'#d9dcb4', fin:'#5a6b3a', pattern:'scales', fight:{strength:0.9, stamina:0.9},
    desc:'力气大、耐力足，溜它要有点耐心。' },
  { id:'catfish',  name:'塘鲺',     en:'Pond Catfish',   spot:'reed', rarity:2, sizeCm:[22,48],  kgPerCm:0.034, base:20,
    body:'#5d6d7a', belly:'#c3ccd2', fin:'#42525e', pattern:'plain',  fight:{strength:1.0, stamina:0.8},
    desc:'胡须探路，专爱在泥底拱来拱去。' },
  { id:'koi',      name:'锦鲤',     en:'Lucky Koi',      spot:'reed', rarity:4, sizeCm:[30,62],  kgPerCm:0.032, base:90,
    body:'#f2ede2', belly:'#ffffff', fin:'#e86a5e', pattern:'koi',    fight:{strength:1.1, stamina:1.1},
    desc:'红白相间，渔港人说钓到它一年好运。' },
  { id:'goldcru',  name:'金鲫',     en:'Golden Crucian', spot:'reed', rarity:5, sizeCm:[16,30],  kgPerCm:0.018, base:180,
    body:'#f2c14e', belly:'#ffe9a8', fin:'#d99a26', pattern:'scales', fight:{strength:0.8, stamina:0.9},
    desc:'通体鎏金，只在黄昏最后一缕光里现身。' },

  // ---- 深潭 Deep Pool ----
  { id:'perch',    name:'鳜鱼',     en:'Mandarin Fish',  spot:'deep', rarity:3, sizeCm:[24,46],  kgPerCm:0.036, base:46,
    body:'#a89858', belly:'#e6dcbc', fin:'#7a6a38', pattern:'spots',  fight:{strength:1.15, stamina:0.95},
    desc:'桃花流水鳜鱼肥，酒楼抢着要的贵客。' },
  { id:'bass',     name:'鲈鱼',     en:'Sea Bass',       spot:'deep', rarity:3, sizeCm:[30,65],  kgPerCm:0.028, base:52,
    body:'#8fa5ad', belly:'#eef3f4', fin:'#5f7a84', pattern:'stripes',fight:{strength:1.3, stamina:1.05},
    desc:'冲劲十足，第一下窜逃最要命。' },
  { id:'snakehead',name:'黑鱼',     en:'Snakehead',      spot:'deep', rarity:3, sizeCm:[35,72],  kgPerCm:0.030, base:58,
    body:'#4c5a4a', belly:'#b9c2ae', fin:'#33402f', pattern:'spots',  fight:{strength:1.45, stamina:1.2},
    desc:'凶悍的潭中霸主，咬钩从不试探。' },
  { id:'eel',      name:'河鳗',     en:'River Eel',      spot:'deep', rarity:4, sizeCm:[45,95],  kgPerCm:0.014, base:110,
    body:'#6b7a5e', belly:'#d8dcbe', fin:'#4c5a40', pattern:'plain',  fight:{strength:1.2, stamina:1.5},
    desc:'滑不溜手，耐力惊人，夜里最活跃。' },
  { id:'sturgeon', name:'鲟鱼',     en:'River Sturgeon', spot:'deep', rarity:5, sizeCm:[80,160], kgPerCm:0.045, base:320,
    body:'#7a7f8c', belly:'#d5d8e0', fin:'#565b68', pattern:'plain',  fight:{strength:1.9, stamina:1.9},
    desc:'活化石。深潭老人说它比桥还老。' },
  { id:'moonfish', name:'月光鱼',   en:'Moonfish',       spot:'deep', rarity:5, sizeCm:[20,38],  kgPerCm:0.020, base:260, nightOnly:true,
    body:'#b9c8e8', belly:'#eef2ff', fin:'#8fa5d8', pattern:'glow',   fight:{strength:0.95, stamina:1.0},
    desc:'鳞片映着月光，只在深夜浮出水面。' },

  // ---- 月桥 Moon Bridge ----
  { id:'trout',    name:'虹鳟',     en:'Rainbow Trout',  spot:'moon', rarity:3, sizeCm:[26,52],  kgPerCm:0.026, base:64,
    body:'#9db8a4', belly:'#f2e8dc', fin:'#c97a6a', pattern:'rainbow',fight:{strength:1.35, stamina:1.0},
    desc:'侧线一道彩虹，桥下冷水里的小精灵。' },
  { id:'ayu',      name:'香鱼',     en:'Sweetfish',      spot:'moon', rarity:4, sizeCm:[15,28],  kgPerCm:0.012, base:120,
    body:'#c8d4b8', belly:'#f4f6e8', fin:'#e8b23f', pattern:'plain',  fight:{strength:0.85, stamina:0.8},
    desc:'自带瓜果清香，一年只来一个月。' },
  { id:'salmon',   name:'大马哈鱼', en:'Chum Salmon',    spot:'moon', rarity:4, sizeCm:[50,90],  kgPerCm:0.040, base:170,
    body:'#a8b0a0', belly:'#e8e4d4', fin:'#7a8474', pattern:'stripes',fight:{strength:1.7, stamina:1.5},
    desc:'逆流而上的旅人，力气大得惊人。' },
  { id:'goldkoi',  name:'金锦鲤',   en:'Golden Koi',     spot:'moon', rarity:5, sizeCm:[35,70],  kgPerCm:0.034, base:380,
    body:'#f6d67c', belly:'#fff3cf', fin:'#e8a83f', pattern:'koi',    fight:{strength:1.4, stamina:1.4},
    desc:'月桥下的传说，鳞片像撒了金粉。' },
  { id:'dragon',   name:'龙须鲤',   en:'Dragon Whisker Carp', spot:'moon', rarity:5, sizeCm:[60,120], kgPerCm:0.050, base:520,
    body:'#8c6a4a', belly:'#e0cba8', fin:'#6b4e30', pattern:'scales', fight:{strength:2.1, stamina:2.1},
    desc:'长须垂水，跃出水面时像一条小龙。' },
  { id:'lantern',  name:'渔灯鱼',   en:'Lanternfish',    spot:'moon', rarity:5, sizeCm:[18,34],  kgPerCm:0.016, base:450, nightOnly:true,
    body:'#3d5a7c', belly:'#cfe0f2', fin:'#57c8b4', pattern:'glow',   fight:{strength:1.0, stamina:1.1},
    desc:'头顶一盏小灯，跟着你的渔灯游。' },
];

const SPOTS = [
  { id:'reed', name:'芦苇湾', en:'Reed Bay',    icon:'🌾', unlock:0,
    desc:'村口的浅湾，鲫鱼白条成群，新手练竿的好地方。' },
  { id:'deep', name:'老龙深潭', en:'Deep Pool', icon:'🌀', unlock:300,
    desc:'水深鱼大，鳜鱼鲈鱼黑鱼都在这儿，夜里还有月光鱼。' },
  { id:'moon', name:'月桥',     en:'Moon Bridge', icon:'🌉', unlock:900,
    desc:'石桥横跨冷水河，虹鳟香鱼与传说中的龙须鲤出没。' },
];

const BAITS = [
  { id:'worm',  name:'蚯蚓',   icon:'🪱', price:0,  rareBoost:0,    biteSpeed:1.0,
    desc:'免费管够' },
  { id:'dough', name:'香饵',   icon:'🍡', price:8,  rareBoost:0.6,  biteSpeed:1.25,
    desc:'8钱/竿 · 稀有+' },
  { id:'shrimp',name:'虾仁',   icon:'🦐', price:20, rareBoost:1.3,  biteSpeed:1.45,
    desc:'20钱/竿 · 稀有++' },
  { id:'moonb', name:'月光饵', icon:'🌙', price:45, rareBoost:2.4,  biteSpeed:1.7,
    desc:'45钱/竿 · 传说猎手' },
];

/* Three upgrade lines, four tiers each (tier 0 is what you start with). */
const UPGRADES = [
  { id:'rod', name:'鱼竿', icon:'🎣', tiers:[
    { name:'竹竿',     price:0,    power:1.0,  control:1.0,  desc:'村口砍的竹子' },
    { name:'碳素竿',   price:220,  power:1.18, control:1.15, desc:'抛得更远，溜鱼更稳' },
    { name:'大师竿',   price:650,  power:1.38, control:1.35, desc:'腰力十足，手感细腻' },
    { name:'龙骨竿',   price:1600, power:1.65, control:1.6,  desc:'传说中的竿，专降大物' },
  ]},
  { id:'line', name:'鱼线', icon:'🧵', tiers:[
    { name:'棉线',     price:0,    strength:1.0,  desc:'大鱼一挣就断' },
    { name:'尼龙线',   price:180,  strength:1.3,  desc:'结实了不少' },
    { name:'大力马线', price:560,  strength:1.7,  desc:'细如发丝，韧如钢丝' },
    { name:'天蚕丝线', price:1400, strength:2.3,  desc:'几乎不会断的传说线' },
  ]},
  { id:'lamp', name:'渔灯', icon:'🏮', tiers:[
    { name:'小油灯',   price:0,    glow:1.0, nightBoost:0,   desc:'照亮脚边一小圈' },
    { name:'马灯',     price:200,  glow:1.35, nightBoost:0.7, desc:'夜里稀有鱼更爱来' },
    { name:'琉璃灯',   price:600,  glow:1.7, nightBoost:1.5, desc:'灯光洒满半个水面' },
    { name:'长明灯',   price:1500, glow:2.1, nightBoost:2.6, desc:'传说鱼循着灯光而来' },
  ]},
];

const RARITY_NAMES = ['', '常见', '普通', '珍贵', '稀有', '传说'];
const RARITY_WEIGHTS = [0, 100, 55, 26, 10, 3.2];

function fishById(id){ return FISH.find(f => f.id === id); }
function spotById(id){ return SPOTS.find(s => s.id === id); }
function baitById(id){ return BAITS.find(b => b.id === id); }
function upgradeById(id){ return UPGRADES.find(u => u.id === id); }
function starsHtml(rarity){
  let out = '';
  for (let i = 1; i <= 5; i++) out += i <= rarity ? '★' : '<span class="off">★</span>';
  return out;
}
