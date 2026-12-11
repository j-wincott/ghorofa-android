// Draws the board each frame: blocks, the falling piece, and every trick.
// Drawing code copied from the web game's draw(), drawCell() and drawStork().
import { COLS, ROWS, TRICKS } from '../engine/constants';
import { LIFT_MS, LIFT_HOLD_MS } from '../engine/game';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeInOut = (v) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2);
const easeOut = (v) => 1 - (1 - v) ** 3;
const lerp = (a, b, k) => a + (b - a) * k;
const lerpRect = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });

/**
 * @param {import('./ctx2d').Ctx2D} ctx
 * @param {ReturnType<import('../engine/game').createGame>} game
 * @param {{S:number, sprites:any[], bg:any, ghost:boolean}} env
 * @param {number} now  milliseconds
 */
export function drawBoard(ctx, game, env, now) {
  const { S, sprites, bg, ghost } = env;
  const W = COLS * S, H = ROWS * S;
  const grid = game.grid, T = game.tricks, state = game.state, fullRows = game.fullRows, piece = game.piece;
  const collides = game.collides, has = game.has;

  function drawCell(c, x, y) {
    ctx.drawImage(sprites[c.mat][c.cheap ? 1 : 0], x * S, y * S);
    if (c.illegal) {
      ctx.strokeStyle = '#ff3b30';
      ctx.lineWidth = Math.max(2, S * 0.1);
      ctx.beginPath();
      ctx.moveTo(x * S + S * 0.2, y * S + S * 0.2); ctx.lineTo(x * S + S * 0.8, y * S + S * 0.8);
      ctx.moveTo(x * S + S * 0.8, y * S + S * 0.2); ctx.lineTo(x * S + S * 0.2, y * S + S * 0.8);
      ctx.stroke();
    }
  }
  function drawStork(x, y, flap) {
    const u = S * 0.5;
    ctx.fillStyle = '#23262d';
    ctx.beginPath();
    ctx.moveTo(x - u * 2.4, y - u * flap); ctx.lineTo(x, y - u * 0.2); ctx.lineTo(x + u * 2.4, y - u * flap); ctx.lineTo(x, y + u * 0.5);
    ctx.fill();
    ctx.fillStyle = '#e9e6df';
    ctx.beginPath(); ctx.ellipse(x, y + u * 0.2, u * 0.7, u * 0.45, 0, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#d98a8a';
    ctx.beginPath(); ctx.arc(x + u * 0.8, y - u * 0.3, u * 0.3, 0, 6.3); ctx.fill();
    ctx.fillStyle = '#c9b68a';
    ctx.beginPath(); ctx.moveTo(x + u, y - u * 0.4); ctx.lineTo(x + u * 2.1, y); ctx.lineTo(x + u, y - u * 0.1); ctx.fill();
  }

  ctx.drawImage(bg, 0, 0);
  if (!grid) return;
  const blink = ((now / 130) | 0) % 2;

  // kanjo column
  const kj = T.kanjo;
  if (kj.phase !== 'idle') {
    const x = kj.col * S;
    if (kj.phase === 'warn') {
      if (blink) { ctx.fillStyle = 'rgba(255,214,74,.28)'; ctx.fillRect(x, 0, S, H); }
    } else {
      ctx.fillStyle = 'rgba(255,59,48,.2)';
      ctx.fillRect(x, 0, S, H);
      ctx.strokeStyle = 'rgba(255,59,48,.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let y = -S; y < H; y += S) { ctx.moveTo(x, y + S); ctx.lineTo(x + S, y); }
      ctx.stroke();
      ctx.fillStyle = '#ff3b30';
      ctx.fillRect(x, 0, S, Math.max(3, S * 0.18));
      ctx.fillStyle = '#ffd64a';
      ctx.fillRect(x, 0, S * (kj.t / TRICKS.kanjo.active), Math.max(3, S * 0.18));
    }
  }
  // sinkhole warning
  const sk = T.sinkhole;
  if (sk.phase === 'warn') {
    const x = sk.col * S;
    if (blink) { ctx.fillStyle = 'rgba(150,95,50,.35)'; ctx.fillRect(x, 0, S, H); }
    ctx.strokeStyle = '#1a120c';
    ctx.lineWidth = Math.max(2, S * 0.08);
    ctx.beginPath();
    ctx.moveTo(x + S * 0.1, H); ctx.lineTo(x + S * 0.35, H - S * 0.5); ctx.lineTo(x + S * 0.25, H - S * 0.9); ctx.lineTo(x + S * 0.6, H - S * 1.5);
    ctx.moveTo(x + S * 0.35, H - S * 0.5); ctx.lineTo(x + S * 0.8, H - S * 0.8);
    ctx.stroke();
  }

  for (let y = 0; y < ROWS; y++) {
    const row = grid[y];
    for (let x = 0; x < COLS; x++) if (row[x]) drawCell(row[x], x, y);
  }

  if (state === 'flash') {
    ctx.fillStyle = 'rgba(255,255,255,' + (0.35 + 0.45 * Math.abs(Math.sin(now / 40))) + ')';
    for (const y of fullRows) ctx.fillRect(0, y * S, W, S);
  }

  // a multi-floor clear washes the board in gold; a penthouse flashes brighter
  const cel = game.celebration;
  if (cel) {
    const k = cel.t / 700;
    ctx.fillStyle = 'rgba(230,201,143,' + (0.12 + 0.08 * cel.n) * k + ')';
    ctx.fillRect(0, 0, W, H);
    if (cel.n >= 4) {
      ctx.strokeStyle = 'rgba(255,236,170,' + 0.9 * k + ')';
      ctx.lineWidth = S * 0.3;
      ctx.strokeRect(0, 0, W, H);
    }
  }

  if (piece) {
    const m = piece.m, spr = sprites[piece.mat][piece.cheap ? 1 : 0];
    let gy = piece.y;
    if (ghost) while (!collides(m, piece.x, gy + 1)) gy++;
    ctx.strokeStyle = 'rgba(255,255,255,.42)';
    ctx.lineWidth = Math.max(1, S * 0.06);
    for (let y = 0; y < m.length; y++) for (let x = 0; x < m.length; x++) {
      if (!m[y][x]) continue;
      if (gy !== piece.y && gy + y >= 0) ctx.strokeRect((piece.x + x) * S + 2, (gy + y) * S + 2, S - 4, S - 4);
      if (piece.y + y >= 0) ctx.drawImage(spr, (piece.x + x) * S, (piece.y + y) * S);
    }
  }

  // the crane carries the finished floor onto the building
  if (game.lift) drawLift(ctx, game.lift, env, W);

  // stork
  const st = T.stork;
  if (st.phase === 'warn') {
    const p = 1 - st.t / TRICKS.stork.warn;
    if (blink) {
      ctx.strokeStyle = '#ffd64a';
      ctx.lineWidth = Math.max(2, S * 0.1);
      ctx.strokeRect(st.x * S + 1, st.y * S + 1, S - 2, S - 2);
    }
    drawStork(-S * 2 + p * (st.x * S + S * 2.5), -S + p * (st.y * S + S * 0.2), Math.sin(now / 70));
  } else if (st.phase === 'active' && st.mat >= 0) {
    const p = 1 - st.t / TRICKS.stork.active;
    const bx = st.x * S + p * (W + S * 2 - st.x * S), by = st.y * S - p * (st.y * S + S * 2);
    ctx.drawImage(sprites[st.mat][0], bx, by + S * 0.5, S * 0.8, S * 0.8);
    drawStork(bx + S * 0.5, by, Math.sin(now / 70));
  }

  // matatu
  const mt = T.matatu;
  if (mt.phase === 'active') {
    const p = 1 - mt.t / TRICKS.matatu.active, len = S * 2.8;
    const x = mt.dir > 0 ? -len + p * (W + len) : W - p * (W + len);
    const y = Math.max(0, Math.min(ROWS - 1, mt.row)) * S + S * 0.1;
    ctx.fillStyle = '#f4f1e8';
    ctx.fillRect(x, y, len, S * 0.8);
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x, y + S * 0.42, len, S * 0.16);
    ctx.fillStyle = '#26324a';
    for (let i = 0; i < 4; i++) ctx.fillRect(x + len * (0.08 + i * 0.23), y + S * 0.1, len * 0.17, S * 0.26);
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath();
    ctx.arc(x + len * 0.22, y + S * 0.82, S * 0.15, 0, 6.3);
    ctx.arc(x + len * 0.78, y + S * 0.82, S * 0.15, 0, 6.3);
    ctx.fill();
  } else if (mt.phase === 'warn' && blink) {
    ctx.fillStyle = '#ffd64a';
    const ax = mt.dir > 0 ? S * 0.2 : W - S * 0.2, d = mt.dir;
    const ay = (piece ? Math.max(1, piece.y + 1) : 3) * S + S / 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay - S * 0.5); ctx.lineTo(ax + d * S * 0.7, ay); ctx.lineTo(ax, ay + S * 0.5);
    ctx.fill();
  }

  // flood: rain while it builds, water lapping at the bottom
  if (has('flood')) {
    const fl = T.flood, raining = fl.phase !== 'idle';
    const rise = fl.phase === 'warn' ? 1 - fl.t / TRICKS.flood.warn : 0;
    const wh = S * (0.35 + rise * 0.65) + Math.sin(now / 300) * S * 0.06;
    ctx.fillStyle = 'rgba(70,130,200,.38)';
    ctx.fillRect(0, H - wh, W, wh);
    ctx.fillStyle = 'rgba(200,225,255,.5)';
    ctx.fillRect(0, H - wh, W, Math.max(1, S * 0.05));
    if (raining) {
      ctx.strokeStyle = 'rgba(190,215,255,.45)';
      ctx.lineWidth = Math.max(1, S * 0.04);
      ctx.beginPath();
      for (let i = 0; i < 36; i++) {
        const rx = Math.random() * W, ry = Math.random() * H;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - S * 0.15, ry + S * 0.7);
      }
      ctx.stroke();
    }
  }

  // blackout: only the area around the piece stays visible
  const bo = T.blackout;
  if (bo.phase === 'active') {
    const n = piece ? piece.m.length : 0;
    const cx = piece ? (piece.x + n / 2) * S : W / 2, cy = piece ? (piece.y + n / 2) * S : H / 3;
    const fade = Math.min(1, (TRICKS.blackout.active - bo.t) / 300, bo.t / 300);
    const grad = ctx.createRadialGradient(cx, cy, S * 1.2, cx, cy, S * 4.2);
    grad.addColorStop(0, 'rgba(4,5,12,0)');
    grad.addColorStop(1, 'rgba(4,5,12,' + 0.97 * fade + ')');
    ctx.fillStyle = grad;
    ctx.fillRect(-S, -S, W + S * 2, H + S * 2);
  } else if (bo.phase === 'warn' && ((now / 90) | 0) % 3 === 0) {
    ctx.fillStyle = 'rgba(4,5,12,.55)';
    ctx.fillRect(-S, -S, W + S * 2, H + S * 2);
  }

  // roundabout: spinning sign and a tinted frame
  const rb = T.roundabout;
  if (rb.phase !== 'idle' && (rb.phase === 'active' || blink)) {
    ctx.strokeStyle = 'rgba(190,110,255,.75)';
    ctx.lineWidth = S * 0.22;
    ctx.strokeRect(0, 0, W, H);
    const cx = W - S * 1.1, cy = S * 1.1, r = S * 0.6, a = now / 220;
    ctx.fillStyle = 'rgba(60,30,110,.85)';
    ctx.beginPath(); ctx.arc(cx, cy, r * 1.35, 0, 6.3); ctx.fill();
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = Math.max(2, S * 0.1);
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 3; i++) {
      const a0 = a + i * 2.094;
      ctx.beginPath(); ctx.arc(cx, cy, r, a0, a0 + 1.4); ctx.stroke();
      const ex = cx + Math.cos(a0 + 1.4) * r, ey = cy + Math.sin(a0 + 1.4) * r;
      ctx.beginPath(); ctx.arc(ex, ey, S * 0.11, 0, 6.3); ctx.fill();
    }
  }
}

/** The Next box: the shape the fundi says is coming, centred. */
export function drawNext(nctx, N, next, sprites, SHAPES) {
  if (!next || !sprites.length) return;
  const sh = SHAPES[next.shown], n = sh.m.length;
  let minX = n, maxX = -1, minY = n, maxY = -1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (sh.m[y][x]) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const w = maxX - minX + 1, h = maxY - minY + 1, c = Math.floor(N / 4.3);
  const ox = (N - w * c) / 2, oy = (N - h * c) / 2;
  const spr = sprites[sh.mat][next.cheap && next.shown === next.key ? 1 : 0];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (sh.m[y][x]) {
    nctx.drawImage(spr, ox + (x - minX) * c, oy + (y - minY) * c, c, c);
  }
}

/**
 * The crane comes for the finished floor and builds it into your building:
 *    0 – 12%   the hook comes down onto the slab, while the finished floor flashes
 *   12 – 28%   it lifts the slab clear
 *   28 – 75%   it carries it back into the scene: smaller and fainter, as it goes into the background
 *   75 – 100%  it lowers it onto the top of your building
 * The engine then redraws the city with the new storey, and the slab fades into it
 * while the hook goes back up (LIFT_HOLD_MS).
 * @param {{site?: (n:number) => ({x:number,w:number,fh:number,base:number}|null)}} env  site in board pixels
 */
function drawLift(ctx, L, env, W) {
  const { S, sprites } = env;
  const p = clamp01(L.t / LIFT_MS);
  const hold = clamp01((L.t - LIFT_MS) / LIFT_HOLD_MS);
  const r0 = { x: 0, y: L.top * S, w: W, h: L.n * S };
  const lifted = { x: W * 0.04, y: r0.y - S * 1.2, w: W * 0.92, h: r0.h * 0.92 };
  const site = env.site ? env.site(L.floorsAfter) : null;
  // on wide screens the building stands beside the board, so the slab is carried up and away
  const r1 = site
    ? { x: site.x, w: site.w, h: L.n * site.fh, y: site.base - L.floorsAfter * site.fh }
    : { x: W * 0.35, w: W * 0.3, h: L.n * S * 0.4, y: -L.n * S * 2 };
  const above = site ? { x: r1.x, w: r1.w, h: r1.h, y: Math.max(S * 1.2, Math.min(r1.y - S * 2, lifted.y)) } : r1;

  let r, fade;
  if (p < 0.12) { r = r0; fade = 1; }
  else if (p < 0.28) { r = lerpRect(r0, lifted, easeOut((p - 0.12) / 0.16)); fade = 1; }
  else if (p < 0.75) {
    const b = (p - 0.28) / 0.47;
    r = lerpRect(lifted, above, easeInOut(b));
    r.x += Math.sin(b * Math.PI * 2) * S * 0.25 * (1 - b); // a little sway on the cable
    fade = lerp(1, 0.6, easeInOut(b));                      // receding into the background
  } else { r = lerpRect(above, r1, easeOut((p - 0.75) / 0.25)); fade = 0.6; }
  if (!site) fade *= 1 - clamp01((p - 0.5) / 0.5);          // gone off the top
  fade *= 1 - hold;                                         // becomes the storey drawn underneath

  // the slab: each block keeps its material, squeezed to the building's size
  ctx.globalAlpha = fade;
  const cw = r.w / COLS, ch = r.h / L.rows.length;
  for (let i = 0; i < L.rows.length; i++) {
    const row = L.rows[i];
    for (let x = 0; x < COLS; x++) {
      if (row[x] < 0) continue;
      ctx.drawImage(sprites[row[x]][0], r.x + x * cw, r.y + i * ch, cw + 0.5, ch + 0.5);
    }
  }

  // cable, slings and hook, hanging from the crane's trolley above the board
  const cx = r.x + r.w / 2;
  const sling = Math.max(S * 0.8, Math.min(r.w * 0.22, S * 2));
  let hookY;
  if (p < 0.12) hookY = lerp(-S, r.y - sling, easeOut(p / 0.12)); // coming down for it
  else if (hold > 0) hookY = lerp(r.y - sling, -S, easeInOut(hold)); // and going back up
  else hookY = r.y - sling;
  const attached = p >= 0.1 && hold === 0;
  ctx.globalAlpha = Math.max(fade, hold > 0 ? 0.6 * (1 - hold) : 0);
  ctx.strokeStyle = '#1f2126';
  ctx.lineWidth = Math.max(2, S * 0.08);
  ctx.beginPath();
  ctx.moveTo(cx, 0); ctx.lineTo(cx, hookY);
  if (attached) {
    ctx.moveTo(cx, hookY); ctx.lineTo(r.x + r.w * 0.06, r.y);
    ctx.moveTo(cx, hookY); ctx.lineTo(r.x + r.w * 0.94, r.y);
  }
  ctx.stroke();
  ctx.fillStyle = '#e9c33f';
  ctx.fillRect(cx - S * 0.6, 0, S * 1.2, S * 0.3);                    // trolley
  ctx.fillRect(cx - S * 0.22, hookY - S * 0.34, S * 0.44, S * 0.34); // hook block
  ctx.fillStyle = '#1f2126';
  ctx.fillRect(cx - S * 0.22, hookY - S * 0.08, S * 0.44, S * 0.08);
  ctx.globalAlpha = 1;
}
