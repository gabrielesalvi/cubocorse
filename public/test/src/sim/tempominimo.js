// Linea a tempo minimo. Parte da quella a curvatura minima (l'elastico di racingline.js) e la sposta con «gobbe» lisce
// (coseno largo 2·gobba m) ovunque il tempo del giro, calcolato col profilo di velocità dell'IA, scende; dentro gli stessi
// limiti. Gobbe prima ampie, poi più piccole. La curvatura minima fa le esse seguendo la S; il tempo minimo le raddrizza e
// sposta gli apici dove conviene, come fa un pilota vero (docs/linea-traiettoria.html).
// Ogni prova cambia la linea su pochi metri: curvatura e velocità si ricalcolano solo lì, e frenata e accelerazione si
// propagano finché non tornano uguali a prima. Stesso risultato del ricalcolo completo, decine di volte più in fretta.
import { modelloVelocita, tettoStrappo, PASSO_STRAPPO } from './velocita.js';

// gobbe = [semilarghezza, distanza fra una prova e l'altra] in metri, una ricerca dopo l'altra, dalla più larga (il profilo
// può averne di sue, P.gobbe); ampiezze delle gobbe in metri, dalla più grande; giri = passate per ampiezza (si ferma prima
// se nessuna gobba migliora). Dopo: media su ±media m e liscia passate dell'elastico a passo 1 (racingline.js), perché
// le gobbe lasciano ondine corte e dove la linea si appoggia ai limiti ne copia le irregolarità (in città i muri)
export const TEMPO_MINIMO = { gobbe: [[12, 8]], ampiezze: [0.8, 0.4, 0.2], giri: 2, media: 4, liscia: 20 };

const NOMI = ['off', 'X', 'Z', 'kap', 'ksa', 'ks', 'ksig', 'ds', 'vc', 'vb', 'vf'];

/** stato della linea e del suo profilo, con una copia di prova (s) che si accetta o si scarta */
class StatoLinea {
  constructor(track, spec, off, limL, limR, P, muScale) {
    const n = track.n, st = track.step;
    Object.assign(this, { track, P, n, limL, limR, M: modelloVelocita(track, spec, muScale, P) });
    this.K = Math.max(2, Math.round(8 / st));                       // curvatura per 3 punti a ±8 m (come racingline.js)
    this.R = Math.max(1, Math.round(6 / st));                       // media su ±6 m
    this.R4 = P.piccoCurvatura ? Math.max(1, Math.round(4 / st)) : 0;
    this.KS = P.strappo ? Math.max(1, Math.round(PASSO_STRAPPO / st)) : 0;
    this.a = {}; this.s = {};
    for (const k of NOMI) this.a[k] = new Float64Array(n);
    this.a.off.set(off);
    const tutti = Array.from({ length: n }, (_, i) => i);
    for (const k of ['X', 'kap', 'ksa', 'ks', 'ds', 'vc']) this._calcola(this.a, k, tutti);
    for (let g = 0; g < 2; g++) for (let i = n - 1; i >= 0; i--) this.a.vb[i] = this._vb(this.a, i);
    this.a.vb.forEach((v, i) => { this.a.vf[i] = v; });
    for (let g = 0; g < 2; g++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.a.vf[j] = this._vf(this.a, j); }
    for (const k of NOMI) this.s[k] = Float64Array.from(this.a[k]);
    this.segno = new Uint8Array(n); this.toccati = [];
  }
  w(i) { return ((i % this.n) + this.n) % this.n; }
  /** ricalcola la grandezza k nei punti idx, leggendo e scrivendo nell'insieme di array A */
  _calcola(A, k, idx) {
    const t = this.track, w = (i) => this.w(i);
    for (const i of idx) {
      if (k === 'X') { A.X[i] = t.px[i] + t.nx[i] * A.off[i]; A.Z[i] = t.pz[i] + t.nz[i] * A.off[i]; }
      else if (k === 'kap') {
        const a = w(i - this.K), b = w(i + this.K), ax = A.X[a], az = A.Z[a], bx = A.X[i], bz = A.Z[i], cx = A.X[b], cz = A.Z[b];
        const ab = Math.hypot(bx - ax, bz - az), bc = Math.hypot(cx - bx, cz - bz), ca = Math.hypot(ax - cx, az - cz);
        A.kap[i] = (2 * ((bx - ax) * (cz - az) - (bz - az) * (cx - ax))) / Math.max(1e-6, ab * bc * ca);
      } else if (k === 'ksa') {
        let m = 0, ms = 0;
        for (let j = -this.R; j <= this.R; j++) { const q = A.kap[w(i + j)]; m += Math.abs(q); ms += q; }
        A.ksa[i] = m / (2 * this.R + 1); A.ksig[i] = ms / (2 * this.R + 1);
      } else if (k === 'ks') {
        let m = A.ksa[i];
        for (let j = -this.R4; j <= this.R4; j++) m = Math.max(m, A.ksa[w(i + j)]);
        A.ks[i] = m;
      } else if (k === 'ds') { const j = w(i + 1); A.ds[i] = Math.hypot(A.X[j] - A.X[i], A.Z[j] - A.Z[i]); }
      else if (k === 'vc') {
        let v = this.M.vCurva(i, A.ks[i]);
        for (let j = -this.KS; j <= this.KS && this.KS; j++) v = Math.min(v, tettoStrappo(A.ksig, w(i + j), this.track.step, this.P.strappo));
        A.vc[i] = v;
      }
    }
  }
  _vb(A, i) { const j = this.w(i + 1); return Math.min(A.vc[i], this.M.frena(A.vb[j], A.ks[j], A.ds[i], this.M.mu, this.P.decel)); }
  _vf(A, j) { const i = this.w(j - 1); return Math.min(A.vb[j], this.M.accelera(A.vf[i], i, A.ds[i], A.ks[i])); }
  _tocca(i) { if (!this.segno[i]) { this.segno[i] = 1; this.toccati.push(i); } }

  /** prova: aggiunge d[j] (j da −L a L) alla linea attorno a c; restituisce la differenza del tempo del giro */
  prova(c, d, L) {
    const S = this.s, A = this.a, n = this.n, w = (i) => this.w(i);
    const giro = (r) => { const o = []; for (let j = -r; j <= r; j++) o.push(w(c + j)); return o; };
    for (let j = -L; j <= L; j++) { const i = w(c + j); S.off[i] = Math.max(-this.limL[i], Math.min(this.limR[i], A.off[i] + d[j + L])); this._tocca(i); }
    const rK = L + this.K, rR = rK + this.R, r4 = rR + this.R4, rV = r4 + 2 * this.KS;
    this._calcola(S, 'X', giro(L)); this._calcola(S, 'kap', giro(rK)); this._calcola(S, 'ksa', giro(rR));
    this._calcola(S, 'ks', giro(r4)); this._calcola(S, 'ds', giro(L + 1)); this._calcola(S, 'vc', giro(rV));
    for (let j = -rV; j <= rV; j++) this._tocca(w(c + j));
    // frenata all'indietro dalla fine del tratto toccato, finché torna uguale a prima
    let i = w(c + rV), passi = 0;
    for (; passi < n; passi++, i = w(i - 1)) {
      const v = this._vb(S, i), fuori = passi > 2 * rV + 1;
      if (fuori && v === A.vb[i]) break;
      S.vb[i] = v; this._tocca(i);
    }
    // accelerazione in avanti dall'inizio di ciò che è cambiato, finché torna uguale a prima
    let j = w(i + 1); passi = 0;
    const fine = 2 * rV + 2 + ((c - i + n) % n);
    for (; passi < n; passi++, j = w(j + 1)) {
      const v = this._vf(S, j);
      if (passi > fine && v === A.vf[j]) break;
      S.vf[j] = v; this._tocca(j);
    }
    let dT = 0;
    for (const q of this.toccati) dT += S.ds[q] / Math.max(1, S.vf[q]) - A.ds[q] / Math.max(1, A.vf[q]);
    return dT;
  }
  /** tiene (true) o scarta l'ultima prova */
  chiudi(tieni) {
    const [da, a] = tieni ? [this.s, this.a] : [this.a, this.s];
    for (const q of this.toccati) { for (const k of NOMI) a[k][q] = da[k][q]; this.segno[q] = 0; }
    this.toccati.length = 0;
  }
}

/** sposta off (sul posto) verso il tempo minimo; generatore: cede ogni tanto per il caricamento a pezzi */
export function* ottimizzaTempo(track, spec, off, limL, limR, P, muScale = 1) {
  const S = new StatoLinea(track, spec, off, limL, limR, P, muScale);
  for (const [gobba, passo] of P.gobbe || TEMPO_MINIMO.gobbe) yield* cercaGobbe(S, gobba, passo);
  off.set(S.a.off);
}

/** una ricerca con gobbe di semilarghezza larghezza, una prova ogni distanza metri */
function* cercaGobbe(S, larghezza, distanza) {
  const n = S.n, st = S.track.step, L = Math.round(larghezza / st), passo = Math.max(1, Math.round(distanza / st));
  const gobba = [];
  for (let j = -L; j <= L; j++) gobba.push(0.5 * (1 + Math.cos((Math.PI * j) / L)));
  let k = 0;
  for (const amp of TEMPO_MINIMO.ampiezze) {
    for (let giro = 0; giro < TEMPO_MINIMO.giri; giro++) {
      let migliorati = 0;
      for (let c = 0; c < n; c += passo) {
        if ((++k & 63) === 0) yield;
        for (const segno of [1, -1]) {
          const dT = S.prova(c, gobba.map((g) => segno * amp * g), L);
          S.chiudi(dT < -1e-4);
          if (dT < -1e-4) { migliorati++; break; }
        }
      }
      if (!migliorati) break;
    }
  }
}
export { StatoLinea as StatoLineaPerTest };
