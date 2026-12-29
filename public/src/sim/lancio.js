// Punto da cui parte il giro di lancio del time trial, e a cui riporta «Riparti» (tasto L): prima dell'ultima curva, su un
// tratto dove chi guida ha il tempo di riprendere in mano l'auto già lanciata.

const PRIMA = 300;          // m almeno prima dell'ingresso dell'ultima curva
const CERCA = 1500;         // m oltre cui non si va più indietro: il traguardo sarebbe troppo lontano
const LIBERI = 1.75;        // s senza curve né frenate che bastano, se più indietro non si migliora
const COMODI = 3.5;         // s oltre cui è inutile andare ancora più indietro
const LATERALE = 6;         // m/s² di forza laterale sulla traiettoria fino a cui la strada conta come dritta
const RAGGIO = 150;         // m: sotto, la pista è in curva anche se la traiettoria la raddrizza
const PARTENZA = 3;         // m/s² nel punto esatto: si parte a ruote dritte
const DRITTA = 400;         // m: raggio minimo della pista nel punto esatto

/** distanza (negativa, dal traguardo) dell'ingresso dell'ultima curva: risalendo dal suo centro, dove la curvatura scende
 *  sotto 1/600 m⁻¹. 0 se la pista non ha curve segnate */
function ingressoUltimaCurva(tr) {
  if (!tr.curve?.length) return 0;
  const prima = (s) => tr.wrapS(tr.startS - s);   // metri dal punto s al traguardo
  let s = tr.curve.reduce((a, c) => (prima(c.s) < prima(a.s) ? c : a)).s;
  for (let k = 0; k < 300 && Math.abs(tr.kappa[Math.floor(tr.wrapS(s) / tr.step) % tr.n]) > 1 / 600; k++) s -= tr.step;
  return -prima(s);
}

/** secondi di strada libera da d in avanti, andando alla velocità della traiettoria: finisce alla prima curva o frenata */
export function secondiLiberi(tr, rl, d) {
  const i = (q) => Math.floor(tr.wrapS(tr.startS + d + q) / tr.step) % tr.n;
  let t = 0;
  for (let q = 0; q < 600; q += tr.step) {
    const k = i(q), v = rl.v[k];
    if (v * v * Math.abs(rl.kappa[k]) > LATERALE || Math.abs(tr.kappa[k]) > 1 / RAGGIO || rl.v[i(q + tr.step)] < v - 0.05) break;
    t += tr.step / v;
  }
  return t;
}

/** punto di lancio: distanza (negativa, dal traguardo) in metri. rl = traiettoria della pista. Risale la pista e tiene il
 *  punto fuori dalle curve con più strada libera; si ferma quando ne ha abbastanza, o quando il tratto buono è finito */
export function puntoLancio(tr, rl) {
  const da = ingressoUltimaCurva(tr) - PRIMA, fine = Math.max(da - CERCA, 100 - tr.length);
  const inCurva = (x) => { const k = Math.floor(tr.wrapS(tr.startS + x) / tr.step) % tr.n; return rl.v[k] ** 2 * Math.abs(rl.kappa[k]) > PARTENZA || Math.abs(tr.kappa[k]) > 1 / DRITTA; };
  let meglio = { d: da, t: -1 };
  for (let d = da; d > fine && meglio.t < COMODI; d -= tr.step) {
    const t = secondiLiberi(tr, rl, d);
    if (t > meglio.t && !inCurva(d)) meglio = { d, t };
    else if (meglio.t >= LIBERI && t < meglio.t) break;
  }
  return meglio.d;
}
