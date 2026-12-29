// Hotel President su misura (22-12-2026), al posto del modello a elementi standard di landmark.js.
// Rilievo dalle 4 foto di Street View di Gabriele (docs/foto/roncacircuit/landmark-ronca/president1-4): posizione e focale delle
// camere trovate con gli spigoli della pianta DBT (scarto ~2 px), poi quote e posizioni misurate sulle pareti. Retro dalla foto
// satellitare (Esri 2024-08): numero e passo delle finestre a sud, il resto è un'ipotesi. Le superfici sono disegnate qui
// (cemento, granito a righe, vetrocemento): nelle texture non c'è nessuna foto.
// Coordinate del pacchetto (x est, y nord); quote del rilievo, spostate in blocco sul terreno del gioco (vedi dz).
import * as THREE from 'three';
import { Pezzi } from './landmark.js';
import { forma, suddividi } from './geom.js';

const K = (h) => new THREE.Color(h);
const C = { bianco: K('#ffffff'), ombra: K('#a9a69e'), telaio: K('#8b8168'), scuro: K('#23282d'), nero: K('#0e1013'), tapparella: K('#e6e3da'), tapparella2: K('#cfcbbf'),
  tetto: K('#5b5e61'), ghiaia: K('#8d8b84'), bordo: K('#cfccc3'), intonaco: K('#cdc9bf'), rosso: K('#b5252c'), rossoStinto: K('#c26a66'), legno: K('#b98f5f'), acciaio: K('#8a9096'),
  chiaro: K('#d9d8d2'), prato: K('#86a056'), pratoSecco: K('#a59c5c'), gradino: K('#8a5446'), gradinoSu: K('#94857a'), pavRosso: K('#74504c'), granito: K('#b3b1aa'), granitoSu: K('#c6c4bd'),
  cespuglio: K('#4f6b35'), secco: K('#b7995e'), acqua: K('#4b5a4c'), giallo: K('#e6bd22'), blu: K('#1f56b0') };

// ------------------------------------------------------------------ quote del rilievo (m)
const Z = { suolo: 118.5, nord: 122.95, ovest: 125.86, solaio: 122.45, terrazza: 124.95, tetto: 136.5, tettoNE: 136.1, portico: 121.17,
  nastro: [123.18, 124.8], g3: [132.18, 134.45], g2: [128.93, 131.22], g1: [125.9, 128.05], g0: [123.6, 124.7] };

// ------------------------------------------------------------------ pianta (DBT, spigoli ritoccati col rilievo)
const S = [213.25, 114.73], T2 = [221.98, 141.31], US = [215.63, 113.97], UN = [224.24, 140.57], B = [206.9, 116.82], CC = [203.53, 106.54], CE = [231.08, 97.51], CN = [234.43, 107.73], U0 = [228.76, 109.59];
const E = [259.1, 150.75], F = [250.52, 153.49], F2 = [248.79, 153.79], G = [248.02, 151.26], K1 = [245.26, 152.23], K2 = [244.46, 149.82], Y1 = [241.68, 148.28], Y2 = [234.87, 144.42];
const W1 = [262.9, 163.6], O1 = [264.92, 170.41], O2 = [280.45, 166.94], E1 = [270.57, 134.85], E2 = [275.97, 152.69], E3 = [277.14, 152.34], IS = [246.05, 142.27], IS2 = [243.91, 135.2], R1 = [237.33, 137.28], R0 = [234.31, 126.54];
const Z1 = [222.58, 147.3], T1C = [223.04, 145.07];
const arco = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const CILINDRO = [Y1, ...arco(239.1, 144.68, 4.3, 56, 184, 18).slice(1, -1), Y2];
const CONCAVA = [Y2, [234.0, 143.55], [232.9, 143.0], [231.8, 142.85], [230.5, 143.1], [228.03, 144.32]];
// filo esterno del basamento a nord, da Z1 (spigolo sotto la torre) all'arco di nord-est
const BASAMENTO = [Z1, [229.02, 147.62], [229.61, 148.43], [230.94, 149.93], [232.43, 151.25], [234.08, 152.38], [235.85, 153.3], [237.72, 153.99], [239.66, 154.46], [241.4, 154.72], [242.9, 155.1], [244.6, 155.95], [246.2, 156.95],
  [247.6, 158.2], [248.8, 159.8], [249.9, 161.7], [250.9, 163.4], [251.8, 164.8], [253.2, 166.1], [254.5, 166.85], [258.45, 168.95], [262.7, 171.2], [268.8, 174.4], [270.6, 175.0], [272.5, 175.22], [274.3, 175.0],
  [275.9, 174.35], [277.3, 173.3], [278.5, 171.9], [279.4, 170.3], [280.0, 168.6], [280.42, 166.96]];
const GALLERIA_BASSA = [[245.5, 152.4], [248.3, 154.2], [250.0, 155.55], [251.3, 157.0], [252.5, 158.8], [253.45, 160.55]];
const GALLERIA_ALTA = [[254.3, 161.5], [253.6, 163.1], [257.1, 165.2], [260.2, 166.8], [263.3, 168.4], [264.0, 169.9], [265.0, 171.15], [268.4, 172.2], [270.4, 172.85], [272.2, 173.2], [273.8, 173.2], [275.4, 172.75], [276.9, 171.75], [278.1, 170.3], [279.0, 168.7], [279.6, 167.2]];
const FUSTO = [[223.44, 144.72], [222.68, 141.38], [224.55, 140.75], [226.3, 142.3], [228.15, 143.85], [226.95, 145.95], [224.7, 145.0]];          // torre degli ascensori
const TESTA = [[223.2, 145.4], [221.6, 141.25], [224.75, 140.2], [226.95, 141.8], [228.9, 143.95], [227.2, 146.65], [224.94, 145.6]];
const PENSILINA = [T1C, [222.5, 146.0], [221.0, 146.0], [219.4, 145.45], [218.15, 144.4], [217.25, 142.95], [216.65, 141.1], [216.42, 139.1], [216.5, 137.0], [216.85, 135.1], [217.54, 133.52]];

// ------------------------------------------------------------------ percorso in pianta: pareti dritte, spezzate e curve
class Percorso {
  /** verso = +1 se l'esterno è a sinistra di chi cammina da p[0] a p[n], -1 se è a destra */
  constructor(p, verso = 1, chiuso = false) {
    this.p = chiuso ? [...p, p[0]] : p; this.chiuso = chiuso; this.s = [0]; this.n = [];
    for (let i = 0; i < this.p.length - 1; i++) { const a = this.p[i], b = this.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.s.push(this.s[i] + l); this.n.push([-(b[1] - a[1]) / l * verso, (b[0] - a[0]) / l * verso]); }
    this.len = this.s[this.s.length - 1]; const N = this.n.length;
    this.m = this.p.map((_, i) => { const a = this.n[i ? i - 1 : chiuso ? N - 1 : 0], b = this.n[i < N ? i : chiuso ? 0 : N - 1], k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]; });
  }
  i(s) { let i = 0; while (i < this.n.length - 1 && s > this.s[i + 1] - 1e-6) i++; return i; }
  /** punto a distanza s, scostato di off verso l'esterno; i = tratto (agli spigoli lo scostamento segue la bisettrice) */
  at(s, off = 0, i = this.i(s)) {
    const l = this.s[i + 1] - this.s[i], u = (s - this.s[i]) / l, a = this.p[i], b = this.p[i + 1];
    const n = u < 1e-4 && (i || this.chiuso) ? this.m[i] : u > 1 - 1e-4 && (i < this.n.length - 1 || this.chiuso) ? this.m[i + 1] : this.n[i];
    return [a[0] + (b[0] - a[0]) * u + n[0] * off, a[1] + (b[1] - a[1]) * u + n[1] * off];
  }
  pezzi(s0 = 0, s1 = this.len) { const o = []; for (let i = 0; i < this.n.length; i++) { const a = Math.max(s0, this.s[i]), b = Math.min(s1, this.s[i + 1]); if (b - a > 1e-3) o.push([i, a, b]); } return o; }
}
const retta = (a, b, verso) => new Percorso([a, b], verso);

/** triangoli con texture */
class Strato {
  constructor(uv) { this.p = []; this.u = []; this.c = []; this.uv = uv; }
  quad(P, U, k) { for (const i of [0, 1, 2, 0, 2, 3]) { this.p.push(...P[i]); this.u.push(...U[i]); const q = Array.isArray(k) ? k[i] : k; this.c.push(q.r, q.g, q.b); } }
  /** fascia verticale lungo il percorso */
  fascia(per, s0, s1, z0, z1, off = 0, k = C.bianco, fase = 0) {
    for (const [i, a, b] of per.pezzi(s0, s1)) { const A = per.at(a, off, i), D = per.at(b, off, i); this.quad([[...A, z0], [...D, z0], [...D, z1], [...A, z1]], [this.uv(a + fase, z0), this.uv(b + fase, z0), this.uv(b + fase, z1), this.uv(a + fase, z1)], k); }
  }
  geometria() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  }
}
const casuale = (seme) => { let s = seme >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

// ------------------------------------------------------------------ superfici disegnate (una volta sola)
let TEX = null;
function tela(w, h, f, ripetiV = false) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.wrapT = ripetiV ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.anisotropy = 8; return t;
}
function grana(g, w, h, forza, r) { const d = g.getImageData(0, 0, w, h), a = d.data; for (let i = 0; i < a.length; i += 4) { const q = (r() + r() - 1) * forza; a[i] += q; a[i + 1] += q; a[i + 2] += q; } g.putImageData(d, 0, 0); }
/** macchia che continua oltre il bordo destro (la texture si ripete in orizzontale) */
const doppia = (w, x, f) => { f(x); f(x - w); f(x + w); };
function superfici() {
  if (TEX) return TEX;
  // cemento a vista: 16 m × 13,6 m (dal solaio del basamento al tetto), con le colature che partono dalla gronda
  const cemento = tela(1024, 870, (g, w, h) => {
    const r = casuale(41); g.fillStyle = '#d3cfc5'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) { const x = r() * w, y = r() * h, a = 40 + r() * 130, b = 10 + r() * 45, o = r() < 0.55 ? `rgba(120,116,102,${0.03 + r() * 0.05})` : `rgba(240,238,230,${0.04 + r() * 0.06})`; doppia(w, x, (X) => { g.fillStyle = o; g.beginPath(); g.ellipse(X, y, a, b, 0, 0, 7); g.fill(); }); }
    for (let y = 0; y < h; y += 64) { g.fillStyle = 'rgba(90,88,78,.10)'; g.fillRect(0, y, w, 1.5); }                         // riprese di getto
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, l = 40 + r() * 190; g.fillStyle = `rgba(96,94,82,${0.05 + r() * 0.09})`; doppia(w, x, (X) => g.fillRect(X, y, l, 1 + r() * 2)); }
    for (let i = 0; i < 270; i++) {                                                                                          // colature
      const forte = r() < 0.22, x = r() * w, l = (forte ? 180 + r() * 520 : 30 + r() * 230), q = 1.5 + r() * (forte ? 13 : 6), a = forte ? 0.10 + r() * 0.15 : 0.08 + r() * 0.12, col = r() < 0.4 ? '78,80,58' : '74,72,66';
      doppia(w, x, (X) => { const m = g.createLinearGradient(0, 0, 0, l); m.addColorStop(0, `rgba(${col},${a})`); m.addColorStop(0.5, `rgba(${col},${a * 0.6})`); m.addColorStop(1, `rgba(${col},0)`); g.fillStyle = m; g.fillRect(X, 0, q, l); });
    }
    const m = g.createLinearGradient(0, 0, 0, 70); m.addColorStop(0, 'rgba(60,60,50,.36)'); m.addColorStop(0.25, 'rgba(70,70,58,.2)'); m.addColorStop(1, 'rgba(70,70,58,0)'); g.fillStyle = m; g.fillRect(0, 0, w, 70);
    const n = g.createLinearGradient(0, h - 90, 0, h); n.addColorStop(0, 'rgba(84,88,60,0)'); n.addColorStop(1, 'rgba(84,88,60,.16)'); g.fillStyle = n; g.fillRect(0, h - 90, w, 90);
    grana(g, w, h, 12, r);
  });
  // granito del basamento: 4 m × 7,6 m (z 118,3–125,9) con le righe scure e le tre gole alle quote misurate
  const Hg = 1024, y = (z) => (125.9 - z) / 7.6 * Hg;
  const granito = tela(512, Hg, (g, w, h) => {
    const r = casuale(7); g.fillStyle = '#b4b2ab'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 46; i++) { g.fillStyle = r() < 0.5 ? `rgba(98,98,92,${0.05 + r() * 0.07})` : `rgba(226,224,216,${0.05 + r() * 0.07})`; g.fillRect(Math.floor(r() * 4) * 128, Math.floor(r() * 12) * 88, 128, 88); }   // lastre diverse
    grana(g, w, h, 46, r);
    for (const [a, b] of [[118.92, 119.13], [119.7, 119.88], [120.5, 120.71], [121.19, 121.46], [122.92, 123.15], [124.82, 125.04]]) { g.fillStyle = '#474b50'; g.fillRect(0, y(b), w, y(a) - y(b)); g.fillStyle = 'rgba(20,22,24,.5)'; g.fillRect(0, y(a) - 1.5, w, 1.5); }
    for (const z of [121.94, 122.2, 122.45]) { g.fillStyle = '#54554f'; g.fillRect(0, y(z) - 3, w, 6); g.fillStyle = 'rgba(235,233,226,.5)'; g.fillRect(0, y(z) + 3, w, 1.5); }
    g.fillStyle = 'rgba(58,58,54,.5)'; for (let k = 0; k < 4; k++) g.fillRect(k * 128, 0, 1.6, h); for (const z of [118.6, 121.7, 122.7, 123.9, 125.4]) g.fillRect(0, y(z), w, 1.4);
    for (let i = 0; i < 60; i++) { const x = r() * w, y0 = y([125.86, 122.95, 121.19][Math.floor(r() * 3)]), l = 30 + r() * 170, m = g.createLinearGradient(0, y0, 0, y0 + l), a = 0.08 + r() * 0.2; m.addColorStop(0, `rgba(58,58,50,${a})`); m.addColorStop(1, 'rgba(58,58,50,0)'); g.fillStyle = m; g.fillRect(x, y0, 1.5 + r() * 9, l); }
  });
  // righe della torre: una ogni 82 cm
  const torre = tela(256, 128, (g, w, h) => {
    const r = casuale(19); g.fillStyle = '#bab8b1'; g.fillRect(0, 0, w, h); grana(g, w, h, 40, r); g.fillStyle = '#4c5055'; g.fillRect(0, h * 0.67, w, h * 0.33); g.fillStyle = 'rgba(40,40,38,.45)'; g.fillRect(0, h * 0.67 - 1, w, 1.5); g.fillRect(0, 0, 1.5, h); g.fillRect(w / 2, 0, 1.5, h);
  }, true);
  const blocchi = tela(256, 256, (g, w, h) => {
    const r = casuale(3); g.fillStyle = '#c9cbc7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const v = r(); g.fillStyle = `rgb(${92 + v * 40},${106 + v * 42},${114 + v * 44})`; g.fillRect(i * 32 + 2.5, j * 32 + 2.5, 27, 27); g.fillStyle = 'rgba(225,235,240,.35)'; g.fillRect(i * 32 + 5, j * 32 + 5, 9, 9); }
  }, true);
  const mattoni = tela(256, 256, (g, w, h) => {
    const r = casuale(11); g.fillStyle = '#a89684'; g.fillRect(0, 0, w, h);
    for (let j = 0; j < 16; j++) for (let i = -1; i < 8; i++) { const v = r() * 26 - 13; g.fillStyle = `rgb(${196 + v},${176 + v},${156 + v})`; g.fillRect(i * 32 + (j % 2) * 16 + 1, j * 16 + 1, 30, 14); }
    grana(g, w, h, 14, r);
  }, true);
  return (TEX = { cemento, granito, torre, blocchi, mattoni });
}
function decalco(w, h, W, H, f, extra = {}) {                                      // scritta o segno su un piano, con sfondo trasparente
  const t = tela(w, h, f); if (!t) return null;
  t.wrapS = THREE.ClampToEdgeWrapping;
  return new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.06, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide, ...extra }));
}

// ------------------------------------------------------------------ costruzione
export function president(terreno) {
  const T = superfici(), r = casuale(2024);
  const cem = new Strato((s, z) => [s / 16, (z - 122.9) / 13.6]), gra = new Strato((s, z) => [s / 4, (z - 118.3) / 7.6]);
  const cemR = new Strato((s, z) => [s / 16, (z - 116.4) / 20.2]), cemV = new Strato((s, z) => [s / 16, 0.62 + (z - 145.55) / 34]);
  const tor = new Strato((s, z) => [s / 2, (z - 126.535) / 0.822]), blo = new Strato((s, z) => [s / 1.6, z / 1.6]), mat = new Strato((x, y) => [x / 2, y / 2]);
  const vet = new Strato(() => [0, 0]), P = new Pezzi(), extra = [];
  const dz = terreno.z(213.74, 147.45) - 117.35;                                 // piede vero del muro sul marciapiede → terreno del gioco

  // --- mattoni di base
  const orizz = (M, per, s0, s1, o0, o1, z, k) => { for (const [i, a, b] of per.pezzi(s0, s1)) { const p = per.at(a, o0, i), q = per.at(b, o0, i), v = per.at(b, o1, i), w = per.at(a, o1, i); M.quad([...p, z], [...q, z], [...v, z], [...w, z], k); } };
  const fasciaP = (per, s0, s1, z0, z1, off, k) => { for (const [i, a, b] of per.pezzi(s0, s1)) { const p = per.at(a, off, i), q = per.at(b, off, i); P.quad([...p, z0], [...q, z0], [...q, z1], [...p, z1], k); } };
  /** parete con le aperture vere (spallette comprese) */
  const parete = (M, per, z0, z1, fori = [], { s0 = 0, s1 = per.len, k = C.bianco, fase = 0 } = {}) => {
    const S_ = [...new Set([s0, s1, ...per.s.filter((q) => q > s0 && q < s1), ...fori.flatMap((f) => [f.s0, f.s1])].map((q) => +q.toFixed(3)))].filter((q) => q >= s0 - 1e-3 && q <= s1 + 1e-3).sort((a, b) => a - b);
    const Q = [...new Set([z0, z1, ...fori.flatMap((f) => [f.z0, f.z1])])].filter((q) => q >= z0 && q <= z1).sort((a, b) => a - b);
    for (let i = 0; i < S_.length - 1; i++) {
      const sm = (S_[i] + S_[i + 1]) / 2; let da = null; if (S_[i + 1] - S_[i] < 2e-3) continue;
      for (let j = 0; j <= Q.length - 1; j++) {
        const zm = j < Q.length - 1 ? (Q[j] + Q[j + 1]) / 2 : null, buco = zm == null || fori.some((f) => sm > f.s0 && sm < f.s1 && zm > f.z0 && zm < f.z1);
        if (!buco && da == null) da = Q[j]; if (buco && da != null) { M.fascia(per, S_[i], S_[i + 1], da, Q[j], 0, k, fase); da = null; }
      }
    }
    for (const f of fori) {
      const d = f.prof ?? 0.2, za = Math.max(f.z0, z0), zb = Math.min(f.z1, z1);
      for (const s of [f.s0, f.s1]) { const a = per.at(s, 0), b = per.at(s, -d); M.quad([[...a, za], [...b, za], [...b, zb], [...a, zb]], [M.uv(s, za), M.uv(s + d, za), M.uv(s + d, zb), M.uv(s, zb)], C.ombra); }
      orizz(P, per, f.s0, f.s1, 0, -d, zb, K('#8f8d86')); orizz(P, per, f.s0, f.s1, 0.05, -d, za + 0.005, C.bordo);
      if (f.fai) f.fai(per, f, za, zb, d);
    }
  };
  /** lastra di vetro scuro: riflesso del cielo in alto, scura in basso */
  const lastra = (per, a, b, z0, z1, off, luce = r()) => {
    const i = per.i((a + b) / 2), A = per.at(a, off, i), D = per.at(b, off, i), lo = K('#171b1f').lerp(K('#424b50'), luce * 0.6), hi = K('#353f46').lerp(K('#93a2a9'), luce * 0.8);
    vet.quad([[...A, z0], [...D, z0], [...D, z1], [...A, z1]], [[0, 0], [0, 0], [0, 0], [0, 0]], [lo, lo, hi, hi]);
  };
  const montante = (per, s, z0, z1, off, w = 0.07, k = C.scuro) => { const i = per.i(s), p = per.at(s, off, i), n = per.n[i]; P.scatola(p[0], p[1], [-n[1], n[0]], w, 0.08, z0, z1, k); };
  /** vetrata a moduli, con traversi */
  const vetrata = (per, s0, s1, z0, z1, off, { passo = 1.05, traversi = [], telaio = C.scuro, w = 0.07, luce = null } = {}) => {
    const n = Math.max(1, Math.round((s1 - s0) / passo)), Q = [z0, ...traversi, z1];
    for (let j = 0; j < n; j++) { const a = s0 + (s1 - s0) * j / n, b = s0 + (s1 - s0) * (j + 1) / n, l = luce ?? r(); for (let q = 0; q < Q.length - 1; q++) lastra(per, a, b, Q[q], Q[q + 1], off, l * (q ? 1 : 0.75)); montante(per, a, z0, z1, off + 0.02, w, telaio); }
    montante(per, s1, z0, z1, off + 0.02, w, telaio); for (const z of [z0 + w / 2, ...traversi, z1 - w / 2]) fasciaP(per, s0, s1, z - w / 2, z + w / 2, off + 0.05, telaio);
  };
  /** finestra d'albergo: telaio bronzo, traverso basso, tapparella a metà (t = 0..1) o anta spalancata (rotta = buco nero) */
  const finestra = (t = 0, rotta = false) => (per, f, z0, z1, d) => {
    const o = -d + 0.03, h = z1 - z0, zt = z0 + h * 0.36, s = (f.s0 + f.s1) / 2;
    if (rotta) { fasciaP(per, f.s0, f.s1, zt, z1, o, C.nero); lastra(per, f.s0, f.s1, z0, zt, o, 0.9); } else { const l = r(); lastra(per, f.s0, f.s1, z0, zt, o, l); if (t < 0.64) lastra(per, f.s0, f.s1, zt, z1, o, l); }
    if (t < 1) { for (const q of [z0 + 0.03, zt]) if (q < z1 - h * t) fasciaP(per, f.s0, f.s1, q - 0.03, q + 0.03, o + 0.03, C.telaio); for (const q of [f.s0 + 0.03, f.s1 - 0.03]) fasciaP(per, q - 0.03, q + 0.03, z0, z1, o + 0.03, C.telaio); }
    if (t > 0) { fasciaP(per, f.s0, f.s1, z1 - h * Math.min(1, t), z1, o + 0.07, r() < 0.5 ? C.tapparella : C.tapparella2); fasciaP(per, f.s0, f.s1, z1 - h * Math.min(1, t), z1 - h * Math.min(1, t) + 0.06, o + 0.08, K('#7c7a72')); fasciaP(per, f.s0, f.s1, z1 - 0.07, z1, o + 0.09, K('#77756d')); }
    const p = per.at(s, 0.04), n = per.n[per.i(s)]; P.scatola(p[0], p[1], [-n[1], n[0]], f.s1 - f.s0 + 0.12, 0.1, z0 - 0.06, z0, C.bordo);           // davanzale
  };
  /** file di finestre: s = inizi, piani = [[z0, z1, [stati]]]; stato = tapparella 0..1, 'x' = anta aperta, null = niente */
  const file = (s, piani, l = 0.92) => piani.flatMap(([z0, z1, st]) => s.flatMap((a, i) => { const t = st ? st[i % st.length] : [0, 0.3, 1, 0.5, 0, 0.75, 'x'][Math.floor(r() * 7)]; return t === null ? [] : [{ s0: a, s1: a + l, z0, z1, fai: finestra(t === 'x' ? 0 : t, t === 'x') }]; }));
  const nastro = (s0, s1) => ({ s0, s1, z0: Z.nastro[0], z1: Z.nastro[1], prof: 0.32, fai: (per, f, z0, z1, d) => vetrata(per, f.s0, f.s1, z0, z1, -d + 0.05, { passo: 1.0 }) });
  const legno = (s0, s1, z0 = 118.8) => ({ s0, s1, z0, z1: Z.portico, prof: 0.14, fai: (per, f, a, b, d) => { const n = Math.round((f.s1 - f.s0) / 0.62); for (let j = 0; j < n; j++) fasciaP(per, f.s0 + (f.s1 - f.s0) * j / n, f.s0 + (f.s1 - f.s0) * (j + 1) / n, a, b, -d + 0.02, C.legno.clone().multiplyScalar(0.86 + r() * 0.22)); } });
  const buio = (s0, s1, z0, z1) => ({ s0, s1, z0, z1, prof: 0.34, fai: (per, f, a, b, d) => lastra(per, f.s0, f.s1, a, b, -d + 0.03, r() * 0.7) });
  const piano = (R, z, k) => P.piano(R, z, k);
  /** coronamento: cimasa larga w con la faccia interna (parapetto visto dall'alto) */
  const cimasa = (per, z, w, giu, k = C.bordo, s0 = 0, s1 = per.len) => { orizz(P, per, s0, s1, 0.03, -w, z, k); fasciaP(per, s0, s1, z - 0.07, z, 0.03, k); fasciaP(per, s0, s1, z - giu, z, -w, C.ombra); };
  const scatolaSu = (per, s0, s1, z0, z1, o0, o1, k) => { fasciaP(per, s0, s1, z0, z1, o1, k); orizz(P, per, s0, s1, o0, o1, z1, k); orizz(P, per, s0, s1, o0, o1, z0, C.ombra); for (const s of [s0, s1]) { const a = per.at(s, o0), b = per.at(s, o1); P.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], k); } };
  const chiudi = (M, R, z0, z1, verso = -1, fori = [], opz) => { const per = new Percorso(R, verso, true); parete(M, per, z0, z1, fori, opz); return per; };

  // ================================================================ 1. corpi alti in cemento
  const ovest = retta(US, UN, 1), spalla = retta(S, B, -1), testaSO = retta(B, CC, -1);
  parete(cem, ovest, Z.terrazza, Z.tetto, file([5.95, 7.69, 15.16, 17.49, 24.62, 26.4], [[...Z.g3, [0.34, 1, 0.4, 0.42, 0.45, 1]], [...Z.g2, [0.6, 1, 0.05, 0.05, 0.82, 0.5]], [...Z.g1, [0.38, 1, 0.36, 0.34, 0.5, 1]]]));
  parete(cem, retta(US, B, -1), Z.ovest, Z.tetto, file([3.8], [[...Z.g3, [0]], [...Z.g2, [0]], [126.0, 128.2, [0.04]]]), { fase: 5 });
  parete(cem, testaSO, Z.ovest, Z.tetto, file([5.0, 7.38], [[132.22, 134.5, [0.14, 1]], [128.96, 131.28, [0.24, 0.27]], [125.96, 128.18, [0.05, 0.05]]], 1.06), { fase: 11 });
  parete(cemR, retta(CC, CE, -1), 116.4, Z.tetto, file([5.6, 8.0, 12.9, 15.3, 20.0, 22.4, 26.8], [Z.g3, Z.g2, Z.g1, [119.5, 121.3]]), { fase: 3 });
  parete(cemR, retta(CE, CN, -1), 116.4, Z.tetto, file([3.0, 5.6], [Z.g3, Z.g2, Z.g1]), { fase: 9 });
  parete(cemR, new Percorso([CN, U0, R0, R1, [243.53, 135.31], IS2, IS], -1), 116.4, Z.tetto, file([9.0, 10.8, 17, 18.8, 27, 28.8, 36.1, 37.7, 39.4], [Z.g3, Z.g2, Z.g1]), { fase: 1 });
  parete(cemR, retta(IS, E1, -1), 116.4, Z.tettoNE, file([2.2, 5.7, 7.3, 12.8, 14.4, 19.1, 21.0], [[131.85, 134.1], [128.6, 130.9], [125.5, 127.7], [119.5, 121.3]]), { fase: 7 });
  parete(cemR, new Percorso([E1, E2, E3, O2], -1), 116.4, Z.tettoNE, file([2.5, 4.5, 9, 11, 15.5, 21.5, 23.5, 30], [[128.6, 130.9], [125.5, 127.7]]).concat(file([2.5, 4.5, 9, 11, 15.5], [[131.85, 134.1]])), { fase: 13 });
  // fronte nord: facciata col cornicione, rientranza, corpo curvo e ansa verso la torre
  const nord1 = new Percorso([E, F, F2], -1), alaO = new Percorso([E, W1, O1], 1), alaN = retta(O1, O2, 1);
  parete(cem, nord1, Z.solaio, Z.tettoNE, file([4.68, 7.14], [[131.68, 134.18, [1, 0.62]], [128.52, 130.93, [1, 0.8]], [125.5, 127.75, [1, 0.4]]]), { fase: 2 });
  parete(cem, new Percorso([F2, G, K1, K2, Y1], -1), Z.solaio, Z.tetto, file([2.64 + 1.21, 2.64 + 2.93 + 1.2], [[132.2, 134.6, ['x', 0]], [128.9, 131.4, ['x', 0]], [125.75, 128.0, [0, 0]], [123.4, 124.6, [0, null]]], 0.88), { fase: 6 });
  const st = [[132.2, 134.45, [0, 0, 0, 'x']], [129.0, 131.25, ['x', 'x', 0, 'x']], [125.7, 128.0, [0, 0, 0, 0]], [123.6, 124.7, [0, 0.3, 'x', 0]]];
  parete(cem, new Percorso(CILINDRO, -1), Z.solaio, Z.tetto, file([0.3, 1.93, 6.62, 8.2], st, 0.9), { fase: 12 });
  parete(cem, new Percorso(CONCAVA, -1), Z.solaio, Z.tetto, file([4.4, 5.98].map((q) => q), [[132.45, 134.6, [0, 0]], [129.2, 131.4, ['x', 0]], [125.9, 128.1, [0, 0]], [123.7, 124.8, [0, 0]]], 0.86), { fase: 4 });
  parete(cem, new Percorso([[228.03, 144.32], [226.2, 142.4], UN], 1), Z.solaio, Z.tetto);
  // ala nord-est
  parete(cem, alaO, Z.solaio, Z.tettoNE, file([4.67, 6.18, 9.71, 11.33], [[131.85, 134.05, [1, 0.85, 0.72, 'x']], [128.67, 130.88, [1, 0.62, 0.45, 0.6]], [125.5, 127.7, [1, 1, 0.5, 1]]], 0.88).concat(file([14.0, 18.85], [[128.75, 131.1, [0.85, 1]], [125.6, 127.8, [1, 0.45]]], 0.88)), { fase: 10 });
  parete(cem, alaN, Z.solaio, 131.7, file([5.02, 10.3, 12.83], [[128.6, 131.0, [0.2, 0.08, 0.35]], [125.5, 127.75, [0.12, 0.2, 0.3]]], 0.88), { fase: 8 });
  for (const [a, b] of [[128.7, 131.0], [125.6, 127.8]]) fasciaP(alaN, 7.55, 8.75, a, b, 0.015, K('#aeaba1'));                                             // finestre murate
  // sbalzo dell'ultimo piano: scatola che sporge su tre lati, col finestrone a nastro
  const SB = [[262.15, 163.2], [264.72, 171.7], [280.85, 168.1], [278.6, 158.5]], sb = new Percorso([SB[3], SB[2], SB[1], SB[0], [263.0, 163.0]], -1), l0 = Math.hypot(SB[2][0] - SB[3][0], SB[2][1] - SB[3][1]);
  const fn = (() => { const L = Math.hypot(SB[1][0] - SB[2][0], SB[1][1] - SB[2][1]); return { s0: l0 + L - 11.7, s1: l0 + L - 2.3 }; })();
  parete(cem, sb, 131.65, 136.08, [{ ...fn, z0: 132.3, z1: 134.5, prof: 0.25, fai: (per, f, a, b, d) => { vetrata(per, f.s0, f.s1, a, b - 0.45, -d + 0.04, { passo: 1.17, telaio: C.telaio, w: 0.09 }); fasciaP(per, f.s0, f.s1, b - 0.45, b, -d + 0.1, C.tapparella); for (let q = 0; q <= 4; q++) montante(per, f.s0 + (f.s1 - f.s0) * q / 4, a, b, -d + 0.12, 0.16, C.telaio); } }], { fase: 14 });
  piano([SB[0], SB[1], SB[2], SB[3]], 131.65, K('#9c998f')); piano([SB[0], SB[1], SB[2], SB[3]], 136.0, K('#c9c8c2')); cimasa(sb, 136.12, 0.35, 0.3);
  // cornicione della facciata nord e dell'ala (sporge 75 cm)
  scatolaSu(nord1, 0, nord1.len + 0.05, 134.77, 136.22, 0, 0.75, K('#c9c6bb')); scatolaSu(alaO, 0, 13.3, 134.77, 136.22, 0, 0.75, K('#c9c6bb'));
  // tetti
  const RM = [G, K1, K2, ...CILINDRO, ...CONCAVA.slice(1), [226.2, 142.4], UN, US, U0, R0, R1, [243.53, 135.31], IS2, IS], RN = [F2, G, IS, E1, E2, E3, SB[3], [262.9, 163.1], E, F], RS = [US, S, B, CC, CE, CN, U0];
  piano(RM, 136.2, C.tetto); piano(RN, 135.85, K('#6a6a66')); piano(RS, 136.2, C.tetto);
  cimasa(new Percorso([F2, G, K1, K2, ...CILINDRO, ...CONCAVA.slice(1)], -1), Z.tetto, 0.3, 0.32); cimasa(ovest, Z.tetto, 0.3, 0.32); cimasa(new Percorso([US, S, B, CC, CE, CN, U0, R0, R1, [243.53, 135.31], IS2, IS], -1), Z.tetto, 0.3, 0.32);
  cimasa(new Percorso([IS, E1, E2, E3, SB[3]], -1), Z.tettoNE, 0.3, 0.27); cimasa(retta(US, U0, 1), Z.tetto, 0.3, 0.32);
  // cilindro di vetrocemento nell'angolo, con la testa di cemento che entra nel tetto
  const vc = new Percorso(arco(215.58, 116.62, 1.36, 60, 330, 18), -1); let zp = Z.terrazza;
  for (const [a, b] of [[126.55, 126.92], [129.69, 130.05], [132.95, 133.32], [136.2, 138.05]]) { blo.fascia(vc, 0, vc.len, zp, a, 0); fasciaP(vc, 0, vc.len, a, b, 0.06, C.chiaro); orizz(P, vc, 0, vc.len, 0, 0.06, a, C.ombra); orizz(P, vc, 0, vc.len, 0, 0.06, b, C.chiaro); zp = b; }
  const ta = vc.p[0], tb = vc.p[vc.p.length - 1], q1 = [ta[0] + 3.2, ta[1] - 1.0], q2 = [tb[0] + 2.0, tb[1] - 0.65];
  P.quad([...ta, 136.2], [...q1, 136.2], [...q1, 138.05], [...ta, 138.05], C.intonaco); P.quad([...tb, 136.2], [...q2, 136.2], [...q2, 138.05], [...tb, 138.05], C.intonaco); P.quad([...q1, 136.2], [...q2, 136.2], [...q2, 138.05], [...q1, 138.05], C.intonaco); piano([...vc.p, q2, q1], 138.05, C.bordo);
  { const p = ovest.at(3.05, 0.12); P.cilindro(p[0], p[1], 0.07, Z.terrazza, 135.4, C.chiaro, 6); } for (const [per, s] of [[new Percorso(CILINDRO, -1), 0.02], [new Percorso(CONCAVA, -1), 0.35]]) { const p = per.at(s, 0.1); P.cilindro(p[0], p[1], 0.07, Z.nord, 136, C.chiaro, 6); }     // pluviali

  // ================================================================ 2. basamento ovest: granito, nastro di finestre, portico rosso
  const fronte = retta(S, T2, 1), A0 = 4.3, A1 = 19.33, D0 = 22.72, D1 = 27.95, zf = Z.suolo;
  parete(gra, fronte, 117.2, Z.ovest, [nastro(1.09, 5.25), nastro(6.05, 11.04), nastro(11.95, 16.33), nastro(17.06, 21.61), { s0: A0, s1: A1, z0: zf, z1: Z.portico, prof: 0.3 }, { s0: D0, s1: D1, z0: zf, z1: Z.portico, prof: 0.3 }]);
  cimasa(fronte, Z.ovest, 0.32, 0.9); cimasa(spalla, Z.ovest, 0.05, 0.05); cimasa(testaSO, Z.ovest, 0.05, 0.05);
  piano([S, T2, UN, US], Z.terrazza, C.ghiaia);
  parete(gra, spalla, 117.2, Z.ovest, [nastro(1.2, 4.62), nastro(5.55, 6.68), legno(1.0, 4.2)], { fase: 1.3 });
  parete(gra, testaSO, 117.2, Z.ovest, [nastro(0.02, 2.03), nastro(2.96, 6.44), legno(3.1, 6.2)], { fase: 0.6 });
  // portico: fondo a 2,4 m, soffitto, pavimento, colonne rosse stinte
  const dentro = (per, a, b, prof, k = C.intonaco) => { fasciaP(per, a, b, zf - 0.6, Z.portico, -prof, k); for (const s of [a, b]) { const p = per.at(s, -0.3), q = per.at(s, -prof); P.quad([...p, zf - 0.6], [...q, zf - 0.6], [...q, Z.portico], [...p, Z.portico], C.intonaco); } orizz(P, per, a, b, 0, -prof, Z.portico - 0.01, K('#7f7a71')); orizz(P, per, a, b, 0.02, -prof, zf, C.pavRosso); };
  dentro(fronte, A0, A1, 2.4, K('#a8988c'));
  vetrata(fronte, 6.2, 16.6, zf + 0.1, Z.portico - 0.15, -2.3, { passo: 1.3, traversi: [120.6] }); fasciaP(fronte, 17.0, 19.2, zf, 120.95, -2.2, C.legno); fasciaP(fronte, 4.5, 5.7, zf, 120.6, -2.25, K('#8e1f26')); for (let q = 0; q < 6; q++) fasciaP(fronte, 9.2 + q * 0.42, 9.45 + q * 0.42, zf + 0.2, 120.55, -2.24, q % 2 ? K('#c8a7a0') : K('#b48d87'));
  for (const s of [5.55, 7.3, 11.05, 14.65, 16.4]) { const p = fronte.at(s, -0.55); P.cilindro(p[0], p[1], 0.25, zf, 119.3, C.rossoStinto, 12); P.cilindro(p[0], p[1], 0.252, 119.3, Z.portico, C.rosso, 12); }
  // ingresso: vetrata, bussola girevole, insegna spenta
  dentro(fronte, D0, D1, 1.6, K('#4a4642')); vetrata(fronte, D0, D1, zf, Z.portico, -0.75, { passo: 1.02, traversi: [120.75], luce: 0.35 });
  { const p = fronte.at(25.72, -0.55); const gir = new Percorso(arco(p[0], p[1], 1.02, 60, 420, 16), -1); vetrata(gir, 0, gir.len, zf, 120.62, 0, { passo: 0.8, luce: 0.75, telaio: K('#9c8c66') }); P.cilindro(p[0], p[1], 1.1, 120.62, 120.95, K('#b8a77c'), 16); }
  // finestrone ad arco ribassato sopra la pensilina
  { const c = 25.5, a = 2.72, h = 1.45, n = 18, f = (t) => [c - a * Math.cos(t), 123.2 + h * Math.sin(t)]; for (let j = 0; j < n; j++) { const [s0, z0] = f(Math.PI * j / n), [s1, z1] = f(Math.PI * (j + 1) / n), A = fronte.at(s0, 0.03), D = fronte.at(s1, 0.03), k0 = K('#1c242b'), k1 = K('#5a6e7c'); vet.quad([[...A, 123.2], [...D, 123.2], [...D, z1], [...A, z0]], [[0, 0], [0, 0], [0, 0], [0, 0]], [k0, k0, k1, k1]); P.tubo([...fronte.at(s0, 0.05), z0], [...fronte.at(s1, 0.05), z1], 0.1, C.scuro); }
    for (const q of [-1.8, -0.9, 0, 0.9, 1.8]) montante(fronte, c + q, 123.2, 123.2 + h * Math.sqrt(1 - (q / a) ** 2), 0.06, 0.06); }
  // pilone sotto la torre, pensilina curva
  parete(gra, new Percorso([Z1, T1C, T2], -1), 117.2, Z.nord, [], { fase: 2 }); cimasa(new Percorso([Z1, T1C, T2], -1), Z.nord, 0.3, 0.4);
  const pen = new Percorso(PENSILINA, -1); gra.fascia(pen, 0, pen.len, 121.46, 122.88, 0); fasciaP(pen, 0, pen.len, 121.4, 121.46, -0.02, C.scuro);
  piano([...PENSILINA, fronte.at(27.9)], 122.88, C.granitoSu); piano([...PENSILINA, fronte.at(27.9)], 121.42, K('#a5a299')); { const lum = fronte.at(24.6, 3.0); P.cilindro(lum[0], lum[1], 0.3, 121.3, 121.42, C.chiaro, 10); }

  // ================================================================ 3. basamento nord: parete ondulata, pilastrini, atrio, arco
  const bas = new Percorso(BASAMENTO, 1), kb = bas.s[20] / 44.3, fori = [];
  const at0 = 40.3 * kb, at1 = 49.55 * kb;
  for (let j = 0; j < 16; j++) { const a = (10.87 + j * 1.312) * kb, b = a + 0.93 * kb; fori.push(buio(a, b, 119.13, 120.5), buio(a, b, 120.71, 121.19)); }
  for (let j = 0; j < 6; j++) { const a = (32.15 + j * 1.31) * kb; fori.push(buio(a, a + 1.03 * kb, 120.71, 121.19)); }
  fori.push({ s0: at0, s1: at1, z0: zf - 0.12, z1: Z.portico, prof: 0.3 });
  for (let j = 0; j < 17; j++) { const a = (49.98 + j * 1.385) * kb, b = a + 0.95 * kb; if (b < bas.len - 0.5) fori.push(buio(a, b, 119.13, 121.19)); }
  parete(gra, bas, 116.8, Z.nord, fori, { fase: 0.4 }); cimasa(bas, Z.nord, 0.34, 0.45, C.granitoSu);
  dentro(bas, at0, at1, 2.6); vetrata(bas, at0 + 3.0, at0 + 6.0, zf, Z.portico - 0.1, -2.45, { passo: 1.0, traversi: [120.6], telaio: K('#a39c8c'), w: 0.12 });
  for (const s of [41.5, 49.2]) { const p = bas.at(s * kb, -0.2), n = bas.n[bas.i(s * kb)]; P.scatola(p[0], p[1], [-n[1], n[0]], 0.42, 0.4, zf - 0.5, Z.portico, C.granito); for (const [a, b] of [[118.92, 119.13], [119.7, 119.88], [120.5, 120.71]]) P.scatola(p[0], p[1], [-n[1], n[0]], 0.44, 0.42, a, b, K('#474b50')); }
  for (const [s, k] of [[42.65, C.rossoStinto], [47.3, C.rosso]]) { const p = bas.at(s * kb, -0.45); P.cilindro(p[0], p[1], 0.26, zf - 0.5, Z.portico, k, 12); }
  piano([...BASAMENTO, O2, O1, W1, E, F, F2, G, K1, K2, ...CILINDRO, ...CONCAVA.slice(1), [226.2, 142.4], UN, T2, T1C], Z.solaio, C.ghiaia);
  // galleria di vetro sopra il basamento
  const alta = new Percorso(GALLERIA_ALTA, 1), bassa = new Percorso(GALLERIA_BASSA, 1), ZG = 125.55;
  vetrata(alta, 0, alta.len, Z.solaio + 0.3, ZG, 0, { passo: 1.02, traversi: [124.72] }); vetrata(bassa, 0, bassa.len, Z.solaio + 0.3, ZG, 0, { passo: 0.98, traversi: [124.72] });
  piano([...GALLERIA_BASSA, ...GALLERIA_ALTA, O2, O1, W1, E, F, F2, G], ZG, K('#3b4248')); for (const g of [alta, bassa]) fasciaP(g, 0, g.len, ZG - 0.12, ZG + 0.06, 0.08, C.scuro);
  for (let j = 0; j < 9; j++) { const s = 1.5 + r() * (alta.len - 3), p = alta.at(s, 0.45); for (let q = 0; q < 4; q++) P.tubo([p[0], p[1], Z.nord - 0.2], [p[0] + (r() - 0.5) * 0.9, p[1] + (r() - 0.5) * 0.9, Z.nord + 0.35 + r() * 0.75], 0.05, C.secco); }     // erbacce secche nelle fioriere

  // ================================================================ 4. torre degli ascensori e portale
  const lato = (R, i) => Math.hypot(R[(i + 1) % R.length][0] - R[i][0], R[(i + 1) % R.length][1] - R[i][1]), fu = new Percorso(FUSTO, -1, true), sT4 = fu.s[5], Lt = lato(FUSTO, 5), zt = 138.45;
  const vano = (s0, s1, z0) => ({ s0, s1, z0, z1: zt - 0.05, prof: 0.6, fai: (per, f, a, b, d) => { fasciaP(per, f.s0, f.s1, a, b, -d + 0.02, K('#2b2f33')); for (const q of [0.12, 0.5, 0.88]) montante(per, f.s0 + (f.s1 - f.s0) * q, a, b, -d + 0.12, 0.09, K('#6a7075')); for (let z = a + 1.4; z < b; z += 3.25) { const p = per.at((f.s0 + f.s1) / 2, -d + 0.2), n = per.n[per.i((f.s0 + f.s1) / 2)]; P.scatola(p[0], p[1], [-n[1], n[0]], f.s1 - f.s0, 0.22, z, z + 0.24, K('#83898e')); } } });
  parete(tor, fu, Z.solaio, zt, [vano(1.0, 2.33, Z.nord), vano(sT4 + Lt - 1.25, sT4 + Lt - 0.06, Z.nord + 0.4)]);
  const te = new Percorso(TESTA, -1, true); tor.fascia(te, 0, te.len, 139.5, 142.2, 0, C.bianco, 0.3); piano(TESTA, 142.2, C.tetto); cimasa(te, 142.25, 0.25, 0.1);
  for (let i = 0; i < 7; i++) { const a = FUSTO[i], b = FUSTO[(i + 1) % 7], c = TESTA[(i + 1) % 7], d = TESTA[i]; P.quad([...a, zt], [...b, zt], [...c, 139.5], [...d, 139.5], K('#a9a69d')); }
  /** cabina panoramica: mezzo cilindro di vetro con fondo e coronamento chiari */
  const cabina = (x, y, z0, rr = 0.84) => { const c = new Percorso(arco(x, y, rr, 0, 360, 16), -1); P.cilindro(x, y, rr * 0.8, z0 - 0.25, z0, C.acciaio, 16); P.cilindro(x, y, rr, z0, z0 + 0.85, K('#cfcdc5'), 16); for (let j = 0; j < 16; j++) lastra(c, c.s[j], c.s[j + 1], z0 + 0.85, z0 + 3.0, 0, 0.55 + 0.45 * r()); for (let j = 0; j < 16; j += 4) montante(c, c.s[j] + 0.01, z0 + 0.85, z0 + 3.0, 0.02, 0.05, C.acciaio); P.cilindro(x, y, rr * 1.04, z0 + 3.0, z0 + 3.3, K('#cfcdc5'), 16); };
  { const p = fu.at(sT4 + Lt - 0.66, 0.32); cabina(p[0], p[1], 131.15); } { const p = fu.at(1.66, 0.35); cabina(p[0], p[1], Z.nord + 0.1, 0.8); }
  // portale a prua fra la torre e il parapetto: trave di granito su un pilone, aperto sotto
  const PR = [221.92, 141.13], PP = [220.68, 144.19], PT = [223.25, 145.0], pr = new Percorso([PR, PP, PT], 1);
  gra.fascia(pr, 0, pr.len, 124.82, 126.05, 0); piano([PR, PP, PT, FUSTO[0], FUSTO[1]], 126.05, C.granitoSu); piano([PR, PP, PT, FUSTO[0], FUSTO[1]], 124.82, C.ombra);
  { const L = pr.len, a = new Percorso([pr.at(L - 0.95), PT], 1); parete(gra, a, Z.solaio, 124.85); const b = a.at(0, -0.6); P.quad([...a.at(0), Z.solaio], [...b, Z.solaio], [...b, 124.82], [...a.at(0), 124.82], C.granito); }

  // ================================================================ 5. in copertura: vano scale, passerella, lucernari, fari, traliccio
  const V = [[233.75, 138.67], [234.75, 141.65], [237.56, 140.66], [236.52, 137.7]], VS = [[233.2, 138.75], [234.27, 141.88], [237.66, 140.72], [236.58, 137.6]];
  const va = new Percorso(V, 1, true), vs = new Percorso(VS, 1, true); cemV.fascia(va, 0, va.len, 136, 141.5, 0); cemV.fascia(vs, 0, vs.len, 142.2, 145.5, 0, C.bianco, 5); for (let i = 0; i < 4; i++) P.quad([...V[i], 141.5], [...V[(i + 1) % 4], 141.5], [...VS[(i + 1) % 4], 142.2], [...VS[i], 142.2], C.intonaco); piano(VS, 145.5, C.tetto); cimasa(vs, 145.55, 0.2, 0.05);
  const scala = [[233.4, 140.2, 141.75], [229.5, 140.4, 138.78], [227.5, 142.6, 138.85]];
  for (let j = 0; j < 2; j++) { const a = scala[j], b = scala[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-t[1], t[0]], m = Math.max(3, Math.round(l / 0.35));
    for (const o of [-0.45, 0.45]) { const p = [a[0] + n[0] * o, a[1] + n[1] * o], q = [b[0] + n[0] * o, b[1] + n[1] * o]; P.tubo([...p, a[2]], [...q, b[2]], 0.16, C.acciaio); for (const h of [0.55, 1.05]) P.tubo([...p, a[2] + h], [...q, b[2] + h], 0.05, C.acciaio); for (const u of [0, 0.5, 1]) { const x = p[0] + (q[0] - p[0]) * u, y = p[1] + (q[1] - p[1]) * u, z = a[2] + (b[2] - a[2]) * u; P.tubo([x, y, z], [x, y, z + 1.05], 0.05, C.acciaio); } }
    for (let i = 0; i < m; i++) { const u = (i + 0.5) / m; P.scatola(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, n, 0.85, 0.24, a[2] + (b[2] - a[2]) * u - 0.02, a[2] + (b[2] - a[2]) * u + 0.03, C.acciaio); } }
  for (const [x, y, z] of scala.slice(1)) P.tubo([x, y, 136], [x, y, z], 0.14, C.acciaio);
  for (const [x, y] of [[229.3, 131.6], [232.6, 129.4], [226.0, 124.4], [229.6, 122.2], [227.6, 116.3], [222.4, 108.6], [214.6, 110.8], [227.4, 104.3], [256.6, 146.4], [264.8, 144.6]]) { const z = x > 250 ? 135.85 : 136.2; P.scatola(x, y, [0.95, -0.31], 1.25, 1.25, z, z + 0.35, C.bordo); P.scatola(x, y, [0.95, -0.31], 1.05, 1.05, z + 0.35, z + 0.75, K('#2c3035')); }
  const faro = (a, q) => { const d = [q[0] - a[0], q[1] - a[1]], m = Math.hypot(...d); P.tubo(a, q, 0.06, C.acciaio); P.scatola(q[0], q[1], [-d[1] / m, d[0] / m], 0.5, 0.36, q[2] - 0.2, q[2] + 0.04, K('#5c6166')); };
  faro([221.85, 128.2, 136.45], [220.2, 128.72, 137.0]); faro([205.0, 111.0, 136.45], [203.3, 111.5, 137.1]); faro([223.2, 145.4, 142.2], [221.75, 147.4, 142.75]); faro([280.85, 168.1, 136.05], [283.2, 169.0, 136.5]); faro([264.72, 171.7, 136.05], [264.0, 174.0, 137.0]); faro([249.0, 154.5, 136.2], [249.7, 155.9, 136.6]);
  { const a = [268.3, 167.6], z = 136.0; for (let j = 0; j < 4; j++) for (const [p, q] of [[[0, 0, 0], [1.1, 0, 1.3]], [[1.1, 0, 1.3], [2.2, 0, 0]], [[0, 0.9, 0], [1.1, 0, 1.3]], [[0, 0, 0], [2.2, 0, 0]], [[1.1, 0, 1.3], [3.3, 0, 1.3]]]) P.tubo([a[0] + p[0] + j * 2.1, a[1] + p[1] - j * 0.5, z + p[2]], [a[0] + q[0] + j * 2.1, a[1] + q[1] - j * 0.5, z + q[2]], 0.06, C.acciaio); }
  { const m = decalco(512, 160, 9.0, 2.8, (g, w, h) => { g.font = 'bold 150px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#7d6410'; g.fillText('HOTEL', w / 2 + 5, h / 2 + 9); g.fillStyle = '#efc52a'; g.fillText('HOTEL', w / 2, h / 2 + 4); }); if (m) { m.position.set(259.2, 143.4, 135.93); m.rotation.z = -0.29; extra.push(m); } }     // lettere cadute sul tetto (foto satellitare)
  // corpo basso sul retro
  { const Q = [[240.33, 124.72], [234.31, 126.54], [237.33, 137.28], [243.53, 135.31]]; chiudi(cemV, Q, 116.4, 122.95, -1, [], { fase: 2 }); piano(Q, 122.95, K('#c9c5ba')); }

  // ================================================================ 6. piazzale: prato rialzato, muri, scalinate, fontana, vialetto
  const suolo = (x, y) => terreno.z(x, y) - dz;                                  // terreno del gioco nelle quote del rilievo
  const liscio = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
  const rampa = (x, y) => { const d = (x - 194.4) * 0.56 - (y - 133) * 0.83, lon = Math.hypot(x - 219.6, y - 137); return Math.max(suolo(x, y) + 0.05, 117.4 + 1.06 * liscio(d / 7.4) * liscio((30 - lon) / 12)); };
  const stendi = (R, fz, k, M = null) => { const a = suddividi(new THREE.ShapeGeometry(forma({ anello: R, buchi: [] }, 1.2)), 1.3).attributes.position.array;
    for (let i = 0; i < a.length; i += 9) { const p = [0, 3, 6].map((q) => [a[i + q], a[i + q + 1], fz(a[i + q], a[i + q + 1])]); if (M) { for (const v of p) { M.p.push(...v); M.u.push(...M.uv(v[0], v[1])); M.c.push(k.r, k.g, k.b); } } else P.tri(...p, k === C.prato || k === C.pratoSecco ? k.clone().lerp(C.pratoSecco, 0.45 * Math.abs(Math.sin(p[0][0] * 1.7 + p[1][1] * 2.3))) : k); } };
  const MURO_F = [[213.74, 147.45], [223.29, 154.65]], MURO_N = [[229.64, 160.87], [232.71, 162.56], [235.63, 163.56], [238.24, 164.02], [252.19, 173.27], [258.29, 169.32]], PATIO = [Z1, [220.19, 146.62], [217.86, 145.37], [216.29, 143.78], [213.74, 147.45]];
  const SCALA = [[224.52, 153.4], [230.87, 159.62]];                              // testa della scalinata, rientrata nel prato: quella vera sporge 1,7 m sul marciapiede, dove nella B passa la pista
  const PRATO_SO = [[195.26, 113.2], [198.1, 122.1], [198.96, 123.69], [200.21, 124.59], [202.2, 125.52], [214.27, 131.22], [215.54, 131.08], [216.77, 130.65], [218.26, 130.0]];
  const bN = BASAMENTO.slice(0, 21).reverse(), erba = (R, z = zf) => stendi(R, () => z, C.prato);
  erba([...MURO_F, ...SCALA, ...MURO_N, ...bN.slice(1), ...PATIO.slice(1, -1)], zf - 0.02);
  const GIARDINO = [[262.42, 171.64], [261.44, 179.31], [262.48, 180.08], [263.46, 179.32], [282.62, 192.4], [284.58, 192.71], [286.5, 192.23], [287.35, 191.72], [284.6, 180.0], [281.48, 166.71]];
  stendi([...GIARDINO.slice(0, -1), ...BASAMENTO.slice(22, -1).reverse()], (x, y) => Math.max(suolo(x, y) + 0.05, zf - 0.1), C.prato);
  stendi([...PRATO_SO, ...[[213.92, 116.75], [207.0, 117.0], [204.94, 116.0], [202.31, 109.84]]], (x, y) => Math.max(suolo(x, y) + 0.05, zf - 0.1), C.prato);
  /** muro di granito lungo i vertici: cima piatta z1, piede sul terreno */
  const muro = (R, z1, sp = 0.34, k = C.granito) => { const per = new Percorso(R, 1), g0 = Math.min(...R.map((p) => suolo(p[0], p[1]))) - 0.25; for (const o of [sp / 2, -sp / 2]) { for (const [i, a, b] of per.pezzi()) { const A = per.at(a, o, i), D = per.at(b, o, i); gra.quad([[...A, g0], [...D, g0], [...D, z1], [...A, z1]], [[a / 4, 0.9], [b / 4, 0.9], [b / 4, 0.985], [a / 4, 0.985]], C.bianco); } } orizz(P, per, 0, per.len, sp / 2, -sp / 2, z1, C.granitoSu); for (const s of [0, per.len]) { const A = per.at(s, sp / 2), D = per.at(s, -sp / 2); P.quad([...A, g0], [...D, g0], [...D, z1], [...A, z1], k); } };
  muro(MURO_F, 118.62); muro(MURO_N, 118.75); muro(GIARDINO.slice(0, -2), 118.75); muro([[182.4, 125.75], [190.7, 131.2], [191.7, 131.5], [192.6, 131.2], [193.2, 130.2], [189.65, 114.91]], 118.2); muro(PRATO_SO, zf + 0.05, 0.25); muro(PATIO, zf + 0.06, 0.25);
  // scalinate rosse: dal marciapiede al prato e al piazzale
  const scalinata = (A, D, giu, n, z0, z1, prof, allarga = 0.25) => { const l = Math.hypot(D[0] - A[0], D[1] - A[1]), t = [(D[0] - A[0]) / l, (D[1] - A[1]) / l]; for (let j = 0; j < n; j++) { const o = prof * (j + 0.5) / n, z = z1 - (z1 - z0) * (j + 0.5) / n, w = l + j * allarga; P.scatola((A[0] + D[0]) / 2 + giu[0] * o, (A[1] + D[1]) / 2 + giu[1] * o, t, w, prof / n + 0.03, z0 - 0.5, z, C.gradino, C.gradinoSu); } };
  scalinata(...SCALA, [-0.70, 0.714], 5, 117.25, zf + 0.05, 1.75, 0); muro([MURO_F[1], SCALA[0]], 118.62, 0.3); muro([SCALA[1], MURO_N[0]], 118.75, 0.3);
  scalinata([215.75, 143.95], [214.25, 141.75], [-0.62, 0.785], 5, 117.4, 118.3, 3.6);
  // vialetto a rampa in mattoni, col logo; anello rosso attorno all'ingresso
  const VIALE = [[211.35, 145.75], [213.0, 143.4], [214.25, 141.6], [216.29, 143.78], [217.86, 145.37], [220.19, 146.62], Z1, T1C, T2, fronte.at(16.1), [216.77, 130.65], [215.54, 131.08], [214.27, 131.22], [202.2, 125.52], [200.21, 124.59], [198.96, 123.69], [198.1, 122.1], [195.26, 113.2], [189.65, 114.91], [194.42, 130.76], [193.6, 132.6], [199.6, 131.6], [207.03, 133.0], [207.5, 136.9], [210.0, 138.9], [210.0, 140.4], [207.9, 143.6]];
  stendi(VIALE, rampa, C.bianco, mat);
  { const cu = new THREE.CatmullRomCurve3(PENSILINA.slice(3).map((p) => new THREE.Vector3(p[0], p[1], 0))).getPoints(36).map((v) => [v.x, v.y]), an = new Percorso(cu, -1);
    stendi([...cu, T2], (x, y) => rampa(x, y) + 0.08, K('#5f5450'));                                                   // pianerottolo scuro sotto la pensilina
    for (const [a, b, k, h] of [[0, 0.24, C.granitoSu, 0.12], [0.24, 1.0, C.pavRosso, 0.08], [1.0, 1.1, C.granitoSu, 0.085], [1.1, 1.75, C.pavRosso, 0.08], [1.75, 1.85, C.granitoSu, 0.085], [1.85, 2.5, C.pavRosso, 0.08]]) for (const [i, s0, s1] of an.pezzi()) { const Q = [an.at(s0, a, i), an.at(s1, a, i), an.at(s1, b, i), an.at(s0, b, i)].map((p) => [...p, rampa(p[0], p[1]) + h]); P.quad(...Q, k); } }
  { const m = decalco(512, 512, 3.1, 3.1, (g, w) => { g.fillStyle = '#6f5049'; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill(); g.fillStyle = '#d9c9b6'; g.font = 'bold 74px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PRESIDENT', w / 2, 210, 430); g.fillText('HOTEL', w / 2, 305, 300); }); if (m) { m.geometry.dispose(); m.geometry = new THREE.PlaneGeometry(3.1, 3.1, 12, 12).rotateZ(228 * Math.PI / 180).translate(211.5, 141.0, 0); const a = m.geometry.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, rampa(a.getX(i), a.getY(i)) + 0.09); m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); extra.push(m); } }
  // fontana: aiuola col cordolo, vasca aperta verso l'ingresso, monolite
  const AIUOLA = [[199.05, 136.21], [199.06, 137.2], [199.42, 138.52], [200.52, 140.19], [201.93, 141.59], [203.61, 142.67], [205.48, 143.37], [206.46, 143.57], [207.37, 143.37], [209.6, 140.12], [209.6, 139.49], [209.33, 138.92], [205.82, 136.78], [207.04, 134.45], [207.03, 133.66], [203.91, 132.19], [202.92, 132.21], [201.06, 132.91], [199.68, 134.33], [199.26, 135.23]];
  stendi(AIUOLA, () => 117.95, C.pratoSecco); muro([...AIUOLA, AIUOLA[0]], 118.02, 0.28);
  const vasca = arco(0, 0, 1, -28, 262, 26).map(([x, y]) => [203.8 + 3.0 * x, 137.4 + 4.0 * y]); muro(vasca, 118.72, 0.26); piano([...vasca], 118.05, C.acqua);
  P.scatola(203.5, 138.25, [0, 1], 2.3, 0.75, 117.8, 120.0, C.granito, C.granitoSu); P.scatola(203.75, 137.7, [0, 1], 4.0, 1.3, 117.8, 119.12, C.granito, C.granitoSu);
  muro([...arco(205.9, 137.5, 1.0, 0, 360, 16)].map(([x, y]) => { const u = x - 205.9, v = y - 137.5; return [205.9 + u * 1.5 * 0.82 - v * 0.62 * 0.57, 137.5 + u * 1.5 * 0.57 + v * 0.62 * 0.82]; }), 118.6, 0.16);
  // pennoni, idrante, cartello del parcheggio, cespugli
  for (const [x, y, z] of [[214.55, 147.0, 124.8], [214.2, 146.75, 124.35]]) { P.scatola(x, y, [0.8, 0.6], 0.3, 0.3, zf - 0.1, zf + 0.25, C.granito); P.cilindro(x, y, 0.05, zf, z, C.chiaro, 6); }
  { const x = 196.9, y = 126.6, z = rampa(x, y); P.cilindro(x, y, 0.13, z, z + 0.75, C.rosso, 8); P.cilindro(x, y, 0.17, z + 0.55, z + 0.68, C.rosso, 8); }
  { const m = decalco(128, 128, 0.85, 0.72, (g) => { g.fillStyle = '#1b55b5'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#fff'; g.font = 'bold 92px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('P', 64, 68); }); if (m) { const per = retta([190.7, 131.2], [182.4, 125.75], -1), p = per.at(2.2, 0.2), n = per.n[0]; m.position.set(p[0], p[1], 117.82); m.up.set(0, 0, 1); m.lookAt(p[0] + n[0], p[1] + n[1], 117.82); extra.push(m); } }
  const cespuglio = (x, y, z, w, h, k = C.cespuglio) => { const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array, f = (a, b, c) => 0.8 + 0.4 * Math.abs(Math.sin(a * 5.1 + b * 7.7 + c * 3.3 + x)); for (let i = 0; i < g.length; i += 9) { const v = [0, 3, 6].map((q) => { const m = f(g[i + q], g[i + q + 1], g[i + q + 2]); return [x + g[i + q] * w * m, y + g[i + q + 1] * w * m, z + h * 0.45 + g[i + q + 2] * h * 0.55 * m]; }); P.tri(...v, k.clone().multiplyScalar(0.82 + 0.3 * ((i / 9 * 7919) % 13) / 13)); } };
  const macchia = (x, y, z, w, h, n, k) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + x, d = i ? w * (0.45 + 0.3 * r()) : 0, q = i ? 0.45 + 0.3 * r() : 0.75; cespuglio(x + Math.cos(a) * d, y + Math.sin(a) * d, z + (i ? h * 0.3 * r() : 0), w * q, h * q, k.clone().multiplyScalar(0.85 + 0.3 * r())); } };
  const ciuffo = (x, y, z, h, k) => { for (let i = 0; i < 9; i++) { const a = i * 2.4, o = 0.08 + 0.05 * i, q = [x + Math.cos(a) * o * 0.4, y + Math.sin(a) * o * 0.4], u = 0.05; P.tri([q[0] - u, q[1], z], [q[0] + u, q[1] + u, z], [x + Math.cos(a) * o * 1.9, y + Math.sin(a) * o * 1.9, z + h * (0.55 + 0.45 * r())], k.clone().multiplyScalar(0.8 + 0.35 * r())); } };
  for (const [x, y, w, h] of [[205.0, 112.2, 1.5, 2.8], [205.6, 115.9, 0.7, 1.5], [212.6, 118.4, 1.0, 2.0], [217.0, 127.0, 0.9, 2.0], [208.8, 119.4, 0.6, 0.9]]) macchia(x, y, zf - 0.1, w, h, 5, C.cespuglio);
  macchia(284.2, 173.4, zf - 0.4, 2.9, 5.6, 8, K('#74835f')); macchia(286.0, 178.6, zf - 0.4, 2.4, 4.4, 7, K('#667a52'));
  for (let i = 0; i < 70; i++) { const q = r(), p = q < 0.4 ? [214 + r() * 10, 146.6 + r() * 6] : q < 0.75 ? [231 + r() * 20, 158 + r() * 9] : [199.6 + r() * 8.5, 133 + r() * 9]; if (q < 0.4 ? p[1] > 147.2 + (p[0] - 213.7) * 0.75 : q < 0.75 ? p[1] > 161 + (p[0] - 231) * 0.55 || p[1] < 154.5 + (p[0] - 231) * 0.55 : Math.hypot((p[0] - 203.8) / 3.2, (p[1] - 137.4) / 4.2) < 1 || Math.hypot((p[0] - 204) / 5, (p[1] - 137.6) / 5.4) > 1) continue; ciuffo(p[0], p[1], q < 0.75 ? zf - 0.03 : 117.94, 0.3 + r() * 0.4, r() < 0.5 ? C.pratoSecco : C.prato); }
  for (let i = 0; i < 34; i++) { const per = [new Percorso(MURO_F, 1), new Percorso(MURO_N, 1)][i % 2], q = per.at(r() * per.len, 0.3); ciuffo(q[0], q[1], suolo(q[0], q[1]), 0.25 + r() * 0.35, i % 3 ? C.secco : C.pratoSecco); }      // erbacce al piede dei muri
  // scarabocchi sul granito accanto all'atrio (segni inventati, non i veri)
  { const per = bas, s = 37.2 * kb, m = decalco(512, 160, 3.4, 1.05, (g, w, h) => { const q = casuale(5); g.lineCap = 'round'; for (const [c, l, x0] of [['rgba(28,28,32,.85)', 9, 40], ['rgba(222,222,226,.8)', 8, 285]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(x0, h * 0.6); for (let i = 1; i < 9; i++) g.quadraticCurveTo(x0 + i * 22 - 14, h * (0.12 + 0.76 * q()), x0 + i * 22, h * (0.3 + 0.4 * q())); g.stroke(); } }); if (m) { const p = per.at(s, 0.03), n = per.n[per.i(s)]; m.position.set(p[0], p[1], 119.95); m.up.set(0, 0, 1); m.lookAt(p[0] + n[0], p[1] + n[1], 119.95); extra.push(m); } }

  // ================================================================ mesh
  const g = new THREE.Group(); g.name = 'landmark-hotel_president'; const due = { vertexColors: true, flatShading: true, side: THREE.DoubleSide };
  for (const M of [cemR, cemV]) for (const k of ['p', 'u', 'c']) for (const v of M[k]) cem[k].push(v);
  const metti = (geo, m, nome) => { const o = new THREE.Mesh(geo, m); o.name = 'president-' + nome; g.add(o); };
  for (const [s, t, n] of [[cem, T.cemento, 'cemento'], [gra, T.granito, 'granito'], [tor, T.torre, 'torre'], [blo, T.blocchi, 'vetrocemento'], [mat, T.mattoni, 'vialetto']]) metti(s.geometria(), new THREE.MeshLambertMaterial({ ...due, ...(t ? { map: t } : {}) }), n);
  metti(vet.geometria(), new THREE.MeshPhongMaterial({ ...due, specular: 0x93a4b0, shininess: 60 }), 'vetri'); metti(P.geometria(), new THREE.MeshLambertMaterial(due), 'dettagli');
  for (const m of extra) { m.name = 'president-segni'; g.add(m); }
  g.position.z = dz; return g;
}

/** muretti del DBT rifatti qui in granito: il disegno generico li salta (la fisica no, restano dove sono) */
const MURETTI = [[213.74, 147.45], [222.57, 147.45], [229.64, 160.87], [262.42, 171.64], [195.26, 113.2], [189.65, 114.91], [182.4, 125.75], [193.39, 132.31], [207.37, 143.37], [207.04, 134.45], [199.05, 136.21], [213.92, 116.75]];
export const muroPresident = (l) => l.tipo === 'muretto' && l.punti?.length > 1 && !l.mod_ed && [l.punti[0], l.punti[l.punti.length - 1]].every((p) => p[0] > 180 && p[0] < 290 && p[1] > 105 && p[1] < 195) && MURETTI.some((m) => Math.hypot(m[0] - l.punti[0][0], m[1] - l.punti[0][1]) < 0.06);
