// Giro da far rivedere sull'isola dei record: quello vero di un ghost (campioni del giro, sim/ghostdati.js) oppure, se
// il ghost non c'è, uno ricostruito sull'asse della pista con un profilo di velocità plausibile e la durata del record.
import { CANALI_VECCHI } from '../sim/ghostdati.js';

export class Giro {
  /** dati = campioni piatti del ghost (t, s, x, y, z, yaw, beccheggio, rollio, sterzo e, se canali = 11, gas e freno) */
  constructor(dati, canali = CANALI_VECCHI) {
    this.d = dati;
    this.c = canali;
    this.n = Math.floor(dati.length / canali);
    this.durata = this.n ? dati[(this.n - 1) * canali] : 0;
    this.lunghezza = this.n ? dati[(this.n - 1) * canali + 1] : 0;
  }
  v(i, k) { return this.d[i * this.c + k]; }
  /** indice del campione con il canale k appena sotto x (t e s crescono nel giro) */
  cerca(k, x) {
    let lo = 0, hi = this.n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.v(m, k) <= x) lo = m; else hi = m; }
    return lo;
  }
  /** stato al tempo t: { x, y, z, yaw, pitch, roll, delta, s, kmh, i } */
  stato(t, st = {}) {
    t = Math.min(this.durata, Math.max(0, t));
    const i = this.cerca(0, t), j = Math.min(this.n - 1, i + 1), t0 = this.v(i, 0), t1 = this.v(j, 0);
    const a = t1 > t0 ? (t - t0) / (t1 - t0) : 0, L = (k) => this.v(i, k) + (this.v(j, k) - this.v(i, k)) * a;
    let dy = this.v(j, 5) - this.v(i, 5);
    while (dy > Math.PI) dy -= 2 * Math.PI;
    while (dy < -Math.PI) dy += 2 * Math.PI;
    st.x = L(2); st.y = L(3); st.z = L(4); st.yaw = this.v(i, 5) + dy * a; st.pitch = L(6); st.roll = L(7); st.delta = L(8);
    st.s = L(1); st.i = i;
    // velocità su una finestra di qualche campione (quella fra due soli campioni balla)
    const p = Math.max(0, i - 3), q = Math.min(this.n - 1, i + 4), dt = this.v(q, 0) - this.v(p, 0);
    st.kmh = dt > 0 ? ((this.v(q, 1) - this.v(p, 1)) / dt) * 3.6 : 0;
    return st;
  }
  /** tempo in cui il giro passa a s metri dal traguardo */
  tempoA(s) {
    if (s <= 0) return 0;
    if (s >= this.lunghezza) return this.durata;
    const i = this.cerca(1, s), j = Math.min(this.n - 1, i + 1), s0 = this.v(i, 1), s1 = this.v(j, 1);
    return this.v(i, 0) + (this.v(j, 0) - this.v(i, 0)) * (s1 > s0 ? (s - s0) / (s1 - s0) : 0);
  }
  /** velocità (km/h) di ogni campione, per colorare la traiettoria */
  velocita() {
    const out = new Float32Array(this.n), st = {};
    for (let i = 0; i < this.n; i++) out[i] = this.stato(this.v(i, 0), st).kmh;
    return out;
  }
}

/**
 * Giro ricostruito sull'asse (centro = [[x, y, z, larghezza], …] dal traguardo, ~6 m fra i punti): limite in curva a
 * 1,3 g, frenate a 1,1 g e accelerazioni a 0,5 g, poi tempi riscalati perché il giro duri `tempo` secondi.
 */
export function giroRicostruito(centro, tempo) {
  const n = centro.length, ds = [], kap = [], v = [];
  for (let i = 0; i < n; i++) { const a = centro[i], b = centro[(i + 1) % n]; ds.push(Math.hypot(b[0] - a[0], b[2] - a[2]) || 0.01); }
  const dir = (i) => { const a = centro[(i - 1 + n) % n], b = centro[(i + 1) % n]; return Math.atan2(b[2] - a[2], b[0] - a[0]); };
  for (let i = 0; i < n; i++) {
    let d = dir((i + 2) % n) - dir((i - 2 + n) % n);
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    kap.push(Math.abs(d) / (ds[i] * 4));
    v.push(Math.min(80, Math.sqrt(12.7 / Math.max(1e-4, kap[i]))));
  }
  for (let giro = 0; giro < 2; giro++) {
    for (let i = n - 1; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[(i + 1) % n] ** 2 + 2 * 10.8 * ds[i]));
    for (let i = 0; i < n; i++) v[(i + 1) % n] = Math.min(v[(i + 1) % n], Math.sqrt(v[i] ** 2 + 2 * 4.9 * ds[i]));
  }
  const t = [0], s = [0];
  for (let i = 0; i < n; i++) { t.push(t[i] + ds[i] / ((v[i] + v[(i + 1) % n]) / 2)); s.push(s[i] + ds[i]); }
  const k = tempo > 0 ? tempo / t[n] : 1, dati = [];
  for (let i = 0; i <= n; i++) {
    const p = centro[i % n];
    dati.push(t[i] * k, s[i], p[0], p[1], p[2], dir(i % n), 0, 0, 0);
  }
  return new Giro(dati);
}
