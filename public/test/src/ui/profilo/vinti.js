// Premi appena vinti, da mostrare nei risultati: il confronto fra quelli di adesso e gli ultimi visti, salvati nel browser.
// Così un badge vinto in una partita lasciata a metà si annuncia ai risultati dopo, e una volta sola.
import { esc } from '../record.js';
import * as PIL from '../pilota.js';
import { premiDi } from './premi.js';
import { contatori, aperto } from './progressi.js';
import { SBLOCCHI } from './sblocchi.js';
import { CASCO_BASE } from './cascodati.js';
import { profilo } from './profilo.js';

const KEY = 'cubo-corse-premi-visti-v1', TIPI = ['vuoto', 'bronzo', 'argento', 'oro'];
const FOTO = { medaglie: { raggio: 1.04, yaw: -0.2, pitch: 0.1 }, trofei: { raggio: 1.09, yaw: -0.22, pitch: 0.12 }, badge: { raggio: 1.12, yaw: -0.3, pitch: 0.14 } };

/** tutti i premi vinti adesso: [{ id, livello, titolo, nome, foto() → [modello, inquadratura] }] */
function vinti() {
  const p = profilo() || { nome: '', sigla: '' }, stat = PIL.statisticheDispositivo(), tutti = premiDi(p, stat), ho = contatori(stat), out = [];
  for (const k of ['medaglie', 'trofei', 'badge']) for (const x of tutti[k]) {
    if (x.tipo !== 'vuoto') out.push({ id: `${k}:${x.id}`, livello: TIPI.indexOf(x.tipo), titolo: x.titolo, nome: x.nome, foto: () => [x.fai(false), FOTO[k]] });
  }
  for (const s of SBLOCCHI) if (Object.keys(s.serve).length && aperto(s.id, ho)) {
    out.push({ id: `casco:${s.id}`, livello: 1, titolo: 'Nuovo disegno del casco', nome: '', disegno: s.id, foto: async () => {
      const { casco, vista } = await import('./casco3d.js');
      return [casco({ ...(p.casco || CASCO_BASE), d: s.id }), vista(s.id)];
    } });
  }
  return out;
}
const leggi = () => { try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); return d && typeof d === 'object' ? d : null; } catch { return null; } };
const segna = (v) => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(v.map((x) => [x.id, x.livello])))); } catch { /* spazio pieno: si riannunciano */ } };

/** all'inizio di una partita: chi ha già dei premi da prima dell'avviso non se li vede annunciare tutti insieme */
export function preparaVinti() { if (!leggi()) segna(vinti()); }
/** premi nuovi (o saliti di livello) dall'ultima volta; da qui in poi contano come visti */
export function nuoviPremi() {
  const visti = leggi(), v = vinti();
  segna(v);
  return visti ? v.filter((x) => x.livello > (+visti[x.id] || 0)) : [];
}

/** scrive l'avviso in `el` (vuoto se non c'è niente di nuovo); le immagini arrivano dopo, una alla volta */
export async function mostraVinti(el) {
  const nuovi = nuoviPremi();
  el.innerHTML = '';
  if (!nuovi.length) return;
  const { DISEGNI } = await import('./casco3d.js');
  const nome = (x) => x.nome || DISEGNI.find((d) => d[0] === x.disegno)[1];
  el.innerHTML = `<h4>${nuovi.length > 1 ? 'Hai vinto' : 'Nuovo premio'}</h4><ul>${nuovi.map((x) => `<li><img alt=""><span><b>${esc(x.titolo)}</b>${esc(nome(x))}</span></li>`).join('')}</ul>`;
  const img = [...el.querySelectorAll('img')], { fotografa, chiudiStudio } = await import('./studio.js');
  try {
    for (const [k, x] of nuovi.entries()) {
      await new Promise((r) => setTimeout(r, 60));
      if (!img[k].isConnected) break;     // risultati già lasciati
      const [modello, vista] = await x.foto();
      img[k].src = fotografa(modello, { ...vista, lato: 160 });
    }
  } finally { chiudiStudio(); }
}
