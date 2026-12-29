// Libreria degli elementi base della mappa: porte, portoni, garage, finestre, portefinestre, vetrine, cancelli.
// Scritti una volta, parametrici (misure, ante, stile, colori), uguali per l'architetto e per il generatore.
// Nessuna dipendenza. Un elemento è una lista di PARTI semplici nel suo sistema locale:
//   u = metri lungo il muro da sinistra dell'elemento (guardandolo da fuori), v = metri in su dal fondo dell'elemento,
//   w = metri in fuori dalla faccia del muro (0 = faccia del muro; il muro non si buca: la profondità si finge con i colori)
// Parti:  {k: 'box', u0, u1, v0, v1, w0, w1, col, mat}
//         {k: 'barra', u, v0, v1, w, d, col, mat}            barra tonda verticale (sbarre, maniglioni)
//         {k: 'arco', u0, u1, v0, v1, w0, w1, col, mat, anello?}   semicerchio pieno (o anello largo «anello» m) con la base a v0
// mat: vetro | metallo | legno | pietra | intonaco | plastica | anta (a door's plain leaf: the generator's «porte»)
// Uscite: aPezziMuro (pezzi del motore delle ricette, su un muro), aPezziPianta (pezzi in pianta: cancelli), aThree (three.js).

export const VERSIONE = 1;
const fr = (x) => Math.round(x * 1000) / 1000;
const B = (u0, u1, v0, v1, w0, w1, col, mat = 'legno') => ({ k: 'box', u0, u1, v0, v1, w0, w1, col, mat });
const scuro = (hex, f = 0.7) => { const n = parseInt(String(hex).slice(1), 16); const c = (s) => Math.max(0, Math.min(255, Math.round(((n >> s) & 255) * f))); return '#' + [16, 8, 0].map((s) => c(s).toString(16).padStart(2, '0')).join(''); };
const VETRO = '#2b3a46', SPALLA = '#5f5a52', PIETRA = '#d6d0c2', FERRO = '#2e3134';

// ------------------------------------------------------------------------------------------------ pezzi comuni
function cornice(P, L, H, { larga = 0.12, col = '#efe9dc', sotto = false } = {}) {          // contorno in rilievo (pietra/intonaco)
  P.push(B(-larga, 0, sotto ? -larga : 0, H, 0, 0.03, col, 'pietra'), B(L, L + larga, sotto ? -larga : 0, H, 0, 0.03, col, 'pietra'), B(-larga, L + larga, H, H + larga, 0, 0.035, col, 'pietra'));
  if (sotto) P.push(B(-larga, L + larga, -larga, 0, 0, 0.03, col, 'pietra'));
}
function spalla(P, L, H, larga = 0.06) {                       // finta profondità del vano: bordo scuro dentro il telaio
  P.push(B(0, larga, 0, H, 0, 0.004, SPALLA, 'intonaco'), B(L - larga, L, 0, H, 0, 0.004, SPALLA, 'intonaco'), B(0, L, H - larga, H, 0, 0.004, SPALLA, 'intonaco'));
}
function telaio(P, u0, u1, v0, v1, s, w, col, mat = 'legno') {  // quattro listelli
  P.push(B(u0, u0 + s, v0, v1, w[0], w[1], col, mat), B(u1 - s, u1, v0, v1, w[0], w[1], col, mat), B(u0, u1, v0, v0 + s, w[0], w[1], col, mat), B(u0, u1, v1 - s, v1, w[0], w[1], col, mat));
}
function doghe(P, u0, u1, v0, v1, passo, w, col, vert = false) { // righe in rilievo (persiane, basculanti, serrande)
  if (vert) for (let u = u0 + passo / 2; u < u1; u += passo) P.push(B(u - 0.012, u + 0.012, v0, v1, w, w + 0.012, scuro(col, 0.82)));
  else for (let v = v0 + passo / 2; v < v1; v += passo) P.push(B(u0, u1, v - 0.012, v + 0.012, w, w + 0.012, scuro(col, 0.82)));
}

// ------------------------------------------------------------------------------------------------ finestra / portafinestra
function finestra(p, porta = false) {
  const L = p.larghezza_m ?? (porta ? 1.2 : 1.1), H = p.altezza_m ?? (porta ? 2.3 : 1.4);
  // only the glass, flush with the wall: the ribbon windows of sheds, the tall windows of churches
  if (p.nastro) return { parti: [B(0, L, 0, H, 0, p.spessore_m ?? 0.04, p.colore_vetro || '#2a3640', 'vetro')], L, H };
  if (p.minimale) return minimale(p, porta, L, H);
  const tel = p.telaio || '#ece8de', P = [];
  const ante = p.ante ?? (L < 0.75 ? 1 : L < 1.9 ? 2 : 3);
  const arco = !!p.arco, ha = arco ? L / 2 : 0, Hr = H - ha;                // parte rettangolare sotto l'arco
  spalla(P, L, Hr);
  P.push(B(0.05, L - 0.05, 0.05, Hr - 0.03, 0.004, 0.012, VETRO, 'vetro'));
  telaio(P, 0, L, 0, Hr, 0.07, [0, 0.07], tel);
  const la = (L - 0.1) / ante;
  for (let i = 0; i < ante; i++) {                                            // ante con il loro telaio interno
    const a0 = 0.05 + i * la, a1 = a0 + la;
    telaio(P, a0, a1, 0.05, Hr - (p.traverso ? 0.4 : 0.05), 0.05, [0.01, 0.055], tel);
    if (porta) P.push(B(a0 + 0.05, a1 - 0.05, 0.05, 0.32, 0.01, 0.05, tel));                // zoccolo pieno della portafinestra
    if (p.traversini) for (let k = 1; k < 3; k++) P.push(B(a0 + 0.05, a1 - 0.05, 0.05 + k * (Hr - 0.1) / 3 - 0.012, 0.05 + k * (Hr - 0.1) / 3 + 0.012, 0.012, 0.04, tel));
    if (i < ante - 1 || ante === 1) P.push(B(a1 - (ante === 1 ? 0.12 : 0.03), a1 - (ante === 1 ? 0.1 : 0.01), Hr / 2 - 0.07, Hr / 2 + 0.07, 0.05, 0.085, '#b9b4aa', 'metallo'));   // maniglia
  }
  if (p.traverso) P.push(B(0.05, L - 0.05, Hr - 0.45, Hr - 0.37, 0.01, 0.06, tel));
  if (arco) P.push({ k: 'arco', u0: 0, u1: L, v0: Hr, v1: H, w0: 0.004, w1: 0.012, col: VETRO, mat: 'vetro' },
    { k: 'arco', u0: 0, u1: L, v0: Hr, v1: H, w0: 0, w1: 0.07, col: tel, mat: 'legno', anello: 0.07 });
  if (!porta && p.davanzale !== false) P.push(B(-0.06, L + 0.06, -0.06, 0, 0, 0.12, p.colore_davanzale || PIETRA, 'pietra'));
  if (porta) P.push(B(-0.02, L + 0.02, -0.03, 0.01, 0, 0.1, PIETRA, 'pietra'));
  if (p.cornice) cornice(P, L, arco ? H : Hr, { col: p.colore_cornice || '#efe9dc', sotto: false });
  // oscuranti
  const pc = p.colore_persiane || '#4f6b43';
  if (p.persiane === 'aperte') {
    const lp = L / Math.max(1, Math.min(2, ante));
    for (const [a, b] of [[-lp, 0], [L, L + lp]]) { P.push(B(a, b, 0, Hr, 0.02, 0.05, pc)); doghe(P, a + 0.04, b - 0.04, 0.05, Hr - 0.05, 0.07, 0.05, pc); }
  } else if (p.persiane === 'chiuse') {
    P.push(B(0, L, 0, Hr, 0.075, 0.1, pc)); doghe(P, 0.04, L - 0.04, 0.05, Hr - 0.05, 0.07, 0.1, pc);
    if (ante > 1) for (let i = 1; i < ante; i++) P.push(B(i * L / ante - 0.01, i * L / ante + 0.01, 0, Hr, 0.1, 0.115, scuro(pc)));
  } else if (p.persiane === 'tapparella') {
    const giu = p.tapparella_giu ?? 0.35;
    P.push(B(0.05, L - 0.05, Hr * (1 - giu), Hr - 0.05, 0.015, 0.03, p.colore_tapparella || '#c9c4b8', 'plastica'));
    doghe(P, 0.05, L - 0.05, Hr * (1 - giu), Hr - 0.05, 0.05, 0.03, p.colore_tapparella || '#c9c4b8');
  } else if (p.persiane === 'scuri') {
    P.push(B(-L / 2, 0, 0, Hr, 0.02, 0.05, pc), B(L, L * 1.5, 0, Hr, 0.02, 0.05, pc));
    for (const [a, b] of [[-L / 2, 0], [L, L * 1.5]]) { P.push(B(a + 0.04, b - 0.04, Hr * 0.15, Hr * 0.18, 0.05, 0.065, scuro(pc)), B(a + 0.04, b - 0.04, Hr * 0.82, Hr * 0.85, 0.05, 0.065, scuro(pc))); }
  }
  if (p.inferriata) {
    for (let u = 0.1; u < L - 0.05; u += 0.12) P.push({ k: 'barra', u, v0: 0.02, v1: Hr - 0.02, w: 0.11, d: 0.018, col: FERRO, mat: 'metallo' });
    for (const v of [0.12, Hr - 0.12]) P.push(B(0.02, L - 0.02, v - 0.015, v + 0.015, 0.1, 0.125, FERRO, 'metallo'));
  }
  return { parti: P, L, H };
}

// a modern window: one slim metal profile, large panes, no leaves to see, no stone sill (the house of today)
function minimale(p, porta, L, H) {
  const tel = p.telaio || '#3a3d40', P = [], ante = p.ante ?? (L < 1.3 ? 1 : 2);
  spalla(P, L, H, 0.04);
  P.push(B(0.035, L - 0.035, 0.035, H - 0.035, 0.004, 0.012, VETRO, 'vetro'));
  telaio(P, 0, L, 0, H, 0.035, [0, 0.05], tel, 'metallo');
  for (let i = 1; i < ante; i++) P.push(B(i * L / ante - 0.015, i * L / ante + 0.015, 0.035, H - 0.035, 0.01, 0.045, tel, 'metallo'));
  P.push(B(L / ante - 0.11, L / ante - 0.09, H / 2 - 0.08, H / 2 + 0.08, 0.045, 0.075, '#c9c4b8', 'metallo'));   // handle
  if (porta) P.push(B(-0.02, L + 0.02, -0.03, 0.01, 0, 0.08, PIETRA, 'pietra'));
  else if (p.davanzale) P.push(B(-0.03, L + 0.03, -0.04, 0, 0, 0.06, p.colore_davanzale || '#bdb8ae', 'pietra'));
  if (p.persiane === 'tapparella' || p.persiane === 'frangisole') {
    const giu = p.tapparella_giu ?? 0.35, c = p.colore_tapparella || (p.persiane === 'frangisole' ? '#6f7377' : '#c9c4b8');
    P.push(B(0.035, L - 0.035, H * (1 - giu), H - 0.035, 0.015, 0.03, c, p.persiane === 'frangisole' ? 'metallo' : 'plastica'));
    doghe(P, 0.035, L - 0.035, H * (1 - giu), H - 0.035, p.persiane === 'frangisole' ? 0.09 : 0.05, 0.03, c);
  }
  return { parti: P, L, H };
}

// ------------------------------------------------------------------------------------------------ porta / portone
function porta(p, grande = false) {
  const L = p.larghezza_m ?? (grande ? 2.2 : 1.0), Htot = p.altezza_m ?? (grande ? 3.0 : 2.25);
  const col = p.colore || (grande ? '#5a3b26' : '#6b4a32'), tel = p.telaio || scuro(col, 0.8), P = [];
  const ante = p.ante ?? (L > 1.4 ? 2 : 1), stile = p.stile || (grande ? 'pannelli' : 'pannelli');
  // one plain leaf flush with the wall (material «anta»): the doors of sheds and churches as the generator draws them
  if (stile === 'lastra') return { parti: [B(0, L, 0, Htot, 0, p.spessore_m ?? 0.05, col, 'anta')], L, H: Htot };
  const arco = !!p.arco, ha = arco ? L / 2 : 0;
  const sopra = p.sopraluce && !arco ? 0.45 : 0, H = Htot - ha - sopra;          // anta rettangolare
  spalla(P, L, H + sopra, 0.05);
  telaio(P, 0, L, 0, H + sopra, 0.08, [0, 0.07], tel);
  const la = (L - 0.16) / ante;
  for (let i = 0; i < ante; i++) {
    const a0 = 0.08 + i * la, a1 = a0 + la;
    P.push(B(a0, a1, 0.02, H - 0.02, 0.005, 0.035, col));
    if (stile === 'pannelli') {                                                 // specchiature in rilievo: 2 colonne × 3 file (o 1 × 3)
      const nc = la > 0.7 ? 2 : 1, nf = grande ? 4 : 3, m = 0.09, wc = (la - m * (nc + 1)) / nc, hf = (H - 0.04 - m * (nf + 1)) / nf;
      for (let c = 0; c < nc; c++) for (let f = 0; f < nf; f++) {
        const u = a0 + m + c * (wc + m), v = 0.02 + m + f * (hf + m);
        P.push(B(u, u + wc, v, v + hf, 0.035, 0.05, scuro(col, 0.88)), B(u + 0.04, u + wc - 0.04, v + 0.04, v + hf - 0.04, 0.05, 0.06, col));
      }
    } else if (stile === 'vetro') {
      telaio(P, a0 + 0.08, a1 - 0.08, H * 0.4, H - 0.12, 0.04, [0.035, 0.055], tel);
      P.push(B(a0 + 0.12, a1 - 0.12, H * 0.4 + 0.04, H - 0.16, 0.04, 0.045, VETRO, 'vetro'));
      P.push(B(a0 + 0.08, a1 - 0.08, 0.12, H * 0.36, 0.035, 0.05, scuro(col, 0.88)));
    } else if (stile === 'doghe') {
      doghe(P, a0, a1, 0.04, H - 0.04, 0.11, 0.035, col, true);
    } else if (stile === 'blindata') {
      P.push(B(a0 + 0.06, a1 - 0.06, 0.08, H - 0.08, 0.035, 0.045, scuro(col, 0.9)));
      for (let k = 1; k < 5; k++) P.push(B(a0 + 0.1, a1 - 0.1, k * H / 5 - 0.01, k * H / 5 + 0.01, 0.045, 0.05, scuro(col, 0.75)));
    }
    // maniglia (o pomo) sul lato di chiusura
    const um = ante === 2 ? (i === 0 ? a1 - 0.1 : a0 + 0.06) : a1 - 0.12;
    if (grande) P.push({ k: 'barra', u: um + 0.02, v0: H * 0.42, v1: H * 0.56, w: 0.08, d: 0.025, col: '#b08d3c', mat: 'metallo' });
    else P.push(B(um, um + 0.06, H * 0.43, H * 0.47, 0.035, 0.07, '#c9c4b8', 'metallo'), B(um, um + 0.14, H * 0.445, H * 0.465, 0.07, 0.09, '#c9c4b8', 'metallo'));
  }
  if (ante === 2) P.push(B(0.08 + la - 0.012, 0.08 + la + 0.012, 0.02, H - 0.02, 0.035, 0.06, tel));
  if (grande && p.borchie !== false && stile === 'pannelli') for (let i = 0; i < ante; i++) for (let k = 0; k < 4; k++) {
    const u = 0.08 + i * la + la / 2, v = 0.3 + k * (H - 0.6) / 3; P.push(B(u - 0.025, u + 0.025, v - 0.025, v + 0.025, 0.06, 0.08, '#2a2522', 'metallo'));
  }
  if (sopra) { P.push(B(0.08, L - 0.08, H, H + sopra - 0.08, 0.004, 0.012, VETRO, 'vetro'), B(0, L, H - 0.03, H + 0.04, 0, 0.07, tel)); for (let k = 1; k < 3; k++) P.push(B(k * L / 3 - 0.015, k * L / 3 + 0.015, H, H + sopra, 0.01, 0.05, tel)); }
  if (arco) P.push({ k: 'arco', u0: 0, u1: L, v0: H, v1: H + ha, w0: 0.004, w1: 0.012, col: VETRO, mat: 'vetro' },
    { k: 'arco', u0: 0, u1: L, v0: H, v1: H + ha, w0: 0, w1: 0.07, col: tel, mat: 'legno', anello: 0.08 });
  P.push(B(-0.04, L + 0.04, -0.04, 0.02, 0, 0.16, PIETRA, 'pietra'));            // soglia
  if (p.cornice ?? grande) {
    cornice(P, L, H + sopra, { larga: grande ? 0.22 : 0.12, col: p.colore_cornice || '#e2dccd' });
    if (arco) P.push({ k: 'arco', u0: -0.22, u1: L + 0.22, v0: H, v1: H + ha + 0.22, w0: 0, w1: 0.03, col: p.colore_cornice || '#e2dccd', mat: 'pietra', anello: 0.22 });
  }
  return { parti: P, L, H: Htot };
}

// ------------------------------------------------------------------------------------------------ garage
function garage(p) {
  const L = p.larghezza_m ?? 2.5, H = p.altezza_m ?? 2.3, col = p.colore || '#9a9c9a', P = [], stile = p.stile || 'basculante';
  spalla(P, L, H, 0.05);
  telaio(P, 0, L, 0, H, 0.06, [0, 0.05], scuro(col, 0.75), 'metallo');
  P.push(B(0.06, L - 0.06, 0.02, H - 0.06, 0.005, 0.03, col, 'metallo'));
  if (stile === 'basculante') { doghe(P, 0.1, L - 0.1, 0.06, H - 0.1, 0.16, 0.03, col, true); P.push(B(L / 2 - 0.12, L / 2 + 0.12, H * 0.35, H * 0.38, 0.03, 0.06, '#c9c4b8', 'metallo')); }
  else if (stile === 'sezionale') { const n = 5; for (let k = 1; k < n; k++) P.push(B(0.06, L - 0.06, k * H / n - 0.012, k * H / n + 0.012, 0.03, 0.035, scuro(col, 0.7), 'metallo')); doghe(P, 0.06, L - 0.06, 0.02, H - 0.06, 0.08, 0.03, col); }
  else if (stile === 'serranda') { doghe(P, 0.06, L - 0.06, 0.02, H - 0.06, 0.07, 0.03, col); P.push(B(-0.05, L + 0.05, H - 0.02, H + 0.3, 0, 0.18, scuro(col, 0.85), 'metallo')); }
  return { parti: P, L, H };
}

// ------------------------------------------------------------------------------------------------ vetrina (negozi)
function vetrina(p) {
  const L = p.larghezza_m ?? 3.0, H = p.altezza_m ?? 2.7, tel = p.telaio || '#2f3236', P = [];
  const zoc = 0.35, sopra = H > 2.6 ? 0.4 : 0, Hv = H - sopra;
  const pos = p.porta ?? 'nessuna', lp = 1.0;
  spalla(P, L, H, 0.05);
  P.push(B(0.04, L - 0.04, zoc, Hv - 0.04, 0.004, 0.012, VETRO, 'vetro'));
  P.push(B(0, L, 0, zoc, 0.005, 0.05, p.colore_zoccolo || scuro(tel, 1.4), 'metallo'));
  telaio(P, 0, L, 0, H, 0.06, [0, 0.07], tel, 'metallo');
  if (sopra) { P.push(B(0.06, L - 0.06, Hv, H - 0.06, 0.004, 0.012, VETRO, 'vetro'), B(0, L, Hv - 0.04, Hv + 0.03, 0, 0.07, tel, 'metallo')); }
  let pu = null;
  if (pos !== 'nessuna') pu = pos === 'sx' ? 0.06 : pos === 'dx' ? L - 0.06 - lp : L / 2 - lp / 2;
  const tratti = pu == null ? [[0, L]] : [[0, pu], [pu + lp, L]];
  for (const [a, b] of tratti) { const n = Math.max(1, Math.round((b - a) / 1.4)); for (let k = 1; k < n; k++) { const u = a + k * (b - a) / n; P.push(B(u - 0.03, u + 0.03, zoc, Hv, 0, 0.07, tel, 'metallo')); } }
  if (pu != null) {                                                            // porta a vetri con maniglione
    P.push(B(pu, pu + lp, 0, 0.02, 0, 0.1, '#9a9a96', 'pietra'), B(pu + 0.03, pu + lp - 0.03, 0.02, Hv - 0.04, 0.004, 0.012, VETRO, 'vetro'));
    telaio(P, pu, pu + lp, 0, Hv, 0.07, [0, 0.075], tel, 'metallo');
    P.push({ k: 'barra', u: pu + lp - 0.15, v0: 0.85, v1: 1.45, w: 0.1, d: 0.03, col: '#c9c4b8', mat: 'metallo' });
  }
  return { parti: P, L, H };
}

// ------------------------------------------------------------------------------------------------ cancello (in pianta)
// u lungo la linea del cancello (centrato: da -L/2 a L/2), v in su dal terreno, w spessore attorno a 0
function cancello(p) {
  const L = p.larghezza_m ?? (p.tipo === 'pedonale' ? 1.2 : 3.6), H = p.altezza_m ?? (p.tipo === 'pedonale' ? 1.7 : 1.6);
  const col = p.colore || FERRO, stile = p.stile || 'sbarre', P = [], h = L / 2;
  const ante = p.ante ?? (p.scorrevole ? 1 : L > 1.6 ? 2 : 1);
  if (p.pilastri !== false) {
    const pc = p.colore_pilastri || '#cfc6b4', hp = H + 0.25;
    for (const s of [-1, 1]) {
      P.push(B(s * h + (s < 0 ? -0.4 : 0), s * h + (s < 0 ? 0 : 0.4), 0, hp, -0.2, 0.2, pc, 'intonaco'));
      P.push(B(s * h + (s < 0 ? -0.45 : -0.05), s * h + (s < 0 ? 0.05 : 0.45), hp, hp + 0.08, -0.25, 0.25, PIETRA, 'pietra'));
    }
  }
  const la = L / ante;
  for (let i = 0; i < ante; i++) {
    const a0 = -h + i * la + 0.03, a1 = a0 + la - 0.06, base = 0.08;
    P.push(B(a0, a1, base, base + 0.06, -0.025, 0.025, col, 'metallo'), B(a0, a1, H - 0.06, H, -0.025, 0.025, col, 'metallo'));
    P.push(B(a0, a0 + 0.05, base, H, -0.025, 0.025, col, 'metallo'), B(a1 - 0.05, a1, base, H, -0.025, 0.025, col, 'metallo'));
    if (stile === 'sbarre' || stile === 'lance') {
      for (let u = a0 + 0.12; u < a1 - 0.06; u += 0.12) {
        P.push({ k: 'barra', u, v0: base, v1: H + (stile === 'lance' ? 0.12 : 0), w: 0, d: 0.02, col, mat: 'metallo' });
        if (stile === 'lance') P.push(B(u - 0.025, u + 0.025, H + 0.1, H + 0.17, -0.012, 0.012, col, 'metallo'));
      }
      P.push(B(a0, a1, H * 0.55, H * 0.55 + 0.04, -0.02, 0.02, col, 'metallo'));
    } else if (stile === 'pieno') {
      P.push(B(a0 + 0.05, a1 - 0.05, base + 0.06, H - 0.06, -0.012, 0.012, col, 'metallo'));
      doghe(P, a0 + 0.05, a1 - 0.05, base + 0.06, H - 0.06, 0.15, 0.012, col);
    } else if (stile === 'grigliato') {
      for (let u = a0 + 0.1; u < a1 - 0.05; u += 0.1) P.push({ k: 'barra', u, v0: base, v1: H, w: 0, d: 0.008, col, mat: 'metallo' });
      for (let v = base + 0.1; v < H - 0.05; v += 0.1) P.push(B(a0, a1, v - 0.004, v + 0.004, -0.004, 0.004, col, 'metallo'));
    }
  }
  if (p.scorrevole) P.push(B(-h, h + L, 0, 0.04, -0.04, 0.04, '#6b6e70', 'metallo'));   // binario
  return { parti: P, L, H, pianta: true };
}

// ------------------------------------------------------------------------------------------------ catalogo
export const ELEMENTI = {
  finestra: { fn: (p) => finestra(p, false), nome: 'finestra', parametri: 'larghezza_m, altezza_m, ante (1-3), traverso, traversini, arco, davanzale, cornice, persiane (nessuna|aperte|chiuse|tapparella|scuri; minimale: tapparella|frangisole), tapparella_giu, inferriata, telaio, colore_persiane, colore_tapparella, minimale, nastro (solo vetro), colore_vetro, spessore_m' },
  portafinestra: { fn: (p) => finestra(p, true), nome: 'portafinestra', parametri: 'larghezza_m, altezza_m, ante, traverso, arco, cornice, persiane, telaio, colore_persiane, minimale' },
  porta: { fn: (p) => porta(p, false), nome: 'porta', parametri: 'larghezza_m, altezza_m, ante (1-2), stile (pannelli|vetro|doghe|blindata|liscia|lastra), sopraluce, arco, cornice, colore, telaio, spessore_m' },
  portone: { fn: (p) => porta(p, true), nome: 'portone', parametri: 'larghezza_m, altezza_m, ante, stile (pannelli|vetro|doghe|blindata|lastra), arco, borchie, cornice, colore_cornice, colore, spessore_m' },
  garage: { fn: garage, nome: 'garage', parametri: 'larghezza_m, altezza_m, stile (basculante|sezionale|serranda), colore' },
  vetrina: { fn: vetrina, nome: 'vetrina', parametri: 'larghezza_m, altezza_m, porta (nessuna|centro|sx|dx), telaio, colore_zoccolo' },
  cancello: { fn: cancello, nome: 'cancello', parametri: 'larghezza_m, altezza_m, tipo (carraio|pedonale), ante, scorrevole, stile (sbarre|lance|pieno|grigliato), pilastri, colore, colore_pilastri' },
};

// ------------------------------------------------------------------------------------------------ the gallery
// Named VARIANTS: the ready choices a person recognises, each one element with the parameters of its FORM. Applying a
// variant to an opening replaces its form parameters (FORMA) and keeps its size, place and colours; `colori` are
// colours the variant brings only where the opening has none. Balconies are in the gallery too (drawn by the generator,
// viewer/gen.js, the same way on every building); roofs are in catalogs/tetti/. Names: '<element>/<variant>'.
export const GALLERIA_VERSIONE = 1;
export const FORMA = ['ante', 'traverso', 'traversini', 'arco', 'davanzale', 'cornice', 'persiane', 'tapparella_giu', 'inferriata', 'minimale',
  'nastro', 'stile', 'sopraluce', 'borchie', 'porta', 'spessore_m', 'parapetto'];
const V = (elemento, nome, parametri, colori = {}) => ({ elemento, nome, parametri, colori });
const VERDE = '#4f6b43';
export const VARIANTI = {
  'finestra/due-ante': V('finestra', 'Due ante', { ante: 2, davanzale: true, persiane: 'nessuna' }),
  'finestra/persiane': V('finestra', 'Due ante con persiane', { ante: 2, davanzale: true, persiane: 'aperte' }, { colore_persiane: VERDE }),
  'finestra/persiane-chiuse': V('finestra', 'Persiane chiuse', { ante: 2, davanzale: true, persiane: 'chiuse' }, { colore_persiane: VERDE }),
  'finestra/tapparella': V('finestra', 'Con tapparella', { ante: 2, davanzale: true, persiane: 'tapparella', tapparella_giu: 0.35 }),
  'finestra/anta-singola': V('finestra', 'Un\'anta', { ante: 1, davanzale: true, persiane: 'nessuna' }),
  'finestra/tre-ante': V('finestra', 'Tre ante', { ante: 3, davanzale: true, persiane: 'nessuna' }),
  'finestra/sopraluce': V('finestra', 'Con sopraluce e cornice', { ante: 2, traverso: true, cornice: true, davanzale: true, persiane: 'nessuna' }),
  'finestra/arco': V('finestra', 'Ad arco', { ante: 2, arco: true, cornice: true, davanzale: true, persiane: 'nessuna' }),
  'finestra/quadrotti': V('finestra', 'A quadrotti', { ante: 2, traversini: true, davanzale: true, persiane: 'nessuna' }),
  'finestra/inferriata': V('finestra', 'Con inferriata', { ante: 2, inferriata: true, davanzale: true, persiane: 'nessuna' }),
  'finestra/scuri': V('finestra', 'Con scuri di legno', { ante: 2, davanzale: true, persiane: 'scuri' }, { colore_persiane: '#6b4a2f' }),
  'finestra/moderna': V('finestra', 'Moderna, telaio sottile', { minimale: true }),
  'finestra/moderna-frangisole': V('finestra', 'Moderna con frangisole', { minimale: true, persiane: 'frangisole' }),
  'finestra/nastro': V('finestra', 'A nastro, solo vetro', { nastro: true }),
  'portafinestra/due-ante': V('portafinestra', 'Due ante', { ante: 2, persiane: 'nessuna' }),
  'portafinestra/persiane': V('portafinestra', 'Con persiane', { ante: 2, persiane: 'aperte' }, { colore_persiane: VERDE }),
  'portafinestra/tapparella': V('portafinestra', 'Con tapparella', { ante: 2, persiane: 'tapparella', tapparella_giu: 0.2 }),
  'portafinestra/anta-singola': V('portafinestra', 'Un\'anta', { ante: 1, persiane: 'nessuna' }),
  'portafinestra/arco': V('portafinestra', 'Ad arco', { ante: 2, arco: true, cornice: true, persiane: 'nessuna' }),
  'portafinestra/moderna': V('portafinestra', 'Moderna, telaio sottile', { minimale: true }),
  'porta/pannelli': V('porta', 'A pannelli', { stile: 'pannelli' }),
  'porta/vetro': V('porta', 'Con vetro', { stile: 'vetro' }),
  'porta/doghe': V('porta', 'A doghe', { stile: 'doghe' }),
  'porta/blindata': V('porta', 'Blindata', { stile: 'blindata' }),
  'porta/liscia': V('porta', 'Liscia', { stile: 'liscia' }),
  'porta/sopraluce': V('porta', 'Con sopraluce', { stile: 'pannelli', sopraluce: true }),
  'porta/arco': V('porta', 'Ad arco', { stile: 'pannelli', arco: true, cornice: true }),
  'portone/pannelli': V('portone', 'A pannelli con borchie', { stile: 'pannelli', ante: 2, cornice: true }),
  'portone/doghe': V('portone', 'A doghe', { stile: 'doghe', ante: 2 }),
  'portone/vetro': V('portone', 'Con vetri', { stile: 'vetro', ante: 2 }),
  'portone/arco': V('portone', 'Ad arco', { stile: 'pannelli', ante: 2, arco: true, cornice: true }),
  'portone/lastra': V('portone', 'Lastra liscia (capannoni)', { stile: 'lastra' }),
  'garage/basculante': V('garage', 'Basculante', { stile: 'basculante' }),
  'garage/sezionale': V('garage', 'Sezionale', { stile: 'sezionale' }),
  'garage/serranda': V('garage', 'Serranda', { stile: 'serranda' }),
  'vetrina/intera': V('vetrina', 'Senza porta', { porta: 'nessuna' }),
  'vetrina/porta-centro': V('vetrina', 'Porta al centro', { porta: 'centro' }),
  'vetrina/porta-sinistra': V('vetrina', 'Porta a sinistra', { porta: 'sx' }),
  'vetrina/porta-destra': V('vetrina', 'Porta a destra', { porta: 'dx' }),
  'balcone/ringhiera': V('balcone', 'Ringhiera di ferro', { parapetto: 'ringhiera' }, { colore: '#2c2c2c' }),
  'balcone/ringhiera-legno': V('balcone', 'Ringhiera di legno', { parapetto: 'ringhiera', colore: '#6b4a2f' }),
  'balcone/vetro': V('balcone', 'Parapetto di vetro', { parapetto: 'vetro', colore: '#8fb0c0' }),
  'balcone/muretto': V('balcone', 'Parapetto pieno', { parapetto: 'muretto' }),
};
/** the variants of one element, in the gallery's order */
/** the variants of an element: [{ variante: '<element>/<variant>', elemento, nome (in words), parametri, colori }] */
export const variantiDi = (elemento) => Object.entries(VARIANTI).filter(([, v]) => v.elemento === elemento).map(([variante, v]) => ({ variante, ...v }));
/** the parameters of an element after applying a variant: its form replaced, size and colours kept, the variant's
 *  colours where it had none */
export function conVariante(parametri, nome) {
  const W = VARIANTI[nome]; if (!W) throw new Error('variante sconosciuta: ' + nome);
  const out = {};
  for (const [k, x] of Object.entries(parametri || {})) if (!FORMA.includes(k)) out[k] = x;
  for (const [k, x] of Object.entries(W.colori)) if (out[k] == null) out[k] = x;
  return { ...out, ...W.parametri };
}

export function elemento(tipo, p = {}) {
  const E = ELEMENTI[tipo]; if (!E) throw new Error('elemento sconosciuto: ' + tipo);
  const r = E.fn(p || {});
  return { tipo, ...r };
}

// ------------------------------------------------------------------------------------------------ uscite
// sul muro di una ricetta: lato, L e H del muro (H = altezza della ricetta), u0/v0 = angolo in basso a sinistra dell'elemento (m)
export function aPezziMuro(el, { lato, L, H, u0 = 0, v0 = 0, nome = el.tipo, extra = {} }) {
  const fx = (u) => fr((u0 + u) / L), fy = (v) => fr((v0 + v) / H), out = [];
  for (const q of el.parti) {
    const base = { nome, su: { lato }, colore: q.col, materiale: q.mat === 'plastica' ? 'intonaco' : q.mat === 'anta' ? 'legno' : q.mat, elemento: el.tipo, ...extra };
    if (q.k === 'box') out.push({ ...base, forma: 'blocco', x0: fx(q.u0), x1: fx(q.u1), y0: fy(q.v0), y1: fy(q.v1), da_m: fr(q.w0), sporge_m: fr(Math.max(0.004, q.w1 - q.w0)) });
    else if (q.k === 'barra') out.push({ ...base, forma: 'colonna', x: fx(q.u), y0: fy(q.v0), y1: fy(q.v1), diametro_m: q.d, sporge_m: fr(q.w), da_m: 0, base: false, capitello: false });
    else if (q.k === 'arco') out.push({ ...base, forma: 'nicchia', arco: true, x0: fx(q.u0), x1: fx(q.u1), y0: fy(q.v0 - 0.001), y1: fy(q.v1), profondita_m: 0.05,
      cornice_m: q.anello || 0, colore: q.anello ? q.col : q.col, colore_fondo: q.anello ? null : q.col });
  }
  return out;
}
// in pianta (cancelli): x, y = centro della linea del cancello, ang = gradi della linea (0 = verso est); z dal piede
export function aPezziPianta(el, { x = 0, y = 0, z = 0, ang = 0, nome = el.tipo, extra = {} }) {
  const rad = ang * Math.PI / 180, ux = Math.cos(rad), uy = Math.sin(rad), nx = uy, ny = -ux, out = [];
  const P = (u, w) => [fr(x + ux * u + nx * w), fr(y + uy * u + ny * w)];
  for (const q of el.parti) {
    const base = { nome, su: 'pianta', colore: q.col, materiale: q.mat === 'plastica' ? 'intonaco' : q.mat, elemento: el.tipo, ...extra };
    if (q.k === 'box') { const [px, py] = P((q.u0 + q.u1) / 2, (q.w0 + q.w1) / 2); out.push({ ...base, forma: 'blocco', x: px, y: py, z: fr(z + q.v0), larghezza_m: fr(q.u1 - q.u0), profondita_m: fr(Math.max(0.005, q.w1 - q.w0)), altezza_m: fr(q.v1 - q.v0), rotazione_gradi: fr(ang) }); }
    else if (q.k === 'barra') { const [px, py] = P(q.u, q.w); out.push({ ...base, forma: 'colonna', x: px, y: py, z: fr(z + q.v0), diametro_m: q.d, altezza_m: fr(q.v1 - q.v0), base: false, capitello: false }); }
  }
  return out;
}
// three.js: un Group con una mesh per materiale/colore (galleria) — x = u, y = v, z = w
export function aThree(THREE, el) {
  const G = new THREE.Group(), mats = {};
  const MAT = { vetro: [0.08, 0.3], metallo: [0.35, 0.75], legno: [0.7, 0], pietra: [0.85, 0], intonaco: [0.92, 0], plastica: [0.5, 0], anta: [0.7, 0] };
  const mat = (q) => { const k = q.col + q.mat; if (!mats[k]) { const [r, m] = MAT[q.mat] || MAT.legno; mats[k] = new THREE.MeshStandardMaterial({ color: q.col, roughness: r, metalness: m, ...(q.mat === 'vetro' ? { transparent: true, opacity: 0.85 } : {}) }); } return mats[k]; };
  for (const q of el.parti) {
    let g;
    if (q.k === 'box') { g = new THREE.BoxGeometry(Math.max(0.002, q.u1 - q.u0), Math.max(0.002, q.v1 - q.v0), Math.max(0.002, q.w1 - q.w0)); g.translate((q.u0 + q.u1) / 2, (q.v0 + q.v1) / 2, (q.w0 + q.w1) / 2); }
    else if (q.k === 'barra') { g = new THREE.CylinderGeometry(q.d / 2, q.d / 2, q.v1 - q.v0, 10); g.translate(q.u, (q.v0 + q.v1) / 2, q.w); }
    else if (q.k === 'arco') {
      const r = (q.u1 - q.u0) / 2, cx = (q.u0 + q.u1) / 2, s = new THREE.Shape();
      s.moveTo(q.u0, q.v0); s.absarc(cx, q.v0, r, Math.PI, 0, true); s.lineTo(q.u0, q.v0);
      if (q.anello) { const h = new THREE.Path(); h.moveTo(q.u0 + q.anello, q.v0); h.absarc(cx, q.v0, r - q.anello, Math.PI, 0, true); h.lineTo(q.u0 + q.anello, q.v0); s.holes.push(h); }
      g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.002, q.w1 - q.w0), bevelEnabled: false, curveSegments: 24 }); g.translate(0, 0, q.w0);
    }
    if (g) { const m = new THREE.Mesh(g, mat(q)); m.castShadow = m.receiveShadow = true; G.add(m); }
  }
  return G;
}
