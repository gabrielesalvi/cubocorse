// Cubo Corse unito (fase 0): la traiettoria dipende dal profilo dell'IA della pista (profili.js). Le differenze fra
// Cubo Corse e Circuit Studio (limiti, ricucitura, picco della curvatura, tornanti, aderenza) sono parametri del profilo.
// Provati e scartati in Cubo Corse il 07-11 (vedi STATO.md): rifinitura laplaciana (segue le corde, +10 s al giro),
// biarmonico pesato sugli apici e partenza da una linea «corta» (il biarmonico converge sempre alla stessa linea).
import { profiloIA } from './profili.js';
import { modelloVelocita, tettoStrappo, PASSO_STRAPPO } from './velocita.js';
import { ottimizzaTempo, TEMPO_MINIMO } from './tempominimo.js';
import { finisci, finisciAPezzi } from '../cedi.js';
// Traiettoria ideale (curvatura minima a "elastico") + profilo di velocità.


/**
 * Quanta carreggiata usa la traiettoria (centro dell'auto, metri dal bordo esterno del cordolo), dal profilo:
 * cordolo = quota del cordolo usabile, margine dal bordo; margineInterno all'interno delle curve (Cubo Corse: sul cordolo
 * con le ruote ma senza passarlo con l'auto); mBarriera = mai più vicino di così alla barriera (cittadini).
 * muScale < 1 sul bagnato.
 */
export function buildRacingLine(track, spec, opt = {}) { return finisci(passiTraiettoria(track, spec, opt)); }
/** 27-11: la stessa a pezzi, per il caricamento dietro il menu (la vetrina continua a girare) */
export function buildRacingLineAsync(track, spec, opt = {}) { return finisciAPezzi(passiTraiettoria(track, spec, opt)); }

function* passiTraiettoria(track, spec, { muScale = 1, profilo } = {}) {
  const P = profilo || profiloIA(track);
  const n = track.n, step = track.step;
  const off = new Float64Array(n);
  const limL = new Float64Array(n), limR = new Float64Array(n);
  // lato interno delle curve (curvatura > 1/300 m), allargato di ±20 m lungo la pista (solo con margineInterno)
  const intR = new Uint8Array(n), intL = new Uint8Array(n);
  if (P.margineInterno != null) {
    const R20 = Math.round(20 / step);
    for (let i = 0; i < n; i++) {
      const k = track.kappa[i];
      if (Math.abs(k) < 1 / 300) continue;
      for (let j = -R20; j <= R20; j++) { const q = (i + j + n) % n; if (k > 0) intR[q] = 1; else intL[q] = 1; }
    }
  }
  const mInt = P.margineInterno ?? P.margine;
  for (let i = 0; i < n; i++) {
    const hw = track.w[i] / 2;
    limR[i] = hw + track.R.kerb[i] * P.cordolo - (intR[i] ? mInt : P.margine);
    limL[i] = hw + track.L.kerb[i] * P.cordolo - (intL[i] ? mInt : P.margine);
    // cittadini: mai a meno di mBarriera + mezza larghezza dalla barriera (muro subito dopo il cordolo)
    if (P.mBarriera != null) {
      const mBar = P.mBarriera + (spec.halfW || 1);
      limR[i] = Math.max(0, Math.min(limR[i], track.R.barD[i] - mBar));
      limL[i] = Math.max(0, Math.min(limL[i], track.L.barD[i] - mBar));
    }
  }
  if (P.pendenzaLimiti) { addolcisciLimite(limR, step, P.pendenzaLimiti); addolcisciLimite(limL, step, P.pendenzaLimiti); }
  const px = track.px, pz = track.pz, nx = track.nx, nz = track.nz;
  const X = (i) => px[i] + nx[i] * off[i];
  const Z = (i) => pz[i] + nz[i] * off[i];
  // elastico multi-scala
  // 13-11: lo stencil a passo K lega solo i campioni i, i±K, i±2K: i K sottoreticoli si rilassano ognuno per conto suo
  // e, dove la linea tocca i limiti, si separano. Con l'ultimo passo a 7 m (K=4) la traiettoria veniva a dente di sega
  // con periodo 8 m (via Roma, uscita della M240). Dopo ogni scala, una media triangolare di semilarghezza K (che
  // azzera proprio le oscillazioni di periodo K) ricuce i sottoreticoli. Scendere fino a K=1 con l'elastico invece
  // accorciava la linea e la faceva più lenta (1 s di profilo, 3 s per l'IA).
  // (profilo: ricuci)
  const scale = [60, 40, 25, 14, 7];
  const tmp = new Float64Array(n);
  for (const k of scale) {
    const K = Math.max(1, Math.round(k / step));
    const iters = 500;
    for (let it = 0; it < iters; it++) {
      if ((it & 15) === 15) yield;
      for (let i = 0; i < n; i++) {
        // rilassamento biarmonico: minimizza la variazione di direzione (curvatura), non la lunghezza
        const a = (i - K + n) % n, b = (i + K) % n, a2 = (i - 2 * K + n) % n, b2 = (i + 2 * K) % n;
        const mx = (4 * (X(a) + X(b)) - X(a2) - X(b2)) / 6, mz = (4 * (Z(a) + Z(b)) - Z(a2) - Z(b2)) / 6;
        const want = (mx - px[i]) * nx[i] + (mz - pz[i]) * nz[i];
        let d = off[i] + (want - off[i]) * 0.6;
        if (d > limR[i]) d = limR[i];
        if (d < -limL[i]) d = -limL[i];
        off[i] = d;
      }
    }
    if (P.ricuci && K > 1) {
      for (let i = 0; i < n; i++) {
        let m = 0, w = 0;
        for (let j = -K + 1; j < K; j++) { const q = K - Math.abs(j); m += off[(i + j + n) % n] * q; w += q; }
        tmp[i] = Math.max(-limL[i], Math.min(limR[i], m / w));
      }
      off.set(tmp);
    }
  }
  // rifinitura: qualche passata dell'elastico a passo 1 sui campioni vicini. Ricuce i sottoreticoli dell'ultima scala
  // (dente di sega a 8 m) senza staccare la linea dai limiti come fa la media triangolare
  yield* rifinisci(track, off, limL, limR, P.rifinitura || 0);
  if (P.tempoMinimo) yield* lineaTempoMinimo(track, spec, off, limL, limR, P, muScale);
  return { ...profiloLinea(track, spec, off, P, muScale), off, limL, limR, mu: muScale };
}

/**
 * La forma a tempo minimo si cerca una volta per pista (la prima auto che la chiede, di solito CARS[0] all'asciutto, dietro
 * il menu) e vale per tutte le auto e per il bagnato: le velocità restano di ogni auto, la forma cambia di pochissimo e
 * cercarla di nuovo costerebbe ~1 s per auto. Per un'auto più larga (città: limiti dalle barriere) si stringe nei suoi limiti
 */
const formaTempoMinimo = new WeakMap();
function* lineaTempoMinimo(track, spec, off, limL, limR, P, muScale) {
  const pronta = formaTempoMinimo.get(track);
  if (pronta && pronta.P === P) {
    for (let i = 0; i < off.length; i++) off[i] = Math.max(-limL[i], Math.min(limR[i], pronta.off[i]));
    yield* rifinisci(track, off, limL, limR, 4);
    return;
  }
  yield* ottimizzaTempo(track, spec, off, limL, limR, P.formaIA ? conAiuti(P) : P, muScale);
  // le gobbe lasciano ondine corte, e dove la linea si appoggia ai limiti ne copia le irregolarità (in città i muri):
  // una media su ±media m e qualche passata dell'elastico
  mediaCorta(off, limL, limR, Math.round(TEMPO_MINIMO.media / track.step));
  yield* rifinisci(track, off, limL, limR, TEMPO_MINIMO.liscia);
  formaTempoMinimo.set(track, { P, off: Float64Array.from(off) });
}

/** media triangolare di semilarghezza K campioni, poi dentro i limiti */
function mediaCorta(off, limL, limR, K) {
  if (K < 1) return;
  const n = off.length, tmp = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    let m = 0, w = 0;
    for (let j = -K; j <= K; j++) { const q = K + 1 - Math.abs(j); m += off[(i + j + n) % n] * q; w += q; }
    tmp[i] = Math.max(-limL[i], Math.min(limR[i], m / w));
  }
  off.set(tmp);
}

/** passate dell'elastico a passo 1 (campioni vicini): toglie ondine e dente di sega senza staccare la linea dai limiti */
function* rifinisci(track, off, limL, limR, passate) {
  const n = track.n, px = track.px, pz = track.pz, nx = track.nx, nz = track.nz;
  const X = (i) => px[i] + nx[i] * off[i], Z = (i) => pz[i] + nz[i] * off[i];
  for (let it = 0; it < passate; it++) {
    if ((it & 15) === 15) yield;
    for (let i = 0; i < n; i++) {
      const a = (i - 1 + n) % n, b = (i + 1) % n, a2 = (i - 2 + n) % n, b2 = (i + 2) % n;
      const mx = (4 * (X(a) + X(b)) - X(a2) - X(b2)) / 6, mz = (4 * (Z(a) + Z(b)) - Z(a2) - Z(b2)) / 6;
      const want = (mx - px[i]) * nx[i] + (mz - pz[i]) * nz[i];
      off[i] = Math.max(-limL[i], Math.min(limR[i], off[i] + (want - off[i]) * 0.6));
    }
  }
}

/** il profilo per le velocità dell'IA che guida con gli aiuti arcade (vIA) */
const conAiuti = (P) => ({ ...P, quotaAiuti: P.usaTenuta, strappo: P.strappoIA ?? P.strappo, accCurva: P.accCurvaIA, salti: P.saltiIA ?? P.salti });

/** dalla linea (spostamenti off dal centro) a curvatura, velocità dell'IA, limite di frenata, direzione */
export function profiloLinea(track, spec, off, P, muScale = 1, limite = true) {
  const n = track.n, step = track.step, px = track.px, pz = track.pz, nx = track.nx, nz = track.nz;
  const X = (i) => px[i] + nx[i] * off[i];
  const Z = (i) => pz[i] + nz[i] * off[i];
  // curvatura della traiettoria (cerchio per 3 punti a ±8 m)
  const kap = new Float64Array(n);
  const K = Math.max(2, Math.round(8 / step));
  for (let i = 0; i < n; i++) {
    const a = (i - K + n) % n, b = (i + K) % n;
    const ax = X(a), az = Z(a), bx = X(i), bz = Z(i), cx = X(b), cz = Z(b);
    const ab = Math.hypot(bx - ax, bz - az), bc = Math.hypot(cx - bx, cz - bz), ca = Math.hypot(ax - cx, az - cz);
    const cross = (bx - ax) * (cz - az) - (bz - az) * (cx - ax);
    kap[i] = (2 * cross) / Math.max(1e-6, ab * bc * ca);
  }
  // smussa un poco la curvatura (media su ±6 m)
  const ks = new Float64Array(n);
  const R = Math.max(1, Math.round(6 / step));
  for (let i = 0; i < n; i++) {
    let m = 0;
    for (let k = -R; k <= R; k++) m += Math.abs(kap[(i + k + n) % n]);
    ks[i] = m / (2 * R + 1);
  }
  // 13-11: la media su ±6 m abbassava il picco nei tornanti (Gombet: raggio ~11 m su 20 m di curva) e il profilo
  // dava 2-3 km/h di troppo all'apice: l'IA allargava di 3-4 m in uscita. Per la velocità conta il picco: massimo
  // della curvatura media su ±4 m.
  // (profilo: piccoCurvatura; Cubo Corse resta sulla media)
  if (P.piccoCurvatura) {
    const R4 = Math.max(1, Math.round(4 / step)), km = Float64Array.from(ks);
    for (let i = 0; i < n; i++) { let m = 0; for (let k = -R4; k <= R4; k++) m = Math.max(m, km[(i + k + n) % n]); ks[i] = m; }
  }
  // distanza percorsa sulla traiettoria
  const ds = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    ds[i] = Math.hypot(X(j) - X(i), Z(j) - Z(i));
  }
  // direzione della traiettoria (yaw) e curvatura con segno, smussata
  const yaw = new Float64Array(n), ksig = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i - 1 + n) % n, b = (i + 1) % n;
    yaw[i] = Math.atan2(Z(b) - Z(a), X(b) - X(a));
    let m = 0;
    for (let k = -R; k <= R; k++) m += kap[(i + k + n) % n];
    ksig[i] = m / (2 * R + 1);
  }
  const extra = { ksig, senzaLimite: !limite };
  const prof = speedProfile(track, spec, ks, ds, muScale, P, extra);
  // velocità dell'IA che guida con gli aiuti arcade: a parte, perché v serve anche alla linea disegnata e ai pedali
  // automatici del giocatore, che può guidare senza aiuti
  const vIA = limite && P.aiuti && P.usaTenuta ? speedProfile(track, spec, ks, ds, muScale, conAiuti(P), { ksig, senzaLimite: true }) : prof;
  return { kappa: ksig, v: prof, vIA, inv: extra.inv, ds, yaw };
}

/** tetto dello strappo laterale (velocita.js tettoStrappo) su tutta la pista: ogni cambio di segno limita ±PASSO_STRAPPO m */
function limitaStrappo(v, ksig, step, strappo) {
  const n = v.length, K = Math.max(1, Math.round(PASSO_STRAPPO / step));
  for (let c = 0; c < n; c++) {
    const vMax = tettoStrappo(ksig, c, step, strappo);
    if (vMax === Infinity) continue;
    for (let j = -K; j <= K; j++) { const q = (c + j + n) % n; if (v[q] > vMax) v[q] = vMax; }
  }
}

/**
 * Un limite che scatta (il cordolo comincia di colpo: +1,1 m in un campione) fa uno scalino nella linea che ci sta
 * appoggiata, e la linea disegnata fa uno spigolo. Qui il limite può crescere o calare al massimo di `pendenza` metri per
 * metro di pista: dove scatta in su, la parte nuova arriva gradualmente; non si allarga mai, si stringe soltanto.
 */
function addolcisciLimite(lim, step, pendenza) {
  const n = lim.length, d = pendenza * step;
  for (let giro = 0; giro < 2; giro++) {
    for (let i = 0; i < n; i++) { const p = lim[(i - 1 + n) % n] + d; if (lim[i] > p) lim[i] = p; }
    for (let i = n - 1; i >= 0; i--) { const p = lim[(i + 1) % n] + d; if (lim[i] > p) lim[i] = p; }
  }
}

/**
 * Limite di frenata della traiettoria dinamica (04-12, Gabriele: «mi sembra parecchio prudente»). Il profilo dell'IA
 * frena con P.decel × P.aderenza = 0,77 dell'aderenza: misurata sulla Falco e sull'Astore a Monza, la frenata vera a fondo
 * in rettilineo è 1,27 volte quella (80-235 km/h). Per la linea la frenata è il 92% di quella vera (un piccolo margine
 * per chi frena col dito o con la tastiera), le velocità in curva restano quelle dell'IA: provate al 97% dell'aderenza,
 * nelle curve veloci di Colline l'auto non le teneva e il rosso arrivava tardi. Provato anche il cerchio d'aderenza (in
 * curva meno frenata): abbassava il limite fino a 25 km/h sotto la velocità a cui l'IA fa davvero quelle curve, cioè
 * rosso senza motivo, e non è rimasto.
 */
export const LIMITE_LINEA = { frenata: 0.92, curva: null };
// curva: quota dell'aderenza per la velocità in curva del limite (null = quella del profilo dell'IA, 0,9-0,95). In prova
// (docs/linea-traiettoria.html §3): con 1 il rosso non arriva più nelle curve dove l'auto tiene ancora

/**
 * Profilo di velocità lungo la traiettoria. Con `out` dà anche out.inv, il limite di frenata (04-12): la velocità più
 * alta da cui l'auto riesce ancora a fare tutte le curve che seguono frenando. Non ha il limite dell'accelerazione e usa
 * la frenata di LIMITE_LINEA invece di quella prudente dell'IA: andare più forte di inv[i] in i vuol dire che si doveva già
 * frenare. Lo usa la traiettoria dinamica (gfx/linea.js). Il profilo dell'IA (il valore restituito) non cambia.
 */
export function speedProfile(track, spec, kap, ds, muScale = 1, P = profiloIA(track), out = null) {
  const M = modelloVelocita(track, spec, muScale, P), n = track.n;
  const curve = (mu) => { const v = new Float64Array(n); for (let i = 0; i < n; i++) v[i] = M.vCurva(i, Math.abs(kap[i]), mu); return v; };
  /** indietro: frenata con l'aderenza mu e la quota decel (due giri: la pista è chiusa) */
  const frena = (v, mu, decel) => {
    for (let pass = 0; pass < 2; pass++)
      for (let i = n - 1; i >= 0; i--) {
        const j = (i + 1) % n, lim = M.frena(v[j], kap[j], ds[i], mu, decel);
        if (v[i] > lim) v[i] = lim;
      }
    return v;
  };
  const vCurve = curve(M.mu);
  if (P.strappo && out?.ksig) limitaStrappo(vCurve, out.ksig, track.step, P.strappo);
  if (out && !out.senzaLimite) {
    const vLimite = LIMITE_LINEA.curva == null ? Float64Array.from(vCurve) : curve(spec.mu * muScale * LIMITE_LINEA.curva);
    out.inv = frena(vLimite, spec.mu * muScale, LIMITE_LINEA.frenata);
  }
  const v = frena(vCurve, M.mu, P.decel);
  // avanti: accelerazione
  for (let pass = 0; pass < 2; pass++)
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, lim = M.accelera(v[i], i, ds[i], kap[i]);
      if (v[j] > lim) v[j] = lim;
    }
  return v;
}
