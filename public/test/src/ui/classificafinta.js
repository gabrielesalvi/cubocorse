// Classifica finta per provare la pagina dei record con tanta gente (`?classificaFinta=1`, o dagli strumenti di prova coi
// 5 tocchi sul logo). Piloti, tempi, auto e livree inventati, sempre gli stessi per pista e modalità; tu stai in mezzo.
// Non tocca il server: la pagina la usa al posto della classifica mondiale e lo scrive in testa.
import { mulberry32, LIVREE } from '../sim/race.js';
import { CARS } from '../sim/car.js';

const NOMI = ['falconer', 'lupo', 'turbononna', 'marta88', 'kappa', 'driftking', 'ruggine', 'baffo', 'zanzara', 'gnocco',
  'vroom', 'ladyapex', 'tano', 'ciclone', 'ottovolante', 'fulmine', 'nebbia', 'cubetto', 'giuly', 'maxp', 'rossa',
  'polenta', 'grip', 'slick', 'pitbull', 'ilprof', 'mirtillo', 'scintilla', 'gommadura', 'tornado', 'pandoro', 'birillo',
  'spigolo', 'frecciarossa', 'cortocircuito', 'bulldog', 'canguro', 'meteora', 'scheggia', 'ape', 'bolide', 'tigre',
  'vortice', 'castoro', 'saetta', 'fenice', 'rombo', 'pistone', 'cometa', 'grisu'];
const COMANDI = ['tastiera', 'controller', 'controller', 'telefono'];
const METEO = ['sereno', 'sereno', 'sereno', 'nuvoloso', 'pioggia'];

export function attiva() {
  try { return new URLSearchParams(location.search).get('classificaFinta') === '1' || JSON.parse(localStorage.getItem('cubo-corse-prove') || '{}').classificaFinta === '1'; } catch { return false; }
}

function seme(testo) { let h = 2166136261; for (const c of String(testo)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

/**
 * { righe (le prime n), mio, totale } come MON.classifica. pista = voce di app.piste (lunghezza, mondo), pk = chiave
 * record, tu = il tuo nome (null = non ci sei)
 */
export function classificaFinta(pista, pk, modalita, tu, n = 50) {
  const rnd = mulberry32(seme(`${pk}|${modalita}`));
  const totale = 40 + Math.floor(rnd() * 180);
  const citta = pista.mondo === 'pacchetto', auto = citta ? CARS.slice(3, 6) : CARS.slice(0, 3);
  const base = (pista.lunghezza / (citta ? 41 : 52)) * (modalita === 'gara' ? 1.015 : 1) * (0.99 + rnd() * 0.02);
  const nomi = [...NOMI].sort(() => rnd() - 0.5);
  const mioPos = tu ? 9 + Math.floor(rnd() * 12) : 0;
  let t = base;
  const righe = [];
  for (let pos = 1; pos <= Math.min(n, totale); pos++) {
    if (pos > 1) t += 0.04 + rnd() * 0.22 * Math.pow(pos, 0.55);
    const a = auto[Math.floor(rnd() * auto.length)], g = Math.floor(rnd() * 40);
    const r = {
      pos, nome: pos === mioPos ? tu : nomi[(pos - 1) % nomi.length], tempo: Math.round(t * 1000) / 1000,
      comando: COMANDI[Math.floor(rnd() * COMANDI.length)], auto: a.nome, specId: a.id, livery: Math.floor(rnd() * LIVREE.length),
      meteo: METEO[Math.floor(rnd() * METEO.length)], data: new Date(Date.UTC(2026, 11, 18 - g, 10 + (g % 11))).toISOString(),
      mio: pos === mioPos, ghost: pos <= 10, finto: true,
    };
    righe.push(r);
  }
  return { righe, mio: righe.find((r) => r.mio) || null, totale, finta: true };
}

/** il re di ogni pista per l'elenco dei circuiti, come MON.recordMondiali: { pk: { gara, tempo } } */
export function recordFinti(piste) {
  const out = {};
  for (const { pista, pk } of piste) {
    const re = (m) => { const r = classificaFinta(pista, pk, m, null, 1).righe[0]; return r && { tempo: r.tempo, nome: r.nome, auto: r.auto, livery: r.livery }; };
    out[pk] = { gara: re('gara'), tempo: re('tempo') };
  }
  return out;
}
