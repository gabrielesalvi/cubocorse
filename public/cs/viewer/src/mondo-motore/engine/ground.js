// The ground: far terrain (20 m groups of comuni), the 5 m ground of each tile with its land cover colours and water,
// and the masks that cut holes where something else draws the ground (road belt and comuni tiles over the far terrain;
// carriageway and water over the tile ground).
// Copied from viewer/app.js («terreno», «suolo di un tassello», «TERRENO SOTTO LA CARREGGIATA», «maschera a un texel per
// tassello»). Left out: the single 5 m mosaic of builds older than 30/11 (data.terreno, no current map has it) and the
// terrain «patch» (TOPPA: no caller ever set one).
import * as THREE from 'three';
import { texturize, coverWeights } from './surfaces.js';
import { appendClippedCell } from './shore.js';

// ESA WorldCover classes: 10 trees, 20 shrubs, 30 grass, 40 crops, 50 built, 60 bare, 80 water
// 70 snow and ice, 100 moss and lichen: only the high mountains of the road belt's light layer have them (no comuni tile)
const PAL = { 10: 0x5f7543, 20: 0x7c8a52, 30: 0x8a9a5c, 40: 0xa7a46a, 50: 0x958d7e, 60: 0xa89c86, 70: 0xe9edf0, 80: 0x56788a, 90: 0x7d8a5c, 100: 0x8f9a7c };
export const LANDCOVER_LINEAR = (() => { const l = new Float32Array(256 * 3), c = new THREE.Color(); for (let v = 0; v < 256; v++) { c.set(PAL[v] || 0x8a9a5c); l[v * 3] = c.r; l[v * 3 + 1] = c.g; l[v * 3 + 2] = c.b; } return l; })();
// the far terrain (20 m) stands for what the tiles draw there: gardens, lawns, asphalt, crops in their months. Its
// colours are the average the loaded tiles show over each class, measured on the same view (Torbole, tiles loaded and
// not): with the tiles' own palette the far version was much paler and half as green, and flying in it changed colour.
const FAR_PAL = { 10: 0x56693f, 20: 0x707c4d, 30: 0x7d8b57, 40: 0x626d3f, 50: 0x868769, 60: 0x7e7c5c, 80: 0x56788a, 90: 0x717c57 };
const FAR_LINEAR = (() => { const l = new Float32Array(256 * 3), c = new THREE.Color(); for (let v = 0; v < 256; v++) { c.set(FAR_PAL[v] || 0x7d8b57); l[v * 3] = c.r; l[v * 3 + 1] = c.g; l[v * 3 + 2] = c.b; } return l; })();
/** the far terrain's colour of a WorldCover class (linear rgb): the road belt's light tiles morph into it */
export const farColour = (v) => [FAR_LINEAR[v * 3], FAR_LINEAR[v * 3 + 1], FAR_LINEAR[v * 3 + 2]];
export const noise2 = (i, j) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ------------------------------------------------------------------ world position in the shaders
const VARYING = 'varying vec2 vMondo;';
// the host's cut (hosted.js cut()): a program that draws the map inside its own scene may take the ground away where
// it draws its own (a game's lake bed). One texture for every ground material: tiles, far terrain, backdrop.
const NO_CUT = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); NO_CUT.needsUpdate = true;
const HOST_CUT = { hostCut: { value: NO_CUT }, hostCutRect: { value: new THREE.Vector4(0, 0, 0, 0) } };
/** tex: R8 — above 0.75 no ground and no water of the map, between 0.25 and 0.75 no water (a band where the host
 *  draws its own ground under the map's, to fill the map's holes under its water); rect: (x0, y0, 1 / width,
 *  1 / height) in world metres (y north); null: no cut */
export function setHostCut(cut) {
  HOST_CUT.hostCut.value = cut?.tex || NO_CUT;
  HOST_CUT.hostCutRect.value.copy(cut?.rect || new THREE.Vector4(0, 0, 0, 0));
}
function addWorldXY(sh) {
  if (!sh.vertexShader.includes(VARYING)) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VARYING).replace('#include <begin_vertex>', '#include <begin_vertex>\nvMondo = (modelMatrix * vec4(position, 1.)).xz * vec2(1., -1.);');
  if (!sh.fragmentShader.includes(VARYING)) {
    sh.uniforms.hostCut = HOST_CUT.hostCut; sh.uniforms.hostCutRect = HOST_CUT.hostCutRect;
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + VARYING + '\nuniform sampler2D hostCut; uniform vec4 hostCutRect;\n#ifndef HOST_CUT_LEVEL\n#define HOST_CUT_LEVEL .75\n#endif')
      .replace('void main() {', `void main() {
  if (hostCutRect.z > 0.) { vec2 hc = (vMondo - hostCutRect.xy) * hostCutRect.zw; if (hc.x > 0. && hc.y > 0. && hc.x < 1. && hc.y < 1. && texture2D(hostCut, hc).r > HOST_CUT_LEVEL) discard; }`);
  }
}

// ------------------------------------------------------------------ one texel per tile (global 250 m grid)
export const MASK = { i0: Math.floor((-50000 + 8000) / 250), j0: Math.floor((-40000 + 10000) / 250), w: 512, h: 640 };
export class TileMask {
  constructor() {
    this.tex = new THREE.DataTexture(new Uint8Array(MASK.w * MASK.h), MASK.w, MASK.h, THREE.RedFormat, THREE.UnsignedByteType);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.needsUpdate = true;
  }
  set(i, j, v) { const a = i - MASK.i0, b = j - MASK.j0; if (a >= 0 && b >= 0 && a < MASK.w && b < MASK.h) { this.tex.image.data[b * MASK.w + a] = v; this.tex.needsUpdate = true; } }
  dispose() { this.tex.dispose(); }
}
const maskTest = (names, byOwner) => `{ vec2 t = ${byOwner ? 'vTileOwner' : 'floor((vMondo + vec2(8000., 10000.)) / 250.)'} - vec2(${MASK.i0}., ${MASK.j0}.), uv = (t + 0.5) / vec2(${MASK.w}., ${MASK.h}.);
    if (${names.map((n) => `texture2D(${n}, uv).r > 0.5`).join(' || ')}) discard; }`;
/** the material is not drawn where one of the masks has a tile (far terrain, backdrop, outlines) */
export function withTileMasks(mat, masks, byOwner = false) {
  const names = masks.map((_, k) => 'tileMask' + k);
  mat.onBeforeCompile = (sh) => {
    masks.forEach((m, k) => { sh.uniforms[names[k]] = { value: m.tex }; });
    addWorldXY(sh);
    // A DBT building can straddle two tiles but is loaded whole by one of them.
    // Cut its far representation as a unit. The host cut still uses world XY.
    if (byOwner) {
      sh.vertexShader = 'attribute vec2 tileOwner; varying vec2 vTileOwner;\n' +
        sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTileOwner = tileOwner;');
      sh.fragmentShader = 'varying vec2 vTileOwner;\n' + sh.fragmentShader;
    }
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nuniform sampler2D ${names.join(', ')};`).replace('void main() {', `void main() {\n  ${maskTest(names, byOwner)}`);
  };
  mat.customProgramCacheKey = () => 'tilemasks' + masks.length + (byOwner ? '-owner' : '');
  return mat;
}
/** the same for fat lines (LineMaterial: no modelMatrix, the segment start is the position) */
export function lineWithTileMasks(mat, masks) {
  const names = masks.map((_, k) => 'tileMask' + k);
  mat.onBeforeCompile = (sh) => {
    masks.forEach((m, k) => { sh.uniforms[names[k]] = { value: m.tex }; });
    sh.vertexShader = sh.vertexShader.replace('void main() {', VARYING + '\nvoid main() {\nvMondo = vec2(instanceStart.x, -instanceStart.z);');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${VARYING} uniform sampler2D ${names.join(', ')};\nvoid main() {\n  ${maskTest(names)}`);
  };
  return mat;
}

// ------------------------------------------------------------------ far terrain (data.lontano: 20 m per group of comuni)
// Blocks of 128 samples (2.5 km), each culled outside the view, three levels of detail (THREE.LOD: every sample, one in
// two, one in four), a vertical «skirt» on the border that hides the cracks between blocks of different detail. Not
// drawn under loaded tiles (both masks). With no fog the view goes 20 km far: blocks of 5 km all came whole.
/** scale: factor on the distance where a block of the far terrain passes to its light level (the level of quality,
 *  engine.js QUALITY far). aside: a picture that is not the main view is being drawn (the mini-map): nothing is fetched
 *  or let go for it */
export const farDetail = { scale: 1, aside: false };
const FAR_LEVELS = [[1, 0], [2, 1500], [4, 6000]];   // [samples a step, metres from the block's edge where it starts]
/** lean: from its second level on, colours and slopes in a byte (a phone: engine-quality.js LEAN) */
export function farTerrain(groups, zref, masks, textured = false, lean = null) {
  const LEVELS = FAR_LEVELS.slice(lean?.ground || 0).map(([st, d], n) => [st, n ? d : 0]);
  const held = (A, size, Kind = Uint8Array, one = 255) => new THREE.BufferAttribute(lean ? Kind.from(A, (v) => Math.round(Math.max(Kind === Int8Array ? -1 : 0, Math.min(1, v)) * one)) : A, size, !!lean);
  const mat = withTileMasks(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), masks);
  if (textured) texturize(mat, 'ground');
  const CB = 128, group = new THREE.Group(); group.name = 'far terrain';
  function block(M, i0, i1, j0, j1, st) {
    const Z = M.Z, S = M.S, nx = M.nx, ny = M.ny;
    const zAt = (i, j) => Z[j * nx + i];
    const cols = [], rows = [];
    for (let i = i0; i < i1; i += st) cols.push(i); cols.push(i1);
    for (let j = j0; j < j1; j += st) rows.push(j); rows.push(j1);
    const W = cols.length, H = rows.length, nBorder = 2 * (W + H) - 4, nv = W * H + nBorder;
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), C = new Float32Array(nv * 3), A = textured ? new Float32Array(nv * 4) : null;
    let k = 0;
    for (let r = 0; r < H; r++) {
      const j = rows[r], ju = Math.max(0, j - st), jd = Math.min(ny - 1, j + st);
      for (let q = 0; q < W; q++, k++) {
        const i = cols[q], il = Math.max(0, i - st), ir = Math.min(nx - 1, i + st);
        P[k * 3] = M.x0 + (i + 0.5) * M.dx; P[k * 3 + 1] = zAt(i, j) - zref; P[k * 3 + 2] = -(M.y0 + (j + 0.5) * M.dy);
        const dzdx = (zAt(ir, j) - zAt(il, j)) / ((ir - il) * M.dx || 1), dzdy = (zAt(i, jd) - zAt(i, ju)) / ((jd - ju) * M.dy || 1);
        const L = Math.hypot(dzdx, 1, dzdy);
        N[k * 3] = -dzdx / L; N[k * 3 + 1] = 1 / L; N[k * 3 + 2] = dzdy / L;
        const v = S[j * nx + i] * 3, f = 0.92 + noise2(i, j) * 0.12;
        C[k * 3] = FAR_LINEAR[v] * f; C[k * 3 + 1] = FAR_LINEAR[v + 1] * f; C[k * 3 + 2] = FAR_LINEAR[v + 2] * f;
        if (A) A.set(coverWeights(S[j * nx + i]), k * 4);
      }
    }
    const border = [];
    for (let q = 0; q < W; q++) border.push(q);
    for (let r = 1; r < H; r++) border.push(r * W + W - 1);
    for (let q = W - 2; q >= 0; q--) border.push((H - 1) * W + q);
    for (let r = H - 2; r > 0; r--) border.push(r * W);
    for (const b of border) {
      P[k * 3] = P[b * 3]; P[k * 3 + 1] = P[b * 3 + 1] - 8 - 4 * st; P[k * 3 + 2] = P[b * 3 + 2];
      for (let e = 0; e < 3; e++) { N[k * 3 + e] = N[b * 3 + e]; C[k * 3 + e] = C[b * 3 + e]; }
      if (A) for (let e = 0; e < 4; e++) A[k * 4 + e] = A[b * 4 + e];
      k++;
    }
    const ni = (W - 1) * (H - 1) * 6 + nBorder * 12, I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let n = 0;
    for (let r = 0; r < H - 1; r++) for (let q = 0; q < W - 1; q++) {
      const a = r * W + q, b2 = a + W, c2 = b2 + 1, d = a + 1;
      I[n++] = a; I[n++] = b2; I[n++] = d; I[n++] = b2; I[n++] = c2; I[n++] = d;
    }
    for (let e = 0; e < nBorder; e++) {                // two faces per side: the skirt is seen from both
      const a = border[e], b2 = border[(e + 1) % nBorder], a2 = W * H + e, b3 = W * H + (e + 1) % nBorder;
      I[n++] = a; I[n++] = a2; I[n++] = b2; I[n++] = b2; I[n++] = a2; I[n++] = b3;
      I[n++] = a; I[n++] = b2; I[n++] = a2; I[n++] = b2; I[n++] = b3; I[n++] = a2;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', held(N, 3, Int8Array, 127));
    g.setAttribute('color', held(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    if (A) g.setAttribute('aSurf', held(A, 4));
    g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true;
    return m;
  }
  for (const M of groups) {
    for (let j0 = 0; j0 < M.ny - 1; j0 += CB) for (let i0 = 0; i0 < M.nx - 1; i0 += CB) {
      const i1 = Math.min(i0 + CB, M.nx - 1), j1 = Math.min(j0 + CB, M.ny - 1);
      const lod = new THREE.LOD(), levels = LEVELS.map(([st]) => block(M, i0, i1, j0, j1, st));
      const ball = levels[0].geometry.boundingSphere, ctr = ball.center.clone(), reach = ball.radius;       // the LOD measures the distance from its centre
      for (const m of levels) { m.geometry.translate(-ctr.x, -ctr.y, -ctr.z); m.geometry.computeBoundingSphere(); }
      lod.position.copy(ctr); levels.forEach((m, n) => {
        lod.addLevel(m, LEVELS[n][1]);
        if (n) Object.defineProperty(lod.levels[n], 'distance', { get: () => reach + LEVELS[n][1] * farDetail.scale });
      });
      group.add(lod);
    }
  }
  return group;
}
/** «delta-cm» terrain files: centimetres, differences along the row (the first column against the row above) */
export function decodeDeltaTerrain(buf, M) {
  const D = new Int16Array(buf), Z = new Float32Array(M.nx * M.ny);
  let c0 = M.base_cm;
  for (let j = 0, k = 0; j < M.ny; j++) {
    if (j) c0 += D[k];
    let c = c0; Z[k++] = c / 100;
    for (let i = 1; i < M.nx; i++, k++) { c += D[k]; Z[k] = c / 100; }
  }
  return Z;
}

// ------------------------------------------------------------------ the 5 m ground of a tile
// Not drawn under the carriageway (the 5 m grid cannot follow the road profile at hairpins: it poked through, Anfo
// 30/11) and under DBT water (the shore is the 1 m polygon). One material per tile with the same program: with a
// shared material three does not reload the uniforms between objects.
export const WATER_MATERIAL = new THREE.MeshStandardMaterial({ color: 0x56788a, roughness: 0.55, metalness: 0.05 });
WATER_MATERIAL.userData.shared = true;
/** the host's cut (setHostCut) on the water too: where a game draws its own lake, the map draws no water */
const withHostCut = (m) => { m.defines = { ...(m.defines || {}), HOST_CUT_LEVEL: '.25' }; m.onBeforeCompile = (sh) => addWorldXY(sh); m.customProgramCacheKey = () => 'water-cut'; return m; };
withHostCut(WATER_MATERIAL);
export { HOST_CUT };
let WATER_TEXTURED = null;
/** the water's material: textured (subtle ripples) or flat */
export function waterMaterial(textured) {
  if (!textured) return WATER_MATERIAL;
  if (!WATER_TEXTURED) { WATER_TEXTURED = texturize(withHostCut(WATER_MATERIAL.clone()), 'water'); WATER_TEXTURED.userData.shared = true; }
  return WATER_TEXTURED;
}
const EMPTY_TEX = new THREE.DataTexture(new Uint8Array([0]), 1, 1, THREE.RedFormat); EMPTY_TEX.needsUpdate = true;
/** holesOn: { value: Vector2(carriageway, water) } of the tile set: 0 when the layer «roads» / «water» is hidden */
function withRoadHoles(mat, MS, holesOn) {
  const U = { tex: { value: MS ? MS.tex : EMPTY_TEX }, bb: { value: MS ? MS.bb : new THREE.Vector4(0, 0, 0, 0) } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.stradaM = U.tex; sh.uniforms.stradaBB = U.bb; sh.uniforms.stradaOn = holesOn;
    addWorldXY(sh);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D stradaM; uniform vec4 stradaBB; uniform vec2 stradaOn;').replace('void main() {', `void main() {
  if (stradaBB.z > stradaBB.x) { vec2 u = (vMondo - stradaBB.xy) / (stradaBB.zw - stradaBB.xy); if (u.x > 0. && u.y > 0. && u.x < 1. && u.y < 1.) {
    float mv = texture2D(stradaM, u).r; if ((mv > .75 && stradaOn.x > .5) || (mv > .25 && mv <= .75 && stradaOn.y > .5)) discard; } }`);
  };
  mat.customProgramCacheKey = () => 'ground-road-holes';
  return mat;
}
/** the ground material of a tile set without holes (one per set: its holesOn uniform) */
export function plainGroundMaterial(holesOn, textured = false) {
  const m = withRoadHoles(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }), null, holesOn);
  if (textured) texturize(m, 'ground');
  m.userData.shared = true; return m;
}
function groundMaterialWithHoles(MS, holesOn, textured) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  m.addEventListener('dispose', () => MS.tex.dispose());   // the mask goes with the tile
  withRoadHoles(m, MS, holesOn);
  return textured ? texturize(m, 'ground') : m;
}
/** Road mask of a tile: 255 carriageway (eroded by one pixel: under the kerb the ground stays), 128 water. F: triangles x y z */
export function carriagewayMask(F, nTri, x0, y0, W = null, elevated = null, ground = null, scale = 1, yard = null) {
  const N = 250*scale, M = new Uint8Array(N * N), A = new Uint8Array(N * N);
  if (W) rasterize(W, W.length / 9, x0, y0, A, N, null, null, scale);
  rasterize(F, nTri, x0, y0, M, N, elevated ? new Set(elevated) : null, ground, scale);
  if (yard) rasterize(yard, yard.length / 9, x0, y0, M, N, null, null, scale);        // a station: ballast lower than the ground around, platforms and wells
  // eroded against this tile's own cells only: past the tile's edge the road goes on in the neighbour (the edge row
  // was never cut before, and the ground poked through the road along the border)
  const E = new Uint8Array(N * N);
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
    const k = r * N + c;
    if (M[k] === 1 && (c === 0 || M[k - 1]) && (c === N - 1 || M[k + 1]) && (r === 0 || M[k - N]) && (r === N - 1 || M[k + N])) E[k] = 255;
  }
  let n = 0; for (let k = 0; k < E.length; k++) { if (A[k] && !E[k]) E[k] = 128; n += E[k] ? 1 : 0; }
  if (!n) return null;
  const t = new THREE.DataTexture(E, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true;
  return { tex: t, bb: new THREE.Vector4(x0, y0, x0 + 250, y0 + 250) };
}
/** WorldCover water (80) that the DBT water polygons W (triangles x y z) do not reach, 50×50 of 5 m (1 = drawn).
 *  The DBT lake of a tile may stop on a straight line (the limit of the comune, of the province): past it the lake
 *  goes on and only WorldCover knows. Kept: the cells not wholly under DBT water, without the strips one or two cells
 *  wide along the DBT shore (an opening: they would be blue steps on the land beside the true shore). Outside the
 *  tile counts as water, so a lake that goes on into the neighbour keeps its edge cells. */
export function waterBeyondVector(S, W, x0, y0) {
  const out = new Uint8Array(2500);
  if (!W) { for (let k = 0; k < 2500; k++) out[k] = S[k] === 80 ? 1 : 0; return out; }
  const A = new Uint8Array(250 * 250); rasterize(W, W.length / 9, x0, y0, A, 250);
  const X = new Uint8Array(2500);
  for (let r = 0; r < 50; r++) for (let c = 0; c < 50; c++) {
    if (S[r * 50 + c] !== 80) continue;
    let n = 0; for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) n += A[(r * 5 + y) * 250 + c * 5 + x] ? 1 : 0;
    if (n < 25) X[r * 50 + c] = 1;
  }
  const at = (G, r, c) => (r < 0 || c < 0 || r > 49 || c > 49 ? 1 : G[r * 50 + c]);
  const E = new Uint8Array(2500);
  for (let r = 0; r < 50; r++) for (let c = 0; c < 50; c++)
    E[r * 50 + c] = X[r * 50 + c] && at(X, r - 1, c) && at(X, r + 1, c) && at(X, r, c - 1) && at(X, r, c + 1) ? 1 : 0;
  const in_ = (r, c) => r >= 0 && c >= 0 && r < 50 && c < 50 && E[r * 50 + c];
  for (let r = 0; r < 50; r++) for (let c = 0; c < 50; c++)
    out[r * 50 + c] = X[r * 50 + c] && (in_(r, c) || in_(r - 1, c) || in_(r + 1, c) || in_(r, c - 1) || in_(r, c + 1)) ? 1 : 0;
  return out;
}
// A 2D footprint alone cuts holes under embankments. Compare the lowest
// possible pavement in a 1 m pixel with the highest point of its terrain.
// The 5 m grid's diagonal meets each 1 m square at its corners, so these
// four samples bound the two rendered triangles exactly.
function terrainTop(G, c, r, step) {
  const i = Math.floor(c / 5), j = Math.floor(r / 5), k = j * 51 + i;
  const u = c - i*5, v = r - j*5, g = G.g;
  const a = g[k], b = g[k+1], d = g[k+51], e = g[k+52];
  const at = (x,y) => x+y <= 5 ? (5-x-y)*a+x*b+y*d : (x+y-5)*e+(5-y)*b+(5-x)*d;
  return G.z0 + Math.max(at(u,v),at(u+step,v),at(u,v+step),at(u+step,v+step)) / 500 - .04;
}
function rasterize(F, nTri, x0, y0, M, N, skip = null, ground = null, scale = 1) {
  for (let i = 0; i < nTri * 9; i += 9) {
    if (skip?.has(i / 9)) continue;
    const ax = (F[i]-x0)*scale, ay = (F[i+1]-y0)*scale;
    const bx = (F[i+3]-x0)*scale, by = (F[i+4]-y0)*scale;
    const cx = (F[i+6]-x0)*scale, cy = (F[i+7]-y0)*scale;
    const d = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(d) < 1e-9) continue;
    const h = F[i+2], dh1 = F[i+5]-h, dh2 = F[i+8]-h;
    const drop = .5 * (Math.abs(dh1*(cy-ay)-dh2*(by-ay)) + Math.abs(dh2*(bx-ax)-dh1*(cx-ax))) / Math.abs(d);
    const c0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), c1 = Math.min(N - 1, Math.floor(Math.max(ax, bx, cx)));
    const r0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), r1 = Math.min(N - 1, Math.floor(Math.max(ay, by, cy)));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const x = c + 0.5, y = r + 0.5;
      const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / d, v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) {
        const k = r*N+c;
        // 2 still counts as a neighbour for erosion. A lower road wins at a crossing.
        if (M[k] !== 1) M[k] = ground && h+u*dh1+v*dh2-drop > terrainTop(ground,c/scale,r/scale,1/scale)+.04 ? 2 : 1;
      }
    }
  }
}
let everyOther = null;
/** the triangles of a tile's ground on one sample in two (10 m), over the same vertices: for the tiles so far that a cell
 *  of 5 m is about a pixel (TileSet.cull). Only a whole grid (userData.grid: no shore cut into it) */
export function coarseGrid() {
  if (everyOther) return everyOther;
  const I = [];
  for (let r = 0; r < 50; r += 2) for (let c = 0; c < 50; c += 2) { const a = r * 51 + c, b = a + 2, d = a + 102, e = d + 2; I.push(a, b, d, b, e, d); }
  return (everyOther = new THREE.BufferAttribute(new Uint16Array(I), 1));
}
/** G: { x0, y0, z0, g: Uint16Array 51×51 (cm above z0), mask, vectorWater, waterCells (waterBeyondVector: the
 *  WorldCover water drawn when the tile has DBT water; or the shore's), shore (shore.js readShore: the tile's «riva»,
 *  only on maps with the realistic water) }; S: 50×50 WorldCover classes */
export function tileGround(G, S, zref, plainMaterial, holesOn, textured = false) {
  const P = new Float32Array(51 * 51 * 3), N = new Float32Array(51 * 51 * 3), C = new Float32Array(51 * 51 * 3), A = textured ? new Float32Array(51 * 51 * 4) : null;
  const z = (r, c) => G.z0 + G.g[Math.min(50, Math.max(0, r)) * 51 + Math.min(50, Math.max(0, c))] / 100;
  for (let r = 0, k = 0; r <= 50; r++) for (let c = 0; c <= 50; c++, k++) {
    const x = G.x0 + c * 5, y = G.y0 + r * 5;
    P[k * 3] = x; P[k * 3 + 1] = z(r, c) - zref - 0.04; P[k * 3 + 2] = -y;
    const dzdx = (z(r, c + 1) - z(r, c - 1)) / ((Math.min(50, c + 1) - Math.max(0, c - 1)) * 5), dzdy = (z(r + 1, c) - z(r - 1, c)) / ((Math.min(50, r + 1) - Math.max(0, r - 1)) * 5);
    const L = Math.hypot(dzdx, 1, dzdy); N[k * 3] = -dzdx / L; N[k * 3 + 1] = 1 / L; N[k * 3 + 2] = dzdy / L;
    const ck = Math.min(49, r) * 50 + Math.min(49, c);
    let sv = S[ck]; if (sv === 80 && G.vectorWater && !G.waterCells?.[ck]) sv = 30;   // vector shore: no blue steps
    const v = sv * 3, f = 0.92 + noise2(Math.round((x + 8000) / 5), Math.round((y + 10000) / 5)) * 0.12;
    C[k * 3] = LANDCOVER_LINEAR[v] * f; C[k * 3 + 1] = LANDCOVER_LINEAR[v + 1] * f; C[k * 3 + 2] = LANDCOVER_LINEAR[v + 2] * f;
    if (A) A.set(coverWeights(sv), k * 4);
  }
  const g = new THREE.BufferGeometry();
  if (G.shore) {
    // the shore of the realistic water (shore.js, pipeline/shores.py): the cells under DBT water are not drawn, the
    // cells the shoreline crosses are replaced by their triangles clipped exactly on the line
    const S0 = G.shore, idx = [], arrays = { position: Array.from(P), normal: Array.from(N), color: Array.from(C), aSurf: A ? Array.from(A) : null };
    const waterY = (w) => S0.z0 + (w - 1) / 100 - zref - 0.02;     // just under the water: no flicker on the line
    for (let r = 0; r < 50; r++) for (let c = 0; c < 50; c++) {
      const a = r * 51 + c, b = a + 1, d = a + 51, e = d + 1, k = r * 50 + c, st = S0.cells[k];
      if (st === 0) idx.push(a, b, d, b, e, d);
      else if (st === 2 && S0.clips.has(k)) appendClippedCell(arrays, idx, S0.clips.get(k), a, waterY);
    }
    const nv = arrays.position.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(arrays.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(arrays.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(arrays.color, 3));
    if (A) g.setAttribute('aSurf', new THREE.Float32BufferAttribute(arrays.aSurf, 4));
    g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  } else {
    const I = new Uint16Array(50 * 50 * 6); let n = 0;
    for (let r = 0; r < 50; r++) for (let c = 0; c < 50; c++) {
      const a = r * 51 + c, b = a + 1, d = a + 51, e = d + 1;
      I[n++] = a; I[n++] = b; I[n++] = d; I[n++] = b; I[n++] = e; I[n++] = d;
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
    if (A) g.setAttribute('aSurf', new THREE.BufferAttribute(A, 4));
  }
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, G.mask ? groundMaterialWithHoles(G.mask, holesOn, textured) : plainMaterial); m.receiveShadow = true; m.name = 'ground'; m.userData.grid = !G.shore;
  // WorldCover water (80) as a glossy surface 8 cm above the ground; with DBT water polygons only where they do not reach
  const W = [];
  for (let r = 0; r < 50; r++) for (let c = 0; c < 50; c++) {
    if (S[r * 50 + c] !== 80 || (G.vectorWater && !G.waterCells?.[r * 50 + c])) continue;
    const q = (rr, cc) => [G.x0 + cc * 5, z(rr, cc) - zref + 0.08, -(G.y0 + rr * 5)];
    W.push(...q(r, c), ...q(r, c + 1), ...q(r + 1, c), ...q(r, c + 1), ...q(r + 1, c + 1), ...q(r + 1, c));
  }
  if (W.length) {
    const gw = new THREE.BufferGeometry(); gw.setAttribute('position', new THREE.Float32BufferAttribute(W, 3)); gw.computeVertexNormals();
    const a = new THREE.Mesh(gw, waterMaterial(textured)); a.name = 'water'; a.receiveShadow = true; m.add(a);
  }
  return m;
}

// ------------------------------------------------------------------ the ground of the road belt's light layer
// A belt tile of the light layer (pipeline/belt_light.py: strade.json entries with «p») has its own 5 m land cover,
// water with its shore, and trails. Its ground is drawn as a comuni tile's (tileGround: the same colours, the same
// shore clipping), plus:
//   - the morph to what is drawn past the ring (far terrain or backdrop): from morph.z to morph.w metres from the
//     ring's centre (morph.xy) each vertex goes to the height, colour and normal of that surface at its place, so at
//     the ring's edge the tile IS the backdrop and no edge is seen when the backdrop takes over (geomorphing); the
//     same within 250 m of a tile the light layer does not cover (G.edge: past the province, the end of a zone), so
//     the 5 m ground never stands as a cliff over the backdrop there;
//   - the trails painted on the ground (trailTexture below): they follow it exactly, never float or sink;
//   - a skirt 30 m deep around the tile: no crack against a comuni tile or an old belt tile.
// tileGround is left as it was: the maps without the light layer draw exactly as before.
const TRAIL_LINEAR = new THREE.Color(0xa38d69);                       // light-brown dirt (sRGB → linear)
const SKIRT_DEPTH = 30;
const NO_MORPH = new THREE.Vector4(0, 0, 1e9, 2e9);
function lightGroundMaterial(MS, TR, holesOn, morph, textured) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  const U = { tex: { value: MS ? MS.tex : EMPTY_TEX }, bb: { value: MS ? MS.bb : new THREE.Vector4(0, 0, 0, 0) },
    trail: { value: TR ? TR.tex : EMPTY_TEX }, trailBB: { value: TR ? TR.bb : new THREE.Vector4(0, 0, 0, 0) } };
  m.addEventListener('dispose', () => { MS?.tex.dispose(); TR?.tex.dispose(); });   // the textures go with the tile
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { stradaM: U.tex, stradaBB: U.bb, stradaOn: holesOn, trailTex: U.trail, trailBB: U.trailBB, beltMorph: morph || { value: NO_MORPH } });
    addWorldXY(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float farY; attribute float farK; attribute vec3 farC; attribute vec3 farN; uniform vec4 beltMorph; varying float vBeltK;')
      .replace('void main() {', `void main() {
  float beltK; { vec4 wq = modelMatrix * vec4(position, 1.); beltK = max(farK, smoothstep(beltMorph.z, beltMorph.w, distance(vec2(wq.x, -wq.z), beltMorph.xy))); }
  vBeltK = beltK;`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = normalize(mix(objectNormal, farN, beltK));')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y = mix(transformed.y, farY, beltK);')
      .replace('#include <color_vertex>', '#include <color_vertex>\n#ifdef USE_COLOR\nvColor.rgb = mix(vColor.rgb, farC, beltK);\n#endif');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D stradaM; uniform vec4 stradaBB; uniform vec2 stradaOn; uniform sampler2D trailTex; uniform vec4 trailBB; varying float vBeltK;')
      .replace('void main() {', `void main() {
  if (stradaBB.z > stradaBB.x) { vec2 u = (vMondo - stradaBB.xy) / (stradaBB.zw - stradaBB.xy); if (u.x > 0. && u.y > 0. && u.x < 1. && u.y < 1.) {
    float mv = texture2D(stradaM, u).r; if ((mv > .75 && stradaOn.x > .5) || (mv > .25 && mv <= .75 && stradaOn.y > .5)) discard; } }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (trailBB.z > trailBB.x) { vec2 tu = (vMondo - trailBB.xy) / (trailBB.zw - trailBB.xy);
    if (tu.x > 0. && tu.y > 0. && tu.x < 1. && tu.y < 1.) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${TRAIL_LINEAR.r.toFixed(4)}, ${TRAIL_LINEAR.g.toFixed(4)}, ${TRAIL_LINEAR.b.toFixed(4)}), texture2D(trailTex, tu).r * (1. - vBeltK)); }`);
  };
  m.customProgramCacheKey = () => 'ground-light-belt';
  return textured ? texturize(m, 'ground') : m;
}

/** the ground of a light belt tile. G: as tileGround's, plus far(x, y) -> [height (scene y), r, g, b, nx, ny, nz] of what
 *  is drawn past the ring (TileSet.farSurface), edge(x, y) -> 0…1 | null (the morph near an uncovered tile),
 *  trails (trailTexture below) | null; S: 50×50 WorldCover
 *  classes (the tile's -suolo.bin); morph: { value: Vector4 } of the tile set (TileSet.update) */
export function lightGround(G, S, zref, holesOn, morph, textured = false) {
  const z = (r, c) => G.z0 + G.g[Math.min(50, Math.max(0, r)) * 51 + Math.min(50, Math.max(0, c))] / 100;
  const A = { position: [], normal: [], color: [], aSurf: textured ? [] : null, farY: [], farK: [], farC: [], farN: [] };
  for (let r = 0; r <= 50; r++) for (let c = 0; c <= 50; c++) {
    const x = G.x0 + c * 5, y = G.y0 + r * 5;
    A.position.push(x, z(r, c) - zref - 0.04, -y);
    const dzdx = (z(r, c + 1) - z(r, c - 1)) / ((Math.min(50, c + 1) - Math.max(0, c - 1)) * 5), dzdy = (z(r + 1, c) - z(r - 1, c)) / ((Math.min(50, r + 1) - Math.max(0, r - 1)) * 5);
    const L = Math.hypot(dzdx, 1, dzdy); A.normal.push(-dzdx / L, 1 / L, dzdy / L);
    const ck = Math.min(49, r) * 50 + Math.min(49, c);
    let sv = S[ck]; if (sv === 80 && G.vectorWater && !G.waterCells?.[ck]) sv = 30;   // vector shore: no blue steps
    const v = sv * 3, f = 0.92 + noise2(Math.round((x + 8000) / 5), Math.round((y + 10000) / 5)) * 0.12;
    A.color.push(LANDCOVER_LINEAR[v] * f, LANDCOVER_LINEAR[v + 1] * f, LANDCOVER_LINEAR[v + 2] * f);
    if (A.aSurf) A.aSurf.push(...coverWeights(sv));
    A.farK.push(G.edge ? G.edge(x, y) : 0);
    const F = G.far(x, y);                                     // nothing drawn there: the tile stays itself
    if (F) { A.farY.push(F[0]); A.farC.push(F[1], F[2], F[3]); A.farN.push(F[4], F[5], F[6]); }
    else { const o = A.position.length - 3, q = A.color.length - 3; A.farY.push(A.position[o + 1]); A.farC.push(A.color[q], A.color[q + 1], A.color[q + 2]); A.farN.push(-dzdx / L, 1 / L, dzdy / L); }
  }
  const idx = [], S0 = G.shore;
  const drawn = (k) => !S0 || S0.cells[k] === 0;
  if (S0) {
    // the shore of the realistic water (shore.js, pipeline/shores.py), as tileGround
    const waterY = (w) => S0.z0 + (w - 1) / 100 - zref - 0.02;
    for (let r = 0; r < 50; r++) for (let c = 0; c < 50; c++) {
      const a = r * 51 + c, b = a + 1, d = a + 51, e = d + 1, k = r * 50 + c, st = S0.cells[k];
      if (st === 0) idx.push(a, b, d, b, e, d);
      else if (st === 2 && S0.clips.has(k)) appendClippedCell(A, idx, S0.clips.get(k), a, waterY);
    }
  } else {
    for (let r = 0; r < 50; r++) for (let c = 0; c < 50; c++) { const a = r * 51 + c, b = a + 1, d = a + 51, e = d + 1; idx.push(a, b, d, b, e, d); }
  }
  // the skirt: each border segment of a drawn cell gets a wall SKIRT_DEPTH m down, seen from both sides
  const edge = [];
  for (let c = 0; c < 50; c++) { edge.push([c, c + 1, c]); edge.push([50 * 51 + c, 50 * 51 + c + 1, 49 * 50 + c]); }
  for (let r = 0; r < 50; r++) { edge.push([r * 51, (r + 1) * 51, r * 50]); edge.push([r * 51 + 50, (r + 1) * 51 + 50, r * 50 + 49]); }
  for (const [p, q, k] of edge) {
    if (!drawn(k)) continue;
    const base = A.position.length / 3;
    for (const n of [p, q]) {
      for (const [name, w] of [['position', 3], ['normal', 3], ['color', 3], ['aSurf', 4], ['farY', 1], ['farK', 1], ['farC', 3], ['farN', 3]]) {
        const X = A[name]; if (!X) continue;
        for (let j = 0; j < w; j++) X.push(X[n * w + j]);
      }
      A.position[A.position.length - 2] -= SKIRT_DEPTH; A.farY[A.farY.length - 1] -= SKIRT_DEPTH;
    }
    idx.push(p, base, q, q, base, base + 1, p, q, base, q, base + 1, base);
  }
  const g = new THREE.BufferGeometry(), nv = A.position.length / 3;
  g.setAttribute('position', new THREE.Float32BufferAttribute(A.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(A.normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(A.color, 3));
  if (A.aSurf) g.setAttribute('aSurf', new THREE.Float32BufferAttribute(A.aSurf, 4));
  g.setAttribute('farY', new THREE.Float32BufferAttribute(A.farY, 1)); g.setAttribute('farK', new THREE.Float32BufferAttribute(A.farK, 1));
  g.setAttribute('farC', new THREE.Float32BufferAttribute(A.farC, 3));
  g.setAttribute('farN', new THREE.Float32BufferAttribute(A.farN, 3));
  g.setIndex(new THREE.BufferAttribute(nv > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  g.computeBoundingSphere();
  // the morph moves the vertices up to the far surface: the bounding sphere and box must hold both
  const bs = g.boundingSphere; let lo = Infinity, hi = -Infinity; for (const v of A.farY) { if (v < lo) lo = v; if (v > hi) hi = v; }
  if (isFinite(lo)) { g.computeBoundingBox(); g.boundingBox.min.y = Math.min(g.boundingBox.min.y, lo); g.boundingBox.max.y = Math.max(g.boundingBox.max.y, hi); const cy = bs.center.y; bs.radius = Math.max(bs.radius, Math.hypot(bs.radius, Math.max(Math.abs(hi - cy), Math.abs(lo - cy)))); }
  const m = new THREE.Mesh(g, lightGroundMaterial(G.mask, G.trails, holesOn, morph, textured)); m.receiveShadow = true; m.name = 'ground'; m.userData.grid = !S0;
  // WorldCover water (80) as a glossy surface 8 cm above the ground, as tileGround
  const W = [];
  for (let r = 0; r < 50; r++) for (let c = 0; c < 50; c++) {
    if (S[r * 50 + c] !== 80 || (G.vectorWater && !G.waterCells?.[r * 50 + c])) continue;
    const q = (rr, cc) => [G.x0 + cc * 5, z(rr, cc) - zref + 0.08, -(G.y0 + rr * 5)];
    W.push(...q(r, c), ...q(r, c + 1), ...q(r + 1, c), ...q(r, c + 1), ...q(r + 1, c + 1), ...q(r + 1, c));
  }
  if (W.length) {
    const gw = new THREE.BufferGeometry(); gw.setAttribute('position', new THREE.Float32BufferAttribute(W, 3)); gw.computeVertexNormals();
    const a = new THREE.Mesh(gw, waterMaterial(textured)); a.name = 'water'; a.receiveShadow = true; m.add(a);
  }
  return m;
}

// ---- the light layer of the road belt (pipeline/belt_light.py, docs/TILES.md): the json's bytes and the trails painted on
// its ground (lightGround above).
const TRAIL_N = 256, TRAIL_SIDE = 250;
// trail kinds (belt_light.py TRAILS): width on the ground in metres; tracks wider, CAI paths a little more marked
const TRAIL_WIDTH = { p: 1.3, f: 1.3, b: 1.6, t: 2.6, s: 1.3, v: 1.0 };

/** bytes of a base64 string (the tile json's «suolo» and «acqua.dati»), in a buffer of their own */
export function fromBase64(s) {
  const b = atob(s), a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  return a;
}

/** the trails of a belt tile (json «sentieri»: [[kind, cai, [x, y, …] dm from the tile's corner]]) as coverage
 *  0…255 on a texture over the tile (texel ≈ 0.98 m, mipmapped: a trail fades out with distance as a real one does);
 *  bb: (x0, y0, x1, y1) world metres. null: no trail */
export function trailTexture(sentieri, x0, y0) {
  if (!sentieri?.length) return null;
  const A = new Uint8Array(TRAIL_N * TRAIL_N), k = TRAIL_N / TRAIL_SIDE;
  for (const [kind, cai, P] of sentieri) {
    const hw = ((TRAIL_WIDTH[kind] || 1.4) + (cai ? 0.4 : 0)) / 2 * k;    // half width in texels
    for (let q = 0; q + 3 < P.length; q += 2) {
      const ax = P[q] / 10 * k, ay = P[q + 1] / 10 * k, bx = P[q + 2] / 10 * k, by = P[q + 3] / 10 * k;
      const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9, R = hw + 1;
      const c0 = Math.max(0, Math.floor(Math.min(ax, bx) - R)), c1 = Math.min(TRAIL_N - 1, Math.ceil(Math.max(ax, bx) + R));
      const r0 = Math.max(0, Math.floor(Math.min(ay, by) - R)), r1 = Math.min(TRAIL_N - 1, Math.ceil(Math.max(ay, by) + R));
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
        const px = c + 0.5, py = r + 0.5, t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2));
        const d = Math.hypot(px - ax - t * dx, py - ay - t * dy), a = Math.max(0, Math.min(1, hw + 0.5 - d));
        const v = Math.round(a * 205), o = r * TRAIL_N + c;
        if (v > A[o]) A[o] = v;
      }
    }
  }
  const tex = new THREE.DataTexture(A, TRAIL_N, TRAIL_N, THREE.RedFormat, THREE.UnsignedByteType);
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping; tex.needsUpdate = true;
  return { tex, bb: new THREE.Vector4(x0, y0, x0 + TRAIL_SIDE, y0 + TRAIL_SIDE) };
}
