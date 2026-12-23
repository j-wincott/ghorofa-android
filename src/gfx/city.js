// Shaders for the city: sky, building fronts, plaster and ground.
import { NOISE, defineShader, rgb } from './shaders';

const skyPaint = defineShader('sky', `
uniform float2 R; uniform float2 sun; uniform float night; uniform float seed;
uniform float3 a; uniform float3 b; uniform float3 c;
${NOISE}
float clouds(float2 p) {
  float w = fbm(p * 0.7 + seed);
  return fbm(p + float2(w * 1.6, w * 0.7) + seed * 1.7);
}
half4 main(float2 xy) {
  float2 uv = xy / R;
  float asp = R.x / R.y, u = min(R.x, R.y);
  float3 col = uv.y < 0.55 ? mix(a, b, smoothstep(0.0, 0.55, uv.y)) : mix(b, c, smoothstep(0.55, 1.0, uv.y));
  // air is brightest just above the rooftops
  col += (night > 0.5 ? float3(0.10, 0.07, 0.05) : float3(0.16, 0.13, 0.10)) * exp(-pow((uv.y - 0.66) / 0.17, 2.0));
  float d = length(xy - sun) / u;
  if (night > 0.5) {
    float2 g = floor(xy / 5.0), f = fract(xy / 5.0) - 0.5;
    float s = hash(g + seed);
    col += step(0.9935, s) * smoothstep(0.42, 0.0, length(f)) * (0.35 + 0.65 * hash(g + 9.0)) * smoothstep(0.62, 0.2, uv.y);
    float disc = smoothstep(0.0585, 0.0565, d);
    float2 m = (xy - sun) / (u * 0.057);
    float z = sqrt(max(0.0, 1.0 - dot(m, m)));
    float craters = 0.74 + 0.34 * fbm(m * 2.3 + 4.0) - 0.22 * smoothstep(0.52, 0.66, fbm(m * 1.5 + 11.0));
    col = mix(col, float3(0.96, 0.94, 0.86) * craters * clamp(dot(float3(m, z), normalize(float3(-0.5, -0.3, 0.8))) * 1.25, 0.05, 1.1), disc);
    col += float3(0.34, 0.38, 0.52) * exp(-d * 7.0) * 0.55 * (1.0 - disc);
  } else {
    col = mix(col, float3(1.0, 0.86, 0.62), clamp(0.62 * exp(-d * 4.6) + 0.22 * exp(-d * 1.5), 0.0, 1.0));
    col = mix(col, float3(1.0, 0.97, 0.86), smoothstep(0.066, 0.046, d));
  }
  // clouds: flatter and closer together towards the horizon
  float far = 0.62 / max(0.10, 0.80 - uv.y);
  float2 p = float2((uv.x - 0.5) * asp * 5.2 * far, far * 5.4);
  float n = clouds(p);
  float2 to = normalize(sun - xy + 0.01) * float2(0.16, -0.16);
  float edge = n - clouds(p + to);
  float den = smoothstep(0.47, 0.70, n) * smoothstep(0.76, 0.58, uv.y);
  den *= 1.0 - 0.75 * smoothstep(0.17, 0.05, d);
  float3 lit = night > 0.5 ? mix(a, float3(0.40, 0.42, 0.56), 0.5) : mix(float3(1.0, 0.95, 0.88), b, 0.18);
  float3 dark = night > 0.5 ? a * 0.55 + 0.02 : mix(b, float3(0.42, 0.36, 0.44), 0.45);
  float3 cl = mix(dark, lit, clamp(0.55 + edge * 3.4 - (n - 0.55) * 0.9, 0.0, 1.0));
  cl += (night > 0.5 ? 0.10 : 0.45) * float3(1.0, 0.86, 0.62) * exp(-d * 3.4) * (1.0 - den * 0.5);
  col = mix(col, cl, den * 0.88);
  col += (hash(xy) - 0.5) / 160.0;
  return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}`);

export function paintSky(g, W, H, d, seed) {
  const u = Math.min(W, H);
  const sun = d.night ? [W * 0.78, H * 0.13] : [W * 0.24, Math.max(H * 0.16, u * 0.12)];
  skyPaint(g, 0, 0, W, H, [W, H, ...sun, d.night ? 1 : 0, seed, ...rgb(d.sky[0]), ...rgb(d.sky[1]), ...rgb(d.sky[2])]);
}

// A building of the skyline. It is built up bay by bay like a real front: recesses
// are in shade, sills and slab edges catch the sun, and glass mirrors the sky.
const towerPaint = defineShader('tower', `
uniform float2 R; uniform float2 N; uniform float3 base; uniform float3 haze; uniform float fog;
uniform float night; uniform float seed; uniform float style; uniform float round0; uniform float lit0;
uniform float core; uniform float shop; uniform float3 tint;
${NOISE}
float box(float2 f, float2 a, float2 b, float2 w) {
  float2 s = smoothstep(a - w, a + w, f) * (1.0 - smoothstep(b - w, b + w, f));
  return s.x * s.y;
}
half4 main(float2 xy) {
  float2 uv = xy / R;
  float ang = clamp(uv.x * 2.0 - 1.0, -0.999, 0.999);
  // bays crowd together towards the edges of a round tower
  float across = mix(uv.x, asin(ang) / 3.14159 + 0.5, round0);
  float2 q = float2(across, uv.y) * N, id = floor(q), f = fract(q), w = N / R * 0.6;
  float r = hash(id + seed), r2 = hash(id * 1.7 + seed + 31.0);

  // the wall: blotched, with rain streaks running down from every slab
  float n = fbm(xy / R.x * 3.0 + seed);
  float streak = smoothstep(0.55, 0.95, noise(float2(q.x * 5.0 + seed, q.y * 0.35)));
  float3 wall = base * (0.84 + 0.30 * n) * (1.0 - 0.20 * streak) * (0.97 + 0.06 * hash(xy));

  // what the glass mirrors: bright sky above, the dark city opposite below
  float ry = uv.y + (r - 0.5) * 0.05;
  float roofs = 0.50 + 0.22 * hash(float2(floor(across * 7.0 + (r - 0.5) * 0.12), seed));
  float3 sky = mix(mix(haze * 1.15, tint, 0.38), tint * 0.80, clamp(ry * 1.5, 0.0, 1.0)) * (0.82 + 0.36 * fbm(float2(across * 2.0 + uv.y * 1.6, ry * 3.0) + seed));
  float3 glass = mix(sky, tint * 0.34, smoothstep(roofs - 0.015, roofs + 0.015, ry) * 0.75);
  glass = mix(tint * 0.42, glass, style > 0.5 && style < 1.5 ? 0.92 : 0.50);

  float3 col = wall;
  float win = 0.0;
  bool isCore = abs(id.x - core) < 0.5;
  if (isCore) {
    // lift and stair shaft: blank wall with a slit on each landing
    win = box(f, float2(0.40, 0.30), float2(0.60, 0.72), w);
    col = mix(wall * 1.06, tint * 0.25, win);
    col *= 1.0 - 0.30 * smoothstep(0.10, 0.0, f.x) - 0.10 * smoothstep(0.05, 0.0, f.y);
  } else if (style < 0.5) {
    // flats: every third bay is a balcony cut into the front
    if (mod(id.x + floor(seed), 3.0) < 0.5) {
      float hole = box(f, float2(0.05, 0.08), float2(0.95, 0.90), w);
      float3 in0 = wall * mix(0.22, 0.52, f.y);
      win = box(f, float2(0.26, 0.20), float2(0.80, 0.92), w) * hole;
      in0 = mix(in0, glass * 0.62, win);
      in0 = mix(in0, wall * 0.5, box(f, float2(0.51, 0.2), float2(0.55, 0.92), w));
      // washing on the line
      float cloth = step(0.66, r) * box(float2(fract(f.x * 4.0), f.y), float2(0.14, 0.26), float2(0.84, 0.44 + 0.12 * hash(float2(floor(f.x * 4.0), r))), w * float2(4.0, 1.0));
      float hue = hash(float2(floor(f.x * 4.0) + id.x, id.y + seed));
      in0 = mix(in0, clamp(0.55 + 0.42 * cos(6.283 * (hue + float3(0.0, 0.33, 0.67))), 0.0, 1.0) * 0.72, cloth);
      win *= 1.0 - cloth;
      col = mix(wall, in0, hole);
      // solid balustrade on some blocks, steel rails on others
      float rail = box(f, float2(0.0, 0.58), float2(1.0, 0.92), w);
      if (fract(seed * 0.37) < 0.5) { col = mix(col, wall * 1.12, rail); win *= 1.0 - rail; }
      else {
        float bars = max(smoothstep(0.64, 0.70, fract(f.x * 7.0)), box(f, float2(0.0, 0.56), float2(1.0, 0.61), w));
        col = mix(col, base * 0.40, rail * bars * 0.85);
      }
    } else {
      float fr = box(f, float2(0.19, 0.21), float2(0.81, 0.75), w);
      win = box(f, float2(0.23, 0.26), float2(0.77, 0.72), w);
      col = mix(col, float3(0.80, 0.79, 0.76), fr);
      // most rooms have a curtain drawn part of the way
      float3 pane = mix(glass, mix(float3(0.74, 0.68, 0.58), float3(0.52, 0.40, 0.36), step(0.6, r2)), step(0.42, r) * smoothstep(0.02, -0.02, abs(f.x - 0.5) * -1.0 + 0.10 + 0.14 * r2) * 0.75);
      pane *= 1.0 - 0.62 * smoothstep(0.42, 0.24, f.y) - 0.25 * smoothstep(0.32, 0.22, f.x);
      col = mix(col, pane, win);
      float mull = box(f, float2(0.485, 0.24), float2(0.515, 0.74), w);
      col = mix(col, float3(0.72, 0.71, 0.69), mull * 0.8);
      col = mix(col, wall * 1.28, box(f, float2(0.15, 0.75), float2(0.85, 0.80), w));
      col *= 1.0 - 0.32 * box(f, float2(0.17, 0.80), float2(0.87, 0.87), w);
      // an air conditioner here and there
      float ac = step(0.86, r2);
      col = mix(col, float3(0.78, 0.79, 0.78), ac * box(f, float2(0.56, 0.79), float2(0.82, 0.95), w));
      col = mix(col, float3(0.24), ac * box(f, float2(0.60, 0.82), float2(0.71, 0.92), w));
    }
    col = mix(col, wall * 1.20, smoothstep(0.93 - w.y, 0.93 + w.y, f.y));
    col *= 1.0 - 0.34 * smoothstep(0.13, 0.0, f.y);
  } else if (style < 1.5) {
    // curtain wall: glass from slab to slab behind thin aluminium
    float sp = smoothstep(0.76 - w.y, 0.76 + w.y, f.y);
    win = 1.0 - sp;
    col = mix(glass, glass * 0.55 + tint * 0.10, sp);
    float vm = 1.0 - smoothstep(0.05, 0.05 + w.x * 2.0, f.x), hm = 1.0 - smoothstep(0.05, 0.05 + w.y * 2.0, f.y);
    col = mix(col, base * 0.62, max(vm * 0.70, hm * 0.55));
    col *= 1.0 - 0.18 * smoothstep(0.22, 0.05, f.x) * (1.0 - vm);
    // blinds
    col = mix(col, col * 0.6 + 0.26 * (1.0 - night), step(0.88, r) * win * step(f.y, 0.2 + 0.5 * r2) * 0.8);
  } else if (style < 2.5) {
    // offices: strips of window under a concrete sunshade, with columns every fourth bay
    win = smoothstep(0.26 - w.y, 0.26 + w.y, f.y) * (1.0 - smoothstep(0.72 - w.y, 0.72 + w.y, f.y));
    float3 pane = glass * (0.86 + 0.28 * r);
    pane = mix(pane, float3(0.70, 0.67, 0.60), step(0.72, r) * step(f.y, 0.34 + 0.3 * r2) * 0.55);
    pane *= 1.0 - 0.66 * smoothstep(0.50, 0.24, f.y);
    pane = mix(pane, base * 0.45, (1.0 - smoothstep(0.05, 0.05 + w.x * 2.0, f.x)) * 0.8);
    col = mix(wall, pane, win);
    col = mix(col, wall * 1.25, box(f, float2(-1.0, 0.18), float2(2.0, 0.26), w));
    col *= 1.0 - 0.16 * (1.0 - smoothstep(0.02, 0.02 + w.x * 2.0, f.x)) * (1.0 - win);
    float cx = fract(q.x / 4.0) * 4.0;
    float pier = 1.0 - smoothstep(0.34 - w.x, 0.34 + w.x, cx);
    col *= 1.0 - 0.45 * (1.0 - smoothstep(0.34, 0.62, cx)) * (1.0 - pier);
    col = mix(col, wall * 1.14, pier); win *= 1.0 - pier;
  } else {
    // deep concrete fins, the sixties way of keeping the sun out
    float fin = 1.0 - smoothstep(0.26 - w.x, 0.26 + w.x, f.x);
    win = box(f, float2(0.26, 0.10), float2(1.0, 0.74), w);
    float3 back = mix(wall * 0.62, glass * 0.75, win);
    back *= 1.0 - 0.60 * smoothstep(0.72, 0.26, f.x) - 0.25 * smoothstep(0.35, 0.08, f.y);
    col = mix(back, wall * mix(1.22, 1.02, f.x / 0.26), fin);
    win *= 1.0 - fin;
  }

  // shops at street level: an awning over a lit window
  if (shop > 0.5 && id.y > N.y - 1.5) {
    float hue = hash(float2(id.x * 3.1, seed));
    float3 paint = clamp(0.50 + 0.38 * cos(6.283 * (hue + float3(0.0, 0.33, 0.67))), 0.0, 1.0);
    win = box(f, float2(0.10, 0.40), float2(0.90, 0.92), w);
    col = mix(wall * 0.7, mix(tint * 0.4, paint * 0.5, 0.35 + 0.3 * noise(q * 9.0)), win);
    col = mix(col, paint * (0.75 + 0.25 * step(0.5, fract(f.x * 5.0))), box(f, float2(0.02, 0.12), float2(0.98, 0.38), w));
    col *= 1.0 - 0.45 * box(f, float2(0.02, 0.38), float2(0.98, 0.52), w);
  }

  // the body as a whole: shade under the parapet, by the corners and down in the street
  col *= 1.0 - 0.28 * smoothstep(0.7, 0.0, q.y);
  col *= mix(1.10, 0.76, uv.y) * (1.0 - 0.14 * smoothstep(0.88, 1.0, uv.x) * (1.0 - round0));
  col *= mix(1.0, (0.34 + 0.86 * sqrt(1.0 - ang * ang)) * (1.12 - 0.44 * uv.x), round0);
  col *= lit0;

  if (night > 0.5) {
    col *= float3(0.17, 0.19, 0.25);
    // homes are lit one by one, offices by the floor
    float who = style < 0.5 ? r2 : 0.55 * r2 + 0.45 * hash(float2(id.y, seed + 5.0));
    float on = step(style < 0.5 ? 0.54 : 0.60, who) * win;
    if (shop > 0.5 && id.y > N.y - 1.5) on = win;
    float3 lamp = mix(float3(1.0, 0.70, 0.36), float3(0.78, 0.90, 1.0), step(style < 0.5 ? 0.86 : 0.45, hash(id + seed + 77.0)));
    col = mix(col, lamp * (0.42 + 0.50 * r) * (1.15 - 0.45 * f.y), on * 0.92);
  } else col *= mix(float3(1.0), float3(1.07, 1.0, 0.92), step(0.9, lit0));
  col = mix(col, haze, clamp(fog + 0.16 * uv.y * uv.y, 0.0, 1.0));
  return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}`);

/** Fronts a skyline building can have. */
export const FLATS = 0, CURTAIN = 1, OFFICES = 2, FINS = 3;

export function paintTower(g, x, y, w, h, o) {
  towerPaint(g, x, y, w, h, [
    w, h, o.cols, o.rows, ...o.base, ...o.haze, o.fog, o.night ? 1 : 0, o.seed % 97, o.style || 0, o.round ? 1 : 0, o.lit ?? 1,
    o.core ?? -1, o.shop ? 1 : 0, ...(o.tint || [0.36, 0.47, 0.56]),
  ]);
}

// Plaster and concrete: blotches, streaks run down from the slab above, grain.
const wallPaint = defineShader('wall', `
uniform float2 R; uniform float3 base; uniform float raw; uniform float seed; uniform float u;
${NOISE}
half4 main(float2 xy) {
  float2 p = xy / u + seed;
  float n = fbm(p * 5.0), g = noise(p * 90.0);
  float run = smoothstep(0.56, 0.92, noise(float2(p.x * 26.0, p.y * 0.8))) * smoothstep(1.0, 0.0, xy.y / R.y);
  float3 col = base * (0.86 + 0.24 * n + 0.07 * (g - 0.5)) * (1.0 - 0.20 * run);
  // board marks and tie holes left by the formwork
  float board = smoothstep(0.05, 0.0, fract(p.y * 9.0)) * raw;
  float2 t = fract(p * float2(5.0, 4.5)) - 0.5;
  col *= 1.0 - 0.20 * board - 0.40 * raw * smoothstep(0.075, 0.045, length(t));
  col *= 1.0 - 0.36 * smoothstep(0.16, 0.0, xy.y / R.y);
  return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}`);

export function paintWall(g, x, y, w, h, base, { raw = false, seed = 0, u = w } = {}) {
  wallPaint(g, x, y, w, h, [w, h, ...base, raw ? 1 : 0, seed % 61, u]);
}

// Red murram, rutted by lorries, falling into shade under the controls.
const groundPaint = defineShader('ground', `
uniform float2 R; uniform float u; uniform float night;
${NOISE}
half4 main(float2 xy) {
  float t = xy.y / R.y;
  float z = 1.0 / (0.22 + t);
  float2 p = float2((xy.x / R.x - 0.5) * z * 5.0, z * 5.0);
  float e = 0.05;
  float n = fbm(p * 2.2), n2 = fbm(p * 2.2 + float2(e, e));
  float rut = 0.0;
  for (int i = 0; i < 2; i++) {
    float c = p.x * 0.9 + 0.35 * p.y - 6.0 + float(i) * 1.7;
    rut += smoothstep(0.34, 0.12, abs(c + 0.18 * noise(p)));
  }
  float tread = 0.5 + 0.5 * sin(p.y * 26.0 + p.x * 9.0);
  float peb = smoothstep(0.80, 0.90, noise(p * 13.0));
  float3 col = mix(float3(0.33, 0.17, 0.11), float3(0.50, 0.29, 0.19), n) * (1.0 + (n - n2) * 5.0);
  col *= 1.0 - rut * (0.28 + 0.16 * tread);
  col = mix(col, float3(0.52, 0.46, 0.40) * (0.7 + 0.5 * n), peb * 0.55);
  col *= 0.92 + 0.16 * hash(xy);
  col *= mix(0.86, 0.36, smoothstep(0.0, 0.42, t)) * (night > 0.5 ? 0.55 : 1.0);
  return half4(half3(clamp(col, 0.0, 1.0)), 1.0);
}`);

export function paintGround(g, y, W, H, d) {
  if (H - y < 2) return;
  const u = Math.min(W, H), kerb = Math.max(3, u * 0.012);
  groundPaint(g, 0, y, W, H - y, [W, H - y, u, d.night ? 1 : 0]);
  // the foundation slab the whole site stands on
  const c = d.night ? [0.30, 0.31, 0.34] : [0.62, 0.59, 0.54];
  paintWall(g, 0, y, W, kerb, c, { seed: 3, u });
  g.fillStyle = 'rgba(255,255,255,.28)';
  g.fillRect(0, y, W, Math.max(1, kerb * 0.14));
  const s = g.createLinearGradient(0, y + kerb, 0, y + kerb * 3.4);
  s.addColorStop(0, 'rgba(0,0,0,.55)'); s.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = s;
  g.fillRect(0, y + kerb, W, kerb * 2.4);
}
