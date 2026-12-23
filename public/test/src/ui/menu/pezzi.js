// I pezzi della schermata di partenza, come testo HTML: pista a sinistra, auto al centro, gara a destra. Nessuno stato qui:
// tutto arriva da `m` (Menu, in menu.js).
import { CARS } from '../../sim/car.js';
import { LIVREE } from '../../sim/race.js';
import { esc, fmt } from '../record.js';
import { condizioniCoppa, metriGiro } from '../profilo/coppe.js';
import { MEDAGLIE } from '../profilo/sblocchi.js';
import * as COM from '../comunicazioni.js';
import { MODI, tempo } from './primati.js';
import { nomiPista, tipi, dati } from './selettore.js';

export const DIFF = [['facile', 'Facili'], ['normale', 'Normali'], ['difficile', 'Difficili']];
export const GRIGLIA = [['ultimo', 'Ultimo'], ['caso', 'A caso'], ['pole', 'Pole']];
export const DANNI = [['estetici', 'Estetici'], ['meccanici', 'Meccanici']];
export const GHOST = [['campione', 'Campione'], ['sopra', 'Sopra di te'], ['mio', 'Il tuo'], ['no', 'Nessuno']];
const nomeDi = (L, k) => (L.find((x) => x[0] === k) || L[0])[1];
const css = (n) => `#${n.toString(16).padStart(6, '0')}`;

// ---- simboli
const ic = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const SOLE = '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>';
const BASSO = '<path d="M6.5 17a5.5 5.5 0 0 1 11 0M2 17h20M6 21h12M12 5v3.5M4.2 9.2l2 2M19.8 9.2l-2 2"/>';
const NUBE = '<path d="M7 18.5a4.3 4.3 0 0 1-.4-8.6A5.6 5.6 0 0 1 17.4 11a3.8 3.8 0 0 1-.4 7.5z"/>';
const IC_ORA = { alba: BASSO, mattina: BASSO, giorno: SOLE, oro: BASSO, tramonto: BASSO, notte: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5z"/>' };
const IC_METEO = { sereno: `${NUBE}<path d="M4 4l16 17"/>`, nuvoloso: NUBE, pioggia: `<g transform="translate(0 -3)">${NUBE}</g><path d="M8.5 18l-1 3M12.5 18l-1 3M16.5 18l-1 3"/>` };
const GIU = '<path d="M5 9l7 7 7-7"/>', SU = '<path d="M5 15l7-7 7 7"/>', SX = '<path d="M15 5l-7 7 7 7"/>', DX = '<path d="M9 5l7 7-7 7"/>';
const SI = '<path d="M5 12.5l4.5 4.5L19 7.5"/>', NO = '<path d="M6 6l12 12M18 6L6 18"/>';
const COPPA = '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>';
const MEDAGLIA = '<circle cx="12" cy="15.5" r="5.5"/><path d="M9 10.5L5.5 3h4L12 8.5 14.5 3h4L15 10.5"/>';

/** il contorno della pista come percorso SVG in un quadrato di 100, stretto intorno al disegno */
function percorso(pts) {
  const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]), x0 = Math.min(...xs), z0 = Math.min(...zs), w = Math.max(...xs) - x0, h = Math.max(...zs) - z0, k = 100 / Math.max(w, h);
  return { d: `${pts.map(([x, z], i) => `${i ? 'L' : 'M'}${((x - x0) * k).toFixed(1)},${((z - z0) * k).toFixed(1)}`).join('')}Z`, vb: `-7 -7 ${(w * k + 14).toFixed(1)} ${(h * k + 14).toFixed(1)}` };
}
/** mentre la pista si prepara il suo tracciato si disegna al posto della scena, a che punto è il lavoro */
export const carica = (m) => { const t = percorso(m.app.pista().outline); return `<div class="m-carica"><svg viewBox="${t.vb}"><path class="fondo" d="${t.d}"/><path class="fatto" pathLength="100" d="${t.d}"/></svg></div>`; };

// ---- pista e cielo
export const record = (m) => MODI.map(([k, n]) => `<button class="m-tempo ${k}" data-a="record:${k}" title="Classifica ${n}" aria-label="${n}, classifica">${tempo(m.app.pistaRecord(), k, m.app.pista())}</button>`).join('');
export const pista = (m) => {
  const p = m.app.pista(), { circuito, variante } = nomiPista(p), t = percorso(p.outline), traccia = (c, w) => `<path d="${t.d}" stroke="${c}" stroke-width="${w}"/>`;
  return `<section class="m-pista"><button class="m-nome${m.app.piste.some((x) => COM.novitaTraccia(x)) ? ' nuovo' : ''}" data-a="piste" title="Cambia circuito"><b>${esc(circuito)}</b>${variante ? `<em>${esc(variante)}</em>` : ''}${ic(GIU)}</button>
    <div class="m-scheda"><button class="m-mappa" data-a="piste" aria-label="Cambia circuito" title="Cambia circuito">${tipi(p)}<span class="rp-voce-mappa"><svg viewBox="${t.vb}" preserveAspectRatio="xMinYMid meet">${traccia('rgba(255,255,255,.2)', 8)}${traccia('#fff', 2.8)}</svg></span>${dati(p)}</button>
    <div class="m-record">${record(m)}</div></div></section>`;
};
export const cielo = (m) => {
  const s = m.app.settings, M = m.mondo(), o = M.ORE[s.ora]?.nome || '', t = M.METEO[s.meteo]?.nome || '';
  return `<div class="m-cielo"><button data-a="ora" title="Ora: ${o}. Tocca per cambiare" aria-label="Ora: ${o}">${ic(IC_ORA[s.ora] || SOLE)}</button><button data-a="meteo" title="Meteo: ${t}. Tocca per cambiare" aria-label="Meteo: ${t}">${ic(IC_METEO[s.meteo] || NUBE)}</button><span>${o}, ${t.toLowerCase()}</span></div>`;
};

// ---- auto
const maxP = Math.max(...CARS.map((c) => c.power / c.mass));
const barre = (c) => [['Potenza', c.power / c.mass / maxP], ['Aderenza', (c.mu + c.df * 0.25 - 1.8) / 0.25], ['Velocità', 1 - (c.cd - 0.43) / 0.12]].map(([n, v]) => `<span>${n}<i><em style="width:${Math.round(Math.min(1, Math.max(0.2, v)) * 100)}%"></em></i></span>`).join('');
export const auto = (m) => {
  const s = m.app.settings, c = CARS[s.car] || CARS[0];
  return `<section class="m-auto"><div class="m-quale"><button data-a="auto:-1" aria-label="Auto precedente">${ic(SX)}</button><h2>${c.nome}</h2><button data-a="auto:1" aria-label="Auto successiva">${ic(DX)}</button></div><div class="m-barre">${barre(c)}</div>
    <div class="m-colori" role="group" aria-label="Colori">${LIVREE.map((l, i) => `<button data-a="livrea:${i}" class="${i === s.livery ? 'on' : ''}" style="--c1:${css(l.base)};--c2:${css(l.sec)}" title="${l.nome}" aria-label="${l.nome}" aria-pressed="${i === s.livery}"></button>`).join('')}</div></section>`;
};

// ---- gara: giri, avversari e regole; time trial: ghost
const riga = (n, k, v, conta) => `<div class="m-riga"><span>${n}</span><div><button data-a="${k}:-1" aria-label="${n}: ${conta ? 'meno' : 'precedente'}">${conta ? '−' : ic(SX)}</button><b>${v}</b><button data-a="${k}:1" aria-label="${n}: ${conta ? 'più' : 'successivo'}">${conta ? '+' : ic(DX)}</button></div></div>`;
const acceso = (n, k, on) => `<div class="m-riga"><span>${n}</span><button class="m-si${on ? ' on' : ''}" data-a="tog:${k}" aria-pressed="${!!on}">${on ? 'Sì' : 'No'}</button></div>`;
const riassunto = (s) => (s.nAuto === 1 ? 'Da solo' : `${s.nAuto} auto, ${{ ultimo: 'parti ultimo', caso: 'posto a caso', pole: 'parti in pole' }[s.grid] || 'parti ultimo'}`);
const condizioni = (m) => condizioniCoppa(m.app.settings, metriGiro(m.app.pistaId(), m.app.pista().lunghezza));
const vale = (m) => !!MEDAGLIE[m.app.pistaId()] && (m.app.settings.modo === 'tempo' || condizioni(m).every((x) => x[1]));
/** la gara vale per la coppa (o il time trial per la medaglia)? Il «?» spiega perché */
const indicatore = (m) => {
  const tt = m.app.settings.modo === 'tempo', si = vale(m);
  return `<button class="m-vale${si ? ' si' : ''}" data-a="spiega" aria-haspopup="dialog" aria-expanded="${!!m.spiega}">${ic(tt ? MEDAGLIA : COPPA)}<span>${tt ? `${si ? 'Valido' : 'Non valido'} per la medaglia` : `Gara ${si ? '' : 'non '}valida per la coppa`}</span><i>?</i></button>`;
};
export const spiega = (m) => {
  if (!m.spiega) return '';
  const tt = m.app.settings.modo === 'tempo', t = MEDAGLIE[m.app.pistaId()];
  const corpo = !t ? '<p>Su questa pista non ci sono premi.</p>'
    : tt ? `<p>Conta il tuo giro valido migliore su questa pista.</p><ul>${['Bronzo', 'Argento', 'Oro'].map((n, i) => `<li class="${n.toLowerCase()}">${ic(MEDAGLIA)}<span>${n}</span><b>${fmt(t[i])}</b></li>`).reverse().join('')}</ul>`
      : `<p>Arriva nei primi tre rispettando tutte le condizioni. Il meteo è libero.</p><ul>${condizioni(m).map(([n, ok]) => `<li class="${ok ? 'ok' : ''}">${ic(ok ? SI : NO)}<span>${n}</span></li>`).join('')}</ul>${vale(m) ? '' : '<button class="m-metti" data-a="percoppa">Imposta tutto per la coppa</button>'}`;
  return `<div class="m-spiega" role="dialog" aria-label="${tt ? 'Medaglie' : 'Coppa'}"><header><h3>${tt ? 'Le medaglie' : 'La coppa'}</h3><button data-a="spiega" aria-label="Chiudi">✕</button></header>${corpo}</div>`;
};
/** una colonna sola col VIA in fondo. Gara e time trial sono alti uguali; le regole escono da sopra il VIA e spingono in su
 *  il resto della colonna, che è fissata in basso: fuori da lì non si muove niente */
export const gara = (m) => {
  const s = m.app.settings, tt = s.modo === 'tempo', ap = m.regole && !tt;
  return `<section class="m-gara${ap ? ' aperta' : ''}"><div class="m-modi">${[...MODI].reverse().map(([k, n]) => `<button data-a="modo:${k}" class="${s.modo === k ? 'on' : ''}" aria-pressed="${s.modo === k}">${n}</button>`).join('')}</div>
    <div class="m-cassetto base"><div>${tt ? `${riga('Ghost', 'ghost', nomeDi(GHOST, m.ghost()))}<div class="m-riga"><span>Giri</span><b class="m-sola">Quanti vuoi</b></div>` : riga('Giri', 'laps', s.laps, true) + riga('Avversari', 'diff', nomeDi(DIFF, s.diff))}</div></div>
    ${tt ? '<div class="m-riga"><span>Parti lanciato, danni spenti</span></div>' : `<button class="m-apri" data-a="regole" aria-expanded="${ap}"><span>Regole</span><em>${riassunto(s)}</em>${ic(SU)}</button>
    <div class="m-cassetto regole"><div>${riga('Auto in gara', 'nAuto', s.nAuto, true)}${riga('Partenza', 'grid', nomeDi(GRIGLIA, s.grid))}${riga('Danni', 'danni', nomeDi(DANNI, s.danni))}${acceso('Penalità limiti', 'penLimiti', s.penLimiti)}${acceso('Penalità contatti', 'penContatti', s.penContatti)}</div></div>`}
    ${indicatore(m)}<button id="go" class="go m-via" data-a="via"><i class="go-barra"></i><span class="go-testo">VIA!</span></button></section>`;
};
