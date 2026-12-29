// Motori calcolati scoppio per scoppio: niente registrazioni e niente oscillatori. Ogni cilindro apre la valvola di
// scarico una volta ogni due giri e butta un colpo di pressione nel suo collettore; i colpi si sommano nel tubo, che
// risuona, e passano dal silenziatore. Sopra ci stanno l'aspirazione e il ticchettio delle valvole.
// Il carattere viene dalla meccanica: quanti cilindri, in che ordine scoppiano e da quale bancata.
// Il risultato sono anelli che si ripetono senza stacco, a giri fissi, col gas aperto o in rilascio: li cuoce
// tools/cuoci-motori.mjs, li mescola voce.js. Qui niente browser: gira anche in Node.
const { sin, cos, exp, tanh, abs, max, min, round, floor, PI, sqrt } = Math;

export const MINIMO = 1300, ROSSO = 8300;
/** giri a cui si cuoce un anello, uguali per tutti i motori */
export const GIRI = [1300, 1800, 2500, 3450, 4700, 6300, 8300];

/**
 * bancate = la bancata (0 o 1) di ogni scoppio, in ordine; scarto = ritardo in più della bancata 1 (s): con le bancate che
 * non si alternano (V8) è il borbottio. ramo = collettore (s); scoppio, coda = quanto è secco il colpo (s);
 * tubo = [ritardo (s), quanto rimbalza]; chiuso, aperto = taglio del silenziatore in rilascio e a tutto gas (Hz);
 * casse = risonanze [Hz, Q, quanto]; sporco = saturazione; soffio = rumore del gas; storto = quanto i cilindri sono diversi
 * fra loro; caso = quanto cambia ogni scoppio; aria, ariaHz = aspirazione; valvole = ticchettio;
 * forte = volume [al minimo, in alto]; turbo = fischio e sfiato.
 */
export const MOTORI = {
  v8: { nome: 'V8 aspirato', bancate: [0, 1, 1, 0, 1, 0, 0, 1], scarto: 0.00025, ramo: 0.0014,
    scoppio: 0.0006, coda: 0.0015, tubo: [0.0112, 0.48], chiuso: 750, aperto: 2300,
    casse: [[105, 1.7, 0.9], [260, 1.6, 1], [620, 1.6, 1.4], [1150, 1.7, 1.3], [2100, 1.8, 0.3]],
    sporco: 1.7, soffio: 0.34, storto: 0.09, caso: 0.05, aria: 0.5, ariaHz: [220, 560], valvole: 0.03, forte: [0.5, 1], turbo: 0 },
  v6: { nome: 'V6 biturbo', bancate: [0, 1, 0, 1, 0, 1], scarto: 0.00012, ramo: 0.0012,
    scoppio: 0.0007, coda: 0.0015, tubo: [0.0096, 0.42], chiuso: 800, aperto: 2500,
    casse: [[125, 1.7, 0.6], [340, 1.7, 1], [800, 1.6, 1.7], [1350, 1.7, 1.6], [2300, 1.8, 0.35]],
    sporco: 1.6, soffio: 0.4, storto: 0.08, caso: 0.05, aria: 0.45, ariaHz: [260, 640], valvole: 0.03, forte: [0.5, 1], turbo: 1 },
  v12: { nome: 'V12 aspirato', bancate: [0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1], scarto: 0.00004, ramo: 0.0009,
    scoppio: 0.0003, coda: 0.0007, tubo: [0.0074, 0.45], chiuso: 1100, aperto: 3800,
    casse: [[170, 1.6, 0.4], [480, 1.6, 0.9], [1100, 1.5, 1.6], [1900, 1.6, 1.7], [3100, 1.8, 0.7]],
    sporco: 1.3, soffio: 0.22, storto: 0.03, caso: 0.025, aria: 0.6, ariaHz: [340, 900], valvole: 0.03, forte: [0.36, 0.82], turbo: 0 },
  b6: { nome: 'boxer 6 aspirato', bancate: [0, 1, 0, 1, 0, 1], scarto: 0.0002, ramo: 0.0010,
    scoppio: 0.0005, coda: 0.0013, tubo: [0.0086, 0.52], chiuso: 950, aperto: 3100,
    casse: [[135, 1.7, 0.5], [400, 1.6, 1.1], [920, 1.5, 1.9], [1600, 1.6, 1.9], [2700, 1.8, 0.5]],
    sporco: 1.7, soffio: 0.32, storto: 0.06, caso: 0.045, aria: 0.75, ariaHz: [300, 760], valvole: 0.045, forte: [0.5, 1], turbo: 0 },
};

/** quanto deve suonare forte un anello (valore efficace): sale coi giri e col gas */
export const livello = (M, giri, gas) => {
  const u = max(0, min(1, (giri - MINIMO) / (ROSSO - MINIMO)));
  return 0.2 * (M.forte[0] + (M.forte[1] - M.forte[0]) * u ** 0.7) * (0.55 + 0.45 * gas);
};

/** numeri casuali con seme: a ogni cottura gli stessi suoni */
const seme = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
/** filtro a due poli: 'banda' (picco 1) o 'basso' */
function filtro(tipo, hz, q, fs) {
  const w = 2 * PI * min(hz, fs * 0.45) / fs, a = sin(w) / (2 * q), a0 = 1 + a;
  const [b0, b1, b2] = tipo === 'banda' ? [a / a0, 0, -a / a0] : [(1 - cos(w)) / 2 / a0, (1 - cos(w)) / a0, (1 - cos(w)) / 2 / a0];
  const a1 = -2 * cos(w) / a0, a2 = (1 - a) / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
/** passa basso a un polo */
const lento = (hz, fs) => { const k = 1 - exp(-2 * PI * hz / fs); let y = 0; return (x) => (y += (x - y) * k); };
const ritardo = (sec, fs) => {
  const n = max(1, round(sec * fs)), B = new Float32Array(n); let i = 0;
  return { leggi: () => B[i], scrivi: (v) => { B[i] = v; if (++i === n) i = 0; } };
};

/** dal gas che esce dai cilindri a quello che si sente dietro all'auto */
function scarico(M, gas, fs) {
  const [t, r] = M.tubo, lungo = ritardo(t, fs), corto = ritardo(t * 0.31, fs), s1 = lento(1400, fs), s2 = lento(2400, fs);
  const taglio = M.chiuso + (M.aperto - M.chiuso) * gas, F1 = filtro('basso', taglio, 0.75, fs), F2 = filtro('basso', taglio * 2.4, 0.6, fs);
  const casse = M.casse.map(([hz, q, k]) => [filtro('banda', hz, q, fs), k]);
  const continua = lento(38, fs), continua2 = lento(18, fs), sp = 0.4 + M.sporco * (0.35 + 0.65 * gas);
  return (x) => {
    let y = x - r * s1(lungo.leggi()) - r * 0.55 * s2(corto.leggi());
    lungo.scrivi(y); corto.scrivi(y); y -= continua(y);
    y = tanh(sp * y + 0.25 * sp) - tanh(0.25 * sp); y -= continua2(y); y /= sqrt(sp);
    let o = F1(y) * 0.75 + F2(y) * 0.12;
    for (const [f, k] of casse) o += f(y) * k;
    return o;
  };
}

/** quello che un cilindro butta fuori (gas) e tira dentro (aria) al punto p (0…1) del suo ciclo di T secondi */
function cilindro(M, p, T, gas) {
  const s = p * T, colpo = (1 - exp(-s / M.scoppio)) * exp(-s / M.coda), spinge = p < 0.27 ? sin(PI * p / 0.27) : 0;
  // in rilascio il cilindro è quasi vuoto e un po' di gas torna indietro
  const risucchio = gas ? 0 : 0.12 * (p < 0.12 ? sin(PI * p / 0.12) : 0);
  const q = p < 0.5 ? p + 0.5 : p - 0.5, l = q < 0.26 ? sin(PI * q / 0.26) : 0;
  return { fuori: 1.5 * colpo + 0.3 * spinge, risucchio, dentro: l * l };
}

/** un anello a tot giri al minuto, gas = 1 (tira) o 0 (rilascio) → { dati, hz }, hz = cicli (due giri) al secondo */
export function cuoci(M, giri, gas, { sec = 1.8, fs = 32000, sopra = 2 } = {}) {
  const C = M.bancate.length, cicli = max(8, round(sec * giri / 120)), N = round(cicli * 120 / giri * fs);
  const Fs = fs * sopra, n = N * sopra, T = N / fs / cicli, R = seme(7919 + round(giri) * 13 + (gas ? 5 : 0));
  const storto = M.bancate.map(() => 1 + (R() * 2 - 1) * 2 * M.storto), piano = (giri < GIRI[1] ? 1.5 : 1) * (gas ? 1 : 1.8);
  const caso = M.bancate.map(() => Float32Array.from({ length: cicli }, () => 1 + (R() + R() + R() - 1.5) * 1.6 * M.caso * piano));
  const rumore = Float32Array.from({ length: n }, () => R() * 2 - 1);
  const rami = M.bancate.map((b, c) => ritardo(M.ramo * (1 + 0.05 * (c % 3)) + b * M.scarto, Fs)), S = scarico(M, gas, Fs);
  const A1 = filtro('banda', M.ariaHz[0], 1.3, Fs), A2 = filtro('banda', M.ariaHz[1], 1.6, Fs), Av = lento(1600, Fs);
  const V1 = filtro('banda', 3100, 0.9, Fs), V2 = filtro('banda', 5200, 1.2, Fs), finale = filtro('basso', fs * 0.42, 0.7, Fs), nb = lento(3500, Fs);
  const spinta = gas ? 1 : 0.3, kv = exp(-1 / (0.0011 * Fs)), unPasso = 1 / (T * Fs), out = new Float32Array(N);
  let tic = 0, e = 0;
  // prima un pezzo a vuoto, che riempie i tubi: così la fine si salda con l'inizio
  for (let i = -round(0.35 * Fs); i < n; i++) {
    const j = i < 0 ? i + n : i, f = j * cicli / n, r = rumore[j], gonfio = 1 + M.soffio * nb(r) * 1.8;
    let tot = 0, aria = 0;
    for (let c = 0; c < C; c++) {
      const pc = f + c / C, k = floor(pc) % cicli, p = pc - floor(pc), q = cilindro(M, p, T, gas);
      tot += rami[c].leggi(); rami[c].scrivi((spinta * storto[c] * caso[c][k] * q.fuori - q.risucchio) * gonfio);
      aria -= q.dentro * storto[c] * (gas ? 1 : 0.18);
      if (p < unPasso || abs(p - 0.3) < 0.5 * unPasso) tic += 0.6 + 0.8 * abs(r);
    }
    tic *= kv; aria = Av(aria * (1 + 0.5 * r));
    const y = finale(S(tot) + M.aria * (A1(aria) * 0.9 + A2(aria) * 0.7) + M.valvole * (gas ? 1 : 0.4) * (V1(tic * r) + 0.6 * V2(tic * r)) * 1.6);
    if (i >= 0 && i % sopra === 0) { out[i / sopra] = y; e += y * y; }
  }
  const k = livello(M, giri, gas) / sqrt(e / N);
  for (let i = 0; i < N; i++) out[i] *= k;
  return { dati: out, hz: 1 / T };
}

/** uno scoppiettio in rilascio: benzina che brucia nel tubo, un terzo di secondo; k = quale (sono tutti diversi) */
export function cuociBotto(M, k, fs = 32000) {
  const Fs = fs * 2, n = round(0.32 * Fs), R = seme(k * 104729), S = scarico(M, 0.85, Fs), finale = filtro('basso', fs * 0.42, 0.7, Fs), nb = lento(2600, Fs);
  const colpi = [[0.002, 1]], out = new Float32Array(n >> 1);
  if (R() < 0.55) colpi.push([0.018 + R() * 0.03, 0.4 + R() * 0.4]);
  let picco = 0;
  for (let i = 0; i < n; i++) {
    const t = i / Fs, r = nb(R() * 2 - 1) * 1.9; let x = 0;
    for (const [q, f] of colpi) if (t > q) { const s = t - q; x += f * (1 - exp(-s / 0.0003)) * (3.2 * exp(-s / 0.0035) - 1.1 * exp(-s / 0.012)) * (1 + 0.9 * r); }
    const y = finale(S(x)) * min(1, (n - i) / (0.08 * Fs));
    if (!(i & 1)) { out[i >> 1] = y; picco = max(picco, abs(y)); }
  }
  for (let i = 0; i < out.length; i++) out[i] *= 0.7 / picco;
  return out;
}

/** i due anelli attorno a tot giri e quanto pesa ognuno: [[indice, peso], …] */
export function fra(giri) {
  if (giri <= GIRI[0]) return [[0, 1]];
  for (let i = 1; i < GIRI.length; i++) if (giri < GIRI[i]) {
    const u = Math.log(giri / GIRI[i - 1]) / Math.log(GIRI[i] / GIRI[i - 1]);
    return [[i - 1, max(0, cos(u * PI / 2)) ** 1.4], [i, sin(u * PI / 2) ** 1.4]];
  }
  return [[GIRI.length - 1, 1]];
}
