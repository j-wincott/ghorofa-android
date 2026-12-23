// Dust, chips and sparks. Purely for show: it watches the game from outside and
// never changes it.
import { COLS, MATERIALS, RUBBLE, MUD } from '../engine/constants';

const MAX = 260;
const DUST = ['196,178,150', '168,160,150', '214,204,186'];

export function createFx() {
  let parts = [];
  let lastPiece = null, lastState = '', lastLift = null, lastTricks = '', lastNow = 0;
  let view = null; // where the falling piece is drawn: it glides between cells
  const puffs = (x, y, n, spread, speed, size, life) => {
    for (let i = 0; i < n && parts.length < MAX; i++) {
      parts.push({
        kind: 0, x: x + (Math.random() - 0.5) * spread, y: y - Math.random() * 0.15,
        vx: (Math.random() - 0.5) * speed, vy: -Math.random() * speed * 0.35,
        r: size * (0.5 + Math.random()), t: 0, life: life * (0.6 + Math.random() * 0.7), c: DUST[(Math.random() * 3) | 0],
      });
    }
  };
  const chips = (x, y, n, color, power) => {
    for (let i = 0; i < n && parts.length < MAX; i++) {
      parts.push({
        kind: 1, x: x + (Math.random() - 0.5) * 0.8, y: y + (Math.random() - 0.5) * 0.6,
        vx: (Math.random() - 0.5) * power, vy: -Math.random() * power, a: Math.random() * 6, va: (Math.random() - 0.5) * 16,
        r: 0.05 + Math.random() * 0.09, t: 0, life: 0.5 + Math.random() * 0.5, c: color,
      });
    }
  };

  // a piece that has just set: dust all along the edges it landed on
  function landed(p, grid) {
    for (let y = 0; y < p.m.length; y++) for (let x = 0; x < p.m.length; x++) {
      if (!p.m[y][x] || (p.m[y + 1] && p.m[y + 1][x])) continue;
      const gx = p.x + x, gy = p.y + y + 1;
      if (gy < 1 || !grid) continue;
      puffs(gx + 0.5, gy, 4, 0.9, 2.6, 0.16, 0.55);
      if (p.mat === 5) for (let i = 0; i < 3; i++) parts.push({ kind: 2, x: gx + Math.random(), y: gy, vx: (Math.random() - 0.5) * 7, vy: -Math.random() * 5, t: 0, life: 0.35, r: 0.03 });
    }
  }

  return {
    /** Steps the effects and returns where to draw the falling piece, in cells. */
    update(game, now) {
      const dt = Math.min(0.05, lastNow ? (now - lastNow) / 1000 : 0);
      lastNow = now;
      const { piece, state, tricks: T } = game;
      if (lastPiece && piece !== lastPiece && (state === 'play' || state === 'flash')) landed(lastPiece, game.grid);
      if (piece !== lastPiece) view = piece ? { x: piece.x, y: piece.y - 0.6 } : null;
      lastPiece = piece;
      if (piece && view) {
        const k = 1 - Math.exp(-dt * 26);
        view.x += (piece.x - view.x) * k;
        view.y += (piece.y - view.y) * k;
        if (Math.abs(piece.y - view.y) > 2.5) view.y = piece.y; // an upward shove by the flood, or a restart
      }
      // the finished floor is cut loose
      if (state === 'collapse' && lastState === 'flash' && game.lift && game.lift !== lastLift) {
        for (const y of game.fullRows) for (let x = 0; x < COLS; x++) {
          puffs(x + 0.5, y + 1, 2, 1, 2.2, 0.26, 0.9);
          const c = game.grid && game.grid[y][x];
          if (c && c.mat === RUBBLE) chips(x + 0.5, y + 0.5, 4, MATERIALS[RUBBLE].color, 6);
        }
        lastLift = game.lift;
      }
      lastState = state;
      // the ground giving way, the river coming in, and the kanjo's demolition
      const phases = ['sinkhole', 'flood', 'kanjo'].map((k) => (T[k] ? T[k].phase : 'idle'));
      const key = phases.join();
      if (key !== lastTricks) {
        const was = lastTricks.split(',');
        if (phases[0] === 'active') { puffs(T.sinkhole.col + 0.5, 18, 16, 1.2, 4, 0.4, 1); chips(T.sinkhole.col + 0.5, 17.6, 10, '#6b4a30', 8); }
        if (phases[1] === 'active') chips(COLS / 2, 17.4, 14, MATERIALS[MUD].color, 9);
        if (was[2] === 'active' && phases[2] === 'idle' && state === 'play') puffs(T.kanjo.col + 0.5, 17, 10, 1, 3, 0.35, 0.8);
        lastTricks = key;
      }
      for (const p of parts) {
        p.t += dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.kind === 0) { const drag = Math.exp(-dt * 3.5); p.vx *= drag; p.vy *= drag; p.r += dt * 0.35; }
        else { p.vy += 22 * dt; if (p.kind === 1) p.a += p.va * dt; }
      }
      parts = parts.filter((p) => p.t < p.life);
      return view;
    },
    draw(ctx, S) {
      for (const p of parts) {
        const k = 1 - p.t / p.life;
        if (p.kind === 0) {
          // three soft-ish rings are cheaper than a blur, and read as a puff
          for (let i = 0; i < 3; i++) {
            ctx.fillStyle = 'rgba(' + p.c + ',' + (0.085 * Math.ceil(k * 8) / 8).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(p.x * S, p.y * S, p.r * S * (1 - i * 0.27), 0, 6.3); ctx.fill();
          }
        } else if (p.kind === 1) {
          ctx.save();
          ctx.translate(p.x * S, p.y * S);
          ctx.rotate(p.a);
          ctx.globalAlpha = Math.min(1, k * 2);
          ctx.fillStyle = p.c;
          ctx.fillRect(-p.r * S, -p.r * S * 0.7, p.r * S * 2, p.r * S * 1.4);
          ctx.fillStyle = 'rgba(255,255,255,.25)';
          ctx.fillRect(-p.r * S, -p.r * S * 0.7, p.r * S * 2, p.r * S * 0.4);
          ctx.restore();
        } else {
          ctx.strokeStyle = k > 0.5 ? '#fff2c0' : '#ff9d3c';
          ctx.lineWidth = S * 0.035;
          ctx.beginPath(); ctx.moveTo(p.x * S, p.y * S); ctx.lineTo((p.x - p.vx * 0.03) * S, (p.y - p.vy * 0.03) * S); ctx.stroke();
        }
      }
    },
  };
}
