// The buildings of a tile seen only from far.
import * as THREE from 'three';
import { Inst } from './gen-mesh.js';

// ---- the facades from far. The pieces of the openings (glass, frames, shutters, slats: a quarter of a million boxes in a
// tile of an old centre) go out beyond some 100 m, and the walls at the end of a street were left blind (owner, 23/12).
// Here the same pieces, only the large ones and only the faces that show, as flat faces in two meshes a tile that stay on
// with the walls. Each lies a little behind the front of its box: near, the real piece covers it and nothing jumps.
const FAR_LEAST = 0.4, FAR_SOLID = 0.15, FAR_BEHIND = 0.015;   // metres: the least side of a face drawn from far (balconies: slabs and parapets), how far behind
const FAR_GLASS = ['vetri', 'vetrine'], FAR_FLAT = ['telai', 'persiane', 'porte', 'insegne'], FAR_SOLIDS = ['solette', 'parapetti', 'tende', 'comignoli'];
class FarFaces {
  constructor() { this.p = []; this.n = []; this.c = []; }
  /** the face of the box e (a matrix) on its local axis a (0 along the wall, 1 up, 2 out of the wall), on the side s */
  face(e, K, a, s, lx, ly, lz) {
    const L = [lx, ly, lz], b = (a + 1) % 3, c = (a + 2) % 3, k = 0.5 - (a === 2 ? FAR_BEHIND / L[2] : 0);
    for (const [u, v] of s > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
      for (let q = 0; q < 3; q++) this.p.push(e[12 + q] + e[a * 4 + q] * s * k + e[b * 4 + q] * u * 0.5 + e[c * 4 + q] * v * 0.5);
      for (let q = 0; q < 3; q++) this.n.push(e[a * 4 + q] / L[a] * s * 127);
      this.n.push(0); this.c.push(K.r * 65535, K.g * 65535, K.b * 65535);
    }
  }
  mesh(material, name) {
    if (!this.p.length) return null;
    const n = this.p.length / 12, idx = new Uint32Array(n * 6), g = new THREE.BufferGeometry();
    for (let i = 0; i < n; i++) idx.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(this.p), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(Int8Array.from(this.n), 4, true));
    g.setAttribute('color', new THREE.BufferAttribute(Uint16Array.from(this.c), 3, true));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(g, material); m.name = name; m.receiveShadow = true;
    m.raycast = () => {};       // a click goes through to the wall, that knows its building (`vid`)
    return m;
  }
}
/** the pieces kept for a tile drawn only from far: the ones farFacades can use (an old centre has 15,000 of them in 250,000) */
export class FarInst extends Inst {
  constructor(kind) { super(); this.least = FAR_SOLIDS.includes(kind) ? FAR_SOLID : FAR_GLASS.includes(kind) || FAR_FLAT.includes(kind) ? FAR_LEAST : Infinity; }
  add(E, t0, t1, z0, z1, o0, o1, color) {
    const x = Math.abs(t1 - t0), y = z1 - z0, z = Math.abs(o1 - o0);
    if (Math.max(Math.min(x, y), this.least === FAR_SOLID ? Math.min(Math.max(x, y), z) : 0) >= this.least) super.add(E, t0, t1, z0, z1, o0, o1, color);
  }
}
/** walls, roofs and what is not a box, of a tile drawn only from far: one mesh, in the colours their own materials have
 *  once their grain is thinner than a pixel */
const FAR_TINT = { muri: 0.94, tetti: 1, tettiPiani: 1, finiture: 1 };
export function* farShell(out, mats) {
  const parts = Object.keys(FAR_TINT).filter((k) => out[k].p.length), n = parts.reduce((s, k) => s + out[k].p.length, 0); if (!n) return null;
  const P = new Float32Array(n), N = new Int8Array(n / 3 * 4), C = new Uint16Array(n), V = new Int16Array(n / 3), g = new THREE.BufferGeometry(); let q = 0;
  for (const k of parts) {
    const { p, n: nn, c, id } = out[k], f = FAR_TINT[k] * 65535;
    yield; P.set(p, q); V.set(id, q / 3); for (let i = 0; i < p.length; i++) C[q + i] = Math.min(65535, c[i] * f);
    for (let i = 0, b = q / 3 * 4; i < p.length; i += 3, b += 4) for (let j = 0; j < 3; j++) N[b + j] = nn[i + j] * 127;
    q += p.length;
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(C, 3, true)); g.setAttribute('vid', new THREE.BufferAttribute(V, 1));
  const m = new THREE.Mesh(g, mats.farWalls); m.name = 'far walls'; m.receiveShadow = true; return m;
}
export function* farFacades(out, mats) {
  const glass = new FarFaces(), rest = new FarFaces(); let done = 0;
  for (const k of [...FAR_GLASS, ...FAR_FLAT, ...FAR_SOLIDS]) {
    const I = out[k], F = FAR_GLASS.includes(k) ? glass : rest, solid = FAR_SOLIDS.includes(k), least = solid ? FAR_SOLID : FAR_LEAST;
    for (let j = 0; j < I.m.length; j++) {
      if (++done % 2048 === 0) yield;
      const e = I.m[j].elements, lx = Math.hypot(e[0], e[1], e[2]), ly = Math.hypot(e[4], e[5], e[6]);
      if (Math.min(lx, ly) >= least) F.face(e, I.c[j], 2, 1, lx, ly, Math.hypot(e[8], e[9], e[10]));
      if (!solid) continue;
      const lz = Math.hypot(e[8], e[9], e[10]);
      if (Math.min(ly, lz) >= least) { F.face(e, I.c[j], 0, 1, lx, ly, lz); F.face(e, I.c[j], 0, -1, lx, ly, lz); }
      if (k === 'comignoli') { F.face(e, I.c[j], 2, -1, lx, ly, lz); continue; }      // chimneys, posts: seen all round
      if (Math.min(lx, lz) >= FAR_LEAST) F.face(e, I.c[j], 1, -1, lx, ly, lz);       // a balcony is seen from below
    }
  }
  yield; const a = glass.mesh(mats.farGlass, 'far glass'); yield; const b = rest.mesh(mats.farOpenings, 'far openings'); yield;
  return [a, b].filter(Boolean);
}
