// The full-screen city behind the board: sky, skyline, ground and your building.
// Where things stand follows the web game; how they look is this app's own.
import { BRAND, COLS, MATERIALS } from '../engine/constants';
import { renderToImage } from './ctx2d';
import { seeded, shade } from './util';
import { rgb } from './shaders';
import { paintSky, paintTower, paintWall, paintGround, FLATS, CURTAIN, OFFICES, FINS } from './city';
import { drawStorey } from './sprites';
import { GLAZING, SLAB } from './bays';
import { drawHook } from './props';
import { t } from '../i18n';

// set by renderScene() before drawing, as the web game kept them in globals
let level = 0;
let sprites = null;
// the developer's board on the hoarding: the player's building name when they set one
let signTitle = 'JWINCOTT';
let signSub = 'DEVELOPERS';
export function setSign(name) {
  signTitle = name ? name.toUpperCase() : 'JWINCOTT';
  signSub = name ? t('signSub') : 'DEVELOPERS';
}

const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const css = (c, a = 1) => 'rgba(' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255)).join(',') + ',' + a + ')';

export function drawSky(g, W, H, d) {
  paintSky(g, W, H, d, (level * 7.31) % 40);
}

// painted render, stone, bare concrete; and the glass that goes with an office block
const RENDERS = [[0.84, 0.79, 0.69], [0.76, 0.66, 0.53], [0.70, 0.69, 0.66], [0.87, 0.85, 0.80], [0.66, 0.49, 0.39], [0.74, 0.74, 0.70], [0.82, 0.72, 0.52], [0.58, 0.62, 0.62]];
const TINTS = [[0.30, 0.46, 0.60], [0.26, 0.48, 0.50], [0.38, 0.44, 0.50], [0.46, 0.40, 0.34]];

export function drawSkyline(g, W, baseY, H, d) {
  const r = seeded(level * 131 + 17);
  const u = Math.min(W, H * 0.62);
  const night = !!d.night;
  const haze = mix(rgb(d.sky[1]), night ? [0.10, 0.10, 0.18] : [0.78, 0.76, 0.75], night ? 0.35 : 0.62);
  const pick = (list) => list[(r() * list.length) | 0];
  const dim = (c, fog) => css(mix(night ? c.map((v) => v * 0.24) : c, haze, fog));
  const beacon = (x, y) => {
    if (!night) return;
    const gl = g.createRadialGradient(x, y, 0, x, y, u * 0.02);
    gl.addColorStop(0, 'rgba(255,70,50,.95)'); gl.addColorStop(0.2, 'rgba(255,50,40,.4)'); gl.addColorStop(1, 'rgba(255,40,30,0)');
    g.fillStyle = gl;
    g.fillRect(x - u * 0.02, y - u * 0.02, u * 0.04, u * 0.04);
  };
  const SLOPE = 0.34; // how fast a side wall climbs as it goes back, as on the player's building

  // The ground climbs the picture as it goes back: the plot, the road, then a street
  // for each rank of buildings. Every wall that recedes has ground under its foot.
  const strip = (from, to, c, fog, seed) => {
    const y = baseY - u * to, h = u * (to - from);
    paintWall(g, 0, y, W, h + 1, mix(night ? c.map((v) => v * 0.24) : c, haze, fog), { seed, u });
  };
  strip(0.110, 0.215, [0.40, 0.385, 0.36], 0.22, 4); // yards and back streets
  strip(0.104, 0.117, [0.62, 0.60, 0.56], 0.04, 5); // pavement
  strip(0.068, 0.105, [0.25, 0.25, 0.26], 0.05, 6); // tarmac
  g.fillStyle = dim([0.90, 0.88, 0.80], 0.05);
  for (let x = u * 0.02; x < W; x += u * 0.075) g.fillRect(x, baseY - u * 0.087, u * 0.036, Math.max(1, u * 0.0022));
  strip(0.062, 0.069, [0.66, 0.64, 0.60], 0.03, 7); // kerb
  strip(0, 0.063, [0.47, 0.33, 0.25], 0.02, 8); // the plot, levelled murram

  /** One box of a building: front, side wall going back, and the roof deck. */
  const box = (x, base, w, h, o) => {
    const wf = w * 0.68, sw = w - wf, y = base - h, rise = sw * SLOPE;
    const rows = Math.max(2, Math.round(h / (u * o.fh))), bay = u * o.fh * (o.style === CURTAIN ? 0.8 : 1.12);
    const cols = Math.max(2, Math.round(wf / bay));
    const c = { ...o, rows, haze, night };
    if (o.grounded) {
      // its shadow on the ground, darkest where the walls meet it
      for (const [reach, a] of [[0.75, 0.20], [0.35, 0.22], [0.08, 0.30]]) {
        const q = sw * reach;
        g.fillStyle = 'rgba(12,10,16,' + a * (1 - o.fog) + ')';
        g.beginPath(); g.moveTo(x - q * 0.1, base + q * 0.06); g.lineTo(x + wf + q, base + q * 0.06); g.lineTo(x + w + q, base - rise); g.lineTo(x + w - sw * 0.5, base - rise); g.fill();
      }
    }
    paintTower(g, x, y, wf, h, { ...c, cols, core: o.core ? Math.floor(cols * o.core) : -1 });
    g.save();
    g.translate(x + wf, y);
    g.skew(0, -SLOPE);
    paintTower(g, 0, 0, sw, h, { ...c, cols: Math.max(1, Math.round(sw / (bay * 0.8))), lit: 0.52, shop: false });
    g.restore();
    // deck, then the far parapet
    g.fillStyle = dim([0.50, 0.485, 0.46], o.fog);
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + sw, y - rise); g.lineTo(x + w, y - rise); g.lineTo(x + wf, y); g.fill();
    return { x, y, w, wf, sw, rise };
  };
  // the low wall round a roof, drawn after what stands behind it
  const parapet = (b, o) => {
    const p = u * o.fh * 0.36;
    g.fillStyle = dim(o.base.map((v) => v * 1.06), o.fog);
    g.fillRect(b.x, b.y - p, b.wf, p * 1.15);
    g.fillStyle = dim(o.base.map((v) => v * 0.56), o.fog);
    g.beginPath(); g.moveTo(b.x + b.wf, b.y - p); g.lineTo(b.x + b.w, b.y - b.rise - p); g.lineTo(b.x + b.w, b.y - b.rise); g.lineTo(b.x + b.wf, b.y + p * 0.15); g.fill();
    g.fillStyle = dim([0.95, 0.93, 0.88], o.fog + 0.1);
    g.fillRect(b.x - p * 0.1, b.y - p * 1.12, b.wf + p * 0.1, Math.max(1, p * 0.2));
  };
  const mast = (x, y, h, fog) => {
    // a lattice mast in red and white, as the aviation rules have it
    const q = Math.max(1.5, h * 0.05);
    for (let i = 0; i < 6; i++) {
      const y0 = y - (h * i) / 6, y1 = y - (h * (i + 1)) / 6, a = q * (1 - i / 7), c = q * (1 - (i + 1) / 7);
      g.strokeStyle = dim(i % 2 ? [0.86, 0.85, 0.83] : [0.70, 0.24, 0.18], fog); g.lineWidth = Math.max(0.8, u * 0.0011);
      g.beginPath(); g.moveTo(x - a, y0); g.lineTo(x - c, y1); g.lineTo(x + a, y0); g.lineTo(x + c, y1); g.lineTo(x - a, y0); g.stroke();
    }
    beacon(x, y - h);
  };
  // what every Nairobi roof carries: stair head, black water tanks, a dish, sometimes a mast
  const rooftop = (b, o) => {
    const s = u * o.fh, fog = o.fog, y = b.y - b.rise * 0.45;
    const hw = b.wf * 0.30, hx = b.x + b.sw * 0.45 + b.wf * (0.08 + r() * 0.4), hh = s * 1.25;
    if (r() < 0.4) mast(hx + hw * 0.5, y - hh, s * (3 + r() * 3), fog);
    g.fillStyle = dim(o.base.map((v) => v * 0.94), fog); g.fillRect(hx, y - hh, hw, hh);
    g.fillStyle = dim(o.base.map((v) => v * 0.50), fog);
    g.beginPath(); g.moveTo(hx + hw, y - hh); g.lineTo(hx + hw * 1.35, y - hh - hw * 0.12); g.lineTo(hx + hw * 1.35, y - hw * 0.12); g.lineTo(hx + hw, y); g.fill();
    g.fillStyle = dim([0.16, 0.17, 0.19], fog); g.fillRect(hx + hw * 0.2, y - hh * 0.72, hw * 0.24, hh * 0.72);
    for (let i = 0; i < 3; i++) {
      if (r() < 0.35) continue;
      const tw = s * 0.72, th = s * 0.85, tx = b.x + b.sw * 0.3 + (b.wf - tw) * (0.04 + i * 0.36 + r() * 0.1), ty = b.y - b.rise * 0.22 - th - s * 0.2;
      g.fillStyle = dim([0.34, 0.33, 0.32], fog); g.fillRect(tx, ty + th, tw * 0.12, s * 0.22); g.fillRect(tx + tw * 0.88, ty + th, tw * 0.12, s * 0.22);
      const v = g.createLinearGradient(tx, 0, tx + tw, 0);
      v.addColorStop(0, dim([0.13, 0.14, 0.16], fog)); v.addColorStop(0.3, dim([0.38, 0.40, 0.44], fog)); v.addColorStop(1, dim([0.05, 0.05, 0.06], fog));
      g.fillStyle = v; g.fillRect(tx, ty, tw, th);
      g.beginPath(); g.ellipse(tx + tw / 2, ty, tw / 2, tw * 0.16); g.fill();
    }
  };
  // a whole building: a body, sometimes a podium under it or a stepped-back top
  const building = (x, w, h, k) => {
    const tall = h > H * 0.2;
    const style = tall ? pick([CURTAIN, OFFICES, OFFICES, FINS, FLATS]) : pick([FLATS, FLATS, FLATS, OFFICES, FINS]);
    const o = {
      style, fog: k.fog, fh: k.fh, seed: r() * 97, shop: k.shop, grounded: true, tint: pick(TINTS),
      base: style === CURTAIN ? [0.62, 0.64, 0.66] : pick(RENDERS), core: style !== CURTAIN && r() < 0.6 ? 0.15 + r() * 0.6 : 0,
    };
    const step = tall && r() < 0.5 ? h * (0.10 + r() * 0.12) : 0;
    let b = box(x, baseY - u * k.at, w, h - step, o);
    if (step) {
      const nx = b.x + b.sw * 0.30 + w * 0.05, ny = b.y - b.rise * 0.4;
      const top = box(nx, ny, w * 0.68, step, { ...o, shop: false, core: 0, grounded: false });
      rooftop(top, o); parapet(top, o); parapet(b, o);
      return;
    }
    rooftop(b, o); parapet(b, o);
  };

  // three ranks of buildings, each nearer, larger in detail and clearer than the last
  const ranks = [
    { fog: 0.54, lo: 0.13, hi: 0.17, wl: 0.07, wh: 0.07, fh: 0.0125, at: 0.180 },
    { fog: 0.24, lo: 0.13, hi: 0.21, wl: 0.12, wh: 0.09, fh: 0.0175, at: 0.148 },
    { fog: 0.04, lo: 0.06, hi: 0.12, wl: 0.16, wh: 0.12, fh: 0.0240, at: 0.116, shop: true },
  ];
  ranks.forEach((k, rank) => {
    let x = -W * 0.03 - r() * u * 0.05;
    while (x < W) {
      const w = u * (k.wl + r() * k.wh), h = H * (k.lo + r() * k.hi);
      building(x, w, h, k);
      x += w * (rank === 2 ? 1 : 0.88) + u * (rank === 2 ? 0.014 : 0.003) * r();
    }
    // mist lying between the ranks
    if (rank < 2) {
      const foot = baseY - u * k.at;
      const m = g.createLinearGradient(0, foot - H * 0.18, 0, foot);
      m.addColorStop(0, css(haze, 0)); m.addColorStop(1, css(haze, 0.34));
      g.fillStyle = m;
      g.fillRect(0, foot - H * 0.18, W, H * 0.18);
    }

    if (rank === 0) landmarks(baseY - u * 0.165);
  });

  function landmarks(baseY) {
    const fog = 0.22, fh = 0.0155;
    // the light falling across something round: bright a third of the way over, dark at the right
    const barrel = (x, w, c) => {
      const v = g.createLinearGradient(x, 0, x + w, 0);
      for (const [at, l] of [[0, 0.62], [0.3, 1.12], [0.65, 0.82], [1, 0.38]]) v.addColorStop(at, dim(c.map((q) => q * l), fog));
      return v;
    };
    // the conference centre: a finned drum under a wide saucer
    const tx = Math.min(W * 0.86, W * 0.5 + u * 0.36), tw = u * 0.092, th = H * 0.42, ty = baseY - th, mid = tx + tw / 2;
    const clay = [0.76, 0.57, 0.43];
    paintTower(g, tx, ty, tw, th, { cols: 16, rows: Math.round(th / (u * fh)), base: clay, haze, fog, night, seed: 5, style: FINS, round: true });
    const half = tw * 1.04, lip = ty - tw * 0.30;
    g.fillStyle = barrel(mid - half, half * 2, clay.map((v) => v * 0.62)); // underside
    g.beginPath(); g.moveTo(tx, ty + tw * 0.02); g.quadraticCurveTo(tx - tw * 0.08, ty - tw * 0.16, mid - half, lip); g.lineTo(mid + half, lip); g.quadraticCurveTo(tx + tw * 1.08, ty - tw * 0.16, tx + tw, ty + tw * 0.02); g.fill();
    g.strokeStyle = dim([0.30, 0.21, 0.16], fog); g.lineWidth = Math.max(0.8, tw * 0.012);
    g.beginPath(); for (let i = -6; i <= 6; i++) { const c = Math.sin(i * 0.24); g.moveTo(mid + c * tw * 0.5, ty); g.lineTo(mid + c * half, lip); } g.stroke();
    g.fillStyle = dim([0.12, 0.14, 0.17], fog * 0.8); g.fillRect(mid - half * 0.97, lip - tw * 0.07, half * 1.94, tw * 0.08); // the restaurant's windows
    if (night) { g.fillStyle = 'rgba(255,200,120,.75)'; for (let i = 0; i < 18; i++) if (i % 5) g.fillRect(mid + half * (-0.94 + i * 0.105), lip - tw * 0.055, half * 0.07, tw * 0.045); }
    g.fillStyle = barrel(mid - half, half * 2, clay.map((v) => v * 1.12)); g.fillRect(mid - half, lip - tw * 0.19, half * 2, tw * 0.13);
    g.fillStyle = dim([0.62, 0.52, 0.44], fog); g.beginPath(); g.ellipse(mid, lip - tw * 0.19, half, tw * 0.07); g.fill();
    g.fillStyle = barrel(mid - tw * 0.40, tw * 0.8, clay); g.fillRect(mid - tw * 0.40, lip - tw * 0.52, tw * 0.8, tw * 0.33);
    g.fillStyle = dim([0.66, 0.54, 0.44], fog); g.beginPath(); g.ellipse(mid, lip - tw * 0.52, tw * 0.40, tw * 0.05); g.fill();
    mast(mid, lip - tw * 0.52, tw * 0.95, fog);

    // an Upper Hill glass tower that narrows to a slanted crown
    const bx = W * 0.05, bw = u * 0.12, bh = H * 0.44, by = baseY - bh, ph = bh + bw * 0.62;
    const glassy = { rows: Math.round(ph / (u * fh)), base: [0.72, 0.75, 0.78], haze, fog, night, seed: 12, style: CURTAIN, tint: [0.27, 0.45, 0.62] };
    const edge = bx + bw * 0.60, crown = by - bw * 0.62; // the ridge between the lit face and the shaded one
    for (const side of [0, 1]) {
      g.save();
      g.beginPath();
      if (side) { g.moveTo(edge, baseY); g.lineTo(bx + bw * 0.58, by - bw * 0.26); g.lineTo(bx + bw * 0.80, crown); g.lineTo(bx + bw, baseY); }
      else { g.moveTo(bx, baseY); g.lineTo(bx + bw * 0.16, by + bw * 0.1); g.lineTo(bx + bw * 0.58, by - bw * 0.26); g.lineTo(edge, baseY); }
      g.clip();
      if (side) paintTower(g, bx + bw * 0.57, crown, bw * 0.44, ph, { ...glassy, cols: 6, lit: 0.6 });
      else paintTower(g, bx, crown, bw * 0.61, ph, { ...glassy, cols: 7 });
      g.restore();
    }
    g.strokeStyle = dim([0.92, 0.94, 0.96], fog); g.lineWidth = Math.max(1, bw * 0.014);
    g.beginPath(); g.moveTo(bx + bw * 0.16, by + bw * 0.1); g.lineTo(bx + bw * 0.80, crown); g.stroke();
    mast(bx + bw * 0.785, crown, bw * 0.75, fog);

    // an office tower with a pitched blue roof
    const ox = W * 0.5 - u * 0.31, ow = u * 0.115, oh = H * 0.345;
    const o = { style: OFFICES, base: [0.80, 0.77, 0.72], tint: TINTS[0], fog, fh, seed: 33, core: 0.5, grounded: true };
    const b = box(ox, baseY, ow, oh, o), ry = b.y - ow * 0.52, ax = b.x + b.wf / 2;
    const blue = g.createLinearGradient(0, ry, 0, b.y);
    blue.addColorStop(0, dim([0.34, 0.55, 0.74], fog)); blue.addColorStop(1, dim([0.17, 0.33, 0.50], fog));
    g.fillStyle = blue; g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(ax, ry); g.lineTo(b.x + b.wf, b.y); g.fill();
    g.fillStyle = dim([0.11, 0.22, 0.34], fog);
    g.beginPath(); g.moveTo(ax, ry); g.lineTo(ax + b.sw, ry - b.rise); g.lineTo(b.x + b.w, b.y - b.rise); g.lineTo(b.x + b.wf, b.y); g.fill();
    g.strokeStyle = dim([0.10, 0.20, 0.32], fog); g.lineWidth = Math.max(0.7, ow * 0.007);
    g.beginPath(); for (let i = 1; i < 8; i++) { const px = b.x + (b.wf * i) / 8; g.moveTo(px, b.y); g.lineTo(px, b.y - (b.y - ry) * (1 - Math.abs(i - 4) / 4)); } g.stroke();
    parapet(b, o);
  }

  // street level: trees and lamps
  for (let i = 0; i < 9; i++) {
    const x = W * ((i + r() * 0.8) / 9), s = u * (0.055 + r() * 0.045);
    drawTree(g, x, baseY - u * 0.107, s, r, night, level % 3 === 0 && r() < 0.45);
  }
  for (let i = 0; i < 4; i++) drawLamp(g, W * (0.10 + i * 0.27), baseY - u * 0.066, u * 0.13, night);
}

function drawTree(g, x, y, s, r, night, jacaranda) {
  const k = night ? 0.34 : 1;
  const leaf = jacaranda ? [0.47, 0.37, 0.62] : [0.22, 0.36, 0.17];
  g.fillStyle = 'rgba(10,10,14,.34)';
  g.beginPath(); g.ellipse(x + s * 0.22, y, s * 0.62, s * 0.07); g.fill();
  g.strokeStyle = css([0.24 * k, 0.17 * k, 0.12 * k]);
  g.lineWidth = s * 0.09;
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - s * 0.7); g.moveTo(x, y - s * 0.45); g.lineTo(x - s * 0.3, y - s * 0.95); g.moveTo(x, y - s * 0.5); g.lineTo(x + s * 0.34, y - s * 0.9); g.stroke();
  // leaves in clumps, dark underneath and sunlit on the upper left
  for (let i = 0; i < 210; i++) {
    const a = r() * 6.283, q = Math.sqrt(r());
    const px = Math.cos(a) * q, py = Math.sin(a) * q;
    const lum = (0.62 + (i / 210) * 0.75 - (px + py * 1.5) * 0.24 + (r() - 0.5) * 0.3) * k;
    g.fillStyle = css(leaf.map((v) => v * lum), 0.92);
    g.beginPath(); g.ellipse(x + px * s * 0.72, y - s * 1.05 + py * s * 0.46, s * 0.062, s * 0.046); g.fill();
  }
}

function drawLamp(g, x, y, h, night) {
  g.strokeStyle = night ? '#1c2027' : '#565b62';
  g.lineWidth = Math.max(1, h * 0.022);
  g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h); g.quadraticCurveTo(x, y - h * 1.08, x + h * 0.22, y - h * 1.08); g.stroke();
  g.fillStyle = night ? '#ffe2a4' : '#c9ccd0';
  g.fillRect(x + h * 0.16, y - h * 1.085, h * 0.14, h * 0.03);
  if (!night) return;
  const lx = x + h * 0.23, ly = y - h * 1.05;
  const gl = g.createRadialGradient(lx, ly, 0, lx, ly, h * 0.75);
  gl.addColorStop(0, 'rgba(255,214,140,.75)'); gl.addColorStop(0.12, 'rgba(255,200,120,.28)'); gl.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = gl;
  g.fillRect(lx - h, ly - h, h * 2, h * 2);
}

export function drawGround(g, W, baseY, H, d) { paintGround(g, baseY, W, H, d); }

// ---------- the player's building ----------
const RAW = [0.60, 0.585, 0.555];

// floors the game has no record of (built in an earlier district) get a plausible row
function guessRow(i) {
  const r = seeded(level * 53 + i * 17 + 1), row = [];
  while (row.length < COLS) { const m = (r() * 9) | 0; for (let k = 2 + ((r() * 3) | 0); k > 0 && row.length < COLS; k--) row.push(m); }
  return row;
}

/**
 * The player's building, in 2.5D. It is made of the very floors the player finished:
 * the same bays in the same order as the crane carried them up.
 * @param {number[][]} storeys  finished floors, lowest first (see the engine)
 */
export function drawBuilding(g, x, baseY, w, h, n, target, d, withFence, storeys = []) {
  const dep = w * 0.2, k = 0.45, rise = dep * k;
  const night = !!d.night;
  const raw = RAW.map((v) => v * (night ? 0.42 : 1));
  const done = isFinite(target) && n >= target;
  const unit = w * 0.2; // roof gear and crane are sized by the building, not by its floors
  const lw = Math.max(1, w * 0.006);
  const hash = (i, c) => (Math.imul(i + 3, 73856093) ^ Math.imul(c + 7, 19349663) ^ Math.imul(level + 1, 83492791)) >>> 8;
  g.lineJoin = 'round';

  // long soft shadow, away from the sun
  g.fillStyle = 'rgba(0,0,0,.42)';
  g.blur = w * 0.02;
  g.beginPath(); g.moveTo(x, baseY); g.lineTo(x + w + dep * 1.9, baseY); g.lineTo(x + w + dep * 1.4, baseY - rise * 0.8); g.lineTo(x + dep, baseY - rise); g.fill();
  g.blur = 0;

  // the raft foundation, wider than the walls on every side
  const e = w * 0.022;
  const raft = g.createLinearGradient(x + w, 0, x + w + dep + e * 2, 0);
  raft.addColorStop(0, css(raw.map((v) => v * 0.62))); raft.addColorStop(1, css(raw.map((v) => v * 0.98)));
  g.fillStyle = raft;
  g.beginPath(); g.moveTo(x - e, baseY); g.lineTo(x + w + e * 1.4, baseY); g.lineTo(x + w + dep + e * 1.8, baseY - rise - e * 0.2); g.lineTo(x + dep, baseY - rise - e * 0.2); g.fill();

  // the floors still to build, as the architect's outline
  if (isFinite(target) && n < target) {
    g.save();
    g.setLineDash([w * 0.02, w * 0.02]);
    g.strokeStyle = 'rgba(255,255,255,.26)';
    g.lineWidth = lw;
    for (let i = n; i < target; i++) g.strokeRect(x, baseY - (i + 1) * h, w, h);
    g.restore();
  }

  for (let i = 0; i < n; i++) {
    const y0 = baseY - (i + 1) * h, slabH = h * SLAB, cw = w / COLS;
    const row = storeys[i - (n - storeys.length)] || guessRow(i);
    // end wall: the last bay's material carries on round the corner
    const last = row[COLS - 1];
    const wall = (last < 0 ? RAW : rgb(MATERIALS[last].color)).map((v, c) => v * [0.46, 0.48, 0.56][c] * (night ? 0.42 : 1));
    g.save();
    g.translate(x + w, y0);
    g.skew(0, -k);
    paintWall(g, 0, 0, dep, h, wall, { seed: i * 3 + 1, u: w });
    for (let s = 0; s < 2; s++) {
      const wx = dep * (0.16 + s * 0.42), on = night && hash(i, s + 20) % 3 !== 0;
      g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(wx - lw, h * 0.2 - lw, dep * 0.26 + lw * 2, h * 0.46 + lw * 2);
      g.fillStyle = on ? '#ffc873' : night ? '#141b2b' : '#4d6b80'; g.fillRect(wx, h * 0.2, dep * 0.26, h * 0.46);
      g.fillStyle = 'rgba(220,224,228,.5)'; g.fillRect(wx + dep * 0.13 - lw / 3, h * 0.2, lw * 0.7, h * 0.46);
    }
    g.fillStyle = css(raw.map((v) => v * 0.62)); g.fillRect(0, h - slabH, dep, slabH);
    g.restore();

    drawStorey(g, sprites, row, x, y0, w, h);
    if (night) {
      g.fillStyle = 'rgba(8,12,30,.58)'; g.fillRect(x, y0, w, h);
      row.forEach((mat, c) => {
        const z = GLAZING[mat];
        if (!z || hash(i, c) % 5 < 2) return;
        const cool = hash(i, c) % 7 === 0;
        g.fillStyle = cool ? 'rgba(200,226,255,.62)' : 'rgba(255,196,104,.70)';
        g.fillRect(x + (c + z[0]) * cw, y0 + z[1] * h, z[2] * cw, z[3] * h);
        g.fillStyle = 'rgba(20,16,14,.5)'; g.fillRect(x + (c + z[0] + z[2] / 2) * cw - lw / 4, y0 + z[1] * h, lw / 2, z[3] * h);
      });
    }
    // the floor above throws a shadow along the top of the wall
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x, y0, w, h * 0.05);
  }

  const top = baseY - n * h;
  if (n > 0) {
    // the plinth: a concrete footing round the bottom, and the dark line where it meets the raft
    const ph = Math.min(h * 0.12, w * 0.02);
    g.fillStyle = css(raw.map((v) => v * 0.86)); g.fillRect(x - ph * 0.4, baseY - ph, w + ph * 0.4, ph);
    g.fillStyle = css(raw.map((v) => v * 0.46));
    g.beginPath(); g.moveTo(x + w, baseY - ph); g.lineTo(x + w + dep, baseY - rise - ph); g.lineTo(x + w + dep, baseY - rise); g.lineTo(x + w, baseY); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = lw;
    g.beginPath(); g.moveTo(x - ph * 0.4, baseY); g.lineTo(x + w, baseY); g.lineTo(x + w + dep, baseY - rise); g.stroke();
    // the top deck, seen from above
    g.fillStyle = css(raw.map((v) => v * 1.2));
    g.beginPath(); g.moveTo(x, top); g.lineTo(x + dep, top - rise); g.lineTo(x + w + dep, top - rise); g.lineTo(x + w, top); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = lw;
    g.beginPath(); g.moveTo(x + dep, top - rise); g.lineTo(x + w + dep, top - rise); g.stroke();
  }
  if (done) drawRoof(g, x, top, w, unit, dep, rise, rgb(d.facade).map((v) => v * (night ? 0.42 : 1)), night, lw);
  else drawWorks(g, x, top, baseY, w, unit, n, dep, rise, night, lw, withFence);
}

function drawRoof(g, x, top, w, h, dep, rise, face, night, lw) {
  // back parapet, tanks, stair head, dish, solar heater, then the front parapet over their feet
  const para = Math.min(h * 0.16, w * 0.06), dark = night ? 0.45 : 1;
  g.fillStyle = css(face.map((v) => v * 0.72)); g.fillRect(x + dep, top - rise - para, w, para);
  const hut = { x: x + w * 0.70, y: top - rise * 0.75, w: w * 0.24, h: h * 0.62 };
  paintWall(g, hut.x, hut.y - hut.h, hut.w, hut.h, face, { seed: 8, u: w });
  g.fillStyle = css(face.map((v) => v * 0.5));
  g.beginPath(); g.moveTo(hut.x + hut.w, hut.y - hut.h); g.lineTo(hut.x + hut.w * 1.35, hut.y - hut.h - hut.w * 0.16); g.lineTo(hut.x + hut.w * 1.35, hut.y - hut.w * 0.16); g.lineTo(hut.x + hut.w, hut.y); g.fill();
  g.fillStyle = '#23272d'; g.fillRect(hut.x + hut.w * 0.3, hut.y - hut.h * 0.72, hut.w * 0.32, hut.h * 0.72);
  for (let i = 0; i < 2; i++) {
    const tw = w * 0.17, th = Math.min(h * 0.56, tw * 1.25), tx = x + w * (0.27 + i * 0.205), ty = top - rise * (0.45 + i * 0.12) - th;
    const v = g.createLinearGradient(tx, 0, tx + tw, 0);
    v.addColorStop(0, '#23262c'); v.addColorStop(0.28, night ? '#4a505b' : '#6d747f'); v.addColorStop(0.6, '#1a1c21'); v.addColorStop(1, '#08090b');
    g.fillStyle = v;
    g.beginPath(); g.roundRect(tx, ty, tw, th, tw * 0.09); g.fill();
    g.beginPath(); g.ellipse(tx + tw / 2, ty + tw * 0.03, tw / 2, tw * 0.15); g.fill();
    g.fillStyle = '#3a3f48'; g.beginPath(); g.ellipse(tx + tw / 2, ty - tw * 0.03, tw * 0.2, tw * 0.07); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.13)'; g.lineWidth = lw;
    g.beginPath(); for (let k = 1; k < 6; k++) { g.moveTo(tx, ty + (th * k) / 6); g.lineTo(tx + tw, ty + (th * k) / 6); } g.stroke();
  }
  // satellite dish
  g.fillStyle = css([0.86 * dark, 0.87 * dark, 0.88 * dark]);
  g.beginPath(); g.ellipse(x + w * 0.19, top - rise * 0.3 - h * 0.22, w * 0.045, w * 0.055); g.fill();
  g.strokeStyle = '#6b7077'; g.lineWidth = lw;
  g.beginPath(); g.moveTo(x + w * 0.19, top - rise * 0.3 - h * 0.1); g.lineTo(x + w * 0.19, top - rise * 0.2); g.moveTo(x + w * 0.19, top - rise * 0.3 - h * 0.22); g.lineTo(x + w * 0.13, top - rise * 0.3 - h * 0.30); g.stroke();
  // the front parapet
  paintWall(g, x, top - para, w, para, face.map((v) => v * 1.05), { seed: 2, u: w });
  g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x - lw, top - para - lw, w + lw * 2, lw * 1.6);
  // the flag, caught in the wind
  const fx = x + w * 0.07, fy = top - h * 1.25, fw = w * 0.19, fh = h * 0.36;
  g.fillStyle = '#c9cdd2'; g.fillRect(fx, fy, lw * 1.5, h * 1.25);
  const v = g.createLinearGradient(fx, 0, fx + fw, 0);
  v.addColorStop(0, shade(BRAND.gold, 0.1)); v.addColorStop(0.35, shade(BRAND.gold, -0.25)); v.addColorStop(0.6, shade(BRAND.gold, 0.35)); v.addColorStop(1, shade(BRAND.gold, -0.1));
  g.fillStyle = v;
  g.beginPath(); g.moveTo(fx + lw, fy);
  g.bezierCurveTo(fx + fw * 0.35, fy - fh * 0.25, fx + fw * 0.6, fy + fh * 0.3, fx + fw, fy);
  g.lineTo(fx + fw, fy + fh); g.bezierCurveTo(fx + fw * 0.6, fy + fh * 1.3, fx + fw * 0.35, fy + fh * 0.75, fx + lw, fy + fh); g.fill();
}

/** Everything that says the job is not finished: rebar, the scaffold stair and the tower crane. */
function drawWorks(g, x, top, baseY, w, h, n, dep, rise, night, lw, withSign) {
  // starter bars, in clusters over each column
  g.strokeStyle = night ? '#4c2c1c' : '#8c4a28';
  g.lineWidth = lw * 0.7;
  g.beginPath();
  for (const [ox, oy, len] of [[dep, -rise, 0.32], [0, 0, 0.42]]) for (let c = 0; c < 4; c++) for (let b = 0; b < 4; b++) {
    const bx = x + ox + w * (c * 0.3083 + 0.008 + b * 0.019);
    g.moveTo(bx, top + oy); g.lineTo(bx + (b - 1.5) * lw * 0.6, top + oy - h * (len + ((b * 7 + c) % 3) * 0.04));
  }
  g.stroke();
  // the sign stands at the front edge, so no bar crosses the building's name
  if (withSign) drawBillboard(g, x + w * 0.16, top, w * 0.68, w * 0.125, lw);

  if (n > 0) {
    // a scaffold stair up the end wall, clear of the finished floors
    const x0 = x - w * 0.075, x1 = x - w * 0.006, sTop = top - h * 0.3, lift0 = h * 0.42;
    for (let yy = baseY - lift0; yy > top - 1; yy -= lift0) { g.fillStyle = night ? '#3a2c1f' : '#9c7446'; g.fillRect(x0, yy, x1 - x0, h * 0.04); }
    for (const [color, off, width] of [[night ? '#2b2f36' : '#5a5f66', 0, 1.5], [night ? '#59606b' : '#c6cbd1', -0.35, 0.55]]) {
      g.strokeStyle = color; g.lineWidth = lw * width;
      g.beginPath();
      for (const cx of [x0, x1]) { g.moveTo(cx + off * lw, baseY); g.lineTo(cx + off * lw, sTop); }
      for (let yy = baseY, q = 0; yy > top + 1; yy -= lift0, q++) {
        const ny = Math.max(top, yy - lift0);
        g.moveTo(q % 2 ? x0 : x1, yy); g.lineTo(q % 2 ? x1 : x0, ny); g.moveTo(x0, ny - h * 0.16); g.lineTo(x1, ny - h * 0.16);
      }
      g.stroke();
    }
  }
  drawCrane(g, x, top, baseY, w, h, night, lw);
}

function drawCrane(g, x, top, baseY, w, h, night, lw) {
  const mx = x - w * 0.17, mw = w * 0.055, mTop = top - h * 2.4, jib = w * 1.15, jh = mw * 0.75;
  const Y1 = night ? '#6d5516' : '#e8b52c', Y2 = night ? '#3b2e0c' : '#8d6a12';
  const apex = mTop - h * 0.72;
  // far side of the lattice in shade, near side lit
  const lattice = (color, dx, dy, width) => {
    g.strokeStyle = color; g.lineWidth = lw * width;
    g.beginPath();
    g.moveTo(mx + dx, baseY); g.lineTo(mx + dx, mTop); g.moveTo(mx + mw + dx, baseY); g.lineTo(mx + mw + dx, mTop);
    for (let yy = baseY, q = 0; yy > mTop; yy -= mw, q++) {
      const a = q % 2 ? mx : mx + mw, b = q % 2 ? mx + mw : mx, ny = Math.max(mTop, yy - mw);
      g.moveTo(a + dx, yy); g.lineTo(b + dx, ny); g.moveTo(mx + dx, ny); g.lineTo(mx + mw + dx, ny);
    }
    // the jib: two chords and zigzag bracing
    const j0 = mx - w * 0.32, j1 = mx + jib;
    g.moveTo(j0, mTop + dy); g.lineTo(j1 - jh, mTop + dy); g.lineTo(j1, mTop + jh + dy); g.moveTo(j0, mTop + jh + dy); g.lineTo(j1, mTop + jh + dy);
    for (let q = 0, jx = j0; jx < j1 - jh; q++, jx += jh) { g.moveTo(jx, mTop + (q % 2 ? 0 : jh) + dy); g.lineTo(jx + jh, mTop + (q % 2 ? jh : 0) + dy); }
    // the tower head
    g.moveTo(mx + dx, mTop); g.lineTo(mx + mw / 2 + dx, apex); g.lineTo(mx + mw + dx, mTop);
    g.stroke();
  };
  lattice(Y2, mw * 0.24, -mw * 0.12, 0.9);
  lattice(Y1, 0, 0, 1.15);
  // the block of concrete the mast is cast into
  const block = RAW.map((v) => v * (night ? 0.42 : 1)), bh = mw * 0.55, bx = mx - mw * 0.55, bw = mw * 2.1;
  g.fillStyle = css(block.map((v) => v * 1.15));
  g.beginPath(); g.moveTo(bx, baseY - bh); g.lineTo(bx + mw * 0.5, baseY - bh - mw * 0.22); g.lineTo(bx + bw + mw * 0.5, baseY - bh - mw * 0.22); g.lineTo(bx + bw, baseY - bh); g.fill();
  g.fillStyle = css(block.map((v) => v * 0.5));
  g.beginPath(); g.moveTo(bx + bw, baseY - bh); g.lineTo(bx + bw + mw * 0.5, baseY - bh - mw * 0.22); g.lineTo(bx + bw + mw * 0.5, baseY - mw * 0.22); g.lineTo(bx + bw, baseY); g.fill();
  paintWall(g, bx, baseY - bh, bw, bh, block, { raw: true, seed: 9, u: w });
  // pendant lines
  g.strokeStyle = night ? '#4d535c' : '#5e646c'; g.lineWidth = lw * 0.7;
  g.beginPath(); g.moveTo(mx + mw / 2, apex); g.lineTo(mx + jib * 0.82, mTop); g.moveTo(mx + mw / 2, apex); g.lineTo(mx + jib * 0.42, mTop); g.moveTo(mx + mw / 2, apex); g.lineTo(mx - w * 0.29, mTop); g.stroke();
  // counterweights
  for (let i = 0; i < 3; i++) paintWall(g, mx - w * (0.31 - i * 0.05), mTop + jh * 0.6, w * 0.044, h * 0.42, RAW.map((v) => v * (night ? 0.35 : 0.85)), { raw: true, seed: i, u: w });
  // the driver's cab
  g.fillStyle = night ? '#4b4f57' : '#e9e7e1'; g.fillRect(mx + mw, mTop + jh, mw * 1.05, mw * 1.25);
  g.fillStyle = night ? '#ffd98a' : '#39546a'; g.fillRect(mx + mw * 1.2, mTop + jh + mw * 0.15, mw * 0.75, mw * 0.62);
  if (night) {
    const gl = g.createRadialGradient(mx + mw / 2, apex, 0, mx + mw / 2, apex, w * 0.09);
    gl.addColorStop(0, 'rgba(255,80,60,1)'); gl.addColorStop(0.2, 'rgba(255,60,40,.45)'); gl.addColorStop(1, 'rgba(255,40,30,0)');
    g.fillStyle = gl; g.fillRect(mx - w * 0.1, apex - w * 0.1, w * 0.28, w * 0.2);
  }
  // trolley, falls, hook, and a container on slings
  const hx = mx + jib * 0.62, load = Math.min(h * 0.6, w * 0.17), ly = top - h * 1.0 - load;
  g.fillStyle = '#2b2e34'; g.fillRect(hx - mw * 0.5, mTop + jh, mw, mw * 0.3);
  g.strokeStyle = '#343941'; g.lineWidth = lw * 0.6;
  const hk = ly - load * 0.62;
  g.beginPath(); g.moveTo(hx - lw, mTop + jh); g.lineTo(hx - lw, hk - load * 0.3); g.moveTo(hx + lw, mTop + jh); g.lineTo(hx + lw, hk - load * 0.3);
  g.moveTo(hx, hk); g.lineTo(hx - load * 0.85, ly); g.moveTo(hx, hk); g.lineTo(hx + load * 0.85, ly); g.stroke();
  drawHook(g, hx, hk, load * 0.42);
  for (const [i, mask] of [[0, 2], [1, 8]]) g.drawImage(sprites.get(4, 0, mask, false), hx - load + i * load, ly, load, load);
}

/** The developer's board, on legs on the top deck. y is where its feet stand. */
function drawBillboard(g, bx, y, bw, bh, lw) {
  const by = y - bh * 1.3;
  g.fillStyle = '#3b4048';
  for (const p of [0.12, 0.5, 0.86]) g.fillRect(bx + bw * p, by + bh * 0.9, lw * 2, bh * 0.4);
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.blur = bh * 0.06;
  g.fillRect(bx + bh * 0.05, by + bh * 0.07, bw, bh);
  g.blur = 0;
  const v = g.createLinearGradient(bx, by, bx + bw, by + bh);
  v.addColorStop(0, shade(BRAND.navy, 0.14)); v.addColorStop(0.5, BRAND.navy); v.addColorStop(1, shade(BRAND.navy, -0.3));
  g.fillStyle = v;
  g.fillRect(bx, by, bw, bh);
  g.strokeStyle = BRAND.gold;
  g.lineWidth = Math.max(1, bh * 0.05);
  g.strokeRect(bx + g.lineWidth, by + g.lineWidth, bw - g.lineWidth * 2, bh - g.lineWidth * 2);
  g.fillStyle = BRAND.gold;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '800 ' + Math.round(bh * 0.4) + 'px system-ui, sans-serif';
  g.fillText(signTitle, bx + bw / 2, by + bh * 0.42, bw * 0.86);
  g.fillStyle = BRAND.cream;
  g.font = '600 ' + Math.round(bh * 0.2) + 'px system-ui, sans-serif';
  g.fillText(signSub, bx + bw / 2, by + bh * 0.76, bw * 0.8);
}

// the building's width, in boards, and how far its left edge is from the middle, in widths
const SITE_W = 0.7, SITE_X = 0.52;

/**
 * Where the player's building stands behind the board on a phone, in layout units
 * relative to the board's top-left, so the crane can set a floor exactly on it.
 * Null on wide screens, where the building stands beside the board instead.
 */
export function siteRect(board, n, target) {
  if (board.left >= 230) return null;
  const w = board.width * SITE_W;
  return { x: board.width * 0.5 - w * SITE_X, w, fh: storeyHeight(w, board.height * 0.94, n, target), base: board.height };
}
export function storeyHeight(w, room, n, target) {
  const shown = isFinite(target) ? Math.max(target, n) : n + 3;
  return Math.max(2, Math.min(w * 0.125, (room - w * 0.62) / shown));
}

export function setSceneState(lvl, spr) { level = lvl; sprites = spr; }

// Sky, skyline and ground change only with the district, so they are kept: a
// finished floor then redraws just the building.
let backdrop = null, backdropKey = '';

/**
 * Draws the scene into an image W x H device pixels.
 * @param {object} o
 * @param {number} o.W, o.H     size in device pixels
 * @param {number} o.k          device pixels per layout unit
 * @param {number[][]} o.storeys  the finished floors, lowest first
 * @param {{left:number,top:number,width:number,height:number}} o.board  board rect in layout units
 */
export function renderScene({ W, H, k, board, district: d, level: lvl, floors: n, storeys, sprites: spr }) {
  setSceneState(lvl, spr);
  const r = { left: board.left, width: board.width, height: board.height, bottom: board.top + board.height };
  const baseY = Math.min(H, Math.round(r.bottom * k));
  const key = [W, H, baseY, lvl].join();
  if (key !== backdropKey || !backdrop) {
    backdrop = renderToImage(W, H, (g) => {
      drawSky(g, W, H, d);
      drawSkyline(g, W, baseY, H, d);
      drawGround(g, W, baseY, H, d);
      // the status bar and scores need a darker sky behind them
      const top = g.createLinearGradient(0, 0, 0, H * 0.2);
      top.addColorStop(0, 'rgba(8,14,24,.66)');
      top.addColorStop(1, 'rgba(8,14,24,0)');
      g.fillStyle = top;
      g.fillRect(0, 0, W, H * 0.2);
    });
    backdropKey = backdrop ? key : '';
  }
  return renderToImage(W, H, (g) => {
    if (backdrop) g.drawImage(backdrop, 0, 0);
    const space = r.left * k;
    if (r.left >= 230) {
      // wide screens: the site stands beside the board
      const w = Math.min(space * 0.62, H * 0.5);
      drawBuilding(g, space * 0.52 - w * 0.5, baseY, w, storeyHeight(w, baseY - H * 0.08, n, d.target), n, d.target, d, true, storeys);
    } else {
      // phones: it rises behind the board
      const bw = r.width * k, w = bw * SITE_W;
      drawBuilding(g, r.left * k + bw * 0.5 - w * SITE_X, baseY, w, storeyHeight(w, r.height * k * 0.94, n, d.target), n, d.target, d, false, storeys);
    }
  });
}
