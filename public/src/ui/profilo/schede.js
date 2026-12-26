// Schede della pagina del profilo (riepilogo, premi, statistiche): solo HTML, dai premi (premi.js) e dalle statistiche (sim/statistiche.js).
import { esc, comandoNorm, COMANDI } from '../record.js';
import { preferito, serie } from '../../sim/statistiche.js';
import { SBLOCCHI } from './sblocchi.js';
import { aperto, passi } from './progressi.js';
import { num, ore } from './premi.js';
import { PISTE } from './tracciati.js';
import { iconaMedaglia } from './iconamedaglia.js';

const classe = (x) => (x.tipo === 'vuoto' ? ' class="no"' : '');
const tacche = (x) => `<i class="tacche${x.tacche.length > 1 ? '' : ' una'}">${x.tacche.map((k) => `<u><em style="width:${k * 100}%"></em></u>`).join('')}</i>`;

const htmlBadge = (premi) => `<div class="bad">${premi.badge.map((x, i) => `<button data-k="badge" data-i="${i}"${classe(x)} aria-label="${esc(`${x.nome}: ${x.titolo}`)}"><img alt=""><b>${x.nome}</b>${x.tacche.length > 1 || x.conto ? tacche(x) : ''}<span>${x.sotto}</span></button>`).join('')}</div>`;
const teca = (premi, k) => `<div class="teca">${premi[k].map((x, i) => `<button data-k="${k}" data-i="${i}"${classe(x)}><img alt=""${x.coppa ? ' class="coppe"' : ''}><span>${x.nome}</span><b>${x.sotto}</b></button>`).join('')}</div>`;

/** i tempi da fare per oro, argento e bronzo, accanto alla medaglia a schermo intero; niente per coppe e badge */
export const tempiMedaglia = (x) => (x.tempi ? `<ul class="tempi">${x.tempi.map((t) => `<li${t.preso ? ' class="preso"' : ''}>${iconaMedaglia(t.tipo)}<span>${t.nome}</span><b>${t.tempo}</b><i>${t.preso ? '✓' : ''}</i></li>`).join('')}</ul>` : '');

// ------------------------------------------------------------------ riepilogo
const mensola = (premi, k, nome) => `<section class="m-${k}"><h4>${nome}</h4><div class="mensola">${premi[k].map((x, i) => `<button data-k="${k}" data-i="${i}"${classe(x)} aria-label="${esc(`${x.titolo}, ${x.nome}`)}"><img alt=""></button>`).join('')}</div></section>`;
function prossimo(ho) {
  const s = SBLOCCHI.find((x) => !aperto(x.id, ho));
  if (!s) return '';
  const parti = passi(s.id, ho), fatto = parti.reduce((a, [q, n]) => a + q / n, 0) / parti.length;
  return `<div class="prossimo"><img alt="" data-casco="${s.id}"><div><span>Prossimo casco: <b class="qualecasco"></b></span><i><em style="width:${fatto * 100}%"></em></i><span>${s.testo}: ${parti.map((x) => x.join(' su ')).join(', ')}</span></div></div>`;
}
const puliti = (st) => (st.giri ? `${Math.round((100 * st.validi) / st.giri)}%` : '—');
function riepilogo({ stat, premi, ho }) {
  const n = [[num(stat.gare.vittorie), stat.gare.vittorie === 1 ? 'vittoria' : 'vittorie'], [num(stat.gare.podi), stat.gare.podi === 1 ? 'podio' : 'podi'], [num(stat.metri / 1000), 'km'], [ore(stat.secondi / 60), 'alla guida'], [puliti(stat), 'giri puliti']];
  return `<div class="riepilogo"><div class="numeri">${n.map(([a, b]) => `<div><b>${a}</b><span>${b}</span></div>`).join('')}</div>
    <div class="coppia">${mensola(premi, 'medaglie', 'Medaglie')}${mensola(premi, 'trofei', 'Trofei')}</div>${mensola(premi, 'badge', 'Badge')}${prossimo(ho)}</div>`;
}

// ------------------------------------------------------------------ statistiche
/** sagoma della pista in piccolo, per riconoscerla senza leggere */
function sagoma({ pts }) {
  const X = pts.map((q) => q[0]), Z = pts.map((q) => q[1]), a = Math.min(...X), b = Math.min(...Z), lx = Math.max(...X) - a, lz = Math.max(...Z) - b, l = Math.max(lx, lz);
  const punto = ([x, z]) => `${(((x - a + (l - lx) / 2) / l) * 100).toFixed(1)} ${(((z - b + (l - lz) / 2) / l) * 100).toFixed(1)}`;
  return `<svg viewBox="-8 -8 116 116" aria-hidden="true"><path d="M${pts.filter((_, i) => i % 3 === 0).map(punto).join('L')}Z"/></svg>`;
}
/** barre: [nome, km, segno] */
function righe(voci) {
  const m = Math.max(1, ...voci.map((v) => v[1]));
  return `<ul class="righe">${voci.map(([nome, km, segno = '']) => `<li${km >= 0.5 ? '' : ' class="zero"'}>${segno}<span>${esc(nome)}</span><i><em style="width:${(km / m) * 100}%"></em></i><b>${num(km)}</b></li>`).join('')}</ul>`;
}
function esiti(g) {
  const v = [['vit', g.vittorie, g.vittorie === 1 ? 'vittoria' : 'vittorie'], ['pod', g.podi - g.vittorie, '2° o 3°'], ['alt', g.finite - g.podi, 'oltre il 3°'], ['rit', g.ritiri, g.ritiri === 1 ? 'ritiro' : 'ritiri']].filter((x) => x[1] > 0);
  return `<div class="esiti">${v.map(([c, q, t]) => `<div class="${c}" style="flex-grow:${q}" title="${Math.round((q / g.n) * 100)}% delle gare"><i></i><b>${num(q)}</b><span>${t}</span></div>`).join('')}</div>`;
}
function primati(st, nomePista) {
  const g = st.gare, dove = (r) => (r ? PISTE.find((p) => p.id === r.pista)?.nome || nomePista(r.pista) : 'ancora niente'), fila = serie(st.giorni).migliore;
  const v = [[st.vmax ? num(st.vmax.kmh) : '—', 'km/h', 'Velocità massima', dove(st.vmax)], [st.giroVeloce ? num(st.giroVeloce.kmh) : '—', 'km/h', 'Giro più veloce, media', dove(st.giroVeloce)],
    [g.finite ? `${(g.sommaPos / g.finite).toLocaleString('it-IT', { maximumFractionDigits: 1 })}°` : '—', '', 'Posizione media', g.finite === 1 ? 'in una gara finita' : `in ${num(g.finite)} gare finite`], [num(fila), '', 'Giorni di fila', 'la serie più lunga']];
  return `<div class="primati">${v.map(([q, u, t, s]) => `<div><b>${q}<small>${u}</small></b><span>${t}</span><span>${esc(s)}</span></div>`).join('')}</div>`;
}
function statistiche({ stat: st, app, nota }) {
  if (!st.sessioni) return '<p class="vuota">Ancora nessuna partita: le tue statistiche cominciano dalla prima gara o dal primo time trial.</p>';
  const g = st.gare, com = preferito(st.comandi), met = preferito(st.meteo);
  const piste = PISTE.map((p) => [p.nome, (st.perPista[p.id]?.metri || 0) / 1000, sagoma(p)]).sort((a, b) => b[1] - a[1]);
  const auto = Object.entries(st.perAuto).map(([k, v]) => [k, v.metri / 1000]).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const usa = [com ? `Guida soprattutto con: ${(COMANDI[comandoNorm(com.chiave)] || com.chiave).toLowerCase()}` : '', met ? `meteo ${app.nomeAtmosfera('meteo', met.chiave).toLowerCase()}` : ''].filter(Boolean).join(', ');
  return `<div class="dati">${primati(st, (id) => app.nomiPiste?.[id] || id)}
    <section><h4>Km per pista</h4>${righe(piste)}</section>
    <section><h4>${num(g.n)} ${g.n === 1 ? 'gara' : 'gare'}</h4>${esiti(g)}<h4>Km per auto</h4>${righe(auto)}</section>
    <p>${num(st.giri)} giri, ${puliti(st)} puliti. ${esc(usa)}${usa ? '. ' : ''}${esc(nota)}</p></div>`;
}

/** le linguette: [chiave, nome, quanti vinti] */
export const linguette = (premi) => [['riepilogo', 'Riepilogo'], ...[['medaglie', 'Medaglie'], ['trofei', 'Trofei'], ['badge', 'Badge']].map(([k, n]) => [k, n, `${premi[k].filter((x) => x.tipo !== 'vuoto').length}/${premi[k].length}`]), ['statistiche', 'Statistiche']];
/** d = { stat, premi, ho, app, nota } */
export function scheda(quale, d) {
  if (quale === 'riepilogo') return riepilogo(d);
  if (quale === 'badge') return htmlBadge(d.premi);
  return quale === 'statistiche' ? statistiche(d) : teca(d.premi, quale);
}
