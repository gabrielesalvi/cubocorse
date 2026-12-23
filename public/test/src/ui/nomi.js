// Nomi in classifica (fase 1, 22-11-2026, decisioni di Gabriele):
// - filtro per parolacce e nomi offensivi: lista in data/nomi-vietati.json (la correggi tu), stesso controllo nel gioco e,
//   con la classifica mondiale, sul server (lì decide il server);
// - nome già usato da un altro giocatore: SOLO un avviso, non blocca. Lo dice il server della classifica mondiale (fase 3,
//   30-11: ui/mondiale.js); senza server la risposta è sempre «libero».
// Il confronto usa il nome normalizzato (normalizza): minuscole, senza accenti, k→c, j→i, y→i, w→v, ph→f, lettere ripetute
// ridotte a una. Così CAAAZZO, Kazzo e cazzo sono la stessa parola.

import { nomeUsato } from './mondiale.js';
/** solo per le prove (tests/nome-browser.py): nomi «già usati» finti (chiaveNome), al posto del server */
export const PROVA = { usati: null };

export function normalizza(t) {
  return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z]/g, '')
    .replace(/ph/g, 'f').replace(/k/g, 'c').replace(/j/g, 'i').replace(/y/g, 'i').replace(/w/g, 'v')
    .replace(/(.)\1+/g, '$1');
}

/** chiave per «nome già usato»: ignora maiuscole, accenti e spazi (Rossi = ROSSI = Rossì, ma Rosi ≠ Rossi). La userà anche il server */
export const chiaveNome = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z]/g, '');

/** prepara la lista (già normalizzata) dal JSON */
export function preparaLista(j) {
  const n = (a) => [...new Set((a || []).map(normalizza).filter(Boolean))];
  // «ovunque» e «inizio» solo con parole di almeno 3 lettere normalizzate: una parola di 1-2 lettere bloccherebbe mezzo vocabolario
  return { ovunque: n(j.ovunque).filter((w) => w.length >= 3), inizio: n(j.inizio).filter((w) => w.length >= 3), intero: n(j.intero), eccezioni: new Set(n(j.eccezioni)), sigle: new Set((j.sigle || []).map((s) => String(s).toUpperCase())) };
}

/** una parola tocca la lista? */
function controllaParola(x, L) {
  if (!x || L.eccezioni.has(x)) return null;
  for (const w of L.intero) if (x === w) return { regola: 'intero', parola: w };
  for (const w of L.inizio) if (x.startsWith(w)) return { regola: 'inizio', parola: w };
  for (const w of L.ovunque) if (x.includes(w)) return { regola: 'ovunque', parola: w };
  return null;
}
/** parole vietate spezzate con gli spazi («caz zo»): si cercano nel nome tutto attaccato, ma contano solo se contengono
 *  almeno una delle parole scritte. Senza questa regola «Luca Zorro» sarebbe vietato (lucazoro contiene cazo) */
function controllaSpezzate(parole, L) {
  let x = ''; const di = [];
  parole.forEach((p, k) => { for (const ch of p) if (x.at(-1) !== ch) { x += ch; di.push(k); } });
  if (L.eccezioni.has(x)) return null;
  const contiene = (a, b) => parole.some((_, k) => { const i = di.indexOf(k), j = di.lastIndexOf(k); return i >= 0 && i >= a && j < b; });
  for (const w of L.intero) if (x === w) return { regola: 'intero', parola: w };
  for (const w of L.inizio) if (x.startsWith(w) && contiene(0, w.length)) return { regola: 'inizio', parola: w };
  for (const w of L.ovunque) for (let i = x.indexOf(w); i >= 0; i = x.indexOf(w, i + 1)) if (contiene(i, i + w.length)) return { regola: 'ovunque', parola: w };
  return null;
}
/** il nome tocca la lista? Ritorna la regola e la parola (per i test), oppure null */
export function controllaNome(nome, L) {
  const parole = String(nome || '').split(/[\s']+/).map(normalizza).filter(Boolean);
  if (!parole.length || !L) return null;
  for (const p of parole) { const r = controllaParola(p, L); if (r) return r; }
  if (parole.length > 1) return controllaSpezzate(parole, L);
  // parola tagliata a 8 lettere (MUSSOLIN, RICCHION): era il massimo dei primi nomi, e resta un modo di aggirare la lista
  const x = parole[0], pieno = String(nome).replace(/[^\p{L}]/gu, '').length >= 8;
  if (pieno && x.length >= 5 && !L.eccezioni.has(x)) for (const w of L.ovunque) if (w.length > x.length && w.startsWith(x)) return { regola: 'tagliato', parola: w };
  return null;
}

let LISTA = null, caricamento = null;
/** carica la lista dal sito (una volta); se non si carica, il filtro lascia passare (meglio che bloccare tutti) */
export function caricaLista() {
  if (LISTA) return Promise.resolve(LISTA);
  if (!caricamento) caricamento = fetch('data/nomi-vietati.json', { cache: 'no-cache' }).then((r) => r.json()).then((j) => (LISTA = preparaLista(j)))
    .catch((e) => { console.warn('lista dei nomi vietati', e); caricamento = null; return null; });
  return caricamento;
}

/** controllo immediato con la lista già caricata (uscita dai risultati senza OK: non si può aspettare) */
export const vietatoSubito = (nome) => !!controllaNome(nome, LISTA);

/** sigla di 3 lettere che non si può usare (elenco a parte: le regole dei nomi non vanno sotto le 3 lettere) */
export const siglaVietata = (s, L = LISTA) => !!L && L.sigle.has(s);

/**
 * Controllo di un nome prima di salvarlo: { vietato, usato }.
 * vietato = tocca la lista (il nome non si può usare); usato = un ALTRO giocatore ha già questo nome nella classifica
 * mondiale (solo avviso: il gioco lo mostra sotto la casella mentre scrivi, e OK salva al primo clic). Senza server
 * usato è sempre false.
 */
export async function verificaNome(nome) {
  const L = await caricaLista();
  const vietato = !!controllaNome(nome, L);
  let usato = false;
  if (!vietato && PROVA.usati) usato = PROVA.usati.has(chiaveNome(nome));
  else if (!vietato) usato = await nomeUsato(nome);   // server della classifica mondiale (il server non dice chi è)
  return { vietato, usato };
}
