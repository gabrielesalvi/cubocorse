// Vocabolario da casa (viewer/CASA.md, schema in architect/casa.py) → ricetta del motore (gen.js + pezzi.js).
// Un modello piccolo riempie poche parole con parametri semplici (piani interi, frazioni del muro, scelte da elenchi);
// qui diventano facciate, fasce, tetto e pezzi. Le misure vere (pianta, lati, altezza) vengono dal volume.
//
// casa = { stile, piani, colori, tetto, zoccolo, marcapiani, facciate: [{ lato, aperture, balconi, logge, terrazzi,
//          tende, pensiline, rivestimenti, pilastri, portico, scala, pergolato }], abbaini, camini, pannelli, terrazza_tetto }
//
// ONE schema with architect/casa.py: SCHEMA below is the same object, field by field (tests/test_casa_schema.py).
// casa.origine 'generatore' = a building of the generator edited by hand: NOT compiled here (gen.js draws it with the
// generator and the description's openings; only a roof of pieces — capanna, una falda — is compiled here).
// An opening (or balcony) that names an element of the gallery (variante / elemento / parametri) is drawn by the
// catalogue (catalogs/elementi/elementi.js) through gen.js; one that does not is drawn as before.
import { STILI as STILI_GEN } from './catalogo/stili/stili.js';

// ---------------------------------------------------------------- the schema (as architect/casa.py, same order)
export const STILI_CASA = ['villa_tradizionale', 'villa_moderna', 'casa_rurale', 'condominio_anni60', 'palazzina_recente', 'villetta_schiera', 'centro_storico', 'capannone', 'box_auto', 'baracca', 'ricreativo'];
export const STILI_GENERATORE = ['storico', 'dopoguerra', 'contemporaneo', 'rurale', 'industriale', 'commerciale', 'culto', 'stazione', 'servizi'];
export const TETTI = ['padiglione', 'capanna', 'una_falda', 'mansarda', 'piano'];
export const TIPI_APERTURA = ['finestra', 'portafinestra', 'porta', 'portone', 'garage', 'vetrina', 'oblo'];
export const PERSIANE = ['nessuna', 'aperte', 'chiuse', 'tapparella'];
export const MATERIALI_CASA = ['pietra', 'mattoni', 'legno', 'intonaco'];
export const ELEMENTI_GALLERIA = ['finestra', 'portafinestra', 'porta', 'portone', 'garage', 'vetrina'];
export const ORIGINI = ['vocabolario', 'generatore'];
const _x = { type: 'number', minimum: 0, maximum: 1 };
const _piano = { type: 'integer', minimum: 0, maximum: 12 };
const _col = { type: 'string', pattern: '^#[0-9a-fA-F]{6}$' };
const _ogg = (properties, req = []) => ({ type: 'object', properties, required: [...req], additionalProperties: false });
const _lista = (items, mx = 40) => ({ type: 'array', items, maxItems: mx });
const _tratto = (k = {}) => _ogg({ x0: _x, x1: _x, ...k }, ['x0', 'x1']);
const _m = (lo, hi) => ({ type: 'number', minimum: lo, maximum: hi });
const _id = { type: 'string', pattern: '^[a-z][a-z0-9.]{0,15}$' };
const _variante = { type: 'string', pattern: '^[a-z]+/[a-z0-9-]+$' };
const _si = { type: 'boolean' };
const _int = (lo, hi) => ({ type: 'integer', minimum: lo, maximum: hi });
export const PARAMETRI = _ogg({
  ante: _int(1, 3), traverso: _si, traversini: _si, arco: _si, davanzale: _si, cornice: _si,
  persiane: { enum: ['nessuna', 'aperte', 'chiuse', 'tapparella', 'scuri', 'frangisole'] }, tapparella_giu: _m(0, 1), inferriata: _si,
  minimale: _si, nastro: _si, stile: { enum: ['pannelli', 'vetro', 'doghe', 'blindata', 'liscia', 'lastra', 'basculante', 'sezionale', 'serranda'] },
  sopraluce: _si, borchie: _si, porta: { enum: ['nessuna', 'centro', 'sx', 'dx'] }, spessore_m: _m(0.005, 0.5),
  telaio: _col, colore: _col, colore_persiane: _col, colore_cornice: _col, colore_tapparella: _col, colore_vetro: _col,
  colore_davanzale: _col, colore_zoccolo: _col });
const _riquadro = _ogg({ u0_m: _m(-5, 1000), u1_m: _m(-5, 1000), z0_m: _m(-10, 400), z1_m: _m(-10, 400), colore: _col }, ['u0_m', 'u1_m', 'z0_m', 'z1_m', 'colore']);
export const FACCIATA = _ogg({
  lato: _int(0, 200),
  id: _id, anello: _int(0, 50), larghezza_m: _m(0, 2000), colore: _col,
  aperture: _lista(_ogg({ tipo: { enum: TIPI_APERTURA }, x0: _x, x1: _x, piano: _piano, forma: { enum: ['rett', 'arco'] },
    persiane: { enum: PERSIANE }, cornice: { type: 'boolean' }, colore: _col, colore_persiane: _col, colore_cornice: _col,
    id: _id, variante: _variante, elemento: { enum: ELEMENTI_GALLERIA }, parametri: PARAMETRI,
    u_m: _m(-5, 2000), z_m: _m(-10, 400), larghezza_m: _m(0.1, 40), altezza_m: _m(0.1, 40), insegna: _riquadro, tenda: _riquadro },
  ['tipo', 'x0', 'x1', 'piano']), 200),
  balconi: _lista(_tratto({ piano: _piano, profondita_m: { type: 'number', minimum: 0.3, maximum: 4 }, parapetto: { enum: ['ringhiera', 'muretto', 'vetro'] }, colore: _col,
    id: _id, variante: _variante, u0_m: _m(-5, 2000), u1_m: _m(-5, 2000), z_m: _m(-10, 400), colore_soletta: _col }), 80),
  negozi: _lista(_ogg({ tipo: { type: 'string', pattern: '^[a-z_]{2,30}$' }, nome: { type: 'string', maxLength: 80 }, x0: _x, x1: _x, id: _id,
    u0_m: _m(-5, 2000), u1_m: _m(-5, 2000), z_m: _m(-10, 400), piano_terra_m: _m(2, 20) }, ['tipo', 'x0', 'x1']), 12),
  logge: _lista(_tratto({ piano: _piano, piani: _int(1, 4), arco: { type: 'boolean' }, profondita_m: { type: 'number', minimum: 0.6, maximum: 5 } })),
  terrazzi: _lista(_tratto({ piano: _piano, profondita_m: { type: 'number', minimum: 0.8, maximum: 6 } })),
  tende: _lista(_tratto({ piano: _piano, colore: _col, sporgenza_m: _m(0.5, 4) })),
  pensiline: _lista(_tratto({ piano: _piano, colore: _col, sporgenza_m: _m(0.4, 3) })),
  rivestimenti: _lista(_tratto({ materiale: { enum: MATERIALI_CASA }, da_piano: _piano, a_piano: _piano, colore: _col })),
  pilastri: _lista(_ogg({ x: _x, a_piano: _piano, colore: _col, larghezza_m: _m(0.15, 2) }, ['x'])),
  portico: _tratto({ campate: _int(1, 20), profondita_m: { type: 'number', minimum: 1, maximum: 6 }, colore: _col, diametro_m: _m(0.15, 1.2) }),
  scala: _tratto({ verso: { enum: ['sinistra', 'destra'] }, colore: _col, larghezza_m: _m(0.7, 3) }),
  pergolato: _tratto({ profondita_m: { type: 'number', minimum: 1, maximum: 8 } }),
}, ['lato']);
export const SCHEMA = _ogg({
  origine: { enum: ORIGINI },
  stile: { enum: [...STILI_CASA, ...STILI_GENERATORE] },
  piani: _int(1, 40),
  altezza_m: { type: 'number', minimum: 2, maximum: 200 },
  altezza_piano_m: _m(1.5, 30), altezza_piano_terra_m: _m(1, 200), note: { type: 'string', maxLength: 2000 },
  colori: _ogg({ intonaco: _col, persiane: _col, serramenti: _col, tetto: _col, zoccolo: _col, cornici: _col, marcapiani: _col, ringhiere: _col, colore_gronda: _col }),
  tetto: _ogg({ forma: { enum: TETTI }, pendenza: { type: 'number', minimum: 0.05, maximum: 1.5 }, sporto_m: { type: 'number', minimum: 0, maximum: 2.5 },
    gronda: { enum: ['legno', 'intonaco', 'cemento'] }, colmo: { enum: ['lungo', 'corto'] }, colore: _col, colore_gronda: _col, manto: { enum: ['coppi', 'lamiera'] },
    parapetto: _si, altezza_mansarda_m: _m(1.5, 6) }, ['forma']),
  zoccolo: _ogg({ materiale: { enum: MATERIALI_CASA }, altezza_m: { type: 'number', minimum: 0.1, maximum: 3 }, colore: _col }),
  marcapiani: { type: 'boolean' },
  terrazza_tetto: { type: 'boolean' },
  facciate: _lista(FACCIATA, 400),
  camini: _lista(_ogg({ u: _x, w: _x, colore: _col, sopra_colmo_m: _m(0.2, 4) }), 8),
  abbaini: _lista(_ogg({ lato: _int(0, 200), x: _x, larghezza_m: { type: 'number', minimum: 0.8, maximum: 5 } }, ['lato', 'x']), 10),
  pannelli: _lista(_ogg({ lato: _int(0, 200), x0: _x, x1: _x, profondita_m: _m(0.8, 8) }, ['lato']), 6),
}, ['stile', 'piani', 'tetto']);

/** what the schema does not allow, in words of the schema (path: why); [] when the description is valid.
 *  Unlike valida() it changes nothing: an operation's result is checked with it. */
export function controlla(v, s = SCHEMA, path = 'casa') {
  const err = [];
  if ('enum' in s) { if (!s.enum.includes(v)) err.push(`${path}: ${JSON.stringify(v)} non è tra ${s.enum.join(', ')}`); return err; }
  if (s.type === 'object') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return [`${path}: serve un oggetto`];
    for (const k of s.required || []) if (!(k in v)) err.push(`${path}.${k}: manca`);
    for (const [k, x] of Object.entries(v)) { if (!s.properties[k]) err.push(`${path}.${k}: campo sconosciuto`); else err.push(...controlla(x, s.properties[k], `${path}.${k}`)); }
  } else if (s.type === 'array') {
    if (!Array.isArray(v)) return [`${path}: serve un elenco`];
    if (v.length > (s.maxItems ?? 100)) err.push(`${path}: più di ${s.maxItems} voci`);
    v.forEach((x, i) => err.push(...controlla(x, s.items, `${path}[${i}]`)));
  } else if (s.type === 'number' || s.type === 'integer') {
    if (typeof v !== 'number' || !Number.isFinite(v)) err.push(`${path}: serve un numero`);
    else if (s.type === 'integer' && !Number.isInteger(v)) err.push(`${path}: serve un numero intero`);
    else if (v < s.minimum || v > s.maximum) err.push(`${path}: ${v} fuori da ${s.minimum}…${s.maximum}`);
  } else if (s.type === 'boolean') { if (typeof v !== 'boolean') err.push(`${path}: serve sì o no`); }
  else if (s.type === 'string') {
    if (typeof v !== 'string') err.push(`${path}: serve un testo`);
    else if (s.pattern && !new RegExp(s.pattern).test(v)) err.push(`${path}: ${JSON.stringify(v)} non ha la forma giusta`);
    else if (s.maxLength != null && v.length > s.maxLength) err.push(`${path}: più di ${s.maxLength} caratteri`);
  }
  return err;
}
/** as casa.py valida(): keeps only what the schema knows, numbers within limits (3 decimals), valid choices; x0 ≤ x1
 *  and storeys within the building. The same answer as the Python one (tests/test_casa_schema.py). */
export function valida(C) {
  const out = pulisci(C, SCHEMA);
  if (!out) return null;
  for (const F of out.facciate || []) {
    for (const k of ['aperture', 'balconi', 'logge', 'terrazzi', 'tende', 'pensiline', 'rivestimenti', 'negozi']) {
      for (const o of F[k] || []) {
        if ((o.x0 ?? 0) > (o.x1 ?? 1)) [o.x0, o.x1] = [o.x1, o.x0];
        if ('piano' in o) o.piano = Math.min(o.piano, k !== 'balconi' ? out.piani - 1 : out.piani);
      }
    }
  }
  return out;
}
// Python's round(): the nearest decimal of the EXACT value of the double, ties to even. toFixed rounds the exact value
// too but breaks ties upwards; a tie is when the exact decimal expansion goes on with 5 and only zeros.
function pyRound(x, d) {
  if (!Number.isFinite(x) || Math.abs(x) >= 1e15) return x;
  const s = Math.abs(x).toFixed(Math.min(100, d + 70)), i = s.indexOf('.') + d + (d ? 1 : 0), rest = s.slice(d ? i : i + 1);
  if (/^50*$/.test(rest)) {
    const kept = s.slice(0, i), last = +kept.replace('.', '').slice(-1);
    const r = (+kept + (last % 2 ? 10 ** -d : 0)) * Math.sign(x);
    return +r.toFixed(d) || 0;
  }
  return +x.toFixed(d) || 0;
}
const round3 = (x) => pyRound(x, 3);
function pulisci(v, s) {
  if ('enum' in s) return s.enum.includes(v) ? v : null;
  const t = s.type;
  if (t === 'object') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    const o = {};
    for (const [k, sub] of Object.entries(s.properties)) if (k in v) { const x = pulisci(v[k], sub); if (x !== null && x !== undefined) o[k] = x; }
    return (s.required || []).every((k) => k in o) ? o : null;
  }
  if (t === 'array') {
    if (!Array.isArray(v)) return null;
    return v.slice(0, s.maxItems ?? 100).map((i) => pulisci(i, s.items)).filter((x) => x !== null && x !== undefined);
  }
  if (t === 'number' || t === 'integer') {
    if (typeof v === 'boolean') v = v ? 1 : 0;
    const x0 = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v) ? +v : NaN;
    if (!Number.isFinite(x0)) return null;
    const x = Math.max(s.minimum ?? -1e9, Math.min(s.maximum ?? 1e9, x0));
    return t === 'integer' ? pyRound(x, 0) : round3(x);
  }
  if (t === 'boolean') return typeof v === 'boolean' ? v : null;
  if (t === 'string') {
    if (typeof v !== 'string' || (s.pattern && !new RegExp(s.pattern).test(v))) return null;
    return s.maxLength != null ? v.slice(0, s.maxLength) : v;
  }
  return null;
}

const STILI = {
  villa_tradizionale: { intonaco: '#ecdfc4', persiane: '#5a3a2c', serramenti: '#6b4a2f', tetto: '#a5573a', gronda: 'legno', manto: 'coppi', zoccolo: '#c7b394' },
  villa_moderna: { intonaco: '#ecebe6', persiane: null, serramenti: '#3a3d40', tetto: '#7b7b78', gronda: 'intonaco', manto: 'tegole', zoccolo: '#9a968e' },
  casa_rurale: { intonaco: '#e3cfa8', persiane: '#4c6b45', serramenti: '#5a3b26', tetto: '#9c5634', gronda: 'legno', manto: 'coppi', zoccolo: '#a89a86' },
  condominio_anni60: { intonaco: '#e6d9b8', persiane: null, serramenti: '#7a5a3a', tetto: '#9a6a4a', gronda: 'cemento', manto: 'tegole', zoccolo: '#b8b0a2' },
  palazzina_recente: { intonaco: '#efe9dd', persiane: null, serramenti: '#4a4d50', tetto: '#8a5a44', gronda: 'intonaco', manto: 'tegole', zoccolo: '#bdb6aa' },
  villetta_schiera: { intonaco: '#e9dcc4', persiane: '#6b4a2f', serramenti: '#5a3b26', tetto: '#a35a3c', gronda: 'legno', manto: 'coppi', zoccolo: '#c2b8a6' },
  centro_storico: { intonaco: '#e2c79c', persiane: '#4c6b45', serramenti: '#5a3b26', tetto: '#a0583a', gronda: 'legno', manto: 'coppi', zoccolo: '#b9ab95' },
  box_auto: { intonaco: '#d9d3c6', persiane: null, serramenti: '#8f9294', tetto: '#9a968e', gronda: 'cemento', manto: 'guaina', zoccolo: '#a9a397' },
  baracca: { intonaco: '#8a6a4a', persiane: null, serramenti: '#5a4632', tetto: '#5f6266', gronda: 'legno', manto: 'lamiera', zoccolo: '#6f5a44' },
  ricreativo: { intonaco: '#e4ddcf', persiane: null, serramenti: '#4a4d50', tetto: '#9a968e', gronda: 'intonaco', manto: 'guaina', zoccolo: '#b5aea0' },
  capannone: { intonaco: '#c9c6bd', persiane: null, serramenti: '#5c6166', tetto: '#8d9094', gronda: 'cemento', manto: 'lamiera', zoccolo: '#9b988f' },
};
const hx = (c) => (c == null ? null : '#' + c.toString(16).padStart(6, '0'));
for (const k of STILI_GENERATORE) {                    // the generator's styles in the vocabulary: their palettes' first colours
  const G = STILI_GEN[k]; if (!G || STILI[k]) continue;
  STILI[k] = { intonaco: hx(G.muri[0]), persiane: hx(G.persiane?.[0]), serramenti: hx(G.telaio), tetto: hx(G.tetto), gronda: G.cornicione ? 'intonaco' : 'cemento',
    manto: k === 'industriale' ? 'lamiera' : 'coppi', zoccolo: hx(G.zoccolo) };
}
const GRONDA = { legno: '#6b4329', intonaco: '#efe9dd', cemento: '#bdb8ae' };
const MATERIALI = { pietra: ['#c7b394', 'pietra'], mattoni: ['#a8583c', 'mattoni'], legno: ['#7a5236', 'legno'], intonaco: [null, 'intonaco'] };
const APERTURE = {                       // davanzale e altezza (m) sopra il pavimento del piano
  finestra: [0.95, 1.4], portafinestra: [0.03, 2.35], porta: [0, 2.25], portone: [0, 2.8], garage: [0, 2.4], vetrina: [0.12, 2.6], oblo: [1.3, 0.7],
};
const n = (x, d, lo = -1e4, hi = 1e4) => { const v = +x; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const fr = (x) => Math.round(x * 1000) / 1000;

export function compilaCasa(C, v, base = {}) {
  const r = v.anelli[0], S = STILI[C.stile] || STILI.villa_tradizionale;
  const col = { ...S, ...(C.colori || {}) };
  const H = n(C.altezza_m ?? base.altezza_m, v.h, 2, 200);
  const piani = Math.round(n(C.piani, Math.max(1, Math.round((H - 0.6) / 3.1)), 1, 40));
  const hp = n(C.altezza_piano_m, (H - 0.3) / piani, 2.2, 6);
  const yP = (k) => (k * hp) / H;                                   // frazione d'altezza del pavimento del piano k (0 = terra)
  // geometria della pianta
  const lati = r.map((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L; return { a, b, L, ux, uy, nx: uy, ny: -ux }; });
  let cx = 0, cy = 0; r.forEach((p) => { cx += p[0]; cy += p[1]; }); cx /= r.length; cy /= r.length;
  const lung = lati.reduce((m, l) => (l.L > m.L ? l : m), lati[0]);   // asse della pianta: il lato più lungo
  const A = [lung.ux, lung.uy], B = [-lung.uy, lung.ux];
  let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
  for (const p of r) { const pa = (p[0] - cx) * A[0] + (p[1] - cy) * A[1], pb = (p[0] - cx) * B[0] + (p[1] - cy) * B[1]; a0 = Math.min(a0, pa); a1 = Math.max(a1, pa); b0 = Math.min(b0, pb); b1 = Math.max(b1, pb); }
  const oc = [cx + A[0] * (a0 + a1) / 2 + B[0] * (b0 + b1) / 2, cy + A[1] * (a0 + a1) / 2 + B[1] * (b0 + b1) / 2];
  const LA = a1 - a0, LB = b1 - b0;                                   // rettangolo che contiene la pianta
  const R = { tipo: 'casa dal vocabolario (' + (C.stile || 'villa_tradizionale') + ')', altezza_m: H, forma_pianta: 'impronta', colore_facciata: col.intonaco,
    corpi: [{ da: 0, a: 1, scala_da: 1, scala_a: 1, colore: col.intonaco }], fasce: [], facciate: [], pezzi: [], origine_pezzi: [oc[0], oc[1], v.z], note: C.note || base.note };
  const P = (x, y) => [fr(x - oc[0]), fr(y - oc[1])];                  // pianta → coordinate dei pezzi
  const sulMuro = (l, x, fuori = 0) => [l.a[0] + l.ux * l.L * x + l.nx * fuori, l.a[1] + l.uy * l.L * x + l.ny * fuori];
  const rotDi = (nx, ny) => Math.atan2(nx, -ny) * 180 / Math.PI;      // rotazione di una falda il cui bordo basso guarda verso (nx, ny)
  const pz = (p) => R.pezzi.push(p);

  // ---------------------------------------------------------------- tetto
  const T = C.tetto || {}, forma = T.forma || 'padiglione', pend = n(T.pendenza, 0.35, 0.05, 1.5), sporto = n(T.sporto_m, col.gronda === 'legno' ? 0.8 : 0.5, 0, 2.5);
  const colT = T.colore || col.tetto, colG = T.colore_gronda || col.colore_gronda || GRONDA[T.gronda || col.gronda] || GRONDA.intonaco;
  let colmo = H;                                                       // quota del colmo (per camini e abbaini)
  if (forma === 'padiglione') {
    R.tetto = { tipo: 'falde', colore: colT, pendenza: pend };
    R.fasce.push({ a: 1, altezza_m: 0.3, sporgenza_m: sporto, colore: colG });
    colmo = H + Math.min(LA, LB) / 2 * pend;
  } else if (forma === 'capanna' || forma === 'una_falda') {
    R.tetto = { tipo: 'nessuno' };
    const lungo = (T.colmo || 'lungo') === 'lungo', D = lungo ? A : B, N = lungo ? B : A, Ld = lungo ? LA : LB, Ln = lungo ? LB : LA;
    const zl = H - sporto * pend;
    if (forma === 'capanna') {
      const run = Ln / 2 + sporto; colmo = zl + run * pend;
      for (const s of [1, -1]) {
        const c = [oc[0] + N[0] * s * run / 2, oc[1] + N[1] * s * run / 2];
        pz({ nome: 'falda del tetto', forma: 'falda', su: 'pianta', x: P(...c)[0], y: P(...c)[1], z: fr(zl), larghezza_m: fr(Ld + 2 * sporto), profondita_m: fr(run), pendenza: pend, spessore_m: 0.2, rotazione_gradi: fr(rotDi(N[0] * s, N[1] * s)), colore: colT, materiale: T.manto === 'lamiera' ? 'metallo' : 'coppi' });
      }
      // timpani sui lati corti (quelli paralleli all'asse N)
      const salita = (Ln / 2) * pend;
      lati.forEach((l, i) => { if (Math.abs(l.ux * N[0] + l.uy * N[1]) > 0.9 && l.L > Ln * 0.5 && !(v.lati[i]?.[0])) pz({ nome: 'timpano', forma: 'timpano', su: { lato: i }, x0: 0, x1: 1, y0: 1, y1: fr(1 + salita / H), sporge_m: 0.02, cornice_m: 0, colore: col.intonaco }); });
    } else {
      const run = Ln + 2 * sporto; colmo = zl + run * pend;
      pz({ nome: 'tetto a una falda', forma: 'falda', su: 'pianta', x: 0 + P(...oc)[0], y: P(...oc)[1], z: fr(zl), larghezza_m: fr(Ld + 2 * sporto), profondita_m: fr(run), pendenza: pend, spessore_m: 0.2, rotazione_gradi: fr(rotDi(N[0], N[1])), colore: colT });
    }
  } else if (forma === 'mansarda') {
    const hm = Math.min(H * 0.4, n(T.altezza_mansarda_m, 2.8, 1.5, 6));
    R.corpi = [{ da: 0, a: fr((H - hm) / H), scala_da: 1, scala_a: 1, colore: col.intonaco }, { da: fr((H - hm) / H), a: 1, scala_da: 1, scala_a: 0.78, colore: colT }];
    R.tetto = { tipo: 'piano', colore: colT };
  } else {                                                             // piano (eventualmente con parapetto o terrazza)
    R.tetto = { tipo: 'piano', colore: T.colore || '#cfc7b8', ...(C.terrazza_tetto || T.parapetto ? { parapetto_m: 1.0 } : {}) };
    if (sporto > 0.2) R.fasce.push({ a: 1, altezza_m: 0.3, sporgenza_m: sporto, colore: colG });
  }
  if (forma === 'capanna' || forma === 'una_falda') R.fasce.push({ a: 1, altezza_m: 0.25, sporgenza_m: 0.25, colore: colG });

  // ---------------------------------------------------------------- zoccolo e marcapiani
  if (C.zoccolo) {
    const [c0, mat] = MATERIALI[C.zoccolo.materiale] || [col.zoccolo, 'intonaco'];
    lati.forEach((l, i) => { if (!(v.lati[i]?.[0]) && l.L > 1) pz({ nome: 'zoccolo', forma: 'blocco', su: { lato: i }, x0: 0, x1: 1, y0: 0, y1: fr(n(C.zoccolo.altezza_m, 0.6, 0.1, 3) / H), sporge_m: 0.03, colore: C.zoccolo.colore || c0 || col.zoccolo, materiale: mat }); });
  }
  const mp = C.marcapiani === true ? Array.from({ length: piani - 1 }, (_, k) => k + 1) : Array.isArray(C.marcapiani) ? C.marcapiani : [];
  for (const k of mp) R.fasce.push({ a: fr(yP(k)), altezza_m: 0.22, sporgenza_m: 0.1, colore: col.marcapiani || '#efe7d6' });

  // ---------------------------------------------------------------- facciate
  for (const F of C.facciate || []) {
    const i = Math.round(n(F.lato, -1)); const l = lati[i]; if (!l) continue;
    const el = [];
    const pianoDi = (o) => Math.round(n(o.piano, 0, 0, piani));
    for (const o of F.aperture || []) {
      const t = APERTURE[o.tipo] ? o.tipo : 'finestra', [sill, hh] = APERTURE[t], k = pianoDi(o);
      const y0 = yP(k) + sill / H, y1 = Math.min(yP(k) + (sill + hh) / H, yP(k + 1) - 0.2 / H);
      const tipo = t === 'oblo' ? 'finestra' : t;
      if (o.variante || o.elemento || o.parametri) { el.push(galleryOpening(o, t, l, H, y0, y1, col)); continue; }   // drawn by the catalogue
      const e = { tipo, x0: fr(n(o.x0, 0.4, 0, 1)), x1: fr(n(o.x1, 0.5, 0, 1)), y0: fr(y0), y1: fr(y1) };
      if (o.forma === 'arco' || t === 'oblo') e.forma = 'arco';
      if (o.persiane === 'aperte' && (col.persiane || o.colore_persiane)) e.persiane = o.colore_persiane || col.persiane;
      if (['porta', 'portone', 'garage'].includes(t)) e.colore = o.colore || col.serramenti;
      el.push(e);
      if (o.persiane === 'chiuse' || o.persiane === 'tapparella')
        pz({ nome: o.persiane === 'chiuse' ? 'persiane chiuse' : 'tapparella abbassata', forma: 'blocco', su: { lato: i }, x0: e.x0, x1: e.x1, y0: o.persiane === 'chiuse' ? e.y0 : fr(e.y1 - (e.y1 - e.y0) * 0.75), y1: e.y1, sporge_m: 0.04, colore: o.persiane === 'chiuse' ? (o.colore_persiane || col.persiane || '#6b4a2f') : '#8e8a80' });
      if (o.cornice) {
        const dx = 0.12 / l.L, dy = 0.12 / H, cc = o.colore_cornice || col.cornici || '#f3ede0';
        pz({ nome: 'cornice', forma: 'blocco', su: { lato: i }, x0: fr(e.x0 - dx), x1: fr(e.x1 + dx), y0: fr(e.y1), y1: fr(e.y1 + dy), sporge_m: 0.05, colore: cc });
        pz({ nome: 'cornice', forma: 'blocco', su: { lato: i }, x0: fr(e.x0 - dx), x1: e.x0, y0: e.y0, y1: e.y1, sporge_m: 0.04, colore: cc });
        pz({ nome: 'cornice', forma: 'blocco', su: { lato: i }, x0: e.x1, x1: fr(e.x1 + dx), y0: e.y0, y1: e.y1, sporge_m: 0.04, colore: cc });
        if (tipo === 'finestra') pz({ nome: 'davanzale', forma: 'blocco', su: { lato: i }, x0: fr(e.x0 - dx), x1: fr(e.x1 + dx), y0: fr(e.y0 - dy * 0.6), y1: e.y0, sporge_m: 0.08, colore: cc });
      }
    }
    for (const o of F.balconi || []) {
      const k = Math.max(1, pianoDi(o));
      if (o.variante) {                                               // a balcony of the gallery: drawn as the generator draws it
        const x0 = n(o.x0, 0.3, 0, 1), x1 = n(o.x1, 0.7, 0, 1);
        el.push({ tipo: 'balcone', x0: fr(x0), x1: fr(x1), y0: fr(yP(k)), y1: fr(yP(k) + 1.0 / H), galleria: { elemento: 'balcone', ...o, u0_m: o.u0_m ?? x0 * l.L, u1_m: o.u1_m ?? x1 * l.L, z_m: o.z_m ?? yP(k) * H } });
        continue;
      }
      el.push({ tipo: 'balcone', x0: fr(n(o.x0, 0.3, 0, 1)), x1: fr(n(o.x1, 0.7, 0, 1)), y0: fr(yP(k) - 0.15 / H), y1: fr(yP(k) + 1.0 / H), profondita_m: n(o.profondita_m, 1.2, 0.3, 4), ...((o.colore || col.ringhiere) ? { ringhiera: o.colore || col.ringhiere } : {}) });
      if (o.parapetto === 'muretto') pz({ nome: 'parapetto in muratura', forma: 'blocco', su: { lato: i }, x0: fr(n(o.x0, 0.3)), x1: fr(n(o.x1, 0.7)), y0: fr(yP(k)), y1: fr(yP(k) + 1.0 / H), sporge_m: n(o.profondita_m, 1.2, 0.3, 4), da_m: 0, colore: col.intonaco });
    }
    const incasso = (o, arco, prof, nome) => {
      const k = pianoDi(o), np = Math.max(1, Math.round(n(o.piani, 1, 1, 4))), x0 = fr(n(o.x0, 0.3, 0, 1)), x1 = fr(n(o.x1, 0.7, 0, 1));
      const y0 = yP(k), y1 = Math.min(1, yP(k + np) - 0.25 / H);
      pz({ nome, forma: 'nicchia', su: { lato: i }, x0, x1, y0: fr(y0), y1: fr(y1), arco, profondita_m: prof, colore: col.intonaco });
      const vm = (x0 + x1) / 2, vw = Math.min((x1 - x0) * 0.4, 2.4 / l.L);
      pz({ nome: nome + ': vetrata in fondo', forma: 'blocco', su: { lato: i }, x0: fr(vm - vw / 2), x1: fr(vm + vw / 2), y0: fr(y0 + 0.03 / H), y1: fr(y0 + 2.35 / H), sporge_m: -0.05, da_m: fr(-prof + 0.08), colore: '#2c3438', materiale: 'vetro' });
      if (k > 0) el.push({ tipo: 'balcone', x0, x1, y0: fr(y0), y1: fr(y0 + 1.0 / H), profondita_m: 0.2 });
    };
    for (const o of F.logge || []) incasso(o, o.arco !== false, n(o.profondita_m, 1.6, 0.6, 5), 'loggia');
    for (const o of F.terrazzi || []) incasso({ piano: piani - 1, ...o }, false, n(o.profondita_m, 2.4, 0.8, 6), 'terrazzo incassato');
    for (const o of F.tende || []) {                                  // tenda da sole: falda sottile inclinata verso fuori
      const k = pianoDi(o), x0 = n(o.x0, 0.3, 0, 1), x1 = n(o.x1, 0.7, 0, 1), sp = n(o.sporgenza_m, 1.6, 0.5, 4), zt = yP(k) * H + Math.min(hp - 0.25, 2.6);
      const c = sulMuro(l, (x0 + x1) / 2, sp / 2);
      pz({ nome: 'tenda da sole', forma: 'falda', su: 'pianta', x: P(...c)[0], y: P(...c)[1], z: fr(zt - sp * 0.35), larghezza_m: fr((x1 - x0) * l.L), profondita_m: sp, pendenza: 0.35, spessore_m: 0.04, rotazione_gradi: fr(rotDi(l.nx, l.ny)), colore: o.colore || '#efeadf' });
    }
    for (const o of F.pensiline || []) {
      const k = pianoDi(o), x0 = n(o.x0, 0.4, 0, 1), x1 = n(o.x1, 0.6, 0, 1), sp = n(o.sporgenza_m, 1.1, 0.4, 3), zt = yP(k) * H + 2.7;
      const c = sulMuro(l, (x0 + x1) / 2, sp / 2);
      pz({ nome: 'pensilina', forma: 'falda', su: 'pianta', x: P(...c)[0], y: P(...c)[1], z: fr(zt - sp * 0.15), larghezza_m: fr((x1 - x0) * l.L + 0.4), profondita_m: sp, pendenza: 0.15, spessore_m: 0.12, rotazione_gradi: fr(rotDi(l.nx, l.ny)), colore: o.colore || colT });
    }
    for (const o of F.rivestimenti || []) {
      const [c0, mat] = MATERIALI[o.materiale] || MATERIALI.pietra;
      pz({ nome: 'rivestimento in ' + (o.materiale || 'pietra'), forma: 'blocco', su: { lato: i }, x0: fr(n(o.x0, 0, 0, 1)), x1: fr(n(o.x1, 1, 0, 1)), y0: fr(yP(n(o.da_piano, 0, 0, piani))), y1: fr(Math.min(1, yP(n(o.a_piano, piani, 0, piani)))), sporge_m: 0.05, colore: o.colore || c0 || col.intonaco, materiale: mat });
    }
    for (const o of F.pilastri || []) {
      const x = n(o.x, 0.5, 0, 1), w = n(o.larghezza_m, 0.45, 0.15, 2) / l.L;
      pz({ nome: 'pilastro', forma: 'blocco', su: { lato: i }, x0: fr(x - w / 2), x1: fr(x + w / 2), y0: 0, y1: fr(Math.min(1, yP(n(o.a_piano, piani, 1, piani)))), sporge_m: 0.12, colore: o.colore || '#f3ede0' });
    }
    if (F.portico) {
      const o = F.portico, x0 = n(o.x0, 0, 0, 1), x1 = n(o.x1, 1, 0, 1), prof = n(o.profondita_m, 2.5, 1, 6), nc = Math.max(1, Math.round(n(o.campate, Math.max(1, (x1 - x0) * l.L / 3.5), 1, 20)));
      pz({ nome: 'portico', forma: 'nicchia', su: { lato: i }, x0: fr(x0), x1: fr(x1), y0: 0, y1: fr(yP(1) - 0.3 / H), arco: false, profondita_m: prof, colore: col.intonaco });
      for (let k = 0; k <= nc; k++) pz({ nome: 'colonna del portico', forma: 'colonna', su: { lato: i }, x: fr(x0 + (x1 - x0) * k / nc), y0: 0, y1: fr(yP(1) - 0.3 / H), sporge_m: 0.25, diametro_m: n(o.diametro_m, 0.4, 0.15, 1.2), colore: o.colore || '#f1ebde' });
    }
    if (F.scala) {                                                     // scala esterna lungo il muro fino al primo piano
      const o = F.scala, x0 = n(o.x0, 0.05, 0, 1), x1 = n(o.x1, 0.35, 0, 1), ng = Math.max(6, Math.round(hp / 0.17)), sale = o.verso === 'sinistra' ? -1 : 1;
      for (let k = 0; k < ng; k++) {
        const f0 = x0 + (x1 - x0) * k / ng, f1 = x0 + (x1 - x0) * (k + 1) / ng, xa = sale > 0 ? f0 : x1 - (f1 - x0), xb = sale > 0 ? f1 : x1 - (f0 - x0);
        pz({ nome: 'gradino', forma: 'blocco', su: { lato: i }, x0: fr(xa), x1: fr(xb), y0: 0, y1: fr((k + 1) * hp / ng / H), sporge_m: n(o.larghezza_m, 1.1, 0.7, 3), colore: o.colore || '#d8d2c6' });
      }
    }
    if (F.pergolato) {
      const o = F.pergolato, x0 = n(o.x0, 0.2, 0, 1), x1 = n(o.x1, 0.8, 0, 1), d = n(o.profondita_m, 3, 1, 8), zz = 2.6;
      for (const x of [x0, x1]) { const c = sulMuro(l, x, d); pz({ nome: 'pilastrino del pergolato', forma: 'colonna', su: 'pianta', x: P(...c)[0], y: P(...c)[1], z: 0, diametro_m: 0.16, altezza_m: zz, colore: '#7a5236', materiale: 'legno' }); }
      const nt = Math.max(3, Math.round((x1 - x0) * l.L / 0.6));
      for (let k = 0; k <= nt; k++) { const c = sulMuro(l, x0 + (x1 - x0) * k / nt, d / 2); pz({ nome: 'travetto del pergolato', forma: 'blocco', su: 'pianta', x: P(...c)[0], y: P(...c)[1], z: zz, larghezza_m: 0.08, profondita_m: d, altezza_m: 0.14, rotazione_gradi: fr(Math.atan2(l.uy, l.ux) * 180 / Math.PI), colore: '#7a5236', materiale: 'legno' }); }
    }
    for (const o of F.negozi || []) {                                 // a typical shop (negozi.js) on the ground floor
      const x0 = n(o.x0, 0.2, 0, 1), x1 = n(o.x1, 0.8, 0, 1);
      el.push({ tipo: 'negozio', x0: fr(x0), x1: fr(x1), y0: 0, y1: fr(Math.min(1, yP(1))), galleria: { elemento: 'negozio', tipo: o.tipo, nome: o.nome || '', u0_m: o.u0_m ?? x0 * l.L, u1_m: o.u1_m ?? x1 * l.L, z_m: o.z_m ?? 0, piano_terra_m: o.piano_terra_m ?? Math.min(hp, H) } });
    }
    if (F.colore) (R.colori_muri ||= {})[i] = F.colore;               // this wall's plaster
    if (el.length) R.facciate.push({ lato: i, elementi: el });
  }

  // ---------------------------------------------------------------- sul tetto
  for (const o of C.camini || []) {
    const u = n(o.u, 0.5, 0, 1), w = n(o.w, 0.5, 0, 1);                // posizione nel rettangolo della pianta (u lungo l'asse lungo)
    const c = [oc[0] + A[0] * (u - 0.5) * LA + B[0] * (w - 0.5) * LB, oc[1] + A[1] * (u - 0.5) * LA + B[1] * (w - 0.5) * LB];
    const zc = Math.max(colmo, H) + n(o.sopra_colmo_m, 0.8, 0.2, 4);
    pz({ nome: 'camino', forma: 'blocco', su: 'pianta', x: P(...c)[0], y: P(...c)[1], z: fr(H - 0.5), larghezza_m: 0.6, profondita_m: 0.6, altezza_m: fr(zc - H + 0.5), colore: o.colore || col.intonaco });
    pz({ nome: 'cappello del camino', forma: 'blocco', su: 'pianta', x: P(...c)[0], y: P(...c)[1], z: fr(zc), larghezza_m: 0.85, profondita_m: 0.85, altezza_m: 0.12, colore: colT, materiale: 'coppi' });
  }
  for (const o of C.abbaini || []) {
    const l = lati[Math.round(n(o.lato, -1))]; if (!l) continue;
    const w = n(o.larghezza_m, 1.6, 0.8, 5), c = sulMuro(l, n(o.x, 0.5, 0, 1), -1.4), rot = Math.atan2(l.uy, l.ux) * 180 / Math.PI;
    pz({ nome: 'abbaino', forma: 'blocco', su: 'pianta', x: P(...c)[0], y: P(...c)[1], z: fr(H - 0.2), larghezza_m: w, profondita_m: 2.2, altezza_m: 1.9, rotazione_gradi: fr(rot), colore: col.intonaco });
    const cv = sulMuro(l, n(o.x, 0.5, 0, 1), -0.28);
    pz({ nome: 'finestra dell\'abbaino', forma: 'blocco', su: 'pianta', x: P(...cv)[0], y: P(...cv)[1], z: fr(H + 0.25), larghezza_m: fr(w * 0.55), profondita_m: 0.06, altezza_m: 1.1, rotazione_gradi: fr(rot), colore: '#2c3438', materiale: 'vetro' });
    const ct = sulMuro(l, n(o.x, 0.5, 0, 1), -1.4);
    pz({ nome: 'tetto dell\'abbaino', forma: 'falda', su: 'pianta', x: P(...ct)[0], y: P(...ct)[1], z: fr(H + 1.65), larghezza_m: fr(w + 0.4), profondita_m: 2.6, pendenza: 0.25, spessore_m: 0.15, rotazione_gradi: fr(rotDi(l.nx, l.ny)), colore: colT, materiale: 'coppi' });
  }
  for (const o of C.pannelli || []) {
    const l = lati[Math.round(n(o.lato, -1))]; if (!l) continue;
    const x0 = n(o.x0, 0.2, 0, 1), x1 = n(o.x1, 0.8, 0, 1), dep = n(o.profondita_m, 2.4, 0.8, 8), c = sulMuro(l, (x0 + x1) / 2, -(0.6 + dep / 2));
    const piano = forma === 'piano';
    pz({ nome: 'pannelli solari', forma: 'falda', su: 'pianta', x: P(...c)[0], y: P(...c)[1], z: fr(piano ? H + 0.3 : H + 0.6 * pend + 0.12), larghezza_m: fr((x1 - x0) * l.L), profondita_m: dep, pendenza: piano ? 0.4 : pend, spessore_m: 0.05, rotazione_gradi: fr(rotDi(l.nx, l.ny)), colore: '#1d2733', materiale: 'vetro' });
  }
  if (!R.pezzi.length) delete R.pezzi;
  return R;
}

/** an opening of the gallery in a vocabulary description → a facade element drawn by the catalogue (gen.js):
 *  size and place from the metres when the description has them, else from x0..x1 and the storey; colours that the
 *  opening does not give come from the description's (frames, shutters, doors) */
function galleryOpening(o, t, l, H, y0, y1, col) {
  const x0 = n(o.x0, 0.4, 0, 1), x1 = n(o.x1, 0.5, 0, 1);
  const w = o.larghezza_m ?? Math.max(0.3, (x1 - x0) * l.L), h = o.altezza_m ?? Math.max(0.3, (y1 - y0) * H);
  const u = o.u_m ?? (x0 + x1) / 2 * l.L, z = o.z_m ?? y0 * H;
  const elemento = o.elemento || (t === 'oblo' ? 'finestra' : t);
  const p = { ...(o.parametri || {}) };
  if (p.telaio == null && col.serramenti && ['finestra', 'portafinestra'].includes(elemento) && col !== STILI.villa_tradizionale) p.telaio = col.serramenti;
  if (p.colore == null && ['porta', 'portone', 'garage'].includes(elemento)) p.colore = o.colore || col.serramenti;
  if (p.colore_persiane == null && (o.colore_persiane || col.persiane)) p.colore_persiane = o.colore_persiane || col.persiane;
  return { tipo: elemento, x0: fr((u - w / 2) / l.L), x1: fr((u + w / 2) / l.L), y0: fr(z / H), y1: fr((z + h) / H),
    galleria: { elemento, variante: o.variante || null, parametri: p, u_m: u, z_m: z, larghezza_m: w, altezza_m: h } };
}

/** a building of the generator edited by hand with a roof the generator does not draw (capanna, una falda): the roof
 *  as the vocabulary makes it (pieces), the rest stays the generator's (gen.js) */
function roofPieces(C, v) {
  const T = C.tetto || {};
  if (T.forma !== 'capanna' && T.forma !== 'una_falda') return null;
  const stile = STILI[C.stile] ? C.stile : 'villa_tradizionale';
  const R = compilaCasa({ stile, piani: C.piani, altezza_m: C.altezza_m ?? v.h, tetto: T, colori: C.colori }, v);
  return { pezzi: (R.pezzi || []).filter((p) => p.nome !== 'zoccolo'), origine_pezzi: R.origine_pezzi, altezza_m: R.altezza_m };
}

// le ricette con «casa» si traducono una volta sola (stessa ricetta → stesso risultato)
const CACHE = new WeakMap();
export function compilaOverride(volumi, ov) {
  if (!ov) return ov;
  let out = null;
  for (const v of volumi) {
    const R = ov[v.id]?.ricetta;
    if (!R || !R.casa) continue;
    if (R.casa.origine === 'generatore') {                           // drawn by the generator (gen.js), not compiled
      let C = CACHE.get(R);
      if (C === undefined) {
        let P = null;
        try { P = roofPieces(R.casa, v); } catch (e) { console.warn('tetto non traducibile', v.id, e); }
        C = P ? { ...R, ...P, pezzi: [...P.pezzi, ...(Array.isArray(R.pezzi) ? R.pezzi : [])] } : null;
        CACHE.set(R, C);
      }
      if (C) { out ||= { ...ov }; out[v.id] = { ...ov[v.id], ricetta: C }; }
      continue;
    }
    let C = CACHE.get(R);
    if (!C) {
      try { C = compilaCasa(R.casa, v, R); if (Array.isArray(R.pezzi)) C.pezzi = [...(C.pezzi || []), ...R.pezzi]; }
      catch (e) { console.warn('casa non traducibile', v.id, e); C = R; }
      CACHE.set(R, C);
    }
    out ||= { ...ov }; out[v.id] = { ...ov[v.id], ricetta: C };
  }
  return out || ov;
}
