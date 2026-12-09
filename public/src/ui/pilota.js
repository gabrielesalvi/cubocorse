// Statistiche del pilota sul dispositivo ed eventi anonimi d'uso (30-11-2026, Gabriele: «vai con tutte, Cloudflare Web
// Analytics e numero anonimo ok").
// - Contatori del dispositivo (cubo-corse-pilota-v1): «tutte» = ogni sessione giocata qui; «daUnire» = le sessioni che il
//   server non ha (giocate senza classifica mondiale o senza giocatore). Al primo invio, o col codice di recupero, il
//   server le unisce alle sue (POST /pilota/base) e qui si azzerano. La somma la fa sim/statistiche.js, uguale al server.
// - Eventi anonimi (POST /evento): partita iniziata e finita, pista, modalità, comando, qualità, fps medi, tipo di
//   dispositivo e sistema. Nessun nome né giocatore: solo un numero casuale per browser, che cambia ogni mese
//   (cubo-corse-anon), per contare le persone diverse.
import { vuote, aggiungi, unisci } from '../sim/statistiche.js';
import * as MON from './mondiale.js';

const KEY = 'cubo-corse-pilota-v1', KEY_ANON = 'cubo-corse-anon';

function leggi() {
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && d.tutte) return d; } catch { /* rovinato */ }
  return { tutte: vuote(), daUnire: vuote() };
}
function scrivi(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* spazio pieno */ } }

/** una sessione finita o lasciata: nei contatori del dispositivo; `mandata` = arriverà al server (direttamente o in coda) */
export function registra(s, mandata) {
  const d = leggi();
  aggiungi(d.tutte, s);
  if (!mandata) aggiungi(d.daUnire, s);
  scrivi(d);
}
/** la sessione non è andata al server (per esempio: nessun giro valido e nessun nome): la si unirà più tardi */
export function nonMandata(s) { const d = leggi(); aggiungi(d.daUnire, s); scrivi(d); }
export const statisticheDispositivo = () => leggi().tutte;

// il server unisce le sessioni che non ha appena c'è un giocatore (nuovo o ritrovato col codice)
MON.quandoGiocatore(async () => {
  const d = leggi();
  if (!d.daUnire.sessioni) return;
  await MON.mandaBase(d.daUnire);
  const e = leggi(); e.daUnire = vuote(); scrivi(e);
});

/** statistiche da mostrare: dal server (tutti i dispositivi) se ci sei, se no quelle del dispositivo.
 *  → { stat, record: { mondiali, piazzamenti } | null, fonte: 'mondo' | 'dispositivo' } */
export async function statistiche() {
  if (MON.server() && MON.idGiocatore()) {
    try {
      const r = await MON.pilota();
      const d = leggi();
      // sessioni del dispositivo non ancora unite (per esempio in coda): si sommano qui per non perderle di vista
      return { stat: d.daUnire.sessioni ? unisci(r.stat, d.daUnire) : r.stat, record: r.record, fonte: 'mondo' };
    } catch (e) { return { stat: leggi().tutte, record: null, fonte: 'dispositivo', errore: e.message }; }
  }
  return { stat: leggi().tutte, record: null, fonte: 'dispositivo' };
}

// ------------------------------------------------------------------ eventi anonimi
export function anonimo() {
  const mese = new Date().toISOString().slice(0, 7);
  try {
    const a = JSON.parse(localStorage.getItem(KEY_ANON) || 'null');
    if (a && a.mese === mese && /^[a-f0-9]{16}$/.test(a.id)) return a.id;
    const id = [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');
    localStorage.setItem(KEY_ANON, JSON.stringify({ id, mese }));
    return id;
  } catch { return null; }
}
/** tipo di dispositivo e sistema, senza altro */
export function dispositivo(tocco) {
  const ua = navigator.userAgent || '';
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const os = ios ? 'ios' : /Android/.test(ua) ? 'android' : /Windows/.test(ua) ? 'windows' : /Mac OS X/.test(ua) ? 'mac' : /CrOS/.test(ua) ? 'chromeos' : /Linux/.test(ua) ? 'linux' : 'altro';
  const lato = Math.min(screen.width || 0, screen.height || 0);
  return { disp: tocco ? (lato >= 600 ? 'tablet' : 'telefono') : 'pc', os };
}
/** manda un evento anonimo (senza aspettare, senza errori a schermo) */
export function evento(tipo, dati) {
  const s = MON.server();
  if (!s) return;
  const corpo = JSON.stringify({ tipo, anon: anonimo(), ...dati });
  try { fetch(s + '/evento', { method: 'POST', body: corpo, headers: { 'Content-Type': 'text/plain' }, keepalive: true, cache: 'no-store' }).catch(() => {}); } catch { /* niente */ }
}
