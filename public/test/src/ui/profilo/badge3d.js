// Badge in 3D: spille di metallo smaltato, ognuna con la sua sagoma. Si disegnano per contorni, in un riquadro da -1 a 1.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const T = Math.PI * 2;
const cerchio = (cx, cy, r, n = 56) => Array.from({ length: n }, (_, i) => [cx + Math.cos((i / n) * T) * r, cy + Math.sin((i / n) * T) * r]);
/** rettangolo con gli angoli tondi, dal centro */
function rett(cx, cy, l, h, r = 0.04) {
  const P = [];
  [[1, 1], [-1, 1], [-1, -1], [1, -1]].forEach(([a, b], q) => { for (let i = 0; i <= 6; i++) { const t = ((q + i / 6) * T) / 4; P.push([cx + a * (l / 2 - r) + Math.cos(t) * r, cy + b * (h / 2 - r) + Math.sin(t) * r]); } });
  return P;
}
const stella = (cx, cy, r) => Array.from({ length: 10 }, (_, i) => { const a = T / 4 + (i / 10) * T, k = i % 2 ? r * 0.45 : r; return [cx + Math.cos(a) * k, cy + Math.sin(a) * k]; });
const sposta = (P, dx, dy, s = 1) => P.map(([x, y]) => [x * s + dx, y * s + dy]);
const curva = (P, n = 64) => new THREE.CatmullRomCurve3(P.map(([x, y]) => new THREE.Vector3(x, y, 0)), true, 'catmullrom', 0.5).getPoints(n).slice(0, -1).map((p) => [p.x, p.y]);
const area = (P) => P.reduce((s, [x, y], i) => { const [u, v] = P[(i + 1) % P.length]; return s + x * v - u * y; }, 0);
/** contorno allargato (d > 0) o ristretto (d < 0) dello stesso bordo tutt'intorno */
function bordo(P, d) {
  const s = Math.sign(area(P)), n = P.length;
  return P.map(([x, y], i) => {
    const [a, b] = [P[(i - 1 + n) % n], P[(i + 1) % n]], u = [x - a[0], y - a[1]], v = [b[0] - x, b[1] - y], lu = Math.hypot(...u) || 1, lv = Math.hypot(...v) || 1;
    const n1 = [u[1] / lu, -u[0] / lu], n2 = [v[1] / lv, -v[0] / lv], k = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [x + ((n1[0] + n2[0]) / k) * d * s, y + ((n1[1] + n2[1]) / k) * d * s];
  });
}
/** la parte di P dentro un contorno convesso */
function dentro(P, C) {
  const s = Math.sign(area(C));
  C.forEach((a, i) => {
    const b = C[(i + 1) % C.length], lato = (p) => s * ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])), Q = [];
    P.forEach((p, j) => { const q = P[(j + 1) % P.length], dp = lato(p), dq = lato(q); if (dp >= 0) Q.push(p); if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) { const t = dp / (dp - dq); Q.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
    P = Q;
  });
  return P;
}
/** striscia larga l lungo una linea aperta */
function linea(P, l) {
  const lati = P.map(([x, y], i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [x, y, (-(b[1] - a[1]) / h) * l / 2, ((b[0] - a[0]) / h) * l / 2]; });
  return [...lati.map(([x, y, u, v]) => [x + u, y + v]), ...lati.reverse().map(([x, y, u, v]) => [x - u, y - v])];
}
const arco = (cx, cy, rx, ry, a, b, n = 28) => Array.from({ length: n + 1 }, (_, i) => { const t = a + ((b - a) * i) / n; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
const goccia = (cx, cy, r) => [[cx + r * 0.75, cy + r * 2.1], ...arco(cx, cy, r, r, T * 0.36, T * 1.03, 30)];

// ORO segna le parti in metallo: prendono il colore del livello, bronzo, argento o oro
const ORO = 'oro', NERO = 0x14171c, BIANCO = 0xf2f1ea, ROSSO = 0xc4121f, BLU = 0x0b49b0, CIELO = 0x2f9fe0, VERDE = 0x0f8a46, GIALLO = 0xf7b500;
/** base di metallo che sporge intorno allo smalto; z = quanto è in alto lo strato */
const spilla = (P, colore, z = 0, orlo = 0.055) => [[bordo(P, orlo), ORO, z, 0.12], [P, colore, z + 0.1, 0.045]];

function bandiera() {
  const f = (u, v) => [-0.62 + 1.5 * u, 0.82 - 1.02 * v + 0.13 * Math.sin(u * T * 0.95) + 0.06 * u], giro = [], F = [];
  for (let i = 0; i < 24; i++) giro.push(f(1 - i / 24, 0)); for (let i = 0; i < 4; i++) giro.push(f(0, i / 4)); for (let i = 0; i < 24; i++) giro.push(f(i / 24, 1)); for (let i = 0; i < 4; i++) giro.push(f(1, 1 - i / 4));
  F.push([bordo(giro, 0.055), ORO, 0, 0.12], [rett(-0.7, -0.02, 0.13, 1.92, 0.06), ORO, -0.03, 0.2], [cerchio(-0.7, 0.94, 0.115), ORO, -0.04, 0.22]);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const lato = (a, b, c, d) => Array.from({ length: 5 }, (_, k) => f((a + ((c - a) * k) / 5) / 6, (b + ((d - b) * k) / 5) / 4)); F.push([bordo([...lato(i, j, i + 1, j), ...lato(i + 1, j, i + 1, j + 1), ...lato(i + 1, j + 1, i, j + 1), ...lato(i, j + 1, i, j)], -0.008), (i + j) % 2 ? NERO : BIANCO, 0.1, 0.045]); }
  return F;
}
function strada() {
  const scudo = [...arco(0, 0.12, 0.8, 1.02, -0.02 * T, -0.24 * T, 20).map(([x, y]) => [x, y]), ...arco(0, 0.12, 0.8, 1.02, -0.26 * T, -0.48 * T, 20), [-0.8, 0.72], ...arco(0, 0.72, 0.8, 0.16, T / 2, 0, 20)];
  const C = scudo, z = 0.1, h = 0.04, dentroScudo = (P) => dentro(P, C), monti = [[-1, 0.12], [-0.62, 0.4], [-0.4, 0.24], [-0.1, 0.5], [0.24, 0.2], [0.5, 0.42], [1, 0.1], [1, 0], [-1, 0]];
  const trave = (y, l) => { const w = (k) => 0.05 + ((0.1 - k) / 1.05) * 0.4; return [[-w(y) * 0.13, y], [w(y) * 0.13, y], [w(y - l) * 0.13, y - l], [-w(y - l) * 0.13, y - l]]; };
  return [[bordo(scudo, 0.06), ORO, 0, 0.12], [dentroScudo([[-1, 0.06], [1, 0.06], [1, 1], [-1, 1]]), 0xf0641e, z, h], [cerchio(0.28, 0.42, 0.2), GIALLO, z + 0.01, h], [dentroScudo(monti), 0x5a2468, z + 0.02, h], [dentroScudo([[-1, -1], [1, -1], [1, 0.1], [-1, 0.1]]), VERDE, z + 0.03, h],
    [dentroScudo([[-0.05, 0.1], [0.05, 0.1], [0.45, -0.95], [-0.45, -0.95]]), 0x23272e, z + 0.045, h], ...[[0.02, 0.09], [-0.14, 0.14], [-0.37, 0.2], [-0.67, 0.2]].map(([y, l]) => [trave(y, l), BIANCO, z + 0.06, h])];
}
function garage() {
  const corpo = curva([[-0.98, -0.2], [-0.97, 0.06], [-0.6, 0.15], [-0.28, 0.4], [0.18, 0.42], [0.52, 0.2], [0.98, 0.17], [1.0, -0.02], [0.96, -0.2], [0, -0.23]], 90), vetro = [[-0.42, 0.17], [-0.21, 0.34], [0.13, 0.35], [0.38, 0.18]];
  return [[0.1, 0.55, CIELO], [0, 0.03, GIALLO], [-0.1, -0.5, ROSSO]].flatMap(([dx, dy, c], i) => { const s = 0.84, z = i * 0.13, q = (P) => sposta(P, dx, dy, s);
    return [...spilla(q(corpo), c, z, 0.05), [q(vetro), 0x1b2a3c, z + 0.12, 0.045], ...[-0.56, 0.6].flatMap((x) => [[q(cerchio(x, -0.18, 0.25)), ORO, z + 0.02, 0.15], [q(cerchio(x, -0.18, 0.2)), NERO, z + 0.14, 0.045], [q(cerchio(x, -0.18, 0.09)), ORO, z + 0.15, 0.05]])]; });
}
function puliti() {
  const F = [...spilla(cerchio(0, 0, 0.9, 80), VERDE), [cerchio(0, 0, 0.8, 80), 0x23272e, 0.11, 0.045], [cerchio(0, 0, 0.5, 64), 0x0c6b37, 0.12, 0.05]];
  for (let i = 0; i < 16; i++) F.push([linea(arco(0, 0, 0.65, 0.65, (i / 16) * T, ((i + 0.5) / 16) * T, 4), 0.05), BIANCO, 0.125, 0.045]);
  const v = [[-0.5, 0.06], [-0.13, -0.33], [0.62, 0.55]]; F.push([bordo(linea(v, 0.24), 0.05), ORO, 0.13, 0.1], [linea(v, 0.24), BIANCO, 0.21, 0.045]);
  return F;
}
function pioggia() {
  const nuvola = [[-0.48, 0.3, 0.33], [-0.06, 0.52, 0.43], [0.44, 0.34, 0.36]], F = [];
  for (const [x, y, r] of [[-0.6, -0.42, 0.17], [-0.08, -0.62, 0.21], [0.42, -0.42, 0.17]]) F.push(...spilla(goccia(x, y, r), CIELO, 0, 0.05), [cerchio(x - r * 0.35, y - r * 0.05, r * 0.24, 20), BIANCO, 0.115, 0.04]);
  // contorno unico della nuvola: per ogni direzione dal centro, il punto più lontano fra i tondi e la base
  const [cx, cy] = [0, 0.3], tonda = Array.from({ length: 120 }, (_, i) => {
    const u = Math.cos((i / 120) * T), v = Math.sin((i / 120) * T);
    let l = Math.min(0.62 / Math.max(1e-6, Math.abs(u)), v < 0 ? 0.33 / -v : 0);
    for (const [x, y, r] of nuvola) { const b = (x - cx) * u + (y - cy) * v, k = b * b - (x - cx) ** 2 - (y - cy) ** 2 + r * r; if (k > 0) l = Math.max(l, b + Math.sqrt(k)); }
    return [cx + u * l, cy + v * l];
  });
  F.push([bordo(tonda, 0.055), ORO, 0.1, 0.12], [tonda, 0xdfe6ee, 0.2, 0.045]);
  return F;
}
function mondo() {
  const F = [...spilla(cerchio(0, 0.05, 0.86, 80), BLU)], g = (P) => F.push([linea(P, 0.036), ORO, 0.11, 0.055]);
  for (const rx of [0.32, 0.65]) { g(arco(0, 0.05, rx, 0.86, -T / 4, T / 4, 32)); g(arco(0, 0.05, rx, 0.86, T / 4, (3 * T) / 4, 32)); }
  g([[0, -0.8], [0, 0.9]]); for (const y of [-0.42, 0, 0.42]) { const l = Math.sqrt(0.86 ** 2 - y * y); g([[-l, y + 0.05], [l, y + 0.05]]); }
  const spillo = [[0.3, -0.62], ...arco(0.3, 0.1, 0.33, 0.33, -T * 0.07, T * 0.57, 34)];
  F.push(...spilla(spillo, ROSSO, 0.13, 0.05), [cerchio(0.3, 0.1, 0.13, 32), BIANCO, 0.24, 0.05]);
  return F;
}
function settimana() {
  const F = [...spilla(rett(0, -0.06, 1.56, 1.6, 0.16), BIANCO), [dentro(rett(0, -0.06, 1.56, 1.6, 0.16), [[-1, 0.32], [1, 0.32], [1, 1], [-1, 1]]), ROSSO, 0.115, 0.045], [rett(0, 0.32, 1.58, 0.045, 0.01), ORO, 0.11, 0.06]];
  for (const x of [-0.4, 0.4]) F.push([rett(x, 0.76, 0.17, 0.42, 0.08), ORO, 0.05, 0.2]);
  for (let i = 0; i < 7; i++) { const x = i < 4 ? -0.54 + i * 0.36 : -0.36 + (i - 4) * 0.36, y = i < 4 ? 0.02 : -0.44; F.push([rett(x, y, 0.29, 0.34, 0.05), ORO, 0.11, 0.05], [rett(x, y, 0.23, 0.28, 0.035), i === 6 ? ROSSO : BLU, 0.125, 0.045]); }
  return F;
}
function luna() {
  const falce = [...arco(-0.06, 0, 0.88, 0.88, T * 0.13, T * 0.87, 60), ...arco(0.3, 0, 0.68, 0.68, T * 0.8, T * 0.2, 44)];
  const F = [...spilla(falce, 0xf6d56a), ...[[-0.62, 0.22, 0.09], [-0.55, -0.3, 0.13], [-0.2, -0.68, 0.07]].map(([x, y, r]) => [cerchio(x, y, r, 28), 0xd9a92e, 0.11, 0.045])];
  F.push([linea([[-0.42, 0.04], [0.3, 0.04]], 0.07), ORO, 0, 0.1], ...spilla(stella(0.32, 0.04, 0.44), 0x4b2fae, 0.04, 0.05));
  return F;
}
function volante() {
  const fuori = [...arco(0, 0, 0.92, 0.92, -T * 0.155, T * 0.655, 70)], foro = [...arco(0, 0, 0.64, 0.64, -T * 0.13, T * 0.63, 60)];
  const F = [[bordo(fuori, 0.05), ORO, 0, 0.12, [bordo(foro, -0.05)]], [fuori, NERO, 0.1, 0.06, [foro]], [linea(arco(0, 0, 0.78, 0.78, T * 0.225, T * 0.275, 10), 0.28), ROSSO, 0.12, 0.05]];
  const mozzo = curva([[-0.7, 0.16], [0, 0.22], [0.7, 0.16], [0.72, -0.06], [0.3, -0.2], [0.24, -0.6], [-0.24, -0.6], [-0.3, -0.2], [-0.72, -0.06]], 80);
  F.push([bordo(mozzo, 0.04), ORO, 0.03, 0.16], [mozzo, 0x2c323b, 0.17, 0.045], [cerchio(0, 0, 0.17, 36), ORO, 0.18, 0.07], [cerchio(0, 0, 0.12, 36), GIALLO, 0.22, 0.045]);
  for (const [x, y, c] of [[-0.44, 0.06, ROSSO], [0.44, 0.06, VERDE], [-0.12, -0.42, CIELO], [0.12, -0.42, BIANCO]]) F.push([cerchio(x, y, 0.085, 24), c, 0.19, 0.06]);
  return F;
}
function gemma() {
  const A = [-0.55, 0.68], B = [0.55, 0.68], Cc = [0.96, 0.2], D = [0, -0.88], E = [-0.96, 0.2], a = [-0.42, 0.2], b = [0.42, 0.2], m = [0, 0.68];
  const facce = [[[A, a, E], 0x6fd0f2], [[A, m, a], 0xc9f1fb], [[m, b, a], 0x43b4e6], [[m, B, b], 0xa3e4f7], [[B, Cc, b], 0x3aa3dc], [[E, a, D], 0x2f8fd4], [[a, b, D], 0x8bdcf5], [[b, Cc, D], 0x1766b0]];
  return [[bordo([A, B, Cc, D, E].reverse(), 0.07), ORO, 0, 0.12], ...facce.map(([P, c]) => [bordo(P, -0.02), c, 0.1, 0.07])];
}
const DISEGNI = { gara: bandiera, km: strada, auto: garage, puliti, pioggia, mondo, fila: settimana, notte: luna, comandi: volante, macchia: gemma };

/** modello della spilla (smalti scuriti: la luce da vetrina è regolata sul metallo e li sbiadirebbe); `ombra` = materiale unico per quelle non ancora vinte, `metallo` = colore del livello */
export function spillaDi(id, fine = false, ombra = null, metallo = 0xffc64a) {
  const g = new THREE.Group(), mat = new Map([[ORO, new THREE.MeshStandardMaterial({ color: metallo, metalness: 1, roughness: 0.22 })]]);
  const materiale = (c) => { if (!mat.has(c)) mat.set(c, new THREE.MeshPhysicalMaterial({ color: new THREE.Color(c).multiplyScalar(c === BIANCO ? 0.8 : 0.5), roughness: 0.5, clearcoat: 0.6, clearcoatRoughness: 0.06 })); return mat.get(c); };
  for (const [P, c, z, h, buchi] of DISEGNI[id]()) {
    const s = new THREE.Shape(P.map((p) => new THREE.Vector2(...p))), b = Math.min(0.02, h / 3);
    for (const f of buchi || []) s.holes.push(new THREE.Path(f.map((p) => new THREE.Vector2(...p))));
    const geo = new THREE.ExtrudeGeometry(s, { depth: h - 2 * b, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: fine ? 3 : 1 });
    const m = new THREE.Mesh(ombra ? geo : toCreasedNormals(geo, 0.6), ombra || materiale(c)); m.position.z = z + b - 0.1; g.add(m);
  }
  g.userData.metallo = true;
  return g;
}
