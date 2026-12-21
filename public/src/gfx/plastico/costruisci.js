// Plastico della pagina dei record: la mappa vera della pista (plastico/mappa.js) su un'isola volante. Il terreno è una
// lastra con la quota vera, dipinta come una carta (strade, prati, campi, parcheggi, vie di fuga, corsia box); sopra la
// pista in 3D, esatta e alla sua larghezza, coi cordoli e il traguardo; poi edifici, tribune, barriere e alberi dove sono.
// Sotto, colonne di terra a cubetti. Tutto si posa cadendo dall'alto (cubetti.js conCaduta): prima la lastra dal centro,
// poi la pista nel senso di marcia dal traguardo, poi il resto.
// Misure di scena: il lato lungo dell'isola vale 100; le quote sono un po' esagerate (kE), sennò in un plastico così
// grande le salite non si vedono.
import * as THREE from 'three';
import { conCaduta } from '../cubetti.js';
import { mulberry32 } from '../../sim/race.js';

// i colori del suolo del gioco sul plastico: un po' più scuri (sotto il sole del palco il lastricato di Porto è bianco)
const SUOLO_LUCE = 0.86;
/** i biomi del gioco sulla carta (una cella un pixel, a blocchi come le colonne del terreno) e i filari delle vigne */
function suolo(g, S, rnd) {
  const cv = document.createElement('canvas'); cv.width = S.W; cv.height = S.H;
  const c = cv.getContext('2d'), img = c.createImageData(S.W, S.H);
  for (let q = 0; q < S.bioma.length; q++) {
    const b = S.bioma[q], col = S.colori[b], j = (0.95 + rnd() * 0.1) * SUOLO_LUCE;
    if (!col) continue;   // fuori dal terreno del gioco: resta il prato del tema
    img.data.set([col[0] * j, col[1] * j, col[2] * j, 255], q * 4);
  }
  c.putImageData(img, 0, 0);
  g.imageSmoothingEnabled = false;
  g.drawImage(cv, S.x0, S.z0, S.W * S.R, S.H * S.R);
  // vigne (bioma 2): nel gioco filari da 6 m girati di 0,6 rad, uno ogni due colonne; qui due filari per cella
  const dx = Math.cos(0.6) * 3, dz = -Math.sin(0.6) * 3, px = -dz / 3, pz = dx / 3;
  g.strokeStyle = '#4e6b2b'; g.lineWidth = 1.1; g.beginPath();
  for (let j = 0; j < S.H; j++) for (let i = 0; i < S.W; i++) {
    if (S.bioma[j * S.W + i] !== 2) continue;
    const x = S.x0 + (i + 0.5) * S.R, z = S.z0 + (j + 0.5) * S.R;
    for (const o of [-1.5, 1.5]) { g.moveTo(x - dx + px * o, z - dz + pz * o); g.lineTo(x + dx + px * o, z + dz + pz * o); }
  }
  g.stroke();
}

const TEMI = {
  monza: { prato: '#5f9443', terra: 0x6b4a2f, chiome: [0x2f6e2f, 0x3d8a35, 0x4f9a3a], pini: false },
  spa: { prato: '#548e40', terra: 0x5a4634, chiome: [0x24552c, 0x2c6234, 0x386f36], pini: true },
  colline: { prato: '#7aa94f', terra: 0x7a5535, chiome: [0x3d6e2a, 0x4f7f30, 0x2f5f2a], pini: false },
  porto: { prato: '#94ab5e', terra: 0x8a6a45, chiome: [0x2f5a2c, 0x3a6a30], pini: true },
  citta: { prato: '#7f9a5c', terra: 0x5f5448, chiome: [0x3f7a35, 0x4c8a3c, 0x5a9a42], pini: false, stretti: true },
};
// colori della carta, e l'ordine in cui si dipingono (dopo copre prima)
const CARTA = [
  ['bosco', '#3f6c34'], ['campo', '#bdbd76'], ['verde', '#7aab58'], ['parcheggio', '#9c9ea2'], ['strada', '#5f626a'], ['pavimento', '#b5ab9a'],
  ['marciapiede', '#c7c3b9'], ['anello', '#bdb8ac'], ['erbafuga', '#73b155'], ['ghiaia', '#dccb9c'], ['fuga', '#7b8494'], ['box', '#4c5058'],
  ['pista', '#3b3e45'], ['linea', '#f1f1ee'],
];
const EDIFICI = {
  residenziale: [0xe4d8c4, 0xb8654f], industriale: [0xc9cdd2, 0x9aa1a8], commerciale: [0xdad5cc, 0x8c9096], agricolo: [0xd9c9a8, 0x9a6a48],
  scuola: [0xe8cfa6, 0xa65d45], sport: [0xd5dbe0, 0x7a8a99], culto: [0xece0c4, 0x9c5238], box: [0xeeeeee, 0xc2302b], altro: [0xd4cbbd, 0x8e877d],
};
const BARRIERE = { muro: 0xc9cdd3, guardrail: 0x9aa2aa, pneumatici: 0x26272a, assorbitore: 0x2f62c8 };
const SEDILI = [0xc94b3c, 0x2f6fb3, 0xe0b33a, 0xcfd3d8];

function rumore(seme) {
  const h = (i, j) => { let k = Math.imul(i, 374761393) + Math.imul(j, 668265263) + seme; k = Math.imul(k ^ (k >>> 13), 1274126177); return ((k ^ (k >>> 16)) >>> 0) / 4294967296; };
  return (x, z) => {
    const i = Math.floor(x), j = Math.floor(z), fx = x - i, fz = z - j, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
    const a = h(i, j) + (h(i + 1, j) - h(i, j)) * sx, b = h(i, j + 1) + (h(i + 1, j + 1) - h(i, j + 1)) * sx;
    return a + (b - a) * sz;
  };
}

/** geometria da array: posizioni, normali, colori (0-1), ritardi; indici opzionali */
function geometria(G) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3));
  if (G.nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(G.nor, 3));
  if (G.col?.length) g.setAttribute('color', new THREE.Float32BufferAttribute(G.col, 3));
  if (G.uv?.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(G.uv, 2));
  g.setAttribute('aRitardo', new THREE.Float32BufferAttribute(G.rit, 1));
  if (G.idx) g.setIndex(G.idx);
  if (!G.nor) g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
const nuovaG = (uv = false) => ({ pos: [], nor: [], col: [], rit: [], ...(uv ? { uv: [] } : {}), idx: [] });

/** scala e riferimenti: estensione dell'isola (la pista più un margine), metri → scena */
function misure(M) {
  const A = M.asse;
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, y0 = Infinity, y1 = -Infinity, ys = 0;
  for (let i = 0; i < A.n; i++) {
    const w = Math.max(A.wl[i], A.wr[i]);
    x0 = Math.min(x0, A.x[i] - w); x1 = Math.max(x1, A.x[i] + w); z0 = Math.min(z0, A.z[i] - w); z1 = Math.max(z1, A.z[i] + w);
    y0 = Math.min(y0, A.y[i]); y1 = Math.max(y1, A.y[i]); ys += A.y[i];
  }
  const marg = Math.min(380, Math.max(110, Math.max(x1 - x0, z1 - z0) * 0.13));
  x0 -= marg; x1 += marg; z0 -= marg; z1 += marg;
  const W = x1 - x0, H = z1 - z0, S = 100 / Math.max(W, H), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const kE = Math.min(2.2, Math.max(1.2, 4.5 / Math.max(0.01, (y1 - y0) * S))), kB = Math.min(kE, 1.7);
  const U = { x0, x1, z0, z1, W, H, S, cx, cz, kE, kB, ymin: y0 };
  U.X = (x) => (x - cx) * S; U.Z = (z) => (z - cz) * S; U.Y = (y) => 2 + (y - y0) * S * kE;
  U.ym = U.Y(ys / A.n);
  return U;
}

/** indice spaziale dei campioni dell'asse: campione più vicino a (x, z) */
function indiceAsse(A) {
  const C = 25, celle = new Map(), key = (i, j) => i * 100003 + j;
  for (let i = 0; i < A.n; i++) { const k = key(Math.floor(A.x[i] / C), Math.floor(A.z[i] / C)); if (!celle.has(k)) celle.set(k, []); celle.get(k).push(i); }
  return (x, z) => {
    const ci = Math.floor(x / C), cj = Math.floor(z / C);
    let best = -1, bd = Infinity;
    for (let r = 1; r <= 6 && best < 0; r += 2) {
      for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) for (const i of celle.get(key(ci + a, cj + b)) || []) {
        const d = (A.x[i] - x) ** 2 + (A.z[i] - z) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
    }
    return best < 0 ? 0 : best;
  };
}

/** griglia della lastra: quote ai vertici (con la pista sempre sopra il terreno), celle dentro l'isola, distanza dal bordo */
function lastra(M, U, telefono, ru) {
  const A = M.asse, NC = telefono ? 110 : 160, cella = Math.max(U.W, U.H) / NC;
  const nx = Math.ceil(U.W / cella), nz = Math.ceil(U.H / cella), hv = new Float32Array((nx + 1) * (nz + 1));
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const h = M.quota(U.x0 + i * cella, U.z0 + j * cella);
    hv[j * (nx + 1) + i] = Number.isFinite(h) ? h : U.ymin - 1;
  }
  // il terreno si posa sotto la pista: fino a una cella dal bordo sta alla quota della pista (appena sotto), poi si
  // raccorda in un'altra cella e mezza alla quota sua. Così il nastro d'asfalto combacia, senza fossi né gradini
  // (i tratti in ponte no: lì il terreno resta il suo)
  const dist = new Float32Array(hv.length).fill(Infinity), quotaP = new Float32Array(hv.length);
  for (let k = 0; k < A.n; k++) {
    if (A.sopra[k]) continue;
    const w = Math.max(A.wl[k], A.wr[k]), r = w + cella * 2.5, i0 = Math.floor((A.x[k] - r - U.x0) / cella), i1 = Math.ceil((A.x[k] + r - U.x0) / cella);
    const j0 = Math.floor((A.z[k] - r - U.z0) / cella), j1 = Math.ceil((A.z[k] + r - U.z0) / cella);
    for (let j = Math.max(0, j0); j <= Math.min(nz, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(nx, i1); i++) {
      const q = j * (nx + 1) + i, d = Math.hypot(U.x0 + i * cella - A.x[k], U.z0 + j * cella - A.z[k]) - w;
      if (d < dist[q]) { dist[q] = d; quotaP[q] = A.y[k] - 0.08; }
    }
  }
  for (let q = 0; q < hv.length; q++) {
    if (!(dist[q] < cella * 2.5)) continue;
    const t = Math.min(1, Math.max(0, (dist[q] - cella) / (cella * 1.5))), u = t * t * (3 - 2 * t);
    hv[q] = quotaP[q] + (hv[q] - quotaP[q]) * u;
  }
  // le celle sono grandi (30-50 m): nelle conche la quota interpolata salirebbe sopra l'asfalto. Al centro e sui due
  // bordi di ogni campione, se il terreno sta sopra la pista, la cella si abbassa quanto serve
  const hx = (x, z) => { const fx = (x - U.x0) / cella, fz = (z - U.z0) / cella, i = Math.min(nx - 1, Math.max(0, Math.floor(fx))), j = Math.min(nz - 1, Math.max(0, Math.floor(fz))); return [i, j, fx - i, fz - j]; };
  for (let giro = 0; giro < 2; giro++) for (let k = 0; k < A.n; k++) {
    if (A.sopra[k]) continue;
    for (const d of [0, -A.wl[k], A.wr[k]]) {
      const [i, j, a, b] = hx(A.x[k] + A.nx[k] * d, A.z[k] + A.nz[k] * d), q0 = j * (nx + 1) + i, q = [q0, q0 + 1, q0 + nx + 1, q0 + nx + 2];
      const h = hv[q[0]] * (1 - a) * (1 - b) + hv[q[1]] * a * (1 - b) + hv[q[2]] * (1 - a) * b + hv[q[3]] * a * b, sopra = h - (A.y[k] - 0.1);
      if (sopra > 0) for (const v of q) hv[v] -= sopra;
    }
  }
  // isola: rettangolo coi lati frastagliati e gli spigoli arrotondati
  const rr = Math.min(U.W, U.H) * 0.2, dentro = new Uint8Array(nx * nz), e = new Int16Array(nx * nz).fill(999);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const px = Math.abs(U.x0 + (i + 0.5) * cella - U.cx) - (U.W / 2 - rr), pz = Math.abs(U.z0 + (j + 0.5) * cella - U.cz) - (U.H / 2 - rr);
    const sd = Math.hypot(Math.max(px, 0), Math.max(pz, 0)) + Math.min(Math.max(px, pz), 0) - rr;
    dentro[j * nx + i] = sd < -cella * 0.6 + (ru(i * 0.13, j * 0.13) - 0.5) * cella * 7 ? 1 : 0;
  }
  let onda = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!dentro[j * nx + i]) continue;
    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const p = i + a, q = j + b; return p < 0 || q < 0 || p >= nx || q >= nz || !dentro[q * nx + p]; })) { e[j * nx + i] = 0; onda.push([i, j]); }
  }
  while (onda.length) {
    const nuova = [];
    for (const [i, j] of onda) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const p = i + a, q = j + b;
      if (p >= 0 && q >= 0 && p < nx && q < nz && dentro[q * nx + p] && e[q * nx + p] > e[j * nx + i] + 1) { e[q * nx + p] = e[j * nx + i] + 1; nuova.push([p, q]); }
    }
    onda = nuova;
  }
  return { cella, nx, nz, hv, dentro, e, h: (i, j) => hv[j * (nx + 1) + i], in: (x, z) => { const i = Math.floor((x - U.x0) / cella), j = Math.floor((z - U.z0) / cella); return i >= 0 && j >= 0 && i < nx && j < nz && !!dentro[j * nx + i]; } };
}

/** la carta dipinta sulla lastra */
function carta(M, U, telefono, rnd) {
  const T = TEMI[M.tema] || TEMI.citta, A = M.asse, TW = telefono ? 1024 : 2048;
  const cw = U.W >= U.H ? TW : Math.round((TW * U.W) / U.H), ch = U.H >= U.W ? TW : Math.round((TW * U.H) / U.W);
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d'), sx = cw / U.W, sz = ch / U.H;
  // fuori dal terreno del gioco il prato del suo bioma più comune (l'erba), se no quello del tema
  const erba = M.suolo?.colori[M.id === 'porto' ? 3 : 0];
  g.fillStyle = erba ? `rgb(${erba.map((v) => v * SUOLO_LUCE).join(',')})` : T.prato; g.fillRect(0, 0, cw, ch);
  g.setTransform(sx, 0, 0, sz, -U.x0 * sx, -U.z0 * sz);
  // il suolo del gioco (piste voxel): i suoi biomi a celle; se no macchie, il prato non è mai di un colore solo
  if (M.suolo) suolo(g, M.suolo, rnd);
  else for (let k = 0; k < 1400; k++) {
    g.fillStyle = rnd() < 0.5 ? 'rgba(255,255,240,0.05)' : 'rgba(20,40,10,0.06)';
    g.beginPath(); g.ellipse(U.x0 + rnd() * U.W, U.z0 + rnd() * U.H, 8 + rnd() * 40, 8 + rnd() * 40, rnd() * 3, 0, 6.3); g.fill();
  }
  // acqua (mare, lago) a quadretti di 4 m
  const passo = 4;
  g.fillStyle = '#2f78a8';
  for (let z = U.z0; z < U.z1; z += passo) for (let x = U.x0; x < U.x1; x += passo) if (Number.isFinite(M.acqua(x + 2, z + 2))) g.fillRect(x, z, passo + 0.3, passo + 0.3);
  // superfici, raggruppate per tipo in un tracciato solo (migliaia di quadrilateri delle vie di fuga)
  const perTipo = new Map(CARTA.map(([k]) => [k, []]));
  for (const s of M.superfici) perTipo.get(s.tipo)?.push(s.anello);
  for (let i = 0; i < A.n; i++) {
    const j = (i + 1) % A.n, p = (k, d) => [A.x[k] + A.nx[k] * d, A.z[k] + A.nz[k] * d];
    perTipo.get('pista').push([p(i, -A.wl[i]), p(j, -A.wl[j]), p(j, A.wr[j]), p(i, A.wr[i])]);
  }
  for (const [tipo, colore] of CARTA) {
    const anelli = perTipo.get(tipo);
    if (!anelli.length) continue;
    g.fillStyle = colore; g.beginPath();
    for (const a of anelli) { if (a.length < 3) continue; g.moveTo(a[0][0], a[0][1]); for (let k = 1; k < a.length; k++) g.lineTo(a[k][0], a[k][1]); g.closePath(); }
    g.fill();
    // i quadrilateri piccoli lasciano fili fra uno e l'altro: un bordo dello stesso colore li chiude
    if (tipo === 'pista' || tipo === 'erbafuga' || tipo === 'ghiaia' || tipo === 'fuga' || tipo === 'box') { g.strokeStyle = colore; g.lineWidth = 0.6; g.stroke(); }
  }
  // righe bianche appena fuori dai bordi: da lontano disegnano il tracciato
  g.strokeStyle = '#f1f1ee'; g.lineWidth = Math.max(0.9, 1.4 / sx); g.lineJoin = 'round';
  for (const lato of [-1, 1]) {
    g.beginPath();
    for (let k = 0; k <= A.n; k++) { const i = k % A.n, d = (lato < 0 ? A.wl[i] : A.wr[i]) + 0.4, x = A.x[i] + A.nx[i] * d * lato, z = A.z[i] + A.nz[i] * d * lato; if (k) g.lineTo(x, z); else g.moveTo(x, z); }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 8;
  return tex;
}

/** lastra dipinta (sopra), acqua, colonne di terra (bordi e sotto) */
function terreno(M, U, L, tex, uniformi, ru, R) {
  const T = TEMI[M.tema] || TEMI.citta, { cella, nx, nz } = L, S = U.S;
  const sopra = nuovaG(true), terra = nuovaG(), acqua = nuovaG();
  const terraC = new THREE.Color().setHex(T.terra, THREE.SRGBColorSpace), labbro = new THREE.Color(T.prato).multiplyScalar(0.72);
  const Ys = (i, j) => U.Y(L.h(i, j));
  // normale liscia ai vertici dalla quota
  const normale = (i, j) => {
    const a = Ys(Math.max(0, i - 1), j), b = Ys(Math.min(nx, i + 1), j), c = Ys(i, Math.max(0, j - 1)), d = Ys(i, Math.min(nz, j + 1));
    const v = new THREE.Vector3(-(b - a) / (2 * cella * S), 1, -(d - c) / (2 * cella * S)).normalize();
    return [v.x, v.y, v.z];
  };
  // fondo a blocchi di 3 celle: colonne che pendono sotto l'isola
  const B = 3, nb = Math.ceil(nx / B), fondi = new Map();
  const fondo = (i, j) => {
    const bi = Math.floor(i / B), bj = Math.floor(j / B), k = bj * nb + bi;
    if (fondi.has(k)) return fondi.get(k);
    const e = L.e[Math.min(nz - 1, bj * B + 1) * nx + Math.min(nx - 1, bi * B + 1)];
    let cima = Infinity;
    for (let q = bj * B; q <= Math.min(nz, bj * B + B); q++) for (let p = bi * B; p <= Math.min(nx, bi * B + B); p++) cima = Math.min(cima, Ys(p, q));
    const f = cima - (1.0 + 0.8 * Math.min(e > 900 ? 0 : e, 12) + ru(bi * 0.7, bj * 0.7) * 2.4 + (ru(bi * 1.9 + 5, bj * 1.9) > 0.78 ? 2.6 : 0));
    fondi.set(k, f);
    return f;
  };
  const muro = (G, ax, az, ay, bx, bz, by, giu, nxv, nzv, r, lab) => {
    // da (a, b) in alto fino a `giu`: prima un labbro d'erba, poi la terra che scurisce in basso
    const b0 = G.pos.length / 3, l = lab ? Math.min(0.35, Math.max(0, Math.min(ay, by) - giu)) : 0;
    const strati = lab ? [[ay, by, labbro], [ay - l, by - l, labbro], [ay - l, by - l, terraC], [giu, giu, terraC.clone().multiplyScalar(0.5)]] : [[ay, by, terraC], [giu, giu, terraC.clone().multiplyScalar(0.5)]];
    for (const [ya, yb, c] of strati) { G.pos.push(ax, ya, az, bx, yb, bz); G.nor.push(nxv, 0, nzv, nxv, 0, nzv); G.col.push(c.r, c.g, c.b, c.r, c.g, c.b); G.rit.push(r, r); }
    for (let k = 0; k < strati.length - 1; k += lab ? 2 : 1) { const v = b0 + k * 2; G.idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    if (!L.dentro[j * nx + i]) continue;
    const xa = U.X(U.x0 + i * cella), xb = U.X(U.x0 + (i + 1) * cella), za = U.Z(U.z0 + j * cella), zb = U.Z(U.z0 + (j + 1) * cella);
    const r = 0.05 + (0.65 * Math.hypot((xa + xb) / 2, (za + zb) / 2)) / R + ru(i * 3.1, j * 3.1) * 0.08;
    const b0 = sopra.pos.length / 3;
    for (const [p, q, x, z] of [[i, j, xa, za], [i + 1, j, xb, za], [i, j + 1, xa, zb], [i + 1, j + 1, xb, zb]]) {
      sopra.pos.push(x, Ys(p, q), z); sopra.nor.push(...normale(p, q)); sopra.uv.push((p * cella) / U.W, (q * cella) / U.H); sopra.rit.push(r);
    }
    sopra.idx.push(b0, b0 + 2, b0 + 1, b0 + 1, b0 + 2, b0 + 3);
    // acqua sopra il fondo del mare o del lago
    const lv = M.acqua(U.x0 + (i + 0.5) * cella, U.z0 + (j + 0.5) * cella);
    if (Number.isFinite(lv)) {
      const y = U.Y(lv), a0 = acqua.pos.length / 3;
      acqua.pos.push(xa, y, za, xb, y, za, xa, y, zb, xb, y, zb); acqua.nor.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); acqua.rit.push(r, r, r, r);
      acqua.idx.push(a0, a0 + 2, a0 + 1, a0 + 1, a0 + 2, a0 + 3);
    }
    // sotto: fondo della colonna e gradini verso le colonne vicine più corte
    const f = fondo(i, j), t0 = terra.pos.length / 3, cf = terraC.clone().multiplyScalar(0.45);
    terra.pos.push(xa, f, za, xb, f, za, xa, f, zb, xb, f, zb); terra.nor.push(0, -1, 0, 0, -1, 0, 0, -1, 0, 0, -1, 0);
    for (let k = 0; k < 4; k++) { terra.col.push(cf.r, cf.g, cf.b); terra.rit.push(r); }
    terra.idx.push(t0, t0 + 1, t0 + 2, t0 + 1, t0 + 3, t0 + 2);
    for (const [a, b, ax, az, bx, bz, pa, qa, pb, qb, nxv, nzv] of [
      [1, 0, xb, za, xb, zb, i + 1, j, i + 1, j + 1, 1, 0], [-1, 0, xa, zb, xa, za, i, j + 1, i, j, -1, 0],
      [0, 1, xb, zb, xa, zb, i + 1, j + 1, i, j + 1, 0, 1], [0, -1, xa, za, xb, za, i, j, i + 1, j, 0, -1]]) {
      const p = i + a, q = j + b, fuori = p < 0 || q < 0 || p >= nx || q >= nz || !L.dentro[q * nx + p];
      if (fuori) muro(terra, ax, az, Ys(pa, qa), bx, bz, Ys(pb, qb), f, nxv, nzv, r, true);
      else { const fv = fondo(p, q); if (fv > f + 0.01) muro(terra, ax, az, fv, bx, bz, fv, f, nxv, nzv, r, false); }
    }
  }
  const mSopra = conCaduta(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, metalness: 0 }), uniformi);
  const mTerra = conCaduta(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }), uniformi);
  const lastraM = new THREE.Mesh(geometria(sopra), mSopra), terraM = new THREE.Mesh(geometria(terra), mTerra);
  lastraM.receiveShadow = true; terraM.receiveShadow = true;
  const out = [lastraM, terraM];
  if (acqua.pos.length) {
    const m = new THREE.Mesh(geometria(acqua), conCaduta(new THREE.MeshStandardMaterial({ color: 0x2c76a8, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.82 }), uniformi));
    m.receiveShadow = true; out.push(m);
  }
  return out;
}

/** la pista in 3D: asfalto fra i bordi veri, con una spalla sotto (più alta sui ponti) e i piloni */
function pista3d(M, U, uniformi) {
  // appena sopra il terreno (che sotto la pista è alla sua quota): il nastro combacia, il polygonOffset evita lo sfarfallio
  const A = M.asse, G = nuovaG(), alza = 0.06 * U.S * U.kE, c = new THREE.Color(), spalla = new THREE.Color(0x2a2c31);
  const rit = (i) => 0.75 + (1.2 * ((i - A.i0 + A.n) % A.n)) / A.n;
  for (let k = 0; k <= A.n; k++) {
    const i = k % A.n, y = U.Y(A.y[i]) + alza, giu = y - (A.sopra[i] ? Math.max(0.12, 1.4 * U.S * U.kE) : alza + 0.4 * U.S * U.kE);
    const lx = U.X(A.x[i] - A.nx[i] * A.wl[i]), lz = U.Z(A.z[i] - A.nz[i] * A.wl[i]), rx = U.X(A.x[i] + A.nx[i] * A.wr[i]), rz = U.Z(A.z[i] + A.nz[i] * A.wr[i]);
    c.setHex(0x3b3e45, THREE.SRGBColorSpace).multiplyScalar(0.94 + ((i * 7919) % 13) / 130);
    // 0 sinistra, 1 destra in alto; 2, 3 la spalla sotto
    G.pos.push(lx, y, lz, rx, y, rz, lx, giu, lz, rx, giu, rz);
    G.nor.push(0, 1, 0, 0, 1, 0, -A.nx[i], 0, -A.nz[i], A.nx[i], 0, A.nz[i]);
    G.col.push(c.r, c.g, c.b, c.r, c.g, c.b, spalla.r, spalla.g, spalla.b, spalla.r, spalla.g, spalla.b);
    const r = rit(i); G.rit.push(r, r, r, r);
    if (k) {
      const a = (k - 1) * 4, b = k * 4;
      G.idx.push(a, a + 1, b, a + 1, b + 1, b);                    // asfalto
      G.idx.push(a, b, a + 2, b, b + 2, a + 2, a + 1, a + 3, b + 1, b + 1, a + 3, b + 3);   // spalle
    }
  }
  // piloni sotto i tratti in ponte
  for (let i = 0; i < A.n; i += 9) {
    if (!A.sopra[i]) continue;
    const yb = U.Y(M.quota(A.x[i], A.z[i])), yt = U.Y(A.y[i]) - 1.2 * U.S * U.kE, w = Math.max(0.06, 1.6 * U.S);
    if (yt - yb > 0.05) scatola(G, U.X(A.x[i]), yb, U.Z(A.z[i]), w, yt - yb, w, 0x9a9da3, rit(i));
  }
  const m = new THREE.Mesh(geometria(G), conCaduta(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), uniformi));
  m.receiveShadow = true;
  return m;
}

/** scatola nella geometria G (centro della base in x, y, z) */
function scatola(G, x, y, z, sx, sy, sz, hex, r) {
  const c = new THREE.Color().setHex(hex, THREE.SRGBColorSpace), b = G.pos.length / 3;
  const F = [[[1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
    [[0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]], [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], [[0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]]];
  F.forEach(([n, v], f) => {
    for (const p of v) { G.pos.push(x + (p[0] - 0.5) * sx, y + p[1] * sy, z + (p[2] - 0.5) * sz); G.nor.push(...n); G.col.push(c.r, c.g, c.b); G.rit.push(r); }
    const q = b + f * 4; G.idx.push(q, q + 1, q + 2, q, q + 2, q + 3);
  });
}

/** poligoni piatti appena sopra la pista (cordoli, traguardo), vertice per vertice alla sua quota */
function sullaPista(M, U, vicino, uniformi) {
  const A = M.asse, G = nuovaG(), alza = 0.12 * U.S * U.kE, c = new THREE.Color();
  const COL = { rosso: 0xd8262b, bianco: 0xf2f2f2, nero: 0x111111 };
  for (const p of [...M.cordoli, ...M.traguardo]) {
    const a = p.anello.length > 3 && p.anello[0][0] === p.anello.at(-1)[0] && p.anello[0][1] === p.anello.at(-1)[1] ? p.anello.slice(0, -1) : p.anello;
    if (a.length < 3) continue;
    let mx = 0, mz = 0; for (const q of a) { mx += q[0]; mz += q[1]; } mx /= a.length; mz /= a.length;
    const i = vicino(mx, mz), r = 0.8 + (1.2 * ((i - A.i0 + A.n) % A.n)) / A.n;
    c.setHex(COL[p.colore] ?? 0xf2f2f2, THREE.SRGBColorSpace);
    const tri = THREE.ShapeUtils.triangulateShape(a.map((q) => new THREE.Vector2(q[0], q[1])), []), b = G.pos.length / 3;
    // ogni vertice alla quota della pista accanto: i cordoli lunghi in salita non galleggiano
    for (const q of a) { G.pos.push(U.X(q[0]), U.Y(A.y[vicino(q[0], q[1])]) + alza, U.Z(q[1])); G.nor.push(0, 1, 0); G.col.push(c.r, c.g, c.b); G.rit.push(r); }
    for (const t of tri) G.idx.push(b + t[0], b + t[2], b + t[1]);
  }
  if (!G.pos.length) return null;
  const m = new THREE.Mesh(geometria(G), conCaduta(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), uniformi));
  m.receiveShadow = true;
  return m;
}

/** prisma da un anello: pareti e tetto piatto (edifici, tribune) */
function prisma(G, a, y0, y1, cPar, cTet, r, U) {
  if (a.length > 3 && a[0][0] === a.at(-1)[0] && a[0][1] === a.at(-1)[1]) a = a.slice(0, -1);
  if (a.length < 3) return;
  let area = 0; for (let k = 0; k < a.length; k++) { const p = a[k], q = a[(k + 1) % a.length]; area += p[0] * q[1] - q[0] * p[1]; }
  const sg = area > 0 ? 1 : -1;
  for (let k = 0; k < a.length; k++) {
    const p = a[k], q = a[(k + 1) % a.length], dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, nx = (dz / l) * sg, nz = (-dx / l) * sg, b = G.pos.length / 3;
    for (const [x, z, y] of [[p[0], p[1], y0], [q[0], q[1], y0], [q[0], q[1], y1], [p[0], p[1], y1]]) { G.pos.push(U.X(x), y, U.Z(z)); G.nor.push(nx, 0, nz); G.col.push(cPar.r, cPar.g, cPar.b); G.rit.push(r); }
    G.idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const tri = THREE.ShapeUtils.triangulateShape(a.map((q) => new THREE.Vector2(q[0], q[1])), []), b = G.pos.length / 3;
  for (const q of a) { G.pos.push(U.X(q[0]), y1, U.Z(q[1])); G.nor.push(0, 1, 0); G.col.push(cTet.r, cTet.g, cTet.b); G.rit.push(r); }
  for (const t of tri) G.idx.push(b + t[0], b + t[1], b + t[2]);
}

/** edifici, tribune, barriere e portale del traguardo in una geometria sola */
function costruzioni(M, U, L, R, rnd, uniformi) {
  const G = nuovaG(), cP = new THREE.Color(), cT = new THREE.Color(), A = M.asse;
  const centro = (a) => { let x = 0, z = 0; for (const q of a) { x += q[0]; z += q[1]; } return [x / a.length, z / a.length]; };
  for (const e of M.edifici) {
    const [x, z] = centro(e.anello);
    if (!L.in(x, z)) continue;
    const base = U.Y(Number.isFinite(e.y0) ? e.y0 : M.quota(x, z)), [par, tet] = EDIFICI[e.tipo] || EDIFICI.altro;
    cP.setHex(par, THREE.SRGBColorSpace).multiplyScalar(0.92 + rnd() * 0.12); cT.setHex(tet, THREE.SRGBColorSpace).multiplyScalar(0.9 + rnd() * 0.15);
    prisma(G, e.anello, base - 0.08, base + e.h * U.S * U.kB, cP, cT, 1.35 + (0.6 * Math.hypot(U.X(x), U.Z(z))) / R + rnd() * 0.2, U);
  }
  for (const t of M.tribune) {
    const [x, z] = centro(t.anello);
    if (!L.in(x, z)) continue;
    const base = U.Y(Number.isFinite(t.y0) ? t.y0 : M.quota(x, z));
    cP.setHex(0x9aa0a8, THREE.SRGBColorSpace); cT.setHex(SEDILI[Math.floor(rnd() * SEDILI.length)], THREE.SRGBColorSpace);
    prisma(G, t.anello, base - 0.08, base + t.h * U.S * U.kB, cP, cT, 1.9 + rnd() * 0.3, U);
  }
  // lo scenario del gioco (piste voxel): scatole coi colori veri, all'altezza vera come gli alberi (alzate come gli
  // edifici dei pacchetti, i palazzi di Porto sembravano torri)
  for (const o of M.oggetti || []) {
    const a = [[o[0], o[1]], [o[2], o[3]], [o[4], o[5]], [o[6], o[7]]], x = (o[0] + o[4]) / 2, z = (o[1] + o[5]) / 2;
    if (!L.in(x, z)) continue;
    const base = U.Y(o[8]);
    cP.setHex(o[11], THREE.SRGBColorSpace); cT.setHex(o[10], THREE.SRGBColorSpace);
    prisma(G, a, base - 0.04, base + Math.max(0.02, (o[9] - o[8]) * U.S), cP, cT, 1.35 + (0.6 * Math.hypot(U.X(x), U.Z(z))) / R, U);
  }
  // barriere: pareti sottili alte poco più di un metro
  const hb = Math.max(0.04, 1.2 * U.S * U.kB * 1.3), c = new THREE.Color();
  for (const b of M.barriere) {
    c.setHex(BARRIERE[b.tipo] ?? BARRIERE.muro, THREE.SRGBColorSpace);
    for (let k = 0; k < b.punti.length - 1; k++) {
      const p = b.punti[k], q = b.punti[k + 1];
      if (!L.in(p[0], p[1])) continue;
      const yp = U.Y(M.quota(p[0], p[1])), yq = U.Y(M.quota(q[0], q[1])), dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1, o = G.pos.length / 3;
      for (const [x, y, z] of [[p[0], yp, p[1]], [q[0], yq, q[1]], [q[0], yq + hb, q[1]], [p[0], yp + hb, p[1]]]) { G.pos.push(U.X(x), y, U.Z(z)); G.nor.push(dz / l, 0, -dx / l); G.col.push(c.r, c.g, c.b); G.rit.push(1.7); }
      G.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
  }
  // portale del traguardo: due piloni e la trave
  const i = A.i0, y = U.Y(A.y[i]), hp = 8 * U.S * U.kB, w = Math.max(0.05, 1.2 * U.S);
  for (const [s, d] of [[-1, A.wl[i] + 2], [1, A.wr[i] + 2]]) scatola(G, U.X(A.x[i] + A.nx[i] * d * s), y, U.Z(A.z[i] + A.nz[i] * d * s), w, hp, w, 0xd8262b, 0.7);
  const lx = U.X(A.x[i] - A.nx[i] * (A.wl[i] + 2)), lz = U.Z(A.z[i] - A.nz[i] * (A.wl[i] + 2)), rx = U.X(A.x[i] + A.nx[i] * (A.wr[i] + 2)), rz = U.Z(A.z[i] + A.nz[i] * (A.wr[i] + 2));
  for (let k = 0; k < 8; k++) {
    const t = (k + 0.5) / 8, L2 = Math.hypot(rx - lx, rz - lz) / 8;
    scatola(G, lx + (rx - lx) * t, y + hp, lz + (rz - lz) * t, L2, w * 1.6, L2, k % 2 ? 0x111111 : 0xf2f2f2, 0.9);
  }
  const m = new THREE.Mesh(geometria(G), conCaduta(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05, side: THREE.DoubleSide }), uniformi));
  m.receiveShadow = true; m.userData.ombra = true;   // l'ombra si accende a plastico posato (palco.js)
  return m;
}

/** alberi a cubetti: tronco e chioma (due chiome strette per i pini), dove sono nella mappa */
// forme degli alberi a cubetti (altezza 1, base a terra): tronco e chioma come nel gioco, colori della chioma per specie
const FORME = {
  latifoglia: { tronco: [0.16, 0.4], chioma: [[0.82, 0.32, 0.68]] },
  lontano: { tronco: [0.16, 0.4], chioma: [[0.82, 0.32, 0.68]] },
  pino: { tronco: [0.16, 0.4], chioma: [[0.62, 0.28, 0.36], [0.36, 0.62, 0.38]] },
  cipresso: { tronco: [0.14, 0.2], chioma: [[0.36, 0.16, 0.84]] },
  palma: { tronco: [0.1, 0.9], chioma: [[0.62, 0.84, 0.16]], colori: [0x4a7a36, 0x557f3a] },
};
const CHIOME = { pino: [0x2f5a2c, 0x35602f], cipresso: [0x2e4a26, 0x34512b] };
function alberi(M, U, L, R, rnd, uniformi, telefono) {
  const T = TEMI[M.tema] || TEMI.citta, max = telefono ? 4000 : 16000;
  let lista = M.alberi.filter(([x, z]) => L.in(x, z));
  if (lista.length > max) { const passo = lista.length / max; lista = Array.from({ length: max }, (_, k) => lista[Math.floor(k * passo)]); }
  if (!lista.length) return null;
  // senza specie (pacchetti, dati vecchi) la forma del tema
  const specie = (a) => (FORME[a[3]] ? a[3] : T.pini ? 'pino' : 'latifoglia');
  const gruppi = new Map();
  for (const a of lista) { const k = specie(a); if (!gruppi.has(k)) gruppi.set(k, []); gruppi.get(k).push(a); }
  const out = new THREE.Group(), o = new THREE.Object3D(), c = new THREE.Color();
  for (const [k, L2] of gruppi) {
    const F = FORME[k], G = nuovaG();
    scatola(G, 0, 0, 0, F.tronco[0], F.tronco[1], F.tronco[0], 0x6b4a32, 0);
    for (const [w, y, h] of F.chioma) scatola(G, 0, y, 0, w, h, w, 0xffffff, 0);
    const geo = geometria(G);
    geo.deleteAttribute('aRitardo');
    const m = new THREE.InstancedMesh(geo, conCaduta(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), uniformi), L2.length);
    const tinte = F.colori || CHIOME[k] || T.chiome, rit = new Float32Array(L2.length);
    L2.forEach(([x, z, h], q) => {
      // alberi alla loro altezza vera (niente esagerazione: sennò coprono la pista)
      const s = h * U.S, lw = k === 'latifoglia' || k === 'lontano' ? (T.stretti ? 0.48 : 0.58) : 0.75;
      o.position.set(U.X(x), U.Y(M.quota(x, z)) - 0.02, U.Z(z)); o.scale.set(s * lw, s, s * lw); o.rotation.y = rnd() * 1.57; o.updateMatrix();
      m.setMatrixAt(q, o.matrix); m.setColorAt(q, c.setHex(tinte[Math.floor(rnd() * tinte.length)], THREE.SRGBColorSpace).multiplyScalar(0.9 + rnd() * 0.2));
      rit[q] = 1.5 + (0.7 * Math.hypot(U.X(x), U.Z(z))) / R + rnd() * 0.25;
    });
    geo.setAttribute('aRitardo', new THREE.InstancedBufferAttribute(rit, 1));
    m.receiveShadow = true; m.userData.ombra = true; m.frustumCulled = false;
    out.add(m);
  }
  return out;
}

/** nuvole a cubetti intorno all'isola */
function nuvole(R, rnd) {
  const out = [];
  for (let q = 0; q < 7; q++) {
    const a = (q / 7) * Math.PI * 2 + rnd() * 0.5, r = R * (1.02 + rnd() * 0.2), y = -18 + rnd() * 9, cx = Math.cos(a) * r, cz = Math.sin(a) * r;
    for (let k = 0; k < 6 + rnd() * 7; k++) { const s = 1.4 + rnd() * 1.8; out.push([cx + (rnd() - 0.5) * 7, y + (rnd() - 0.3) * 1.8, cz + (rnd() - 0.5) * 4, s * 1.4, s * 0.6, s]); }
  }
  const m = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 1, emissive: 0x404858, emissiveIntensity: 0.5 }), out.length), o = new THREE.Object3D();
  out.forEach(([x, y, z, sx, sy, sz], k) => { o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.updateMatrix(); m.setMatrixAt(k, o.matrix); });
  m.frustumCulled = false;
  return m;
}

/**
 * Il plastico della mappa M (plastico/mappa.js). → { gruppo, nuvole, uniformi (uTempo), durata, raggio, ym, S, larghezza
 * (della pista, in scena), punto(x, y, z) (dal mondo di gara alla scena), libera() }
 */
export function costruisciPlastico(M, { telefono = false } = {}) {
  let seme = 0;
  for (const ch of M.id) seme = (seme * 31 + ch.charCodeAt(0)) | 0;
  const ru = rumore(seme), rnd = mulberry32(seme >>> 0), U = misure(M), L = lastra(M, U, telefono, ru);
  const R = Math.hypot(U.W, U.H) * U.S * 0.5, uniformi = { uTempo: { value: 0 } }, gruppo = new THREE.Group();
  const tex = carta(M, U, telefono, rnd), vicino = indiceAsse(M.asse);
  gruppo.add(...terreno(M, U, L, tex, uniformi, ru, R), pista3d(M, U, uniformi));
  const sp = sullaPista(M, U, vicino, uniformi); if (sp) gruppo.add(sp);
  gruppo.add(costruzioni(M, U, L, R, rnd, uniformi));
  const al = alberi(M, U, L, R, rnd, uniformi, telefono); if (al) gruppo.add(al);
  const nuv = nuvole(R, rnd), A = M.asse;
  const larg = [...A.wl].map((w, i) => w + A.wr[i]).sort((a, b) => a - b)[A.n >> 1] * U.S;
  return {
    gruppo, nuvole: nuv, uniformi, durata: 2.6, raggio: R, ym: U.ym, S: U.S, larghezza: larg,
    punto: (x, y, z) => ({ x: U.X(x), y: U.Y(y), z: U.Z(z), i: -1 }),
    /** quota del terreno in un punto della scena (coordinate della scena; fuori dall'isola -Infinity) */
    quota(xs, zs) {
      const fx = (xs / U.S + U.cx - U.x0) / L.cella, fz = (zs / U.S + U.cz - U.z0) / L.cella, i = Math.floor(fx), j = Math.floor(fz);
      if (i < 0 || j < 0 || i >= L.nx || j >= L.nz || !L.dentro[j * L.nx + i]) return -Infinity;
      const a = fx - i, b = fz - j;
      return U.Y(L.h(i, j) * (1 - a) * (1 - b) + L.h(i + 1, j) * a * (1 - b) + L.h(i, j + 1) * (1 - a) * b + L.h(i + 1, j + 1) * a * b);
    },
    libera() {
      gruppo.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((m) => m.dispose()); } });
      tex.dispose(); nuv.geometry.dispose(); nuv.material.dispose();
    },
  };
}
