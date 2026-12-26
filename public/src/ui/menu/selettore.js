// Selettore dei circuiti, uguale nel menu e nella pagina dei record: una scheda per pista coi due primati.
import { outlineSVG } from '../ui.js';
import { chiaveRecord, versionePista } from '../versioni.js';
import * as COM from '../comunicazioni.js';
import { esc } from '../record.js';
import { PORTO, COLLINE } from '../../sim/tracks.js';
import { MODI, tempo } from './primati.js';

export const km = (m) => `${(m / 1000).toLocaleString('it-IT', { maximumFractionDigits: 2 })} km`;
/** circuito e variante di una pista («Roncacircuit», «Nenni»; Monza senza variante) */
export const nomiPista = (p) => (p.mondo === 'pacchetto' ? { circuito: p.circuitoNome || p.nome, variante: p.variante || '' } : { circuito: p.nome.replace(/^Autodromo (delle|di) /, ''), variante: '' });
export const pidDi = (p) => (p.mondo === 'voxel' ? p.id : `${p.id}-${p.versioni.at(-1).k}`);
// curve: i pacchetti le hanno contate; per le piste a cubetti quelle numerate dei circuiti veri, le nominate degli altri
const CURVE = { monza: 11, spa: 19, porto: PORTO.curve?.length, colline: COLLINE.curve?.length };
export const curveDi = (p) => p.curve || CURVE[p.id] || null;
/** che pista è: vera (rifatta dai dati del circuito), originale (inventata), sulle strade vere (inventata su una mappa reale);
 *  e se è un cittadino o un autodromo */
const TIPI = {
  vero: { nome: 'Reale', titolo: 'Circuito reale, rifatto dai dati veri', ic: '<path d="M4 21V4h12l-2 4 2 4H6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' },
  originale: { nome: 'Originale', titolo: 'Circuito originale, inventato', ic: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' },
  mappa: { nome: 'Mappa reale', titolo: 'Inventato sulle strade vere di un paese', ic: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' },
  citta: { nome: 'Cittadino', titolo: 'Circuito cittadino', ic: '<path d="M3 21V9l5-3v15M8 21V4h8v17M16 21v-9l5 2v7M2 21h20M11 8h2M11 12h2M11 16h2" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>' },
  autodromo: { nome: 'Autodromo', titolo: 'Autodromo permanente', ic: '<path d="M7 5h10a5 5 0 010 10h-3l-3 4H7a5 5 0 010-10h3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="7" cy="14" r="1.4" fill="currentColor"/>' },
};
const VERI = new Set(['monza', 'spa']);
const tipoDi = (p) => (p.mondo === 'pacchetto' ? 'mappa' : VERI.has(p.id) ? 'vero' : 'originale');
const genereDi = (p) => (p.mondo === 'pacchetto' || /^Cittadino/.test(p.sottotitolo || '') ? 'citta' : 'autodromo');
const icona = (k) => `<span class="rp-tipo" title="${TIPI[k].titolo}"><svg viewBox="0 0 24 24" aria-hidden="true">${TIPI[k].ic}</svg><small>${TIPI[k].nome}</small></span>`;
export const tipi = (p) => `<span class="rp-voce-tipi">${icona(tipoDi(p))}${icona(genereDi(p))}</span>`;
export const dati = (p) => `<span class="rp-voce-dati"><span><small>Lunghezza</small>${km(p.lunghezza)}</span><span><small>Curve</small>${curveDi(p) ?? '—'}</span></span>`;

/** riempie `box`; scelto(pista) e chiudi() dicono che cosa ha fatto il giocatore */
export function mostraSelettore(box, { piste, scelta, scelto, chiudi }) {
  box.innerHTML = `<div class="rp-scelta-testa"><h3>Scegli il circuito</h3><button class="ico rp-scelta-chiudi" aria-label="Chiudi">✕</button></div>
    <div class="rp-carte">${piste.map((p) => {
      const { circuito, variante } = nomiPista(p);
      return `<button class="rp-voce${p === scelta ? ' sel' : ''}${COM.novitaTraccia(p) ? ' nuovo' : ''}" data-t="${esc(p.id)}">${tipi(p)}
        <span class="rp-voce-mappa">${outlineSVG(p.outline)}</span><b>${esc(circuito)}</b><em>${esc(variante)}</em>${dati(p)}<span class="rp-voce-re"></span></button>`;
    }).join('')}</div>`;
  box.classList.remove('hidden'); box.scrollTop = 0;
  box.querySelector('.rp-scelta-chiudi').onclick = chiudi;
  box.querySelectorAll('.rp-voce').forEach((b) => { b.onclick = () => scelto(piste.find((p) => p.id === b.dataset.t)); });
  tempiSelettore(box, piste);
  box.querySelector('.rp-voce.sel')?.focus({ preventScroll: true });
}
/** i due primati in ogni scheda */
export function tempiSelettore(box, piste) {
  box.querySelectorAll('.rp-voce').forEach((b) => {
    const p = piste.find((x) => x.id === b.dataset.t), pid = pidDi(p), pk = chiaveRecord(pid, versionePista(pid));
    b.querySelector('.rp-voce-re').innerHTML = MODI.map(([m, n]) => `<span class="m-tempo ${m}" title="${n}">${tempo(pk, m, p)}</span>`).join('');
  });
}
