// Dati del plastico della pagina dei record: la pista e il posto intorno come sono nel gioco, in una forma sola per le
// piste voxel (Track + data/monza.json o spa.json) e per quelle dei pacchetti di Circuit Studio (circuito, versione,
// contesto, terreno). Niente di inventato dove il gioco ha il dato vero: bordi, cordoli, vie di fuga, corsia box,
// barriere, edifici, alberi, tribune, terreno. Coordinate della fisica: x est, z = −nord, y quota (m).
//
// mappa = { id, tema, asse, superfici, cordoli, traguardo, edifici, alberi, tribune, barriere, oggetti, suolo?, quota(x, z), acqua(x, z) }
//  - asse: { n, x, y, z, nx, nz (normale a destra), wl, wr (bordi dal centro), i0 (traguardo), sopra (ponte) }
//  - superfici: [{ tipo, anello: [[x, z], …] }] da dipingere sul terreno, in ordine
//  - cordoli, traguardo: [{ anello, colore }] sulla pista, in rilievo
//  - edifici, tribune: [{ anello, h, y0 (quota della base o NaN), tipo }]; alberi: [[x, z, h, tipo?], …]
//  - barriere: [{ punti: [[x, z], …], tipo }]
//  - oggetti (piste voxel): scatole dello scenario del gioco [x1, z1, … x4, z4, y0, y1, tetto, parete]
//  - suolo (piste voxel): biomi del gioco a celle { x0, z0, R, W, H, bioma, colori }
import { SURF, BAR } from '../../sim/track.js';
import { quotaNaturale, mare, fbm } from '../trackmesh.js';
import { Terreno } from '../../../cs/viewer/src/dati/terreno.js';
import { mulberry32 } from '../../sim/race.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const TIPO_FUGA = { [SURF.GRASS]: 'erbafuga', [SURF.GRAVEL]: 'ghiaia', [SURF.RUNOFF]: 'fuga', [SURF.SIDEWALK]: 'marciapiede' };
const TIPO_BAR = { [BAR.GUARDRAIL]: 'guardrail', [BAR.WALL]: 'muro', [BAR.TECPRO]: 'assorbitore', [BAR.FENCE]: null };

/** quadrilatero fra due campioni dell'asse, da d0 a d1 metri dal centro (lato +1 destra, −1 sinistra) */
function quad(A, i, d0, d1, lato, j = (i + 1) % A.n) {
  const p = (k, d) => [A.x[k] + A.nx[k] * d * lato, A.z[k] + A.nz[k] * d * lato];
  return [p(i, d0), p(j, d0), p(j, d1), p(i, d1)];
}

/** striscia lungo una polilinea [[x, z], …] larga w (per corsie, strade, l'anello di Monza) */
function striscia(punti, w) {
  const sx = [], dx = [];
  for (let k = 0; k < punti.length; k++) {
    const a = punti[Math.max(0, k - 1)], b = punti[Math.min(punti.length - 1, k + 1)];
    let tx = b[0] - a[0], tz = b[1] - a[1]; const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
    const ww = Array.isArray(w) ? w[k] : [w / 2, w / 2];
    sx.push([punti[k][0] + tz * ww[0], punti[k][1] - tx * ww[0]]); dx.push([punti[k][0] - tz * ww[1], punti[k][1] + tx * ww[1]]);
  }
  return [...sx, ...dx.reverse()];
}

// ------------------------------------------------------------------------------------------------ piste voxel

/** asse dal Track: centro, normali a destra, bordi simmetrici */
function asseDaTrack(t) {
  const n = t.n, A = { n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), nx: new Float32Array(n), nz: new Float32Array(n), wl: new Float32Array(n), wr: new Float32Array(n), sopra: new Uint8Array(n) };
  for (let i = 0; i < n; i++) {
    A.x[i] = t.px[i]; A.y[i] = t.py[i]; A.z[i] = t.pz[i]; A.nx[i] = t.nx[i]; A.nz[i] = t.nz[i]; A.wl[i] = A.wr[i] = t.w[i] / 2;
  }
  A.i0 = Math.round(t.startS / t.step) % n;
  return A;
}

/** vie di fuga e corsia box dai bordi del Track; cordoli a strisce dove ci sono */
function bordiDaTrack(t, A, M) {
  const blocco = t._kerbBlocco > 1.2 ? t._kerbBlocco : 2.4;
  for (const [E, lato] of [[t.L, -1], [t.R, 1]]) {
    for (let i = 0; i < A.n; i++) {
      const hw = t.w[i] / 2, k = E.kerb[i], tipo = TIPO_FUGA[E.run[i]];
      if (E.runW[i] > 0.3 && tipo) M.superfici.push({ tipo, anello: quad(A, i, hw + k - 0.05, hw + k + E.runW[i], lato) });
      if (k > 0.05) M.cordoli.push({ anello: quad(A, i, hw - 0.02, hw + k, lato), colore: Math.floor((i * t.step) / blocco) % 2 ? 'rosso' : 'bianco' });
      if (E.pitC?.[i] > 0) { const c = E.pitC[i], w = (t.pit.w || 12) / 2; M.superfici.push({ tipo: 'box', anello: quad(A, i, c - w, c + w, lato) }); }
    }
  }
  // barriere: polilinee alla distanza della barriera, interrotte dove cambia tipo o salta
  for (const [E, lato] of [[t.L, -1], [t.R, 1]]) {
    let cur = null;
    for (let k = 0; k <= A.n; k++) {
      const i = k % A.n, tipo = E.nobar?.[i] ? null : TIPO_BAR[E.bar[i]], d = E.barD[i];
      const p = [A.x[i] + A.nx[i] * d * lato, A.z[i] + A.nz[i] * d * lato];
      if (cur && (tipo !== cur.tipo || Math.hypot(p[0] - cur.punti.at(-1)[0], p[1] - cur.punti.at(-1)[1]) > 12)) { if (cur.punti.length > 1) M.barriere.push(cur); cur = null; }
      if (!tipo) continue;
      if (!cur) cur = { tipo, punti: [p] };
      else if (k % 2 === 0 || k === A.n) cur.punti.push(p);
    }
    if (cur?.punti.length > 1) M.barriere.push(cur);
  }
}

/** traguardo a scacchi sulla pista (piste voxel) */
function scacchiTraguardo(A, M) {
  const i = A.i0, j = (i + 1) % A.n, file = 2, col = 10;
  const tx = A.x[j] - A.x[i], tz = A.z[j] - A.z[i], l = Math.hypot(tx, tz) || 1, ux = tx / l, uz = tz / l, w = A.wl[i] + A.wr[i], q = 1.2;
  for (let r = 0; r < file; r++) for (let c = 0; c < col; c++) {
    const d0 = -A.wl[i] + (c / col) * w, d1 = d0 + w / col, a0 = (r - 1) * q, a1 = a0 + q;
    const P = (d, a) => [A.x[i] + A.nx[i] * d + ux * a, A.z[i] + A.nz[i] * d + uz * a];
    M.traguardo.push({ anello: [P(d0, a0), P(d1, a0), P(d1, a1), P(d0, a1)], colore: (r + c) % 2 ? 'nero' : 'bianco' });
  }
}

/** quota del terreno come nel gioco (TrackWorld.heightAt): la pista vicino, il paesaggio lontano */
function quotaDaTrack(t) {
  const T = t.def.terreno || null, TL = t.def.terrenoLontano || null;
  return (x, z) => {
    const nat = quotaNaturale(t.id, x, z, T, TL), f = t.nearest(x, z, 800);
    if (f.i < 0) return nat;
    const side = (x - t.px[f.i]) * t.nx[f.i] + (z - t.pz[f.i]) * t.nz[f.i] >= 0 ? 1 : -1, E = side > 0 ? t.R : t.L;
    const bar = Math.max(E.barD[f.i], E.pitC?.[f.i] ? E.pitC[f.i] + 8 : 0), base = t.py[f.i] - 0.3;
    const k = T ? smooth(bar + 0.5, bar + 14, f.dist) : smooth(bar + 3, bar + 85, f.dist);
    if (t.id === 'porto' && mare(t.id, x, z) && f.dist > bar + 2) return -7;
    return base + (nat - base) * k;
  };
}

/** alberi delle piste voxel: dove li mette il gioco (le chiome del LiDAR a Spa, i boschi a rumore altrove) */
function alberiDaTrack(t, quota) {
  const out = [], b = t.bounds, rnd = mulberry32(7 + t.n), J = t.def.json;
  const libero = (x, z, m) => { const f = t.nearest(x, z, 400); if (f.i < 0) return true; const E = (x - t.px[f.i]) * t.nx[f.i] + (z - t.pz[f.i]) * t.nz[f.i] >= 0 ? t.R : t.L; return f.dist > Math.max(E.barD[f.i], E.pitC?.[f.i] ? E.pitC[f.i] + 8 : 0) + m; };
  if (t.id === 'spa' && J?.chiome) {
    const dec = (g) => { const s = atob(g.dati), h = new Float32Array(s.length); for (let k = 0; k < s.length; k++) { const v = s.charCodeAt(k); h[k] = v === 255 ? NaN : v / 10; } return { ...g, h }; };
    for (const g of [dec(J.chiome), J.chiome_lontane && dec(J.chiome_lontane)]) {
      if (!g) continue;
      const passo = Math.max(1, Math.round(18 / g.passo));
      for (let j = 0; j < g.nz; j += passo) for (let i = 0; i < g.nx; i += passo) {
        const h = g.h[j * g.nx + i];
        if (!(h >= 4)) continue;
        const x = g.x0 + (i + rnd()) * g.passo, z = g.z0 + (j + rnd()) * g.passo;
        if (g === J.chiome_lontane || libero(x, z, 3)) out.push([x, z, Math.min(30, h)]);
      }
      if (out.length) break;   // le lontane solo se mancano le vicine
    }
    return out;
  }
  const passo = t.id === 'monza' ? 19 : 16;
  for (let z = b.minz - 500; z < b.maxz + 500; z += passo) for (let x = b.minx - 500; x < b.maxx + 500; x += passo) {
    const jx = x + (rnd() - 0.5) * passo * 0.9, jz = z + (rnd() - 0.5) * passo * 0.9;
    let ok;
    if (t.id === 'monza') ok = fbm(jx / 140, jz / 140) >= 0.38;
    else if (t.id === 'colline') ok = fbm(jx / 180 + 4, jz / 180 + 1) >= 0.5;
    else if (t.id === 'porto') ok = !mare(t.id, jx, jz) && quota(jx, jz) > 9 && rnd() < 0.55;
    else ok = rnd() < 0.2;
    if (ok && libero(jx, jz, 10)) out.push([jx, jz, 10 + rnd() * 10]);
  }
  return out;
}

/** Monza e Spa: tribune, edifici, anello, corsia, boschi, altre piste dai loro JSON (con lo scenario del gioco
 *  fotografato, `conScenario`, tribune edifici e boschi vengono da lì: qui solo quello che si dipinge per terra) */
function extraDaJson(t, M, conScenario = false) {
  const J = t.def.json;
  if (!J) return;
  if (!conScenario) for (const tr of J.tribune || []) if (tr.pts?.length > 2) M.tribune.push({ anello: tr.pts, h: tr.h || 11, y0: Number.isFinite(tr.y) ? tr.y : NaN });
  if (!conScenario) for (const e of J.edifici || []) if (e.pts?.length > 2) M.edifici.push({ anello: e.pts, h: e.h > 1 ? e.h : 9, y0: Number.isFinite(e.y) ? e.y : NaN, tipo: e.tipo === 'yes' ? 'altro' : e.tipo || 'altro' });
  if (!conScenario) for (const b of J.boschi || []) if (b.length > 2) M.superfici.unshift({ tipo: 'bosco', anello: b });
  for (const a of J.anello || []) if (a.pts?.length > 1) M.superfici.push({ tipo: 'anello', anello: striscia(a.pts, 14) });
  for (const a of J.altre_piste || []) if (a.pts?.length > 1) M.superfici.push({ tipo: 'strada', anello: striscia(a.pts, 8) });
  if (t.id === 'monza' && J.box?.length > 1) M.superfici.push({ tipo: 'box', anello: striscia(J.box, 12) });
  const C = J.corsia;
  if (C?.punti?.length > 1) {
    M.superfici.push({ tipo: 'box', anello: striscia(C.punti.map((p) => [p[0], p[2]]), C.punti.map((_, k) => [C.sx[k], C.dx[k]])) });
    if (!conScenario) for (const e of C.edificio_box || []) {
      const P = (u, v) => [e.x + e.tx * u + e.nx * v, e.z + e.tz * u + e.nz * v], u = e.lungo / 2, v = e.prof / 2;
      M.edifici.push({ anello: [P(-u, -v), P(u, -v), P(u, v), P(-u, v)], h: e.alto || 10, y0: e.y, tipo: 'box' });
    }
  }
  for (const b of J.barriere || []) if (b.pts?.length > 1) M.barriere.push({ tipo: b.tipo === 'wall' ? 'muro' : b.tipo === 'tyres' ? 'pneumatici' : 'guardrail', punti: b.pts });
}

/**
 * lo scenario del gioco fotografato da tools/plastico-scenario.py (data/plastico/<pista>.json): scatole coi colori veri,
 * alberi con la specie, suolo a celle di 6 m (biomi del gioco). null se il file non c'è
 */
async function scenarioDi(id) {
  try {
    const r = await fetch(new URL(`data/plastico/${id}.json`, document.baseURI));
    if (!r.ok) return null;
    const J = await r.json(), S = J.suolo, bioma = new Uint8Array(S.W * S.H);
    for (let k = 0, q = 0; k < S.corse.length; k += 2) { bioma.fill(S.corse[k], q, q + S.corse[k + 1]); q += S.corse[k + 1]; }
    return { oggetti: J.oggetti, alberi: J.alberi, suolo: { ...S, bioma } };
  } catch (e) { console.warn('scenario del plastico', id, e); return null; }
}

/** mappa di una pista voxel (Monza, Spa, Porto Azzurro, Colline) dal suo Track e dallo scenario fotografato del gioco */
export async function mappaDaTrack(t) {
  const A = asseDaTrack(t), quota = quotaDaTrack(t), sc = await scenarioDi(t.id);
  const M = { id: t.id, tema: t.id, asse: A, superfici: [], cordoli: [], traguardo: [], edifici: [], alberi: [], tribune: [], barriere: [], oggetti: [], quota, acqua: () => NaN };
  bordiDaTrack(t, A, M);
  scacchiTraguardo(A, M);
  // Spa: le barriere vere del JSON al posto di quelle ricostruite dal Track
  if (t.def.json?.barriere?.length) M.barriere = [];
  extraDaJson(t, M, !!sc);
  if (sc) { M.oggetti = sc.oggetti; M.alberi = sc.alberi; M.suolo = sc.suolo; } else M.alberi = alberiDaTrack(t, quota);
  if (t.id === 'porto') M.acqua = (x, z) => (mare(t.id, x, z) ? 0.15 : NaN);
  if (t.id === 'colline') M.acqua = (x, z) => (Math.hypot(x + 305 * 1.45, z - 62 * 1.45) < 115 ? 9.2 : NaN);
  return M;
}

// ------------------------------------------------------------------------------------------------ pacchetti

const BASE = 'cs/pacchetti/';
const daPacchetto = ([x, y]) => [x, -y];

/** carica i file del pacchetto che servono al plastico (niente versione A, riferimenti, ortofoto) */
async function caricaFile(id, ver) {
  const json = async (f) => { const r = await fetch(`${BASE}${id}/${f}`, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${f}: HTTP ${r.status}`); return r.json(); };
  const circuito = await json('circuito.json');
  const v = circuito.versioni[ver] || Object.values(circuito.versioni).at(-1);
  const [versione, contesto, comune, tb] = await Promise.all([
    json(v.file), json(circuito.contesto.file), json(circuito.comune.file).catch(() => null),
    fetch(`${BASE}${id}/${circuito.terreno.file}`, { cache: 'no-cache' }).then((r) => r.arrayBuffer()),
  ]);
  return { circuito, versione, contesto, comune, terreno: new Terreno(circuito.terreno, tb) };
}

/** asse del pacchetto nelle coordinate della fisica, coi bordi veri della versione */
function asseDaPacchetto(C, V) {
  const P = C.asse.punti, n = P.length, bp = V.bordi_pista;
  const A = { n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), nx: new Float32Array(n), nz: new Float32Array(n), wl: new Float32Array(n), wr: new Float32Array(n), sopra: new Uint8Array(n) };
  for (let i = 0; i < n; i++) {
    const a = P[(i - 1 + n) % n], b = P[(i + 1) % n], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1;
    A.x[i] = P[i][0]; A.z[i] = -P[i][1]; A.y[i] = bp.z?.[i] ?? P[i][2];
    A.nx[i] = ty / l; A.nz[i] = tx / l;                 // normale destra del pacchetto (ty, −tx) portata in (x, −y)
    A.wl[i] = bp.sinistra[i]; A.wr[i] = bp.destra[i];
  }
  A.i0 = Math.round((C.partenza?.traguardo_s || 0) / C.asse.passo_m) % n;
  const ponte = V.livelli?.ponte;
  if (ponte?.s?.length) for (const s of ponte.s) A.sopra[Math.round(s / C.asse.passo_m) % n] = 1;
  return A;
}

const SUP_PACCHETTO = [['campi', 'campo'], ['verde', 'verde'], ['parcheggi', 'parcheggio']];
const SUP_VERSIONE = [['strade', 'strada'], ['pavimenti', 'pavimento'], ['marciapiedi', 'marciapiede'], ['sagrato', 'pavimento'], ['fuga_erba', 'erbafuga'],
  ['fuga_ghiaia', 'ghiaia'], ['fuga_asfalto', 'fuga'], ['corsia_box', 'box'], ['pista', 'pista'], ['linee_bianche', 'linea'], ['segnaletica', 'linea']];

/** mappa di una pista dei pacchetti (Roncacircuit e varianti): id del pacchetto e versione (A/B) */
export async function mappaDaPacchetto(id, ver = 'B') {
  const { circuito: C, versione: V, contesto: X, comune, terreno } = await caricaFile(id, ver);
  const A = asseDaPacchetto(C, V), L = V.livelli || {};
  const anello = (p) => (p.anello || []).map(daPacchetto);
  const M = { id, tema: 'citta', asse: A, superfici: [], cordoli: [], traguardo: [], edifici: [], alberi: [], tribune: [], barriere: [], acqua: () => NaN };
  M.quota = (x, z) => terreno.z(x, -z);
  for (const [k, tipo] of SUP_PACCHETTO) for (const p of X[k] || []) M.superfici.push({ tipo, anello: anello(p) });
  for (const [k, tipo] of SUP_VERSIONE) for (const p of L[k]?.poligoni || []) M.superfici.push({ tipo, anello: anello(p) });
  for (const p of L.cordoli?.poligoni || []) M.cordoli.push({ anello: anello(p), colore: p.colore === 'rosso' ? 'rosso' : 'bianco' });
  for (const p of L.traguardo?.poligoni || []) M.traguardo.push({ anello: anello(p), colore: p.colore === 'nero' ? 'nero' : 'bianco' });
  for (const e of X.edifici || []) M.edifici.push({ anello: anello(e), h: e.h > 0.5 ? e.h : 6, y0: e.base, tipo: e.tipo === 'chiesa' || e.tipo === 'campanile' ? 'culto' : e.uso || 'altro' });
  for (const e of comune?.livelli?.box?.volumi || []) M.edifici.push({ anello: anello(e), h: e.h || 4.5, y0: e.base, tipo: 'box' });
  for (const t of L.pubblico?.tribune || []) {
    if (!t.fronte?.length || !t.dietro?.length) continue;
    M.tribune.push({ anello: [...t.fronte, ...[...t.dietro].reverse()].map(daPacchetto), h: Math.max(3, (t.file || 8) * 0.42), y0: NaN });
  }
  const TB = { pneumatici: 'pneumatici', assorbitore: 'assorbitore', guardrail: 'guardrail', parapetto: 'muro', barriera: 'muro' };
  for (const l of L.barriere?.linee || []) if (TB[l.tipo] && l.punti?.length > 1) M.barriere.push({ tipo: TB[l.tipo], punti: l.punti.map(daPacchetto) });
  for (const a of X.alberi || []) if (Array.isArray(a)) M.alberi.push([a[0], -a[1], (a[3] & 4 ? 0.45 : 1) * Math.max(4, Math.min(22, a[2] || 8))]);
  return M;
}

const cache = new Map();
/**
 * mappa della pista (voce di app.piste): `trackDi(pista)` dà il Track delle piste voxel. Le ultime tre restano in
 * memoria (tornare su una pista non ricarica i file del pacchetto).
 */
export async function mappaPista(pista, trackDi, ver = 'B') {
  const k = `${pista.id}|${ver}`;
  if (!cache.has(k)) {
    const p = pista.mondo === 'voxel' ? mappaDaTrack(trackDi(pista)) : mappaDaPacchetto(pista.id, ver);
    cache.set(k, p);
    p.catch(() => cache.delete(k));
    while (cache.size > 3) cache.delete(cache.keys().next().value);
  }
  return cache.get(k);
}
