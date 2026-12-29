// The roofs of the generator (gen.js): flat, and pitched on a straight skeleton.
import earcut from './vendor/earcut/src/earcut.js';
import { tri } from './gen-mesh.js';

export function distToBoundary(x, y, rings) {
  let d = Infinity;
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length];
    const ex = b[0] - a[0], ey = b[1] - a[1], L2 = ex * ex + ey * ey || 1;
    const t = Math.max(0, Math.min(1, ((x - a[0]) * ex + (y - a[1]) * ey) / L2));
    d = Math.min(d, Math.hypot(x - a[0] - t * ex, y - a[1] - t * ey));
  }
  return d;
}
export function pointIn(x, y, ring) {
  let ins = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) ins = !ins;
  }
  return ins;
}
export function flatRoof(B, rings, z, color, vid) {
  const flat = [], holes = [];
  rings.forEach((r, k) => { if (k) holes.push(flat.length / 2); r.forEach(p => flat.push(p[0], p[1])); });
  const idx = earcut(flat, holes);
  for (let i = 0; i < idx.length; i += 3) {
    const P = j => [flat[idx[j] * 2], z, -flat[idx[j] * 2 + 1]];
    tri(B, P(i), P(i + 2), P(i + 1), color, vid);
  }
}
export function pitchedRoof(B, sk, top, pend, color, vid, R, hmuro = 9) {
  let tmax = 0; for (const v of sk.vertices) tmax = Math.max(tmax, v[2]);
  const k = Math.min(pend, Math.min(3.8, Math.max(1.0, hmuro * 0.55)) / Math.max(tmax, 0.01));     // colmo al massimo 3,8 m sopra la gronda e mai più alto di metà muro
  const V = sk.vertices.map(v => [v[0], top + v[2] * k, -v[1]]);
  for (const f of sk.polygons) {
    const flat = []; f.forEach(i => flat.push(sk.vertices[i][0], sk.vertices[i][1]));
    const idx = earcut(flat);
    for (let i = 0; i < idx.length; i += 3) tri(B, V[f[idx[i]]], V[f[idx[i + 2]]], V[f[idx[i + 1]]], color, vid);
  }
  return k;
}
