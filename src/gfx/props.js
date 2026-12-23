// The things that move through the site: the boda boda, the matatu, the marabou
// stork and the crane's hook block.
import { shade } from './util';

const TAU = Math.PI * 2;

/** A wheel: tyre, rim, spokes and hub, turned by `spin`. */
function wheel(g, x, y, r, spin, spokes) {
  g.fillStyle = '#121316';
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.16)';
  g.lineWidth = r * 0.07;
  g.beginPath(); g.arc(x, y, r * 0.93, 0, TAU); g.stroke();
  g.fillStyle = spokes ? '#2b2e33' : '#a9afb6';
  g.beginPath(); g.arc(x, y, r * 0.66, 0, TAU); g.fill();
  g.strokeStyle = spokes ? '#c3c8ce' : '#5e646c';
  g.lineWidth = r * (spokes ? 0.05 : 0.13);
  g.beginPath();
  const n = spokes ? 8 : 5;
  for (let i = 0; i < n; i++) {
    const a = spin + (i * TAU) / n;
    g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62);
  }
  g.stroke();
  g.strokeStyle = '#d5d9de';
  g.lineWidth = r * 0.09;
  g.beginPath(); g.arc(x, y, r * 0.66, 0, TAU); g.stroke();
  g.fillStyle = '#7b8188';
  g.beginPath(); g.arc(x, y, r * 0.2, 0, TAU); g.fill();
}

/** A boda boda facing right, standing on y, about w wide. */
export function drawBoda(g, cx, y, w) {
  const u = w / 100, X = (v) => cx + (v - 50) * u, Y = (v) => y - v * u;
  const line = (color, width, pts) => {
    g.strokeStyle = color;
    g.lineWidth = width * u;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.beginPath();
    pts.forEach(([px, py], i) => (i ? g.lineTo(X(px), Y(py)) : g.moveTo(X(px), Y(py))));
    g.stroke();
  };
  g.save();
  g.fillStyle = 'rgba(0,0,0,.45)';
  g.beginPath(); g.ellipse(cx, y, w * 0.5, w * 0.05); g.fill();
  wheel(g, X(19), Y(19), 19 * u, 0.2, true);
  wheel(g, X(81), Y(19), 19 * u, 0.5, true);
  line('#8f959d', 4.5, [[19, 19], [45, 22]]);                 // swing arm
  line('#23262b', 5, [[40, 48], [45, 22], [62, 24], [70, 56]]); // frame
  line('#c9ced4', 5, [[81, 19], [71, 60]]);                   // fork
  line('#e4e7ea', 5.5, [[56, 20], [40, 14], [8, 17]]);        // exhaust
  // engine, with cooling fins
  g.fillStyle = '#5b6068';
  g.beginPath(); g.roundRect(X(44), Y(37), 20 * u, 21 * u, 3 * u); g.fill();
  g.fillStyle = '#a4aab1';
  for (let i = 0; i < 4; i++) g.fillRect(X(47), Y(36 - i * 3.6), 15 * u, 1.5 * u);
  g.fillStyle = '#8b9199';
  g.beginPath(); g.arc(X(53), Y(20), 6 * u, 0, TAU); g.fill();
  // mudguards
  g.strokeStyle = '#c22f22';
  g.lineWidth = 4 * u;
  g.beginPath(); g.arc(X(81), Y(19), 22 * u, -2.5, -0.9); g.stroke();
  g.beginPath(); g.arc(X(19), Y(19), 22 * u, -2.6, -0.8); g.stroke();
  // tank
  const tank = g.createLinearGradient(0, Y(64), 0, Y(42));
  tank.addColorStop(0, '#ff7a63'); tank.addColorStop(0.35, '#d8301f'); tank.addColorStop(1, '#7c130c');
  g.fillStyle = tank;
  g.beginPath();
  g.moveTo(X(45), Y(46)); g.quadraticCurveTo(X(48), Y(63), X(60), Y(63)); g.quadraticCurveTo(X(72), Y(62), X(71), Y(50));
  g.quadraticCurveTo(X(62), Y(42), X(45), Y(46));
  g.fill();
  // long passenger seat and carrier
  g.fillStyle = '#17181b';
  g.beginPath();
  g.moveTo(X(10), Y(53)); g.lineTo(X(46), Y(48)); g.lineTo(X(47), Y(55)); g.quadraticCurveTo(X(28), Y(61), X(10), Y(61));
  g.fill();
  line('rgba(255,255,255,.28)', 1.4, [[13, 60], [44, 55.5]]);
  line('#b9bec4', 2.6, [[2, 52], [20, 50]]);
  // bars, mirror and lamp
  line('#1b1d20', 4, [[71, 60], [68, 74], [58, 77]]);
  line('#1b1d20', 2, [[67, 75], [70, 86]]);
  g.fillStyle = '#c9d6df';
  g.beginPath(); g.ellipse(X(70), Y(88), 5 * u, 3.4 * u); g.fill();
  g.fillStyle = '#2a2d31';
  g.beginPath(); g.arc(X(76), Y(64), 7.5 * u, 0, TAU); g.fill();
  g.fillStyle = '#fff4c8';
  g.beginPath(); g.ellipse(X(79), Y(64), 4.6 * u, 6.2 * u); g.fill();
  g.restore();
}

/** A matatu, x..x+len wide and h tall, driving in direction dir. */
export function drawMatatu(g, x, y, len, h, dir, now) {
  const R = (a, b, w, k) => g.fillRect(x + a * len, y + b * h, w * len, k * h);
  g.save();
  if (dir < 0) { g.translate(2 * x + len, 0); g.scale(-1, 1); } // art faces right
  // headlight beam and shadow
  const beam = g.createLinearGradient(x + len, 0, x + len * 1.7, 0);
  beam.addColorStop(0, 'rgba(255,240,190,.55)'); beam.addColorStop(1, 'rgba(255,240,190,0)');
  g.fillStyle = beam;
  g.beginPath();
  g.moveTo(x + len * 0.985, y + h * 0.60); g.lineTo(x + len * 1.7, y + h * 0.30); g.lineTo(x + len * 1.7, y + h * 1.05); g.lineTo(x + len * 0.985, y + h * 0.72);
  g.fill();
  g.fillStyle = 'rgba(0,0,0,.5)';
  g.blur = h * 0.05;
  g.beginPath(); g.ellipse(x + len / 2, y + h * 1.0, len * 0.5, h * 0.07); g.fill();
  g.blur = 0;
  // body
  const body = g.createLinearGradient(0, y, 0, y + h * 0.9);
  body.addColorStop(0, '#ffffff'); body.addColorStop(0.42, '#e9e6de'); body.addColorStop(0.9, '#a8a59d'); body.addColorStop(1, '#6d6a64');
  g.fillStyle = body;
  g.beginPath();
  g.moveTo(x + len * 0.02, y + h * 0.88); g.lineTo(x + len * 0.02, y + h * 0.14); g.quadraticCurveTo(x + len * 0.02, y + h * 0.04, x + len * 0.06, y + h * 0.04);
  g.lineTo(x + len * 0.78, y + h * 0.04); g.quadraticCurveTo(x + len * 0.85, y + h * 0.05, x + len * 0.90, y + h * 0.42);
  g.lineTo(x + len * 0.975, y + h * 0.52); g.quadraticCurveTo(x + len, y + h * 0.56, x + len, y + h * 0.88);
  g.fill();
  // painted flames and the yellow line
  g.fillStyle = '#b3202c';
  g.beginPath();
  g.moveTo(x + len * 0.02, y + h * 0.86); g.lineTo(x + len * 0.02, y + h * 0.60);
  for (let i = 0; i < 5; i++) { g.lineTo(x + len * (0.16 + i * 0.12), y + h * 0.60); g.lineTo(x + len * (0.10 + i * 0.12), y + h * 0.74); }
  g.lineTo(x + len * 0.66, y + h * 0.86);
  g.fill();
  g.fillStyle = '#f0b41c';
  R(0.02, 0.50, 0.93, 0.09);
  g.fillStyle = '#1b2230';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  // windows with a sky reflection
  const glass = g.createLinearGradient(0, y + h * 0.12, 0, y + h * 0.46);
  glass.addColorStop(0, '#8fb2c9'); glass.addColorStop(0.5, '#33475c'); glass.addColorStop(1, '#141d29');
  for (let i = 0; i < 4; i++) {
    g.fillStyle = '#15181d';
    R(0.05 + i * 0.165, 0.11, 0.150, 0.36);
    g.fillStyle = glass;
    R(0.058 + i * 0.165, 0.14, 0.134, 0.30);
  }
  g.fillStyle = glass;
  g.beginPath();
  g.moveTo(x + len * 0.72, y + h * 0.13); g.lineTo(x + len * 0.79, y + h * 0.13); g.lineTo(x + len * 0.865, y + h * 0.46); g.lineTo(x + len * 0.72, y + h * 0.46);
  g.fill();
  g.strokeStyle = 'rgba(0,0,0,.35)';
  g.lineWidth = h * 0.02;
  g.beginPath(); g.moveTo(x + len * 0.55, y + h * 0.1); g.lineTo(x + len * 0.55, y + h * 0.86); g.moveTo(x + len * 0.71, y + h * 0.1); g.lineTo(x + len * 0.71, y + h * 0.86); g.stroke();
  // lamps, bumper, roof rack
  g.fillStyle = '#fff6d2';
  R(0.955, 0.60, 0.038, 0.12);
  g.fillStyle = '#ff3a2a';
  R(0.02, 0.60, 0.016, 0.16);
  g.fillStyle = '#2a2d32';
  R(0.90, 0.82, 0.11, 0.08);
  R(0.10, -0.03, 0.55, 0.03);
  wheel(g, x + len * 0.20, y + h * 0.86, h * 0.17, (now / 40) % TAU, false);
  wheel(g, x + len * 0.80, y + h * 0.86, h * 0.17, (now / 40) % TAU, false);
  g.restore();
}

/** A marabou stork in flight, body at x,y. flap runs -1..1. */
export function drawStork(g, x, y, u, flap) {
  const wing = (front) => {
    const up = -flap * u * 1.5, s = front ? 1 : 0.86;
    const f = g.createLinearGradient(0, y + up, 0, y + u * 0.4);
    f.addColorStop(0, front ? '#14171c' : '#0c0e12'); f.addColorStop(1, front ? '#4a525e' : '#2c323a');
    g.fillStyle = f;
    g.beginPath();
    g.moveTo(x + u * 0.55, y - u * 0.12);
    g.quadraticCurveTo(x + u * 0.5, y + up * 0.8 * s, x - u * 0.5, y + up * 1.25 * s);
    // ragged flight feathers
    for (let i = 0; i < 5; i++) {
      const k = i / 5, fx = x - u * (0.7 + k * 0.5), fy = y + up * (1.2 - k * 0.95) * s;
      g.lineTo(fx - u * 0.62, fy + u * 0.12); g.lineTo(fx - u * 0.12, fy + u * 0.2);
    }
    g.lineTo(x - u * 0.7, y + u * 0.12);
    g.fill();
  };
  g.save();
  wing(false);
  // legs trail behind
  g.strokeStyle = '#8f8a80';
  g.lineWidth = u * 0.1;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(x - u * 0.6, y + u * 0.25); g.lineTo(x - u * 2.1, y + u * 0.42); g.moveTo(x - u * 0.6, y + u * 0.3); g.lineTo(x - u * 2.0, y + u * 0.58); g.stroke();
  // tail and body
  g.fillStyle = '#20242b';
  g.beginPath(); g.moveTo(x - u * 0.5, y - u * 0.12); g.lineTo(x - u * 1.45, y + u * 0.02); g.lineTo(x - u * 1.35, y + u * 0.26); g.lineTo(x - u * 0.4, y + u * 0.34); g.fill();
  const b = g.createLinearGradient(0, y - u * 0.35, 0, y + u * 0.5);
  b.addColorStop(0, '#3b424d'); b.addColorStop(0.42, '#d9d5cb'); b.addColorStop(1, '#8e8a80');
  g.fillStyle = b;
  g.beginPath(); g.ellipse(x, y + u * 0.08, u * 0.86, u * 0.38); g.fill();
  // bare pink neck, throat pouch, head and the great bill
  g.strokeStyle = '#c98679';
  g.lineWidth = u * 0.24;
  g.beginPath(); g.moveTo(x + u * 0.7, y); g.quadraticCurveTo(x + u * 1.1, y + u * 0.1, x + u * 1.2, y - u * 0.24); g.stroke();
  g.fillStyle = '#d9604f';
  g.beginPath(); g.ellipse(x + u * 1.02, y + u * 0.22, u * 0.14, u * 0.24); g.fill();
  g.fillStyle = '#c07c70';
  g.beginPath(); g.arc(x + u * 1.24, y - u * 0.3, u * 0.21, 0, TAU); g.fill();
  const bill = g.createLinearGradient(0, y - u * 0.4, 0, y);
  bill.addColorStop(0, '#d8c79c'); bill.addColorStop(1, '#7f7152');
  g.fillStyle = bill;
  g.beginPath(); g.moveTo(x + u * 1.34, y - u * 0.46); g.lineTo(x + u * 2.35, y - u * 0.02); g.lineTo(x + u * 1.32, y - u * 0.14); g.fill();
  g.fillStyle = '#111';
  g.beginPath(); g.arc(x + u * 1.29, y - u * 0.35, u * 0.045, 0, TAU); g.fill();
  wing(true);
  g.restore();
}

/** The crane's hook block: sheaves in a yellow housing with a steel hook below. y is the hook's eye. */
export function drawHook(g, x, y, u) {
  g.save();
  g.strokeStyle = '#8d949c';
  g.lineWidth = u * 0.13;
  g.lineCap = 'round';
  g.beginPath(); g.moveTo(x, y - u * 0.42); g.lineTo(x, y - u * 0.2); g.stroke();
  g.beginPath(); g.moveTo(x, y - u * 0.22); g.arc(x, y - u * 0.02, u * 0.17, -1.57, 2.7); g.stroke();
  const h = g.createLinearGradient(x - u * 0.4, 0, x + u * 0.4, 0);
  h.addColorStop(0, '#ffd95c'); h.addColorStop(0.5, '#e2ad22'); h.addColorStop(1, '#8a6410');
  g.fillStyle = h;
  g.beginPath(); g.roundRect(x - u * 0.36, y - u * 1.12, u * 0.72, u * 0.72, u * 0.12); g.fill();
  g.fillStyle = '#17191d';
  for (let i = 0; i < 3; i++) {
    g.beginPath();
    const sx = x - u * 0.34 + i * u * 0.26;
    g.moveTo(sx, y - u * 0.44); g.lineTo(sx + u * 0.12, y - u * 0.62); g.lineTo(sx + u * 0.24, y - u * 0.62); g.lineTo(sx + u * 0.12, y - u * 0.44);
    g.fill();
  }
  g.fillStyle = '#3b3f46';
  g.beginPath(); g.arc(x, y - u * 0.84, u * 0.16, 0, TAU); g.fill();
  g.fillStyle = shade('#e2ad22', 0.4);
  g.beginPath(); g.arc(x, y - u * 0.84, u * 0.05, 0, TAU); g.fill();
  g.restore();
}
