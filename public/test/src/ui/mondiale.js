// Classifica mondiale, lato gioco (fase 3, 30-11-2026). Il server è server/worker.js (Cloudflare) o, per le prove,
// server/locale.mjs su questa macchina. Niente login: al primo invio il gioco crea un giocatore anonimo e tiene nel
// browser id, segreto e codice di recupero (CUBO-XXXX-XX), che si mostra nel pannello Record per ritrovarsi altrove.
// Qui niente DOM all'avvio del modulo: lo importa anche il server (attraverso nomi.js).

import { pulisciNome } from './record.js';
import { apriGhost, CANALI, CANALI_VECCHI } from '../sim/ghostdati.js';
import { unisci } from '../sim/statistiche.js';

const KEY = 'cubo-corse-mondiale-v1', KEY_URL = 'cubo-corse-classifica-url';
/** indirizzo della classifica pubblica (Cloudflare Worker + D1, deploy del 02-12-2026 col «vai» di Gabriele) */
export const PUBBLICA = 'https://cubo-corse-classifica.gabrielesalvi.workers.dev';
const ATTESA = 8000;

/** server ammessi → la sua origine, o null. Il gioco manda al server il segreto del giocatore e mette nella pagina quello
 *  che riceve: un link non deve poterlo portare su un server qualsiasi. Valgono quello pubblico, il simulatore su questa
 *  macchina (http su localhost, 127.0.0.1 o un indirizzo Tailscale 100.64-127.x.x, qualsiasi porta) e i server finti dei
 *  test nel dominio riservato .test, che su internet non esiste. */
export function ammesso(u) {
  let x;
  try { x = new URL(u); } catch { return null; }
  if (x.username || x.password) return null;
  if (x.origin === PUBBLICA) return PUBBLICA;
  const h = x.hostname;
  if (x.protocol === 'http:' && (h === 'localhost' || h === '127.0.0.1' || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.\d{1,3}\.\d{1,3}$/.test(h))) return x.origin;
  if (x.protocol === 'https:' && h.endsWith('.test')) return x.origin;
  return null;
}

/** indirizzo del server, o null se la classifica mondiale non c'è.
 *  ?classifica=URL lo fissa (resta anche per l'app sulla Home), se è fra quelli ammessi; ?classifica=0 lo spegne,
 *  ?classifica=1 torna al predefinito. Senza: aperto da questa macchina (localhost o Tailscale, porta del gioco) →
 *  simulatore locale sulla porta 8787. */
export function server() {
  try {
    const q = new URLSearchParams(location.search).get('classifica');
    if (q === '1') localStorage.removeItem(KEY_URL);
    else if (q === '0' || (q && ammesso(q))) localStorage.setItem(KEY_URL, q);
    else if (q) console.warn('classifica: server non ammesso, resta quello di prima', q);
    const s = localStorage.getItem(KEY_URL);
    if (s === '0') return null;
    if (s) { const a = ammesso(s); if (a) return a; localStorage.removeItem(KEY_URL); }   // salvato da una versione vecchia
  } catch { /* storage bloccato */ }
  const h = location.hostname;
  if (location.protocol === 'http:' && (h === 'localhost' || h === '127.0.0.1' || /^100\.\d+\.\d+\.\d+$/.test(h))) return `http://${h}:8787`;
  return PUBBLICA;
}

function leggi() { try { return JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch { return {}; } }
function scrivi(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* pazienza */ } }
/** il giocatore di QUESTO server (cambiando server, è un altro giocatore) */
function io() { const d = leggi(); return d.server === server() ? d : {}; }
export const idGiocatore = () => io().id || null;
export const nomeGiocatore = () => io().nome || '';
export const codiceRecupero = () => io().codice || '';

async function chiama(metodo, via, corpo) {
  const s = server();
  if (!s) throw new Error('classifica mondiale spenta');
  const g = io(), h = { 'Content-Type': 'application/json' };
  if (g.id) h.Authorization = `Cubo ${g.id}.${g.segreto}`;
  const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ATTESA);
  try {
    const r = await fetch(s + via, { method: metodo, headers: h, body: corpo ? JSON.stringify(corpo) : undefined, signal: ctl.signal, cache: 'no-store' });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) { const e = new Error(testo(j.errore, 120) || `errore ${r.status}`); e.stato = r.status; throw e; }
    return j;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('il server non risponde');
    if (e instanceof TypeError) throw new Error('server non raggiungibile');
    throw e;
  } finally { clearTimeout(t); }
}

/** il giocatore esiste sul server col nome giusto (lo crea al primo invio, cambia il nome se è diverso) */
export async function assicuraGiocatore(nome) {
  let g = io();
  if (!g.id) {
    const r = accesso(await chiama('POST', '/giocatore', { nome }));
    g = { ...g, server: server(), id: r.id, segreto: r.segreto, codice: r.codice, nome: r.nome, chiesto: nome, inviati: g.inviati || {} };
    scrivi(g);
    await avvisaGiocatore();
  } else if (nome && nome !== g.nome && nome !== g.chiesto) {
    // un server più vecchio del gioco può accorciare il nome: ci si ricorda quello chiesto per non ripeterlo a ogni giro
    const r = await chiama('POST', '/nome', { nome });
    g = { ...io(), nome: pulisciNome(r.nome), chiesto: nome }; scrivi(g);
  }
  return g;
}

/** manda un giro col suo ghost: { pista, modalita, tempo, nome, comando, auto, meteo, ora, fisica, guida, gioco, ghost } →
 *  { migliorato, tempo, pos, totale } */
export async function inviaGiro(v) {
  const g = await assicuraGiocatore(v.nome);
  const { nome, ...resto } = v;
  const r = esito(await chiama('POST', '/tempo', resto));
  const d = io(); d.inviati = d.inviati || {}; const k = `${v.pista}|${v.modalita}`;
  if (!(d.inviati[k] <= r.tempo)) d.inviati[k] = r.tempo;
  scrivi(d);
  return { ...r, nome: g.nome };
}

export const classifica = async (pista, modalita, n = 10) => {
  const r = await chiama('GET', `/classifica?pista=${encodeURIComponent(pista)}&modalita=${encodeURIComponent(modalita)}&n=${n}&g=${idGiocatore() || ''}`);
  return { righe: lista(r.righe).map(riga), mio: r.mio ? riga(r.mio) : null, totale: intero(r.totale) ?? 0 };
};
export const statoServer = async () => { const r = await chiama('GET', '/stato'); return { ok: !!r.ok, piste: lista(r.piste).map((x) => testo(x)) }; };

/** nome già usato da un ALTRO giocatore? (nomi.js, mentre si scrive) */
export async function nomeUsato(nome) {
  if (!server()) return false;
  try { return !!(await chiama('GET', `/nome?n=${encodeURIComponent(nome)}&g=${idGiocatore() || ''}`)).usato; } catch { return false; }
}

/** codice di recupero da un altro dispositivo: questo browser diventa quel giocatore */
export async function recupera(codice) {
  const r = accesso(await chiama('POST', '/recupera', { codice }));
  const vecchio = io();
  scrivi({ server: server(), id: r.id, segreto: r.segreto, codice: String(codice).toUpperCase().trim(), nome: r.nome, inviati: vecchio.id === r.id ? vecchio.inviati : {} });
  await avvisaGiocatore();
  return r;
}

/** record del dispositivo che hanno il ghost e non sono ancora sul server (time trial: un ghost per pista).
 *  `ghost` = elenco { pista: 'id@vN', g } da gfx/ghost.js; `piste` = piste accettate dal server */
export function daMandare(ghost, piste) {
  const d = io(), inv = d.inviati || {};
  return ghost.filter(({ pista, g }) => piste.includes(pista) && !(inv[`${pista}|tempo`] <= g.tempo) && !(d.rifiutati || {})[`${pista}|${g.tempo}`]);
}
/** «no grazie» ai record del dispositivo: non si chiede più finché non ne arriva uno nuovo */
export function segnaRifiutati(lista) {
  if (!server()) return;
  const d = io(); d.server = server(); d.rifiutati = d.rifiutati || {};
  for (const { pista, g } of lista) d.rifiutati[`${pista}|${g.tempo}`] = 1;
  scrivi(d);
}

// ------------------------------------------------------------------ 30-11 sera: sessioni, storico, record, sfide
const KEY_CODA = 'cubo-corse-mondiale-coda', MAX_CODA = 30;
const leggiCoda = () => { try { return JSON.parse(localStorage.getItem(KEY_CODA) || '[]'); } catch { return []; } };
const scriviCoda = (c) => { try { localStorage.setItem(KEY_CODA, JSON.stringify(c.slice(-MAX_CODA))); } catch { /* spazio pieno: si perde */ } };
export const sessioniInCoda = () => leggiCoda().filter((x) => x.server === server()).length;

/** errore che passa da solo: server che non risponde, guasto del server (5xx), troppe richieste (429). La sessione resta
 *  in coda. Gli altri (4xx) sono un no del server: riprovare non serve */
const temporaneo = (e) => !e.stato || e.stato >= 500 || e.stato === 429 || e.stato === 408;
const nuovaChiave = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** una sessione intera (tutti i giri, validi e no; ghost del giro valido migliore). Se il server non risponde o ha un
 *  guasto resta in coda e parte al prossimo invio o a mandaCoda(). La chiave casuale va col primo invio e coi successivi:
 *  se la risposta si perde e la sessione riparte, il server la riconosce e non la salva due volte.
 *  → risposta del server, oppure { inCoda: true } */
export async function inviaSessione(v) {
  if (!v.chiave) v = { ...v, chiave: nuovaChiave() };
  try {
    const r = await mandaUna(v);
    mandaCoda();
    return r;
  } catch (e) {
    if (!temporaneo(e)) throw e;
    const c = leggiCoda(); c.push({ server: server(), v }); scriviCoda(c);
    return { inCoda: true, motivo: e.message };
  }
}
async function mandaUna(v) {
  const { nome, ...resto } = v;
  const g = await assicuraGiocatore(nome);
  const r = esito(await chiama('POST', '/sessione', resto));
  if (r.tempo != null) { const d = io(); d.inviati = d.inviati || {}; const k = `${v.pista}|${v.modalita}`; if (!(d.inviati[k] <= r.tempo)) d.inviati[k] = r.tempo; scrivi(d); }
  _record = null;
  return { ...r, nome: g.nome };
}
let _mandando = false;
/** manda le sessioni rimaste in coda (all'avvio e dopo ogni invio riuscito); ritorna quante ne ha mandate */
export async function mandaCoda() {
  if (_mandando || !server()) return 0;
  _mandando = true;
  let fatte = 0;
  try {
    for (;;) {
      const c = leggiCoda(), i = c.findIndex((x) => x.server === server());
      if (i < 0) break;
      try { await mandaUna(c[i].v); } catch (e) { if (temporaneo(e)) break; }   // rifiutata dal server: si toglie lo stesso
      const d = leggiCoda(); const j = d.findIndex((x) => x.server === server() && JSON.stringify(x.v) === JSON.stringify(c[i].v));
      if (j >= 0) d.splice(j, 1);
      scriviCoda(d); fatte++;
    }
  } finally { _mandando = false; }
  return fatte;
}

/** i tuoi tentativi su una pista e modalità (solo i tuoi, col tuo segreto); null se non sei ancora un giocatore */
export async function storico(pista, modalita, prima) {
  if (!idGiocatore()) return null;
  const r = await chiama('GET', `/storico?pista=${encodeURIComponent(pista)}&modalita=${encodeURIComponent(modalita)}${prima ? `&prima=${intero(prima)}` : ''}`);
  const rie = r.riepilogo || {};
  return {
    sessioni: lista(r.sessioni).map((x) => ({ id: intero(x.id), data: testo(x.data), auto: testo(x.auto), comando: testo(x.comando), meteo: testo(x.meteo), ora: testo(x.ora),
      pos: intero(x.pos), avversari: intero(x.avversari), n_giri: intero(x.n_giri),
      giri: lista(x.giri).map((y) => ({ n: intero(y.n), tempo: numero(y.tempo), valido: !!y.valido, sett: Array.isArray(y.sett) ? numeri(y.sett) : null, comando: testo(y.comando) })) })),
    altre: !!r.altre,
    riepilogo: { sessioni: intero(rie.sessioni) ?? 0, giri: intero(rie.giri) ?? 0, validi: intero(rie.validi) ?? 0, migliore: numero(rie.migliore), settori: numeri(rie.settori) },
  };
}

let _record = null, _recordT = 0;
/** record del mondo di tutte le piste { 'pista@vN': { gara, tempo } } (cache 60 s) */
export async function recordMondiali(forza = false) {
  if (!server()) return null;
  if (!forza && _record && Date.now() - _recordT < 60000) return _record;
  const r = (await chiama('GET', '/record')).record, out = Object.create(null);    // senza prototipo: la pista «__proto__» resta una chiave
  for (const [pista, m] of Object.entries(r && typeof r === 'object' ? r : {})) {
    const voce = (x) => (x && typeof x === 'object' && numero(x.tempo) != null ? { tempo: numero(x.tempo), nome: pulisciNome(x.nome), comando: testo(x.comando), auto: testo(x.auto), livery: livrea(x.livery) } : undefined);
    out[pista] = { gara: voce(m?.gara), tempo: voce(m?.tempo) };
  }
  _record = out; _recordT = Date.now();
  return _record;
}
/** 11-12: le tue posizioni su tutte le piste { posizioni: [{ pista, modalita, tempo, pos, totale, ultimoSopra }] }; null se
 *  non sei ancora un giocatore */
export async function posizioni() {
  if (!server() || !idGiocatore()) return null;
  return lista((await chiama('GET', '/posizioni')).posizioni).map((x) => ({ pista: testo(x.pista), modalita: testo(x.modalita), tempo: numero(x.tempo), pos: intero(x.pos), totale: intero(x.totale),
    ultimoSopra: x.ultimoSopra && typeof x.ultimoSopra === 'object' ? { nome: pulisciNome(x.ultimoSopra.nome), tempo: numero(x.ultimoSopra.tempo) } : null }));
}

/** record già scaricati (senza aspettare), o null */
export const recordInCache = () => _record;

/** ghost da sfidare: tipo 'campione' | 'sopra' | 'mio' | 'pos' (con pos). → { tempo, nome, pos, specId, specIdx, livery, canali, dati, modalita }
 *  (canali: 11 con gas e freno, 9 nei ghost vecchi; sim/ghostdati.js) */
export async function ghostMondo({ pista, modalita = 'tempo', tipo = 'campione', pos = 1 }) {
  const g = idGiocatore() || '', base = `/ghost?pista=${encodeURIComponent(pista)}&modalita=${encodeURIComponent(modalita)}&canali=${CANALI}`;
  const r = await chiama('GET', tipo === 'mio' ? `${base}&mio=1&g=${g}` : tipo === 'sopra' ? `${base}&sopra=1&g=${g}` : `${base}&pos=${tipo === 'campione' ? 1 : intero(pos)}`);
  const gh = apriGhost(r.canali === CANALI ? { canali: CANALI, dati: r.dati } : r.dati);
  const [canali, dati] = gh && gh.dati.every(Number.isFinite) ? [gh.canali, gh.dati] : [CANALI_VECCHI, []];
  return { tempo: numero(r.tempo), nome: pulisciNome(r.nome), pos: intero(r.pos), comando: testo(r.comando), auto: testo(r.auto), specId: testo(r.specId), specIdx: intero(r.specIdx),
    livery: intero(r.livery), data: testo(r.data), modalita: r.modalita === 'gara' ? 'gara' : 'tempo', canali, dati };
}

// ------------------------------------------------------------------ 30-11 notte: statistiche del pilota
const _quando = [];
/** fn() quando c'è un giocatore nuovo o ritrovato col codice (ui/pilota.js: unisce le sessioni del dispositivo) */
export function quandoGiocatore(fn) { _quando.push(fn); }
async function avvisaGiocatore() { for (const fn of _quando) { try { await fn(); } catch (e) { console.warn('unione delle statistiche', e); } } }
/** statistiche del dispositivo che il server non ha: le aggiunge alle sue */
export const mandaBase = (stat) => chiama('POST', '/pilota/base', { stat });
/** le tue statistiche (tutti i dispositivi) + record: { stat, record: { mondiali, piazzamenti } } */
export const pilota = async () => {
  const r = await chiama('GET', '/pilota'), rec = r.record && typeof r.record === 'object' ? r.record : null;
  return { stat: unisci(null, r.stat),
    record: rec ? { mondiali: intero(rec.mondiali) ?? 0, piazzamenti: lista(rec.piazzamenti).map((x) => ({ pista: testo(x.pista), modalita: testo(x.modalita), tempo: numero(x.tempo), pos: intero(x.pos), totale: intero(x.totale) })) } : null };
};

// ------------------------------------------------------------------ risposte ripulite
// Quello che arriva dal server finisce nella pagina. Ogni risposta si ricostruisce qui, campo per campo: numeri passati da
// Number(), testi come stringhe corte, nomi ripuliti come quelli scritti nel gioco. Un server guasto o ostile non porta
// altro (le stringhe nella pagina passano comunque da esc()).
function numero(x) { if (x === null || x === undefined || x === '') return null; const v = Number(x); return Number.isFinite(v) ? v : null; }
function intero(x) { const v = numero(x); return v == null ? null : Math.trunc(v); }
function testo(x, n = 60) { return x === null || x === undefined ? '' : String(x).slice(0, n); }
function lista(x) { return Array.isArray(x) ? x.filter((y) => (y && typeof y === 'object') || typeof y === 'string') : []; }
function numeri(x, n = 12) { return Array.isArray(x) ? x.slice(0, n).map(numero) : []; }
const riga = (r) => ({ pos: intero(r.pos), nome: pulisciNome(r.nome), tempo: numero(r.tempo), comando: testo(r.comando), auto: testo(r.auto), meteo: testo(r.meteo), data: testo(r.data), mio: !!r.mio, ghost: !!r.ghost,
  livery: livrea(r.livery), specId: testo(r.specId, 20) });
/** indice della livrea (sim/race.js LIVREE) o null */
function livrea(x) { const v = intero(x); return v != null && v >= 0 && v < 64 ? v : null; }
/** risposta di /tempo e /sessione */
const esito = (r) => ({ sessione: intero(r.sessione), giri: intero(r.giri), migliorato: !!r.migliorato, tempo: numero(r.tempo), pos: intero(r.pos), totale: intero(r.totale),
  nascosto: !!r.nascosto, doppione: !!r.doppione, verifica: !!r.verifica, ...(r.rifiutato ? { rifiutato: testo(r.rifiutato, 120) } : {}) });
/** giocatore nuovo o ritrovato: id e segreto vanno nell'intestazione di ogni richiesta, quindi solo lettere e cifre */
function accesso(r) {
  if (!/^[a-z0-9]{1,64}$/.test(r.id) || !/^[a-f0-9]{1,128}$/.test(r.segreto)) throw new Error('risposta del server non valida');
  return { id: r.id, segreto: r.segreto, nome: pulisciNome(r.nome), ...(r.codice != null ? { codice: testo(r.codice, 20) } : {}) };
}
