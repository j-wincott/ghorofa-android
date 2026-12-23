// Block sprites and the board background. Each sprite is one face of one cell. All
// of a material's sprites are painted together, on one sheet, and then kept: what
// costs time is copying a picture back from the GPU, so there is one copy, not thirty.
import { MATERIALS, COLS, ROWS, RUBBLE, MUD } from '../engine/constants';
import { renderToImage } from './ctx2d';
import { paintMaterial } from './materials';
import { BARE, drawBay, drawSlab } from './bays';

export const DEPTH = 0.2; // how far blocks reach back into the board, in cells
export const JOINED = 10; // a bay with neighbours on both sides
export const FRONT = 0, TOP = 1, SIDE = 2;

const CEMENT = { color: '#b9b3a6', pattern: 'slab' };
const BODA = 9;

function paintSprite(g, mat, face, mask, cheap, S, D) {
  const h = face === TOP ? D : face === SIDE ? S + D : S;
  const loose = mat === RUBBLE || mat === MUD; // fallen stuff: no window, no floor
  // every bay has a concrete deck on top, ready for the next floor
  const skin = mat === BARE || (face === TOP && !loose) ? CEMENT : MATERIALS[mat];
  if (face === FRONT && !loose) {
    // the wall is painted with its piece's edges; cracks go over the window too, faintly
    paintMaterial(g, skin, { S, D, face, mask, cheap });
    if (cheap) g.globalAlpha = 0.55;
    drawBay(g, mat, S);
    g.globalAlpha = 1;
    drawSlab(g, S);
  } else {
    paintMaterial(g, skin, { S, D, face, mask, cheap });
    if (face === SIDE && !loose) { // the slab's end
      g.fillStyle = 'rgba(126,122,116,1)';
      g.beginPath(); g.moveTo(0, h - S * 0.13); g.lineTo(D, h - S * 0.13 - D); g.lineTo(D, h - D); g.lineTo(0, h); g.fill();
    }
  }
}

const GAP = 2; // clear pixels between sprites, so none picks up its neighbour's edge

/** Every face of one material, for every way its cells can join. */
function makeSheet(mat, cheap, S, D) {
  const cuts = new Map(), list = [];
  const fw = S + D + GAP, W = fw * 6; // rows of six, with room for the widest face
  let x = 0, y = 0;
  const place = (face, mask, w, h, row) => {
    if (x + w > W) { x = 0; y += row + GAP; }
    const cut = { sheet: null, x, y, w, h };
    cuts.set(face * 16 + mask, cut);
    list.push([cut, face, mask]);
    x += w + GAP;
  };
  for (let k = 0; k < 16; k++) place(FRONT, k, S, S, S);
  x = 0; y += S + GAP;
  for (let k = 0; k < 16; k++) if (!(k & 1)) place(TOP, k, S + D, D, D); // hidden when something is on top
  x = 0; y += D + GAP;
  for (let k = 0; k < 16; k++) if (!(k & 2)) place(SIDE, k, D, S + D, S + D);
  const sheet = renderToImage(W, y + S + D, (g) => {
    for (const [cut, face, mask] of list) {
      g.save();
      g.translate(cut.x, cut.y);
      paintSprite(g, mat, face, mask, cheap, S, D);
      g.restore();
    }
  });
  for (const [cut] of list) cut.sheet = sheet;
  return cuts;
}

/** Which sides of cell x,y carry on into the same piece: 1 top, 2 right, 4 bottom, 8 left. */
export function shapeMask(m, x, y) {
  const at = (cx, cy) => !!(m[cy] && m[cy][cx]);
  return (at(x, y - 1) ? 1 : 0) | (at(x + 1, y) ? 2 : 0) | (at(x, y + 1) ? 4 : 0) | (at(x - 1, y) ? 8 : 0);
}

/**
 * The sprites for one cell size.
 * `get` paints a missing material on the spot; `warm` paints the next one the game
 * is bound to need, and is called behind menus so none is painted in mid-play.
 */
export function buildSprites(S) {
  const D = Math.max(2, Math.round(S * DEPTH));
  const sheets = new Map();
  const sheetOf = (mat, cheap) => {
    const key = mat * 2 + (cheap ? 1 : 0);
    let cuts = sheets.get(key);
    if (!cuts) { cuts = makeSheet(mat, cheap, S, D); sheets.set(key, cuts); }
    return cuts;
  };
  const queue = [];
  for (const cheap of [false, true]) for (let mat = 0; mat < BODA; mat++) queue.push([mat, cheap]);
  queue.push([BODA, false], [BARE, false], [RUBBLE, false], [MUD, false]);
  return {
    S, D,
    get: (mat, face, mask, cheap) => sheetOf(mat, cheap).get(face * 16 + mask),
    /** Paints one more material; false once they are all done. */
    warm() {
      if (queue.length) sheetOf(...queue.shift());
      return queue.length > 0;
    },
  };
}

// the board is a dark shaft in front of the scene: smoked glass, with faint setting-out lines
export function buildBg(S) {
  const W = COLS * S, H = ROWS * S;
  return renderToImage(W, H, (g) => {
    const v = g.createLinearGradient(0, 0, 0, H);
    v.addColorStop(0, 'rgba(7,12,20,.80)');
    v.addColorStop(0.55, 'rgba(8,13,22,.70)');
    v.addColorStop(1, 'rgba(6,10,17,.66)');
    g.fillStyle = v;
    g.fillRect(0, 0, W, H);
    // the sides fall into shade
    for (const [x0, x1] of [[0, S * 1.1], [W, W - S * 1.1]]) {
      const e = g.createLinearGradient(x0, 0, x1, 0);
      e.addColorStop(0, 'rgba(0,0,0,.42)');
      e.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = e;
      g.fillRect(Math.min(x0, x1), 0, S * 1.1, H);
    }
    g.strokeStyle = 'rgba(255,255,255,.05)';
    g.lineWidth = Math.max(1, S * 0.012);
    g.beginPath();
    for (let x = 1; x < COLS; x++) { g.moveTo(x * S, 0); g.lineTo(x * S, H); }
    for (let y = 1; y < ROWS; y++) { g.moveTo(0, y * S); g.lineTo(W, y * S); }
    g.stroke();
  });
}

/**
 * One finished floor, w x h at x,y: ten joined bays on one slab. The crane carries
 * this and the building is made of it, so a floor looks the same all the way up.
 * @param {number[]} row  materials, -1 where the floor was left as bare frame (rubble and mud are too)
 */
export function drawStorey(g, sprites, row, x, y, w, h) {
  const cw = w / row.length;
  row.forEach((mat, i) => g.drawImage(sprites.get(mat < 0 || mat === RUBBLE || mat === MUD ? BARE : mat, FRONT, JOINED, false), x + i * cw, y, cw + 0.5, h + 0.5));
}
