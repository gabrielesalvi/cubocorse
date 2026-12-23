// Il modello della velocità lungo la traiettoria, un punto alla volta: velocità massima in curva, frenata all'indietro,
// accelerazione in avanti. Lo usano il profilo di velocità dell'IA (racingline.js speedProfile) e la ricerca della linea
// a tempo minimo (tempominimo.js), che ricalcola solo i tratti che cambiano: deve essere esattamente lo stesso calcolo.
import { FRENATA } from './car.js';

const G = 9.81;

/** tenuta laterale in più con gli aiuti arcade (sbandata smorzata, ESC «misto»), misurata su un piano con lo sterzo libero
 *  sulle tre auto a cubetti: 4% a 70 km/h, 9% a 140, 14% a 220; v in m/s */
export const tenutaAiuti = (v) => Math.max(0, Math.min(0.15, 0.0025 * v - 0.0085));

/**
 * Modello per una pista, un'auto e un profilo dell'IA. muScale < 1 sul bagnato. Le funzioni lavorano su un punto:
 *  vCurva(i, k, mu)       velocità massima in curva nel punto i con curvatura |k| (m⁻¹) e aderenza mu
 *  frena(vj, kj, ds, mu, decel)  velocità più alta da cui si arriva a vj nel punto dopo, frenando per ds metri
 *  accelera(vi, i, ds, k) velocità più alta raggiungibile nel punto dopo partendo da vi in i, con curvatura k (P.accCurva)
 */
export function modelloVelocita(track, spec, muScale, P) {
  const n = track.n, m = spec.mass, df = spec.df;
  const mu = spec.mu * P.aderenza * muScale;
  // curvatura verticale (dossi <0, compressioni >0) su ±10 m, e il suo minimo su ±10 m
  const kv = new Float64Array(n), kvMin = new Float64Array(n);
  const KV = Math.max(2, Math.round(10 / track.step)), h = KV * track.step;
  for (let i = 0; i < n; i++) kv[i] = (track.py[(i - KV + n) % n] - 2 * track.py[i] + track.py[(i + KV) % n]) / (h * h);
  for (let i = 0; i < n; i++) {
    let kvm = 0;
    for (let k = -KV; k <= KV; k++) kvm = Math.min(kvm, kv[(i + k + n) % n]);
    kvMin[i] = kvm;
  }
  const bankIA = track.def?.bankIA ?? 0.8;   // Spa: bankIA 0 (pendenza laterale vera, solo disegno)

  /** con P.quotaAiuti la tenuta degli aiuti arcade entra nel calcolo: dipende dalla velocità che si cerca, quindi si ripete */
  function vCurva(i, k, muX = mu) {
    let v = vCurvaBase(i, k, muX);
    if (P.quotaAiuti) for (let g = 0; g < 4; g++) v = vCurvaBase(i, k, muX * (1 + P.quotaAiuti * tenutaAiuti(v)));
    return v;
  }
  function vCurvaBase(i, k, muX) {
    const kvm = kvMin[i];
    // pacchetto 13-11: nei tornanti sotto ~30 m di raggio l'auto arriva a fine sterzo e sottosterza prima del μ pieno
    // (Gombet della A: 4,4 m di strada, raggio 11 m): aderenza utile ridotta fino a P.stretto sotto i 17 m
    const muK = muX * (1 - (1 - P.stretto) * Math.max(0, Math.min(1, (k - 1 / 30) / (1 / 17 - 1 / 30))));
    const den = m * k - muK * df - muK * m * kvm;
    let vm = den <= 0 ? 95 : Math.sqrt((muK * m * G) / den);
    // sui dossi non si decolla troppo: g efficace ≥ 0.45 g
    // (profilo con salti: true = niente limite, l'IA passa sulle creste a tutta e salta come il giocatore; Gabriele 21-11)
    if (kvm < 0 && !P.salti) vm = Math.min(vm, Math.sqrt((0.55 * G) / -kvm));
    // inclinazione trasversale aiuta un poco
    vm *= 1 + Math.abs(track.bank[i]) * bankIA;
    return Math.min(95, vm);
  }
  /** col cerchio d'attrito (FRENATA in car.js) in curva si frena meno: la quota di frenata scende con la tenuta
   *  laterale che la curva sta già usando */
  function frena(vj, kj, ds, muX, decel) {
    const aMax = muX * (G + (df * vj * vj) / m);
    const q = FRENATA.k === 'oggi' ? decel : Math.min(decel, FRENATA.quota(Math.min(1, (vj * vj * Math.abs(kj)) / aMax)));
    const dec = aMax * q + (spec.cd * vj * vj) / m;
    return Math.sqrt(vj * vj + 2 * dec * ds);
  }
  function accelera(vi0, i, ds, k = 0) {
    const vi = Math.max(vi0, 5);
    let gomma = mu * G * P.accG;
    if (P.accCurva) {                                    // cerchio d'attrito: in curva resta meno gomma per spingere
      const aMax = mu * (1 + (P.quotaAiuti || 0) * tenutaAiuti(vi)) * (G + (df * vi * vi) / m), u = Math.min(1, (vi * vi * Math.abs(k)) / aMax);
      gomma = Math.min(gomma, P.accCurva * aMax * Math.sqrt(1 - u * u));
    }
    const acc = Math.min(gomma, (spec.power * P.accP) / (m * vi)) - (spec.cd * vi * vi) / m - track.slope[i] * G;
    return Math.sqrt(Math.max(0, vi * vi + 2 * Math.max(0.3, acc) * ds));
  }
  return { n, mu, vCurva, frena, accelera };
}

/**
 * Cambi di direzione rapidi (chicane veloci): l'accelerazione laterale a = v²κ deve cambiare di segno in pochi metri, e
 * l'IA che insegue un punto davanti a sé ci arriva in ritardo, va larga e taglia la curva dopo. Tetto alla velocità nel
 * punto i perché lo strappo laterale v³·|dκ/ds| non superi `strappo` (m/s³), dato dal cambio di segno attorno a c
 * (c da i−K a i+K): Infinity se lì la curvatura non cambia segno
 */
export const PASSO_STRAPPO = 10;
export function tettoStrappo(ksig, c, step, strappo) {
  const n = ksig.length, K = Math.max(1, Math.round(PASSO_STRAPPO / step));
  const a = ksig[(c - K + n) % n], b = ksig[(c + K) % n];
  if (a * b >= 0) return Infinity;
  const dk = Math.abs(b - a) / (2 * K * step);
  return Math.cbrt(strappo / Math.max(1e-9, dk));
}
