// Runtime shaders shared by the art: small noise helpers, and a way to paint a
// rectangle with one. Every surface in the game is lit per pixel by these, so
// bricks, steel and glass catch the light instead of being flat colour.
import { Skia } from '@shopify/react-native-skia';

/** Noise used by every shader. The p* versions repeat every `per` units, so tiles join without a seam. */
export const NOISE = `
float hash(float2 p) {
  float3 q = fract(float3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float pnoise(float2 p, float2 per) {
  float2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float2 a = mod(i, per), b = mod(i + 1.0, per);
  return mix(mix(hash(a), hash(float2(b.x, a.y)), f.x), mix(hash(float2(a.x, b.y)), hash(b), f.x), f.y);
}
float pfbm(float2 p, float2 per) {
  return 0.53 * pnoise(p, per) + 0.27 * pnoise(p * 2.0, per * 2.0) + 0.2 * pnoise(p * 4.0, per * 4.0);
}
float noise(float2 p) { return pnoise(p, float2(4096.0)); }
float fbm(float2 p) {
  return 0.5 * noise(p) + 0.26 * noise(p * 2.03 + 7.1) + 0.14 * noise(p * 4.1 + 3.7) + 0.1 * noise(p * 8.3 + 1.3);
}
`;

/**
 * Compiles a shader once, on first use. The returned function paints a rectangle:
 * `paint(g, x, y, w, h, uniforms)`, with the shader's origin at the rectangle's corner.
 */
export function defineShader(name, source) {
  let effect = null;
  let paint = null;
  return (g, x, y, w, h, uniforms) => {
    if (!effect) {
      effect = Skia.RuntimeEffect.Make(source);
      if (!effect) throw new Error('shader did not compile: ' + name);
      paint = Skia.Paint();
    }
    paint.setShader(effect.makeShader(uniforms));
    paint.setAlphaf(g.globalAlpha);
    g.c.save();
    g.c.translate(x, y);
    g.c.drawRect(Skia.XYWHRect(0, 0, w, h), paint);
    g.c.restore();
  };
}

/** '#rrggbb' to three 0-1 numbers, for a shader uniform. */
export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}
