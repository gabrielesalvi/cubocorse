// Landmark modellati uno per uno (22-12-2026). L'Hotel President si riconosce dalla chiave `su_misura` in circuito.landmark[].modello; gli altri
// dall'id del landmark, così i pacchetti non vanno rigenerati. Chi non è in elenco passa a landmark.js come sempre: `volumi` resta nel
// pacchetto ed è il ripiego. Nell'indirizzo: ?president=realistico = hotel nella versione realistica; ?landmark=prima = i modelli e i
// distributori di prima del 22-12 (per i confronti).
import { landmarkDettagliati, pip } from './landmark.js';
import { president, muroPresident } from './landmark-president.js';
import { presidentGioco } from './landmark-president-gioco.js';
import { castello, aurora, casaOratorio, oratorio, farmaciaComunale, biblioteca, edicolaRoma, sartoria } from './landmark-gioco-centro.js';
import { vizietto, boqueria, casaRossa, comproOro, farmaciaBortolotti } from './landmark-gioco-martiri.js';
import { palazzetto, demenego, colleblu, porticiMartiri, barGiusy, fontana } from './landmark-gioco-sud.js';
import { sanBernardino, municipio, villaRodolfi, berardiManzoni } from './landmark-gioco-piazza.js';
import { elementiPubblico, offsetVettori } from './pubblico.js';
import { distributori as distributoriPrima } from './distributori.js';
import { distributori as distributoriGioco, chioschi } from './distributori-gioco.js';

const url = () => new URLSearchParams(globalThis.location?.search || ''), prima = () => url().get('landmark') === 'prima';
const PREDEFINITO = 'gioco', VERSIONI = { realistico: president, gioco: presidentGioco };
const MODELLI = { president: { fai: (t) => (VERSIONI[url().get('president')] || VERSIONI[PREDEFINITO])(t), muro: muroPresident } };
const PER_ID = { castello, aurora, casa_oratorio: casaOratorio, oratorio, farmacia_comunale: farmaciaComunale, biblioteca, edicola_roma: edicolaRoma, sartoria, vizietto, boqueria, casa_rossa: casaRossa, compro_oro: comproOro, farmacia_bortolotti: farmaciaBortolotti,
  palazzetto, demenego, colleblu, portici_martiri: porticiMartiri, bar_giusy: barGiusy, san_bernardino: sanBernardino, municipio };
// volumi senza landmark nei dati che fanno parte dell'edificio (viste nelle foto): li disegna il modello, non il costruttore dei palazzi
// osm-285100225: blocco di OpenStreetMap davanti al portale del castello che nel DBT e nella foto di luglio 2024 non c'è: non si disegna
const ADOTTATI = { castello: ['RLB-c23902df', 'osm-285100225'], farmacia_comunale: ['RLB-27c802d5'], palazzetto: ['osm-179633330', 'osm-179633331'], san_bernardino: ['RLB-6c0a9024'] };
// landmark che nel pacchetto non ci sono: `volumi` = edifici generici che il modello sostituisce (il primo deve esserci), nessuno = arredo su terreno libero
const AGGIUNTI = { villa_rodolfi: { nome: 'Villa Rodolfi (via Roma)', volumi: ['RLB-e493a8aa', 'RLB-217fd282'], fai: villaRodolfi }, berardi_manzoni: { nome: 'Residenza Berardi Manzoni', volumi: ['RLB-ed8c275e', 'osm-180718271'], fai: berardiManzoni },
  fontana: { nome: 'Vasca delle ninfee (parco)', volumi: [], posto: [414.6, 628.8, 16.4], fai: fontana } };   // posto = [x, y, raggio]: se lì c'è una tribuna (ipotesi o editor) il landmark non si disegna

// i modelli per id hanno coordinate fisse: valgono solo con l'origine dei percorsi di Roncadelle (un «castello» di un altro paese resta a landmark.js)
/** come landmarkDettagliati, più `muri(linee)` = recinzioni senza i muretti che un modello su misura ridisegna. versioni (facoltativo): per non mettere niente su pista e vie di fuga */
export function landmarkCircuito(circuito, contesto, terreno, versioni = null) {
  const o = circuito.origine || {}, nuovi = !prima() && Math.abs(o.lat - 45.5195) < 1e-6 && Math.abs(o.lon - 10.14485) < 1e-6, trova = (id) => contesto.edifici.find((e) => String(e.id).startsWith(id)), ha = (id) => !!trova(id), tutti = circuito.landmark || [];
  const modello = (l) => MODELLI[l.modello?.su_misura] || (nuovi && Object.hasOwn(PER_ID, l.id) ? { fai: PER_ID[l.id] } : null);
  const mio = (l) => modello(l) && contesto.edifici.some((e) => e.landmark === l.id);
  const su = tutti.filter(mio), R = landmarkDettagliati({ ...circuito, landmark: tutti.filter((l) => !mio(l)) }, contesto, terreno), tolti = [];
  const vietati = []; for (const V of Object.values(versioni || {})) for (const k of ['pista', 'fuga_asfalto', 'fuga_erba', 'fuga_ghiaia', 'pit']) for (const p of V.livelli?.[k]?.poligoni || []) vietati.push(p.anello);
  const libero = (x, y, m = 1) => ![[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].some(([a, b]) => vietati.some((A) => pip(x + a, y + b, A)));
  const tribune = Object.values(versioni || {}).flatMap((V) => elementiPubblico(V.livelli?.pubblico)).filter((e) => e.forma === 'gradinata' && e.punti?.length > 1).map((e) => { const F = e.punti, o = offsetVettori(F, e.verso || 1), d = e.profondita || 8; return [...F, ...F.map((q, i) => [q[0] + o[i][0] * d, q[1] + o[i][1] * d]).reverse()]; });
  const occupato = ([x, y, r]) => tribune.some((A) => pip(x, y, A) || A.some((a, i) => { const b = A[(i + 1) % A.length], dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a[0] + dx * u - x, a[1] + dy * u - y) < r; }));
  const rialzi = terreno.rialzi = [];
  for (const l of su) {
    if (nuovi) for (const id of ADOTTATI[l.id] || []) { const e = trova(id); if (e && !e.landmark) e.landmark = l.id; }
    const M = modello(l), g = M.fai(terreno, ha, libero); R.ids.add(l.id); if (M.muro) tolti.push(M.muro); if (!g) continue; rialzi.push(...(g.userData.rialzi || []));
    const livello = l.etichetta === false || l.modello?.etichetta === false ? 'Edificio (dettagliato)' : 'Landmark';
    g.traverse((m) => { if (m.isMesh) m.userData.pick = () => ({ livello, elemento: l.nome, fonte: l.modello?.fonte }); }); R.gruppo.add(g);
  }
  if (nuovi) for (const [id, A] of Object.entries(AGGIUNTI)) {
    const V = A.volumi.map(trova); if ((V.length && (!V[0] || V[0].landmark)) || (A.posto && occupato(A.posto))) continue; const g = A.fai(terreno, ha, libero); if (!g) continue; rialzi.push(...(g.userData.rialzi || []));
    for (const e of V) if (e && !e.landmark) e.landmark = id; R.ids.add(id); g.traverse((m) => { if (m.isMesh) m.userData.pick = () => ({ livello: 'Landmark', elemento: A.nome }); }); R.gruppo.add(g);
  }
  if (nuovi) for (const D of circuito.distributori || []) if ((contesto.pensiline || []).some((p) => p.id === D.pensilina)) for (const id of chioschi[D.pensilina] || []) { const e = trova(id); if (e && !e.landmark) { e.landmark = 'chiosco-distributore'; R.ids.add(e.landmark); } }
  return { ...R, muri: (linee) => (tolti.length ? linee.filter((q) => !tolti.some((f) => f(q))) : linee) };
}
/** distributori di carburante nello stile dei landmark (o quelli di prima con ?landmark=prima) */
export const distributori = (...a) => (prima() ? distributoriPrima : distributoriGioco)(...a);
