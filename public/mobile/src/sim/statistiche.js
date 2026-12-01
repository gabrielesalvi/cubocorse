// Statistiche del pilota (30-11-2026, Gabriele: km percorsi, auto e circuito preferiti, «vai con tutte»). Lo stesso codice
// somma le sessioni nel gioco (contatori del dispositivo, ui/pilota.js) e sul server (GET /pilota, dalle sessioni salvate):
// così i numeri sono identici e il server può unire quello che il dispositivo aveva contato prima del primo invio.
//
// Una sessione (riassunto) = { data, pista (id con la variante, senza versione), modalita: 'gara'|'tempo', auto,
//   comando, meteo, ora, metri, secondi, vmax (m/s), lunghezza (m del giro), penalita (s), distrutta, finita, pos,
//   avversari, giri: [{ tempo|null, valido }], migliorato }

export const VERSIONE_STAT = 1;

export function vuote() {
  return {
    v: VERSIONE_STAT, metri: 0, secondi: 0, sessioni: 0,
    gare: { n: 0, finite: 0, vittorie: 0, podi: 0, ritiri: 0, sommaPos: 0 },
    tt: { n: 0 },
    giri: 0, validi: 0,
    vmax: null,          // { kmh, pista, auto, data }
    giroVeloce: null,    // { kmh, pista, tempo, auto, data }: giro valido con la media più alta
    penalita: 0, nPenalita: 0, distrutte: 0, miglioramenti: 0,
    perPista: {},        // id → { metri, secondi, sessioni, giri }
    perAuto: {},         // nome → { metri, secondi, sessioni, giri }
    comandi: {}, meteo: {}, ore: {},   // → secondi
    giorni: [],          // 'AAAA-MM-GG' ordinati, senza doppioni
  };
}

const piu = (o, k, campi) => { if (!k) return; const x = o[k] || (o[k] = { metri: 0, secondi: 0, sessioni: 0, giri: 0 }); for (const [c, v] of Object.entries(campi)) x[c] += v; };
const piuS = (o, k, s) => { if (k) o[k] = (o[k] || 0) + s; };

/** aggiunge una sessione alle statistiche (le modifica e le ritorna) */
export function aggiungi(st, s) {
  const metri = Math.max(0, +s.metri || 0), sec = Math.max(0, +s.secondi || 0), giri = Array.isArray(s.giri) ? s.giri : [];
  const validi = giri.filter((g) => g && g.valido && Number.isFinite(+g.tempo) && +g.tempo > 0);
  st.metri += metri; st.secondi += sec; st.sessioni++;
  st.giri += giri.length; st.validi += validi.length;
  if (s.modalita === 'tempo') st.tt.n++;
  else {
    st.gare.n++;
    if (s.distrutta || s.ritirato || !s.finita) st.gare.ritiri++;
    else if (Number.isFinite(+s.pos) && +s.pos > 0) {
      st.gare.finite++; st.gare.sommaPos += +s.pos;
      if (+s.pos === 1 && +s.avversari > 0) st.gare.vittorie++;
      if (+s.pos <= 3 && +s.avversari > 0) st.gare.podi++;
    }
  }
  const pen = +s.penalita || 0;
  if (pen > 0) { st.penalita += pen; st.nPenalita += +s.nPenalita || 1; }
  if (s.distrutta) st.distrutte++;
  if (s.migliorato) st.miglioramenti++;
  const data = String(s.data || '').slice(0, 10);
  const kmh = (+s.vmax || 0) * 3.6;
  if (kmh > 0 && kmh < 500 && !(st.vmax && st.vmax.kmh >= kmh)) st.vmax = { kmh: Math.round(kmh), pista: s.pista, auto: s.auto, data };
  const L = +s.lunghezza || 0;
  if (L > 0) for (const g of validi) {
    const k = (L / +g.tempo) * 3.6;
    if (k < 500 && !(st.giroVeloce && st.giroVeloce.kmh >= k)) st.giroVeloce = { kmh: Math.round(k * 10) / 10, pista: s.pista, tempo: +g.tempo, auto: s.auto, data };
  }
  piu(st.perPista, s.pista, { metri, secondi: sec, sessioni: 1, giri: giri.length });
  piu(st.perAuto, s.auto, { metri, secondi: sec, sessioni: 1, giri: giri.length });
  piuS(st.comandi, s.comando, sec); piuS(st.meteo, s.meteo, sec); piuS(st.ore, s.ora, sec);
  if (/^\d{4}-\d\d-\d\d$/.test(data) && !st.giorni.includes(data)) { st.giorni.push(data); st.giorni.sort(); }
  return st;
}

/** unisce due statistiche (contatori del dispositivo prima del primo invio + sessioni del server) */
export function unisci(a, b) {
  const st = vuote();
  for (const x of [a, b]) {
    if (!x) continue;
    for (const k of ['metri', 'secondi', 'sessioni', 'giri', 'validi', 'penalita', 'nPenalita', 'distrutte', 'miglioramenti']) st[k] += +x[k] || 0;
    for (const k of Object.keys(st.gare)) st.gare[k] += +x.gare?.[k] || 0;
    st.tt.n += +x.tt?.n || 0;
    const ok = (r) => r && typeof r === 'object' && Number.isFinite(+r.kmh) && +r.kmh > 0 && +r.kmh < 500;
    const pulito = (r) => ({ kmh: +r.kmh, pista: String(r.pista || '').slice(0, 60), auto: String(r.auto || '').slice(0, 40), data: String(r.data || '').slice(0, 10), ...(Number.isFinite(+r.tempo) ? { tempo: +r.tempo } : {}) });
    if (ok(x.vmax) && !(st.vmax && st.vmax.kmh >= +x.vmax.kmh)) st.vmax = pulito(x.vmax);
    if (ok(x.giroVeloce) && !(st.giroVeloce && st.giroVeloce.kmh >= +x.giroVeloce.kmh)) st.giroVeloce = pulito(x.giroVeloce);
    // chiavi corte e non troppe: le statistiche di un dispositivo arrivano anche al server (POST /pilota/base)
    const voci = (o) => Object.entries(o && typeof o === 'object' ? o : {}).slice(0, 300).map(([k, v]) => [String(k).slice(0, 60), v]);
    for (const o of ['perPista', 'perAuto']) for (const [k, v] of voci(x[o])) piu(st[o], k, { metri: +v?.metri || 0, secondi: +v?.secondi || 0, sessioni: +v?.sessioni || 0, giri: +v?.giri || 0 });
    for (const o of ['comandi', 'meteo', 'ore']) for (const [k, v] of voci(x[o])) piuS(st[o], k, +v || 0);
    for (const d of Array.isArray(x.giorni) ? x.giorni.slice(0, 5000) : []) if (/^\d{4}-\d\d-\d\d$/.test(d) && !st.giorni.includes(d)) st.giorni.push(d);
  }
  st.giorni.sort();
  return st;
}

/** la voce con il valore più alto di un campo ({ chiave, valore }) o null */
export function preferito(o, campo) {
  let best = null;
  for (const [k, v] of Object.entries(o || {})) { const x = campo ? v[campo] : v; if (x > 0 && !(best && best.valore >= x)) best = { chiave: k, valore: x, voce: v }; }
  return best;
}

/** giorni di fila: { attuale (fino a oggi o ieri), migliore } */
export function serie(giorni, oggi = new Date().toISOString().slice(0, 10)) {
  const g = [...new Set(giorni || [])].sort();
  const giorno = (s) => Math.round(Date.parse(s + 'T12:00:00Z') / 864e5);
  let migliore = 0, corr = 0, prec = null;
  for (const d of g) { const n = giorno(d); corr = prec !== null && n === prec + 1 ? corr + 1 : 1; migliore = Math.max(migliore, corr); prec = n; }
  const ultimo = g.length ? giorno(g.at(-1)) : null, o = giorno(oggi);
  return { attuale: ultimo !== null && o - ultimo <= 1 ? corr : 0, migliore };
}
