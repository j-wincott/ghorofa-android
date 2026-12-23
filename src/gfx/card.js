// The share card: your building standing in its district, with its name and score.
// 1080 x 1350 (4:5), a shape that looks right on WhatsApp Status, Instagram and TikTok.
import { BRAND } from '../engine/constants';
import { renderToImage } from './ctx2d';
import { t, num } from '../i18n';
import { drawSky, drawSkyline, drawGround, drawBuilding, storeyHeight, setSceneState, setSign } from './scene';

export const CARD_W = 1080;
export const CARD_H = 1350;

/**
 * @param {object} o
 * @param {object} o.district   the district played
 * @param {number} o.level
 * @param {number} o.floors     floors built in this run
 * @param {number[][]} o.storeys  those floors, lowest first
 * @param {number} o.score
 * @param {string} o.name       the player's building name, or ''
 * @param {boolean} o.finished  true when the district was completed
 * @param {any} o.sprites  from buildSprites()
 */
export function renderCard({ district: d, level, floors, storeys, score, name, finished, sprites }) {
  const W = CARD_W, H = CARD_H;
  setSceneState(level, sprites);
  setSign(name);
  const title = name || 'My Ghorofa';
  const image = renderToImage(W, H, (g) => {
    const baseY = H * 0.78;
    drawSky(g, W, H, d);
    drawSkyline(g, W, baseY, H, d);
    drawGround(g, W, baseY, H, d);

    // the building, centred, with room for the title above it
    const target = isFinite(d.target) ? d.target : Math.max(floors, 1);
    const w = W * 0.56;
    const h = storeyHeight(w, baseY - H * 0.36, floors, target);
    drawBuilding(g, W * 0.5 - w * 0.5, baseY, w, h, floors, d.target, d, true, storeys);

    // a dark band at the top so the text reads on any sky
    const top = g.createLinearGradient(0, 0, 0, H * 0.4);
    top.addColorStop(0, 'rgba(8,14,24,.92)');
    top.addColorStop(1, 'rgba(8,14,24,0)');
    g.fillStyle = top;
    g.fillRect(0, 0, W, H * 0.4);

    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = BRAND.gold;
    g.font = '700 30px sans-serif';
    g.fillText(t('cardTop'), W / 2, 84, W * 0.9);
    g.fillStyle = BRAND.cream;
    g.font = '800 92px sans-serif';
    g.fillText(title, W / 2, 196, W * 0.9);
    g.fillStyle = 'rgba(245,242,235,.8)';
    g.font = '600 40px sans-serif';
    const what = d.endless
      ? t('cardEndless', { n: floors })
      : finished ? t('cardDone', { n: d.target, d: d.name }) : t('cardPart', { a: floors, b: d.target, d: d.name });
    g.fillText(what, W / 2, 276, W * 0.9);

    // the score, and the challenge
    const fy = baseY + (H - baseY) / 2;
    g.fillStyle = BRAND.gold;
    g.font = '800 64px sans-serif';
    g.textAlign = 'left';
    g.fillText(num(score), 64, fy - 22, W * 0.5);
    g.fillStyle = 'rgba(245,242,235,.7)';
    g.font = '600 28px sans-serif';
    g.fillText(t('points'), 64, fy + 30);
    g.textAlign = 'right';
    g.fillStyle = BRAND.cream;
    g.font = '700 34px sans-serif';
    g.fillText(t('canYou'), W - 64, fy - 18, W * 0.45);
    g.fillStyle = 'rgba(245,242,235,.7)';
    g.font = '600 28px sans-serif';
    g.fillText(t('freeOn'), W - 64, fy + 28, W * 0.48);
  });
  setSign('');
  return image;
}
