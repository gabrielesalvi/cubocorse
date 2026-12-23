// Medaglie e coppe in 3D: il tracciato in rilievo segue la pista vera, dislivelli compresi.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const METALLI = { bronzo: [0xd2854c, 0x54290f], argento: [0xeef2f6, 0x4b545f], oro: [0xffc640, 0x7a4c05] };
const metallo = (c, rough, extra = {}) => new THREE.MeshStandardMaterial({ color: c, metalness: 1, roughness: rough, ...extra });
const spigoli = (g, a = 0.55) => toCreasedNormals(g, a);
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';

/** i punti della pista portati in un riquadro largo e alto al massimo 2 (centro 0,0), con la quota in metri da quella minima */
function normalizza(pts, tondo) {
  const X = pts.map((p) => p[0]), Z = pts.map((p) => p[1]), Y = Math.min(...pts.map((p) => p[2]));
  const cx = (Math.min(...X) + Math.max(...X)) / 2, cz = (Math.min(...Z) + Math.max(...Z)) / 2;
  const s = 1 / Math.max(...pts.map(([x, z]) => (tondo ? Math.hypot(x - cx, z - cz) : Math.max(Math.abs(x - cx), Math.abs(z - cz)))));
  let P = pts.map(([x, z, y]) => [(x - cx) * s, -(z - cz) * s, y - Y]);
  // le curve strette arrotondate un poco: a questa scala il nastro si ripiegherebbe su se stesso
  for (let k = 0; k < 3; k++) P = P.map((p, i) => p.map((v, j) => (P.at(i - 1)[j] + 2 * v + P[(i + 1) % P.length][j]) / 4));
  return P;
}

/** nastro in rilievo lungo la pista; posa(u, v, alto) mette il punto sul piano della medaglia o sulla pancia della coppa */
function nastro(P, largo, alto, posa) {
  const n = P.length, pos = [], idx = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    const h = alto + P[i][2] * 0.0006;
    for (const [d, k] of [[1, 0], [0.72, 1], [-0.72, 1], [-1, 0]]) pos.push(...posa(P[i][0] + nx * largo * d, P[i][1] + ny * largo * d, k ? h : -0.01));
    const p = i * 4, q = ((i + 1) % n) * 4;
    for (let k = 0; k < 3; k++) idx.push(p + k, p + k + 1, q + k, q + k, p + k + 1, q + k + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  return spigoli(g, 0.9);
}
/** premio non ancora vinto: solo la sagoma. In miniatura è appena più chiara dello sfondo, a schermo intero più scura */
export const ombra = (fine) => new THREE.MeshBasicMaterial({ color: fine ? 0x090b0e : 0x29303b, side: THREE.DoubleSide, toneMapped: false });

function tela(w, h, disegna) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.textAlign = 'center'; x.textBaseline = 'middle';
  disegna(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function satinata(x, w) { for (let r = w / 2; r > 0; r -= 2) { x.strokeStyle = `rgba(0,0,0,${0.01 + 0.03 * Math.abs(Math.sin(r * 12.9898))})`; x.lineWidth = 1; x.beginPath(); x.arc(w / 2, w / 2, r, 0, 7); x.stroke(); } }
/** scritta ad arco: sopra si legge in senso orario, sotto al contrario, sempre dritta per chi guarda */
function arco(x, w, testo, r, sotto) {
  const L = [...testo], sp = w * 0.006, larg = L.map((c) => x.measureText(c).width + sp), tot = larg.reduce((a, b) => a + b, 0), v = sotto ? -1 : 1;
  let a = (-v * tot) / 2 / r;
  L.forEach((c, i) => { a += (v * larg[i]) / 2 / r; x.save(); x.translate(w / 2, w / 2); x.rotate(a); x.translate(0, sotto ? r : -r); x.fillText(c, 0, 0); x.restore(); a += (v * larg[i]) / 2 / r; });
}
/** scritta che si stringe se non ci sta */
function riga(x, testo, cx, y, px, max, peso = '800 italic') { x.font = `${peso} ${px}px ${FONT}`; const l = x.measureText(testo).width; if (l > max) x.font = `${peso} ${(px * max) / l}px ${FONT}`; x.fillText(testo, cx, y); }
const incisa = (t, c, rough) => metallo(c, rough, { map: t, bumpMap: t, bumpScale: 3 });

/** dati: { pista, pts, tipo: bronzo|argento|oro|vuoto, retro: [tempo, chi, data] } */
export function medaglia({ pista, pts, tipo, retro }, fine = false) {
  const vuota = tipo === 'vuoto', [chiaro, scuro] = METALLI[tipo] || [], g = new THREE.Group(), T = fine ? 1024 : 384;
  const lucido = vuota ? ombra(fine) : metallo(chiaro, 0.2);
  const f = [[0, 0.045], [0.8, 0.045], [0.825, 0.095], [0.93, 0.1], [0.985, 0.07], [1, 0.03]];
  const profilo = [...f, ...f.slice().reverse().map(([r, z]) => [r, -z])].map(([r, z]) => new THREE.Vector2(r, z)).reverse();
  g.add(new THREE.Mesh(spigoli(new THREE.LatheGeometry(profilo, fine ? 128 : 64).rotateX(-Math.PI / 2), 0.45), lucido));
  if (vuota) return g;
  const faccia = (t, dietro) => { const m = new THREE.Mesh(new THREE.CircleGeometry(0.8, 64), incisa(t, dietro ? chiaro : scuro, dietro ? 0.38 : 0.46)); m.position.z = dietro ? -0.047 : 0.047; if (dietro) m.rotation.y = Math.PI; g.add(m); };
  faccia(tela(T, T, (x, w) => { satinata(x, w); x.fillStyle = '#0c0c0c'; x.font = `800 ${w * 0.075}px ${FONT}`; arco(x, w, pista.toUpperCase(), w * 0.443); x.font = `800 ${w * 0.052}px ${FONT}`; arco(x, w, 'TIME TRIAL', w * 0.452, true); }));
  faccia(tela(T, T, (x, w) => {
    satinata(x, w); x.fillStyle = '#141414'; x.strokeStyle = '#141414'; x.lineWidth = w * 0.006;
    riga(x, pista, w / 2, w * 0.2, w * 0.075, w * 0.5); riga(x, retro[0], w / 2, w * 0.4, w * 0.23, w * 0.8);
    x.beginPath(); x.moveTo(w * 0.22, w * 0.535); x.lineTo(w * 0.78, w * 0.535); x.stroke();
    riga(x, retro[1], w / 2, w * 0.63, w * 0.1, w * 0.76); riga(x, retro[2], w / 2, w * 0.76, w * 0.075, w * 0.6, '600');
  }), true);
  const P = normalizza(pts, true).map(([x, y, h]) => [x * 0.62, y * 0.62, h]), posa = (x, y, h) => [x, y, 0.047 + h], largo = fine ? 0.032 : 0.048;
  g.add(new THREE.Mesh(nastro(P, largo, 0.04, posa), metallo(chiaro, 0.13)));
  g.userData.metallo = true;
  return g;
}

const BUSTO = [[0.13, -0.42], [0.2, -0.36], [0.33, -0.27], [0.43, -0.12], [0.48, 0.08], [0.505, 0.3], [0.525, 0.55], [0.56, 0.72], [0.6, 0.8]];
const PANCIA = new THREE.SplineCurve(BUSTO.map(([r, y]) => new THREE.Vector2(r, y))).getPoints(48).map((p) => [p.x, p.y]);
const raggioA = (y) => { for (let i = 1; i < PANCIA.length; i++) if (y <= PANCIA[i][1]) { const [a, b] = [PANCIA[i - 1], PANCIA[i]], k = (y - a[1]) / (b[1] - a[1]); return a[0] + (b[0] - a[0]) * k; } return PANCIA.at(-1)[0]; };

/** coppa delle gare: { pista, pts, tipo, fronte: [riga, riga], retro: [tempo, chi, data] | null } */
export function coppa({ pista, pts, tipo, fronte, retro }, fine = false) {
  const vuota = tipo === 'vuoto', [chiaro, scuro] = METALLI[tipo] || [], g = new THREE.Group(), buio = vuota ? ombra(fine) : null;
  const lucido = buio || metallo(chiaro, 0.17, { side: THREE.DoubleSide }), satin = buio || metallo(scuro, 0.4);
  const giro = (p, m) => g.add(new THREE.Mesh(spigoli(new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), fine ? 96 : 48), 0.5), m));
  // la pancia è satinata e più scura, così la pista lucida si stacca; bordo, piede e manici lucidi
  giro(PANCIA.filter(([, y]) => y < -0.1), lucido); giro(PANCIA.filter(([, y]) => y > -0.13 && y < 0.735), satin);
  giro([[0.56, 0.72], [0.615, 0.8], [0.625, 0.83], [0.6, 0.845], [0.575, 0.82], [0.53, 0.7], [0.47, 0.1], [0.3, -0.24], [0, -0.3]], lucido);
  giro([[0.445, -0.12], [0.465, -0.105], [0.455, -0.08]], lucido);
  giro([[0.34, -0.68], [0.34, -0.655], [0.24, -0.62], [0.12, -0.56], [0.095, -0.5], [0.15, -0.465], [0.15, -0.44], [0.12, -0.41]], lucido);
  for (const s of [1, -1]) {
    const c = new THREE.CatmullRomCurve3([[0.5, 0.57], [0.7, 0.67], [0.86, 0.55], [0.84, 0.28], [0.66, 0.05], [0.4, -0.12]].map(([x, y]) => new THREE.Vector3(x * s, y, 0)));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(c, 40, 0.036, 12), lucido));
  }
  const nero = buio || new THREE.MeshPhysicalMaterial({ color: 0x111317, roughness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.15 });
  const zoccolo = (l, h, y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(l, h, l), nero); m.position.y = y; g.add(m); };
  zoccolo(0.76, 0.3, -0.83); zoccolo(0.86, 0.07, -1.0);
  const centra = () => { const dentro = new THREE.Group(); dentro.add(...g.children.slice()); dentro.position.y = 0.09; g.add(dentro); g.userData.metallo = true; return g; };
  if (vuota) return centra();
  const targa = (righe, dietro) => {
    const t = tela(fine ? 1024 : 256, fine ? 384 : 96, (x, w, h) => { x.fillStyle = '#141414'; const n = righe.length; righe.forEach((r, i) => riga(x, r, w / 2, (h * (i + 0.5 + 0.12 * (n > 2 ? 0 : 1 - 2 * i))) / n, h * (n > 2 ? (i ? 0.25 : 0.36) : 0.36), w * 0.92, i ? '600' : '800 italic')); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.2325), incisa(t, chiaro, 0.35)); m.position.set(0, -0.83, dietro ? -0.382 : 0.382); if (dietro) m.rotation.y = Math.PI; g.add(m);
  };
  targa([pista, ...fronte]); targa(retro, true);
  const P = normalizza(pts, false).map(([x, y, h]) => [x * 0.33, y * 0.33 + 0.29, h]);
  const posa = (u, v, h) => { const r = raggioA(v) + h + 0.002, a = u / 0.5; return [Math.sin(a) * r, v, Math.cos(a) * r]; };
  g.add(new THREE.Mesh(nastro(P, fine ? 0.018 : 0.027, 0.022, posa), lucido));
  return centra();
}
