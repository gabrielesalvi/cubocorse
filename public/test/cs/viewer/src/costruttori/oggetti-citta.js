// viewer/src/costruttori/oggetti-citta.js — oggetti della città vera (01-12-2026), solo da vedere: niente fisica né collisioni.
// Dati: versioni[k].livelli.citta.elementi (pipeline/circuiti/roncadelle/oggetti_citta.py → costruisci.py, con le modifiche
// dell'editor in modalità Dio, pipeline/lib/citta.py):
//   fermata  {id, xy, rot (verso cui guarda: la strada), pensilina, panchina, cestino, nome}: palina con la tabella, e se c'è
//            la pensilina (tetto, vetro di fondo e fianchi, panchina dentro), cestino accanto alla palina
//   dosso    {id, xy, rot (verso della strada), tipo 'rialzato' | 'dosso', larghezza (della carreggiata), strisce}: attraversamento
//            rialzato (rampe da 1,2 m, piano da 4 m alto 10 cm, strisce pedonali sopra) o dosso (3 m, 7 cm), denti bianchi sulle rampe
//   isola    {id, anello, buchi, fondo 'erba' | 'cemento'}: isola spartitraffico rialzata 15 cm
// rot in gradi, 0 = +x, antiorario (come gli arredi). Gli elementi spostati o nuovi dall'editor hanno mod_ed.
import * as THREE from 'three';
import { Pezzi } from './landmark.js';
import { rilievo } from './superfici.js';
import { SUPERFICI } from './stile.js';

const C = (h) => new THREE.Color(h);
const PALO = C('#8d9499'), TABELLA = C('#f2f2ee'), BLU = C('#1f4fa3'), GIALLO = C('#f2c230'), TETTO = C('#3a3f44'), TELAIO = C('#5d646a');
const VETRO = C('#b9cdd6'), LEGNO = C('#8a6440'), CESTINO = C('#2f5a3a'), ASFALTO = C('#4b4e52'), BIANCO = C('#ecebe6');

const dir = (rot) => { const a = THREE.MathUtils.degToRad(rot || 0); return [Math.cos(a), Math.sin(a)]; };

function fermata(P, e, terreno) {
  const [x, y] = e.xy, n = dir(e.rot), t = [-n[1], n[0]], z = terreno.z(x, y);
  const at = (a, b) => [x + t[0] * a + n[0] * b, y + t[1] * a + n[1] * b];
  // palina: accanto alla pensilina, verso chi arriva; tabella perpendicolare alla strada
  const pp = e.pensilina ? at(2.3, 0.1) : at(0, 0.1);
  P.cilindro(pp[0], pp[1], 0.04, z - 0.2, z + 3.0, PALO, 8);
  P.scatola(pp[0], pp[1], n, 0.5, 0.04, z + 2.25, z + 2.95, TABELLA);
  P.scatola(pp[0], pp[1], n, 0.52, 0.05, z + 2.78, z + 2.95, BLU);
  P.scatola(pp[0], pp[1], n, 0.52, 0.05, z + 2.25, z + 2.33, GIALLO);
  if (e.cestino) { const c = at(e.pensilina ? 2.75 : 0.45, 0.15); P.cilindro(c[0], c[1], 0.2, z, z + 0.75, CESTINO, 10); }
  if (e.pensilina) {
    const W = 3.6, D = 1.5, H = 2.45, b0 = -0.3, b1 = b0 - D;                 // aperta verso la strada (+n), dal bordo verso dentro
    for (const a of [-W / 2 + 0.05, W / 2 - 0.05]) for (const b of [b0 - 0.05, b1 + 0.05]) { const q = at(a, b); P.scatola(q[0], q[1], t, 0.07, 0.07, z, z + H, TELAIO); }
    const c = at(0, (b0 + b1) / 2); P.scatola(c[0], c[1], t, W + 0.3, D + 0.35, z + H, z + H + 0.12, TETTO);
    const f = at(0, b1 + 0.03); P.scatola(f[0], f[1], t, W - 0.1, 0.03, z + 0.3, z + H - 0.1, VETRO);               // fondo in vetro
    for (const a of [-W / 2 + 0.03, W / 2 - 0.03]) { const s = at(a, (b0 + b1) / 2 - 0.2); P.scatola(s[0], s[1], n, D - 0.45, 0.03, z + 0.3, z + H - 0.1, VETRO); }
    if (e.panchina !== false) { const s = at(0, b1 + 0.35); P.scatola(s[0], s[1], t, 2.2, 0.4, z + 0.42, z + 0.47, LEGNO); }
  } else if (e.panchina) {
    const s = at(-1.4, -0.9); P.scatola(s[0], s[1], t, 1.6, 0.45, z + 0.42, z + 0.47, LEGNO);
    for (const a of [-0.7, 0.7]) { const q = at(-1.4 + a, -0.9); P.scatola(q[0], q[1], t, 0.06, 0.4, z, z + 0.42, TELAIO); }
  }
}

/** profilo del dosso lungo la strada: [distanza dal centro, altezza] */
function profilo(e) {
  if (e.tipo === 'rialzato') return [[-3.2, 0], [-2, 0.1], [2, 0.1], [3.2, 0]];
  const out = []; for (let i = 0; i <= 10; i++) { const u = -1.5 + i * 0.3; out.push([u, 0.035 * (1 + Math.cos((Math.PI * u) / 1.5))]); }
  return out;
}

function dosso(P, e, terreno, alza) {
  const [x, y] = e.xy, u = dir(e.rot), n = [-u[1], u[0]], w = (e.larghezza || 6) / 2, pr = profilo(e);
  const Z = (px, py) => terreno.z(px, py) + (alza ? alza(px, py) : 0) + 0.085;
  const pt = (s, l, h) => { const px = x + u[0] * s + n[0] * l, py = y + u[1] * s + n[1] * l; return [px, py, Z(px, py) + h]; };
  const nl = Math.max(2, Math.round((2 * w) / 1.5));
  for (let i = 0; i < pr.length - 1; i++) {
    const [s0, h0] = pr[i], [s1, h1] = pr[i + 1];
    for (let j = 0; j < nl; j++) {
      const l0 = -w + (2 * w * j) / nl, l1 = -w + (2 * w * (j + 1)) / nl;
      P.quad(pt(s0, l0, h0), pt(s1, l0, h1), pt(s1, l1, h1), pt(s0, l1, h0), ASFALTO);
    }
  }
  for (const sg of [-1, 1]) {                                     // fianchi
    const l = sg * w;
    for (let i = 0; i < pr.length - 1; i++) { const [s0, h0] = pr[i], [s1, h1] = pr[i + 1]; P.quad(pt(s0, l, -0.02), pt(s1, l, -0.02), pt(s1, l, h1), pt(s0, l, h0), ASFALTO); }
  }
  // denti bianchi sulle rampe (triangoli con la punta verso la sommità)
  const sa = pr[0][0], sb = pr[1][0];
  for (let l = -w + 0.35; l < w - 0.3; l += 1.0) {
    for (const sg of [-1, 1]) {
      const s0 = sg * Math.abs(sa) * 0.98, s1 = sg * Math.abs(sb) * (e.tipo === 'rialzato' ? 1.02 : 0.4);
      const hh = (s) => { const q = Math.abs(s); for (let i = 0; i < pr.length - 1; i++) { const [a0, h0] = pr[i], [a1, h1] = pr[i + 1]; const A = Math.abs(a0), B = Math.abs(a1); if ((q - A) * (q - B) <= 0) return h0 + (h1 - h0) * ((q - A) / ((B - A) || 1)); } return 0; };
      P.tri(pt(s0, l - 0.25, hh(s0) + 0.008), pt(s0, l + 0.25, hh(s0) + 0.008), pt(s1, l, hh(s1) + 0.008), BIANCO);
    }
  }
  if (e.tipo === 'rialzato' && e.strisce !== false) {             // strisce pedonali sul piano
    for (let l = -w + 0.3; l + 0.5 <= w - 0.2; l += 1.0) P.quad(pt(-1.6, l, 0.108), pt(1.6, l, 0.108), pt(1.6, l + 0.5, 0.108), pt(-1.6, l + 0.5, 0.108), BIANCO);
  }
}

export function citta(elementi, { terreno, alza = null } = {}) {
  const g = new THREE.Group(); g.name = 'citta';
  const PF = new Pezzi(), PD = new Pezzi(), isole = { erba: [], cemento: [] };
  for (const e of elementi || []) {
    if (e.classe === 'fermata') fermata(PF, e, terreno);
    else if (e.classe === 'dosso') dosso(PD, e, terreno, alza);
    else if (e.classe === 'isola' && e.anello?.length >= 3) (isole[e.fondo] || isole.cemento).push({ anello: e.anello, buchi: e.buchi || [], id: e.id });
  }
  const mesh = (P, nome) => {
    if (!P.p.length) return;
    const m = new THREE.Mesh(P.geometria(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }));
    m.name = nome; m.userData.pick = () => ({ livello: nome }); g.add(m);
  };
  mesh(PF, "Fermata dell'autobus"); mesh(PD, 'Dosso');
  for (const [f, L] of Object.entries(isole)) {
    if (!L.length) continue;
    const r = rilievo(L, { terreno, colore: f === 'erba' ? SUPERFICI.verde : SUPERFICI.marciapiede, altezza: 0.15, nome: 'Isola spartitraffico', info: () => ({ fondo: f }) });
    r.traverse((o) => { if (o.isMesh) o.name = 'Isola spartitraffico'; });
    g.add(r);
  }
  return g;
}

/** stessa logica di pipeline/lib/citta.py (applica): elementi del livello con le modifiche dell'editor (anteprima) */
export function conCitta(elementi, mods, versione) {
  let el = (elementi || []).map((e) => ({ ...e }));
  for (const m of [...mods].sort((a, b) => String(a.quando || '').localeCompare(String(b.quando || '')))) {
    if (m.azione !== 'togli' && !(m.versioni || ['A', 'B']).includes(versione)) continue;
    const vecchio = m.rif ? el.find((e) => e.id === m.rif) : null, mid = m.id || 'bozza';
    el = el.filter((e) => !(m.rif && e.id === m.rif) && e.mod_ed !== mid);
    if (m.azione === 'togli' || !m.punti?.length || (m.classe === 'isola' && m.punti.length < 3)) continue;
    el.push(oggetto(m, vecchio));
  }
  return el;
}

export function oggetto(m, vecchio = null) {
  const v = vecchio || {}, id = m.rif || m.id || 'bozza';
  if (m.classe === 'semaforo') {
    const [x, y] = m.punti[0], b = dir(m.rot), luce = +(m.luce_m ?? v.luce_m ?? 4), n = +(m.n_lanterne ?? ((v.lanterne || []).length > 1 ? 2 : 1));
    const d = m.dir || v.dir || [-b[1], b[0]];
    return { id, nome: v.nome || 'Semaforo', xy: [x, y], dir: d, braccio: b, luce_m: luce, h_m: v.h_m || 5.9,
      lanterne: [luce - 0.25].concat(n > 1 ? [luce - 0.25 - Math.min(3.2, luce * 0.42)] : []), lanterna_palo: true,
      lato: m.lato || v.lato || 'dx', colore: m.colore || v.colore || 'verde', mod_ed: m.id || 'bozza' };
  }
  const e = { ...v, id, classe: m.classe, mod_ed: m.id || 'bozza' };
  for (const k of { fermata: ['rot', 'pensilina', 'panchina', 'cestino', 'nome'], dosso: ['rot', 'larghezza', 'strisce'], isola: ['fondo'] }[m.classe] || []) if (k in m) e[k] = m[k];
  if (m.classe === 'dosso') e.tipo = m.tipo_dosso || e.tipo || 'dosso';
  if (m.classe === 'isola') { e.anello = m.punti.map((p) => [p[0], p[1]]); e.buchi = []; } else e.xy = [m.punti[0][0], m.punti[0][1]];
  return e;
}
