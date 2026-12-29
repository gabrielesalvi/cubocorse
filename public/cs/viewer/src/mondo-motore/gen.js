// Generatore procedurale di edifici: volume normalizzato (dati reali + stime dichiarate) → geometria three.js.
// Deterministico: stesso volume + stesso seed globale = stesso edificio. Nessuna dipendenza dal gioco.
import * as THREE from 'three';
import { compilaOverride } from './casa.js';
import { buildShopSheets } from './engine/shop-sheets.js';
import { surveyedWall } from './engine/surveyed-facades.js';
import { istanze } from './lod.js';
import { buildPezzi, espandiTuttoIntorno } from './pezzi.js';
import { generatedVolume } from './gen-building.js';
import { FarInst, farFacades, farShell } from './gen-far.js';
import { fotoMat } from './gen-materials.js';
import { INST, Inst, edgeOf, newBuf, obox, quad } from './gen-mesh.js';
import { cartello, pannello } from './gen-openings.js';
import { buildRicetta } from './gen-recipe.js';
// what the rest of the viewer and the engine take from the other parts
export { rng } from './gen-mesh.js';
export { openingParams, facadeRecords } from './gen-openings.js';
export { describeGenerated } from './gen-describe.js';
export { windowedBays } from './gen-building.js';
export { makeMaterials, onFotoCaricata } from './gen-materials.js';
export { buildRicetta } from './gen-recipe.js';
export { STILI } from './catalogo/stili/stili.js';

// ------------------------------------------------------------------ edificio
/** the description of a volume that comes with the map and not from a person: the recipe of its zone, or what a garage or
 *  a shed is (pipeline/minor_buildings.py); a surveyed profile wins over the second. As an entry of opz.override, or null */
export function siteRecipe(v) {
  const s = v._zona || (!v.survey && !v.passaggio && v.minore);
  return s ? { ricetta: { casa: s.casa, tipo: s.fonte }, zona: true } : null;
}
// opz: { seed, lod (0 estrusione, 1 volumi+tetti, 2 completo), densita, balconi, palette, override }
export function buildVolume(v, vid, S, opz, out, sk) {
  const ov = opz.override[v.id] || {};
  // a building of the generator edited by hand (casa.origine 'generatore'): the generator, with the description's openings
  const CG = opz.lod > 0 && ov.ricetta?.casa?.origine === 'generatore' ? ov.ricetta.casa : null;
  if (CG) return generatedVolume(v, vid, opz, out, sk, ov, CG, null);
  if (ov.ricetta && opz.lod > 0) {
    const info = buildRicetta(v, vid, opz, out, sk, ov.ricetta);
    // Supplement the original church model only while that same recipe is in use.
    if (opz.lod >= 2 && ['portal','aisle'].includes(v.survey?.profile) && ov.salvato === v._override?.salvato) {
      const ring = v.anelli[0];
      ring.forEach((p,i) => surveyedWall({ v, E:edgeOf(p,ring[(i+1)%ring.length]), i, out, vid,
        z:v.z-opz.zref, obox, quad, pannello, cartello }));
    }
    return info;
  }
  return generatedVolume(v, vid, opz, out, sk, ov, null, opz.traccia || null);
}

export function buildDistrict(data, sks, opz, mats) { const work = districtWork(data, sks, opz, mats); for (;;) { const { done, value } = work.next(); if (done) return value; } }
/** the same, stopping after every building (and before the meshes): whoever calls it decides how much to do in a frame.
 *  opz.far: only what shows from far (walls, roofs, the flat openings of farFacades): no small pieces, no shop signs */
export function* districtWork(data, sks, opz, mats) {
  const t0 = performance.now();
  if (opz.override) opz = { ...opz, override: compilaOverride(data.volumi, opz.override) };   // vocabolario da casa (casa.js) → ricetta
  const out = { muri: newBuf(), tetti: newBuf(), tettiPiani: newBuf(), finiture: newBuf(), foto: {} };
  out.entrances = [];
  if (typeof document !== 'undefined' && opz.lod >= 2 && !opz.far) out.shopPanels = [];
  if (opz.instanceTrim) Object.assign(out.finiture, { instances: opz.far ? new FarInst('trim') : new Inst(), ids: [] });
  for (const k of INST) out[k] = opz.far ? new FarInst(k) : new Inst();
  const info = [];
  for (let i = 0; i < data.volumi.length; i++) { info.push(buildVolume(data.volumi[i], i, null, opz, out, sks[i])); yield; }
  const group = new THREE.Group();
  let tris = out.shopPanels ? buildShopSheets(out.shopPanels,group) : 0;
  const shell = opz.far && (yield* farShell(out, mats)); if (shell) { group.add(shell); tris += shell.geometry.attributes.position.count / 3; }
  for (const k of opz.far ? [] : ['muri', 'tetti', 'tettiPiani', 'finiture']) {
    const B = out[k]; if (!B.p.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
    g.setAttribute('aWall', new THREE.Float32BufferAttribute(B.w, 2));
    g.setAttribute('vid', new THREE.Float32BufferAttribute(B.id, 1));
    const m = new THREE.Mesh(g, mats[k]); m.castShadow = m.receiveShadow = true; m.userData.pick = true;
    group.add(m); tris += B.p.length / 9;
  }
  for (const [url, B] of Object.entries(out.foto)) {        // una mesh per foto di facciata
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(B.w, 2));
    g.setAttribute('vid', new THREE.Float32BufferAttribute(B.id, 1));
    const m = new THREE.Mesh(g, fotoMat(url)); m.castShadow = m.receiveShadow = true; m.userData.pick = true; m.userData.foto = url;
    group.add(m); tris += B.p.length / 9;
  }
  // pezzi liberi delle ricette (viewer/pezzi.js): lesene, timpani, statue, cuspidi, monumenti…
  if (opz.lod > 0) {
    const lp = [];
    data.volumi.forEach((v, i) => { const R = opz.override?.[v.id]?.ricetta; if (R && Array.isArray(R.pezzi) && R.pezzi.length) lp.push({ v, vid: i, R: espandiTuttoIntorno(R, v) }); });
    const gp = lp.length ? buildPezzi(lp, opz) : null;
    if (gp) { for (const m of [...gp.children]) { group.add(m); tris += m.geometry.attributes.position.count / 3; } }
  }
  if (opz.instanceTrim) for (const m of yield* farFacades(out, mats)) { group.add(m); tris += m.geometry.index.count / 3; }
  const box = new THREE.BoxGeometry(1, 1, 1);
  let inst = 0;
  for (const k of (opz.far ? [] : opz.instanceTrim ? [...INST, 'trim'] : INST)) {
    const I = k === 'trim' ? out.finiture.instances : out[k]; if (!I.m.length) continue;
    const geo = k === 'comignoli' || k === 'trim' ? new THREE.BoxGeometry(1, 1, 1) : box;
    if (k === 'trim') {
      // BoxGeometry's last side is -Z (against the wall).
      geo.setIndex(Array.from(geo.index.array.subarray(0, 30)));
      geo.clearGroups();
    }
    const im = istanze(geo, mats[k], I.m.length);
    if (k === 'trim') im.userData.volumeIds = Uint32Array.from(out.finiture.ids);
    if (opz.instanceTrim && ['telai', 'ringhiere', 'trim'].includes(k)) im.userData.detailRange = k === 'trim' ? 100 : 82;
    const A = im.instanceMatrix.array, C = new Float32Array(I.m.length * 3);
    for (let j = 0, q = 0, c = 0; j < I.m.length; j++) {
      if (j % 16384 === 16383) yield;
      const e = I.m[j].elements, K = I.c[j];
      for (let n = 0; n < 16; n++) A[q++] = e[n];
      C[c++] = K.r; C[c++] = K.g; C[c++] = K.b;
    }
    im.instanceColor = new THREE.InstancedBufferAttribute(C, 3);
    im.castShadow = k !== 'vetri' && k !== 'vetrine'; im.receiveShadow = true;
    group.add(im); inst += I.m.length; tris += I.m.length * geo.index.count / 3;
  }
  return { group, info, entrances:out.entrances, stats: { ms: Math.round(performance.now() - t0), triangoli: Math.round(tris), istanze: inst, drawcall: group.children.length } };
}
