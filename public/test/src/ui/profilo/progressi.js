// A che punto è il giocatore: contatori che sbloccano i disegni del casco (sblocchi.js).
import { MEDAGLIE, SBLOCCHI } from './sblocchi.js';
import { coppe } from './coppe.js';
import * as REC from '../record.js';
import * as PIL from '../pilota.js';
import { chiaveRecord, versionePista } from '../versioni.js';

/** 0 niente, 1 bronzo, 2 argento, 3 oro */
export const medagliaDi = (pista, tempo) => (Number.isFinite(tempo) ? (MEDAGLIE[pista] || []).filter((s) => tempo <= s).length : 0);

/** giro valido migliore del time trial sulla versione di oggi della pista: { tempo, data } o undefined */
export const giroMigliore = (pista) => REC.board(chiaveRecord(pista, versionePista(pista)), 'tempo')[0];

/** stat: le statistiche del pilota (di tutti i dispositivi, se si hanno); medaglie e coppe sono quelle di questo dispositivo */
export function contatori(stat = PIL.statisticheDispositivo()) {
  const g = stat.gare, m = Object.keys(MEDAGLIE).map((p) => medagliaDi(p, giroMigliore(p)?.tempo)), c = Object.values(coppe().piste);
  return { finite: g.finite, vittorie: g.vittorie, medaglie: m.filter(Boolean).length, medaglieOro: m.filter((x) => x === 3).length, coppe: c.length, coppeOro: c.filter((x) => x.pos === 1).length };
}
const DETTO = { finite: 'gare finite', vittorie: 'vittorie', medaglie: 'medaglie', coppe: 'coppe', medaglieOro: 'medaglie d\'oro', coppeOro: 'coppe d\'oro' };
const sblocco = (id) => SBLOCCHI.find((x) => x.id === id);
export const aperto = (id, ho) => Object.entries(sblocco(id).serve).every(([k, n]) => ho[k] >= n);
/** quanto manca a un disegno: [[quanti ne ha, quanti ne servono]] */
export const passi = (id, ho) => Object.entries(sblocco(id).serve).map(([k, n]) => [Math.min(ho[k], n), n]);
export const manca = (id, ho) => `${sblocco(id).testo} (ora ${Object.entries(sblocco(id).serve).map(([k, n]) => `${Math.min(ho[k], n)} di ${n} ${DETTO[k]}`).join(', ')})`;
