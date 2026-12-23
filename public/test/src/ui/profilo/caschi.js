// Caschi in piccolo per HUD, risultati e menu. In gara non si disegna niente in 3D: quelli dell'IA stanno in caschi-ia.webp
// (tools/caschi-ia.py, nell'ordine di PILOTI), quello del giocatore si fotografa nel menu e resta salvato.
import { esc } from '../record.js';
import { profilo } from './profilo.js';

const KEY = 'cubo-corse-casco-img', LATO = 96;
let mia = null, pronta = false;
// il numero va alzato quando cambia l'aspetto dei caschi: le foto già salvate si rifanno
const chiave = (p) => `4${JSON.stringify(p.casco)}`;
function salvata(p) {
  try { mia ||= JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { mia = null; }
  return p && mia?.k === chiave(p) && /^data:image\/(png|webp);base64,[A-Za-z0-9+/=]+$/.test(mia.url) ? mia.url : '';
}
/** fotografa il casco del giocatore, se è cambiato. Apre un disegno 3D a parte e lo richiude subito */
export async function preparaMio() {
  const p = profilo();
  if (!p || salvata(p)) return;
  const [{ casco, vista }, { fotografa, chiudiStudio }] = await Promise.all([import('./casco3d.js'), import('./studio.js')]);
  try { mia = { k: chiave(p), url: fotografa(casco(p.casco), { ...vista(p.casco.d), lato: LATO }) }; } finally { chiudiStudio(); }
  try { localStorage.setItem(KEY, JSON.stringify(mia)); } catch { /* spazio pieno: si rifà alla prossima apertura */ }
  mostraMio();
  dispatchEvent(new CustomEvent('casco'));
}
/** la foto sta in una variabile di stile: l'HUD si riscrive 4 volte al secondo e un <img> nuovo ogni volta lampeggerebbe */
export function mostraMio() { const u = salvata(profilo()); pronta = !!u; if (u) document.documentElement.style.setProperty('--casco-mio', `url(${u})`); }
export const SAGOMA = '<svg class="casco" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14a9 9 0 0 1 18-1.500l-2 7H7l-4-2z" fill="currentColor" opacity=".45"/></svg>';
/** casco del giocatore, o una sagoma se non c'è ancora la foto */
export const cascoMio = () => (pronta ? '<i class="casco mio"></i>' : SAGOMA);
/** casco di un'auto in gara (car.pilota = posto in PILOTI) */
export const cascoAuto = (car) => (car.isPlayer ? cascoMio() : `<i class="casco ia" style="background-position:${(car.pilota / 9) * 100}% 0"></i>`);
/** casco, sigla e nome di un'auto in gara */
export const chiGuida = (car, dopo = '') => `${cascoAuto(car)}<span class="sg">${esc(car.sigla)}</span><span class="nm">${esc(car.nome)}${dopo}</span>`;
