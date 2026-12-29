// Edifici della mappa di Mondo (claw04) in stile gioco (23-12-2026, Roncadelle di prova: circuito.citta_mondo.stile = 'gioco').
// Forme dal motore di Mondo (tetti, piani, balconi, negozi, insegne), come in edifici-mondo.js; ma tinte piatte a facce nette come i
// landmark e la città di oggi: niente foto di facciata, trame, riflessi, sporco sui muri. Ogni edificio tiene i colori che ha già
// nella Roncadelle attuale (stileEdificio di citta.js, dallo stesso codice). Senza map server → null: disegna edificiCitta.
import * as THREE from 'three';
import { motore, dettagliARiquadri } from './edifici-mondo.js';
import { stileEdificio, nucleoStorico } from './citta.js';
import { pip } from './landmark.js';

const PIATTI = ['muri', 'tetti', 'tettiPiani', 'finiture'];
const TINTA = { vetri: '#2f353b', vetrine: '#33485a', vetroRing: '#9fb9c6' };   // come T in gioco-attrezzi.js
const FINO = 320;                                                    // m: finestre accese più lontano che in Mondo (qui costano meno)
const FINESTRE = new Set(['vetri', 'vetrine', 'persiane', 'porte', 'insegne', 'tende', 'solette', 'parapetti', 'vetroRing', 'comignoli']);
const COPPI = ['#b4644a', '#a85d45', '#bd6f52', '#9e5844', '#b76a4e'];   // come citta.js
let materiali = null;

function tinte() {
  if (materiali) return materiali;
  const m = {}, L = (o = {}) => new THREE.MeshLambertMaterial({ flatShading: true, ...o });
  for (const k of PIATTI) m[k] = L({ vertexColors: true, side: k === 'muri' ? THREE.FrontSide : THREE.DoubleSide });
  for (const k of ['trim', 'vetri', 'vetrine', 'telai', 'persiane', 'porte', 'insegne', 'tende', 'solette', 'ringhiere', 'parapetti', 'vetroRing', 'comignoli']) m[k] = L(k === 'tende' ? { side: THREE.DoubleSide } : {});
  for (const x of Object.values(m)) x.userData.shared = true;
  return (materiali = m);
}

/** colore per volume (attributo vid) su una mesh del motore */
function ridipingi(m, colore) {
  const c = m.geometry.attributes.color, v = m.geometry.attributes.vid, k = new THREE.Color(); let u = -1;
  for (let i = 0; i < c.count; i++) { const id = v.getX(i); if (id !== u) { u = id; k.set(colore(id)); } c.setXYZ(i, k.r, k.g, k.b); }
  c.needsUpdate = true;
}
/** via i pezzi più sottili di 3 cm (stecche di persiane e tapparelle, maniglie, inferriate, ombre finte del vano): nello stile gioco le superfici sono lisce */
function sfoltisci(o, k) {
  const A = o.instanceMatrix.array, C = o.instanceColor?.array, vetro = k === 'vetri' || k === 'vetrine'; let n = 0;
  for (let i = 0; i < o.count; i++) {
    const q = i * 16, sx = Math.hypot(A[q], A[q + 1], A[q + 2]), sy = Math.hypot(A[q + 4], A[q + 5], A[q + 6]), sz = Math.hypot(A[q + 8], A[q + 9], A[q + 10]);
    if (sx < 0.03 || sy < 0.03 || (!vetro && sz < 0.008)) continue;
    if (n !== i) { A.copyWithin(n * 16, q, q + 16); C?.copyWithin(n * 3, i * 3, i * 3 + 3); } n++;
  }
  o.count = n; return n;
}
/** ogni altro materiale del motore (insegne dei negozi) → tinta piatta con la sua immagine */
const piatte = new Map();
const piatto = (x) => { if (!piatte.has(x)) piatte.set(x, new THREE.MeshLambertMaterial({ map: x.map || null, color: x.color, vertexColors: x.vertexColors, transparent: x.transparent, opacity: x.opacity, alphaTest: x.alphaTest, side: x.side, polygonOffset: x.polygonOffset, polygonOffsetFactor: x.polygonOffsetFactor, polygonOffsetUnits: x.polygonOffsetUnits })); return piatte.get(x); };

/** landmark = ids dei landmark disegnati (landmarkCircuito): i loro volumi, anche quelli adottati, non si ridisegnano */
export async function edificiGioco({ base, terreno, circuito, contesto, landmark = new Set(), ridisegna = () => {} }) {
  let stili = null;
  try {
    const r = await fetch(base + 'edifici-mondo.json', { cache: 'no-cache' }); if (!r.ok) return null;
    const D = await r.json(), [ox, oy] = D.spostamento || [0, 0], { gen, tc } = await motore(D.server), mat = tinte(), nome = new Map(PIATTI.map((k) => [mat[k], k]));
    for (const k of Object.keys(mat)) nome.set(mat[k], k);
    const nucleo = nucleoStorico(circuito), stile = new Map(), via = new Set();
    for (const e of contesto.edifici) if (e.landmark && landmark.has(e.landmark)) via.add(e.id); else if (e.anello?.length > 2) { const n = e.anello.length, x = e.anello.reduce((s, p) => s + p[0], 0) / n, y = e.anello.reduce((s, p) => s + p[1], 0) / n; stile.set(e.id, stileEdificio(e, { vecchio: nucleo ? pip(x, y, nucleo) : false })); }
    stili = Object.entries(gen.STILI).filter(([, s]) => s.tapparelle).map(([, s]) => { s.tapparelle = false; return s; });   // solo in questa pagina, si rimette in fondo
    const radice = new THREE.Group(); radice.name = 'edifici'; const g = new THREE.Group(); radice.add(g); g.position.set(-ox, -oy, 0); g.rotation.x = Math.PI / 2;   // 29-12: i circuiti dalla mappa hanno i volumi in coordinate di Mondo (spostamento)
      // da (x, quota, −nord) a (est, nord, quota)
    const opz = { seed: 0, lod: 2, densita: 1, balconi: 1, palette: 'lombarda', zref: 0, override: {}, instanceTrim: true }, bianco = new THREE.Color();
    for (const t of D.tasselli) {
      const td = { volumi: t.volumi.filter((v) => !via.has(v.id)) }; if (!td.volumi.length) continue; tc.prepareVolumes(td, (x, y) => terreno.z(x - ox, y - oy)); tc.annotateActivities(td, D.luoghi, () => '');
      const S = td.volumi.map((v) => stile.get(v.id)), override = {};
      td.volumi.forEach((v, i) => { if (S[i]) override[v.id] = { colore: S[i].parete, persiane: S[i].finestre?.persiane || 'nessuna' }; });
      const tetti = await tc.tileSkeletons(td, `${D.server}/cs/${t.i}_${t.j}_${td.volumi.length}${tc.SKELETON_VERSION}`);
      const q = gen.buildDistrict(td, tetti, { ...opz, override }, mat).group;
      for (const o of [...q.children]) {
        const k = nome.get(o.material);
        if (o.isInstancedMesh && k && !sfoltisci(o, k)) { o.removeFromParent(); o.dispose(); continue; }
        if (FINESTRE.has(k)) o.userData.detailRange = FINO; else if (k === 'telai' || k === 'trim') o.userData.detailRange = 140;
        if (k === 'tetti') ridipingi(o, (i) => (!S[i] ? '#b4644a' : S[i].tetto.forma !== 'piano' ? S[i].tetto.colore : S[i].portoni ? '#8f9498' : COPPI[i % COPPI.length]));   // capannoni: lamiera grigia
        else if (k === 'tettiPiani') ridipingi(o, (i) => (S[i]?.tetto?.forma === 'piano' && S[i].tetto.colore) || '#8e8d88');
        else if (o.isInstancedMesh && TINTA[k] && o.instanceColor) { bianco.set(TINTA[k]); for (let i = 0; i < o.count; i++) o.setColorAt(i, bianco); }
        else if (!k) o.traverse((x) => { if (x.isMesh && x.material && !nome.has(x.material)) x.material = Array.isArray(x.material) ? x.material.map(piatto) : piatto(x.material); });
      }
      g.add(q); dettagliARiquadri(q.children.filter((o) => o.isInstancedMesh), g, FINO);
      await new Promise((ok) => setTimeout(ok, 0));
    }
    radice.traverse((o) => { if (o.isMesh) o.userData.noTassella = true; });
    for (const ms of [1500, 5000]) setTimeout(ridisegna, ms);
    return radice;
  } catch (e) { console.warn('edifici di Mondo non disponibili, uso quelli di Circuit Studio:', e); return null; }
  finally { for (const s of stili || []) s.tapparelle = true; }
}
