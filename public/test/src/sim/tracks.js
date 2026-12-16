// Definizioni dei circuiti. Coordinate: x = est, z = sud, y = quota (metri).
// bank: inclinazione trasversale (rad), >0 = lato destro più alto.
import { SURF, BAR } from './track.js';
import { smoothClosed } from './spline.js';

// ------------------------------------------------------------------ PORTO
// Cittadino sul lungomare: rettilineo sul mare, Curva del Faro, salita fra i palazzi,
// Tornante di San Rocco, discesa al Duomo, Galleria, Chicane del Porto, Banchina, Curva della Lanterna.
const P = (x, y, z, w = 12, bank = 0) => ({ x, y, z, w, bank });
export const PORTO = {
  id: 'porto',
  nome: 'Porto Azzurro',
  sottotitolo: 'Cittadino · lungomare, tunnel e tornanti',
  stile: 'citta',
  ctrl: [
    P(-520, 2, 0, 13), P(-300, 2, 0, 13), P(-60, 2, 1, 13), P(180, 2, 1, 13), P(330, 2, 0, 13),
    // Curva del Faro (sinistra, verso nord)
    P(392, 2.4, -14, 12), P(418, 3.4, -58, 12),
    // Salita dei Pescatori
    P(424, 8, -140, 11), P(412, 13.5, -210, 11), P(428, 19, -282, 11),
    // Tornante di San Rocco
    P(434, 21.5, -318, 11), P(420, 22.5, -340, 11), P(396, 23, -344, 11), P(377, 22.5, -326, 11), P(374, 21.5, -298, 11),
    // Discesa del Duomo, curva a destra verso ovest
    P(372, 20, -262, 11), P(352, 17.5, -228, 11), P(306, 15.5, -210, 11.5), P(228, 13.5, -214, 11.5),
    // Piazza (esse)
    P(168, 12.5, -228, 11), P(128, 12, -210, 11), P(86, 11.6, -224, 11), P(20, 11, -220, 12),
    // Galleria (curvone a sinistra in discesa)
    P(-70, 10, -214, 12), P(-160, 8, -194, 12), P(-228, 6, -160, 12), P(-266, 4.2, -118, 12),
    // Chicane del Porto
    P(-282, 3.2, -86, 11), P(-306, 2.6, -70, 11), P(-332, 2.2, -58, 11),
    // Banchina verso ovest
    P(-420, 2, -54, 12), P(-510, 2, -52, 12),
    // Curva della Lanterna (tornante a sinistra)
    P(-566, 2, -48, 12), P(-594, 2, -28, 12), P(-590, 2, -6, 12), P(-562, 2, 1, 13),
  ],
  startS: 520,
  tunnel: [[-20, -250]], // x (da, a) coperti: usato dallo scenario
  curve: [
    { name: 'Curva del Faro', s: 0 }, { name: 'Tornante di San Rocco', s: 0 },
    { name: 'Piazza del Duomo', s: 0 }, { name: 'Galleria', s: 0 },
    { name: 'Chicane del Porto', s: 0 }, { name: 'Curva della Lanterna', s: 0 },
  ],
  curvaAt: [[392, -14], [396, -344], [128, -210], [-160, -194], [-306, -70], [-594, -28]],
  override: [],
  overrideXZ: [
    // vie di fuga asfaltate dritte nelle curve principali (lato esterno)
    { at: [392, -14], r: 70, lato: 'R', run: SURF.RUNOFF, runW: 9, bar: BAR.TECPRO },
    { at: [400, -340], r: 45, lato: 'R', run: SURF.RUNOFF, runW: 7, bar: BAR.TECPRO },
    { at: [-306, -70], r: 40, lato: 'B', run: SURF.RUNOFF, runW: 6, bar: BAR.TECPRO },
    { at: [-590, -28], r: 50, lato: 'R', run: SURF.RUNOFF, runW: 8, bar: BAR.TECPRO },
  ],
  luce: { mare: true },
};

// ------------------------------------------------------------------ COLLINE
// Permanente fra vigne e cipressi, ~4 km, 38 m di dislivello.
const S = 1.45;
const C = (x, y, z, w = 13, bank = 0) => ({ x: x * S, y, z: z * S, w, bank });
export const COLLINE = {
  id: 'colline',
  nome: 'Autodromo delle Colline',
  sottotitolo: 'Permanente · saliscendi, Cavatappi, spalti',
  stile: 'permanente',
  profiloIA: 'colline',
  // corsia box a sinistra del rettilineo (startS = 470)
  pit: { lato: 'L', da: 470 - 330, a: 470 + 250, d: 17, w: 9, rIn: 95, rOut: 95 },
  ctrl: [
    // rettilineo dei box (verso est)
    C(-300, 20, 0, 15), C(-60, 20, 0, 15), C(200, 20, 0, 15), C(440, 20, 2, 14),
    // Curvone (destra veloce, in discesa)
    C(560, 18.5, 24, 13, -0.05), C(632, 15.5, 92, 13, -0.05), C(652, 13, 160, 13),
    // Esse delle Vigne
    C(624, 10.5, 226, 12), C(660, 8, 292, 12), C(700, 5.5, 346, 12),
    // Tornante della Pieve (destra)
    C(712, 3.5, 396, 12), C(690, 2.5, 432, 12), C(646, 2, 440, 12),
    // Rettilineo del Fiume (verso ovest)
    C(520, 3, 446, 13), C(360, 6, 452, 13), C(220, 9, 444, 13),
    // Curva della Cappella (destra, inizio salita)
    C(140, 11, 426, 12), C(102, 15, 384, 12),
    // Salita dei Cipressi
    C(86, 22, 318, 12), C(92, 30, 256, 12), C(106, 36.5, 206, 12), C(110, 39.5, 176, 12),
    // Cavatappi (sinistra-destra in picchiata)
    C(98, 39.5, 150, 11.5), C(76, 36.5, 136, 11.5), C(70, 32.5, 116, 11.5), C(80, 28.5, 94, 11.5),
    C(66, 25.5, 70, 12),
    // Curva del Mulino (sinistra larga, verso ovest)
    C(20, 22, 74, 13), C(-60, 19, 96, 13), C(-160, 17, 112, 13),
    // Curva del Lago (destra lunga, rientro sul rettilineo)
    C(-262, 16.5, 112, 13, -0.06), C(-340, 17.5, 82, 13, -0.06), C(-366, 18.5, 36, 13, -0.04), C(-344, 19.5, 6, 14),
  ],
  startS: 470,
  curvaAt: [[600 * S, 60 * S], [640 * S, 260 * S], [690 * S, 432 * S], [120 * S, 410 * S],
    [80 * S, 125 * S], [-60 * S, 96 * S], [-340 * S, 82 * S]],
  curve: [
    { name: 'Curvone' }, { name: 'Esse delle Vigne' }, { name: 'Tornante della Pieve' },
    { name: 'Curva della Cappella' }, { name: 'Cavatappi' }, { name: 'Curva del Mulino' }, { name: 'Curva del Lago' },
  ],
  override: [],
  overrideXZ: [
    // muretto dei box a sinistra del rettilineo
    { seg: [[-260 * S, 0], [380 * S, 0]], lato: 'L', run: SURF.RUNOFF, runW: 2.5, bar: BAR.WALL, kerb: 0 },
    // tribuna a destra del rettilineo: erba stretta e rete
    { seg: [[-200 * S, 0], [360 * S, 0]], lato: 'R', run: SURF.GRASS, runW: 6, bar: BAR.FENCE, kerb: 0 },
    // via di fuga asfaltata al Tornante della Pieve
    { at: [700 * S, 420 * S], r: 70, lato: 'L', run: SURF.RUNOFF, runW: 26, bar: BAR.TECPRO },
  ],
};

// ------------------------------------------------------------------ MONZA (dati reali)
export function monzaDef(json) {
  const samples = json.centro.map((p, i) => ({ x: p[0], y: p[1], z: p[2], w: json.larghezze[i] }));
  const L = json.lunghezza;
  const at = (name) => (json.curve.find((c) => c.name === name) || { s: 0 }).s;
  const r = at('Variante del Rettifilo'), alb = at('Curva Alboreto');
  return {
    id: 'monza',
    nome: 'Monza',
    sottotitolo: `Scala 1:1 · ${(L / 1000).toFixed(3).replace('.', ',')} km · dati reali OpenStreetMap`,
    stile: 'monza',
    samples,
    startS: 0,
    curve: json.curve.map((c) => ({ name: c.name === 'Curva Alboreto' ? 'Parabolica (Curva Alboreto)' : c.name === 'Curva Biassono' ? 'Curva Grande (Biassono)' : c.name, s: c.s + 40 })),
    // corsia box vera (OpenStreetMap proiettata sulla pista): a destra, si stacca a 556 m dal traguardo e rientra a 164 m
    pit: { lato: 'R', da: L - 556, a: 164, d: 18.3, w: 9, rIn: 190, rOut: 145 },
    override: [
      // Rettifilo: muretto box a destra, tribune a sinistra
      { da: L - 330, a: r - 140, lato: 'R', run: SURF.RUNOFF, runW: 3, bar: BAR.WALL, kerb: 0 },
      { da: L - 330, a: r - 140, lato: 'L', run: SURF.GRASS, runW: 5, bar: BAR.FENCE, kerb: 0 },
      // Variante del Rettifilo (destra-sinistra, apici a r+10 e r+42): non si taglia.
      // Interno della 1ª (destra) e della 2ª (sinistra) chiusi da TecPro a 3,7 m dal bordo (dove stavano coi vecchi cordoli
      // da 2,2 m: con quelli veri da 1 m, più vicini, l'IA che stringe l'apice ci finiva contro);
      // via di fuga in asfalto all'esterno della 1ª per chi sbaglia la frenata, che si richiude in diagonale e riporta in pista.
      { da: r - 120, a: r - 45, lato: 'R', run: SURF.RUNOFF, runW: 26, bar: BAR.TECPRO },
      { da: r - 45, a: r - 15, lato: 'R', run: SURF.RUNOFF, runW: [26, 3.7], bar: BAR.TECPRO },
      { da: r - 15, a: r + 28, lato: 'R', run: SURF.RUNOFF, runW: 3.7, bar: BAR.TECPRO },
      { da: r + 28, a: r + 60, lato: 'R', run: SURF.RUNOFF, runW: [3.7, 26], bar: BAR.TECPRO },
      { da: r + 60, a: r + 140, lato: 'R', run: SURF.RUNOFF, runW: 26, bar: BAR.TECPRO },
      { da: r - 120, a: r + 0, lato: 'L', run: SURF.RUNOFF, runW: 26, bar: BAR.TECPRO },
      { da: r + 0, a: r + 45, lato: 'L', run: SURF.RUNOFF, runW: [26, 3.7], bar: BAR.TECPRO },
      { da: r + 45, a: r + 80, lato: 'L', run: SURF.RUNOFF, runW: 3.7, bar: BAR.TECPRO },
      { da: r + 80, a: r + 120, lato: 'L', run: SURF.RUNOFF, runW: [3.7, 7], bar: BAR.TECPRO },
      // Curva Grande / Biassono: ghiaia all'esterno (sinistra)
      { da: r + 420, a: r + 860, lato: 'L', run: SURF.GRAVEL, runW: 20, bar: BAR.TECPRO },
      // Parabolica: ghiaia all'esterno (sinistra)
      { da: alb + 40, a: alb + 520, lato: 'L', run: SURF.GRAVEL, runW: 30, bar: BAR.TECPRO },
    ],
    // 15-12 notte (Gabriele: «su Monza i cordoli sono troppo larghi rispetto a quelli veri», «colora Monza come Spa»):
    // cordoli, fasce verdi e colori letti sull'ortofoto AGEA 2021 della Lombardia (20 cm; tools/monza/agea.py), al
    // posto dei cordoli automatici su tutti e due i lati (1,3 m, 2,2 m nelle varianti)
    cordoli: { colori: [0xf2f2ee, 0xc8201e, 0xf2f2ee, 0x1f8a4c], striscia: 1.6, tratti: MONZA_CORDOLI },
    verde: MONZA_VERDE,
    colori: { tecpro: [0xd0202a, 0xf2f2ee], ghiaia: 'ghiaiaChiara', vernice: 'verde' },
    json,
  };
}

// cordoli veri di Monza (metri della pista del gioco, lato, larghezza): all'interno delle curve ~1 m, in uscita ~1,5 m;
// blocchi rosso-bianco-verde-bianco da ~1,6 m (sulla foto; alla Curva Grande solo rosso-bianchi)
const MONZA_CORDOLI = [
  ['R', 618, 642, 1.0], ['L', 645, 678, 1.0], ['R', 688, 770, 1.0],        // Variante del Rettifilo
  ['R', 1040, 1245, 1.0],                                                   // Curva Grande
  ['R', 1790, 1832, 1.0], ['L', 1835, 1853, 1.0], ['R', 1862, 1886, 1.0], ['L', 1893, 1975, 1.5],   // Roggia
  ['R', 2165, 2272, 1.0], ['L', 2300, 2345, 1.5],                           // Lesmo 1
  ['R', 2548, 2584, 1.0], ['L', 2585, 2705, 1.5],                           // Lesmo 2
  ['R', 3570, 3615, 1.0], ['L', 3628, 3662, 1.0], ['R', 3660, 3797, 1.0], ['L', 3802, 3848, 1.0], ['R', 3855, 3958, 1.5],  // Ascari
  ['R', 4800, 4945, 1.0], ['L', 5130, 5232, 1.5],                           // Parabolica
];
// fasce d'asfalto dipinte di verde dietro i cordoli (lato, da, a, larghezza in metri)
const MONZA_VERDE = [
  ['L', 612, 636, 3.5], ['L', 645, 678, 4.0],
  ['R', 1845, 1990, 2.5],
  ['L', 2300, 2345, 1.5], ['L', 2590, 2705, 1.5],
  ['R', 3650, 3800, 2.0], ['L', 3802, 3848, 1.5], ['R', 3855, 3960, 2.0],
  ['L', 4785, 5232, 2.5],
];


// ------------------------------------------------------------------ SPA-FRANCORCHAMPS (dati reali, 11-12-2026)
// data/spa.json (tools/spa/prepara.py): centro e quote dal LiDAR della Vallonia, larghezze, cordoli, vie di fuga e
// barriere misurati sulle foto aeree 2026 (tools/spa/bordi.py), pendenza laterale vera, terreno vicino (10 m) e lontano
// (60 m). I campioni sono già a passo costante (2,0006 m) e già lisciati (σ 4 m): `esatto`, niente altro lisciamento,
// così Eau Rouge e Raidillon restano quelli del rilievo.

/** griglia del terreno di spa.json → { x0, z0, passo, nx, nz, h: Float32Array (m sopra quota_base, NaN = vuoto) } */
export function decodificaTerreno(t) {
  if (!t) return null;
  let bytes;
  if (typeof atob === 'function') {
    const s = atob(t.dati);
    bytes = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) bytes[i] = s.charCodeAt(i);
  } else bytes = Uint8Array.from(globalThis.Buffer.from(t.dati, 'base64'));
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), N = t.nx * t.nz, h = new Float32Array(N);
  for (let k = 0; k < N; k++) { const v = dv.getInt16(k * 2, true); h[k] = v === -32768 ? NaN : v / 100; }
  return { x0: t.x0, z0: t.z0, passo: t.passo, nx: t.nx, nz: t.nz, h };
}

/** quota bilineare su una griglia decodificata (NaN fuori o se manca un nodo) */
export function quotaGriglia(G, x, z) {
  if (!G) return NaN;
  const fx = (x - G.x0) / G.passo, fz = (z - G.z0) / G.passo;
  const i = Math.floor(fx), j = Math.floor(fz);
  if (i < 0 || j < 0 || i >= G.nx - 1 || j >= G.nz - 1) return NaN;
  const u = fx - i, v = fz - j, k = j * G.nx + i, h = G.h;
  const a = h[k], b = h[k + 1], c = h[k + G.nx], d = h[k + G.nx + 1];
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

// nomi delle curve come si dicono (OSM chiama «Double Gauche» il Pouhon e «Chicane» il Bus Stop)
const NOMI_SPA = { 'Double Gauche': 'Pouhon', Chicane: 'Bus Stop', Bruxelles: 'Bruxelles (Rivage)' };

export function spaDef(json) {
  const n = json.centro.length;
  const samples = json.centro.map((p, i) => ({ x: p[0], y: p[1], z: p[2], w: json.larghezze[i], bank: json.bank[i] }));
  const L = json.lunghezza;
  // curvatura grezza (>0 = destra) per decidere le vie di fuga incerte
  const kap = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = json.centro[(i - 4 + n) % n], b = json.centro[i], c = json.centro[(i + 4) % n];
    const h1 = Math.atan2(b[2] - a[2], b[0] - a[0]), h2 = Math.atan2(c[2] - b[2], c[0] - b[0]);
    let dh = h2 - h1; while (dh > Math.PI) dh -= 2 * Math.PI; while (dh < -Math.PI) dh += 2 * Math.PI;
    kap[i] = dh / 8;
  }
  const lati = {};
  for (const [k, sg] of [['L', -1], ['R', 1]]) {
    const S = json.lati[k];
    const kerb = new Float64Array(n), run = new Uint8Array(n), bar = new Uint8Array(n), barD = new Float64Array(n), paint = new Uint8Array(n), nobar = new Uint8Array(n);
    // esterno di una curva (raggio < 300 m) entro ±60 m: lì l'incerto è quasi sempre ghiaia (le trappole del 2022)
    const esterno = new Uint8Array(n), R = 30;
    for (let i = 0; i < n; i++) if (Math.abs(kap[i]) > 1 / 300 && Math.sign(kap[i]) === -sg) for (let d = -R; d <= R; d++) esterno[(i + d + n) % n] = 1;
    for (let i = 0; i < n; i++) {
      const hw = json.larghezze[i] / 2;
      kerb[i] = Math.max(0, Math.min(2, S.cordolo[i] || 0));
      // 15-12 (tools/spa/dettagli.py): superfici dalla foto; strisce (vernice nero-giallo-rossa) e turchese = asfalto dipinto
      const f = S.fuga[i];
      run[i] = f === 'asfalto' || f === 'strisce' || f === 'turchese' ? SURF.RUNOFF : f === 'erba' ? SURF.GRASS
        : f === 'ghiaia' ? SURF.GRAVEL : esterno[i] ? SURF.GRAVEL : SURF.GRASS;
      paint[i] = f === 'strisce' ? 1 : f === 'turchese' ? 2 : 0;
      const t = S.barriera_tipo[i];
      bar[i] = t === 'muretto' ? BAR.WALL : t === 'rete' ? BAR.FENCE : t === 'guard rail' ? BAR.GUARDRAIL : BAR.TECPRO;
      // 15-12: «nessuna» = dentro La Source, dove oltre la corsia box c'è l'altro ramo: chiudono i muri veri della corsia
      if (t === 'nessuna' || t === 'linea') nobar[i] = 1;   // «linea»: muro vero dalla polilinea (isola di La Source), qui solo la distanza per l'IA
      // nessuna barriera trovata entro 45 m: un muro di gomme a 30 m dal bordo (dove manca, la pista è comunque aperta)
      const d = S.barriera[i] == null ? hw + 30 : S.barriera[i];
      barD[i] = Math.max(hw + kerb[i] + 0.9, d);
    }
    // barriera morbida verso il basso (niente denti da ±30 cm del rilievo) e mai dentro il cordolo
    const sm = smoothClosed(barD, 2);
    for (let i = 0; i < n; i++) barD[i] = Math.max(json.larghezze[i] / 2 + kerb[i] + 0.9, Math.min(barD[i], sm[i] + 0.3));
    // 15-12 notte: uscita box dopo La Source (destra, fino a 470 m): fra pista e muro è asfalto come la pista (la corsia
    // che confluisce e la banchina), non la grana chiara delle vie di fuga → disegno «pista» (paint 3)
    if (k === 'R') for (let i = 0; i < n; i++) { const s = i * L / n; if (s >= 336 && s <= 470 && run[i] === SURF.RUNOFF) paint[i] = 3; }
    // 15-12 notte: punta dell'isola di La Source, dietro il cordolo d'apice la fascia turchese fino al muro (foto)
    if (k === 'R') for (let i = 0; i < n; i++) { const s = i * L / n; if (s >= 226 && s <= 292 && run[i] === SURF.RUNOFF) paint[i] = 2; }
    // 15-12 notte (Gabriele: «un muro nella via di fuga fuori da La Source»): dove la barriera trovata salta da una linea
    // all'altra (TecPro lungo il prato → TecPro della curva, 16 → 35 m) la linea per stazione univa i due punti con un muro
    // finto attraverso la via di fuga. Le stazioni del salto restano senza muro (la distanza resta per l'IA): lì c'è
    // davvero un'apertura (strada di fuga, varco)
    // tratti in cui la linea va di traverso (più di 1,5 m ogni stazione) per più di 8 m in tutto; i gradini piccoli
    // (< 8 m) sono raccordi veri e restano
    let salti = 0;
    for (let i = 0; i < n; i++) {
      const tr0 = (q) => !nobar[q] && !nobar[(q + 1) % n] && Math.abs(barD[(q + 1) % n] - barD[q]) > 1.5;
      if (!tr0(i) || tr0((i - 1 + n) % n)) continue;          // inizio di un tratto di traverso
      let j = i, tot = 0;
      while (tr0(j % n) && j - i < 40) { tot += barD[(j + 1) % n] - barD[j % n]; j++; }
      if (Math.abs(tot) > 8) { for (let q = i + 1; q <= j; q++) nobar[q % n] = 1; salti++; }
    }
    // 15-12 notte: pendenza vera della via di fuga (LiDAR) e fascia d'asfalto dal cordolo prima di ghiaia o erba (Pouhon)
    lati[k] = { kerb, run, bar, barD, paint, nobar, salti,
      pendF: S.pend_fuga ? Float64Array.from(S.pend_fuga) : null, fascia: S.fascia ? Float64Array.from(S.fascia) : null };
  }
  // corsia box: 15-12 quella vera (spa.json corsia: linea OSM + larghezze e muri dalla foto), col tornantino dentro La
  // Source e l'uscita dopo la curva; senza (dati vecchi) la corsia a scostamento fisso che rientrava prima di La Source
  const curve = json.curve.map((c) => ({ name: NOMI_SPA[c.name] || c.name, s: c.s }));
  return {
    id: 'spa',
    nome: 'Spa-Francorchamps',
    sottotitolo: `Scala 1:1 · ${(L / 1000).toFixed(3).replace('.', ',')} km · 102 m di dislivello · LiDAR e foto aeree`,
    stile: 'permanente',
    samples, esatto: true,
    normali: json.normali || null,
    lati,
    profiloIA: 'spa',
    startS: 0,
    curve,
    pit: json.corsia ? { lato: 'R', percorso: json.corsia } : { lato: 'R', da: 6652, a: 215, d: 15.5, w: 9, rIn: 45, rOut: 60 },
    // colori veri di Spa: cordoli gialli e rossi («i colori della Vallonia»), blocchi misurati sulla foto; TecPro rossi e
    // gialli; muri in cemento grezzo (niente fasce blu)
    cordoli: { colori: [0xf2c40c, 0xd0202a], striscia: json.cordoli?.striscia || 2.35 },
    colori: { tecpro: [0xd0202a, 0xf2c40c], muro: [0xc9c6bf, 0xbdb9b1], fuga: 0x5f6266 },
    bankIA: 0,         // la fisica non usa la pendenza laterale per l'aderenza: la traiettoria dell'IA nemmeno
    terreno: decodificaTerreno(json.terreno),
    terrenoLontano: decodificaTerreno(json.terreno_lontano),
    json,
  };
}
