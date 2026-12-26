// Medaglie, coppe e badge del giocatore, coi suoi dati: per ognuno il testo e il modello 3D da mostrare.
import { fmt, board, comandoNorm } from '../record.js';
import { chiaveRecord, storiaPista } from '../versioni.js';
import { serie } from '../../sim/statistiche.js';
import { CARS } from '../../sim/car.js';
import { coppe } from './coppe.js';
import { giroMigliore, medagliaDi } from './progressi.js';
import { MEDAGLIE, giriCoppa } from './sblocchi.js';
import { PISTE } from './tracciati.js';
import { medaglia, coppa, ombra, METALLI } from './premi3d.js';
import { spillaDi } from './badge3d.js';
import { LIVELLI } from './iconamedaglia.js';

const POSTI = ['oro', 'argento', 'bronzo'];
const maiusc = (t) => t[0].toUpperCase() + t.slice(1), di = (t) => (t === 'bronzo' ? `di ${t}` : `d'${t}`);
export const num = (x) => Math.round(x).toLocaleString('it-IT', { useGrouping: 'always' });
/** minuti scritti in ore e minuti */
export const ore = (m) => (m < 60 ? `${Math.floor(m)} min` : `${Math.floor(m / 60)} h${m % 60 >= 1 ? ` ${String(Math.floor(m % 60)).padStart(2, '0')}` : ''}`);
const decimi = (s) => fmt(s).slice(0, -2), giorno = (iso) => String(iso || '').slice(0, 10).split('-').reverse().join('-');
const conUnita = (u) => (x) => `${num(x)} ${u}`;

const giroPulito = (id) => storiaPista(id).some(({ v }) => ['gara', 'tempo'].some((cat) => board(chiaveRecord(id, v), cat).length));
/** badge: [id, nome, cosa serve, soglie, a che punto è (dalle statistiche), come si scrive]. Tre soglie = bronzo, argento, oro; una = si vince e basta */
const BADGE = [
  ['gara', 'Prima gara', 'Finisci una gara', [1], (s) => s.gare.finite, conUnita('gare')],
  ['km', 'Macinachilometri', 'Percorri tanti chilometri', [250, 1000, 5000], (s) => s.metri / 1000, conUnita('km')],
  ['puliti', 'Dentro le righe', 'Fai giri puliti, senza tagliare', [50, 100, 250], (s) => s.validi, conUnita('giri')],
  ['fila', 'Sempre in pista', 'Gioca più giorni di fila', [3, 7, 30], (s) => serie(s.giorni).migliore, conUnita('giorni')],
  ['pioggia', 'Sotto la pioggia', 'Guida sotto la pioggia', [15, 60, 300], (s) => (s.meteo.pioggia || 0) / 60, ore],
  ['notte', 'Notturno', 'Guida di notte', [15, 60, 300], (s) => (s.ore.notte || 0) / 60, ore],
  ['auto', 'Collezionista', `Guida tutte e ${CARS.length} le auto`, [CARS.length], (s) => CARS.filter((c) => s.perAuto[c.nome]?.metri > 0).length, conUnita('auto')],
  ['mondo', 'Giramondo', 'Fai un giro pulito su tutte le piste', [PISTE.length], () => PISTE.filter((p) => giroPulito(p.id)).length, conUnita('piste')],
  ['comandi', 'Polivalente', 'Corri con tastiera, controller e telefono', [3], (s) => new Set(Object.keys(s.comandi).map(comandoNorm)).size, conUnita('comandi')],
  ['macchia', 'Senza macchia', 'Vinci a difficile senza penalità', [1], () => coppe().pulite, conUnita('vittorie')],
];
function badge([id, nome, serve, soglie, conta, scrivi], stat) {
  const q = conta(stat), aLivelli = soglie.length > 1, l = soglie.filter((s) => q >= s).length, tipo = !l ? 'vuoto' : aLivelli ? LIVELLI[l - 1] : 'oro';
  const poi = soglie[l], conto = poi > 1 ? `${scrivi === ore ? ore(q) : num(Math.floor(q))} di ${scrivi(poi)}` : '';
  return { id, nome, tipo, serve, conto, spilla: true, sotto: conto || (aLivelli ? maiusc(tipo) : serve),
    tacche: soglie.map((s, k) => { const da = soglie[k - 1] || 0; return Math.max(0, Math.min(1, (q - da) / (s - da))); }),
    titolo: !l ? 'Badge da vincere' : aLivelli ? `Badge ${di(tipo)}` : 'Badge vinto',
    testo: [serve, ...(aLivelli ? soglie.map((s, k) => `${maiusc(LIVELLI[k])}: ${scrivi(s)}`) : []), ...(conto ? [`Sei a ${conto}`] : [])],
    fai: (fine) => spillaDi(id, fine, l ? null : ombra(fine), METALLI[tipo]?.[0]) };
}
function medagliaPista(p, firma) {
  const giro = giroMigliore(p.id), l = medagliaDi(p.id, giro?.tempo), tipo = l ? LIVELLI[l - 1] : 'vuoto', poi = l < 3 ? [maiusc(LIVELLI[l]), decimi(MEDAGLIE[p.id][l])] : null;
  return { id: p.id, nome: p.nome, tipo, sotto: l ? fmt(giro.tempo) : poi.join(' a '), titolo: l ? `Medaglia ${di(tipo)}` : 'Medaglia da vincere',
    testo: [giro ? `Il tuo tempo: ${fmt(giro.tempo)}` : 'Fai un giro valido nel time trial entro questi tempi'],
    tempi: LIVELLI.map((t, k) => ({ tipo: t, nome: maiusc(t), tempo: decimi(MEDAGLIE[p.id][k]), preso: k < l })).reverse(),
    fai: (fine) => medaglia({ pista: p.nome, pts: p.pts, tipo, retro: l ? [fmt(giro.tempo), firma, giorno(giro.data)] : null }, fine) };
}
function coppaPista(p, firma, c) {
  const tipo = c ? POSTI[c.pos - 1] : 'vuoto', regola = `Difficile, almeno ${giriCoppa(p.L)} giri, 10 auto, partenza da ultimo, penalità (limiti e contatti) e danni meccanici attivi`;
  return { id: p.id, nome: p.nome, tipo, coppa: true, sotto: c ? `${c.pos}° posto` : 'Da vincere', titolo: c ? `${c.pos}° posto a difficile` : 'Coppa da vincere',
    testo: [!c ? 'Arriva nei primi 3' : c.pos > 1 ? 'Vinci la gara per la coppa d\'oro' : '', regola].filter(Boolean),
    fai: (fine) => coppa({ pista: p.nome, pts: p.pts, tipo, fronte: [c ? `${c.pos}° posto · Difficile` : 'Difficile'], retro: c ? [firma, fmt(c.tempo), giorno(c.data)] : null }, fine) };
}
/** { medaglie, trofei, badge }: ogni premio ha nome, tipo ('vuoto' se non è vinto), testi e fai(fine) = modello 3D */
export function premiDi(p, stat) {
  const firma = `${p.sigla} · ${p.nome}`, vinte = coppe().piste;
  return { medaglie: PISTE.map((x) => medagliaPista(x, firma)), trofei: PISTE.map((x) => coppaPista(x, firma, vinte[x.id])), badge: BADGE.map((b) => badge(b, stat)) };
}
