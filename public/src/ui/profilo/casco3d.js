// Casco a cubetti, con la stessa griglia delle auto. Davanti = +z. Configurazione: { d: nome interno del disegno, a, b, c: tinte, v, f: indici }.
import * as THREE from 'three';
import { VoxelGrid, MAT, meshGrid } from '../../gfx/voxel.js';
import { VISIERE } from './cascodati.js';

export { TINTE, VISIERE, FINITURE } from './cascodati.js';
// larghezza (dispari: c'è una fila al centro) e altezza in cubetti; posto del centro nella griglia
const W = 19, H = 19, N = 29, CX = 10, CZ = 14;
const A = Math.abs;

const LAMPO = ['.....###', '....###.', '...###..', '..###...', '.######.', '....###.', '...###..', '..###...', '.###....', '.##.....', '##......'];
const lampo = (u, y) => LAMPO[5 - y]?.[u - 2] === '#';
/** fianco del casco: [cubetti dietro la visiera, altezza dal centro], null davanti e in mezzo */
const fianco = (p) => (A(p.i) < 5 || p.k > 1 ? null : [1 - p.k, p.j - 9]);
// [nome interno, nome, disegno], dal più semplice al più esclusivo. Il disegno: p = { i: cubetti dal centro, j: altezza,
// k: cubetti in avanti, az } → 0 colore di base, 1 secondo, 2 terzo
export const DISEGNI = [
  ['tinta', 'Tinta unita', () => 0],
  ['meta', 'Metà', (p) => (p.i === 0 ? 2 : p.i > 0 ? 1 : 0)],
  ['banda', 'Banda', (p) => (A(p.i) <= 2 ? 1 : A(p.i) === 3 ? 2 : 0)],
  ['calotta', 'Calotta', (p) => (p.j >= 15 ? 1 : p.j === 14 ? 2 : 0)],
  ['doppia', 'Doppia', (p) => (A(p.i) >= 2 && A(p.i) < 5 ? 1 : 0)],
  ['onda', 'Onda', (p) => { const q = 7 - Math.round(p.k * 0.42); return p.j < q ? 1 : p.j === q ? 2 : 0; }],
  ['spicchi', 'Spicchi', (p) => (p.j < 14 ? 0 : p.j === 14 ? 2 : Math.floor((p.az / Math.PI + 1) * 4 + 0.5) % 2)],
  ['scacchi', 'Scacchi', (p) => { const f = (n) => Math.floor((n + 40) / 2); return p.j < 14 || p.j >= 18 ? 0 : (f(p.i) + f(p.j) + f(p.k)) % 2 ? 1 : 2; }],
  ['freccia', 'Freccia', (p) => { const q = fianco(p); if (!q || A(q[1]) > 6) return 0; const d = q[0] - A(q[1]); return d >= 0 && d < 3 ? 1 : d === 4 || d === 5 ? 2 : 0; }],
  ['fulmine', 'Fulmine', (p) => { const q = fianco(p); if (!q) return 0; const [u, y] = q; return lampo(u, y) ? 1 : lampo(u - 1, y) || lampo(u + 1, y) || lampo(u, y - 1) || lampo(u, y + 1) ? 2 : 0; }],
];
/** da dove si guarda un casco fermo: di tre quarti, più di fianco se il disegno sta sul lato */
export const vista = (d) => ({ yaw: d === 'freccia' || d === 'fulmine' ? -1.2 : -0.85, pitch: 0.2, raggio: 1.4 });

// sagome [altezza 0-1, misura in mezze larghezze]: fianchi, davanti (il mento sporge), dietro
const FIANCO = [[0, 0.8], [0.14, 0.94], [0.34, 1], [0.66, 1], [0.8, 0.9], [0.91, 0.7], [1, 0.45]];
const DAVANTI = [[0, 0.98], [0.1, 1.16], [0.3, 1.18], [0.42, 1.04], [0.64, 1.02], [0.79, 0.86], [0.91, 0.62], [1, 0.36]];
const DIETRO = [[0, 0.86], [0.14, 1], [0.38, 1.16], [0.64, 1.18], [0.8, 1.02], [0.91, 0.78], [1, 0.5]];
const misura = (P, t) => { const n = P.findIndex((p) => p[0] >= t), [a, b] = [P[n - 1], P[n]]; return a[1] + ((b[1] - a[1]) * (t - a[0])) / (b[0] - a[0]); };
function pieno(i, j, k, giu = 0) {
  const t = (j + 0.5) / H, a = (W / 2) * misura(FIANCO, t) - giu, b = (W / 2) * misura(k >= 0 ? DAVANTI : DIETRO, t) - giu;
  return A(i / a) ** 2.5 + A(k / b) ** 2.5 <= 1;
}
/** parte del casco in quel cubetto: '' vuoto, 'collo', 'nero' (gomma), 'fodera' (l'imbottitura che si vede dalla visiera), 'vernice' */
function parte(i, j, k, az) {
  if (!pieno(i, j, k)) return '';
  const lato = (A(az) * 180) / Math.PI;
  if (j < 2 && pieno(i, j, k, 1.6)) return j ? 'collo' : '';
  if (j === 0) return 'nero';
  if (j >= 8 && j < 13 && (lato < 74 || (k > -6 && pieno(i, j, k, 3)))) return '';   // dietro la visiera il casco è cavo
  if (j >= 7 && j < 14 && pieno(i, j, k, 1.6)) return 'fodera';
  return j >= 7 && j < 14 && lato < 82 ? 'nero' : 'vernice';
}

/** griglia dei cubetti di un casco, senza la visiera */
export function griglia(cfg) {
  const g = new VoxelGrid(W + 2, H + 1, N), mat = [MAT.PAINT, MAT.MATTE, MAT.METAL][cfg.f], disegno = DISEGNI.find((d) => d[0] === cfg.d)[2];
  const tinte = [cfg.a, cfg.b, cfg.c].map((h) => g.p(parseInt(h.slice(1), 16), mat));
  const altri = { collo: g.p(0x08090b, MAT.RUBBER), nero: g.p(0x17191d, MAT.RUBBER), fodera: g.p(0x6a7079, MAT.RUBBER) };
  for (let j = 0; j < H; j++) for (let i = 1 - CX; i < CX; i++) for (let k = -CZ; k < N - CZ; k++) {
    const az = Math.atan2(i, k), cosa = parte(i, j, k, az);
    if (cosa) g.set(i + CX, j, k + CZ, altri[cosa] ?? tinte[disegno({ i, j, k, az })]);
  }
  return g;
}

/** materiali come quelli delle auto, ma del casco: quelli condivisi cambiano di notte e in modalità leggera, e qui si buttano a ogni casco */
function materiali() {
  const m = [], base = { vertexColors: true };
  m[MAT.MATTE] = new THREE.MeshStandardMaterial({ ...base, roughness: 0.86 });
  m[MAT.PAINT] = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.32, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.06 });
  m[MAT.METAL] = new THREE.MeshStandardMaterial({ ...base, roughness: 0.32, metalness: 0.9 });
  m[MAT.RUBBER] = new THREE.MeshStandardMaterial({ ...base, roughness: 0.95 });
  return m;
}

/** pezzo di superficie curva della visiera: altezze y0-y1 in cubetti, bordi destro e sinistro in funzione dell'altezza (0-1), in radianti */
function lastra(y0, y1, da, a, fuori = 0) {
  const P = [], I = [], NA = 48, NH = 8;
  for (let r = 0; r <= NH; r++) for (let c = 0; c <= NA; c++) {
    const q = r / NH, y = y0 + (y1 - y0) * q, az = da(q) + ((a(q) - da(q)) * c) / NA, sx = Math.sin(az), cz = Math.cos(az);
    const m = (P2) => (W / 2) * misura(P2, y / H) - 0.45 + fuori, d = (A(sx / m(FIANCO)) ** 2.5 + A(cz / m(DAVANTI)) ** 2.5) ** -0.4;
    P.push((d * sx * 2) / W, ((y - H / 2) * 2) / W, (d * cz * 2) / W);
    if (r < NH && c < NA) { const n = r * (NA + 1) + c, s = n + NA + 1; I.push(n, n + 1, s, s, n + 1, s + 1); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  return g;
}
/** visiera trasparente, liscia: a cubetti sembra un blocco pieno. Tinta e riflessi sono due strati, perché un materiale
 *  trasparente sbiadisce anche i suoi riflessi, e sono quelli a farla sembrare lucida */
function visiera(v) {
  const vetro = lastra(8, 13, () => -1.36, () => 1.36), trasparente = { transparent: true, depthWrite: false };
  const striscia = (da, largo) => lastra(8.5, 12.5, (q) => da + q * 0.2, (q) => da + largo + q * 0.2, 0.03);
  const chiaro = () => new THREE.MeshBasicMaterial({ ...trasparente, color: 0xffffff, opacity: 0.2 });
  const strati = [
    [vetro, new THREE.MeshBasicMaterial({ ...trasparente, color: new THREE.Color(VISIERE[v][1]).multiplyScalar(0.38), opacity: 0.91 })],
    [striscia(0.4, 0.2), chiaro()], [striscia(0.67, 0.07), chiaro()],
    [vetro, new THREE.MeshPhysicalMaterial({ ...trasparente, color: 0, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2, blending: THREE.AdditiveBlending })],
  ];
  return strati.map(([g, m], k) => { const o = new THREE.Mesh(g, m); o.renderOrder = k + 1; return o; });
}
export function casco(cfg) {
  const o = new THREE.Group();
  o.add(new THREE.Mesh(meshGrid(griglia(cfg), { scale: 2 / W, origin: [CX + 0.5, H / 2, CZ + 0.5] }), materiali()), ...visiera(cfg.v));
  o.userData.metallo = cfg.f === 2;
  return o;
}
