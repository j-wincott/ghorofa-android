// The full-screen city behind the board: sky, skyline, ground and your building.
// Drawing code copied from the web game (drawSky, drawSkyline, drawBuilding).
import { BRAND } from '../engine/constants';
import { renderToImage } from './ctx2d';
import { seeded, shade } from './util';

// set by renderScene() before drawing, as the web game kept them in globals
let level = 0;
let sprites = [];
// the developer's board on the hoarding: the player's building name when they set one
import { t } from '../i18n';

let signTitle = 'JWINCOTT';
let signSub = 'DEVELOPERS';
export function setSign(name) {
  signTitle = name ? name.toUpperCase() : 'JWINCOTT';
  signSub = name ? t('signSub') : 'DEVELOPERS';
}

export function drawSky(g, W, H, d) {
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, d.sky[0]); grad.addColorStop(0.55, d.sky[1]); grad.addColorStop(1, d.sky[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, W, H);
  const r = seeded(level * 977 + 5);
  const u = Math.min(W, H);
  if (d.night) {
    g.fillStyle = 'rgba(255,255,255,.8)';
    for (let i = 0; i < 40; i++) g.fillRect(r() * W, r() * H * 0.6, Math.max(1, u * 0.004), Math.max(1, u * 0.004));
    g.fillStyle = '#f3ecd2';
    g.beginPath(); g.arc(W * 0.78, H * 0.13, u * 0.06, 0, 6.3); g.fill();
    g.fillStyle = d.sky[0];
    g.beginPath(); g.arc(W * 0.78 + u * 0.025, H * 0.13 - u * 0.012, u * 0.052, 0, 6.3); g.fill();
  } else {
    const sx = W * 0.24, sy = H * 0.16;
    const glow = g.createRadialGradient(sx, sy, 0, sx, sy, u * 0.3);
    glow.addColorStop(0, 'rgba(255,244,200,.75)'); glow.addColorStop(1, 'rgba(255,244,200,0)');
    g.fillStyle = glow;
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#fff3c4';
    g.beginPath(); g.arc(sx, sy, u * 0.055, 0, 6.3); g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 3; i++) {
      const cx = r() * W, cy = H * (0.1 + r() * 0.3), cw = u * (0.1 + r() * 0.1);
      g.beginPath();
      g.ellipse(cx, cy, cw, cw * 0.3, 0, 0, 6.3);
      g.ellipse(cx + cw * 0.5, cy + cw * 0.08, cw * 0.7, cw * 0.24, 0, 0, 6.3);
      g.fill();
    }
  }
}
export function drawSkyline(g, W, baseY, H, d) {
  const r = seeded(level * 131 + 17);
  const u = Math.min(W, H * 0.62);
  for (let layer = 0; layer < 2; layer++) {
    g.fillStyle = layer ? 'rgba(18,22,40,.72)' : 'rgba(30,36,60,.42)';
    let x = -W * 0.02;
    while (x < W) {
      const w = u * (0.09 + r() * 0.1), h = H * (layer ? 0.08 + r() * 0.16 : 0.16 + r() * 0.24);
      g.fillRect(x, baseY - h, w, h);
      if (r() < 0.3) g.fillRect(x + w * 0.4, baseY - h - H * 0.03, w * 0.08, H * 0.03); // mast
      if (d.night && layer) {
        g.fillStyle = 'rgba(255,214,120,.55)';
        for (let i = 0; i < 6; i++) g.fillRect(x + w * (0.15 + r() * 0.7), baseY - h * (0.1 + r() * 0.8), Math.max(1, w * 0.08), Math.max(1, w * 0.08));
        g.fillStyle = 'rgba(18,22,40,.72)';
      }
      x += w + u * 0.014;
    }
    if (!layer) {
      // a round-topped conference tower
      const tx = W * 0.5 + u * 0.62, tw = u * 0.07, th = H * 0.46;
      g.fillRect(tx, baseY - th, tw, th);
      g.beginPath();
      g.ellipse(tx + tw / 2, baseY - th, tw * 0.95, tw * 0.32, 0, 0, 6.3);
      g.fill();
    }
  }
}

// The player's building, drawn in 2.5D: front face, shaded side face, roof.
export function drawBuilding(g, x, baseY, w, h, n, target, d, withFence) {
  const dep = w * 0.3, rise = dep * 0.45;
  const face = d.facade, sideC = shade(face, -0.3), slab = shade(face, -0.45);
  const done = isFinite(target) && n >= target;
  const lw = Math.max(1, w * 0.012);
  const hash = (i, c) => (Math.imul(i + 3, 73856093) ^ Math.imul(c + 7, 19349663) ^ Math.imul(level + 1, 83492791)) >>> 0;
  g.lineJoin = 'round';

  // shadow on the ground
  g.fillStyle = 'rgba(0,0,0,.25)';
  g.beginPath();
  g.moveTo(x, baseY); g.lineTo(x + w, baseY); g.lineTo(x + w + dep * 1.6, baseY - rise * 0.5); g.lineTo(x + w + dep, baseY - rise);
  g.fill();

  // the floors still to build, as a dashed outline
  if (isFinite(target) && n < target) {
    g.save();
    g.setLineDash([w * 0.05, w * 0.04]);
    g.strokeStyle = 'rgba(255,255,255,.3)';
    g.lineWidth = lw;
    for (let i = n; i < target; i++) g.strokeRect(x, baseY - (i + 1) * h, w, h);
    g.restore();
  }

  for (let i = 0; i < n; i++) {
    const y0 = baseY - (i + 1) * h;
    // side face
    g.fillStyle = i % 2 ? sideC : shade(face, -0.34);
    g.beginPath();
    g.moveTo(x + w, y0); g.lineTo(x + w + dep, y0 - rise); g.lineTo(x + w + dep, y0 - rise + h); g.lineTo(x + w, y0 + h);
    g.fill();
    for (let s = 0; s < 2; s++) {
      const sx = x + w + dep * (0.16 + s * 0.44), sw = dep * 0.26, k = rise / dep;
      const ty = y0 + h * 0.3 - (sx - x - w) * k;
      g.fillStyle = d.night ? (hash(i, s + 9) % 3 ? '#ffd87a' : '#141a2c') : '#5d87a8';
      g.beginPath();
      g.moveTo(sx, ty); g.lineTo(sx + sw, ty - sw * k); g.lineTo(sx + sw, ty - sw * k + h * 0.45); g.lineTo(sx, ty + h * 0.45);
      g.fill();
    }
    // front face
    const fg = g.createLinearGradient(x, 0, x + w, 0);
    fg.addColorStop(0, shade(face, 0.1)); fg.addColorStop(1, shade(face, -0.08));
    g.fillStyle = fg;
    g.fillRect(x, y0, w, h);
    g.fillStyle = slab;
    g.fillRect(x, y0, w, Math.max(1, h * 0.1));
    if (i === 0) {
      // ground floor shops with awnings
      const cols = ['#c4452f', '#2f7d55', '#2a5d9c'];
      for (let c = 0; c < 3; c++) {
        const wx = x + w * (0.06 + c * 0.31), ww = w * 0.26;
        g.fillStyle = '#1d2233';
        g.fillRect(wx, y0 + h * 0.38, ww, h * 0.62);
        g.fillStyle = d.night ? '#ffd87a' : '#7fa9c9';
        g.fillRect(wx + ww * 0.12, y0 + h * 0.48, ww * 0.42, h * 0.4);
        for (let s = 0; s < 4; s++) {
          g.fillStyle = s % 2 ? '#f5f2eb' : cols[c];
          g.fillRect(wx - ww * 0.04 + s * ww * 0.27, y0 + h * 0.24, ww * 0.27, h * 0.18);
        }
      }
    } else {
      for (let c = 0; c < 4; c++) {
        const wx = x + w * (0.07 + c * 0.23), ww = w * 0.16, wy = y0 + h * 0.3, wh = h * 0.46;
        const hv = hash(i, c);
        if (d.night) {
          g.fillStyle = hv % 3 ? '#ffd87a' : '#141a2c';
          g.fillRect(wx, wy, ww, wh);
        } else {
          g.fillStyle = hv % 5 === 0 ? '#eadcbd' : '#79a8cc';
          g.fillRect(wx, wy, ww, wh);
          g.fillStyle = 'rgba(255,255,255,.35)';
          g.beginPath();
          g.moveTo(wx, wy + wh * 0.7); g.lineTo(wx + ww * 0.7, wy); g.lineTo(wx + ww, wy); g.lineTo(wx, wy + wh);
          g.fill();
        }
        g.fillStyle = 'rgba(0,0,0,.35)';
        g.fillRect(wx + ww / 2 - lw / 2, wy, lw, wh);
        if (i % 2 === 1 && (c === 1 || c === 2)) {
          // balcony rail
          g.fillStyle = slab;
          g.fillRect(wx - ww * 0.12, y0 + h * 0.8, ww * 1.24, h * 0.07);
          g.fillRect(wx - ww * 0.12, y0 + h * 0.6, lw, h * 0.22);
          g.fillRect(wx + ww * 1.12 - lw, y0 + h * 0.6, lw, h * 0.22);
        }
      }
    }
  }

  const top = baseY - n * h;
  if (n > 0) {
    // roof slab
    g.fillStyle = done ? shade(face, 0.2) : '#a7a39a';
    g.beginPath();
    g.moveTo(x, top); g.lineTo(x + dep, top - rise); g.lineTo(x + w + dep, top - rise); g.lineTo(x + w, top);
    g.fill();
  }
  if (done) {
    // parapet, water tanks and a flag
    g.fillStyle = slab;
    g.fillRect(x, top - h * 0.12, w, h * 0.12);
    for (let i = 0; i < 2; i++) {
      const tx = x + w * (0.3 + i * 0.3), tw = w * 0.16, th = h * 0.5, ty = top - rise * 0.5 - th;
      g.fillStyle = '#16181d';
      g.fillRect(tx, ty, tw, th);
      g.beginPath(); g.ellipse(tx + tw / 2, ty, tw / 2, tw * 0.16, 0, 0, 6.3); g.fill();
      g.fillStyle = '#2a2d36';
      g.beginPath(); g.ellipse(tx + tw / 2, ty, tw * 0.3, tw * 0.09, 0, 0, 6.3); g.fill();
    }
    g.fillStyle = '#ddd';
    g.fillRect(x + w * 0.1, top - h * 1.2, lw * 1.5, h * 1.2);
    g.fillStyle = BRAND.gold;
    g.fillRect(x + w * 0.1 + lw * 1.5, top - h * 1.2, w * 0.16, h * 0.32);
  } else {
    // rebar, scaffolding and a tower crane
    g.strokeStyle = '#8a4b2a';
    g.lineWidth = lw;
    g.beginPath();
    for (let c = 0; c <= 4; c++) {
      const cx = x + w * c / 4;
      g.moveTo(cx, top); g.lineTo(cx, top - h * 0.55);
      g.moveTo(cx + dep, top - rise); g.lineTo(cx + dep, top - rise - h * 0.45);
    }
    g.stroke();
    if (n > 0) {
      const sTop = top - h * 0.3, sBot = Math.min(baseY, top + h * 2);
      g.fillStyle = 'rgba(60,140,90,.28)';
      g.fillRect(x, top, w, Math.min(h, baseY - top));
      g.strokeStyle = '#7b5b3a';
      g.lineWidth = lw * 1.2;
      g.beginPath();
      for (let c = 0; c <= 5; c++) { const cx = x + w * c / 5; g.moveTo(cx, sTop); g.lineTo(cx, sBot); }
      for (let yy = top; yy <= sBot; yy += h / 2) { g.moveTo(x - w * 0.03, yy); g.lineTo(x + w * 1.03, yy); }
      g.stroke();
    }
    const mx = x - w * 0.2, mw = w * 0.07, mTop = top - h * 2.4, jib = w * 1.15;
    g.strokeStyle = '#e0b23a';
    g.lineWidth = lw * 1.3;
    g.beginPath();
    g.moveTo(mx, baseY); g.lineTo(mx, mTop); g.moveTo(mx + mw, baseY); g.lineTo(mx + mw, mTop);
    for (let yy = baseY, k = 0; yy > mTop; yy -= mw * 1.4, k++) {
      g.moveTo(k % 2 ? mx : mx + mw, yy); g.lineTo(k % 2 ? mx + mw : mx, Math.max(mTop, yy - mw * 1.4));
    }
    g.moveTo(mx - w * 0.3, mTop); g.lineTo(mx + jib, mTop);
    g.moveTo(mx - w * 0.3, mTop + mw * 0.7); g.lineTo(mx + jib, mTop + mw * 0.7);
    g.moveTo(mx + mw / 2, mTop - h * 0.7); g.lineTo(mx + jib * 0.85, mTop);
    g.moveTo(mx + mw / 2, mTop - h * 0.7); g.lineTo(mx - w * 0.28, mTop);
    g.moveTo(mx, mTop); g.lineTo(mx + mw / 2, mTop - h * 0.7); g.lineTo(mx + mw, mTop);
    g.stroke();
    g.fillStyle = '#6b6f78';
    g.fillRect(mx - w * 0.32, mTop + mw * 0.7, w * 0.14, h * 0.4);
    const hx = mx + jib * 0.62;
    g.strokeStyle = '#222';
    g.lineWidth = lw;
    g.beginPath(); g.moveTo(hx, mTop + mw * 0.7); g.lineTo(hx, top - h * 0.9); g.stroke();
    g.drawImage(sprites[4][0], hx - h * 0.22, top - h * 0.9, h * 0.44, h * 0.44);
  }

  if (withFence && !done) {
    // mabati hoarding with the developer's board
    const fx = x - w * 0.34, fw = w * 1.34 + dep + w * 0.1, fh = Math.min(h * 0.75, w * 0.2), fy = baseY - fh;
    const sheets = 16;
    for (let i = 0; i < sheets; i++) {
      g.fillStyle = i % 2 ? '#2e5f8f' : '#3a70a4';
      g.fillRect(fx + (fw * i) / sheets, fy, fw / sheets + 1, fh);
    }
    g.fillStyle = 'rgba(0,0,0,.25)';
    g.fillRect(fx, fy, fw, Math.max(1, fh * 0.08));
    const bw = w * 0.86, bh = fh * 1.25, bx = x + w * 0.07, by = baseY - fh * 1.55;
    g.fillStyle = '#4b3a2a';
    g.fillRect(bx + bw * 0.12, by + bh, lw * 2, baseY - by - bh);
    g.fillRect(bx + bw * 0.86, by + bh, lw * 2, baseY - by - bh);
    g.fillStyle = BRAND.navy;
    g.fillRect(bx, by, bw, bh);
    g.strokeStyle = BRAND.gold;
    g.lineWidth = Math.max(1, bh * 0.06);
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
}
/**
 * Where the player's building stands behind the board on a phone, in layout units
 * relative to the board's top-left, so the crane can set a floor exactly on it.
 * Null on wide screens, where the building stands beside the board instead.
 */
export function siteRect(board, n, target) {
  if (board.left >= 230) return null;
  const w = board.width * 0.44;
  return { x: board.width * 0.5 - w * 0.62, w, fh: storeyHeight(w, board.height * 0.94, n, target), base: board.height };
}
export function storeyHeight(w, room, n, target) {
  const shown = isFinite(target) ? Math.max(target, n) : n + 3;
  return Math.max(2, Math.min(w * 0.4, room / (shown + 3.2)));
}

/**
 * Draws the scene into an image W x H device pixels.
 * @param {object} o
 * @param {number} o.W, o.H     size in device pixels
 * @param {number} o.k          device pixels per layout unit
 * @param {{left:number,top:number,width:number,height:number}} o.board  board rect in layout units
 */
export function setSceneState(lvl, spr) { level = lvl; sprites = spr; }

export function renderScene({ W, H, k, board, district: d, level: lvl, floors: n, sprites: spr }) {
  level = lvl;
  sprites = spr;
  return renderToImage(W, H, (sctx) => {
    const r = { left: board.left, width: board.width, height: board.height, bottom: board.top + board.height };
    const baseY = Math.min(H, Math.round(r.bottom * k));
    drawSky(sctx, W, H, d);
    drawSkyline(sctx, W, baseY, H, d);
    sctx.fillStyle = '#1c1f25';
    sctx.fillRect(0, baseY, W, H - baseY);
    sctx.fillStyle = 'rgba(255,255,255,.1)';
    sctx.fillRect(0, baseY, W, Math.max(1, Math.round(k)));
    const space = r.left * k;
    if (r.left >= 230) {
      // wide screens: the site stands beside the board
      const w = Math.min(space * 0.4, H * 0.24);
      drawBuilding(sctx, space * 0.52 - w * 0.6, baseY, w, storeyHeight(w, baseY - H * 0.08, n, d.target), n, d.target, d, true);
    } else {
      // phones: it rises behind the board
      const bw = r.width * k, w = bw * 0.44;
      drawBuilding(sctx, r.left * k + bw * 0.5 - w * 0.62, baseY, w, storeyHeight(w, r.height * k * 0.94, n, d.target), n, d.target, d, false);
    }
    const top = sctx.createLinearGradient(0, 0, 0, H * 0.2);
    top.addColorStop(0, 'rgba(8,14,24,.6)');
    top.addColorStop(1, 'rgba(8,14,24,0)');
    sctx.fillStyle = top;
    sctx.fillRect(0, 0, W, H * 0.2);
  });
}
