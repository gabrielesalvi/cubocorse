// Attrezzi per i landmark in stile gioco (22-12-2026): lo stesso linguaggio di landmark-president-gioco.js (tinte piatte, finestre a
// rettangoli, poche righe larghe, nessuna texture sulle pareti), messo in comune per gli altri landmark di Roncadelle.
// Coordinate del pacchetto (x est, y nord). Ogni modello usa quote proprie, con zref = quota del terreno nel punto di riferimento:
// `dz` porta tutto in blocco sul terreno del gioco. Le scritte di un landmark stanno in una sola tela: una mesh in più, non una per insegna.
import * as THREE from 'three';
import { Pezzi } from './landmark.js';
import { forma, suddividi } from './geom.js';

export const K = (h) => new THREE.Color(h);
export const T = { vetro: K('#2f353b'), vetrina: K('#33485a'), montante: K('#1f272e'), bianco: K('#efebe2'), pietra: K('#d9d3c5'), pietraScura: K('#b9b2a3'), coppi: K('#b4603f'), legno: K('#8a6446'), gronda: K('#4a4541'),
  ferro: K('#3a3f44'), acciaio: K('#9aa2a8'), mattone: K('#a65a3f'), verde: K('#3f6b4a'), foglia: K('#4f8a3c'), tetto: K('#8b8f92'), ombra: K('#4a443d') };

/** percorso in pianta. verso = +1 se l'esterno è a sinistra di chi cammina da p[0] in poi, -1 se è a destra */
export class Percorso {
  constructor(p, verso = 1, chiuso = false) {
    if (chiuso) verso = p.reduce((t, q, i) => { const r = p[(i + 1) % p.length]; return t + q[0] * r[1] - r[0] * q[1]; }, 0) > 0 ? -1 : 1;   // pianta chiusa: l'esterno si ricava dal giro
    this.p = chiuso ? [...p, p[0]] : p; this.verso = verso; this.chiuso = chiuso; this.s = [0]; this.n = [];
    for (let i = 0; i < this.p.length - 1; i++) { const a = this.p[i], b = this.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.s.push(this.s[i] + l); this.n.push([-(b[1] - a[1]) / l * verso, (b[0] - a[0]) / l * verso]); }
    this.len = this.s[this.s.length - 1]; const N = this.n.length;
    this.m = this.p.map((_, i) => { const a = this.n[i ? i - 1 : chiuso ? N - 1 : 0], b = this.n[i < N ? i : chiuso ? 0 : N - 1], k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]; });
  }
  i(s) { let i = 0; while (i < this.n.length - 1 && s > this.s[i + 1] - 1e-6) i++; return i; }
  /** punto a distanza s, scostato di off verso l'esterno (agli spigoli lungo la bisettrice) */
  at(s, off = 0, i = this.i(s)) {
    const l = this.s[i + 1] - this.s[i], u = (s - this.s[i]) / l, a = this.p[i], b = this.p[i + 1];
    const n = Math.abs(u) < 1e-4 && (i || this.chiuso) ? this.m[i] : Math.abs(u - 1) < 1e-4 && (i < this.n.length - 1 || this.chiuso) ? this.m[i + 1] : this.n[i];
    return [a[0] + (b[0] - a[0]) * u + n[0] * off, a[1] + (b[1] - a[1]) * u + n[1] * off];
  }
  pezzi(s0 = 0, s1 = this.len) { const o = [], N = this.n.length; for (let i = 0; i < N; i++) { const a = i ? Math.max(s0, this.s[i]) : s0, b = i < N - 1 ? Math.min(s1, this.s[i + 1]) : s1; if (b - a > 1e-3) o.push([i, a, b]); } return o; }
  t(s = 0) { const n = this.n[this.i(s)]; return [n[1], -n[0]]; }
}
/** parete dritta da a a b, vista da fuori: a sta a sinistra di chi guarda */
export const parete = (a, b) => new Percorso([a, b], -1);

/** testo su una casella della tela: riduce il carattere finché ci sta */
export function testo(x, W, H, t, { colore = '#fff', font = 'bold 64px Arial, sans-serif', y = 0.5, alto = 0.7, largo = 0.92, cx = 0.5 } = {}) {
  let px = Math.round(H * alto); x.font = font.replace(/\d+px/, px + 'px'); while (x.measureText(t).width > W * largo && px > 6) { px -= 1; x.font = font.replace(/\d+px/, px + 'px'); }
  x.fillStyle = colore; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, W * cx, H * y + px * 0.04);
}

export class Cantiere {
  constructor(terreno, id, [x, y], zref) { this.terreno = terreno; this.id = id; this.dz = terreno.z(x, y) - zref; this.P = new Pezzi(); this.luci = new Pezzi(); this.extra = []; this.tele = []; this.rialzi = []; }
  /** terreno del gioco nelle quote del modello */
  suolo(x, y) { return this.terreno.z(x, y) - this.dz; }

  // ---------------------------------------------------------------- superfici
  fascia(per, z0, z1, k, s0 = 0, s1 = per.len, off = 0) { for (const [i, a, b] of per.pezzi(s0, s1)) { const p = per.at(a, off, i), q = per.at(b, off, i); this.P.quad([...p, z0], [...q, z0], [...q, z1], [...p, z1], k); } return per; }
  orizz(per, s0, s1, o0, o1, z, k) { for (const [i, a, b] of per.pezzi(s0, s1)) this.P.quad([...per.at(a, o0, i), z], [...per.at(b, o0, i), z], [...per.at(b, o1, i), z], [...per.at(a, o1, i), z], k); }
  piano(R, z, k) { this.P.piano(R, z, k); }
  /** piano dove si cammina sopra il terreno (piazzale rialzato, gradini): il pubblico disegnato lì sta in piedi a questa quota, non affondato (landmarkCircuito -> terreno.rialzi) */
  calpestio(R, z) { this.rialzi.push({ anello: R, z: z + this.dz }); }
  /** zona dove il pubblico non sta (vasche, aiuole) */
  vuoto(R) { this.rialzi.push({ anello: R, vuoto: true }); }
  /** mensola, cornicione, pensilina: scatola appesa alla parete, sporgente da o0 a o1 */
  sporto(per, s0, s1, z0, z1, o1, k, { o0 = 0, sotto = k, sopra = k } = {}) {
    this.fascia(per, z0, z1, k, s0, s1, o1); this.orizz(per, s0, s1, o0, o1, z1, sopra); this.orizz(per, s0, s1, o0, o1, z0, sotto);
    if (!per.chiuso) for (const s of [s0, s1]) { const a = per.at(s, o0), b = per.at(s, o1); this.P.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], k); }
  }
  /** superficie appoggiata al terreno (marciapiedi, piazzali), `su` metri sopra */
  stendi(R, k, su = 0.06, passo = 3) { const a = suddividi(new THREE.ShapeGeometry(forma({ anello: R, buchi: [] }, 1e9)), passo).attributes.position.array; for (let i = 0; i < a.length; i += 9) this.P.tri(...[0, 3, 6].map((q) => [a[i + q], a[i + q + 1], this.suolo(a[i + q], a[i + q + 1]) + su]), k); }

  // ---------------------------------------------------------------- aperture
  rett(per, c, w, z0, z1, k, off = 0.07) { this.fascia(per, z0, z1, k, c - w / 2, c + w / 2, off); }
  /** file di finestre uguali. centri = distanze lungo la parete; o: k vetro, cornice, bordo, scuri 'aperti'|'chiusi', ks, davanzale, croce, chiuse(i) → scuri chiusi */
  finestre(per, centri, w, z0, z1, { k = T.vetro, cornice = null, bordo = 0.13, scuri = null, ks = T.verde, davanzale = null, croce = false, chiuse = null } = {}) {
    centri.forEach((c, i) => {
      if (cornice) this.fascia(per, z0 - bordo, z1 + bordo, cornice, c - w / 2 - bordo, c + w / 2 + bordo, 0.035);
      const giu = scuri === 'chiusi' || (chiuse && chiuse(i));
      this.rett(per, c, w, z0, z1, giu ? ks : k); if (giu) this.rett(per, c, 0.06, z0, z1, T.montante, 0.1); else if (croce) this.rett(per, c, 0.07, z0, z1, cornice || T.montante, 0.1);
      if (scuri === 'aperti' && !giu) for (const g of [-1, 1]) this.rett(per, c + g * (w * 0.75 + 0.03), w / 2, z0 - 0.03, z1 + 0.03, ks, 0.1);
      if (davanzale) this.sporto(per, c - w / 2 - 0.12, c + w / 2 + 0.12, z0 - 0.14, z0 - 0.03, 0.2, davanzale);
    });
  }
  /** file regolari per i lati senza foto: finestre a passo costante, centrate sulla parete. righe = [[z0, z1], ...] */
  serie(per, passo, w, righe, o = {}, margine = 1.4) { const n = Math.max(1, Math.floor((per.len - 2 * margine) / passo) + 1), c = Array.from({ length: n }, (_, i) => per.len / 2 + (i - (n - 1) / 2) * passo); if (per.len > w + 0.8) for (const [z0, z1] of righe) this.finestre(per, c, w, z0, z1, o); }
  vetrata(per, s0, s1, z0, z1, n = 1, { k = T.vetrina, km = T.montante, off = 0.07, telaio = 0.07 } = {}) { this.fascia(per, z0, z1, k, s0, s1, off); for (let j = 0; j <= n; j++) { const s = s0 + (s1 - s0) * j / n; this.fascia(per, z0, z1, km, s - telaio / 2, s + telaio / 2, off + 0.03); } for (const z of [z0, z1 - telaio]) this.fascia(per, z, z + telaio, km, s0, s1, off + 0.03); }
  /** apertura ad arco piena: larga w, spalla a zs, freccia h (h = w/2 → tutto sesto) */
  arco(per, c, w, z0, zs, k, { off = 0.07, h = w / 2, n = 8 } = {}) {
    if (zs > z0) this.rett(per, c, w, z0, zs, k, off); const f = (a) => [...per.at(c - w / 2 * Math.cos(a), off), zs + h * Math.sin(a)], o = [...per.at(c, off), zs];
    for (let i = 0; i < n; i++) this.P.tri(o, f(Math.PI * i / n), f(Math.PI * (i + 1) / n), k);
  }
  /** cornice d'arco larga b attorno a un'apertura larga w (con i piedritti fino a z0) */
  ghiera(per, c, w, z0, zs, b, k, { off = 0.05, h = w / 2, n = 10, k2 = null } = {}) {
    for (const g of [-1, 1]) this.rett(per, c + g * (w / 2 + b / 2), b, z0, zs, k, off);
    const f = (a, e) => [...per.at(c - (w / 2 + e) * Math.cos(a), off), zs + (h + e) * Math.sin(a)];
    for (let i = 0; i < n; i++) { const a = Math.PI * i / n, d = Math.PI * (i + 1) / n; this.P.quad(f(a, 0), f(d, 0), f(d, b), f(a, b), k2 && i % 2 ? k2 : k); }
  }
  ovale(per, c, z, rx, rz, k, off = 0.07, n = 12) { const o = [...per.at(c, off), z], f = (a) => [...per.at(c + rx * Math.cos(a), off), z + rz * Math.sin(a)]; for (let i = 0; i < n; i++) this.P.tri(o, f(2 * Math.PI * i / n), f(2 * Math.PI * (i + 1) / n), k); }
  /** poligono qualunque sulla parete: punti [s, z] */
  sagoma(per, Q, k, off = 0.05) { const a = new THREE.ShapeGeometry(new THREE.Shape(Q.map(([s, z]) => new THREE.Vector2(s, z)))).toNonIndexed().attributes.position.array, f = (i) => [...per.at(a[i], off), a[i + 1]]; for (let i = 0; i < a.length; i += 9) this.P.tri(f(i), f(i + 3), f(i + 6), k); }

  // ---------------------------------------------------------------- portici, colonne, corpi semplici, gradinate
  /** muro forato da archi veri (si passa sotto): centri e luci w lungo la parete, imposta zs, freccia h, cima z1, spessore sp verso l'interno.
      z0 = piede dei pilastri; null → il muro parte dall'imposta (sotto ci vanno le colonne) */
  porticato(per, centri, w, zs, h, z1, k, { s0 = 0, s1 = per.len, sp = 0.45, off = 0, z0 = null, k2 = k, n = 8 } = {}) {
    const W = centri.map((_, i) => (Array.isArray(w) ? w[i] : w)), f = (i, j) => { const a = Math.PI * j / n; return [centri[i] - W[i] / 2 * Math.cos(a), zs + h * Math.sin(a)]; }, pieni = []; let a = s0;
    centri.forEach((c, i) => { if (c - W[i] / 2 > a + 1e-3) pieni.push([a, c - W[i] / 2]); a = c + W[i] / 2; }); if (s1 > a + 1e-3) pieni.push([a, s1]);
    for (const o of [off, off - sp]) { for (const [l, r] of pieni) this.fascia(per, z0 ?? zs, z1, k, l, r, o); centri.forEach((_, i) => { for (let j = 0; j < n; j++) { const [sa, za] = f(i, j), [sb, zb] = f(i, j + 1), p = per.at(sa, o), q = per.at(sb, o); this.P.quad([...p, za], [...q, zb], [...q, z1], [...p, z1], k); } }); }
    centri.forEach((_, i) => { for (let j = 0; j < n; j++) { const [sa, za] = f(i, j), [sb, zb] = f(i, j + 1); this.P.quad([...per.at(sa, off), za], [...per.at(sb, off), zb], [...per.at(sb, off - sp), zb], [...per.at(sa, off - sp), za], k2); } });
    if (z0 === null) for (const [l, r] of pieni) this.orizz(per, l, r, off, off - sp, zs, k2); else for (const s of pieni.flat()) { const p = per.at(s, off), q = per.at(s, off - sp); this.P.quad([...p, z0], [...q, z0], [...q, zs], [...p, zs], k2); }
  }
  /** colonna tonda con base e capitello quadrati */
  colonna(x, y, z0, z1, r, k, { u = [1, 0], cap = r * 2.7, n = 8, hc = 0.2, hb = 0.16 } = {}) {
    const f = (i, q) => [x + q * Math.cos(2 * Math.PI * i / n), y + q * Math.sin(2 * Math.PI * i / n)]; for (let i = 0; i < n; i++) this.P.quad([...f(i, r), z0], [...f(i + 1, r), z0], [...f(i + 1, r * 0.88), z1], [...f(i, r * 0.88), z1], k);
    if (hc) this.P.scatola(x, y, u, cap, cap, z1 - hc, z1, k); if (hb) this.P.scatola(x, y, u, cap, cap, z0, z0 + hb, k);
  }
  /** cerchio (corona) sulla parete */
  anello(per, c, z, r, b, k, off = 0.08, n = 20) { const f = (i, q) => [...per.at(c + q * Math.cos(2 * Math.PI * i / n), off), z + q * Math.sin(2 * Math.PI * i / n)]; for (let i = 0; i < n; i++) this.P.quad(f(i, r - b / 2), f(i + 1, r - b / 2), f(i + 1, r + b / 2), f(i, r + b / 2), k); }
  /** edificio a tetto piano: pareti, copertura, bordo. Restituisce il percorso del perimetro */
  corpo(Q, z0, h, k, { tetto = T.tetto, bordo = null, sb = 0.1, hb = 0.3, sotto = false } = {}) { const per = new Percorso(Q, -1, true); this.fascia(per, z0, h, k); this.piano(Q, h - 0.12, tetto); if (sotto) this.piano(Q, z0, k); if (bordo) this.sporto(per, 0, per.len, h - hb, h + 0.05, sb, bordo, { o0: -0.2 }); return per; }
  /** gradinata che scende verso l'esterno: da za a zb in n scalini larghi ped, a partire da off */
  gradini(per, s0, s1, za, zb, n, ped, k, { off = 0, sopra = k } = {}) { for (let i = 0; i < n; i++) { const z = za - (za - zb) * (i + 1) / (n + 1), o = off + ped * (i + 1); this.sporto(per, s0, s1, zb - 0.4, z, o, k, { o0: off, sopra }); this.calpestio([per.at(s0, off), per.at(s1, off), per.at(s1, o), per.at(s0, o)], z); } }
  /** vaso o fioriera con la pianta */
  fioriera(x, y, z, u, w, d, h, k, kf = T.foglia, hf = 0.7) { this.P.scatola(x, y, u, w, d, z, z + h, k); const n = Math.max(1, Math.round(w / 0.8)); for (let i = 0; i < n; i++) { const q = (i - (n - 1) / 2) * w / n; this.chioma(x + u[0] * q, y + u[1] * q, z + h - 0.12, Math.min(0.55, w / n * 0.62), hf, kf); } }

  // ---------------------------------------------------------------- tetti, comignoli, ringhiere
  /** tetto a falde su un quadrilatero Q = [a, b, c, d] (ab e cd i lati lunghi). testa = 'padiglione' | 'capanna' oppure una coppia (lato da, lato bc).
      z = filo di gronda; colma = quota massima della linea di colmo (facoltativa) */
  tetto(Q, z, { pend = 0.34, sporto = 0.6, testa = 'padiglione', k = T.coppi, sotto = T.legno, kg = T.gronda, gronda = 0.16, parete: kp = null } = {}) {
    const ar = Q.reduce((s, p, i) => { const q = Q[(i + 1) % 4]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), per = new Percorso(Q, ar > 0 ? -1 : 1, true), O = Q.map((_, i) => per.at(per.s[i], sporto, i));
    const [A, B, C, D] = O, me = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], m0 = me(A, D), m1 = me(B, C), L = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]), u = [(m1[0] - m0[0]) / L, (m1[1] - m0[1]) / L];
    const w = Math.min(Math.hypot(A[0] - D[0], A[1] - D[1]), Math.hypot(B[0] - C[0], B[1] - C[1])) / 2, h = pend * w, [t0, t1] = [].concat(testa, testa), pad = (t) => t !== 'capanna', i0 = pad(t0) ? Math.min(w, L / 2) : 0, i1 = pad(t1) ? Math.min(w, L / 2) : 0;
    const zg = z + gronda, r0 = [m0[0] + u[0] * i0, m0[1] + u[1] * i0, zg + h], r1 = [m1[0] - u[0] * i1, m1[1] - u[1] * i1, zg + h], G = (p, q = zg) => [...p, q];
    this.P.quad(G(A), G(B), r1, r0, k); this.P.quad(G(C), G(D), r0, r1, k); if (pad(t0)) this.P.tri(G(D), G(A), r0, k); if (pad(t1)) this.P.tri(G(B), G(C), r1, k);
    this.P.quad(G(A, z), G(B, z), G(C, z), G(D, z), sotto); for (let i = 0; i < 4; i++) this.P.quad(G(O[i], z), G(O[(i + 1) % 4], z), G(O[(i + 1) % 4]), G(O[i]), kg);
    if (kp) for (const [cap, p, q, m] of [[!pad(t0), Q[0], Q[3], m0], [!pad(t1), Q[1], Q[2], m1]]) if (cap) { const c = me(p, q), hh = h * (1 - 0.02); void m; this.P.tri(G(p, z), G(q, z), G(c, zg + hh), kp); }
    return zg + h;
  }
  /** falda unica su un quadrilatero: ab in basso a quota z, cd in alto a z + su */
  falda([a, b, c, d], z, su, k = T.coppi, sp = 0.14, sotto = T.legno) { const U = [[...a, z], [...b, z], [...c, z + su], [...d, z + su]]; this.P.quad(...U.map((p) => [p[0], p[1], p[2] + sp]), k); this.P.quad(...U, sotto); for (let i = 0; i < 4; i++) { const p = U[i], q = U[(i + 1) % 4]; this.P.quad(p, q, [q[0], q[1], q[2] + sp], [p[0], p[1], p[2] + sp], T.gronda); } }
  comignolo(x, y, z0, z1, w, k, u = [1, 0]) { this.P.scatola(x, y, u, w, w, z0, z1 - 0.18, k); this.P.scatola(x, y, u, w * 1.45, w * 1.45, z1 - 0.18, z1, T.pietraScura); }
  ringhiera(per, s0, s1, z, h, k = T.ferro, { off = 0, passo = 0.45, sb = 0.05 } = {}) { const n = Math.max(1, Math.round((s1 - s0) / passo)); for (const q of [z + 0.08, z + h - 0.06]) this.fascia(per, q, q + 0.06, k, s0, s1, off); for (let j = 0; j <= n; j++) { const s = s0 + (s1 - s0) * j / n; this.fascia(per, z, z + h, k, s - sb / 2, s + sb / 2, off + 0.01); } }
  /** balaustra piena di colonnine: zoccolo, corrimano e colonnine larghe */
  balaustra(per, s0, s1, z, h, k, { off = 0, passo = 0.42, sp = 0.2 } = {}) { this.sporto(per, s0, s1, z, z + h * 0.16, off + sp / 2, k, { o0: off - sp / 2 }); this.sporto(per, s0, s1, z + h * 0.84, z + h, off + sp / 2, k, { o0: off - sp / 2 }); const n = Math.max(1, Math.round((s1 - s0) / passo)); for (let j = 0; j <= n; j++) { const s = s0 + (s1 - s0) * j / n; this.fascia(per, z + h * 0.16, z + h * 0.84, k, Math.max(s0, s - 0.09), Math.min(s1, s + 0.09), off); } }
  /** tenda da sole: telo inclinato da z1 (parete) a z0 (bordo a `prof`), a strisce, con la balza */
  tenda(per, s0, s1, z0, z1, prof, ks, balza = 0.22) { const n = ks.length > 1 ? Math.max(2, Math.round((s1 - s0) / 0.4)) : 1; for (let j = 0; j < n; j++) { const a = s0 + (s1 - s0) * j / n, b = s0 + (s1 - s0) * (j + 1) / n, k = ks[j % ks.length]; this.P.quad([...per.at(a, 0.05), z1], [...per.at(b, 0.05), z1], [...per.at(b, prof), z0], [...per.at(a, prof), z0], k); this.fascia(per, z0 - balza, z0, k, a, b, prof); } for (const s of [s0, s1]) this.P.tri([...per.at(s, 0.05), z1], [...per.at(s, 0.05), z0], [...per.at(s, prof), z0], ks[0]); }
  scatola(x, y, u, w, d, z0, z1, k, k2 = k) { this.P.scatola(x, y, u, w, d, z0, z1, k, k2); }
  /** scatola sulla parete: centro a distanza s, sporgente da o0 a o1 */
  blocco(per, c, w, z0, z1, o1, k, o0 = 0, k2 = k) { const p = per.at(c, (o0 + o1) / 2); this.P.scatola(p[0], p[1], per.t(c), w, o1 - o0, z0, z1, k, k2); }
  chioma(x, y, z, w, h, k = T.foglia) { const a = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array; for (let i = 0; i < a.length; i += 9) this.P.tri(...[0, 3, 6].map((q) => [x + a[i + q] * w, y + a[i + q + 1] * w, z + h * (0.5 + a[i + q + 2] * 0.5)]), k); }
  /** tubo al neon (colore oltre 1: niente luci né tone mapping) */
  neon(a, b, colore, { s = 0.07, intensita = 2.6 } = {}) { this.luci.tubo(a, b, s, new THREE.Color(colore).multiplyScalar(intensita)); }

  // ---------------------------------------------------------------- scritte e disegni piatti
  /** casella larga w e alta h sulla parete, centrata a distanza c; disegna(x, W, H) sulla tela comune. trasparente → si vedono solo i segni */
  tela(per, c, z0, w, h, disegna, off = 0.1, px = 110) { this.tele.push({ per, c, z0, w, h, disegna, off, px }); }
  insegna(per, c, z0, w, h, t, { sfondo = null, colore = '#fff', font, off = 0.1, bordo = null, alto = 0.7 } = {}) { this.tela(per, c, z0, w, h, (x, W, H) => { if (sfondo) { x.fillStyle = sfondo; x.fillRect(0, 0, W, H); } if (bordo) { x.strokeStyle = bordo; x.lineWidth = Math.max(3, H * 0.06); x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, W - x.lineWidth, H - x.lineWidth); } testo(x, W, H, t, { colore, ...(font ? { font } : {}), alto }); }, off); }
  #tele() {
    if (!this.tele.length || typeof document === 'undefined') return null;
    const LW = 1024, m = 6, posti = []; let x = m, y = m, riga = 0;                 // scaffali: una riga alla volta
    for (const t of [...this.tele].sort((a, b) => b.h * b.px - a.h * a.px)) { const q = Math.min(1, (LW - 2 * m) / (t.w * t.px)), W = Math.round(t.w * t.px * q), H = Math.round(t.h * t.px * q); if (x + W + m > LW) { x = m; y += riga + m; riga = 0; } posti.push({ t, x, y, W, H }); x += W + m; riga = Math.max(riga, H); }
    const LH = THREE.MathUtils.ceilPowerOfTwo(y + riga + m), cv = document.createElement('canvas'); cv.width = LW; cv.height = LH; const g = cv.getContext('2d'), pos = [], uv = [];
    for (const { t, x: X, y: Y, W, H } of posti) {
      g.save(); g.translate(X, Y); g.beginPath(); g.rect(0, 0, W, H); g.clip(); t.disegna(g, W, H); g.restore();
      const sx = -t.per.verso, A = [...t.per.at(t.c - sx * t.w / 2, t.off), t.z0], B = [...t.per.at(t.c + sx * t.w / 2, t.off), t.z0], up = (p) => [p[0], p[1], t.z0 + t.h], u0 = X / LW, u1 = (X + W) / LW, v1 = 1 - Y / LH, v0 = 1 - (Y + H) / LH;
      pos.push(...A, ...B, ...up(B), ...A, ...up(B), ...up(A)); uv.push(u0, v0, u1, v0, u1, v1, u0, v0, u1, v1, u0, v1);
    }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.computeVertexNormals(); G.computeBoundingSphere();
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    const M = new THREE.Mesh(G, new THREE.MeshLambertMaterial({ map: tx, alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); M.name = 'scritte-' + this.id; return M;
  }
  fine() {
    const g = new THREE.Group(); g.name = 'landmark-' + this.id;
    const m = new THREE.Mesh(this.P.geometria(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); m.name = 'gioco-' + this.id; g.add(m);
    const t = this.#tele(); if (t) g.add(t);
    if (this.luci.p.length) { const l = new THREE.Mesh(this.luci.geometria(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); l.name = 'neon-' + this.id; l.castShadow = false; g.add(l); }
    g.add(...this.extra); g.position.z = this.dz; g.userData.rialzi = this.rialzi; return g;
  }
}
