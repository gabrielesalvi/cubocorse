// The small tileable pictures of the surfaces, made here in the page (no file, no licence): DETAIL (grass, soil and gravel,
// asphalt grain, soft noise) and BUILT (coppi, marsigliesi, setts, roofing membrane), and the numbers the shaders of
// surfaces.js read them with. The stones of the streets are in surface-stones.js.
import * as THREE from 'three';

const N = 512, ORIGIN_STEP = 4096;
export const SURFACE_UNIFORMS = { surfDetail: { value: null }, surfBuilt: { value: null }, surfStones: { value: null }, surfCarved: { value: null }, surfOrigin: { value: new THREE.Vector2() } };
/** called every frame with the camera: the origin of the shaders' world positions */
export function surfaceOrigin(camera) {
  const o = SURFACE_UNIFORMS.surfOrigin.value, x = Math.floor(camera.position.x / ORIGIN_STEP) * ORIGIN_STEP, y = Math.floor(-camera.position.z / ORIGIN_STEP) * ORIGIN_STEP;
  if (o.x !== x || o.y !== y) o.set(x, y);
}

// ------------------------------------------------------------------ the two pictures
export function hash(i, j, s) { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** value noise with L cells across the picture, periodic */
export function periodic(L, seed, out, weight = 1, n = N) {
  const c = n / L;
  for (let y = 0; y < n; y++) {
    const fy = y / c, j = Math.floor(fy), v = fy - j, sv = v * v * (3 - 2 * v), j0 = j % L, j1 = (j + 1) % L;
    for (let x = 0; x < n; x++) {
      const fx = x / c, i = Math.floor(fx), u = fx - i, su = u * u * (3 - 2 * u), i0 = i % L, i1 = (i + 1) % L;
      const a = hash(i0, j0, seed), b = hash(i1, j0, seed), d = hash(i0, j1, seed), e = hash(i1, j1, seed);
      out[y * n + x] += weight * ((a * (1 - su) + b * su) * (1 - sv) + (d * (1 - su) + e * su) * sv);
    }
  }
  return out;
}
function fbm(seed, cells, gain = 0.55) {
  const out = new Float32Array(N * N); let w = 1;
  for (const L of cells) { periodic(L, seed + L, out, w); w *= gain; }
  return out;
}
function blur(a, r = 1) {
  const o = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, n = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { s += a[((y + dy + N) % N) * N + ((x + dx + N) % N)]; n++; }
    o[y * N + x] = s / n;
  }
  return o;
}
/** short strokes in every direction (blades of grass seen from anywhere), wrapped */
function strokes(a, n, seed, len, val) {
  const R = rng(seed);
  for (let k = 0; k < n; k++) {
    const x0 = R() * N, y0 = R() * N, ang = R() * Math.PI * 2, l = len[0] + R() * (len[1] - len[0]), v = val(R);
    const dx = Math.cos(ang), dy = Math.sin(ang);
    for (let t = 0; t < l; t += 0.7) {
      const x = ((Math.floor(x0 + dx * t) % N) + N) % N, y = ((Math.floor(y0 + dy * t) % N) + N) % N;
      a[y * N + x] += v * (1 - t / l * 0.5);
    }
  }
  return a;
}
function discs(a, n, seed, rad, val) {
  const R = rng(seed);
  for (let k = 0; k < n; k++) {
    const cx = R() * N, cy = R() * N, r = rad[0] + R() * (rad[1] - rad[0]), v = val(R), r2 = r * r;
    for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
      const d2 = (x - cx) ** 2 + (y - cy) ** 2; if (d2 > r2) continue;
      a[((y % N + N) % N) * N + ((x % N + N) % N)] += v * (1 - d2 / r2 * 0.6);
    }
  }
  return a;
}
/** a pattern to bytes: mean 128 (the pattern multiplies the colour by 1 on average), spread `spread` levels per std */
function toBytes(a, spread, out, ch) {
  let m = 0; for (const v of a) m += v; m /= a.length;
  let s = 0; for (const v of a) s += (v - m) ** 2; s = Math.sqrt(s / a.length) || 1;
  let sum = 0;
  const q = new Float32Array(a.length);
  for (let i = 0; i < a.length; i++) { q[i] = Math.max(0, Math.min(255, 128 + (a[i] - m) / s * spread)); sum += q[i]; }
  const shift = 128 - sum / a.length;                       // clamping moved the mean: back to 128
  for (let i = 0; i < a.length; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, Math.round(q[i] + shift)));
}
/** an already shaped pattern in 0..1 to bytes, its mean moved to 128 */
function toBytesMean(a, out, ch) {
  let m = 0; for (const v of a) m += v; m /= a.length;
  for (let i = 0; i < a.length; i++) out[i * 4 + ch] = Math.max(0, Math.min(255, Math.round(128 + (a[i] - m) * 255)));
}

function detailPicture() {
  const D = new Uint8Array(N * N * 4);
  // R: grass (period 4 m: a texel is 8 mm) — blades light and dark over small clumps
  const g = fbm(11, [32, 64], 0.6);
  for (let i = 0; i < g.length; i++) g[i] *= 0.6;
  strokes(g, 26000, 12, [4, 11], (R) => (R() < 0.5 ? -0.55 : 0.5) * (0.5 + R()));
  toBytes(blur(g, 1), 46, D, 0);
  // G: soil and gravel (period 1–4 m) — pebbles of a few cm on a grainy ground
  const s = fbm(21, [16, 64, 128], 0.5);
  for (let i = 0; i < s.length; i++) s[i] *= 0.7;
  discs(s, 5200, 22, [1.5, 5.5], (R) => (R() - 0.45) * 1.1);
  toBytes(s, 44, D, 1);
  // B: asphalt grain (period 2 m: 4 mm a texel) — fine aggregate and a few light stones
  const a = new Float32Array(N * N), R = rng(31);
  for (let i = 0; i < a.length; i++) a[i] = R();
  const ab = blur(a, 1);
  discs(ab, 1400, 32, [0.8, 1.8], (r) => 0.35 + r() * 0.3);
  toBytes(ab, 40, D, 2);
  // A: soft noise without direction (patches, plaster, ripples) — several sizes
  toBytes(fbm(41, [4, 8, 16, 32, 64], 0.5), 42, D, 3);
  return D;
}
function builtPicture() {
  const B = new Uint8Array(N * N * 4);
  const R = rng(51);
  // R: coppi — 8 columns × 10 rows (0.25 × 0.4 m on a roof): channels and covers, the lower edge of every row in
  // shadow under the row above, every tile its own tone
  const C = new Float32Array(N * N), cw = N / 8, rh = N / 10;
  const toneC = Array.from({ length: 80 }, () => (R() - 0.5) * 0.22);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const col = Math.floor(x / cw), fx = x / cw - col, row = Math.floor(y / rh), fy = y / rh - row;
    const cover = col % 2 === 0;                                      // covers (convex, lit) and channels (concave)
    const prof = cover ? 0.62 + 0.3 * Math.sin(Math.PI * fx) : 0.5 - 0.16 * Math.sin(Math.PI * fx);
    const edge = cover ? Math.min(1, fx * 7, (1 - fx) * 7) : 1;        // the dark line between a cover and its channels
    const overlap = 0.68 + 0.32 * Math.min(1, fy * 6);                 // shadow under the row above
    const end = fy > 0.94 ? 0.85 : 1;                                  // the lip of the tile
    C[y * N + x] = (prof * (0.65 + 0.35 * edge)) * overlap * end + toneC[(row % 10) * 8 + col];
  }
  toBytesMean(C, B, 0);
  // G: marsigliesi — 8 × 10 flat interlocking tiles: two ribs each, a clear joint, tones closer to each other
  const M = new Float32Array(N * N);
  const toneM = Array.from({ length: 80 }, () => (R() - 0.5) * 0.12);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const col = Math.floor(x / cw), fx = x / cw - col, row = Math.floor(y / rh), fy = y / rh - row;
    const rib = 0.06 * Math.cos(fx * Math.PI * 4) + (fx < 0.08 ? -0.18 : 0) + (fx > 0.93 ? 0.08 : 0);
    const overlap = 0.74 + 0.26 * Math.min(1, fy * 7);
    M[y * N + x] = (0.62 + rib) * overlap + toneM[row * 8 + col];
  }
  toBytesMean(M, B, 1);
  // B: setts and slabs of a paved ground — 16 × 16 stones (10 cm in a square of 1.6 m), joints, rounded edges, tones
  const S = new Float32Array(N * N), sw = N / 16;
  const toneS = Array.from({ length: 256 }, () => (R() - 0.5) * 0.3);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const row = Math.floor(y / sw), off = (row % 2) * 0.5, fxs = x / sw + off, col = Math.floor(fxs) % 16, fx = fxs - Math.floor(fxs), fy = y / sw - row;
    const e = Math.min(fx, 1 - fx, fy, 1 - fy), joint = Math.min(1, e * 9);
    S[y * N + x] = 0.5 + toneS[row * 16 + col] * joint - (1 - joint) * 0.38 + (hash(x, y, 7) - 0.5) * 0.12;
  }
  toBytesMean(S, B, 2);
  // A: roofing membrane — sheets 1 m wide with a seam, soft blotches
  const Mb = fbm(61, [4, 8, 16], 0.5);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const f = (x / (N / 4)) % 1; Mb[y * N + x] = Mb[y * N + x] * 0.25 + (f < 0.03 ? 0.18 : f < 0.06 ? -0.05 : 0); }
  toBytesMean(Mb, B, 3);
  return B;
}
export function texture(data, n = N, anisotropy = 4) {
  const t = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = anisotropy; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true;
  return t;
}
export function pictures() {
  if (!SURFACE_UNIFORMS.surfDetail.value) {
    SURFACE_UNIFORMS.surfDetail.value = texture(detailPicture());
    SURFACE_UNIFORMS.surfBuilt.value = texture(builtPicture(), N, 8);
  }
}
