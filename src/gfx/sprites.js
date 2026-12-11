// Block sprites and the board background, drawn once per cell size.
// The pattern code is the web game's makeSprite(), unchanged.
import { MATERIALS, COLS, ROWS } from '../engine/constants';
import { renderToImage } from './ctx2d';
import { shade } from './util';

function makeSprite(mat, cheap, S) {
  return renderToImage(S, S, (g) => {
    const b = Math.max(1, Math.round(S * 0.09));
    const grad = g.createLinearGradient(0, 0, S, S);
    grad.addColorStop(0, shade(mat.color, 0.12));
    grad.addColorStop(1, shade(mat.color, -0.14));
    g.fillStyle = grad;
    g.fillRect(0, 0, S, S);
    g.strokeStyle = 'rgba(0,0,0,.28)';
    g.lineWidth = Math.max(1, S * 0.05);
    g.beginPath();
    switch (mat.pattern) {
      case 'stone':
        g.moveTo(0, S / 2); g.lineTo(S, S / 2);
        g.moveTo(S / 2, 0); g.lineTo(S / 2, S / 2);
        g.moveTo(S / 4, S / 2); g.lineTo(S / 4, S);
        g.moveTo(S * 0.75, S / 2); g.lineTo(S * 0.75, S);
        break;
      case 'mabati':
        for (let i = 1; i < 5; i++) { g.moveTo(S * i / 5, 0); g.lineTo(S * i / 5, S); }
        break;
      case 'brick':
        for (let i = 1; i < 3; i++) { g.moveTo(0, S * i / 3); g.lineTo(S, S * i / 3); }
        g.moveTo(S / 2, 0); g.lineTo(S / 2, S / 3);
        g.moveTo(S / 4, S / 3); g.lineTo(S / 4, S * 2 / 3);
        g.moveTo(S * 0.75, S / 3); g.lineTo(S * 0.75, S * 2 / 3);
        g.moveTo(S / 2, S * 2 / 3); g.lineTo(S / 2, S);
        break;
      case 'container':
        for (let i = 1; i < 4; i++) { g.moveTo(S * i / 4, b * 2); g.lineTo(S * i / 4, S - b * 2); }
        break;
      case 'steel':
        g.moveTo(b, b); g.lineTo(S - b, S - b);
        g.moveTo(S - b, b); g.lineTo(b, S - b);
        break;
      case 'wood':
        g.moveTo(0, S * 0.3); g.lineTo(S, S * 0.36);
        g.moveTo(0, S * 0.62); g.lineTo(S, S * 0.56);
        g.moveTo(0, S * 0.8); g.lineTo(S, S * 0.84);
        break;
      case 'rubble':
        g.moveTo(0, S * 0.4); g.lineTo(S * 0.35, S * 0.55); g.lineTo(S * 0.6, S * 0.3); g.lineTo(S, S * 0.5);
        g.moveTo(S * 0.35, S * 0.55); g.lineTo(S * 0.45, S);
        g.moveTo(S * 0.6, S * 0.3); g.lineTo(S * 0.7, 0);
        break;
      default: break;
    }
    g.stroke();
    if (mat.pattern === 'glass') {
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(b * 2, b * 2, S - b * 4, S - b * 4);
      g.fillStyle = 'rgba(255,255,255,.35)';
      g.beginPath();
      g.moveTo(b * 2, S * 0.6); g.lineTo(S * 0.6, b * 2); g.lineTo(S * 0.8, b * 2); g.lineTo(b * 2, S * 0.8);
      g.fill();
    }
    if (mat.pattern === 'boda') {
      g.fillStyle = '#2a2a2a';
      g.beginPath();
      g.arc(S * 0.3, S * 0.68, S * 0.16, 0, 6.3);
      g.arc(S * 0.72, S * 0.68, S * 0.16, 0, 6.3);
      g.fill();
      g.fillRect(S * 0.28, S * 0.42, S * 0.46, S * 0.12);
      g.fillStyle = '#d6402f';
      g.fillRect(S * 0.4, S * 0.24, S * 0.2, S * 0.2);
    }
    g.fillStyle = 'rgba(255,255,255,.32)';
    g.fillRect(0, 0, S, b); g.fillRect(0, 0, b, S);
    g.fillStyle = 'rgba(0,0,0,.34)';
    g.fillRect(0, S - b, S, b); g.fillRect(S - b, 0, b, S);
    if (cheap) {
      g.fillStyle = 'rgba(236,232,220,.62)';
      g.fillRect(0, 0, S, S);
      g.strokeStyle = 'rgba(40,30,30,.75)';
      g.lineWidth = Math.max(1, S * 0.06);
      g.beginPath();
      g.moveTo(S * 0.2, 0); g.lineTo(S * 0.42, S * 0.35); g.lineTo(S * 0.3, S * 0.6); g.lineTo(S * 0.55, S);
      g.moveTo(S * 0.42, S * 0.35); g.lineTo(S * 0.8, S * 0.45);
      g.stroke();
    }
  });
}

/** sprites[material][cheap ? 1 : 0] */
export function buildSprites(S) {
  return MATERIALS.map((m) => [makeSprite(m, false, S), makeSprite(m, true, S)]);
}

// the board itself is dark glass over the scene, with a faint grid
export function buildBg(S) {
  const W = COLS * S, H = ROWS * S;
  return renderToImage(W, H, (g) => {
    g.fillStyle = 'rgba(8,14,24,.86)';
    g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(255,255,255,.055)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 1; x < COLS; x++) { g.moveTo(x * S + 0.5, 0); g.lineTo(x * S + 0.5, H); }
    for (let y = 1; y < ROWS; y++) { g.moveTo(0, y * S + 0.5); g.lineTo(W, y * S + 0.5); }
    g.stroke();
  });
}
