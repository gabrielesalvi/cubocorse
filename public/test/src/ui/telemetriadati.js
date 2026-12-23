// Telemetria di un ghost: dai campioni del giro (sim/ghostdati.js) le serie da disegnare, lungo i metri del giro:
// velocità, gas, freno, sterzo; i settori e le curve ritrovati sul giro; i numeri del riepilogo. Niente pagina: si prova
// in Node (tests/telemetria.mjs). La finestra è in ui/telemetria.js.
import { CANALI, CANALI_VECCHI, GAS, FRENO } from '../sim/ghostdati.js';

const GRADI = 180 / Math.PI;
const GAS_FONDO = 0.9, IN_FRENATA = 0.1;       // gas «a fondo» e freno «premuto», per il riepilogo
const CURVA_VICINA = 40;                        // m: una curva della pista più lontana dal giro non si segna

/** g = ghost { canali?, dati }, pista = voce dell'elenco piste (settoriPunti, curvePunti) → serie, settori, curve, riepilogo */
export function datiTelemetria(g, pista = {}) {
  const c = g.canali === CANALI ? CANALI : CANALI_VECCHI, d = g.dati, n = Math.floor(d.length / c);
  const F = () => new Float32Array(n);
  const D = { n, pedali: c === CANALI, t: F(), s: F(), x: F(), z: F(), kmh: F(), sterzo: F(), gas: F(), freno: F() };
  for (let i = 0; i < n; i++) {
    const o = i * c;
    D.t[i] = d[o]; D.s[i] = d[o + 1]; D.x[i] = d[o + 2]; D.z[i] = d[o + 4]; D.sterzo[i] = d[o + 8] * GRADI;
    if (D.pedali) { D.gas[i] = d[o + GAS]; D.freno[i] = d[o + FRENO]; }
  }
  // velocità su una finestra di qualche campione (fra due soli balla), come ui/giro.js
  for (let i = 0; i < n; i++) {
    const p = Math.max(0, i - 3), q = Math.min(n - 1, i + 4), dt = D.t[q] - D.t[p];
    D.kmh[i] = dt > 0 ? ((D.s[q] - D.s[p]) / dt) * 3.6 : 0;
  }
  D.durata = n ? D.t[n - 1] : 0;
  D.lunghezza = n ? D.s[n - 1] : 0;
  D.confini = confiniSettori(D, pista.settoriPunti);
  D.settori = tempiSettori(D, D.confini);
  D.curve = curveSulGiro(D, pista.curvePunti);
  D.riepilogo = riepilogo(D);
  return D;
}

/** indice del campione più vicino al punto (x, z), e la sua distanza */
export function piuVicino(D, x, z) {
  let best = Infinity, k = 0;
  for (let i = 0; i < D.n; i++) { const e = (D.x[i] - x) ** 2 + (D.z[i] - z) ** 2; if (e < best) { best = e; k = i; } }
  return { i: k, d: Math.sqrt(best) };
}

/** indice del campione appena prima dei metri s (o del tempo t con chiave 't') */
export function indiceA(D, v, chiave = 's') {
  const a = D[chiave];
  let lo = 0, hi = D.n - 1;
  if (v <= a[0]) return 0;
  if (v >= a[hi]) return hi;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= v) lo = m; else hi = m; }
  return lo;
}

/** valore della serie k ai metri s, interpolato fra due campioni */
export function valoreA(D, k, s) {
  const i = indiceA(D, s), j = Math.min(D.n - 1, i + 1), s0 = D.s[i], s1 = D.s[j];
  const u = s1 > s0 ? Math.max(0, Math.min(1, (s - s0) / (s1 - s0))) : 0;
  return D[k][i] + (D[k][j] - D[k][i]) * u;
}

/** metri del giro dove comincia il 2° e il 3° settore: dai punti della pista se ci sono, se no tre parti uguali (come in gara) */
function confiniSettori(D, punti) {
  const L = D.lunghezza;
  if (!punti?.length) return [L / 3, (2 * L) / 3];
  return punti.map(([x, z]) => D.s[piuVicino(D, x, z).i]).filter((s) => s > 0 && s < L).sort((a, b) => a - b);
}

function tempiSettori(D, confini) {
  const t = [0, ...confini.map((s) => valoreA(D, 't', s)), D.durata];
  return t.slice(1).map((x, i) => ({ da: i ? confini[i - 1] : 0, a: confini[i] ?? D.lunghezza, tempo: x - t[i] }));
}

/** curve della pista ritrovate sul giro: { nome, s }, in ordine */
function curveSulGiro(D, punti) {
  if (!punti?.length || !D.n) return [];
  return punti.map(([nome, x, z]) => { const v = piuVicino(D, x, z); return v.d < CURVA_VICINA ? { nome, s: D.s[v.i] } : null; })
    .filter(Boolean).sort((a, b) => a.s - b.s);
}

/** velocità massima, minima e media, parte del giro (in tempo) col gas a fondo e col freno premuto */
function riepilogo(D) {
  let vmax = 0, vmin = Infinity, tGas = 0, tFreno = 0;
  for (let i = 0; i < D.n; i++) {
    if (D.kmh[i] > vmax) vmax = D.kmh[i];
    if (D.kmh[i] < vmin) vmin = D.kmh[i];
    const dt = i ? D.t[i] - D.t[i - 1] : 0;
    if (D.gas[i] >= GAS_FONDO) tGas += dt;
    if (D.freno[i] >= IN_FRENATA) tFreno += dt;
  }
  const T = D.durata || 1;
  return {
    vmax, vmin: D.n ? vmin : 0, vmedia: D.durata ? (D.lunghezza / D.durata) * 3.6 : 0,
    gasFondo: D.pedali ? tGas / T : null, frenata: D.pedali ? tFreno / T : null,
  };
}
