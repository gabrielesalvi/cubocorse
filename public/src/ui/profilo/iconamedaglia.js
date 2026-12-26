// Medaglia piccola in SVG, per l'HUD e gli elenchi dei tempi: quella 3D (premi3d.js) in pista costerebbe fotogrammi.
/** contorno della medaglia in un quadrato di 24 */
export const MEDAGLIA = '<circle cx="12" cy="15.5" r="5.5"/><path d="M9 10.5L5.5 3h4L12 8.5 14.5 3h4L15 10.5"/>';
/** livelli in ordine: medagliaDi() dà 0 (niente) o la posizione qui dentro più uno */
export const LIVELLI = ['bronzo', 'argento', 'oro'];
/** medaglia piena del suo metallo; i colori stanno in style.css (.med) */
export const iconaMedaglia = (tipo) => `<svg class="med ${tipo}" viewBox="0 0 24 24" aria-hidden="true"><path class="nastro" d="M9.6 11L5.5 2.5h4.6L12 6.6l1.9-4.1h4.6L14.4 11z"/><circle cx="12" cy="15.5" r="6.6"/><circle class="dentro" cx="12" cy="15.5" r="4.1"/></svg>`;
