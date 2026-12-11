// A small stand-in for the browser's CanvasRenderingContext2D, drawn with Skia.
// It covers exactly the calls the web game's drawing code uses, so that code
// could be carried over almost line for line.
import { Skia, PaintStyle, StrokeJoin, TileMode, BlendMode, matchFont } from '@shopify/react-native-skia';

const TAU = Math.PI * 2;
const DEG = 180 / Math.PI;

// ---------- colours ----------
const colorCache = new Map();
const NAMED = { white: [255, 255, 255, 1], black: [0, 0, 0, 1], transparent: [0, 0, 0, 0] };
function parseColor(css) {
  let c = colorCache.get(css);
  if (c) return c;
  let r = 0, g = 0, b = 0, a = 1;
  const s = css.trim();
  if (s[0] === '#') {
    let hex = s.slice(1);
    if (hex.length === 3) hex = hex.split('').map((ch) => ch + ch).join('');
    const n = parseInt(hex.slice(0, 6), 16);
    r = n >> 16; g = (n >> 8) & 255; b = n & 255;
    if (hex.length === 8) a = parseInt(hex.slice(6, 8), 16) / 255;
  } else if (s.startsWith('rgb')) {
    const parts = s.slice(s.indexOf('(') + 1, s.lastIndexOf(')')).split(',').map((p) => parseFloat(p));
    [r, g, b] = parts;
    if (parts.length > 3) a = parts[3];
  } else if (NAMED[s]) {
    [r, g, b, a] = NAMED[s];
  }
  c = Float32Array.of(r / 255, g / 255, b / 255, a);
  colorCache.set(css, c);
  return c;
}

// ---------- gradients ----------
class Gradient {
  constructor(kind, args) { this.kind = kind; this.args = args; this.stops = []; this.shader = null; }
  addColorStop(offset, color) { this.stops.push([offset, color]); this.shader = null; }
  toShader() {
    if (this.shader) return this.shader;
    const colors = this.stops.map((s) => parseColor(s[1]));
    const pos = this.stops.map((s) => s[0]);
    const a = this.args;
    this.shader = this.kind === 'linear'
      ? Skia.Shader.MakeLinearGradient({ x: a[0], y: a[1] }, { x: a[2], y: a[3] }, colors, pos, TileMode.Clamp)
      : Skia.Shader.MakeTwoPointConicalGradient({ x: a[0], y: a[1] }, a[2], { x: a[3], y: a[4] }, a[5], colors, pos, TileMode.Clamp);
    return this.shader;
  }
}

// ---------- fonts ----------
const fontCache = new Map();
function fontFor(css) {
  let f = fontCache.get(css);
  if (f) return f;
  // "800 12px system-ui, sans-serif"
  const m = /(\d{3})?\s*(\d+(?:\.\d+)?)px/.exec(css);
  const weight = m && m[1] ? m[1] : '400';
  const size = m ? parseFloat(m[2]) : 12;
  f = matchFont({ fontFamily: 'sans-serif', fontSize: size, fontWeight: weight });
  fontCache.set(css, f);
  return f;
}

export class Ctx2D {
  /** @param {import('@shopify/react-native-skia').SkCanvas} canvas */
  constructor(canvas) {
    this.c = canvas;
    this.fillStyle = '#000';
    this.strokeStyle = '#000';
    this.lineWidth = 1;
    this.lineJoin = 'miter';
    this.textAlign = 'start';
    this.textBaseline = 'alphabetic';
    this.font = '10px sans-serif';
    this.dash = null;
    this.stack = [];
    this.pb = Skia.PathBuilder.Make();
    this.fillPaint = Skia.Paint();
    this.fillPaint.setAntiAlias(true);
    this.fillPaint.setStyle(PaintStyle.Fill);
    this.strokePaint = Skia.Paint();
    this.strokePaint.setAntiAlias(true);
    this.strokePaint.setStyle(PaintStyle.Stroke);
    this.imagePaint = Skia.Paint();
    this.imagePaint.setAntiAlias(true);
    this.globalAlpha = 1;
  }

  // ---------- state ----------
  save() {
    this.stack.push([this.fillStyle, this.strokeStyle, this.lineWidth, this.lineJoin, this.textAlign, this.textBaseline, this.font, this.dash, this.globalAlpha]);
    this.c.save();
  }
  restore() {
    const s = this.stack.pop();
    if (s) [this.fillStyle, this.strokeStyle, this.lineWidth, this.lineJoin, this.textAlign, this.textBaseline, this.font, this.dash, this.globalAlpha] = s;
    this.c.restore();
  }
  setLineDash(arr) { this.dash = arr && arr.length ? arr : null; }
  translate(x, y) { this.c.translate(x, y); }
  scale(x, y) { this.c.scale(x, y); }
  setTransform() { /* only ever used to reset; pictures start fresh each frame */ }

  _fill() {
    const p = this.fillPaint, s = this.fillStyle;
    if (typeof s === 'string') { p.setShader(null); p.setColor(parseColor(s)); }
    else { p.setColor(parseColor('#000')); p.setShader(s.toShader()); }
    this._alpha(p, typeof s === 'string');
    return p;
  }
  // globalAlpha fades whatever is drawn next
  _alpha(p, solid) {
    if (this.globalAlpha >= 1) return;
    p.setAlphaf((solid ? p.getColor()[3] : 1) * this.globalAlpha);
  }
  _stroke() {
    const p = this.strokePaint, s = this.strokeStyle;
    if (typeof s === 'string') { p.setShader(null); p.setColor(parseColor(s)); }
    else { p.setColor(parseColor('#000')); p.setShader(s.toShader()); }
    this._alpha(p, typeof s === 'string');
    p.setStrokeWidth(this.lineWidth);
    p.setStrokeJoin(this.lineJoin === 'round' ? StrokeJoin.Round : this.lineJoin === 'bevel' ? StrokeJoin.Bevel : StrokeJoin.Miter);
    p.setPathEffect(this.dash ? Skia.PathEffect.MakeDash(this.dash.length % 2 ? this.dash.concat(this.dash) : this.dash, 0) : null);
    return p;
  }

  // ---------- gradients ----------
  createLinearGradient(x0, y0, x1, y1) { return new Gradient('linear', [x0, y0, x1, y1]); }
  createRadialGradient(x0, y0, r0, x1, y1, r1) { return new Gradient('radial', [x0, y0, r0, x1, y1, r1]); }

  // ---------- rectangles ----------
  fillRect(x, y, w, h) { this.c.drawRect(Skia.XYWHRect(x, y, w, h), this._fill()); }
  strokeRect(x, y, w, h) { this.c.drawRect(Skia.XYWHRect(x, y, w, h), this._stroke()); }
  clearRect(x, y, w, h) {
    const p = Skia.Paint();
    p.setBlendMode(BlendMode.Clear);
    this.c.drawRect(Skia.XYWHRect(x, y, w, h), p);
  }

  // ---------- paths ----------
  beginPath() { this.pb = Skia.PathBuilder.Make(); }
  closePath() { this.pb.close(); }
  moveTo(x, y) { this.pb.moveTo(x, y); }
  lineTo(x, y) { this.pb.lineTo(x, y); }
  arc(x, y, r, a0, a1) {
    if (a1 - a0 >= TAU - 1e-3) this.pb.addCircle(x, y, r);
    else this.pb.arcToOval(Skia.XYWHRect(x - r, y - r, r * 2, r * 2), a0 * DEG, (a1 - a0) * DEG, false);
  }
  // the game only draws whole, unrotated ellipses
  ellipse(cx, cy, rx, ry) { this.pb.addOval(Skia.XYWHRect(cx - rx, cy - ry, rx * 2, ry * 2)); }
  fill() { this.c.drawPath(this.pb.build(), this._fill()); }
  stroke() { this.c.drawPath(this.pb.build(), this._stroke()); }

  // ---------- images ----------
  drawImage(img, x, y, w, h) {
    const iw = img.width(), ih = img.height();
    this.imagePaint.setAlphaf(this.globalAlpha);
    this.c.drawImageRect(img, Skia.XYWHRect(0, 0, iw, ih), Skia.XYWHRect(x, y, w ?? iw, h ?? ih), this.imagePaint);
  }

  // ---------- text ----------
  fillText(text, x, y, maxWidth) {
    const font = fontFor(this.font);
    let w = font.measureText(text).width;
    let sx = 1;
    if (maxWidth && w > maxWidth) { sx = maxWidth / w; w = maxWidth; }
    let tx = x;
    if (this.textAlign === 'center') tx -= w / 2;
    else if (this.textAlign === 'right' || this.textAlign === 'end') tx -= w;
    let ty = y;
    if (this.textBaseline === 'middle') {
      const m = font.getMetrics();
      ty = y - (m.ascent + m.descent) / 2;
    } else if (this.textBaseline === 'top') {
      ty = y - font.getMetrics().ascent;
    }
    this.c.save();
    this.c.translate(tx, ty);
    if (sx !== 1) this.c.scale(sx, 1);
    this.c.drawText(text, 0, 0, this._fill(), font);
    this.c.restore();
  }
}

/** Draws into an offscreen surface and returns the result as an image. */
export function renderToImage(w, h, draw) {
  const surface = Skia.Surface.Make(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  if (!surface) return null;
  draw(new Ctx2D(surface.getCanvas()));
  surface.flush();
  return surface.makeImageSnapshot();
}

/** Records drawing as a picture, which a <Picture> element can show. */
export function recordPicture(w, h, draw) {
  const rec = Skia.PictureRecorder();
  const canvas = rec.beginRecording(Skia.XYWHRect(0, 0, w, h));
  draw(new Ctx2D(canvas));
  return rec.finishRecordingAsPicture();
}

export { parseColor };
