// The buffers and the basic shapes of the generator (gen.js): quads, triangles, boxes along a wall, instanced boxes; the dice of a building.
import * as THREE from 'three';

// ------------------------------------------------------------------ casualità deterministica
export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}
export const pick = (r, a) => a[Math.floor(r() * a.length) % a.length];
export const hex = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);
export const num = (c) => (typeof c === 'string' ? parseInt(c.slice(1), 16) : c);
export const r2 = (x) => Math.round(x * 20) / 20;                       // 5 cm steps: same element = same cache entry

// ------------------------------------------------------------------ buffer e primitive
export function newBuf() { return { p: [], n: [], c: [], w: [], id: [] }; }
const col = new THREE.Color();
// colore → rgb lineare, una volta sola per colore (col.set converte da sRGB ogni volta: era metà del tempo dei muri)
const colLin = new Map();
function rgb(color) {
  if (typeof color !== 'number' && typeof color !== 'string') { col.set(color); return [col.r, col.g, col.b]; }
  let c = colLin.get(color);
  if (!c) { col.set(color); c = [col.r, col.g, col.b]; colLin.set(color, c); }
  return c;
}
const W0 = [0, -1];
function vert(B, P, nx, ny, nz, c, vid, w) {
  B.p.push(P[0], P[1], P[2]); B.n.push(nx, ny, nz); B.c.push(c[0], c[1], c[2]); B.id.push(vid); B.w.push(w[0], w[1]);
}
export function quad(B, a, b, c, d, color, vid, wuv) {     // a,b,c,d antiorari visti da fuori
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const C = rgb(color), w = wuv || null;
  vert(B, a, nx, ny, nz, C, vid, w ? w[0] : W0); vert(B, b, nx, ny, nz, C, vid, w ? w[1] : W0); vert(B, c, nx, ny, nz, C, vid, w ? w[2] : W0);
  vert(B, a, nx, ny, nz, C, vid, w ? w[0] : W0); vert(B, c, nx, ny, nz, C, vid, w ? w[2] : W0); vert(B, d, nx, ny, nz, C, vid, w ? w[3] : W0);
}
export function tri(B, a, b, c, color, vid) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  const C = rgb(color);
  vert(B, a, nx, ny, nz, C, vid, W0); vert(B, b, nx, ny, nz, C, vid, W0); vert(B, c, nx, ny, nz, C, vid, W0);
}
// scatola orientata sul lato: t = posizione lungo il lato, o = sporgenza dal muro, z = quota
export function obox(B, E, t0, t1, z0, z1, o0, o1, color, vid) {
  // The trim is open at the back. Keep the general mesh path for a
  // reversed or degenerate box and for the stand-alone building editor.
  if (B.instances && E.X && E.N && t1 > t0 && z1 > z0 && o1 > o0) {
    B.instances.add(E, t0, t1, z0, z1, o0, o1, color);
    B.ids.push(vid);
    return;
  }
  const P = (t, z, o) => [E.ax + E.dx * t + E.nx * o, z, -(E.ay + E.dy * t + E.ny * o)];
  const v = [P(t0, z0, o0), P(t1, z0, o0), P(t1, z1, o0), P(t0, z1, o0), P(t0, z0, o1), P(t1, z0, o1), P(t1, z1, o1), P(t0, z1, o1)];
  quad(B, v[4], v[5], v[6], v[7], color, vid);   // fronte
  quad(B, v[7], v[6], v[2], v[3], color, vid);   // sopra
  quad(B, v[0], v[1], v[5], v[4], color, vid);   // sotto
  quad(B, v[0], v[4], v[7], v[3], color, vid);   // fianco sx
  quad(B, v[5], v[1], v[2], v[6], color, vid);   // fianco dx
}

// istanze: scatole unitarie scalate e orientate sul lato
export class Inst {
  constructor() { this.m = []; this.c = []; }
  add(E, t0, t1, z0, z1, o0, o1, color) {
    const tm = (t0 + t1) / 2, om = (o0 + o1) / 2;
    const x = E.ax + E.dx * tm + E.nx * om, y = E.ay + E.dy * tm + E.ny * om;
    const M = new THREE.Matrix4().makeBasis(E.X, UP, E.N);
    M.scale(new THREE.Vector3(Math.abs(t1 - t0), z1 - z0, Math.abs(o1 - o0)));
    M.setPosition(x, (z0 + z1) / 2, -y);
    this.m.push(M); this.c.push(new THREE.Color(color));
  }
}
const UP = new THREE.Vector3(0, 1, 0);

export function edgeOf(a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
  return { ax: a[0], ay: a[1], dx, dy, nx: dy, ny: -dx, L, X: new THREE.Vector3(dx, 0, -dy), N: new THREE.Vector3(dy, 0, dx) };
}

export const INST = ['vetri', 'vetrine', 'telai', 'persiane', 'porte', 'insegne', 'tende', 'solette', 'ringhiere', 'parapetti', 'vetroRing', 'comignoli'];
export function newOut() {
  const out = { muri: newBuf(), tetti: newBuf(), tettiPiani: newBuf(), finiture: newBuf(), foto: {} };
  for (const k of INST) out[k] = new Inst();
  return out;
}
