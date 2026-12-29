// Doors, windows, shops, balconies and boards on a wall: elements of the shared catalogues (catalogs, seen here as ./catalogo): doors,
// windows, shop windows, garages (elementi.js), the typical Italian shops with their signs (negozi.js); and the records the generator
// (gen-building.js) and the descriptions of buildings (casa.js) draw them from.
import * as THREE from 'three';
import { VARIANTI, conVariante, elemento } from './catalogo/elementi/elementi.js';
import { compila as compilaNegozio } from './catalogo/negozi/negozi.js';
import { STILI } from './catalogo/stili/stili.js';
import { labelFor, shopPanel } from './engine/shopfronts.js';
import { edgeOf, newBuf, num, obox, quad, r2 } from './gen-mesh.js';

const _el = new Map();
function el(tipo, p) { const k = tipo + JSON.stringify(p); let e = _el.get(k); if (!e) { e = elemento(tipo, p); _el.set(k, e); } return e; }
/** an element of the catalogue on wall E: centred at tm along the wall, its bottom at height z.
 *  Parts go to the instanced boxes by material (glass, metal, wood) or into the trims (stone, plaster). */
function posa(out, E, e, tm, z, vid) {
  const u0 = tm - e.L / 2;
  const box = (a, b, c, d, w0, w1, col, mat) => {
    if (b - a < 0.004 || d - c < 0.004) return;
    if (w1 - w0 < 0.004) w1 = w0 + 0.006;
    const C = num(col);
    if (mat === 'vetro') out.vetri.add(E, u0 + a, u0 + b, z + c, z + d, w0, w1, C);
    else if (mat === 'metallo') out.ringhiere.add(E, u0 + a, u0 + b, z + c, z + d, w0, w1, C);
    else if (mat === 'pietra' || mat === 'intonaco') obox(out.finiture, E, u0 + a, u0 + b, z + c, z + d, w0, w1, C, vid);
    else if (mat === 'anta') out.porte.add(E, u0 + a, u0 + b, z + c, z + d, w0, w1, C);
    else out.telai.add(E, u0 + a, u0 + b, z + c, z + d, w0, w1, C);
  };
  for (const q of e.parti) {
    if (q.k === 'box') box(q.u0, q.u1, q.v0, q.v1, q.w0, q.w1, q.col, q.mat);
    else if (q.k === 'barra') box(q.u - q.d / 2, q.u + q.d / 2, q.v0, q.v1, q.w - q.d / 2, q.w + q.d / 2, q.col, q.mat);
    else if (q.k === 'arco') {                                    // half circle as vertical slices
      const r = (q.u1 - q.u0) / 2, cx = q.u0 + r, n = 8, sy = (q.v1 - q.v0) / Math.max(r, 1e-3);
      for (let i = 0; i < n; i++) {
        const a = q.u0 + 2 * r * i / n, b = q.u0 + 2 * r * (i + 1) / n, xm = (a + b) / 2 - cx;
        const hgt = Math.sqrt(Math.max(0, r * r - xm * xm)) * sy;
        const low = q.anello ? Math.sqrt(Math.max(0, (r - q.anello) ** 2 - xm * xm)) * sy : 0;
        box(a, b, q.v0 + low, q.v0 + hgt, q.w0, q.w1, q.col, q.mat);
      }
    }
  }
}
/** a flat sign with a picture (shop signs, station names), slightly out from the wall, on a dark backing */
export function pannello(out, E, t0, t1, z0, z1, o, url, vid) {
  const P = (t, z) => [E.ax + E.dx * t + E.nx * o, z, -(E.ay + E.dy * t + E.ny * o)];
  (out.foto[url] ||= newBuf());
  quad(out.foto[url], P(t0, z0), P(t1, z0), P(t1, z1), P(t0, z1), 0xffffff, vid, [[0, 0], [1, 0], [1, 1], [0, 1]]);
  out.telai.add(E, t0 - 0.02, t1 + 0.02, z0 - 0.02, z1 + 0.02, 0, o - 0.004, 0x2a2a2a);
}
/** text sign drawn once on a canvas (data URL, cached): station names */
const _cart = new Map();
export function cartello(testo, { fondo = '#ffffff', colore = '#111111', bordo = null, w = 1024, h = 160 } = {}) {
  const k = [testo, fondo, colore, bordo, w, h].join('|');
  if (_cart.has(k)) return _cart.get(k);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  g.fillStyle = fondo; g.fillRect(0, 0, w, h);
  if (bordo) { g.strokeStyle = bordo; g.lineWidth = Math.max(4, h * 0.05); g.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16); }
  let size = Math.round(h * 0.6); g.fillStyle = colore; g.textAlign = 'center'; g.textBaseline = 'middle';
  do { g.font = `700 ${size}px "DejaVu Sans", Arial, sans-serif`; size -= 4; } while (g.measureText(testo).width > w * 0.86 && size > 20);
  g.fillText(testo, w / 2, h / 2 + h * 0.03);
  const url = c.toDataURL('image/png'); _cart.set(k, url); return url;
}
/** a typical shop (negozi.js) on the stretch t0..t1 of wall E, ground floor from z0 (hp = ground floor height) */
function negozio(out, E, a, t0, t1, z0, hp, v, vid) {
  const H = Math.max(v.h, hp + 0.5);
  const N = compilaNegozio(a.tipo, { seme: v.id + ':' + a.nome, L: E.L, H, hp, x0: t0 / E.L, x1: t1 / E.L, insegne_dir: 'catalogo/negozi/insegne/' });
  const label = labelFor(a,N.colori);
  const I = N.insegna, zi = z0 + I.y0 * H, hv = Math.max(1.8, Math.min(hp - 0.9, zi - z0 - 0.2));
  for (const ap of N.facciata.aperture) {
    const s0 = ap.x0 * E.L, s1 = ap.x1 * E.L, w = s1 - s0, tm = (s0 + s1) / 2;
    if (w < 0.5) continue;
    if (ap.tipo === 'vetrina') shopPanel(out,E,s0+.065,s1-.065,z0+.41,z0+hv-.15,.022,vid,label,true);
    if (ap.tipo === 'vetrina') posa(out, E, el('vetrina', { larghezza_m: r2(w), altezza_m: r2(hv - 0.05), telaio: N.colori.fondo }), tm, z0 + 0.05, vid);
    else posa(out, E, el('porta', { larghezza_m: r2(w), altezza_m: r2(hv), stile: 'vetro', colore: N.colori.fondo }), tm, z0, vid);
  }
  for (const td of N.facciata.tende || []) out.tende.add(E, td.x0 * E.L, td.x1 * E.L, zi - 0.28, zi - 0.06, 0.05, 1.1, num(td.colore));
  if (!shopPanel(out,E,I.x0*E.L,I.x1*E.L,zi,z0+I.y1*H,.09,vid,label))
    pannello(out, E, I.x0 * E.L, I.x1 * E.L, zi, z0 + I.y1 * H, 0.07, I.file, vid);
}

// ------------------------------------------------------------------ openings as records (generated buildings)
// Every opening the generator places on a wall is a record, drawn by drawOpening: { k: 'el', tipo, p, u, za } (an
// element of the catalogue: centre u along the wall, bottom at height za; a shop window may carry its sign and awning
// as boxes), { k: 'scatola', inst, t0, t1, z0, z1, w0, w1, col } (a plain box: sheds' ribbon windows and doors, church
// windows), { k: 'negozio', a, t0, t1, za, hp } (a typical shop, negozi.js), { k: 'balcone', t0, t1, zf, dep, colS,
// ringh, inst }. A building of the generator edited by hand has the same records written in its description
// (casa.origine 'generatore', facciate[].aperture / balconi / negozi with metres: describeGenerated, facadeRecords).
export function drawOpening(out, E, r, vid, v) {
  if (r.k === 'el') {
    posa(out, E, el(r.tipo, r.p), r.u, r.za, vid);
    if (r.insegna) out.insegne.add(E, ...r.insegna);
    if (r.tenda) out.tende.add(E, ...r.tenda);
  } else if (r.k === 'scatola') out[r.inst].add(E, r.t0, r.t1, r.z0, r.z1, r.w0, r.w1, r.col);
  else if (r.k === 'negozio') negozio(out, E, r.a, r.t0, r.t1, r.za, r.hp, v, vid);
  else if (r.k === 'balcone') {
    out.solette.add(E, r.t0, r.t1, r.zf - 0.18, r.zf, 0, r.dep, r.colS);
    const tgt = out[r.inst] || out.parapetti;
    tgt.add(E, r.t0, r.t1, r.zf, r.zf + 1.0, r.dep - 0.05, r.dep, r.ringh);
    tgt.add(E, r.t0, r.t0 + 0.05, r.zf, r.zf + 1.0, 0, r.dep, r.ringh);
    tgt.add(E, r.t1 - 0.05, r.t1, r.zf, r.zf + 1.0, 0, r.dep, r.ringh);
  }
}
// sill and height (m) of an opening of the vocabulary that gives only its kind (as viewer/casa.js APERTURE)
const SOGLIA = { finestra: [0.95, 1.4], portafinestra: [0.03, 2.35], porta: [0, 2.25], portone: [0, 2.8], garage: [0, 2.4], vetrina: [0.12, 2.6], oblo: [1.3, 0.7] };
const ELEMENTO = { finestra: 'finestra', portafinestra: 'portafinestra', porta: 'porta', portone: 'portone', garage: 'garage', vetrina: 'vetrina', oblo: 'finestra' };
const PARAPETTO = { ringhiera: 'ringhiere', legno: 'ringhiere', vetro: 'vetroRing', muretto: 'parapetti' };
const GRONDA_G = { legno: '#6b4329', intonaco: '#efe9dd', cemento: '#bdb8ae' };
/** the drawing parameters of an opening of a description: its variant of the gallery (form), then its own parameters */
export function openingParams(a) {
  const p = a.parametri || {};
  return a.variante && VARIANTI[a.variante] ? conVariante(p, a.variante) : { ...p };
}
/** the records of one facade of a description (casa.facciate[i]) on wall E: shops, then openings and balconies by
 *  storey and place along the wall (the order the generator draws them). Metres when the description has them
 *  (u_m, z_m, larghezza_m, altezza_m), else from x0..x1, the storey and the kind (as the vocabulary). */
export function facadeRecords(F, E, { z0, G, piani, v }) {
  const L = E.L, out = [];
  const fh = piani > 1 ? (v.h - G.piano0) / (piani - 1) : v.h;
  const floorZ = (f) => (f <= 0 ? 0 : Math.min(G.piano0, v.h) + (f - 1) * fh);
  for (const n of F.negozi || []) out.push({ k: 'negozio', a: { tipo: n.tipo, nome: n.nome || '' }, t0: n.u0_m ?? (+n.x0 || 0) * L, t1: n.u1_m ?? (+n.x1 || 1) * L, za: z0 + (n.z_m ?? 0), hp: n.piano_terra_m ?? (G.piano0 > 10 ? 3.6 : G.piano0) });
  const items = [];
  for (const a of F.aperture || []) {
    const [sill, hh] = SOGLIA[a.tipo] || SOGLIA.finestra;
    const w = a.larghezza_m ?? Math.max(0.3, ((+a.x1 || 0) - (+a.x0 || 0)) * L), h = a.altezza_m ?? hh;
    const u = a.u_m ?? ((+a.x0 || 0) + (+a.x1 || 0)) / 2 * L, za = z0 + (a.z_m ?? floorZ(a.piano || 0) + sill);
    const rec = { k: 'el', tipo: a.elemento || ELEMENTO[a.tipo] || 'finestra', p: { larghezza_m: w, altezza_m: h, ...openingParams(a) }, u, za };
    if (a.insegna) rec.insegna = [a.insegna.u0_m, a.insegna.u1_m, z0 + a.insegna.z0_m, z0 + a.insegna.z1_m, 0, 0.08, num(a.insegna.colore)];
    if (a.tenda) rec.tenda = [a.tenda.u0_m, a.tenda.u1_m, z0 + a.tenda.z0_m, z0 + a.tenda.z1_m, 0.05, 1.1, num(a.tenda.colore)];
    items.push([a.piano || 0, u, rec]);
  }
  for (const b of F.balconi || []) {
    const r = balconyRecord(b, L, z0 + (b.z_m ?? floorZ(Math.max(1, b.piano || 1))));
    items.push([b.piano || 0, (r.t0 + r.t1) / 2, r]);
  }
  items.forEach((x, i) => x.push(i));
  items.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[3] - b[3]);
  for (const x of items) out.push(x[2]);
  return out;
}
/** a balcony of a description (its variant of the gallery, then its own fields) at floor height zf */
function balconyRecord(b, L, zf) {
  const t0 = b.u0_m ?? (+b.x0 || 0) * L, t1 = b.u1_m ?? (+b.x1 || 1) * L;
  const W = b.variante && VARIANTI[b.variante];
  const p = W ? { ...W.colori, ...Object.fromEntries(Object.entries(b).filter(([, x]) => x != null)), ...W.parametri } : b;
  return { k: 'balcone', t0, t1, zf, dep: +p.profondita_m || 1.2, colS: num(p.colore_soletta || '#b8b2a6'), ringh: num(p.colore || '#2c2c2c'), inst: PARAPETTO[p.parapetto] || 'ringhiere' };
}
/** an element of the gallery in a facade of a vocabulary description (casa.js galleryOpening and the like) */
export function drawGallery(out, E, g, z0, vid, v) {
  if (g.elemento === 'balcone') drawOpening(out, E, balconyRecord(g, E.L, z0 + (+g.z_m || 0)), vid, v);
  else if (g.elemento === 'negozio') drawOpening(out, E, { k: 'negozio', a: { tipo: g.tipo, nome: g.nome || '' }, t0: g.u0_m, t1: g.u1_m, za: z0 + (+g.z_m || 0), hp: +g.piano_terra_m || 3.4 }, vid, v);
  else drawOpening(out, E, { k: 'el', tipo: g.elemento, p: { larghezza_m: g.larghezza_m, altezza_m: g.altezza_m, ...openingParams(g) }, u: g.u_m, za: z0 + g.z_m }, vid, v);
}
export function replayDescription(out, edges, C, ctx) {
  const byWall = new Map();
  for (const F of C.facciate || []) byWall.set(`${+F.anello || 0}:${+F.lato}`, F);
  for (const ed of edges) {
    const F = byWall.get(`${ed.ri}:${ed.i}`); if (!F) continue;
    for (const r of facadeRecords(F, ed.E, ctx)) drawOpening(out, ed.E, r, ctx.vid, ctx.v);
  }
}
/** the volume and its hand fields as the description says: height, slope, style, storeys, colour, roof */
export function withDescription(v, ov, C) {
  const T = C.tetto || {}, v2 = { ...v }, ov2 = { ...ov };
  if (+C.altezza_m > 0) v2.h = +C.altezza_m;
  if (T.pendenza != null) v2.pendenza = +T.pendenza;
  if (STILI[C.stile]) ov2.stile = C.stile;
  if (+C.piani > 0) ov2.piani = Math.round(+C.piani);
  if (C.colori?.intonaco) ov2.colore = C.colori.intonaco;
  if (T.forma) ov2.tetto = T.forma === 'piano' ? 'piano' : T.forma === 'padiglione' ? 'falde' : 'pezzi';   // capanna, una falda: pieces (casa.js)
  return { v: v2, ov: ov2 };
}
export function wallColour(C, ri, i, def) {
  const F = (C.facciate || []).find((f) => +f.lato === i && (+f.anello || 0) === ri && f.colore);
  return F ? new THREE.Color(F.colore).getHex() : def;
}
/** the eaves of a description's roof: an overhang asked (sporto_m), or the band under a roof of pieces */
export function eaves(out, v, C, top, vid) {
  const T = C.tetto || {}, pieces = T.forma === 'capanna' || T.forma === 'una_falda';
  if (T.sporto_m == null && !pieces) return;
  const sp = pieces ? 0.25 : +T.sporto_m, h = pieces ? 0.25 : 0.3;
  if (!(sp > 0.02)) return;
  const col = new THREE.Color(T.colore_gronda || C.colori?.colore_gronda || GRONDA_G[T.gronda] || GRONDA_G.intonaco).getHex();
  const r = v.anelli[0];
  for (let i = 0; i < r.length; i++) { const E = edgeOf(r[i], r[(i + 1) % r.length]); if (E.L > 0.05) obox(out.finiture, E, -sp, E.L + sp, top - h, top, 0, sp, col, vid); }
}
