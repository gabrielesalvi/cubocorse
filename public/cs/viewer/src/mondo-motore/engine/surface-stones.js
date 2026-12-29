// The picture of the street stones (river cobbles and porphyry setts), made the first time a street of stones is drawn.
import * as THREE from 'three';
import { SURFACE_UNIFORMS, hash, periodic, rng, texture } from './surface-pictures.js';

// ------------------------------------------------------------------ the stones' picture (lazy: only street stone kinds)
// 1024 × 1024 texels over STONE_PERIOD = 4 m (3.9 mm a texel; 4 m divides ORIGIN_STEP: no jump when the origin moves).
// R, G: river cobbles in mortar — height (0 mortar … 1 top of a stone), tone (the stone's albedo; mortar ≈ .62).
// B, A: porphyry setts in offset rows — height (0 sand joint, bevelled arrises, chipped corners), tone.
// Every channel is read LINEARLY by the shaders, so the mipmaps average it right and from far the material is its base
// colour: the shaders subtract STONE_MEAN, the measured mean of every channel.
export const STONE_N = 1024, STONE_PERIOD = 4;
export const STONE_SEEN = 16;                    // anisotropy: a street is seen at a grazing angle, its stones must not melt a few metres on
export const FLAG_ROW = 0.64, FLAG_LEN = 1.28;          // flagstones: rows of 0.64 m, slabs of 1.28 m ± 40 % (analytic)
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function* cobbleLayer(H, T, R) {
  const n = STONE_N, G = 48, c = n / G;                      // 48 × 48 cells of 8.3 cm: one stone each
  const stones = [];
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    // radii overlap their cell a little: neighbours cut each other along a shared line, as cobbles packed by hand
    // (the largest reach, .80 × 1.35 cells from a centre moved ≤ .22, stays inside the 3 × 3 cells searched)
    const big = R() < 0.18, r = (big ? 0.72 : 0.63) + R() * 0.08, e = 1 + R() * 0.35, a = R() * Math.PI;
    const kind = R(), tone = kind < 0.34 ? 0.70 + R() * 0.16 : kind < 0.80 ? 0.44 + R() * 0.17 : 0.22 + R() * 0.15;
    stones.push({ cx: (i + 0.5 + (R() - 0.5) * 0.44) * c, cy: (j + 0.5 + (R() - 0.5) * 0.44) * c, r: r * c, e,
      ca: Math.cos(a), sa: Math.sin(a), tone, dome: 0.55 + R() * 0.45, tx: (R() - 0.5) * 0.25, ty: (R() - 0.5) * 0.25 });
  }
  const spot = new Float32Array(n * n); periodic(128, 71, spot, 1, n); yield; periodic(256, 72, spot, 0.6, n);
  const mort = new Float32Array(n * n); periodic(64, 73, mort, 1, n); yield; periodic(512, 74, mort, 0.5, n);
  yield;
  for (let y = 0; y < n; y++) {
    if (y % 16 === 0) yield;
    const gj = Math.floor(y / c);
    for (let x = 0; x < n; x++) {
      const gi = Math.floor(x / c);
      let v1 = 9, v2 = 9, s1 = null, u1 = 0, w1 = 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = (gi + di + G) % G, jj = (gj + dj + G) % G, s = stones[jj * G + ii];
        // the stone's centre seen from this texel, across the picture's wrap
        let dx = x + 0.5 - s.cx, dy = y + 0.5 - s.cy;
        dx -= Math.round(dx / n) * n; dy -= Math.round(dy / n) * n;
        const u = (dx * s.ca + dy * s.sa) / (s.r * s.e), w = (-dx * s.sa + dy * s.ca) / s.r, v = Math.hypot(u, w);
        if (v < v1) { v2 = v1; v1 = v; s1 = s; u1 = u; w1 = w; } else if (v < v2) v2 = v;
      }
      // texels inside the stone's border: its own ellipse, or the line it shares with a neighbour it touches
      const inside = Math.min((1 - v1) * s1.r, (v2 - v1) * s1.r * 0.5) - 1.6 - (mort[y * n + x] - 0.75) * 2;
      const k = y * n + x;
      if (inside <= 0) {                                       // mortar: rough, rises a little against the stones
        H[k] = 0.06 + 0.06 * mort[k] + 0.08 * smooth(-3, 0, inside);
        T[k] = 0.60 + (mort[k] - 0.75) * 0.08 + (hash(x, y, 75) - 0.5) * 0.05;
      } else {
        const dome = Math.sqrt(Math.max(0, 1 - v1 * v1)) * s1.dome + s1.tx * u1 + s1.ty * w1;
        const foot = smooth(0, 1.8, inside);                   // the stone leaves the mortar (its dome rounds the rest)
        H[k] = (0.3 + 0.62 * dome) * foot + 0.1 * (1 - foot);
        T[k] = s1.tone + (spot[k] - 0.8) * 0.09 + (hash(x, y, 76) - 0.5) * 0.05 + dome * 0.05;
      }
    }
  }
}
function* settLayer(H, T, R) {
  const n = STONE_N, rows = 36, unit = n / rows;            // rows of 10–12.5 cm, setts 8–14 cm long, every row its start
  const rh = Array.from({ length: rows }, () => 0.88 + R() * 0.24), rs = rh.reduce((a, b) => a + b);
  const yb = [0]; for (const h of rh) yb.push(yb[yb.length - 1] + h / rs * n);
  const rowOf = new Int32Array(n); for (let y = 0, r = 0; y < n; y++) { while (y + 0.5 > yb[r + 1]) r++; rowOf[y] = r; }
  const setts = [], idx = [], lo = [], hi = [];
  for (let r = 0; r < rows; r++) {
    const m = 34 + Math.floor(R() * 5), w = Array.from({ length: m }, () => 0.72 + R() * 0.56), ws = w.reduce((a, b) => a + b);
    const id = new Int32Array(n), L = new Float32Array(n), Hh = new Float32Array(n);
    let x0 = R() * n;
    for (let s = 0; s < m; s++) {
      const x1 = x0 + w[s] / ws * n, sid = setts.length;
      const t = R(), tone = t < 0.1 ? 0.24 + R() * 0.12 : t < 0.88 ? 0.40 + R() * 0.26 : 0.68 + R() * 0.12;
      setts.push({ tone, tx: (R() - 0.5) * 0.18, ty: (R() - 0.5) * 0.18, crown: 0.6 + R() * 0.4 });
      for (let x = Math.floor(x0); x < x1; x++) { const xx = ((x % n) + n) % n; if (x + 0.5 < x0) continue; id[xx] = sid; L[xx] = x + 0.5 - x0; Hh[xx] = x1 - x - 0.5; }
      x0 = x1;
    }
    idx.push(id); lo.push(L); hi.push(Hh);
  }
  const wob = new Float32Array(n * n); periodic(128, 81, wob, 1, n); yield; periodic(256, 82, wob, 0.5, n);
  const chip = new Float32Array(n * n); periodic(256, 83, chip, 1, n);
  const mott = new Float32Array(n * n); periodic(64, 84, mott, 1, n); yield; periodic(256, 85, mott, 0.5, n);
  const rc = 4.5, bevel = 5;                                 // corner radius and bevel, texels (1.8 and 2 cm)
  yield;
  for (let y = 0; y < n; y++) {
    if (y % 16 === 0) yield;
    const r = rowOf[y], ey = Math.min(y + 0.5 - yb[r], yb[r + 1] - y - 0.5), fy = (y + 0.5 - (yb[r] + yb[r + 1]) / 2) / ((yb[r + 1] - yb[r]) / 2);
    for (let x = 0; x < n; x++) {
      const k = y * n + x, s = setts[idx[r][x]], ex = Math.min(lo[r][x], hi[r][x]);
      let d = ex < rc && ey < rc ? rc - Math.hypot(rc - ex, rc - ey) : Math.min(ex, ey);
      d += (wob[k] - 0.75) * 3.2;                            // hand-split edges are never straight
      const e = d - 1.4;                                     // half the joint (1 cm across)
      if (e <= 0) { H[k] = 0.04 + 0.08 * wob[k]; T[k] = 0.36 + (mott[k] - 0.75) * 0.1; continue; }
      const fx = (lo[r][x] - hi[r][x]) / (lo[r][x] + hi[r][x]), b =Math.min(1, e / bevel), edge = b * (2 - b);
      const nick = Math.max(0, chip[k] - 0.72) * 3.2 * (1 - Math.min(1, e / 7));
      const top = 1 - 0.16 * s.crown * (fx * fx + fy * fy) + s.tx * fx + s.ty * fy;
      H[k] = Math.max(0.05, (0.3 + 0.62 * edge) * top - nick * 0.5);
      T[k] = s.tone + (mott[k] - 0.75) * 0.12 + (hash(x, y, 86) - 0.5) * 0.07 - nick * 0.08 + (1 - edge) * 0.04;
    }
  }
}
/** the stones' picture: RGBA bytes and the mean of every channel (0..1) */
export function stonesPicture() { const work = stonesWork(); for (;;) { const { done, value } = work.next(); if (done) return value; } }
/** the same, in slices of a few milliseconds */
function* stonesWork() {
  const n = STONE_N, R = rng(91), D = new Uint8Array(n * n * 4), mean = [0, 0, 0, 0];
  const a = new Float32Array(n * n), b = new Float32Array(n * n);
  const byte = (v) => Math.round(255 * Math.max(0, Math.min(1, v)));
  for (const [layer, at] of [[cobbleLayer, 0], [settLayer, 2]]) {
    a.fill(0); b.fill(0);
    yield* layer(a, b, R); yield;
    for (let i = 0; i < n * n; i++) { D[i * 4 + at] = byte(a[i]); D[i * 4 + at + 1] = byte(b[i]); }
    yield;
  }
  for (let i = 0; i < D.length; i++) mean[i & 3] += D[i];
  return { data: D, mean: mean.map((m) => m / (n * n * 255)) };
}
/** the mean of every channel of that picture (it is always the same one: tests/paving-materials.test.mjs) */
export const STONE_MEAN = [0.4567168, 0.5984507, 0.5968570, 0.5019447];
const stonesReady = new Set();
/** fn is called when the stones' picture, or the carvings', is there (something new to draw) */
export function onStones(fn) { stonesReady.add(fn); return () => stonesReady.delete(fn); }
/** the sheet of the carvings of the monuments (carvings.webp, drawn by carve.py of the skill custom-building), the first time a model has
 *  some: a flat texel at once, the sheet when it has come */
export function carvings() {
  const at = SURFACE_UNIFORMS.surfCarved; if (at.value) return;
  at.value = texture(Uint8Array.from([0.5, 0.5, 0.8, 1], (m) => Math.round(m * 255)), 1);
  if (typeof document === 'undefined') return;                      // the tests, without a page
  new THREE.TextureLoader().load(new URL('./carvings.webp', import.meta.url).href, (t) => {
    t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace; at.value = t; for (const fn of stonesReady) fn();
  });
}
/** the first street of stones: one texel of the mean (the stone's plain colour) at once, the picture a moment later. It
 *  takes about half a second to bake: in slices, so the page does not freeze while the first tiles arrive */
export function stones() {
  if (SURFACE_UNIFORMS.surfStones.value) return;
  SURFACE_UNIFORMS.surfStones.value = texture(Uint8Array.from(STONE_MEAN, (m) => Math.round(m * 255)), 1);
  const work = stonesWork();
  const slice = () => {
    const t0 = performance.now();
    while (performance.now() - t0 < 8) {
      const { done, value } = work.next();
      if (!done) continue;
      SURFACE_UNIFORMS.surfStones.value.dispose();
      SURFACE_UNIFORMS.surfStones.value = texture(value.data, STONE_N, STONE_SEEN);
      for (const fn of stonesReady) fn();
      return;
    }
    setTimeout(slice, 0);
  };
  slice();
}
