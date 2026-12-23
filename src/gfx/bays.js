// Every block is one bay of a storey: a stretch of wall with its window or door,
// standing on its own length of concrete floor slab. Set side by side, ten bays
// make a floor. The wall itself is painted by materials.js; this adds the rest.
import { paintWall } from './city';
import { drawBoda } from './props';

export const SLAB = 0.13; // thickness of the floor slab, in cells
export const BARE = 12;   // a bay left as open concrete frame, where cheap cement fell out of a floor
const CONCRETE = [0.66, 0.645, 0.61];

// the glazed part of each material's bay, in cells: what lights up at night
export const GLAZING = {
  0: [0.26, 0.19, 0.48, 0.44], 1: [0.24, 0.22, 0.52, 0.38], 2: [0.27, 0.15, 0.46, 0.72], 3: [0.06, 0.07, 0.88, 0.62],
  4: [0.17, 0.22, 0.66, 0.38], 5: [0.12, 0.20, 0.76, 0.66], 6: [0.30, 0.19, 0.40, 0.44], 7: [0.24, 0.22, 0.52, 0.38], 8: [0.06, 0.07, 0.88, 0.62],
};

function glazing(g, x, y, w, h, S) {
  const f = S * 0.03;
  g.fillStyle = 'rgba(0,0,0,.5)';
  g.fillRect(x - f, y - f * 1.3, w + f * 2, h + f * 2.3); // set back into the wall
  const v = g.createLinearGradient(0, y, 0, y + h);
  v.addColorStop(0, '#d6e8f2'); v.addColorStop(0.42, '#86abc4'); v.addColorStop(0.56, '#41607a'); v.addColorStop(1, '#22333f');
  g.fillStyle = v;
  g.fillRect(x, y, w, h);
}
function curtains(g, x, y, w, h, a, b) {
  const cw = w * 0.26;
  for (const cx of [x, x + w - cw]) for (let i = 0; i < 4; i++) {
    g.fillStyle = i % 2 ? a : b;
    g.fillRect(cx + (cw * i) / 4, y, cw / 4 + 0.5, h);
  }
}
function shine(g, x, y, w, h) {
  g.fillStyle = 'rgba(255,255,255,.24)';
  g.beginPath(); g.moveTo(x, y + h * 0.8); g.lineTo(x + w * 0.62, y); g.lineTo(x + w * 0.9, y); g.lineTo(x, y + h); g.fill();
}
function frame(g, x, y, w, h, S, color, cols, rows) {
  g.strokeStyle = color;
  g.lineWidth = S * 0.032;
  g.strokeRect(x, y, w, h);
  g.lineWidth = S * 0.022;
  g.beginPath();
  for (let i = 1; i < cols; i++) { g.moveTo(x + (w * i) / cols, y); g.lineTo(x + (w * i) / cols, y + h); }
  for (let i = 1; i < rows; i++) { g.moveTo(x, y + (h * i) / rows); g.lineTo(x + w, y + (h * i) / rows); }
  g.stroke();
}
function ledge(g, x, y, w, S, color) { // a sill or lintel, with its shadow
  g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + S * 0.045, w, S * 0.03);
  g.fillStyle = color; g.fillRect(x, y, w, S * 0.048);
  g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x, y, w, S * 0.012);
}

/** What stands in the bay, over its wall. */
export function drawBay(g, mat, S) {
  const q = (GLAZING[mat] || [0, 0, 1, 1]).map((v) => v * S);
  const [x, y, w, h] = q;
  switch (mat) {
    case 0: // stone: a casement with a dressed sill and lintel
      glazing(g, x, y, w, h, S); curtains(g, x, y, w, h, '#e9dfca', '#c3b597'); shine(g, x, y, w, h);
      frame(g, x, y, w, h, S, '#f1f1ee', 2, 1);
      ledge(g, x - S * 0.06, y - S * 0.07, w + S * 0.12, S, '#d8ccb0'); ledge(g, x - S * 0.06, y + h + S * 0.02, w + S * 0.12, S, '#d8ccb0');
      break;
    case 1: case 7: { // mabati: a steel window behind burglar bars
      glazing(g, x, y, w, h, S);
      if (mat === 7) curtains(g, x, y, w, h, '#d7b268', '#a98440');
      shine(g, x, y, w, h);
      frame(g, x, y, w, h, S, mat === 1 ? '#e8edf2' : '#f3ead2', 3, 1);
      g.strokeStyle = '#1e2329'; g.lineWidth = S * 0.014;
      g.beginPath(); for (let i = 1; i < 7; i++) { g.moveTo(x + (w * i) / 7, y); g.lineTo(x + (w * i) / 7, y + h); } g.moveTo(x, y + h / 2); g.lineTo(x + w, y + h / 2); g.stroke();
      ledge(g, x - S * 0.05, y + h + S * 0.02, w + S * 0.1, S, '#b9bec4');
      break;
    }
    case 2: { // brick: a balcony door with its railing
      const rail = S * 0.56, x0 = x - S * 0.1, w0 = w + S * 0.2;
      glazing(g, x, y, w, h, S); curtains(g, x, y, w, h, '#efe7d6', '#cfc3aa'); shine(g, x, y, w, h);
      frame(g, x, y, w, h, S, '#f4f2ec', 2, 1);
      ledge(g, x - S * 0.06, y - S * 0.07, w + S * 0.12, S, '#cfc7b8');
      g.strokeStyle = '#17191d'; g.lineWidth = S * 0.018;
      g.beginPath(); for (let i = 0; i <= 8; i++) { g.moveTo(x0 + (w0 * i) / 8, rail); g.lineTo(x0 + (w0 * i) / 8, S * (1 - SLAB)); } g.stroke();
      g.lineWidth = S * 0.034; g.beginPath(); g.moveTo(x0 - S * 0.01, rail); g.lineTo(x0 + w0 + S * 0.01, rail); g.stroke();
      break;
    }
    case 4: // container home: a wide window under a steel canopy
      glazing(g, x, y, w, h, S); shine(g, x, y, w, h);
      g.fillStyle = 'rgba(255,214,150,.35)'; g.fillRect(x, y + h * 0.5, w, h * 0.5);
      frame(g, x, y, w, h, S, '#23272d', 3, 1);
      ledge(g, x - S * 0.05, y - S * 0.075, w + S * 0.1, S, '#7a3f10');
      break;
    case 5: { // steel frame: open deck behind a glass balustrade
      const top = S * 0.60, b = g.createLinearGradient(0, top, 0, S * (1 - SLAB));
      b.addColorStop(0, 'rgba(190,220,236,.50)'); b.addColorStop(1, 'rgba(120,160,184,.26)');
      g.fillStyle = b; g.fillRect(S * 0.10, top, S * 0.80, S * (1 - SLAB) - top);
      g.fillStyle = '#dfe4e8'; g.fillRect(S * 0.09, top - S * 0.022, S * 0.82, S * 0.034);
      break;
    }
    case 6: { // timber: a window between open shutters
      glazing(g, x, y, w, h, S); curtains(g, x, y, w, h, '#b65a4a', '#8a3d30'); shine(g, x, y, w, h);
      frame(g, x, y, w, h, S, '#f0e6d0', 2, 2);
      for (const sx of [x - S * 0.17, x + w + S * 0.03]) {
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(sx + S * 0.015, y + S * 0.02, S * 0.14, h);
        g.fillStyle = '#2f6b57'; g.fillRect(sx, y, S * 0.14, h);
        g.fillStyle = 'rgba(0,0,0,.28)'; for (let i = 1; i < 8; i++) g.fillRect(sx + S * 0.02, y + (h * i) / 8, S * 0.10, S * 0.014);
      }
      ledge(g, x - S * 0.05, y + h + S * 0.02, w + S * 0.1, S, '#e0cfa8');
      break;
    }
    case 9: drawBoda(g, S * 0.5, S * (1 - SLAB), S * 0.76); break; // the boda's parking bay
    case BARE: {
      const v = g.createLinearGradient(0, 0, 0, S);
      v.addColorStop(0, '#0f1116'); v.addColorStop(0.7, '#33332f'); v.addColorStop(1, '#5a564d');
      g.fillStyle = v; g.fillRect(S * 0.12, S * 0.12, S * 0.76, S * 0.8);
      g.fillStyle = '#b3702f';
      for (const px of [0.30, 0.50, 0.70]) { g.fillRect(S * px - S * 0.014, S * 0.12, S * 0.028, S * 0.78); g.fillRect(S * px - S * 0.05, S * 0.12, S * 0.1, S * 0.025); }
      break;
    }
    default: break; // the glass bays are all window already
  }
}

/** The length of floor slab the bay stands on. It runs edge to edge, so neighbours join into one floor. */
export function drawSlab(g, S) {
  const t = S * SLAB, y = S - t;
  paintWall(g, 0, y, S, t, CONCRETE.map((v) => v * 1.1), { seed: 4, u: S * 2 });
  g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(0, y, S, Math.max(1, S * 0.018));
  g.fillStyle = 'rgba(0,0,0,.38)'; g.fillRect(0, S - Math.max(1, S * 0.022), S, Math.max(1, S * 0.022));
}
