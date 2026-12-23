// Draws the board each frame: blocks, the falling piece, and every trick.
// The rules of what is shown when follow the web game's draw(); the look is this app's own.
import { COLS, ROWS, TRICKS } from '../engine/constants';
import { LIFT_MS, LIFT_HOLD_MS } from '../engine/game';
import { FRONT, TOP, SIDE, shapeMask, drawStorey } from './sprites';
import { recordPicture } from './ctx2d';
import { drawHook, drawMatatu, drawStork } from './props';

/** Steel props under every overhang, standing on whatever is below, as on a real site. */
function drawProps(g, grid, S, D, H) {
  for (let x = 0; x < COLS; x++) for (let y = 1; y < ROWS; y++) {
    if (grid[y][x] || !grid[y - 1][x]) continue;
    let end = y;
    while (end < ROWS && !grid[end][x]) end++;
    const top = y * S, foot = end < ROWS ? end * S - D * 0.45 : H;
    for (const at of [0.24, 0.76]) {
      const px = (x + at) * S, mid = top + (foot - top) * 0.45;
      g.fillStyle = '#3c4249'; g.fillRect(px - S * 0.036, top, S * 0.072, foot - top);
      g.fillStyle = '#8b939c'; g.fillRect(px - S * 0.026, top, S * 0.026, foot - top);
      g.fillStyle = '#a8662f'; g.fillRect(px - S * 0.055, mid, S * 0.11, S * 0.07); // the collar that sets its height
      g.fillStyle = '#6b737c'; g.fillRect(px - S * 0.11, top, S * 0.22, S * 0.045); g.fillRect(px - S * 0.11, foot - S * 0.045, S * 0.22, S * 0.045);
    }
  }
}

let stackPicture = null, stackKey = '', stackOf = null;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeInOut = (v) => (v < 0.5 ? 2 * v * v : 1 - (-2 * v + 2) ** 2 / 2);
const easeOut = (v) => 1 - (1 - v) ** 3;
const lerp = (a, b, k) => a + (b - a) * k;
const lerpRect = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k), w: lerp(a.w, b.w, k), h: lerp(a.h, b.h, k) });

/**
 * @param {import('./ctx2d').Ctx2D} ctx
 * @param {ReturnType<import('../engine/game').createGame>} game
 * @param {{S:number, sprites:any, bg:any, ghost:boolean, view?:{x:number,y:number}|null, fx?:any}} env  view: where to draw the falling piece
 * @param {number} now  milliseconds
 */
export function drawBoard(ctx, game, env, now) {
  const { S, sprites, bg, ghost } = env;
  const W = COLS * S, H = ROWS * S;
  const grid = game.grid, T = game.tricks, state = game.state, fullRows = game.fullRows, piece = game.piece;
  const collides = game.collides, has = game.has;

  const D = sprites.D;
  // two cells are one component when they were set as the same piece
  const same = (c, x, y) => {
    if (x < 0 || x >= COLS || y < 0 || y >= ROWS) return false;
    const o = grid[y][x];
    return !!o && !!c.id && o.id === c.id && o.mat === c.mat && o.cheap === c.cheap;
  };
  const maskOf = (c, x, y) => (same(c, x, y - 1) ? 1 : 0) | (same(c, x + 1, y) ? 2 : 0) | (same(c, x, y + 1) ? 4 : 0) | (same(c, x - 1, y) ? 8 : 0);
  function drawIllegal(g, x, y) {
    // the county's red spray paint
    const X = x * S, Y = y * S;
    g.lineCap = 'round';
    for (const [color, width] of [['rgba(120,0,0,.55)', 0.2], ['#ff3b30', 0.12]]) {
      g.strokeStyle = color;
      g.lineWidth = Math.max(2, S * width);
      g.beginPath();
      g.moveTo(X + S * 0.22, Y + S * 0.24); g.lineTo(X + S * 0.78, Y + S * 0.78);
      g.moveTo(X + S * 0.80, Y + S * 0.20); g.lineTo(X + S * 0.22, Y + S * 0.80);
      g.stroke();
    }
    g.lineCap = 'butt';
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

  // the settled stack is recorded once and replayed until something in it changes
  let key = S + '';
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const c = grid[y][x];
    key += c ? ',' + (c.id || 0) + '.' + c.mat + (c.cheap ? 'c' : '') + (c.illegal ? 'x' : '') : ',';
  }
  if (stackKey !== key || stackOf !== sprites) {
    stackPicture = recordPicture(W, H, (g) => {
      for (let y = 0; y < ROWS; y++) {
        // tops and sides first, so that every front face covers what is behind it
        for (let x = 0; x < COLS; x++) {
          const c = grid[y][x];
          if (!c) continue;
          const k = maskOf(c, x, y);
          if (y === 0 || !grid[y - 1][x]) g.drawImage(sprites.get(c.mat, TOP, k, c.cheap), x * S, y * S - D);
          if (x < COLS - 1 && !grid[y][x + 1]) g.drawImage(sprites.get(c.mat, SIDE, k, c.cheap), (x + 1) * S, y * S - D);
        }
      }
      drawProps(g, grid, S, D, H);
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
        const c = grid[y][x];
        if (!c) continue;
        g.drawImage(sprites.get(c.mat, FRONT, maskOf(c, x, y), c.cheap), x * S, y * S);
        if (c.illegal) drawIllegal(g, x, y);
      }
    });
    stackKey = key;
    stackOf = sprites;
  }
  ctx.drawPicture(stackPicture);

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
    const m = piece.m, n = m.length;
    let gy = piece.y;
    if (ghost) while (!collides(m, piece.x, gy + 1)) gy++;
    // where it will land: the outline of the whole component, as if chalked on
    if (gy !== piece.y) {
      ctx.fillStyle = 'rgba(255,255,255,.07)';
      ctx.strokeStyle = 'rgba(255,255,255,.62)';
      ctx.lineWidth = Math.max(1.5, S * 0.045);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (!m[y][x] || gy + y < 0) continue;
        const X = (piece.x + x) * S, Y = (gy + y) * S, k = shapeMask(m, x, y), i = S * 0.05;
        ctx.fillRect(X, Y, S, S);
        const l = k & 8 ? 0 : i, r = k & 2 ? S : S - i, t = k & 1 ? 0 : i, b = k & 4 ? S : S - i;
        if (!(k & 1)) { ctx.moveTo(X + l, Y + i); ctx.lineTo(X + r, Y + i); }
        if (!(k & 4)) { ctx.moveTo(X + l, Y + S - i); ctx.lineTo(X + r, Y + S - i); }
        if (!(k & 8)) { ctx.moveTo(X + i, Y + t); ctx.lineTo(X + i, Y + b); }
        if (!(k & 2)) { ctx.moveTo(X + S - i, Y + t); ctx.lineTo(X + S - i, Y + b); }
      }
      ctx.stroke();
      ctx.lineCap = 'butt';
    }
    const v = env.view || piece;
    drawRigging(ctx, m, v, S);
    for (const front of [false, true]) {
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        if (!m[y][x]) continue;
        const X = (v.x + x) * S, Y = (v.y + y) * S, k = shapeMask(m, x, y);
        if (front) ctx.drawImage(sprites.get(piece.mat, FRONT, k, piece.cheap), X, Y);
        else {
          if (!(k & 1)) ctx.drawImage(sprites.get(piece.mat, TOP, k, piece.cheap), X, Y - D);
          if (!(k & 2)) ctx.drawImage(sprites.get(piece.mat, SIDE, k, piece.cheap), X + S, Y - D);
        }
      }
    }
  }
  if (env.fx) env.fx.draw(ctx, S);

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
    drawStork(ctx, -S * 2 + p * (st.x * S + S * 2.5), -S + p * (st.y * S + S * 0.2), S * 0.75, Math.sin(now / 90));
  } else if (st.phase === 'active' && st.mat >= 0) {
    const p = 1 - st.t / TRICKS.stork.active;
    const bx = st.x * S + p * (W + S * 2 - st.x * S), by = st.y * S - p * (st.y * S + S * 2);
    ctx.drawImage(sprites.get(st.mat, FRONT, 0, false), bx, by + S * 0.5, S * 0.8, S * 0.8);
    drawStork(ctx, bx + S * 0.5, by, S * 0.75, Math.sin(now / 70));
  }

  // matatu
  const mt = T.matatu;
  if (mt.phase === 'active') {
    const p = 1 - mt.t / TRICKS.matatu.active, len = S * 2.8;
    const x = mt.dir > 0 ? -len + p * (W + len) : W - p * (W + len);
    const y = Math.max(0, Math.min(ROWS - 1, mt.row)) * S + S * 0.1;
    drawMatatu(ctx, x, y - S * 0.22, len, S * 1.1, mt.dir, now);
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
    const top = H - wh;
    const water = ctx.createLinearGradient(0, top, 0, H);
    water.addColorStop(0, 'rgba(150,128,92,.42)'); water.addColorStop(1, 'rgba(58,48,36,.78)'); // Nairobi River brown
    // two layers of swell, the far one paler
    for (let layer = 0; layer < 2; layer++) {
      const lift0 = layer ? 0 : S * 0.10, sp = layer ? 420 : 650;
      ctx.fillStyle = layer ? water : 'rgba(170,150,116,.35)';
      ctx.beginPath();
      ctx.moveTo(0, H);
      for (let i = 0; i <= 20; i++) {
        const wx = (W * i) / 20;
        ctx.lineTo(wx, top - lift0 + (Math.sin(i * 0.9 + now / sp) + 0.6 * Math.sin(i * 1.9 - now / (sp * 0.7))) * S * 0.045);
      }
      ctx.lineTo(W, H);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(240,232,214,.45)';
    ctx.lineWidth = Math.max(1, S * 0.03);
    ctx.beginPath();
    for (let i = 0; i < 9; i++) {
      const gx = ((i * 0.137 + now / 26000) % 1) * W, gyy = top + ((i * 0.37) % 1) * wh * 0.8 + S * 0.06;
      ctx.moveTo(gx, gyy); ctx.lineTo(gx + S * (0.25 + (i % 3) * 0.15), gyy);
    }
    ctx.stroke();
    if (raining) {
      ctx.strokeStyle = 'rgba(205,220,240,.34)';
      ctx.lineWidth = Math.max(1, S * 0.022);
      ctx.beginPath();
      for (let i = 0; i < 70; i++) {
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

/** The falling piece hangs from the crane: a cable, the hook, and slings to its shoulders. */
function drawRigging(ctx, m, v, S) {
  const n = m.length;
  let left = n, right = -1;
  const topOf = (x) => { for (let y = 0; y < n; y++) if (m[y][x]) return y; return -1; };
  for (let x = 0; x < n; x++) if (topOf(x) >= 0) { left = Math.min(left, x); right = Math.max(right, x); }
  const lx = (v.x + left + 0.3) * S, rx = (v.x + right + 0.7) * S;
  const ly = (v.y + topOf(left)) * S - S * 0.08, ry = (v.y + topOf(right)) * S - S * 0.08;
  const cx = (lx + rx) / 2, hy = Math.min(ly, ry) - S * 0.75;
  if (hy < 0) return; // still at the top: the hook is above the board
  ctx.strokeStyle = 'rgba(170,178,188,.55)';
  ctx.lineWidth = Math.max(1, S * 0.03);
  ctx.beginPath();
  ctx.moveTo(cx - S * 0.07, 0); ctx.lineTo(cx - S * 0.07, hy - S * 0.4);
  ctx.moveTo(cx + S * 0.07, 0); ctx.lineTo(cx + S * 0.07, hy - S * 0.4);
  ctx.moveTo(cx, hy); ctx.lineTo(lx, ly);
  ctx.moveTo(cx, hy); ctx.lineTo(rx, ry);
  ctx.stroke();
  drawHook(ctx, cx, hy, S * 0.42);
}

/** The Next box: the shape the fundi says is coming, centred. */
export function drawNext(nctx, N, next, sprites, SHAPES) {
  if (!next || !sprites) return;
  const sh = SHAPES[next.shown], n = sh.m.length;
  let minX = n, maxX = -1, minY = n, maxY = -1;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (sh.m[y][x]) {
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const w = maxX - minX + 1, h = maxY - minY + 1, c = Math.floor(N / 4.3);
  const ox = (N - w * c) / 2, oy = (N - h * c) / 2;
  const cheap = next.cheap && next.shown === next.key;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (sh.m[y][x]) {
    nctx.drawImage(sprites.get(sh.mat, FRONT, shapeMask(sh.m, x, y), cheap), ox + (x - minX) * c, oy + (y - minY) * c, c, c);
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
  const above = site ? { x: r1.x, w: r1.w, h: r1.h, y: Math.max(S * 2.4, Math.min(r1.y - S * 2, lifted.y)) } : r1;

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

  // the floor: joined bays, with its deck and end wall so it reads as one solid storey
  ctx.globalAlpha = fade;
  const ch = r.h / L.rows.length, dx = r.w * 0.022, dy = dx * 0.8;
  if (p >= 0.12) {
    ctx.fillStyle = '#c9c3b6';
    ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x + dx, r.y - dy); ctx.lineTo(r.x + r.w + dx, r.y - dy); ctx.lineTo(r.x + r.w, r.y); ctx.fill();
    ctx.fillStyle = '#5d5b58';
    ctx.beginPath(); ctx.moveTo(r.x + r.w, r.y); ctx.lineTo(r.x + r.w + dx, r.y - dy); ctx.lineTo(r.x + r.w + dx, r.y - dy + r.h); ctx.lineTo(r.x + r.w, r.y + r.h); ctx.fill();
    L.rows.forEach((row, i) => drawStorey(ctx, sprites, row, r.x, r.y + i * ch, r.w, ch));
  }

  // a whole floor hangs level from a spreader beam: hook, slings to the beam, chains down to the deck
  const cx = r.x + r.w / 2, u = Math.max(S * 0.3, (S * r.w) / W);
  const beamY = r.y - u * 0.75, half = r.w * 0.42, reach = u * 1.9;
  let up = 0;
  if (p < 0.12) up = (r.y + S) * (1 - easeOut(p / 0.12)); // coming down for it
  else if (hold > 0) up = (r.y + S) * easeInOut(hold);     // and going back up
  const by = beamY - up, hookY = by - reach;
  ctx.globalAlpha = hold > 0 ? 0.6 * (1 - hold) : fade;
  ctx.strokeStyle = '#8a929c';
  ctx.lineWidth = Math.max(1.5, u * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx - u * 0.1, 0); ctx.lineTo(cx - u * 0.1, hookY - u * 0.7);
  ctx.moveTo(cx + u * 0.1, 0); ctx.lineTo(cx + u * 0.1, hookY - u * 0.7);
  ctx.moveTo(cx, hookY); ctx.lineTo(cx - half * 0.8, by);
  ctx.moveTo(cx, hookY); ctx.lineTo(cx + half * 0.8, by);
  for (let i = 0; i < 6; i++) { const px = cx - half + (half * 2 * i) / 5; ctx.moveTo(px, by); ctx.lineTo(px, r.y - up); }
  ctx.stroke();
  ctx.fillStyle = '#d8a520'; ctx.fillRect(cx - half - u * 0.1, by - u * 0.1, half * 2 + u * 0.2, u * 0.2);
  ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.fillRect(cx - half - u * 0.1, by - u * 0.1, half * 2 + u * 0.2, u * 0.05);
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(cx - half - u * 0.1, by + u * 0.05, half * 2 + u * 0.2, u * 0.05);
  drawHook(ctx, cx, hookY, u * 0.7);
  ctx.globalAlpha = 1;
}
