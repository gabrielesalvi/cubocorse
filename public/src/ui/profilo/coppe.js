// Coppe delle gare, salvate nel browser: { piste: { id: { pos, tempo, data } }, pulite: vittorie a difficile senza penalità }.
// Per ogni pista resta il risultato migliore. Le gare fatte prima non contano: non si sapeva da dove si partiva.
import { MEDAGLIE, giriCoppa } from './sblocchi.js';
import { PISTE } from './tracciati.js';

const KEY = 'cubo-corse-coppe-v1';
/** { piste, pulite }: i valori che non tornano si scartano */
export function coppe() {
  let d = null;
  try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* rovinato: si riparte */ }
  const piste = {};
  for (const [id, c] of Object.entries(d?.piste || {})) if (MEDAGLIE[id] && [1, 2, 3].includes(c?.pos) && c.tempo > 0) piste[id] = { pos: c.pos, tempo: +c.tempo, data: String(c.data || '') };
  return { piste, pulite: Math.max(0, Math.floor(+d?.pulite || 0)) };
}

/** a difficile, con le penalità attive: la base sia della coppa sia del badge «Senza macchia» */
const seria = (race) => !race.timeTrial && race.opt.difficulty === 'difficile' && race.penLimiti && race.penContatti && race.cars.length > 1;
/** metri del giro di gara: nell'elenco delle piste c'è quello della strada, che sui circuiti cittadini è un po' diverso */
export const metriGiro = (id, altrimenti) => PISTE.find((p) => p.id === id)?.L ?? altrimenti;
/** le condizioni della coppa una per una, come le legge il giocatore: [testo, rispettata] */
export function condizioniCoppa({ diff, nAuto, grid, danni, penLimiti, penContatti, laps }, metri) {
  const g = giriCoppa(metri);
  return [['Avversari difficili', diff === 'difficile'], [`Almeno 15 km: qui ${g} giri`, laps >= g], ['10 auto in gara', nAuto === 10], ['Partenza da ultimo', grid === 'ultimo'],
    ['Danni meccanici', danni === 'meccanici'], ['Penalità per limiti e contatti', !!(penLimiti && penContatti)]];
}
/** la gara vale per la coppa? Le stesse condizioni che il menu mostra prima del VIA */
export const valeCoppa = (race) => !race.timeTrial && condizioniCoppa({ diff: race.opt.difficulty, nAuto: race.cars.length, grid: race.opt.grid, danni: race.danniReali ? 'meccanici' : 'estetici', penLimiti: race.penLimiti, penContatti: race.penContatti, laps: race.laps }, race.track.length).every((x) => x[1]);

/** gara finita al posto `pos` (1 = primo; null = non finita), con le penalità già nel tempo e nella classifica */
export function segnaGara(pista, race, auto, pos, data = new Date().toISOString()) {
  if (!pos) return;
  const d = coppe(), tempo = auto.finishTime + (auto.pen || 0), prima = d.piste[pista];
  if (pos === 1 && seria(race) && !auto.pen) d.pulite++;
  if (pos <= 3 && MEDAGLIE[pista] && valeCoppa(race) && (!prima || pos < prima.pos || (pos === prima.pos && tempo < prima.tempo))) d.piste[pista] = { pos, tempo, data };
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* spazio pieno */ }
}
