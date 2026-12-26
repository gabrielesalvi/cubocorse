// Benvenuto alla prima apertura della pagina del profilo: una finestra sola che dice tutto quello che serve.
import { MAX_NOME } from '../record.js';

const KEY = 'cubo-corse-profilo-guida';
const VOCI = [
  ['Nome', `Fino a ${MAX_NOME} lettere, spazi compresi. Niente numeri né simboli.`],
  ['Bandiera', 'Cerca il tuo paese, oppure resta senza.'],
  ['Sigla', 'Tre lettere che ti rappresentano in gara. Te la proponiamo dal nome.'],
  ['Casco', 'Scegli i colori e trascinalo per girarlo. I disegni col lucchetto si sbloccano giocando.'],
];

/** già visto su questo dispositivo? */
export const benvenutoVisto = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };
/** mostra il benvenuto dentro `el` (la pagina del profilo), solo la prima volta */
export function benvenuto(el) {
  if (benvenutoVisto()) return;
  localStorage.setItem(KEY, '1');
  const box = document.createElement('div');
  box.className = 'benvenuto';
  box.innerHTML = `<div role="dialog" aria-modal="true" aria-labelledby="bentit"><h3 id="bentit">Ti diamo il benvenuto!</h3><p>Qui crei il tuo pilota. Puoi cambiare tutto quando vuoi.</p>
    <dl>${VOCI.map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('')}</dl><div class="pr-tasti"><button type="button" class="go">Cominciamo</button></div></div>`;
  el.append(box);
  const via = box.querySelector('button');
  via.onclick = () => { box.remove(); if (!document.body.classList.contains('tocco')) el.querySelector('[name=nome]').focus(); };
  via.focus();
}
