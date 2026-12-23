// Coppe delle gare, salvate nel browser: { piste: { id: { pos, tempo, data } }, pulite: vittorie a difficile senza penalità }.
// Per ogni pista resta il risultato migliore. Le gare fatte prima non contano: non si sapeva da dove si partiva.
import { MEDAGLIE, giriCoppa } from './sblocchi.js';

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
/** la gara vale per la coppa? Tutti gli avversari, partenza da ultimo, almeno 15 km, penalità e danni attivi */
export const valeCoppa = (race) => seria(race) && race.danniReali && race.cars.length === 10 && race.opt.grid === 'ultimo' && race.laps >= giriCoppa(race.track.length);

/** gara finita al posto `pos` (1 = primo; null = non finita), con le penalità già nel tempo e nella classifica */
export function segnaGara(pista, race, auto, pos, data = new Date().toISOString()) {
  if (!pos) return;
  const d = coppe(), tempo = auto.finishTime + (auto.pen || 0), prima = d.piste[pista];
  if (pos === 1 && seria(race) && !auto.pen) d.pulite++;
  if (pos <= 3 && MEDAGLIE[pista] && valeCoppa(race) && (!prima || pos < prima.pos || (pos === prima.pos && tempo < prima.tempo))) d.piste[pista] = { pos, tempo, data };
  try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* spazio pieno */ }
}
