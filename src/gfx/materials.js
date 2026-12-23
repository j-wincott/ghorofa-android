// What each building material looks like, as a lit surface: a colour, a gloss and
// a height at every point. The light then does the rest. A cell knows which of its
// neighbours belong to the same piece, so its wall runs on
// through them and only the outside of the piece has an edge.
import { NOISE, defineShader, rgb } from './shaders';

const HEAD = `
uniform float S;      // cell size in pixels
uniform float D;      // how deep blocks are, in pixels
uniform float4 M;     // 1 where the piece carries on: top, right, bottom, left
uniform float face;   // 0 front, 1 top, 2 right-hand side
uniform float cheap;  // 1 for cheap cement
uniform float3 C;     // the material's colour
${NOISE}
// distance to the nearest edge where the piece ends
float edgeDist(float2 p) {
  float4 e = float4(p.y, 1.0 - p.x, 1.0 - p.y, p.x) + M * 9.0;
  return min(min(e.x, e.y), min(e.z, e.w));
}
// 1 in a corner of the piece, within r of both edges
float cornerBox(float2 p, float r) {
  float4 e = step(float4(p.y, 1.0 - p.x, 1.0 - p.y, p.x) + M * 9.0, float4(r));
  return max(e.x, e.z) * max(e.y, e.w);
}
// distances to the nearest two points of a repeating scatter, and the nearest one's id
float4 cells(float2 p, float n) {
  float2 g = floor(p * n), f = fract(p * n);
  float a = 9.0, b = 9.0; float2 id = float2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    float2 o = float2(float(i), float(j));
    float2 k = mod(g + o, n);
    float2 r = o + 0.15 + 0.7 * float2(hash(k + 3.1), hash(k + 17.7)) - f;
    float d = dot(r, r);
    if (d < a) { b = a; a = d; id = k; } else if (d < b) { b = d; }
  }
  return float4(sqrt(a), sqrt(b), id);
}
float bump(float2 p, float2 c, float r) { float2 d = p - c; return sqrt(max(0.0, 1.0 - dot(d, d) / (r * r))); }
`;

// Each returns colour and gloss, and writes the height (in cells).
const SURFACES = {
  // machine-cut Nairobi stone, chiselled face, lime mortar
  stone: `float4 surf(float2 p, out float h) {
    float row = floor(p.y * 2.0);
    float2 q = float2(p.x * 2.0 + 0.5 * mod(row, 2.0), p.y * 2.0);
    float2 id = float2(mod(floor(q.x), 2.0), row), f = fract(q);
    float2 e = min(f, 1.0 - f);
    float wob = 0.03 * pnoise(p * 14.0, float2(14.0));
    float face0 = smoothstep(0.035, 0.12, min(e.x, e.y) + wob - 0.01);
    float rough = pfbm(p * 9.0, float2(9.0)), grit = pnoise(p * 34.0, float2(34.0));
    h = face0 * (0.045 + 0.05 * rough) + 0.007 * grit;
    float3 st = C * (0.80 + 0.32 * hash(id + 5.0)) * (0.72 + 0.42 * rough + 0.14 * grit);
    st = mix(st, float3(dot(st, float3(0.33))), 0.22 * hash(id + 9.0));
    return float4(mix(float3(0.50, 0.47, 0.41) * (0.8 + 0.3 * grit), st, face0), 0.06);
  }`,
  brick: `float4 surf(float2 p, out float h) {
    float row = floor(p.y * 4.0);
    float2 q = float2(p.x * 2.0 + 0.5 * mod(row, 2.0) + 0.25, p.y * 4.0);
    float2 id = float2(mod(floor(q.x), 2.0), row), f = fract(q);
    float2 e = min(f, 1.0 - f) * float2(0.5, 0.25);
    float grit = pnoise(p * 30.0, float2(30.0)), rough = pfbm(p * 8.0, float2(8.0));
    float b = smoothstep(0.012, 0.030, min(e.x, e.y) + 0.007 * rough);
    h = b * (0.034 + 0.02 * hash(id + 2.0)) + 0.012 * grit;
    float tone = hash(id + 11.0);
    float3 br = mix(C * 0.72, C * 1.16 + float3(0.04, 0.02, 0.0), tone);
    br = mix(br, float3(0.27, 0.15, 0.14), step(0.86, tone) * 0.6);
    br *= 0.74 + 0.30 * rough + 0.22 * grit;
    return float4(mix(float3(0.62, 0.58, 0.52) * (0.7 + 0.35 * grit), br, b), 0.05);
  }`,
  // painted corrugated iron with roofing nails, rusting from the cut edges
  mabati: `float4 surf(float2 p, out float h) {
    float wave = 0.5 + 0.5 * cos(p.x * 6.2832 * 5.0);
    h = 0.036 * wave;
    float n = pfbm(p * float2(9.0, 3.0), float2(9.0, 3.0)), fine = pnoise(p * 26.0, float2(26.0));
    float3 col = C * (0.86 + 0.22 * n);
    float ed = edgeDist(p);
    float rust = smoothstep(0.74, 0.92, n + 0.26 * smoothstep(0.16, 0.0, ed) + 0.10 * fine);
    float streak = smoothstep(0.62, 0.9, pnoise(p * float2(16.0, 1.0), float2(16.0, 1.0))) * 0.28;
    col = mix(col, float3(0.40, 0.20, 0.10) * (0.7 + 0.7 * fine), clamp(rust * 0.85 + streak * n, 0.0, 1.0));
    float gl = 0.75 * (1.0 - rust);
    // nails through every other crest
    float2 g = float2(fract(p.x * 2.5 + 0.5) - 0.5, 0.0) / 2.5;
    float y = min(abs(p.y - 0.14), abs(p.y - 0.80));
    float r = length(float2(g.x, y));
    float nail = smoothstep(0.036, 0.026, r);
    h += 0.020 * nail;
    col = mix(col, float3(0.74, 0.76, 0.78), nail * 0.9);
    col *= 1.0 - 0.35 * smoothstep(0.06, 0.036, r) * (1.0 - nail);
    return float4(col, gl);
  }`,
  // curtain wall: aluminium frame, tinted panes reflecting the sky and the street
  glass: `float4 surf(float2 p, out float h) {
    float2 b = min(p, 1.0 - p);
    float mull = smoothstep(0.040, 0.026, min(b.x, b.y));
    float bar = smoothstep(0.018, 0.010, abs(p.y - 0.70));
    float frame = smoothstep(0.105, 0.092, edgeDist(p));
    float al = max(max(mull, bar), frame);
    float low = step(0.70, p.y);
    float n = pfbm(float2(p.x * 3.0, p.y * 4.0), float2(3.0, 4.0));
    float3 sky = mix(float3(0.80, 0.90, 0.98), C * 0.75 + 0.12, smoothstep(0.0, 0.62, p.y + 0.35 * n - 0.10));
    float top = 0.44 + 0.20 * hash(float2(floor(p.x * 6.0), 4.0));
    float3 city = C * (0.20 + 0.10 * hash(float2(floor(p.x * 6.0), 8.0)));
    float2 w = fract(float2(p.x * 24.0, p.y * 17.0));
    city += C * 0.20 * step(0.35, w.x) * step(0.45, w.y);
    float3 pane = mix(sky, city, smoothstep(top - 0.01, top + 0.01, p.y) * 0.85);
    pane = mix(pane, C * (0.34 + 0.12 * n), low * 0.85);
    float s = p.x + p.y * 0.55;
    pane += 0.20 * smoothstep(0.05, 0.0, abs(s - 0.52) - 0.05) + 0.12 * smoothstep(0.02, 0.0, abs(s - 0.70) - 0.012);
    h = 0.05 * al;
    float shade0 = 1.0 - 0.40 * smoothstep(0.07, 0.0, edgeDist(p) - 0.10) * (1.0 - al);
    float3 alu = float3(0.66, 0.69, 0.73) * (0.92 + 0.12 * pnoise(p * float2(3.0, 60.0), float2(3.0, 60.0)));
    return float4(mix(pane * shade0, alu, al), mix(0.35, 0.7, al));
  }`,
  // shipping container: corrugated wall, rails and cast corners
  container: `float4 surf(float2 p, out float h) {
    float t = abs(fract(p.x * 4.0) - 0.5) * 2.0;
    float corr = smoothstep(0.30, 0.62, t);
    float ed = edgeDist(p);
    float rail = smoothstep(0.105, 0.090, ed);
    float n = pfbm(p * 5.0, float2(5.0)), fine = pnoise(p * 30.0, float2(30.0));
    float cast0 = cornerBox(p, 0.19);
    h = mix(0.040 * corr, 0.062, rail);
    h = mix(h, 0.085, cast0);
    float3 col = C * (0.84 + 0.24 * n) * mix(0.90, 1.04, corr);
    float rust = smoothstep(0.78, 0.94, n + 0.22 * smoothstep(0.18, 0.06, ed) + 0.12 * fine);
    float run = smoothstep(0.72, 0.95, pnoise(p * float2(22.0, 1.0), float2(22.0, 1.0))) * 0.4;
    col = mix(col, float3(0.34, 0.16, 0.08) * (0.7 + 0.6 * fine), clamp(rust + run * n, 0.0, 1.0) * 0.8);
    col *= 1.0 - 0.35 * smoothstep(0.05, 0.0, ed - 0.105) * (1.0 - rail);
    float2 c = min(p, 1.0 - p) - 0.095;
    float slot = cast0 * smoothstep(0.050, 0.038, length(c * float2(0.75, 1.15)));
    col = mix(mix(col, C * 0.62, cast0 * 0.7), float3(0.03), slot);
    h -= 0.05 * slot;
    return float4(col, 0.42 * (1.0 - rust));
  }`,
  // a steel-framed bay: columns, a riveted beam and cross-bracing, open behind
  steel: `float4 surf(float2 p, out float h) {
    float ex = min(p.x, 1.0 - p.x);
    float post = 1.0 - smoothstep(0.088, 0.098, ex), beam = 1.0 - smoothstep(0.175, 0.188, p.y);
    float t = (p.y - 0.18) / 0.69;
    float br = 1.0 - smoothstep(0.022, 0.030, min(abs(p.x - 0.09 - 0.82 * t), abs(p.x - 0.91 + 0.82 * t)) * 0.76);
    float st = max(max(post, beam), br);
    float n = pfbm(p * float2(5.0, 5.0), float2(5.0)), fine = pnoise(p * 34.0, float2(34.0));
    h = 0.05 * br; h = mix(h, 0.075, post); h = mix(h, 0.090, beam);
    float3 room = mix(float3(0.07, 0.085, 0.11), float3(0.30, 0.31, 0.32), smoothstep(0.2, 0.95, p.y));
    room += float3(0.9, 0.80, 0.55) * smoothstep(0.030, 0.012, abs(p.y - 0.245)) * smoothstep(0.24, 0.20, abs(p.x - 0.5));
    float3 col = mix(room, C * (0.84 + 0.22 * n + 0.10 * fine), st);
    float bolts = bump(float2(fract(p.x * 5.0) / 5.0, p.y), float2(0.10, 0.045), 0.022);
    bolts = max(bolts, bump(float2(fract(p.x * 5.0) / 5.0, p.y), float2(0.10, 0.135), 0.022));
    h += 0.028 * bolts;
    float rust = smoothstep(0.72, 0.90, n + 0.1 * fine) * st;
    col = mix(col, float3(0.46, 0.25, 0.14), rust * 0.5);
    return float4(col, 0.8 * st * (1.0 - 0.6 * rust));
  }`,
  // timber cladding: four boards, nailed at the studs
  wood: `float4 surf(float2 p, out float h) {
    float k = floor(p.y * 5.0), f = fract(p.y * 5.0);
    float gap = smoothstep(0.0, 0.10, min(f, 1.0 - f));
    float warp = pfbm(float2(p.x * 2.0, p.y * 5.0 + k * 3.0), float2(2.0, 64.0));
    float ring = 0.5 + 0.5 * sin((p.y * 24.0 + warp * 5.5 + k * 2.1) * 6.2832 * 0.62);
    float fibre = pnoise(p * float2(7.0, 96.0), float2(7.0, 96.0));
    h = 0.045 * gap + 0.008 * ring + 0.008 * fibre + 0.03 * f * gap;
    float tone = hash(float2(k, 7.0));
    float3 col = mix(C * 0.92, C * 1.28 + float3(0.05, 0.03, 0.0), tone) * (0.72 + 0.24 * ring + 0.22 * fibre) * mix(0.36, 1.0, gap);
    float nail = bump(float2(min(p.x, 1.0 - p.x), f / 5.0), float2(0.07, 0.10), 0.016);
    h += 0.02 * nail;
    return float4(mix(col, float3(0.4), nail * 0.8), 0.12);
  }`,
  // poured concrete: floor decks and bare frames
  slab: `float4 surf(float2 p, out float h) {
    float n = pfbm(p * 5.0, float2(5.0)), g = pnoise(p * 32.0, float2(32.0));
    h = 0.010 * n + 0.006 * g;
    return float4(C * (0.80 + 0.26 * n + 0.10 * g), 0.05);
  }`,
  // broken concrete with rebar sticking out, or river mud with stones in it
  rubble: `float4 surf(float2 p, out float h) {
    float mud = step(C.b * 1.35, C.r);
    float4 v = cells(p, 3.0);
    float gap = smoothstep(0.02, 0.17, v.y - v.x);
    float rough = pfbm(p * 8.0, float2(8.0)), grit = pnoise(p * 32.0, float2(32.0));
    float tone = hash(v.zw + 1.7);
    h = gap * (0.05 + 0.08 * tone) + 0.05 * rough + 0.012 * grit;
    float3 col = C * (0.70 + 0.65 * tone) * (0.66 + 0.40 * rough + 0.24 * grit);
    col = mix(col, float3(0.60, 0.28, 0.20) * (0.7 + 0.5 * rough), step(0.80, tone) * (1.0 - mud) * 0.7);
    col *= mix(0.26, 1.0, gap);
    float2 r = p - float2(0.5);
    float bar = smoothstep(0.030, 0.018, abs(r.y * 0.86 - r.x * 0.5 + 0.12)) * step(abs(r.x), 0.36) * (1.0 - mud);
    h += bar * 0.05;
    col = mix(col, float3(0.36, 0.19, 0.12) * (0.8 + 0.5 * step(0.5, fract(p.x * 18.0))), bar);
    return float4(col, mix(0.05, 0.75, mud));
  }`,
  // a delivery crate: yellow steel frame with mesh behind; the bike is drawn over it
  boda: `float4 surf(float2 p, out float h) {
    float ed = min(min(p.x, 1.0 - p.x), min(p.y, 1.0 - p.y));
    float fr = smoothstep(0.110, 0.096, ed);
    float n = pfbm(p * 6.0, float2(6.0));
    float2 m = abs(fract(float2(p.x + p.y, p.x - p.y) * 7.0) - 0.5);
    float wire = smoothstep(0.40, 0.46, max(m.x, m.y));
    float3 back = mix(float3(0.30, 0.31, 0.32), float3(0.16, 0.17, 0.19), smoothstep(0.1, 0.9, p.y)) + wire * 0.13;
    back *= 1.0 - 0.45 * smoothstep(0.09, 0.0, ed - 0.10);
    float bolt = bump(min(p, 1.0 - p), float2(0.055), 0.026);
    h = 0.075 * fr + 0.025 * bolt;
    float3 col = mix(back, C * (0.86 + 0.22 * n), fr);
    return float4(col, 0.55 * fr);
  }`,
};

const TAIL = `
float4 lookup(float2 p, out float h) {
  float4 m = surf(p, h);
  if (cheap > 0.5) {
    // cement stretched with too much sand: pale, blotchy and already cracking
    float n = pfbm(p * 5.0, float2(5.0)), g = pnoise(p * 30.0, float2(30.0));
    float4 v = cells(p + 0.05 * float2(n, 1.0 - n), 2.0);
    float crack = smoothstep(0.050, 0.012, v.y - v.x) * smoothstep(0.40, 0.52, pnoise(p * 3.0 + 1.0, float2(3.0)));
    crack = max(crack, 0.45 * smoothstep(0.80, 0.92, g));
    float3 cem = float3(0.80, 0.785, 0.74) * (0.80 + 0.26 * n + 0.10 * g);
    float k = 0.66 + 0.24 * smoothstep(0.35, 0.65, n);
    m = float4(mix(m.rgb, cem, k), m.a * 0.15);
    m.rgb = mix(m.rgb, float3(0.14, 0.11, 0.10), crack * 0.92);
    h = mix(h, 0.03 + 0.02 * n, k) - 0.05 * crack;
  }
  return m;
}
float height(float2 p) { float h; lookup(p, h); return h + 0.075 * smoothstep(0.0, 0.055, edgeDist(p)); }

half4 main(float2 xy) {
  float2 p; float a = 1.0, v = 0.0;
  if (face < 0.5) {
    p = xy / S;
  } else if (face < 1.5) {
    v = (D - xy.y) / D;
    float u = xy.x - (D - xy.y);
    a = clamp(u + 1.0, 0.0, 1.0) * clamp(S - u + 0.5, 0.0, 1.0);
    p = float2(clamp(u / S, 0.0, 1.0), 0.03 + 0.10 * v);
  } else {
    v = xy.x / D;
    float u = xy.y - (D - xy.x);
    a = clamp(u + 1.0, 0.0, 1.0) * clamp(S - u + 0.5, 0.0, 1.0);
    p = float2(0.97 - 0.10 * v, clamp(u / S, 0.0, 1.0));
  }
  float h; float4 m = lookup(p, h);
  float e = 1.0 / S;
  float3 lit;
  if (face < 0.5) {
    float h0 = height(p);
    float3 n = normalize(float3(h0 - height(p + float2(e, 0.0)), h0 - height(p + float2(0.0, e)), e * 1.15));
    float3 L = normalize(float3(-0.52, -0.66, 0.78));
    float dif = max(0.0, dot(n, L)) / 0.68;
    float3 hv = normalize(L + float3(0.0, 0.0, 1.0));
    float sp = pow(max(0.0, dot(n, hv)), 26.0) * m.a;
    float flat0 = pow(max(0.0, hv.z), 26.0) * m.a;
    float ao = mix(0.62, 1.0, smoothstep(0.0, 0.10, edgeDist(p)));
    // sky light is cool and fills the shade; the sun is warm
    lit = m.rgb * ao * (float3(0.30, 0.33, 0.40) + float3(0.76, 0.71, 0.62) * dif);
    lit += float3(1.0, 0.94, 0.82) * max(0.0, sp - flat0) * 0.75;
  } else if (face < 1.5) {
    float hx; lookup(p + float2(e, 0.0), hx);
    lit = m.rgb * (1.10 + 0.55 * clamp((h - hx) / e * -0.5, -0.6, 0.6)) * mix(1.12, 0.80, v) + 0.035;
  } else {
    float hy; lookup(p + float2(0.0, e), hy);
    lit = m.rgb * float3(0.40, 0.42, 0.50) * (1.0 + 0.5 * clamp((h - hy) / e * -0.5, -0.6, 0.6)) * mix(1.05, 0.70, v);
  }
  return half4(half3(clamp(lit, 0.0, 1.0) * a), a);
}
`;

const painters = {};
for (const k of Object.keys(SURFACES)) painters[k] = defineShader('material ' + k, HEAD + SURFACES[k] + TAIL);

/**
 * Paints one face of one cell at 0,0.
 * @param {number} face  0 front (S x S), 1 top (S+D x D), 2 side (D x S+D)
 * @param {number} mask  which sides carry on: 1 top, 2 right, 4 bottom, 8 left
 */
export function paintMaterial(g, mat, { S, D, face, mask, cheap }) {
  const w = face === 1 ? S + D : face === 2 ? D : S;
  const h = face === 1 ? D : face === 2 ? S + D : S;
  painters[mat.pattern](g, 0, 0, w, h, [
    S, D, mask & 1 ? 1 : 0, mask & 2 ? 1 : 0, mask & 4 ? 1 : 0, mask & 8 ? 1 : 0, face, cheap ? 1 : 0, ...rgb(mat.color),
  ]);
}
