// Traiettoria ideale disegnata sull'asfalto: nastro tratteggiato colorato (verde = gas, giallo = rilascio, rosso = frenata).
// Si accende e spegne con mesh.visible.
// Due modi di colorarla (04-12, Gabriele: interruttore per confrontarle, impostazione lineaColori):
//  - «fissi»: i colori vengono dal profilo di velocità dell'IA e sono gli stessi a ogni giro;
//  - «dinamici»: davanti all'auto i colori si ricalcolano a ogni fotogramma con la velocità di chi guida e il limite di
//    frenata della sua auto (rl.inv, racingline.js). Rosso = arrivandoci a questa velocità lì devi già frenare;
//    giallo = il punto di frenata è poco più avanti; verde = niente da fare. Più veloce arrivi, prima arriva il rosso.
import * as THREE from 'three';

const VERDE = new THREE.Color(0x35e06b), GIALLO = new THREE.Color(0xffd23f), ROSSO = new THREE.Color(0xff3b2f);

/** parametri della traiettoria dinamica */
export const DINAMICA = {
  avanti: 340,        // m davanti all'auto ricolorati a ogni fotogramma (oltre restano i colori fissi)
  dietro: 8,          // m dietro all'auto (il tratto sotto il muso)
  riflessi: 0.15,     // s di reazione: il rosso compare un po' prima del punto di frenata vero
  preavviso: 0.7,     // s di giallo prima del rosso
  passo: 4,           // m fra un controllo e l'altro nel preavviso
  margine: 0.5,       // m/s di tolleranza sul limite di frenata
  accPrevista: 6,     // m/s² con cui si immagina di accelerare verso una frenata lontana
  lontano: 30,        // m: oltre questa distanza una zona di frenata del profilo resta gialla se ci arriveresti troppo forte
};

export function racingLineMesh(track, rl) {
  const n = track.n, ds = track.step;
  const W = 0.7;          // larghezza del nastro (m)
  const DASH = 3, GAP = 1.4; // tratteggio (m)
  const pos = [], col = [], qs = [], idx = [];
  const c = new THREE.Color();
  // accelerazione longitudinale prevista (m/s²) fra un campione e il successivo, guardando 20 m avanti
  const acc = new Float32Array(n);
  const ahead = Math.max(1, Math.round(20 / ds));
  for (let i = 0; i < n; i++) {
    const v0 = rl.v[i], v1 = rl.v[(i + ahead) % n];
    acc[i] = (v1 * v1 - v0 * v0) / (2 * ahead * ds);
  }
  const p = {};
  let s = 0;
  const L = track.length;
  while (s < L) {
    const s1 = Math.min(L, s + DASH);
    const base = pos.length / 3;
    let k = 0;
    for (let q = s; q <= s1 + 1e-6; q += 0.75, k++) {
      const i = Math.floor(q / ds) % n;
      const off = rl.off[i] + (rl.off[(i + 1) % n] - rl.off[i]) * ((q / ds) % 1);
      for (const side of [-1, 1]) {
        track.pointAt(q, off + (side * W) / 2, p);
        pos.push(p.x, p.y + 0.045, p.z);
      }
      const a = acc[i];
      if (a < -3) c.copy(ROSSO);
      else if (a < 0.5) c.copy(GIALLO).lerp(ROSSO, Math.max(0, Math.min(1, (-a - 0.5) / 2.5)));
      else c.copy(VERDE);
      col.push(c.r, c.g, c.b, c.r, c.g, c.b);
      qs.push(q);
    }
    for (let j = 0; j < k - 1; j++) {
      const a = base + j * 2;
      idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
    s += DASH + GAP;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const colAttr = new THREE.Float32BufferAttribute(col, 3);
  colAttr.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('color', colAttr);
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'traiettoria';
  mesh.renderOrder = 2;
  mesh.frustumCulled = false;
  mesh.userData.linea = new ColoriDinamici(track, colAttr, Float32Array.from(col), Float32Array.from(qs), acc);
  return mesh;
}

/** colori della traiettoria davanti all'auto, ricalcolati a ogni fotogramma (modo «dinamici») */
class ColoriDinamici {
  constructor(track, attr, fissi, qs, acc) {
    this.track = track; this.attr = attr; this.fissi = fissi; this.qs = qs; this.acc = acc;
    this.toccati = new Int32Array(qs.length); this.nToccati = 0;     // coppie di vertici ricolorate l'ultima volta
    this.u = 0;                                                    // urgenza dell'ultima coppia valutata (per le prove)
  }

  /** indice della prima coppia di vertici con q ≥ s (ricerca binaria: le coppie sono in ordine di distanza) */
  _primo(s) {
    const q = this.qs;
    let lo = 0, hi = q.length;
    while (lo < hi) { const m = (lo + hi) >> 1; if (q[m] < s) lo = m + 1; else hi = m; }
    return lo % q.length;
  }

  /** limite di frenata in s (m/s), interpolato */
  _inv(inv, s) {
    const tr = this.track, f = tr.wrapS(s) / tr.step, i = Math.floor(f) % tr.n, j = (i + 1) % tr.n, t = f - Math.floor(f);
    return inv[i] + (inv[j] - inv[i]) * t;
  }

  /**
   * urgenza di frenata del punto q per chi è in s a velocità v (m/s): 0 = gas, (0, 1) = giallo sempre più vicino al
   * rosso, 1 = qui bisogna già frenare
   */
  urgenza(inv, s, v, q) {
    const D = DINAMICA, dq = this.track.wrapS(q - s);
    const qR = q + v * D.riflessi;
    if (v > this._inv(inv, qR) + D.margine) return 1;
    const avviso = v * D.preavviso;
    for (let d = D.passo; d <= avviso; d += D.passo) {
      if (v > this._inv(inv, qR + d) + D.margine) return 0.35 + 0.6 * (1 - d / avviso);
    }
    // frenata del profilo ancora lontana: gialla se accelerando fin lì ci arriveresti troppo forte
    if (dq > D.lontano && dq < this.track.length / 2 && v > 12) {
      const i = Math.floor(this.track.wrapS(q) / this.track.step) % this.track.n;
      if (this.acc[i] < -0.5 && Math.sqrt(v * v + 2 * D.accPrevista * dq) > this._inv(inv, qR) + D.margine) return this.acc[i] < -3 ? 0.5 : 0.3;
    }
    return 0;
  }

  /** rimette i colori fissi dove la volta scorsa erano stati ricalcolati */
  ripristina() {
    if (!this.nToccati) return;
    const a = this.attr.array, f = this.fissi;
    let lo = Infinity, hi = -1;
    for (let k = 0; k < this.nToccati; k++) {
      const j = this.toccati[k], o = j * 6;
      for (let h = 0; h < 6; h++) a[o + h] = f[o + h];
      if (j < lo) lo = j; if (j > hi) hi = j;
    }
    this.nToccati = 0;
    this._segna(lo, hi);
  }

  /** ricolora il tratto davanti all'auto: s = dove sta (m), v = velocità (m/s), inv = limite di frenata della sua auto */
  aggiorna(s, v, inv) {
    if (!inv) return this.ripristina();
    const a = this.attr.array, f = this.fissi, q = this.qs, N = q.length, D = DINAMICA, L = this.track.length;
    // prima i colori fissi dove si era dipinto (l'auto è andata avanti), poi il tratto nuovo
    for (let k = 0; k < this.nToccati; k++) { const o = this.toccati[k] * 6; for (let h = 0; h < 6; h++) a[o + h] = f[o + h]; }
    let lo = Infinity, hi = -1;
    for (let k = 0; k < this.nToccati; k++) { const j = this.toccati[k]; if (j < lo) lo = j; if (j > hi) hi = j; }
    this.nToccati = 0;
    const c = new THREE.Color();
    let j = this._primo(this.track.wrapS(s - D.dietro));
    for (let n = 0; n < N; n++, j = (j + 1) % N) {
      const dq = this.track.wrapS(q[j] - s + D.dietro) - D.dietro;      // −dietro … L − dietro
      if (dq > D.avanti || dq > L - D.dietro) break;
      const u = this.urgenza(inv, s, v, q[j]);
      if (u <= 0) c.copy(VERDE);
      else if (u >= 1) c.copy(ROSSO);
      else c.copy(GIALLO).lerp(ROSSO, Math.max(0, (u - 0.3) / 0.7));
      const o = j * 6;
      a[o] = a[o + 3] = c.r; a[o + 1] = a[o + 4] = c.g; a[o + 2] = a[o + 5] = c.b;
      this.toccati[this.nToccati++] = j;
      if (j < lo) lo = j; if (j > hi) hi = j;
      this.u = u;
    }
    this._segna(lo, hi);
  }

  /** manda alla scheda video solo il pezzo cambiato (con il giro della pista può essere quasi tutto: va bene lo stesso) */
  _segna(lo, hi) {
    if (hi < lo) return;
    const A = this.attr;
    A.clearUpdateRanges();
    A.addUpdateRange(lo * 6, (hi - lo + 1) * 6);
    A.needsUpdate = true;
  }
}
