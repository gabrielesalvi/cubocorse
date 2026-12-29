// Sagome dei comuni costruiti (sagome.json di tassella.py) per la vista da lontano, preparate fuori dal thread della
// pagina: con Brescia sono ~60.000 volumi e la triangolazione dei tetti bloccava l'apertura per più di mezzo secondo.
// Scarica lui sagome.json (cache HTTP del browser), risponde con un blocco ogni 4×4 tasselli: posizioni, normali,
// colori in Float32Array (trasferiti, niente copie). Le torri aggiungono il tassello proprietario per vertice.
// Con `lontani` anche, per ogni quadrato di 8×8 tasselli (2 km), una maglia sola con le piante semplificate (2 m), gli
// edifici più grandi per primi: da lontano se ne disegna solo l'inizio (engine/backdrop.js largestFirst).
// Modulo: { url, zref, skyline?, lontani?, vicini? } (vicini: false: niente blocchi, solo quelli lontani e le torri: un telefono) → { blocchi: [[chiave, P, N, C, owner?], …],
//   tessere: per blocco i suoi tasselli in ordine [[i, j, fine in vertici], …] (o null), finestre: per blocco Int16Array (o null),
//   lontani: [[chiave, P, N (Int8), C (Uint8), misure in metri, fine di ognuno in vertici], …],
//   lontanissimi: gli stessi quadrati, ogni edificio un rettangolo (rettangolo()): meno della metà dei triangoli }
// Con `lontani` le sagome vicine portano anche le finestre: per vertice [campate × 100, piani × 100] lungo e su per il muro
// (Int16, dopo le tessere: finestre), che il materiale trasforma in vetri (engine/backdrop.js withOpenings), e i muri i colori degli
// stili del generatore: quando il tassello vero prende il posto della sagoma cambia poco (il proprietario, 23/12).
import earcut from './vendor/earcut/src/earcut.js';
import { STILI } from './catalogo/stili/stili.js';

// tetti a falde 0xa05a42: il colore medio che i tasselli caricati mostrano (era 0xc4532a, molto più acceso)
const MURI = [0xf1e3c6, 0xf6efe2, 0xfbf8f2, 0xeadcc0, 0xd8d6d2, 0xf0e8da, 0xf4ecdc];
const lin = (c) => (c <= 0.04045 ? c * 0.0773993808 : Math.pow(c * 0.9478672986 + 0.0521327014, 2.4));   // sRGB → lineare
const rgb = (h) => [lin(((h >> 16) & 255) / 255), lin(((h >> 8) & 255) / 255), lin((h & 255) / 255)];
let seme = 5;
const R = () => { seme = (seme + 0x6d2b79f5) | 0; let t = Math.imul(seme ^ (seme >>> 15), 1 | seme); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// normale di faccia dal verso del triangolo, come computeVertexNormals: il materiale a due facce la gira se serve
function normali(P) {
  const N = new Float32Array(P.length);
  for (let i = 0; i < P.length; i += 9) {
    const ux = P[i + 3] - P[i], uy = P[i + 4] - P[i + 1], uz = P[i + 5] - P[i + 2];
    const vx = P[i + 6] - P[i], vy = P[i + 7] - P[i + 1], vz = P[i + 8] - P[i + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    for (let k = 0; k < 9; k += 3) { N[i + k] = nx; N[i + k + 1] = ny; N[i + k + 2] = nz; }
  }
  return N;
}
/** la pianta [x, y, …] senza i vertici che la spostano meno di tol metri; almeno 3 */
export function semplifica(fl, tol) {
  const n = fl.length / 2; if (n <= 4) return fl;
  let far = 0, m = 0;
  for (let k = 1; k < n; k++) { const d = (fl[k * 2] - fl[0]) ** 2 + (fl[k * 2 + 1] - fl[1]) ** 2; if (d > far) { far = d; m = k; } }
  const tieni = new Uint8Array(n + 1), coda = [[0, m], [m, n]]; tieni[0] = tieni[m] = 1;
  while (coda.length) {
    const [a, b] = coda.pop(); if (b - a < 2) continue;
    const ax = fl[a * 2], ay = fl[a * 2 + 1], dx = fl[(b % n) * 2] - ax, dy = fl[(b % n) * 2 + 1] - ay, L2 = dx * dx + dy * dy || 1;
    let max = tol * tol, at = -1;
    for (let k = a + 1; k < b; k++) {
      const px = fl[k * 2] - ax, py = fl[k * 2 + 1] - ay, t = Math.max(0, Math.min(1, (px * dx + py * dy) / L2)), d = (px - t * dx) ** 2 + (py - t * dy) ** 2;
      if (d > max) { max = d; at = k; }
    }
    if (at > 0) { tieni[at] = 1; coda.push([a, at], [at, b]); }
  }
  const out = []; for (let k = 0; k < n; k++) if (tieni[k]) out.push(fl[k * 2], fl[k * 2 + 1]);
  return out.length >= 6 ? out : fl;
}
/** la pianta come rettangolo: stessa area, sul lato che la racchiude meglio; le piante a corte o a L (meno di 0,6 del
 *  rettangolo) restano piante, semplificate di 6 m */
export function rettangolo(fl) {
  const n = fl.length / 2; let area = 0, best = null;
  for (let k = 0; k < n; k++) { const l = (k + 1) % n; area += fl[k * 2] * fl[l * 2 + 1] - fl[l * 2] * fl[k * 2 + 1]; }
  const giro = Math.sign(area) || 1; area = Math.abs(area) / 2;
  for (let k = 0; k < n; k++) {
    const l = (k + 1) % n, dx = fl[l * 2] - fl[k * 2], dy = fl[l * 2 + 1] - fl[k * 2 + 1], L = Math.hypot(dx, dy); if (L < 0.5) continue;
    const ux = dx / L, uy = dy / L; let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let q = 0; q < fl.length; q += 2) { const a = fl[q] * ux + fl[q + 1] * uy, b = fl[q + 1] * ux - fl[q] * uy; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; }
    const S = (a1 - a0) * (b1 - b0); if (!best || S < best.S) best = { S, ux, uy, a: (a0 + a1) / 2, b: (b0 + b1) / 2, ha: (a1 - a0) / 2, hb: (b1 - b0) / 2 };
  }
  if (!best || !(best.S > 0) || area / best.S < 0.6) return semplifica(fl, 6);
  const { ux, uy, a, b } = best, s = Math.sqrt(area / best.S), ha = best.ha * s, hb = best.hb * s, out = [];
  for (const [p, q] of giro > 0 ? [[-1, -1], [1, -1], [1, 1], [-1, 1]] : [[-1, -1], [-1, 1], [1, 1], [1, -1]]) { const A = a + p * ha, B = b + q * hb; out.push(A * ux - B * uy, A * uy + B * ux); }
  return out;
}
export const CIECO = -20000;                      // un vertice senza finestre
const VETRO = [0.03, 0.043, 0.055], QUOTA_VETRO = 0.15;   // da più lontano: il muro col suo sesto di vetro, senza disegnarlo
/** un edificio nella sua maglia: pareti (normali in fondo, dal verso dei triangoli) e tetto piano (da lontano basta).
 *  W, g: anche le finestre, { piani, campata } del suo stile */
function edificio(P, C, fl, zb, zt, zr, m, t, W = null, g = null) {
  const n = fl.length / 2;
  for (let k = 0; k < n; k++) {
    const ax = fl[k * 2], ay = fl[k * 2 + 1], bx = fl[((k + 1) % n) * 2], by = fl[((k + 1) % n) * 2 + 1];
    P.push(ax, zb, -ay, bx, zb, -by, bx, zt, -by, ax, zb, -ay, bx, zt, -by, ax, zt, -ay);
    for (let q = 0; q < 6; q++) C.push(m[0], m[1], m[2]);
    if (!W) continue;
    const L = Math.hypot(bx - ax, by - ay), u = g && L > 1.8 ? Math.max(1, Math.round(L / g.campata)) * 100 : 0, v = g ? g.piani * 100 : 0;
    if (u) W.push(0, 0, u, 0, u, v, 0, 0, u, v, 0, v); else for (let q = 0; q < 6; q++) W.push(0, CIECO);
  }
  const tri = earcut(fl);
  for (let q = 0; q < tri.length; q += 3) for (const v of [tri[q], tri[q + 2], tri[q + 1]]) {
    P.push(fl[v * 2], zr, -fl[v * 2 + 1]); C.push(t[0], t[1], t[2]); W?.push(0, CIECO);
  }
}
/** la misura che si vede da lontano: l'altezza, o il lato corto della pianta se è di più */
function misura(fl, h) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let k = 0; k < fl.length; k += 2) { x0 = Math.min(x0, fl[k]); x1 = Math.max(x1, fl[k]); y0 = Math.min(y0, fl[k + 1]); y1 = Math.max(y1, fl[k + 1]); }
  return Math.max(h, Math.min(x1 - x0, y1 - y0));
}
onmessage = async (e) => {
  const { url, zref } = e.data;
  const towers = e.data.skyline && import('./engine/skyline.js').catch(err => console.warn('skyline', err));
  let S;
  try { const r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) throw new Error(r.status); S = await r.json(); }
  catch (err) { postMessage({ errore: String(err) }); return; }
  const blocchi = new Map(), lontani = e.data.lontani ? new Map() : null, lontanissimi = lontani && new Map();
  // un edificio del quadrato lontano: i triangoli da `da` in poi delle liste P, C
  const lontano = (dove, i, j, s, P, C, da) => {
    const k = (i >> 3) + ',' + (j >> 3);
    let L = dove.get(k); if (!L) dove.set(k, (L = []));
    const n = P.length - da, p = new Float32Array(n), c = new Uint8Array(n);      // giri semplici: «from» con una funzione costava metà del lavoro
    for (let q = 0; q < n; q++) { p[q] = P[da + q]; c[q] = Math.round(Math.min(1, C[da + q]) * 255); }
    L.push({ s, P: p, C: c });
  };
  const vicini = e.data.vicini !== false;
  const appendSkyline = (await towers)?.appendSkyline;
  const high = appendSkyline && await import('./engine/high-rise.js');
  const skyline = appendSkyline && { P: [], C: [], owner: [] };
  const grammatiche = lontani && (S.stili || []).map((nome) => STILI[nome]);
  for (const row of S.v) {
    const [i, j, z0, h, falde, st, fl0, tinta] = row;             // tinta: il colore del tetto sull'ortofoto, se si vede
    let fl = fl0, n = fl.length / 2;
    if (n > 3 && fl[0] === fl[fl.length - 2] && fl[1] === fl[fl.length - 1]) { fl = fl.slice(0, -2); n--; }
    if (n < 3) continue;
    const zb = z0 - zref - 0.3, zt = z0 - zref + h, k0 = 0.9 + R() * 0.15, kt = 0.9 + R() * 0.18;
    if (skyline && appendSkyline(skyline, row, zref, rgb, earcut)) continue;
    const bk = (i >> 2) + ',' + (j >> 2);
    let B = blocchi.get(bk); if (!B) { B = new Map(); if (vicini) blocchi.set(bk, B); }
    const tk = i + ',' + j; let T = B.get(tk); if (!T) B.set(tk, (T = { P: [], C: [], W: lontani && [] }));   // vicini false: B e T si buttano
    const { P, C, W } = T, da = P.length;
    // Tall district buildings use the existing district buffer and mask.
    const building = high && high.highRiseOutline(row);
    if (building) {
      const cap = high.crown(building, fl);
      const eaves = h - (cap?.rise || 0);
      for (let k=0; k<fl.length; k+=2) {
        const l=(k+2)%fl.length;
        const ax=fl[k], ay=-fl[k+1], bx=fl[l], by=-fl[l+1];
        high.highRiseBands(building,eaves,Math.hypot(ax-bx,ay-by),(lo,hi,colour)=>{
          const a=lo===0 ? zb : z0-zref+lo, b=z0-zref+hi, c=rgb(colour);
          P.push(ax,a,ay,bx,a,by,bx,b,by,ax,a,ay,bx,b,by,ax,b,ay);
          for (let v=0;v<6;v++) C.push(...c);
        });
      }
      if (cap) {
        const c=rgb(cap.colour);
        cap.emit(zt,(a,b,d)=>{P.push(...a,...b,...d); C.push(...c,...c,...c);});
      } else {
        const c=rgb(0x9a968e);
        for (const k of earcut(fl)) {P.push(fl[k*2],zt,-fl[k*2+1]); C.push(...c);}
      }
      if (W) while (W.length / 2 < P.length / 3) W.push(0, CIECO);
      if (lontani) for (const dove of [lontani, lontanissimi]) lontano(dove, i, j, misura(fl, h), P, C, da);   // le torri come sono
      continue;
    }
    const G = grammatiche?.[st], conFinestre = G && G.piano < 20 && h > 2.4;      // un capannone, una chiesa: muri ciechi
    const m = G ? rgb(st === 1 && k0 > 1.0275 ? G.mattoni : G.muri[Math.floor((kt - 0.9) / 0.18 * G.muri.length)]).map((c) => c * 0.93)   // come gen.js: uno del catalogo, un mattone ogni sei
      : rgb(MURI[st] || 0xe6dcc8).map((c) => c * k0), t = tinta !== undefined ? rgb(tinta) : rgb(falde ? 0xa05a42 : (st === 4 ? 0xa9b0b6 : 0xa59e92)).map((c) => c * kt);
    const zr = zt + (falde ? 0.6 : 0);
    edificio(P, C, fl, zb, zt, zr, m, t, W, conFinestre ? { campata: G.campata, piani: Math.max(1, 1 + Math.round((h - G.piano0) / G.piano)) } : null);
    if (lontani) {
      const s = misura(fl, h), medio = conFinestre ? m.map((c, q) => c + (VETRO[q] - c) * QUOTA_VETRO) : m;
      for (const [dove, pianta] of [[lontani, semplifica(fl, 2)], [lontanissimi, rettangolo(fl)]]) {
        const P2 = [], C2 = []; edificio(P2, C2, pianta, zb, zt, zr, medio, t); lontano(dove, i, j, s, P2, C2, 0);
      }
    }
  }
  const out = [], tr = [], ordine = [], finestre = [];
  if (skyline?.P.length) blocchi.set('skyline', skyline);
  for (const [k, B] of blocchi) {
    // un tassello dopo l'altro: chi disegna salta quelli già completi (tessere: [i, j, fine in vertici])
    const pezzi = B instanceof Map ? [...B] : [[null, B]], tessere = [];
    const n = pezzi.reduce((s, [, t]) => s + t.P.length, 0), P = new Float32Array(n), C = new Float32Array(n);
    let q = 0;
    for (const [tk, t] of pezzi) { P.set(t.P, q); C.set(t.C, q); q += t.P.length; if (tk) tessere.push([...tk.split(',').map(Number), q / 3]); }
    let w = null; if (lontani && tessere.length) { w = new Int16Array(P.length / 3 * 2); let e = 0; for (const [, t] of pezzi) { w.set(t.W, e); e += t.W.length; } tr.push(w.buffer); }
    finestre.push(w);
    const N = normali(P), block = [k, P, N, C];
    ordine.push(tessere.length ? tessere : null);
    out.push(block); tr.push(P.buffer, N.buffer, C.buffer);
    if (B.owner) {
      const owner = new Int16Array(B.owner);
      block.push(owner); tr.push(owner.buffer);
    }
  }
  const quadrati = (dove) => [...dove || []].map(([k, L]) => {   // il più grande per primo
    L.sort((a, b) => b.s - a.s);
    const n = L.reduce((s, x) => s + x.P.length, 0), P = new Float32Array(n), C = new Uint8Array(n), misure = new Float32Array(L.length), fine = new Uint32Array(L.length);
    let q = 0;
    L.forEach((x, i) => { P.set(x.P, q); C.set(x.C, q); q += x.P.length; misure[i] = x.s; fine[i] = q / 3; });
    const N0 = normali(P), N = new Int8Array(N0.length); for (let k = 0; k < N.length; k++) N[k] = Math.round(N0[k] * 127);
    tr.push(P.buffer, N.buffer, C.buffer, misure.buffer, fine.buffer); return [k, P, N, C, misure, fine];
  });
  postMessage(lontani ? { blocchi: out, lontani: quadrati(lontani), lontanissimi: quadrati(lontanissimi), tessere: ordine, finestre } : { blocchi: out }, tr);
};
