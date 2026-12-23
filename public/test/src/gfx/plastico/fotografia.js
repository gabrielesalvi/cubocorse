// Fotografia dello scenario di una pista a cubetti per il plastico dei record: il mondo vero del gioco (TrackWorld e
// buildScenery, come in gara) ridotto a scatole viste dall'alto, alberi e mappa del suolo. Il gioco non la carica: la usa
// tools/plastico-scenario.py, che salva il risultato in data/plastico/<pista>.json (letto da mappa.js).
import * as THREE from 'three';
import { TrackWorld, TINTE_SUOLO } from '../trackmesh.js';
import { buildScenery, voxelDi } from '../scenery.js';
import { QUALITA } from '../renderer.js';
import { pixelTexture } from '../textures.js';

// quello che sul plastico non va (o va altrove): i lotti uniti (si rifanno dal registro), vigne (dipinte dal suolo),
// lampioni e pubblico (troppo piccoli), il terreno (il plastico ha il suo)
const SALTA = /^(edifici-uniti|edifici-riquadro|viti|lampioni|terreno|pubblico|pista)/;
const ALBERI = { 'albero-pino': 'pino', 'albero-cipresso': 'cipresso', 'albero-latifoglia': 'latifoglia', 'albero-palma': 'palma', 'alberi-lontani': 'lontano' };
const MAX_ALBERI = 18000;
const r1 = (v) => Math.round(v * 10) / 10;
const hex = (r, g, b) => new THREE.Color(r, g, b).getHex();   // da lineare (colori dei vertici) a sRGB

/**
 * un oggetto posato (geometria voxel e posa) visto dall'alto, in celle da 1 m nelle sue coordinate: per ogni cella la
 * faccia più alta col suo colore; celle vicine uguali si uniscono in rettangoli. Ritorna scatole
 * [x1, z1, x2, z2, x3, z3, x4, z4, y0, y1, tetto, parete] (angoli nel mondo, quote vere, colori sRGB)
 */
function scatoleDi(geo, matrix) {
  const V = voxelDi(geo);
  return V ? rettangoli(...dallaGriglia(V), matrix) : rettangoli(...dalleFacce(geo), matrix);
}

/** dalla griglia voxel del modello: la cima di ogni colonna e il suo colore di tavolozza (puro, senza l'ombra degli
 *  angoli che c'è nei vertici); parete = il colore più usato sotto le cime */
function dallaGriglia({ grid: G, scale = 1, origin = [0, 0, 0] }) {
  const nx = G.nx, nz = G.nz, cima = new Float32Array(nx * nz).fill(-Infinity), col = new Int32Array(nx * nz), conta = new Map();
  for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) {
    let alto = -1;
    for (let y = G.ny - 1; y >= 0; y--) {
      const v = G.data[G.idx(x, y, z)];
      if (!v) continue;
      if (alto < 0) { alto = y; col[z * nx + x] = G.palette[v - 1].color; } else conta.set(v, (conta.get(v) || 0) + 1);
    }
    if (alto >= 0) cima[z * nx + x] = (alto + 1 - origin[1]) * scale;
  }
  let parete = 0x9a9a96, n = 0;
  for (const [v, k] of conta) if (k > n) { n = k; parete = G.palette[v - 1].color; }
  return [cima, col, parete, { nx, nz, c: scale, x0: -origin[0] * scale, z0: -origin[2] * scale, y0: -origin[1] * scale }];
}

/** senza griglia: dalle facce rivolte in su della geometria (celle da 1 m) */
function dalleFacce(geo) {
  const P = geo.attributes.position.array, N = geo.attributes.normal?.array, C = geo.attributes.color?.array;
  const I = geo.index ? geo.index.array : null, nt = (I ? I.length : P.length / 3) / 3;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox, c = 1, nx = Math.max(1, Math.ceil((bb.max.x - bb.min.x) / c)), nz = Math.max(1, Math.ceil((bb.max.z - bb.min.z) / c));
  const cima = new Float32Array(nx * nz).fill(-Infinity), col = new Int32Array(nx * nz);
  const pareti = [0, 0, 0, 0];
  const v = (k) => (I ? I[k] : k);
  for (let t = 0; t < nt; t++) {
    const a = v(3 * t), b = v(3 * t + 1), d = v(3 * t + 2);
    const ny = N ? N[a * 3 + 1] : 1, cr = C ? C[a * 3] : 0.6, cg = C ? C[a * 3 + 1] : 0.6, cb = C ? C[a * 3 + 2] : 0.6;
    const xs = [P[a * 3], P[b * 3], P[d * 3]], ys = [P[a * 3 + 1], P[b * 3 + 1], P[d * 3 + 1]], zs = [P[a * 3 + 2], P[b * 3 + 2], P[d * 3 + 2]];
    if (Math.abs(ny) < 0.3) {   // parete: il suo colore pesa quanto la sua area
      const ar = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) * (Math.max(...ys) - Math.min(...ys));
      pareti[0] += cr * ar; pareti[1] += cg * ar; pareti[2] += cb * ar; pareti[3] += ar;
      continue;
    }
    if (ny < 0.7) continue;
    // quote al mezzo metro e colori a 8 livelli per canale: tegole e finestre dello stesso tetto si uniscono
    const y = Math.round(Math.max(...ys) * 2) / 2, col0 = hex(...[cr, cg, cb].map((x) => Math.round(Math.sqrt(x) * 7) ** 2 / 49));
    const i0 = Math.max(0, Math.round((Math.min(...xs) - bb.min.x) / c)), i1 = Math.min(nx, Math.round((Math.max(...xs) - bb.min.x) / c));
    const j0 = Math.max(0, Math.round((Math.min(...zs) - bb.min.z) / c)), j1 = Math.min(nz, Math.round((Math.max(...zs) - bb.min.z) / c));
    for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) { const q = j * nx + i; if (y > cima[q]) { cima[q] = y; col[q] = col0; } }
  }
  const parete = pareti[3] ? hex(pareti[0] / pareti[3], pareti[1] / pareti[3], pareti[2] / pareti[3]) : 0x9a9a96;
  return [cima, col, parete, { nx, nz, c, x0: bb.min.x, z0: bb.min.z, y0: bb.min.y }];
}

/** celle → rettangoli nel mondo (via davanzali e balconi, celle vicine uguali unite) */
function rettangoli(cima, col, parete, { nx, nz, c, x0, z0, y0: base }, matrix) {
  // quote al metro e mezzo: i tetti a gradini di mezzo metro diventano due o tre piani (sul plastico un palazzo è largo
  // meno di un centimetro)
  for (let q = 0; q < cima.length; q++) if (Number.isFinite(cima[q])) cima[q] = base + Math.max(1.5, Math.round((cima[q] - base) / 1.5) * 1.5);
  // e un colore per quota, il più usato (le tegole a due colori alterni fanno un tetto solo)
  const perQuota = new Map();
  for (let q = 0; q < cima.length; q++) if (Number.isFinite(cima[q])) { const m = perQuota.get(cima[q]) || new Map(); m.set(col[q], (m.get(col[q]) || 0) + 1); perQuota.set(cima[q], m); }
  const scelto = new Map([...perQuota].map(([h, m]) => [h, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
  for (let q = 0; q < cima.length; q++) if (Number.isFinite(cima[q])) col[q] = scelto.get(cima[q]);
  // davanzali, balconi, cornicioni: sporgono sul bordo e stanno più in basso del tetto accanto. Sul plastico conta la
  // sagoma: via (due giri, per i balconi profondi due celle)
  for (let giro = 0; giro < 2; giro++) {
    const via = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const q = j * nx + i; if (!Number.isFinite(cima[q])) continue;
      let bordo = false, alto = -Infinity;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ii = i + a, jj = j + b, h = ii < 0 || jj < 0 || ii >= nx || jj >= nz ? -Infinity : cima[jj * nx + ii];
        if (!Number.isFinite(h)) bordo = true; else alto = Math.max(alto, h);
      }
      if (bordo && alto - cima[q] > 1.5) via.push(q);
    }
    for (const q of via) cima[q] = -Infinity;
  }
  // rettangoli: corse per riga, poi la stessa corsa nelle righe dopo
  const fatto = new Uint8Array(nx * nz), out = [], p = new THREE.Vector3();
  const uguale = (q, r) => cima[q] === cima[r] && col[q] === col[r] && !fatto[q];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const q = j * nx + i;
    if (fatto[q] || !Number.isFinite(cima[q]) || cima[q] - base < 0.25) continue;
    let w = 1; while (i + w < nx && uguale(q + w, q)) w++;
    let h = 1;
    for (;;) {
      if (j + h >= nz) break;
      let ok = true;
      for (let k = 0; k < w && ok; k++) ok = uguale((j + h) * nx + i + k, q);
      if (!ok) break;
      h++;
    }
    for (let jj = j; jj < j + h; jj++) for (let ii = i; ii < i + w; ii++) fatto[jj * nx + ii] = 1;
    const ang = [[i, j], [i + w, j], [i + w, j + h], [i, j + h]].flatMap(([a, b]) => { p.set(x0 + a * c, base, z0 + b * c).applyMatrix4(matrix); return [r1(p.x), r1(p.z)]; });
    const y0 = p.set(0, base, 0).applyMatrix4(matrix).y, y1 = p.set(0, cima[q], 0).applyMatrix4(matrix).y;
    out.push([...ang, r1(y0), r1(y1), col[q], parete]);
  }
  return out;
}

/** una scatola dal riquadro di una geometria con la sua posa (pezzi istanziati: muri della galleria, banchine, sostegni,
 *  torri faro…) */
function scatolaDi(geo, matrix, colore, palo = 0) {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const b = geo.boundingBox, p = new THREE.Vector3(), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2;
  // pali (torri faro): lo stelo e basta, largo `palo` metri (l'ingombro della testa faceva un pilastro)
  const [xa, xb, za, zb] = palo ? [cx - palo / 2, cx + palo / 2, cz - palo / 2, cz + palo / 2] : [b.min.x, b.max.x, b.min.z, b.max.z];
  const ang = [[xa, za], [xb, za], [xb, zb], [xa, zb]].flatMap(([x, z]) => { p.set(x, b.min.y, z).applyMatrix4(matrix); return [r1(p.x), r1(p.z)]; });
  const y0 = p.set((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2).applyMatrix4(matrix).y;
  const y1 = p.set((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2).applyMatrix4(matrix).y;
  // un pezzo grande che non è una scatola vera (l'anello sopraelevato intero, le montagne di sfondo) come scatola sarebbe
  // un tappeto: oltre 90 m si lascia. Le scatole vere (il molo di Porto) restano grandi quanto sono
  if (geo.type !== 'BoxGeometry' && Math.max(Math.hypot(ang[0] - ang[2], ang[1] - ang[3]), Math.hypot(ang[2] - ang[4], ang[3] - ang[5])) > 90) return null;
  return [...ang, r1(y0), r1(y1), colore, colore];
}

function coloreDi(o) {
  const m = [].concat(o.material)[0];
  const C = o.geometry.attributes.color?.array;
  if (C && m?.vertexColors) { let r = 0, g = 0, b = 0; const n = C.length / 3; for (let k = 0; k < C.length; k += 3) { r += C[k]; g += C[k + 1]; b += C[k + 2]; } return hex(r / n, g / n, b / n); }
  return m?.color ? m.color.getHex() : 0x9a9a96;
}

/** colore medio di una trama del suolo (sRGB) per la tinta del bioma */
function mediaTrama(kind) {
  const img = pixelTexture(kind).image, g = img.getContext('2d').getImageData(0, 0, img.width, img.height).data;
  let r = 0, gg = 0, b = 0;
  for (let k = 0; k < g.length; k += 4) { r += g[k]; gg += g[k + 1]; b += g[k + 2]; }
  const n = g.length / 4;
  return [r / n, gg / n, b / n];
}

/** il suolo del gioco a celle di 2 colonne (6 m): bioma per cella in corse [valore, quante], e il colore di ogni bioma */
function suoloDi(world, track) {
  const T = world.terrainGrid, k = 2, W = Math.ceil(T.W / k), H = Math.ceil(T.H / k), corse = [];
  let prec = -1, n = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const q = Math.min(T.H - 1, j * k) * T.W + Math.min(T.W - 1, i * k), v = Number.isNaN(T.hq[q]) ? 255 : T.biome[q];
    if (v === prec) n++; else { if (n) corse.push(prec, n); prec = v; n = 1; }
  }
  corse.push(prec, n);
  const base = mediaTrama(track.id === 'porto' ? 'marciapiede' : 'erba');
  const colori = TINTE_SUOLO.map((t) => base.map((c, i) => Math.round(Math.min(255, c * t[i]))));
  return { x0: T.x0, z0: T.z0, R: T.R * k, W, H, corse, colori };
}

/** lo scenario della pista: { oggetti (scatole), alberi [x, z, altezza, tipo], suolo } */
export async function fotografaScenario(track) {
  const world = new TrackWorld(track, null, { terrainRange: 380, cell: 3 });
  globalThis.registroScenario = [];
  let sc, reg;
  try { sc = await buildScenery(track, world, { ...QUALITA.alta, trees: 1, crowd: 0 }); } finally { reg = globalThis.registroScenario; globalThis.registroScenario = null; }
  const oggetti = [];
  for (const { geo, matrix } of reg) oggetti.push(...scatoleDi(geo, matrix));
  const alberi = [], m = new THREE.Matrix4(), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  sc.group.updateMatrixWorld(true);
  sc.group.traverse((o) => {
    if (!o.isMesh) return;
    const nome = o.name || o.parent?.name || '';
    if (SALTA.test(nome)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    const n = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < n; k++) {
      if (o.isInstancedMesh) { o.getMatrixAt(k, m); m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld);
      if (ALBERI[nome]) {
        m.decompose(p, q, s);
        alberi.push([r1(p.x), r1(p.z), r1(o.geometry.boundingBox.max.y * s.y), ALBERI[nome]]);
      } else {
        const b = scatolaDi(o.geometry, m, coloreDi(o), nome === 'torri-faro' ? 1.4 : 0);
        if (b) oggetti.push(b);
      }
    }
  });
  // solo quello che può stare sul plastico (fino a 600 m dalla pista; lo sfondo lontano no)
  const b = track.bounds, vicino = (x, z) => x > b.minx - 600 && x < b.maxx + 600 && z > b.minz - 600 && z < b.maxz + 600;
  const tieni = oggetti.filter((o) => vicino((o[0] + o[4]) / 2, (o[1] + o[5]) / 2));
  oggetti.length = 0; oggetti.push(...tieni);
  // alberi oltre il massimo: uno ogni tanti, sparsi uguali (l'ordine è per riquadri: il passo non svuota una zona)
  const scelti = [];
  const vicini = alberi.filter(([x, z]) => vicino(x, z));
  for (let k = 0; k < vicini.length; k += Math.max(1, vicini.length / MAX_ALBERI)) scelti.push(vicini[Math.floor(k)]);
  return { id: track.id, oggetti, alberi: scelti, alberiTutti: alberi.length, suolo: suoloDi(world, track) };
}
