// The shore of the realistic water: what pipeline/shores.py writes in a tile's json («riva»), read and drawn here.
// Ported from garda-lake (the Basso Garda 3D project, the source of water.js too):
//   web/src/world/shoreline.js    the signed field of the shore (loadShoreline, distance(): (value − 128) / 4 m, > 0 on
//                                 the water): here one small texture per tile instead of an atlas of pages
//   web/src/world/terrain-rim.js  readTerrainClip, appendClippedCell (a ground cell replaced by triangles clipped on the
//                                 vector line, with the attributes of the face they lie in)
// Not ported: garda-lake's shore wall («muretto di riva», terrain.js, rimProfile) stands under a flat coast plate; here the
// clipped ground is put at the water's height on the line itself (every clipped vertex that is not a node of the grid
// lies on the line), so ground and water meet there without a gap and without the 5 m steps of the grid's heights.
// Phase 2 (banks, stones, beach materials: garda-lake beach-relief.js, beach-stones.js, coast-ledges.js,
// beach-material.js, coast-cover.js) reads the same field and lines.
//   readShore(riva) -> { z0, field, cells, clips, lines, waterCells }     decoded once per tile (tileset.js)
//   shoreTexture(shore) -> { tex, rect, offset, far } | null              the field for water.js material()
//   appendClippedCell(arrays, index, clip, a, waterY)                     for ground.js tileGround
import * as THREE from 'three';

function bytes(s) {
  if (!s) return new Uint8Array(0);
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
}
const u16 = (s) => { const b = bytes(s); return new Uint16Array(b.buffer, b.byteOffset, b.length >> 1); };

/** the «riva» of a tile json, decoded: cells (2500, rows from the south: 0 ground as it is, 1 no ground, 2 clipped),
 *  clips (cell index -> Uint16Array [u, v, w] × n), lines ([Uint16Array [x, y, w] × n], cm from the tile's corner, the
 *  water on the left), waterCells (2500: WorldCover water drawn), field ({ data, x0, y0, step, n } or null) */
export function readShore(R) {
  if (!R || R.v !== 1) return null;
  const C = bytes(R.celle), cells = new Uint8Array(2500), waterCells = new Uint8Array(2500);
  for (let k = 0; k < 2500 && k < C.length; k++) { cells[k] = C[k] & 3; waterCells[k] = C[k] & 4 ? 1 : 0; }
  const clips = new Map(), Q = u16(R.ritagli);
  for (let o = 0; o + 3 <= Q.length;) {
    const c = Q[o], r = Q[o + 1], n = Q[o + 2]; o += 3;
    if (o + 3 * n > Q.length) throw new Error('riva: clipped cells incomplete');
    clips.set(r * 50 + c, Q.subarray(o, o + 3 * n)); o += 3 * n;
  }
  const lines = [], L = u16(R.linee);
  for (let o = 0; o < L.length;) { const n = L[o++]; lines.push(L.subarray(o, o + 3 * n)); o += 3 * n; }
  const F = R.campo;
  const field = F ? { data: bytes(F.dati), x0: F.x0, y0: F.y0, step: F.passo, n: F.n } : null;
  return { z0: R.z0, cells, clips, lines, waterCells, field };
}

/** the tile's field as water.js material() takes it: R8, (value − 128) / 4 m, > 0 on the water, saturated at ±32 m
 *  (`far`: the water shader fades it to open water there). null: no shore near, open water */
export function shoreTexture(shore) {
  const F = shore?.field;
  if (!F) return null;
  const tex = new THREE.DataTexture(F.data, F.n, F.n, THREE.RedFormat, THREE.UnsignedByteType);
  tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1; tex.needsUpdate = true;
  const size = F.n * F.step;                                        // texel centres at x0 + step · (k + ½)
  return { tex, rect: new THREE.Vector4(F.x0, F.y0, 1 / size, 1 / size), offset: 32, far: true };
}

/** the clipped triangles of one 5 m cell into the ground's arrays (garda-lake terrain-rim.js appendClippedCell).
 *  The cell's nodes: a (c, r), b = a + 1, d = a + 51, e = d + 1; its faces (a, b, d) under the diagonal u + v = 1 and
 *  (b, e, d) above it (ground.js). Every attribute is interpolated in the face the vertex lies in, so the clipped
 *  ground is the same surface, but for the vertices on the shoreline (w > 0): they are put at the water's height
 *  there (waterY(w) -> y), so land and water meet on the line and the ground rises from it to the grid's nodes. */
export function appendClippedCell(arrays, index, clip, a, waterY) {
  const b = a + 1, d = a + 51, e = d + 1;
  for (let i = 0; i < clip.length; i += 3) {
    const u = clip[i] / 65535, v = clip[i + 1] / 65535, w = clip[i + 2];
    const lower = u + v <= 1;
    const W = lower ? [[a, 1 - u - v], [b, u], [d, v]] : [[e, u + v - 1], [b, 1 - v], [d, 1 - u]];
    index.push(arrays.position.length / 3);
    for (const [name, width] of [['position', 3], ['normal', 3], ['color', 3], ['aSurf', 4], ['farY', 1], ['farK', 1], ['farC', 3], ['farN', 3]]) {   // far*: ground.js lightGround
      const A = arrays[name]; if (!A) continue;
      for (let j = 0; j < width; j++) A.push(A[W[0][0] * width + j] * W[0][1] + A[W[1][0] * width + j] * W[1][1] + A[W[2][0] * width + j] * W[2][1]);
    }
    if (w) arrays.position[arrays.position.length - 2] = waterY(w);
  }
}
