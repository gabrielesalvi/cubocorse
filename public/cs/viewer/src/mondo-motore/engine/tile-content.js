import { highRiseProfile } from './high-rise.js';
// What is built for one tile, apart from the ground (ground.js) and the modules reused as they are (gen.js buildings,
// strada.js road lines and signs, recinzioni.js fences, ferrovia.js railway, ponti.js bridges, auto.js parked cars,
// campi.js sport fields, agricoli.js fields): road surfaces and kerbs, areas, trees, roof skeletons, shops and stations
// found in the buildings. Copied from viewer/app.js («costruzione di un tassello», «tetti, quartiere, tasselli»).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, daOSM, riconosci, FILES } from './old.js';
import { libraryWorker, loadSkeleton } from './source.js';
import { waterMaterial } from './ground.js';
import { insideRing, blockPaving, deckShade, shadeVertices, splitWalls, laneProfile } from './streetscape.js';
import { islandMesh } from './roundabouts.js';
import { extraShop } from './shopfronts.js';
import { landmarkProfile, retireTintoretto } from './landmark-profiles.js';
import { campoProfile } from './campo-grande.js';
import { retailProfile } from './retail-park.js';
import { trioProfile } from './trio.js';
import { crystalProfile } from './crystal.js';
import { FINISH, PAVEMENT, partitionPavement } from './pavement.js';
import { texturize } from './surfaces.js';
import * as cache from './cache.js';

export function vnoise(x, y) {
  const h = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy);
  return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w;
}
export { insideRing } from './streetscape.js';

// ------------------------------------------------------------------ road surfaces
// sidewalk texture: 2×2 m = 16 courses of 12.5 cm, 25 cm blocks staggered by half; colour and bump
function pavingTexture() {
  const N = 1024, c = document.createElement('canvas'), b = document.createElement('canvas');
  c.width = c.height = b.width = b.height = N;
  const x = c.getContext('2d'), y = b.getContext('2d');
  const R = rng(77), px = N / 2;
  x.fillStyle = '#6f6a62'; x.fillRect(0, 0, N, N); y.fillStyle = '#000'; y.fillRect(0, 0, N, N);
  const lw = 0.25 * px, lh = 0.125 * px, f = 3;
  for (let r = 0; r < N / lh; r++) for (let k = -1; k < N / lw + 1; k++) {
    const x0 = k * lw + (r % 2) * lw / 2, y0 = r * lh;
    const t = 150 + R() * 26 | 0, w = R() < 0.06 ? 18 : 0;
    x.fillStyle = `rgb(${t - w},${t - 4 - w},${t - 11 - w})`; x.fillRect(x0 + f / 2, y0 + f / 2, lw - f, lh - f);
    for (let i = 0; i < 14; i++) { x.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.12)'; x.fillRect(x0 + R() * lw, y0 + R() * lh, 2, 2); }
    const e = 170 + R() * 60 | 0;
    y.fillStyle = `rgb(${e},${e},${e})`; y.fillRect(x0 + f / 2, y0 + f / 2, lw - f, lh - f);
    y.fillStyle = 'rgb(255,255,255)'; y.fillRect(x0 + f, y0 + f, lw - 2 * f, lh - 2 * f);
  }
  const tex = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: tex(c, true), bump: tex(b, false) };
}
let SIDEWALK = null;
const sidewalkMaterial = () => {
  if (SIDEWALK) return SIDEWALK;
  const P = pavingTexture();
  SIDEWALK = new THREE.MeshStandardMaterial({ map: P.map, bumpMap: P.bump, bumpScale: 2.5, roughness: 0.92, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  SIDEWALK.userData.shared = true;
  return SIDEWALK;
};
/** mesh of triangles in world coordinates (x y h, flat array) */
export function triangleMesh(a, zref, color, order, mat) {
  const P = new Float32Array(a.length);
  for (let i = 0; i < a.length; i += 3) { P[i] = a[i]; P[i + 1] = a[i + 2] - zref; P[i + 2] = -a[i + 1]; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.computeVertexNormals();
  if (mat?.map) {
    const UV = new Float32Array(a.length / 3 * 2), C = new Float32Array(a.length);
    for (let i = 0, j = 0; i < a.length; i += 3, j += 2) {
      UV[j] = a[i] / 2; UV[j + 1] = a[i + 1] / 2;
      const k = 0.92 + 0.16 * vnoise(a[i] / 11, a[i + 1] / 11);
      C[i] = C[i + 1] = C[i + 2] = k;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setAttribute('color', new THREE.BufferAttribute(C, 3));
  }
  const m = new THREE.Mesh(g, mat || new THREE.MeshStandardMaterial({ color, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -order, polygonOffsetUnits: -order * 4 }));
  m.receiveShadow = true; m.renderOrder = order;
  return m;
}
/** the road triangles of a tile: [carriageways, sidewalks, parking] */
export function roadSections(F, s) {
  const nC = s.carreggiate_tri * 9, nP = s.marciapiedi_tri * 9;
  return [F.subarray(0, nC), F.subarray(nC, nC + nP), F.subarray(nC + nP)];
}
function kerbs(td, g, zref, textured) {
  const L = td.cordoli || []; if (!L.length) return;
  const P = [];
  const quad = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (const { pts, lato } of L) {
    for (let i = 0; i + 1 < pts.length; i++) {
      const [x0, y0, z0] = pts[i], [x1, y1, z1] = pts[i + 1];
      const l = Math.hypot(x1 - x0, y1 - y0); if (l < 0.02) continue;
      const nx = -(y1 - y0) / l * lato, ny = (x1 - x0) / l * lato;       // towards the sidewalk
      const p = (x, y, z, o, dz) => [x + nx * o, z - zref + dz, -(y + ny * o)];
      const o0 = -0.03, o1 = 0.14;
      quad(p(x0, y0, z0, o0, 0.06), p(x1, y1, z1, o0, 0.06), p(x1, y1, z1, o0, 0.235), p(x0, y0, z0, o0, 0.235));
      quad(p(x0, y0, z0, o0, 0.235), p(x1, y1, z1, o0, 0.235), p(x1, y1, z1, o0 + 0.02, 0.255), p(x0, y0, z0, o0 + 0.02, 0.255));
      quad(p(x0, y0, z0, o0 + 0.02, 0.255), p(x1, y1, z1, o0 + 0.02, 0.255), p(x1, y1, z1, o1, 0.255), p(x0, y0, z0, o1, 0.255));
      quad(p(x0, y0, z0, o1, 0.255), p(x1, y1, z1, o1, 0.255), p(x1, y1, z1, o1, 0.18), p(x0, y0, z0, o1, 0.18));
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc9c5bc, roughness: 0.85, side: THREE.DoubleSide });
  const m = new THREE.Mesh(geo, textured ? texturize(mat, 'concrete') : mat);
  m.castShadow = m.receiveShadow = true; g.add(m);
}
// textured: one material per kind of road surface, shared by every tile (the same colours as the flat ones)
const ROAD_TEXTURED = {};
function roadMaterial(kind, color, order, shade, lane) {
  const key = kind + order + '-' + color + (shade ? '-shaded' : '') + (lane ? '-lane' : '');
  if (!ROAD_TEXTURED[key]) {
    const mat = new THREE.MeshStandardMaterial({ color, roughness: .95, vertexColors: !!shade,
      polygonOffset: kind !== 'retaining', polygonOffsetFactor: -order, polygonOffsetUnits: -order * 4 });
    if (lane) mat.defines = { LANE_PROFILE: 1 };
    texturize(mat, kind);
    mat.userData.shared = true;
    ROAD_TEXTURED[key] = mat;
  }
  return ROAD_TEXTURED[key];
}
export function roadSurfaces(t, g, zref, textured = false) {
  if (t.td.roundabouts?.length) g.add(islandMesh(t.td.roundabouts, zref, textured));
  const [c, m, s] = roadSections(t.roads, t.td.superfici);
  const shade = textured ? deckShade(t.td) : null;
  t.deckShade = shade;
  if (shade) for (const obj of g.children) if (obj.name === 'ground') shadeVertices(obj.geometry, shade, zref);
  function add(data, color, order, kind) {
    if (!data.length) return;
    const lane = textured && order === 3 && kind === 'asphalt' && laneProfile(data, t.td.linee);
    const mat = textured ? roadMaterial(kind, color, order, shade, lane) : kind === 'sidewalk' ? sidewalkMaterial() : undefined;
    const mesh = triangleMesh(data, zref, color, order, mat);
    if (lane) mesh.geometry.setAttribute('aLane', lane);
    if (order === 3) mesh.userData.strada = true;
    shadeVertices(mesh.geometry, shade, zref);
    g.add(mesh);
  }
  function finish(data, layer, order) {
    if (!layer) return data;
    const {plain, ...stone} = partitionPavement(data, layer, [t.m?.x0 ?? 0, t.m?.y0 ?? 0]);
    for (const [kind,faces] of Object.entries(stone)) add(faces, PAVEMENT[kind], order, FINISH[kind] || kind);
    return plain;
  }
  const surface = t.td.stone || (t.td.stoneRuns && {runs:t.td.stoneRuns});
  add(finish(c,surface,3), textured ? 0x474b50 : 0x55565a, 3, 'asphalt');
  for (const [kind,faces] of Object.entries(t.plazas || {})) add(faces,PAVEMENT[kind],2,kind);
  if (t.td.railDeckFaces?.length || t.apronWalls?.length) {
    // Match the exact outline of the fork, including the opening between
    // carriageways. Reverse winding for the concrete underside.
    const structure = [];
    for (const i of t.td.railDeckFaces || []) for (const j of [6, 3, 0]) {
      const k = 9*i + j;
      structure.push(c[k], c[k+1], c[k+2] - .95);
    }
    for (const line of t.td.railParapets || []) {
      // A low concrete safety barrier, battered at the base.
      const section = [[-.16, -.08], [-.16, .21], [-.09, .43], [-.09, .92],
                       [.09, .92], [.09, .43], [.16, .21], [.16, -.08]];
      let prev;
      for (let i = 0; i < line.length; i++) {
        const [x,y,z] = line[i], a = line[Math.max(0,i-1)], b = line[Math.min(i+1,line.length-1)];
        const dx = b[0]-a[0], dy = b[1]-a[1], length = Math.hypot(dx,dy) || 1;
        const row = section.map(([s,h]) => [x-s*dy/length, y+s*dx/length, z+h]);
        if (prev) for (let j = 1; j < row.length; j++) {
          structure.push(...prev[j-1], ...prev[j], ...row[j], ...prev[j-1], ...row[j], ...row[j-1]);
        }
        prev = row;
      }
    }
    add(structure, 0x85847e, 4, 'retaining');
  }
  const [parking, walls] = textured ? splitWalls(s) : [s, []];
  function paved(tris, color, order, kind, stone) {
    if (!textured || !t.td.paverAreas?.length) return add(tris, color, order, kind);
    const plain = [], blocks = [];
    for (let i=0; i<tris.length; i+=9) {
      const x=(tris[i]+tris[i+3]+tris[i+6])/3;
      const y=(tris[i+1]+tris[i+4]+tris[i+7])/3;
      const target = blockPaving(t.td,x,y) ? blocks : plain;
      for (let k=i;k<i+9;k++) target.push(tris[k]);
    }
    add(blocks, stone, order, 'pavers');
    add(plain, color, order, kind);
  }
  paved(finish(m,(surface?.walks || surface?.walkCut) && {materials:surface.walks || {}, cut:surface.walkCut},2), 0x86827a, 2, 'sidewalk', 0x7d7469);
  paved(parking, 0x777674, 4, 'asphalt', 0xa59c8d);
  if (t.apronWalls?.length) {
    const all=new Float32Array(walls.length+t.apronWalls.length);
    all.set(walls); all.set(t.apronWalls,walls.length);
    add(all,0x93928b,4,'retaining');
  } else add(walls, 0x93928b, 4, 'retaining');
  kerbs(t.td, g, zref, textured);
}

// ------------------------------------------------------------------ areas (gardens, yards, lawns, water…)
const AREA_COLOURS = { sterrato: [0x9b9079, 0.07], giardino: [0x5c7a3c, 0.10], cortile: [0x928b7f, 0.05], prato: [0x748f48, 0.08], orto: [0x7d6c4a, 0.10], frutteto: [0x78984c, 0.08], vigneto: [0x8c8a58, 0.08], capezzagna: [0x9a8a6c, 0.06],
  massicciata: [0x6e665d, 0.14], banchina: [0x6f6862, 0.04], bordo_banchina: [0xb9b6ae, 0.03], tattile: [0xd6ab2b, 0.03] };
// textured: the kind of surface of each class of area, and one shared material per class
const AREA_SURFACE = { sterrato: 'gravel', giardino: 'grass', cortile: 'paved', prato: 'grass', orto: 'soil', frutteto: 'grass', vigneto: 'soil', capezzagna: 'soil',
  massicciata: 'gravel', banchina: 'sidewalk', bordo_banchina: 'concrete', tattile: 'concrete' };
const AREA_TEXTURED = {};
function areaMaterial(cls) {
  return (AREA_TEXTURED[cls] ||= Object.assign(texturize(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), AREA_SURFACE[cls] || 'grass'), { userData: { shared: true } }));
}
export function areaSurfaces(t, g, zref, textured = false) {
  if (!t.areas) return;
  let off = 0;
  const base = new THREE.Color(), c = new THREE.Color();
  for (const [cls, n] of t.td.aree_tri) {
    if (!n) continue;
    const a = t.areas.subarray(off * 9, (off + n) * 9); off += n;
    if (cls === 'acqua') {                               // lakes and rivers (DBT SP_ACQ): glossy, shore at 1 m
      const P = new Float32Array(a.length);
      for (let i = 0; i < a.length; i += 3) { P[i] = a[i]; P[i + 1] = a[i + 2] - zref; P[i + 2] = -a[i + 1]; }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(P, 3)); gg.computeVertexNormals();
      const m = new THREE.Mesh(gg, waterMaterial(textured)); m.receiveShadow = true; m.name = 'water'; m.userData.area = cls; g.add(m);
      continue;
    }
    const P = new Float32Array(a.length), C = new Float32Array(a.length);
    const [hex, amp] = AREA_COLOURS[cls] || [0x86a052, 0.08];
    base.set(hex);
    for (let i = 0; i < a.length; i += 3) {
      const x = a[i], y = a[i + 1];
      P[i] = x; P[i + 1] = a[i + 2] - zref; P[i + 2] = -y;
      let k = 1 + amp * ((vnoise(x / 9, y / 9) - 0.5) * 1.6 + (vnoise(x / 2.3, y / 2.3) - 0.5) * 0.8);
      if (cls === 'orto' || cls === 'vigneto') k *= 1 + 0.12 * Math.sign(Math.sin((x * 0.6 + y * 0.8) * 2.4));
      c.copy(base).multiplyScalar(k);
      C[i] = c.r; C[i + 1] = c.g; C[i + 2] = c.b;
    }
    const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(P, 3)); gg.setAttribute('color', new THREE.BufferAttribute(C, 3)); gg.computeVertexNormals();
    const m = new THREE.Mesh(gg, textured ? areaMaterial(cls) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }));
    m.receiveShadow = true; m.renderOrder = 1; m.userData.area = cls; g.add(m);
  }
}

// ------------------------------------------------------------------ trees
let SPECIES = null;
function species() {
  if (SPECIES) return SPECIES;
  const cloud = (n, seed, sy = 1, irr = 0.25, det = 1) => {
    const r2 = rng(seed), parts = [];
    for (let i = 0; i < n; i++) {
      const g = new THREE.IcosahedronGeometry(1, det);
      const a = r2() * Math.PI * 2, el = (r2() - 0.35) * 1.2, d = i === 0 ? 0 : 0.35 + r2() * irr;
      const s = i === 0 ? 0.62 : (0.3 + r2() * 0.2) * (n > 8 ? 0.95 : 1.15);
      g.scale(s, s * (0.85 + r2() * 0.3), s);
      g.translate(Math.cos(a) * d, Math.sin(el) * d * 0.8, Math.sin(a) * d);
      parts.push(g.toNonIndexed());
    }
    const g = mergeGeometries(parts);
    const Pp = g.attributes.position;                 // «leafy» surface: every vertex pushed in or out by a positional noise
    for (let i = 0; i < Pp.count; i++) {
      const x = Pp.getX(i), y = Pp.getY(i), z = Pp.getZ(i);
      const hsh = Math.sin(Math.round(x * 40) * 12.9898 + Math.round(y * 40) * 78.233 + Math.round(z * 40) * 37.719) * 43758.5453;
      const k = 1 + ((hsh - Math.floor(hsh)) - 0.5) * 0.16;
      Pp.setXYZ(i, x * k, y * k, z * k);
    }
    g.scale(1, sy, 1);
    const P = g.attributes.position, C = new Float32Array(P.count * 3);   // self shadow: darker below, lighter tips
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), y = P.getY(i) / sy, z = P.getZ(i), rr = Math.hypot(x, y, z);
      const k = Math.max(0.45, Math.min(1.12, 0.78 + y * 0.28 + (rr - 0.7) * 0.35 + (r2() - 0.5) * 0.12));
      C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = k;
    }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.computeVertexNormals();
    return g;
  };
  const shade = (g) => { const P = g.attributes.position, C = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { const k = 0.6 + Math.max(0, Math.min(1, P.getY(i))) * 0.5; C[i * 3] = C[i * 3 + 1] = C[i * 3 + 2] = k; }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); return g; };
  const cone = new THREE.ConeGeometry(1, 1, 9, 3).toNonIndexed(); cone.translate(0, 0.5, 0);
  const cone2 = new THREE.ConeGeometry(0.75, 0.6, 9, 1).toNonIndexed(); cone2.translate(0, 0.62, 0);
  const conifer = shade(mergeGeometries([cone, cone2]));
  const cypress = new THREE.ConeGeometry(1, 1, 8, 2).toNonIndexed(); cypress.translate(0, 0.5, 0); shade(cypress);
  const umbrella = cloud(6, 5, 0.42, 0.45);
  // from far (lod.js) the crown becomes the light one: the first 4 balls, rough icosahedra
  const light = (n, seed, sy, irr = 0.25) => cloud(Math.min(n, 4), seed, sy, irr, 0);
  const T = [
    { g: cloud(12, 1, 1.12), low: light(12, 1, 1.12), f: 1.12, hue: [0.27, 0.04], sat: 0.5, lum: 0.15, trunk: 0.3 },     // 0 lime
    { g: cloud(12, 2, 0.82, 0.45), low: light(12, 2, 0.82, 0.45), f: 0.82, hue: [0.25, 0.05], sat: 0.46, lum: 0.19, trunk: 0.35 }, // 1 plane
    { g: conifer, base: true, hue: [0.37, 0.04], sat: 0.3, lum: 0.16 },                // 2 conifer
    { g: cypress, base: true, hue: [0.34, 0.03], sat: 0.28, lum: 0.14 },               // 3 cypress
    { g: cloud(9, 4, 2.5, 0.15), low: light(9, 4, 2.5, 0.15), f: 2.5, hue: [0.22, 0.04], sat: 0.48, lum: 0.21, trunk: 0.12 }, // 4 poplar
    { g: umbrella, low: light(6, 5, 0.42, 0.45), f: 0.42, hue: [0.28, 0.04], sat: 0.3, lum: 0.2, umbrella: true },            // 5 stone pine
    { g: cloud(9, 6, 0.78, 0.3), low: light(9, 6, 0.78, 0.3), f: 0.78, hue: [0.21, 0.05], sat: 0.55, lum: 0.24, trunk: 2.2 },   // 6 globe
    { g: cloud(8, 7, 1.35, 0.22), low: light(8, 7, 1.35, 0.22), f: 1.35, hue: [0.24, 0.05], sat: 0.5, lum: 0.2, trunk: 2.0 }, // 7 avenue
    { g: cloud(10, 8, 0.72, 0.55), low: light(10, 8, 0.72, 0.55), f: 0.72, hue: [0.2, 0.04], sat: 0.17, lum: 0.32, trunk: 1.1, olive: true }, // 8 olive
  ];
  for (const D of T) {                               // the light crown brought to the size of the full one
    if (!D.low) continue;
    D.g.computeBoundingBox(); D.low.computeBoundingBox();
    const a = D.g.boundingBox, b = D.low.boundingBox, sa = a.getSize(new THREE.Vector3()), sb = b.getSize(new THREE.Vector3());
    const cb = b.getCenter(new THREE.Vector3()), ca = a.getCenter(new THREE.Vector3());
    D.low.translate(-cb.x, -cb.y, -cb.z); D.low.scale(sa.x / sb.x * 0.96, sa.y / sb.y * 0.96, sa.z / sb.z * 0.96); D.low.translate(ca.x, ca.y, ca.z);
    D.low.computeVertexNormals();
  }
  const trunkG = new THREE.CylinderGeometry(0.14, 0.22, 1, 6);
  const t1 = new THREE.CylinderGeometry(0.1, 0.17, 1, 6).toNonIndexed(); t1.translate(0, 0.5, 0); t1.rotateZ(0.32);
  const t2 = new THREE.CylinderGeometry(0.09, 0.15, 1, 6).toNonIndexed(); t2.translate(0, 0.5, 0); t2.rotateZ(-0.28); t2.rotateY(0.6);
  const trunkOlive = mergeGeometries([t1, t2]); trunkOlive.translate(0, -0.5, 0);
  const trunkM = new THREE.MeshStandardMaterial({ color: 0x5a4632, roughness: 1 });
  const trunkMOlive = new THREE.MeshStandardMaterial({ color: 0x6d6658, roughness: 1 });
  trunkG.userData.condivisa = trunkOlive.userData.condivisa = true; trunkM.userData.shared = trunkMOlive.userData.shared = true;
  for (const D of T) { D.g.userData.condivisa = true; if (D.low) D.low.userData.condivisa = true; }
  return (SPECIES = { T, trunkG, trunkOlive, trunkM, trunkMOlive });
}
/** trees of a tile: [x, y, z, crown radius, height, species] */
export function trees(list, g, terrain, zref) {
  const { T, trunkG, trunkOlive, trunkM, trunkMOlive } = species();
  const R = rng(11);
  const per = T.map(() => []);
  list.forEach((a) => per[a[5] ?? 0]?.push(a));
  const M = new THREE.Matrix4(), c = new THREE.Color(), Rot = new THREE.Matrix4();
  per.forEach((list, kind) => {
    if (!list.length) return;
    const D = T[kind];
    const trunk = new THREE.InstancedMesh(D.olive ? trunkOlive : trunkG, D.olive ? trunkMOlive : trunkM, list.length);
    const crown = new THREE.InstancedMesh(D.g, new THREE.MeshStandardMaterial({ roughness: 0.95, flatShading: true, vertexColors: true }), list.length);
    list.forEach(([x, y, _z, rr, hh], k) => {
      const z = terrain(x, y) - zref, r = rr || 2, h = Math.max(hh || 6, 2.5), j = 0.92 + R() * 0.16;
      let tr, sy, cc;                             // trunk height, half crown height, crown centre
      if (D.base) { tr = kind === 3 ? 0.5 : Math.min(1.6, h * 0.12); sy = h - tr; cc = z + tr; }
      else if (D.umbrella) { sy = r * 0.42; tr = Math.max(2.5, h - sy * 1.6); cc = z + tr + sy * 0.5; }
      else if (D.trunk >= 1) {
        const syN = r * D.f * j;
        tr = Math.min(D.trunk, Math.max(0.8, h - syN * 1.9)); sy = Math.min(syN, Math.max(0.6, (h - tr) / 1.9)); cc = z + tr + sy * 0.95;
      } else { sy = Math.max(r * 0.8, (h * 0.72) / 2) * j; tr = Math.max(1.4, h - sy * 2); cc = z + tr + sy; }
      const ts = D.olive ? 1 : Math.min(1.2, 0.5 + r / 4) * (kind === 3 ? 0.6 : 1);
      if (D.olive) { M.makeScale(1, tr + sy * 0.4, 1); M.premultiply(Rot.makeRotationY(R() * 6.28)); M.setPosition(x, z + (tr + sy * 0.4) / 2, -y); }
      else { M.makeScale(ts, tr + (D.base ? 0 : sy * 0.6), ts); M.setPosition(x, z + (tr + (D.base ? 0 : sy * 0.6)) / 2, -y); }
      trunk.setMatrixAt(k, M);
      M.makeScale(r * j, D.base ? sy : sy / D.f, r * (0.92 + R() * 0.16));
      M.premultiply(Rot.makeRotationY(R() * 6.28)); M.setPosition(x, cc, -y); crown.setMatrixAt(k, M);
      crown.setColorAt(k, c.setHSL(D.hue[0] + (R() - 0.5) * D.hue[1], D.sat + (R() - 0.5) * 0.1, D.lum + (R() - 0.5) * 0.06));
    });
    trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true; crown.userData.chioma = true;   // the crown stays from far
    if (D.low) { crown.userData.lontano = D.low; crown.userData.cambio = 95; }
    trunk.userData.trunk = true; trunk.userData.maxGuida = 450;
    g.add(trunk, crown);
  });
}

// ------------------------------------------------------------------ buildings: data added on load
/** zmin, area and highest ground along each edge of every volume */
export function prepareVolumes(td, terrain) {
  retireTintoretto(td);
  for (const v of td.volumi) {
    const profile = !v.survey && !v._override && !v._zona && (trioProfile(v) || crystalProfile(v) || landmarkProfile(v) || campoProfile(v) || retailProfile(v) || highRiseProfile(v));
    if (profile && profile.role !== 'retired') {
      v.survey = profile;
      if (profile.profile === 'trio' || profile.profile === 'crystal' || profile.profile === 'landmark' || profile.profile === 'high-rise') {
        v.h = profile.height;
        v.piani = profile.floors;
        v.tetto = 'piano';
      }
      if (profile.profile === 'campo-grande') {
        v.piani = profile.floors;
        v.tetto = 'piano';
      }
      if (profile.role === 'mall' && v.mall && v.h <= 1.1) {
        v.h = v.mall.height;
        v.piani = v.mall.floors;
        v.tetto = 'piano';
        if (v.mall.deck && v.mall.supports?.length) {
          profile.garage = v.mall.supports;
          v.z = v.mall.deck;
          v.sospeso = true;
        }
      }
    }
    const r = v.anelli[0];
    v.zmin = Math.min(...r.map(p => terrain(p[0], p[1])), v.z);
    let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; }
    v.area = Math.abs(a) / 2;
    v.zedge = r.map((p, i) => { const q = r[(i + 1) % r.length]; let m = -1e9; for (let s = 0; s <= 4; s++) m = Math.max(m, terrain(p[0] + (q[0] - p[0]) * s / 4, p[1] + (q[1] - p[1]) * s / 4)); return m; });
  }
}
function volumeAt(td, p, tol = 4) {
  let best = null, bd = tol;
  for (const v of td.volumi) {
    const r = v.anelli[0];
    if (insideRing(p[0], p[1], r)) return v;
    for (let i = 0; i < r.length; i++) {
      const a = r[i], b = r[(i + 1) % r.length], ex = b[0] - a[0], ey = b[1] - a[1], L2 = ex * ex + ey * ey || 1;
      const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / L2)), d = Math.hypot(p[0] - a[0] - t * ex, p[1] - a[1] - t * ey);
      if (d < bd) { bd = d; best = v; }
    }
  }
  return best;
}
/** typical shops and stations: the OSM places (mondo.json «luoghi») inside a building become its activities */
export function annotateActivities(td, places, comuneName) {
  const byId = new Map(td.volumi.map((v) => [v.id, v]));
  for (const l of places) {
    const v = (l.vol && byId.get(l.vol)) || volumeAt(td, l.p); if (!v) continue;
    if (l.cat === 'train_station' || /^stazione( ferroviaria| fs| di |$)/i.test(l.nome)) { v.stazione ||= { nome: /^stazione( ferroviaria)?$/i.test(l.nome) ? comuneName(l.p) : l.nome.replace(/^stazione( ferroviaria)?( di)? /i, '') }; continue; }
    if (['retail-park','campo-grande','trio','crystal','landmark','arcade','parking-deck'].includes(v.survey?.profile) || v.survey?.business) continue;
    if (['public','police','museum','social_facility','social_centre','industrial','church','school','hospital'].includes(l.cat)) continue;
    const r = riconosci(l.nome), d = daOSM({ amenity: l.cat, shop: l.cat });
    const kind = r && (!d || d === 'ristorante' || d === 'bar' || d === 'alimentari') ? r : (d || r || (extraShop(l.cat) ? 'alimentari' : null));
    if (kind && !v.attivita?.some(a => a.nome === l.nome)) (v.attivita ||= []).push({ tipo: kind, cat: l.cat, nome: l.nome, p: l.p });
  }
  for (const v of td.volumi) if (v.tag_osm?.building === 'train_station' && !v.stazione) { const c = v.anelli[0][0]; v.stazione = { nome: v.tag_osm.name?.replace(/^stazione( di)? /i, '') || comuneName(c) }; }
}

// ------------------------------------------------------------------ roof skeletons (pitched roofs)
// CGAL in WebAssembly, in a worker (../scheletri-worker.js); the result of each tile stays in the cache. The skeleton
// runs out of memory when a courtyard touches the outer ring: courtyard vertices closer than 15 cm to it move 20 cm in.
export const SKELETON_VERSION = '#falde1';      // same suffix as app.js: the two pages share the cached roofs
function ringsForSkeleton(rings) {
  if (rings.length < 2) return rings;
  const outer = rings[0];
  const dSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1e-12; const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const dRing = (p, r) => { let m = Infinity; for (let i = 0; i < r.length; i++) m = Math.min(m, dSeg(p, r[i], r[(i + 1) % r.length])); return m; };
  return [outer, ...rings.slice(1).map((h) => {
    const cx = h.reduce((s, p) => s + p[0], 0) / h.length, cy = h.reduce((s, p) => s + p[1], 0) / h.length;
    return h.map((p) => {
      if (dRing(p, outer) >= 0.15) return p;
      const dx = cx - p[0], dy = cy - p[1], L = Math.hypot(dx, dy) || 1;
      return [p[0] + dx / L * 0.2, p[1] + dy / L * 0.2];
    });
  })];
}
// One queue for all the pieces of building work, whatever tile they are of: in a frame they go one after the other until
// `share` milliseconds are spent, the rest waits for the next. Four tiles at once each took their own 7 ms in the same
// frame, 28 in all, and a flight dropped to 25 pictures a second (23/12).
export const frameWork = { share: 20, smooth: false };   // ms in a frame at most; smooth: only what the drawing leaves free (tileset.js update(): while one moves)
const FRAME = 13, LEAST = 2;                      // ms: of the 16.7 of a picture, drawing and building work together; what is always given, or nothing would ever load
const turns = []; let turning = false, channel = null, passed = null, last = 0, pace = 16;
const letRun = () => new Promise((ok) => {        // until what was just woken has run (a timeout would wait 4 ms each)
  if (!channel) { channel = new MessageChannel(); channel.port1.onmessage = () => passed(); }
  passed = ok; channel.port2.postMessage(0);
});
function nextTurn() {                             // the most urgent first, among equals who waits longest
  let best = 0, least = Infinity;
  turns.forEach(({ rank }, i) => { const r = rank ? rank() : 0; if (r < least) { least = r; best = i; } });
  return turns.splice(best, 1)[0].go;
}
async function serveTurns(begun) {
  const t0 = performance.now(), took = last ? t0 - last : 16; last = t0;      // the picture before; the first after a rest of the queue says nothing
  pace += (took - pace) * 0.1;                    // how long the pictures are here, one stop aside
  // on a slow computer a picture is long: a part of it at least, or the map would never load
  const given = frameWork.smooth ? Math.max(LEAST, pace > 22 ? Math.min(pace, 200) * 0.12 : 0, Math.min(frameWork.share, FRAME - (t0 - begun))) : Math.max(frameWork.share, Math.min(pace, 1000) * 0.4);
  do { nextTurn()(); await letRun(); } while (turns.length && performance.now() - t0 < given);
  if (turns.length) nextFrame(); else { turning = false; channel.port1.close(); channel = null; }
}
const nextFrame = () => requestAnimationFrame((begun = performance.now()) => setTimeout(serveTurns, 0, begun));      // begun: when the picture began, before it was drawn
/** a piece of building work waits here for its turn, after the next picture. rank(): how urgent it is when the turn is given, 0 first */
export const pause = (rank = null) => new Promise((go) => { turns.push({ go, rank }); if (!turning) { turning = true; last = 0; nextFrame(); } });
const roofFailed = (v) => { v.tetto = 'piano'; v.provenienza.tetto += ' (skeleton fallito → piano)'; };
let skeletonReady = null;
function skeletonHere(v) {
  if (v.tetto !== 'falde') return null;
  try { const r = SkeletonBuilder.buildFromPolygon(ringsForSkeleton(v.anelli).map(r => [...r, r[0]])); if (r && r.polygons.length) return r; } catch { /* fall back */ }
  roofFailed(v); return null;
}
async function skeletonsHere(td) {            // fallback without the worker, in pieces of ~10 ms
  skeletonReady ||= loadSkeleton().then(() => SkeletonBuilder.init()).catch((e) => { skeletonReady = null; throw e; });      // a failure is not kept: the connection comes back
  await skeletonReady;
  const out = []; let t0 = performance.now();
  for (const v of td.volumi) { out.push(skeletonHere(v)); if (performance.now() - t0 > 10) { await pause(); t0 = performance.now(); } }
  return out;
}
// up to three workers: a tile of an old centre has hundreds of roofs, seconds of work, and the next tiles waited in line
const W = { pool: [], id: 0, most: Math.max(1, Math.min(3, (globalThis.navigator?.hardwareConcurrency || 4) >> 1)), ok: typeof Worker !== 'undefined', rest: 0 };      // rest: until when the page does without them, after a failure
function roofWorker() {
  const R = { w: libraryWorker(FILES.roofsWorker), jobs: 0, waiting: new Map() }; W.pool.push(R);
  R.w.onmessage = (e) => { const f = R.waiting.get(e.data.id); R.waiting.delete(e.data.id); f?.ok(e.data.buf); if (!W.pool.includes(R) && !R.waiting.size) R.w.terminate(); };
  R.w.onerror = (e) => { W.pool = W.pool.filter((x) => x !== R); for (const f of R.waiting.values()) f.no(e); R.waiting.clear(); };
  return R;
}
function inWorker(rings) {
  let R = [...W.pool].sort((a, b) => a.waiting.size - b.waiting.size)[0];
  if (R?.jobs > 60) {                        // a fresh worker now and then: the WASM memory lost in std::bad_alloc comes back
    W.pool = W.pool.filter((x) => x !== R); if (!R.waiting.size) R.w.terminate(); R = null;
  }
  if (!R || (R.waiting.size && W.pool.length < W.most)) R = roofWorker();
  R.jobs++; const id = ++W.id; return new Promise((ok, no) => { R.waiting.set(id, { ok, no }); R.w.postMessage({ id, anelli: rings }); });
}
function decodeSkeletons(buf, td) {
  const F = new Float32Array(buf), out = [];
  let p = 1;
  for (let i = 0; i < F[0]; i++) {
    const nv = F[p++], v = td.volumi[i];
    if (nv < 0) { if (v?.tetto === 'falde') roofFailed(v); out.push(null); continue; }
    const vertices = new Array(nv);
    for (let k = 0; k < nv; k++, p += 3) vertices[k] = [F[p], F[p + 1], F[p + 2]];
    const np = F[p++], polygons = new Array(np);
    for (let k = 0; k < np; k++) { const n = F[p++]; polygons[k] = Array.from(F.subarray(p, p + n)); p += n; }
    out.push({ vertices, polygons });
  }
  return out;
}
/** the roof skeletons of a tile (one per volume, null where the roof is flat); url: the cache key of the tile json */
export async function tileSkeletons(td, url) {
  // The survey has retired indices from the old slab inventory.
  if (td.volumi.length && W.ok && performance.now() >= W.rest && !td.forecourt?.retire && !td.retiredTower) {
    try {
      let buf = await cache.readComputed(url);
      if (!buf) {
        buf = await inWorker(td.volumi.map((v) => (v.tetto === 'falde' ? ringsForSkeleton(v.anelli).map((r) => [...r, r[0]]) : null)));
        cache.writeComputed(url, buf);
      }
      return decodeSkeletons(buf, td);
    } catch (e) { console.warn('roof skeletons in the worker', e); W.rest = performance.now() + 10000; }
  }
  return skeletonsHere(td);
}

// ------------------------------------------------------------------ small details, switched off from far
// Windows, shutters, railings, fences, signs, lamps, parked cars: instances, tens of draw calls per tile. Beyond
// DETAIL metres from the camera they are switched off. They go into a group «details» inside the group that held them.
export const DETAIL = 245, DETAIL_MOVING = 155;
// Lamp posts, parked cars, fences, poles are metres long and few: a tile's appeared all at once at 155 m, twenty pixels high,
// under the eyes of who drove (owner, 23/12). They have a group of their own, on as far as the complete tiles go.
export const DETAIL_LARGE = 400, LARGE = 3;       // metres: how far, the longest side that makes a thing large
function isLarge(o) {
  const im = o.isInstancedMesh ? o : o.children.find((c) => c.isInstancedMesh); if (!im?.count) return false;
  if (/^boundary/.test(im.name)) return true;
  if (!im.geometry.boundingBox) im.geometry.computeBoundingBox();
  const s = im.geometry.boundingBox.getSize(new THREE.Vector3()), a = im.instanceMatrix.array, n = Math.min(im.count, 24); let sum = 0;
  for (let k = 0; k < n; k++) { const b = k * 16; sum += Math.max(s.x * Math.hypot(a[b], a[b + 1], a[b + 2]), s.y * Math.hypot(a[b + 4], a[b + 5], a[b + 6]), s.z * Math.hypot(a[b + 8], a[b + 9], a[b + 10])); }
  return sum / n >= LARGE;
}
export function gatherDetails(t) {
  t.details = [];
  for (const gr of [t.g, ...t.g.children]) {
    if (!gr.isGroup || gr.userData.dettagli) continue;
    const facades = gr.userData.livello === 'buildings', groups = [false, true].map((large) => gr.children.find((c) => c.userData.dettagli && !!c.userData.large === large));
    // also the copies lod.js made of such a mesh (in car): made before the gathering (a tile built in steps meets the
    // scan of lod.js half way) they stayed outside, always on, millions of triangles in the old centre of Brescia
    const move = gr.children.filter((o) => (o.isInstancedMesh && !o.userData.chioma && !o.userData.trunk) || o.userData.copie === true);
    for (const o of move) {
      // Dense facade details are subdivided by lod.js. Use their cell distance,
      // not the distance to the nearest corner of a 250 m tile.
      if (o.isInstancedMesh && o.count > 4000) o.userData.detailRange ??= 115;
      // fences and hedges of a tile: in cells too, as far as they were seen whole
      else if (o.isInstancedMesh && o.count > 1000 && /^boundary/.test(o.name)) o.userData.detailRange ??= 400;
      const large = !facades && isLarge(o);       // a balcony is long too: from far the walls have their own (gen.js farFacades)
      if (!groups[+large]) { const g = groups[+large] = new THREE.Group(); g.name = large ? 'large details' : 'details'; Object.assign(g.userData, { dettagli: true, large }); gr.add(g); }
      groups[+large].add(o);
    }
    for (const g of groups) if (g) { g.visible = t.detailsOn?.[+!!g.userData.large] !== false; t.details.push(g); }
  }
}
