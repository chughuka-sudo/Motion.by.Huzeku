(() => {
'use strict';

const TAU = Math.PI * 2, PI = Math.PI;
const canvas = document.getElementById('stage');
const ctx = canvas.getContext('2d');

const cfg = { speed: 1, featherDensity: 1, particleDensity: 1, glowIntensity: 0.5, sparkleAmount: 1, featherSize: 1 };

let W = 0, H = 0, DPR = 1;
let M = null;
let seed = (Math.random() * 1e9) | 0;
let rng = Math.random;
let peacock = null;
let p = 0, playing = true, complete = false;
let lastTs = 0, simT = 0;
let tailCache = null, tailCtx = null, bodyCache = null, bodyCtx = null;
let sparkles = [], spawnAcc = 0;
let rszT = null, glowT = null;

function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function norm(v, a, b) { return clamp((v - a) / (b - a), 0, 1); }
function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
function easeOutBack(t) { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }
function mulberry32(a) {
  return function () {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function hexA(hex, a) {
  const h = hex.replace('#', '');
  return `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
}

const STRAND_COLORS = [
  [110, 170, 255], [60, 110, 235], [130, 225, 255],
  [150, 120, 255], [35, 80, 200], [90, 255, 245]
];
const PARTICLE_COLORS = {
  cyan: ['#c8feff', '#3ee6ff'],
  blue: ['#9cc2ff', '#2050ff'],
  white: ['#ffffff', '#bcd9ff'],
  ice: ['#e6fbff', '#6cd9ff'],
  gold: ['#fff1cc', '#ffb84d']
};
let SPRITES = null;

function makeSprite(core, edge) {
  const c = document.createElement('canvas');
  c.width = c.height = 48;
  const g = c.getContext('2d');
  const rg = g.createRadialGradient(24, 24, 0, 24, 24, 24);
  rg.addColorStop(0, core);
  rg.addColorStop(0.28, edge);
  rg.addColorStop(1, hexA(edge, 0));
  g.fillStyle = rg;
  g.fillRect(0, 0, 48, 48);
  return c;
}
function initSprites() {
  SPRITES = {};
  for (const k in PARTICLE_COLORS) SPRITES[k] = makeSprite(PARTICLE_COLORS[k][0], PARTICLE_COLORS[k][1]);
}
function drawSprite(g, col, x, y, d, alpha) {
  if (alpha <= 0.004 || !SPRITES[col]) return;
  const prev = g.globalAlpha;
  g.globalAlpha = Math.min(1, alpha);
  const s = Math.max(1, d * 3);
  g.drawImage(SPRITES[col], x - s / 2, y - s / 2, s, s);
  g.globalAlpha = prev;
}

function computeMetrics() {
  W = window.innerWidth; H = window.innerHeight;
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * DPR);
  canvas.height = Math.round(H * DPR);
  canvas.style.width = W + 'px';
  canvas.style.height = H + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const cx = W / 2;
  const maxR = Math.min(W * 0.415, H * 0.74);
  return {
    cx, maxR,
    fanX: cx, fanY: H * 0.795,
    bodyRX: maxR * 0.115, bodyRY: maxR * 0.135,
    torsoY: H * 0.775,
    headR: maxR * 0.048
  };
}

function bez(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y
  };
}

function featherPoint(f, t, st) {
  const bend = f.bend + (st ? st.bendJit : 0);
  const wob = f.wobAmp * (st ? st.wobMul : 1);
  const ang = f.ang + bend * Math.pow(t, 1.5)
    + Math.sin(t * f.wobFreq * PI + f.wobPhase + (st ? st.wobPh : 0)) * wob * t;
  const r = f.len * (st ? st.lenMul : 1) * Math.pow(t, 0.97);
  return { x: M.fanX + Math.cos(ang) * r, y: M.fanY + Math.sin(ang) * r };
}

function createEyePattern(f) {
  const r = Math.max(9, f.len * 0.082 * (0.78 + rng() * 0.5));
  const pos = featherPoint(f, f.eyeT, null);
  const pals = [
    { ring: '#54f2ff', ball: '#1d3ed6', deep: '#0a1560', core: '#eaffff' },
    { ring: '#67fff2', ball: '#2450ff', deep: '#0b1a70', core: '#f2ffff' },
    { ring: '#49d8ff', ball: '#1736bd', deep: '#070f4e', core: '#dcffff' }
  ];
  f.eye = {
    x: pos.x, y: pos.y, r,
    rot: f.tangent + (rng() - 0.5) * 0.12,
    squash: 0.88 + rng() * 0.24,
    pal: pals[Math.floor(rng() * pals.length)],
    glow: 0.8 + rng() * 0.4,
    bloomStart: 80, bloomDur: 4, stamped: false
  };
}

function createFeather(i, total) {
  const SPREAD = PI * 1.04;
  const phi = ((i + 0.5) / total - 0.5) * SPREAD;
  const cb = 1 - Math.abs(phi) / (SPREAD / 2);
  const f = {
    phi, cb, rank: 0,
    ang: -PI / 2 + phi,
    len: M.maxR * (0.52 + 0.48 * Math.pow(cb, 0.75)) * (0.9 + rng() * 0.16) * cfg.featherSize,
    bend: (phi >= 0 ? 1 : -1) * (0.05 + rng() * 0.12),
    wobAmp: (0.04 + rng() * 0.08) * (0.4 + cb * 0.6),
    wobFreq: 1.2 + rng() * 1.8,
    wobPhase: rng() * TAU,
    spineW: 1.1 + rng() * 0.8,
    strands: [],
    eyeT: 0.80 + rng() * 0.06,
    spineStart: 30, spineEnd: 40, strandStart: 40, strandEnd: 50,
    stamped: false
  };
  const sc = 8 + Math.floor(rng() * 5);
  for (let s = 0; s < sc; s++) {
    f.strands.push({
      bendJit: (rng() - 0.5) * 0.10,
      lenMul: 0.86 + rng() * 0.16,
      wobMul: 0.5 + rng(),
      wobPh: rng() * TAU,
      w: 0.35 + rng() * 1.05,
      a: 0.22 + rng() * 0.5,
      col: STRAND_COLORS[Math.floor(rng() * STRAND_COLORS.length)]
    });
  }
  const ep = featherPoint(f, f.eyeT, null);
  const e2 = featherPoint(f, f.eyeT - 0.05, null);
  f.tangent = Math.atan2(ep.y - e2.y, ep.x - e2.x);
  f.tip = featherPoint(f, 1, null);
  const tN = featherPoint(f, 0.92, null);
  f.tipAng = Math.atan2(f.tip.y - tN.y, f.tip.x - tN.x);
  createEyePattern(f);
  return f;
}

function createBody() {
  const cx = M.cx, ty = M.torsoY, rx = M.bodyRX, ry = M.bodyRY;
  const headR = M.headR;
  const base = { x: cx, y: ty - ry * 0.5 };
  const neckLen = M.maxR * 0.34;
  const head = { x: cx, y: base.y - neckLen };
  const c1 = { x: cx + rx * 0.95, y: base.y - neckLen * 0.30 };
  const c2 = { x: cx - rx * 1.15, y: base.y - neckLen * 0.62 };
  const neckPts = [];
  for (let i = 0; i <= 26; i++) neckPts.push(bez(base, c1, c2, head, i / 26));
  const crest = [];
  for (let i = 0; i < 5; i++)
    crest.push({ a: -PI / 2 + (i - 2) * 0.22, len: headR * (1.5 + ((i % 2) ? 0.5 : 0)) });
  const hipY = ty + ry * 0.55, footY = hipY + M.maxR * 0.105;
  const legs = [
    { x1: cx - rx * 0.42, y1: hipY, x2: cx - rx * 0.60, y2: footY, foot: M.maxR * 0.028 },
    { x1: cx + rx * 0.42, y1: hipY, x2: cx + rx * 0.60, y2: footY, foot: M.maxR * 0.028 }
  ];
  return { torso: { x: cx, y: ty, rx, ry }, neckPts, head, headR, crest, legs, bodyStamped: false };
}

function buildForm() {
  const P = [];
  const add = (x, y, ap, col, s) => {
    const a = rng() * TAU, d = 40 + rng() * 85;
    P.push({
      tx: x, ty: y, sx: x + Math.cos(a) * d, sy: y + Math.sin(a) * d,
      ap, pa: 0.5 + rng() * 0.5, s, col, ts: 1 + rng() * 2, ph: rng() * TAU
    });
  };
  const bcol = () => { const r = rng(); return r < 0.42 ? 'cyan' : r < 0.72 ? 'blue' : r < 0.9 ? 'ice' : 'white'; };
  for (const L of peacock.legs)
    for (let i = 0; i < 8; i++) {
      const t = i / 7;
      add(lerp(L.x1, L.x2, t), lerp(L.y1, L.y2, t), 10 + rng() * 3, bcol(), 0.6 + rng() * 1.1);
    }
  for (let i = 0; i < 38; i++) {
    const a = rng() * TAU;
    add(peacock.torso.x + Math.cos(a) * peacock.torso.rx, peacock.torso.y + Math.sin(a) * peacock.torso.ry,
      12 + rng() * 4, bcol(), 0.7 + rng() * 1.4);
  }
  for (let i = 0; i < 26; i++) {
    const a = rng() * TAU, rr = Math.sqrt(rng());
    add(peacock.torso.x + Math.cos(a) * peacock.torso.rx * rr * 0.85,
      peacock.torso.y + Math.sin(a) * peacock.torso.ry * rr * 0.85,
      13 + rng() * 6, bcol(), 0.6 + rng() * 1.2);
  }
  const np = peacock.neckPts.length;
  for (let i = 0; i < np; i += 1)
    add(peacock.neckPts[i].x, peacock.neckPts[i].y, 16 + (i / (np - 1)) * 7, bcol(), 0.6 + rng() * 1.1);
  for (let i = 0; i < 14; i++) {
    const a = rng() * TAU;
    add(peacock.head.x + Math.cos(a) * peacock.headR, peacock.head.y + Math.sin(a) * peacock.headR,
      21.5 + rng() * 2.5, bcol(), 0.6 + rng() * 1.0);
  }
  for (const st of peacock.crest) {
    const x0 = peacock.head.x, y0 = peacock.head.y - peacock.headR * 0.85;
    add(x0 + Math.cos(st.a) * st.len, y0 + Math.sin(st.a) * st.len, 23.5 + rng() * 2, 'cyan', 0.9 + rng());
  }
  peacock.form = P;
}

function createParticles() {
  const arr = [];
  const n = Math.round(2300 * cfg.particleDensity);
  const fs = peacock.feathers;
  const weights = fs.map(f => 0.3 + 0.7 * f.cb);
  const totW = weights.reduce((a, b) => a + b, 0);
  for (let i = 0; i < n; i++) {
    let r = rng() * totW, fi = 0;
    while (fi < weights.length - 1 && r > weights[fi]) { r -= weights[fi]; fi++; }
    const f = fs[fi];
    const t = Math.min(Math.pow(rng(), 1.55), 0.985);
    const bp = featherPoint(f, t, null);
    const bt = featherPoint(f, Math.max(0, t - 0.03), null);
    let dx = bp.x - bt.x, dy = bp.y - bt.y;
    const dl = Math.hypot(dx, dy) || 1;
    dx /= dl; dy /= dl;
    const off = (rng() - 0.5) * (6 + f.len * 0.06 * (0.3 + t));
    const cr = rng();
    arr.push({
      bx: bp.x + (-dy) * off, by: bp.y + dx * off,
      wa: 0.5 + rng() * 1.8, ws: 0.4 + rng() * 1.2, wp: rng() * TAU,
      size: 0.5 + rng() * 2.5, a: 0.22 + rng() * 0.62,
      ts: 0.6 + rng() * 2.2, tp: rng() * TAU,
      col: cr < 0.36 ? 'cyan' : cr < 0.66 ? 'blue' : cr < 0.84 ? 'white' : cr < 0.95 ? 'ice' : 'gold',
      late: rng() < 0.32
    });
  }
  return arr;
}

function createPeacock() {
  M = computeMetrics();
  rng = mulberry32(seed);
  const feathers = [];
  const n = Math.round(clamp(50 * cfg.featherDensity, 36, 64));
  for (let i = 0; i < n; i++) feathers.push(createFeather(i, n));
  const order = [...feathers.keys()].sort((a, b) => Math.abs(feathers[a].phi) - Math.abs(feathers[b].phi));
  order.forEach((idx, rank) => {
    const f = feathers[idx];
    f.rank = rank / (n - 1 || 1);
    f.spineStart = 24 + f.rank * 15 + rng() * 1.5;
    f.spineEnd = f.spineStart + 13 + rng() * 3;
    f.strandStart = f.spineEnd - 3;
    f.strandEnd = f.strandStart + 12 + rng() * 3;
    f.eye.bloomStart = 74.5 + f.rank * 12 + rng() * 1.5;
    f.eye.bloomDur = 3.5 + rng() * 1.5;
  });
  peacock = { feathers };
  Object.assign(peacock, createBody());
  buildForm();
  peacock.particles = createParticles();
  peacock.travelers = [];
  for (let i = 0; i < 24; i++) peacock.travelers.push(newTraveler(false));
  peacock.seeds = [];
  for (let i = 0; i < 30; i++) {
    const cr = rng();
    peacock.seeds.push({
      x: M.cx + (rng() - 0.5) * M.maxR * 0.34,
      y: H * 0.8 + (rng() - 0.5) * H * 0.05,
      s: 0.6 + rng() * 1.6, ph: rng() * TAU, ws: rng(),
      col: cr < 0.6 ? 'cyan' : cr < 0.82 ? 'white' : 'gold'
    });
  }
  tailCache = document.createElement('canvas');
  tailCache.width = canvas.width; tailCache.height = canvas.height;
  tailCtx = tailCache.getContext('2d');
  tailCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  bodyCache = document.createElement('canvas');
  bodyCache.width = canvas.width; bodyCache.height = canvas.height;
  bodyCtx = bodyCache.getContext('2d');
  bodyCtx.setTransform(DPR, 0, 0, DPR, 0, 0);
  sparkles = []; spawnAcc = 0;
}

function strokePartialPath(g, fn, K, prog, style) {
  const segs = [[0, 0.45, 1], [0.45, 0.78, 0.62], [0.78, 1, 0.36]];
  g.strokeStyle = style.col;
  for (const [a, b, wm] of segs) {
    const t0 = a * prog, t1 = Math.min(b, 1) * prog;
    if (t1 <= t0) continue;
    g.lineWidth = Math.max(0.25, style.w * wm);
    g.beginPath();
    const steps = Math.max(2, Math.ceil(K * (t1 - t0)));
    for (let i = 0; i <= steps; i++) {
      const q = lerp(t0, t1, i / steps);
      const pt = fn(q);
      if (i) g.lineTo(pt.x, pt.y); else g.moveTo(pt.x, pt.y);
    }
    g.stroke();
  }
}

function drawFeather(g, f, pr) {
  const sp = norm(pr, f.spineStart, f.spineEnd);
  const stp = norm(pr, f.strandStart, f.strandEnd);
  if (sp <= 0 && stp <= 0) return;
  g.save();
  g.globalCompositeOperation = 'lighter';
  g.lineCap = 'round';
  if (sp > 0)
    strokePartialPath(g, t => featherPoint(f, t, null), 40, sp, { w: f.spineW, col: 'rgba(70,120,235,0.5)' });
  if (stp > 0)
    for (const s of f.strands)
      strokePartialPath(g, t => featherPoint(f, t, s), 36, stp,
        { w: s.w, col: `rgba(${s.col[0]},${s.col[1]},${s.col[2]},${s.a})` });
  g.restore();
}

function teardropPath(g, s) {
  const r = s * 0.95, cx = -s * 0.30;
  g.beginPath();
  g.moveTo(s * 1.5, 0);
  g.bezierCurveTo(s * 0.6, -s * 0.35, s * 0.42, -r, cx, -r);
  g.arc(cx, 0, r, -PI / 2, PI / 2, true);
  g.bezierCurveTo(s * 0.42, r, s * 0.6, s * 0.35, s * 1.5, 0);
  g.closePath();
}

function drawEye(g, e, bloomRaw) {
  if (bloomRaw <= 0) return;
  const bl = clamp(bloomRaw, 0, 1);
  const eb = easeOutBack(bl);
  const s = e.r * Math.max(0.06, eb);
  g.save();
  g.translate(e.x, e.y);
  g.rotate(e.rot);
  g.scale(1, e.squash);
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = 0.55 * bl;
  teardropPath(g, s * 1.45);
  g.fillStyle = 'rgba(3,8,22,0.85)';
  g.fill();
  g.globalAlpha = 0.6 * bl;
  g.strokeStyle = 'rgba(10,20,60,0.9)';
  g.lineWidth = 0.7;
  for (let i = -1; i <= 1; i++) {
    g.beginPath();
    g.moveTo(s * 0.7, 0);
    g.quadraticCurveTo(s * 1.5, i * s * 0.35, s * 2.35, i * s * 0.55);
    g.stroke();
  }
  g.globalCompositeOperation = 'lighter';
  if (bl < 1) {
    g.globalAlpha = (1 - bl) * 0.75;
    g.strokeStyle = '#aef4ff';
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(0, 0, s * (1.15 + (1 - bl) * 2.1), 0, TAU);
    g.stroke();
  }
  g.globalAlpha = Math.min(1, bl * 1.25) * 0.55 * e.glow * cfg.glowIntensity;
  const og = g.createRadialGradient(0, 0, s * 0.3, 0, 0, s * 2.7);
  og.addColorStop(0, 'rgba(90,215,255,0.6)');
  og.addColorStop(1, 'rgba(90,215,255,0)');
  g.fillStyle = og;
  g.beginPath();
  g.arc(0, 0, s * 2.7, 0, TAU);
  g.fill();
  g.globalCompositeOperation = 'source-over';
  g.globalAlpha = bl;
  const bg = g.createLinearGradient(-s * 1.3, 0, s * 1.3, 0);
  bg.addColorStop(0, '#3f6dff');
  bg.addColorStop(0.55, e.pal.ball);
  bg.addColorStop(1, '#0d1d88');
  teardropPath(g, s);
  g.fillStyle = bg;
  g.fill();
  g.strokeStyle = 'rgba(160,225,255,0.45)';
  g.lineWidth = Math.max(0.5, s * 0.045);
  g.stroke();
  teardropPath(g, s * 0.62);
  g.strokeStyle = e.pal.ring;
  g.lineWidth = Math.max(0.9, s * 0.16);
  g.stroke();
  teardropPath(g, s * 0.44);
  g.fillStyle = e.pal.deep;
  g.fill();
  g.globalCompositeOperation = 'lighter';
  const cg = g.createRadialGradient(s * 0.05, 0, 0, s * 0.05, 0, s * 0.32);
  cg.addColorStop(0, '#ffffff');
  cg.addColorStop(0.45, e.pal.core);
  cg.addColorStop(1, 'rgba(130,240,255,0)');
  g.fillStyle = cg;
  g.beginPath();
  g.arc(0, 0, s * 0.36, 0, TAU);
  g.fill();
  g.restore();
}

function drawBody(g, pr) {
  const B = peacock;
  const legP = norm(pr, 10, 13.5);
  const torP = easeOutCubic(norm(pr, 12.5, 19));
  const neckP = norm(pr, 16.5, 23);
  const headP = easeOutBack(norm(pr, 21.3, 25));
  const creP = norm(pr, 23, 27.5);
  g.save();
  if (legP > 0) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = legP * 0.14;
    const fy = B.legs[0].y2;
    const gg = g.createRadialGradient(M.cx, fy, 0, M.cx, fy, B.torso.rx * 2.6);
    gg.addColorStop(0, 'rgba(60,140,255,0.5)');
    gg.addColorStop(1, 'rgba(60,140,255,0)');
    g.fillStyle = gg;
    g.beginPath();
    g.ellipse(M.cx, fy, B.torso.rx * 2.6, B.torso.rx * 0.55, 0, 0, TAU);
    g.fill();
    g.restore();
    g.lineCap = 'round';
    for (const L of B.legs) {
      const ex = lerp(L.x1, L.x2, legP), ey = lerp(L.y1, L.y2, legP);
      g.strokeStyle = 'rgba(70,150,230,0.30)';
      g.lineWidth = 3.4;
      g.beginPath(); g.moveTo(L.x1, L.y1); g.lineTo(ex, ey); g.stroke();
      g.strokeStyle = '#0d1a2b';
      g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(L.x1, L.y1); g.lineTo(ex, ey); g.stroke();
      if (legP > 0.96) {
        g.strokeStyle = '#0d1a2b';
        g.lineWidth = 1.6;
        g.beginPath(); g.moveTo(L.x2 - L.foot, L.y2); g.lineTo(L.x2 + L.foot, L.y2); g.stroke();
      }
    }
  }
  if (torP > 0) {
    g.save();
    g.translate(B.torso.x, B.torso.y);
    const k = 0.72 + 0.28 * torP;
    g.scale(k, k);
    g.globalAlpha = torP;
    const gr = g.createRadialGradient(-B.torso.rx * 0.3, -B.torso.ry * 0.35, B.torso.ry * 0.1, 0, 0, B.torso.ry * 1.15);
    gr.addColorStop(0, '#2b6ae0');
    gr.addColorStop(0.35, '#153fbb');
    gr.addColorStop(0.7, '#0a2070');
    gr.addColorStop(1, '#050f34');
    g.fillStyle = gr;
    g.beginPath();
    g.ellipse(0, 0, B.torso.rx, B.torso.ry, 0, 0, TAU);
    g.fill();
    g.globalCompositeOperation = 'lighter';
    const sh = g.createRadialGradient(-B.torso.rx * 0.4, -B.torso.ry * 0.45, 0, -B.torso.rx * 0.4, -B.torso.ry * 0.45, B.torso.rx * 1.2);
    sh.addColorStop(0, 'rgba(110,230,255,0.35)');
    sh.addColorStop(1, 'rgba(110,230,255,0)');
    g.fillStyle = sh;
    g.beginPath();
    g.ellipse(0, 0, B.torso.rx, B.torso.ry, 0, 0, TAU);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = 'rgba(120,220,255,0.35)';
    g.lineWidth = 1.1;
    g.beginPath();
    g.ellipse(0, 0, B.torso.rx, B.torso.ry, 0, 0, TAU);
    g.stroke();
    g.restore();
  }
  if (neckP > 0) {
    const cnt = Math.max(2, Math.ceil(neckP * B.neckPts.length));
    for (let i = 0; i < cnt; i++) {
      const q = B.neckPts[i];
      const k = i / (B.neckPts.length - 1);
      const rr = lerp(B.torso.rx * 0.5, B.headR * 0.78, k);
      g.fillStyle = `rgb(${Math.round(lerp(14, 60, k))},${Math.round(lerp(52, 208, k))},${Math.round(lerp(150, 255, k))})`;
      g.beginPath();
      g.arc(q.x, q.y, rr, 0, TAU);
      g.fill();
    }
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(150,240,255,0.5)';
    g.lineWidth = 1.3;
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i < cnt; i++) {
      const q = B.neckPts[i];
      const q2 = B.neckPts[Math.min(i + 1, B.neckPts.length - 1)];
      const q0 = B.neckPts[Math.max(i - 1, 0)];
      let tx = q2.x - q0.x, ty = q2.y - q0.y;
      const tl = Math.hypot(tx, ty) || 1;
      const off = -lerp(B.torso.rx * 0.18, B.headR * 0.3, i / (B.neckPts.length - 1));
      const hx = q.x + (-ty / tl) * off, hy = q.y + (tx / tl) * off;
      if (i) g.lineTo(hx, hy); else g.moveTo(hx, hy);
    }
    g.stroke();
    g.restore();
  }
  if (headP > 0) {
    const hd = B.head, r = Math.max(0.5, B.headR * headP);
    const hg = g.createRadialGradient(hd.x - r * 0.3, hd.y - r * 0.4, r * 0.15, hd.x, hd.y, r * 1.2);
    hg.addColorStop(0, '#49d6ff');
    hg.addColorStop(0.5, '#1663d4');
    hg.addColorStop(1, '#0a2a78');
    g.fillStyle = hg;
    g.beginPath();
    g.arc(hd.x, hd.y, r, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(140,235,255,0.5)';
    g.lineWidth = 1;
    g.stroke();
    g.fillStyle = '#cdd9ec';
    g.strokeStyle = '#0a1524';
    g.lineWidth = 0.8;
    g.beginPath();
    g.moveTo(hd.x - r * 0.30, hd.y + r * 0.55);
    g.lineTo(hd.x + r * 0.30, hd.y + r * 0.55);
    g.lineTo(hd.x, hd.y + r * 1.35);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#04122a';
    g.beginPath();
    g.arc(hd.x + r * 0.32, hd.y - r * 0.12, r * 0.20, 0, TAU);
    g.fill();
    g.save();
    g.globalCompositeOperation = 'lighter';
    drawSprite(g, 'white', hd.x + r * 0.36, hd.y - r * 0.17, r * 0.14, 0.9 * cfg.glowIntensity);
    g.restore();
  }
  if (creP > 0) {
    g.lineCap = 'round';
    B.crest.forEach((st, i) => {
      const gp = clamp(creP * B.crest.length - i, 0, 1);
      if (gp <= 0) return;
      const x0 = B.head.x, y0 = B.head.y - B.headR * 0.85;
      const x1 = x0 + Math.cos(st.a) * st.len * gp, y1 = y0 + Math.sin(st.a) * st.len * gp;
      g.strokeStyle = '#2fa8ff';
      g.lineWidth = 1;
      g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
      if (gp > 0.85) {
        g.save();
        g.globalCompositeOperation = 'lighter';
        drawSprite(g, 'cyan', x1, y1, B.headR * 0.16, (gp - 0.85) / 0.15 * 0.9 * cfg.glowIntensity);
        g.restore();
      }
    });
  }
  g.restore();
}

function drawFormation(c) {
  if (!peacock.form) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const q of peacock.form) {
    if (peacock.bodyStamped) {
      if (c > q.ap)
        drawSprite(ctx, q.col, q.tx, q.ty, q.s * 0.9,
          q.pa * 0.4 * (0.55 + 0.45 * Math.sin(simT * q.ts * 1.3 + q.ph)) * cfg.glowIntensity);
    } else {
      const al = norm(c, q.ap, q.ap + 3.0);
      if (al > 0) {
        const e = easeOutCubic(al);
        drawSprite(ctx, q.col, lerp(q.sx, q.tx, e), lerp(q.sy, q.ty, e),
          q.s * (0.7 + 0.5 * e), q.pa * al * cfg.glowIntensity);
      }
    }
  }
  ctx.restore();
}

function drawBreathing() {
  const pu = 0.5 + 0.5 * Math.sin(simT * 1.3);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const t = peacock.torso;
  const a = (0.05 + 0.05 * pu) * cfg.glowIntensity;
  const g = ctx.createRadialGradient(t.x, t.y - t.ry * 0.2, 0, t.x, t.y, t.rx * 2.6);
  g.addColorStop(0, `rgba(70,180,255,${a})`);
  g.addColorStop(1, 'rgba(70,180,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(t.x, t.y, t.rx * 2.6, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawCenterGlow(c) {
  const a = (norm(c, 28, 70) * 0.5 + norm(c, 90, 100)) * 0.16 * cfg.glowIntensity;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (a > 0.003) {
    const gx = M.cx, gy = M.fanY - M.maxR * 0.18;
    const gr = ctx.createRadialGradient(gx, gy, 0, gx, gy, M.maxR * 0.85);
    gr.addColorStop(0, `rgba(70,170,255,${a})`);
    gr.addColorStop(0.5, `rgba(40,110,240,${a * 0.5})`);
    gr.addColorStop(1, 'rgba(20,60,180,0)');
    ctx.fillStyle = gr;
    ctx.fillRect(gx - M.maxR, gy - M.maxR, M.maxR * 2, M.maxR * 2);
  }
  const a2 = norm(c, 90, 100) * 0.22 * cfg.glowIntensity;
  if (a2 > 0.003) {
    const hx = M.cx, hy = M.fanY - M.maxR * 0.05;
    const hr = ctx.createRadialGradient(hx, hy, 0, hx, hy, M.maxR * 0.22);
    hr.addColorStop(0, `rgba(150,230,255,${a2})`);
    hr.addColorStop(1, 'rgba(150,230,255,0)');
    ctx.fillStyle = hr;
    ctx.fillRect(hx - M.maxR * 0.25, hy - M.maxR * 0.25, M.maxR * 0.5, M.maxR * 0.5);
  }
  ctx.restore();
}

function renderParticles(c) {
  const fade = norm(c, 90, 99);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const q of peacock.particles) {
    let al = q.a * (0.55 + 0.45 * Math.sin(simT * q.ts + q.tp));
    if (q.late) al *= fade;
    if (al <= 0.01) continue;
    if (((simT * 7 + q.tp * 11) % 4) < 0.10) al = Math.min(1, al * 2.1);
    const wx = Math.sin(simT * q.ws + q.wp) * q.wa;
    const wy = Math.cos(simT * q.ws * 0.83 + q.wp * 1.7) * q.wa * 0.8;
    drawSprite(ctx, q.col, q.bx + wx, q.by + wy, q.size * 1.6, al * cfg.glowIntensity);
  }
  ctx.restore();
}

function newTraveler(fresh) {
  return {
    fi: Math.floor(Math.random() * peacock.feathers.length),
    t: fresh ? 0 : Math.random() * 0.2,
    spd: 0.10 + Math.random() * 0.12,
    a: 0.5 + Math.random() * 0.5
  };
}
function updateTravelers(dt) {
  for (let i = 0; i < peacock.travelers.length; i++) {
    const tr = peacock.travelers[i];
    tr.t += dt * tr.spd * (0.4 + 0.8 * cfg.speed);
    if (tr.t > 1.25) peacock.travelers[i] = newTraveler(true);
  }
}
function drawTravelers(c) {
  const gate = norm(c, 38, 62);
  if (gate <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const tr of peacock.travelers) {
    const f = peacock.feathers[tr.fi];
    const tt = Math.min(tr.t, 1);
    const pt = featherPoint(f, tt, null);
    const a = tr.a * gate * Math.sin(PI * Math.min(tr.t / 1.15, 1));
    drawSprite(ctx, 'white', pt.x, pt.y, 2.6, a * 0.95 * cfg.glowIntensity);
    if (tt > 0.05) {
      const p2 = featherPoint(f, tt - 0.045, null);
      drawSprite(ctx, 'cyan', p2.x, p2.y, 1.9, a * 0.55);
    }
    if (tt > 0.1) {
      const p3 = featherPoint(f, tt - 0.09, null);
      drawSprite(ctx, 'blue', p3.x, p3.y, 1.4, a * 0.32);
    }
  }
  ctx.restore();
}

function spawnSparkle() {
  const fs = peacock.feathers;
  const f = fs[Math.floor(Math.random() * fs.length)];
  const t = Math.min(Math.pow(Math.random(), 1.4), 0.99);
  const pt = featherPoint(f, t, null);
  const cr = Math.random();
  sparkles.push({
    x: pt.x + (Math.random() - 0.5) * 14,
    y: pt.y + (Math.random() - 0.5) * 14,
    life: 0, max: 0.35 + Math.random() * 0.7,
    size: 0.8 + Math.random() * 2.6,
    col: cr < 0.35 ? 'white' : cr < 0.65 ? 'cyan' : cr < 0.88 ? 'ice' : 'gold'
  });
}
function updateSparkles(dt) {
  spawnAcc += dt * (1.2 + 16 * cfg.sparkleAmount) * norm(p, 40, 100) * (playing ? 1 : 0.3);
  while (spawnAcc >= 1) {
    spawnAcc -= 1;
    if (sparkles.length < 380) spawnSparkle();
  }
  for (let i = sparkles.length - 1; i >= 0; i--) {
    sparkles[i].life += dt;
    if (sparkles[i].life >= sparkles[i].max) sparkles.splice(i, 1);
  }
}
function drawSparkles() {
  if (!sparkles.length) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const sp of sparkles) {
    const a = Math.sin(PI * sp.life / sp.max);
    drawSprite(ctx, sp.col, sp.x, sp.y, sp.size * (0.5 + a), a * 0.85 * cfg.glowIntensity);
    if (sp.size > 2.1) {
      ctx.strokeStyle = `rgba(255,255,255,${a * 0.45})`;
      ctx.lineWidth = 0.7;
      const L = sp.size * 2.6 * a;
      ctx.beginPath();
      ctx.moveTo(sp.x - L, sp.y); ctx.lineTo(sp.x + L, sp.y);
      ctx.moveTo(sp.x, sp.y - L); ctx.lineTo(sp.x, sp.y + L);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawShimmer(c) {
  const gate = norm(c, 55, 100) * cfg.glowIntensity;
  if (gate <= 0.01) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const fs = peacock.feathers, n = fs.length;
  for (let i = 0; i < 5; i++) {
    const f = fs[Math.floor((simT * 2.2 + i * n / 5) % n)];
    const t = (simT * 0.13 + i * 0.211) % 1;
    const pt = featherPoint(f, t, null);
    drawSprite(ctx, i % 2 ? 'ice' : 'cyan', pt.x, pt.y, 2.2,
      gate * 0.30 * (0.6 + 0.4 * Math.sin(simT * 3 + i)));
  }
  ctx.restore();
}

function drawGoldTips(c) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const f of peacock.feathers) {
    const ga = norm(c, 89 + f.rank * 9, 96.5);
    if (ga <= 0) continue;
    const tw = 0.55 + 0.45 * Math.sin(simT * 2.1 + f.phi * 23 + f.rank * 7);
    drawSprite(ctx, 'gold', f.tip.x, f.tip.y, 2.1, ga * tw * 0.9 * cfg.glowIntensity);
    ctx.save();
    ctx.translate(f.tip.x, f.tip.y);
    ctx.rotate(f.tipAng);
    ctx.scale(1, 0.62);
    const s = (2.2 + f.len * 0.012) * (0.75 + 0.25 * tw) * ga;
    const dg = ctx.createLinearGradient(-s * 1.4, 0, s * 1.25, 0);
    dg.addColorStop(0, 'rgba(255,190,80,0)');
    dg.addColorStop(0.45, `rgba(255,214,120,${ga * tw})`);
    dg.addColorStop(1, '#fff3d0');
    teardropPath(ctx, s);
    ctx.fillStyle = dg;
    ctx.fill();
    ctx.strokeStyle = `rgba(255,236,190,${ga * tw * 0.8})`;
    ctx.lineWidth = 0.8;
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

function drawSeeds(c) {
  const al = norm(c, 1.5, 8);
  if (al <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const pull = norm(c, 3, 10) * 0.5;
  for (const q of peacock.seeds) {
    const fl = 0.5 + 0.5 * Math.sin(simT * (2 + q.ws) + q.ph);
    drawSprite(ctx, q.col, lerp(q.x, M.cx, pull), lerp(q.y, M.fanY - M.maxR * 0.05, pull),
      q.s, al * fl * 0.9 * cfg.glowIntensity);
  }
  ctx.restore();
}

function render() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, W, H);
  const c = p;
  for (const f of peacock.feathers) {
    if (!f.stamped && c > f.strandEnd) { drawFeather(tailCtx, f, 1e3); f.stamped = true; }
    const e = f.eye;
    if (!e.stamped && c > e.bloomStart + e.bloomDur) { drawEye(tailCtx, e, 1); e.stamped = true; }
  }
  drawCenterGlow(c);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(tailCache, 0, 0, W, H);
  for (const f of peacock.feathers) if (!f.stamped) drawFeather(ctx, f, c);
  for (const f of peacock.feathers) {
    const e = f.eye;
    if (!e.stamped) {
      const b = norm(c, e.bloomStart, e.bloomStart + e.bloomDur);
      if (b > 0) drawEye(ctx, e, b);
    }
  }
  if (peacock.bodyStamped) {
    ctx.drawImage(bodyCache, 0, 0, W, H);
    drawBreathing();
  } else {
    drawBody(ctx, c);
    if (c > 28) { drawBody(bodyCtx, 1e3); peacock.bodyStamped = true; }
  }
  drawFormation(c);
  drawShimmer(c);
  renderParticles(c);
  drawTravelers(c);
  drawSparkles();
  drawGoldTips(c);
  drawSeeds(c);
}

function animate(ts) {
  requestAnimationFrame(animate);
  if (!lastTs) lastTs = ts;
  const dt = Math.min((ts - lastTs) / 1000, 0.05);
  lastTs = ts;
  simT += dt;
  if (playing && !complete) {
    p += dt * cfg.speed * (100 / 26);
    if (p >= 100) { p = 100; complete = true; }
  }
  updateTravelers(dt);
  updateSparkles(dt);
  render();
}

function replay() {
  seed = (Math.random() * 0xffffffff) | 0;
  p = 0; complete = false; playing = true;
  createPeacock();
}

document.getElementById('btnStart').addEventListener('click', () => {
  if (complete) replay(); else playing = true;
});
document.getElementById('btnPause').addEventListener('click', () => { playing = false; });
document.getElementById('btnReplay').addEventListener('click', replay);

const panel = document.getElementById('panel');
document.getElementById('btnHide').addEventListener('click', () => {
  panel.classList.toggle('collapsed');
  document.getElementById('btnHide').innerHTML = panel.classList.contains('collapsed') ? '&#9656;' : '&#9666;';
});

function bindRange(id, outId, fmt, apply) {
  const el = document.getElementById(id);
  const out = document.getElementById(outId);
  const h = () => { const v = parseFloat(el.value); apply(v); out.textContent = fmt(v); };
  el.addEventListener('input', h);
  h();
}
bindRange('ctlSpeed', 'valSpeed', v => v.toFixed(1) + '\u00d7', v => { cfg.speed = v; });
bindRange('ctlFeather', 'valFeather', v => Math.round(v * 100) + '%', v => { cfg.featherDensity = v; createPeacock(); });
bindRange('ctlSize', 'valSize', v => Math.round(v * 100) + '%', v => { cfg.featherSize = v; createPeacock(); });
bindRange('ctlParticle', 'valParticle', v => Math.round(v * 100) + '%', v => { cfg.particleDensity = v; createPeacock(); });
bindRange('ctlGlow', 'valGlow', v => Math.round(v * 100) + '%', v => {
  cfg.glowIntensity = v;
  clearTimeout(glowT);
  glowT = setTimeout(() => {
    if (!peacock) return;
    tailCtx.clearRect(0, 0, W, H);
    bodyCtx.clearRect(0, 0, W, H);
    peacock.bodyStamped = false;
    for (const f of peacock.feathers) { f.stamped = false; f.eye.stamped = false; }
  }, 120);
});
bindRange('ctlSparkle', 'valSparkle', v => Math.round(v * 100) + '%', v => { cfg.sparkleAmount = v; });

window.addEventListener('resize', () => {
  clearTimeout(rszT);
  rszT = setTimeout(() => createPeacock(), 150);
});

initSprites();
createPeacock();
requestAnimationFrame(animate);

})();
