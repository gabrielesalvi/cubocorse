// Scelte possibili per il casco e loro controllo. Senza three.js: serve anche a chi il casco non lo disegna.
// Casco: { d: disegno (sblocchi.js), a, b, c: tinte, v: visiera, f: finitura }.
import { SBLOCCHI } from './sblocchi.js';

export const TINTE = ['#f4f4f1', '#15171b', '#c8102e', '#ff6a13', '#f5c400', '#1f8f4e', '#0f4d38', '#38b4e8', '#1550c4', '#0b2358', '#6b2fa3', '#ff6fae', '#8d959e', '#8a5a34'];
export const VISIERE = [['Fumé', 0x14171c], ['Blu', 0x0c4fd0], ['Oro', 0xe09612], ['Rossa', 0xc21a20], ['Verde', 0x128a5c], ['Argento', 0xb9c4cf]];
export const FINITURE = ['Lucido', 'Opaco', 'Metallizzato'];
export const CASCO_BASE = { d: 'tinta', a: '#f4f4f1', b: '#c8102e', c: '#15171b', v: 0, f: 0 };

/** casco valido, campo per campo: quello che non torna prende il valore di base */
export function pulisciCasco(x) {
  const o = x && typeof x === 'object' ? x : {}, B = CASCO_BASE, indice = (v, n) => (Number.isInteger(v) && v >= 0 && v < n ? v : 0);
  const tinta = (k) => (TINTE.includes(o[k]) ? o[k] : B[k]);
  return { d: SBLOCCHI.some((s) => s.id === o.d) ? o.d : B.d, a: tinta('a'), b: tinta('b'), c: tinta('c'), v: indice(o.v, VISIERE.length), f: indice(o.f, FINITURE.length) };
}
