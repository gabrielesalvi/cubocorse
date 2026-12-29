// Landmark del centro di Roncadelle in stile gioco (22-12-2026): castello, Cinema Teatro Aurora, oratorio e casa gialla, farmacia comunale,
// biblioteca, edicola e tabaccheria di via Roma, casa della sartoria. Piante dal DBT; posizioni e quote di finestre, porte e insegne misurate
// sulle foto di Street View di Gabriele (docs/foto/roncacircuit/landmark-ronca; camere in sorgenti/roncadelle/rilievo-landmark.json).
// Quote in metri sopra il terreno del punto di riferimento. I lati che nessuna foto mostra hanno finestre a passo regolare: sono ipotesi.
// ha('RLB-…') dice se quel volume esiste nel percorso: su Treangol la pista passa dove stanno Aurora, casa gialla e parte del castello.
import { Percorso, Cantiere, parete, testo, K, T } from './gioco-attrezzi.js';

const caso = (seme) => { let s = seme >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };

// ================================================================ 1. Castello
export function castello(terreno, ha) {
  const c = new Cantiere(terreno, 'castello', [334, 637], 0);
  const C = { muro: K('#ffe0c4'), dipinto: K('#fff3e2'), base: K('#ddd6c8'), cornice: K('#e3c7ab'), sotto: K('#a98f79'), scuri: K('#8c9872'), rosa: K('#d99a80'), pietra: K('#d6cfbd'), ala: K('#e6d0a8'), grigio: K('#a9a89c'), portale: K('#c9cbc4'), portale2: K('#aeb3ae'), coppi: K('#a9593c') };
  const E = 18.35, mezz = [16.15, 17.15], nobile = [9.55, 12.1], terra = [2.75, 4.95];
  const riquadro = (per, s, z0, z1, l = 0.98, cima = 0.95) => c.sagoma(per, [[s - l, z0], [s + l, z0], [s + l, z1], [s + l * 0.62, z1 + cima * 0.35], [s + l * 0.34, z1 + cima], [s - l * 0.34, z1 + cima], [s - l * 0.62, z1 + cima * 0.35], [s - l, z1]], C.dipinto, 0.03);
  /** le quattro file della facciata: cantine, piano terra con le grate, piano nobile con gli scuri, mezzanino */
  const ordine = (per, centri, { cantine = true, dipinti = true, centro = -1 } = {}) => {
    if (dipinti) centri.forEach((s, i) => { riquadro(per, s, nobile[0] - 0.45, nobile[1] + 0.3); if (i !== centro) riquadro(per, s, terra[0] - 0.4, terra[1] + 0.3); });
    c.finestre(per, centri, 1.2, ...mezz, { cornice: C.dipinto, bordo: 0.18 }); c.finestre(per, centri, 1.2, ...nobile, { scuri: 'chiusi', ks: C.scuri, davanzale: C.pietra }); c.finestre(per, centri, 1.25, ...terra, { croce: true, cornice: C.pietra, davanzale: C.pietra });
    if (cantine) for (const s of centri) c.rett(per, s, 1.0, 0.25, 0.95, T.vetro, 0.14);
  };
  if (ha('RLB-69070192')) {
    const R = [[314.36, 657.31], [309.56, 612.13], [315.65, 611.49], [315.54, 610.47], [316.21, 609.63], [324.65, 608.67], [325.65, 609.46], [326.54, 617.85], [324.85, 618.05], [328.9, 655.92], [330.14, 656.58], [331.11, 665.75], [322.5, 666.67], [321.81, 665.06], [315.25, 665.75]], per = new Percorso(R, -1, true);
    c.fascia(per, -1.2, E, C.muro); c.fascia(per, -1.2, 1.62, C.base, 0, per.len, 0.08); c.sporto(per, 0, per.len, 1.62, 1.8, 0.17, C.pietra); c.fascia(per, E - 0.55, E - 0.4, C.cornice, 0, per.len, 0.06); c.sporto(per, 0, per.len, E - 0.05, E + 0.35, 0.3, C.cornice, { sotto: C.sotto }); c.sporto(per, 0, per.len, E + 0.35, E + 0.62, 0.55, C.dipinto, { sotto: C.sotto });
    const centro = parete([324.85, 618.05], [328.9, 655.92]), torreS = parete([325.65, 609.46], [326.54, 617.85]), torreN = parete([330.14, 656.58], [331.11, 665.75]), nord = parete([331.11, 665.75], [322.5, 666.67]), nord2 = parete([321.81, 665.06], [315.25, 665.75]);
    const col = Array.from({ length: 11 }, (_, i) => 1.5 + i * 3.52); ordine(centro, col, { centro: 5 }); ordine(torreS, [2.6, 5.45]); ordine(torreN, [3.5, 6.5]); ordine(nord, [2.6, 5.5]);
    // riquadro rosa dipinto attorno alla finestra centrale e balcone in pietra al piano nobile
    const m = col[5]; c.sagoma(centro, [[1.55, 1.95], [1.55, 2.45], [1.38, 2.75], [1.38, 5.35], [1.62, 5.7], [1.25, 6.2], [0.6, 6.35], [0, 6.85], [-0.6, 6.35], [-1.25, 6.2], [-1.62, 5.7], [-1.38, 5.35], [-1.38, 2.75], [-1.55, 2.45], [-1.55, 1.95]].map(([a, z]) => [m + a, z]), C.rosa, 0.05);
    c.finestre(centro, [m], 1.25, ...terra, { croce: true, cornice: C.dipinto, bordo: 0.3 });
    c.sporto(centro, m - 2.35, m + 2.35, 8.35, 8.62, 1.15, C.pietra, { sotto: C.sotto }); for (const a of [-1.9, -0.65, 0.65, 1.9]) c.blocco(centro, m + a, 0.28, 7.75, 8.35, 0.8, C.pietra); c.balaustra(centro, m - 2.3, m + 2.3, 8.62, 1.02, C.pietra, { off: 1.02, passo: 0.46 }); for (const a of [-2.25, 2.25]) c.blocco(centro, m + a, 0.2, 8.62, 9.64, 1.1, C.pietra);
    // rientranza a nord: scuri grigi, due oculi, una finestra murata
    c.finestre(nord2, [1.15], 1.1, ...mezz, { cornice: C.dipinto }); c.rett(nord2, 4.0, 1.15, ...mezz, C.dipinto, 0.04); for (const s of [1.15, 3.95]) { c.ovale(nord2, s, 13.35, 0.62, 0.5, C.dipinto, 0.04); c.ovale(nord2, s, 13.35, 0.46, 0.34, T.vetro, 0.07); }
    c.finestre(nord2, [1.1, 3.9], 1.15, 7.6, 10.2, { scuri: 'chiusi', ks: C.grigio, davanzale: C.pietra }); c.finestre(nord2, [1.1, 3.85], 1.15, 2.1, 4.35, { croce: true, davanzale: C.pietra });
    // lati senza foto: sud (come le torri) e corte a ovest col portico a sette luci
    ordine(parete([316.21, 609.63], [324.65, 608.67]), [2.7, 5.8]); const ov = parete([314.36, 657.31], [309.56, 612.13]), l0 = ov.len / 2;
    for (let i = -3; i <= 3; i++) { c.ghiera(ov, l0 + i * 4.7, 3.3, 0, 2.7, 0.3, C.pietra); c.arco(ov, l0 + i * 4.7, 3.3, 0, 2.7, T.ombra); } c.sporto(ov, 0.4, ov.len - 0.4, 5.2, 5.4, 0.15, C.cornice);
    const w9 = Array.from({ length: 10 }, (_, i) => l0 + (i - 4.5) * 4.4); c.finestre(ov, w9, 1.2, ...nobile, { scuri: 'chiusi', ks: C.scuri, davanzale: C.pietra }); c.finestre(ov, w9, 1.1, ...mezz);
    const G = E + 0.62, o = { k: C.coppi, pend: 0.34, sporto: 0.95 }; c.tetto([[324.1, 611.0], [329.85, 664.9], [315.1, 665.7], [309.5, 611.9]], G, o); c.tetto([[325.9, 609.0], [326.7, 617.9], [317.0, 618.9], [315.9, 609.7]], G + 0.04, o); c.tetto([[330.1, 656.5], [331.11, 665.75], [322.2, 666.7], [321.2, 657.4]], G + 0.04, o);
    for (const [s, d, h, w] of [[7.4, -4.5, 3.0, 0.6], [14.2, -6, 2.3, 0.5], [23.7, -4.5, 3.2, 0.62], [30.3, -4.5, 2.9, 0.6], [35.9, -5.5, 2.4, 0.7]]) c.comignolo(...centro.at(s, d), G + 0.8, G + h, w, T.mattone);
  }
  // davanti al portale OpenStreetMap ha un blocco di 7 m che nel DBT e nelle foto non c'è: diventa l'aiuola con la siepe bassa che si vede lì, sullo stesso
  // perimetro, perché nella guida quei lati restano muri da urtare
  if (ha('osm-285100225')) {
    const R = [[305.9, 682.4], [309.5, 682.1], [308.6, 667.8], [304.7, 668.0], [300.6, 668.3], [301.5, 682.7]], per = new Percorso(R, 1, true), g = Math.min(...R.map((p) => c.suolo(...p))), z = Math.max(...R.map((p) => c.suolo(...p)));
    c.fascia(per, g - 0.4, z + 0.85, T.foglia, 0, per.len, 0.12); c.orizz(per, 0, per.len, -0.5, 0.12, z + 0.85, T.foglia); c.fascia(per, z + 0.2, z + 0.85, T.foglia, 0, per.len, -0.5); c.piano(R, z + 0.3, K('#7fa653'));
    for (const [x, y, q] of [[303.3, 680.4, 1], [307.2, 670.4, 0.85]]) c.chioma(x, y, z + 0.6, 0.75 * q, 1.0 * q, T.foglia);
  }
  // ala bassa su via Castello col portale a conci, e il braccio che prosegue a ovest
  const o = { k: C.coppi, pend: 0.3, sporto: 0.6 }, f = { davanzale: C.pietra };
  if (ha('RLB-5d3cea9e')) {
    const n = parete([315.25, 665.75], [300.07, 667.15]), s = parete([299.3, 658.93], [314.36, 657.31]);
    for (const p of [n, s]) { c.fascia(p, -1, 9.5, C.ala); c.fascia(p, -1, 0.5, C.base, 0, p.len, 0.05); c.sporto(p, 0, p.len, 9.05, 9.5, 0.22, C.dipinto, { sotto: C.sotto }); }
    c.finestre(n, [3.0, 8.25, 12.6], 0.95, 5.75, 7.55, { ...f, scuri: null }); c.finestre(n, [3.0, 8.5], 0.95, 2.2, 4.1, { ...f, croce: true });
    c.ghiera(n, 12.75, 2.95, 0, 2.95, 0.72, C.portale, { k2: C.portale2, n: 11, off: 0.1 }); c.arco(n, 12.75, 2.95, 0, 2.95, T.ombra, { off: 0.08 }); c.ringhiera(n, 11.35, 14.15, 0, 2.6, T.ferro, { off: 0.12, passo: 0.28 });
    c.serie(s, 3.6, 0.95, [[5.75, 7.55], [2.2, 4.1]], f); c.tetto([[315.6, 665.7], [300.07, 667.15], [299.3, 658.93], [314.9, 657.2]], 9.5, { ...o, testa: 'capanna' }); c.comignolo(309.5, 664.0, 10.4, 12.2, 0.55, T.mattone);
  }
  if (ha('RLB-c23902df')) {
    const R = [[299.3, 658.93], [290.39, 659.89], [286.55, 627.28], [279.82, 628.07], [284.45, 667.7], [291.4, 667.6], [297.86, 667.35], [300.07, 667.15]], per = new Percorso(R, 1, true); c.fascia(per, -1, 9.5, C.ala); c.fascia(per, -1, 0.5, C.base, 0, per.len, 0.05); c.sporto(per, 0, per.len, 9.05, 9.5, 0.22, C.dipinto, { sotto: C.sotto });
    for (const [a, b] of [[[300.07, 667.15], [284.45, 667.7]], [[284.45, 667.7], [279.82, 628.07]], [[286.55, 627.28], [290.39, 659.89]], [[290.39, 659.89], [299.3, 658.93]]]) c.serie(parete(a, b), 3.7, 0.95, [[5.75, 7.55], [2.2, 4.1]], f);
    c.tetto([[300.07, 667.15], [283.9, 668.1], [283.0, 660.4], [299.3, 658.93]], 9.5, { ...o, testa: ['capanna', 'padiglione'], parete: C.ala }); c.tetto([[284.45, 667.9], [279.82, 628.07], [286.55, 627.28], [291.3, 667.2]], 9.52, o);
  }
  return c.fine();
}

// ================================================================ 2-3. via Roma, lato ovest: Aurora, casa gialla dell'oratorio, farmacia
const VR = { pietra: K('#c39a69'), pietra1: K('#d8b98a'), pietra2: K('#a87b4e'), pietra3: K('#cfa97a'), giallo: K('#efd27a'), giallino: K('#f3e2ab'), verde: K('#2f6b45'), scuri: K('#35604a'), zoccolo: K('#ebe6dc'), cotto: K('#e3a06a'), crema: K('#f1ead6') };
export function aurora(terreno, ha) {
  if (!ha('RLB-6292cd00')) return null;
  const c = new Cantiere(terreno, 'aurora', [299.5, 714], 0), H = 8.3, sud = parete([271.85, 712.19], [296.2, 708.61]), est = parete([296.2, 708.61], [298.45, 720.85]);
  // muratura di pietra e mattone: tinta unita con conci sparsi più chiari e più scuri
  const conci = (per, z0, z1, n, seme, vuoti = []) => { const r = caso(seme), ks = [VR.pietra1, VR.pietra2, VR.pietra3]; for (let i = 0; i < n; i++) { const w = 0.35 + r() * 0.75, h = 0.16 + r() * 0.2, s = 0.2 + r() * (per.len - w - 0.4), z = z0 + r() * (z1 - z0 - h); if (vuoti.some(([a, b, q]) => s + w > a && s < b && z < q)) continue; c.fascia(per, z, z + h, ks[i % 3], s, s + w, 0.02); } };
  for (const p of [sud, est]) { c.fascia(p, -1, H, VR.pietra); c.fascia(p, 6.95, H, VR.giallo, 0, p.len, 0.04); c.fascia(p, -1, 0.65, VR.zoccolo, 0, p.len, 0.06); }
  const ovest = parete([274.22, 724.28], [271.85, 712.19]), nord = parete([298.45, 720.85], [274.22, 724.28]); for (const p of [ovest, nord]) c.fascia(p, -1, H, VR.giallo);
  conci(sud, 0.8, 6.8, 80, 7, [[9.6, 14.7, 9], [15.5, 18, 3], [19.8, 24.4, 3], [16, 22.4, 4.8]]); conci(est, 0.8, 6.8, 60, 23, [[5.2, 9, 4.8], [9, 11.3, 3.3]]);
  // fianco sud: striscia intonacata con l'arco murato, finestrelle a tre luci, finestre cieche, portina
  c.fascia(sud, -1, H, VR.giallo, 9.75, 14.6, 0.05); c.ghiera(sud, 12.2, 2.9, 0, 3.4, 0.22, VR.crema, { off: 0.08 }); c.rett(sud, 12.2, 1.1, 0, 2.5, T.legno, 0.09);
  for (const s of [16.75, 21.0]) { c.rett(sud, s, 2.1, 1.75, 2.85, VR.crema, 0.05); for (const a of [-0.62, 0, 0.62]) c.rett(sud, s + a, 0.48, 1.98, 2.65, T.vetro, 0.08); } for (const s of [16.7, 21.7]) c.rett(sud, s, 1.05, 3.6, 4.6, VR.pietra2, 0.04); c.rett(sud, 23.75, 0.95, 0, 2.55, T.legno, 0.09);
  // portale del cinema con la scritta sull'arco
  const m = 7.05; c.ghiera(est, m, 2.5, 0, 2.95, 0.55, VR.cotto, { off: 0.07, n: 12 }); c.ghiera(est, m, 2.06, 0, 2.95, 0.22, T.mattone, { off: 0.09, n: 12 }); c.rett(est, m, 2.06, 0, 2.95, VR.verde, 0.1); c.rett(est, m, 0.05, 0, 2.95, T.montante, 0.12); for (const a of [-0.77, -0.51, -0.26, 0.26, 0.51, 0.77]) c.rett(est, m + a, 0.035, 0.1, 2.85, VR.scuri, 0.12);
  c.arco(est, m, 2.06, 2.95, 2.95, T.vetro, { off: 0.1, n: 12 }); for (let i = 1; i < 6; i++) { const a = Math.PI * i / 6; c.P.tubo([...est.at(m, 0.12), 2.98], [...est.at(m - Math.cos(a) * 1.0, 0.12), 2.95 + Math.sin(a) * 1.0], 0.04, VR.verde); }
  c.tela(est, m, 2.95, 3.8, 1.95, (x, W, H2) => { const s = 'Cinema AURORA Teatro', q = W / 3.8, r = 1.42 * q; x.translate(W / 2, H2); x.fillStyle = '#7a3318'; x.font = `bold ${Math.round(0.36 * q)}px Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; const L = [...s].map((t) => x.measureText(t).width), tot = L.reduce((a, b) => a + b, 0), k = Math.PI * 0.86 / (tot / r) / 1; let a = -tot * k / r / 2; [...s].forEach((t, i) => { const d = L[i] * k / r; x.save(); x.rotate(a + d / 2); x.translate(0, -r); x.fillText(t, 0, 0); x.restore(); a += d; }); }, 0.115);
  // bacheca con la locandina, cassetta rossa, oculi, pluviale
  c.rett(est, 9.88, 1.3, 1.2, 3.1, VR.cotto, 0.07); c.tela(est, 9.88, 1.4, 1.0, 1.5, (x, W, H2) => { const g = x.createLinearGradient(0, 0, 0, H2); g.addColorStop(0, '#26346b'); g.addColorStop(0.55, '#7a4a9a'); g.addColorStop(1, '#e8b04a'); x.fillStyle = g; x.fillRect(0, 0, W, H2); x.fillStyle = '#f6f0df'; x.beginPath(); x.arc(W * 0.5, H2 * 0.38, W * 0.24, 0, 7); x.fill(); x.fillStyle = '#26346b'; x.beginPath(); x.arc(W * 0.58, H2 * 0.34, W * 0.2, 0, 7); x.fill(); testo(x, W, H2 * 0.3, 'STASERA', { colore: '#f6f0df', y: 2.65, alto: 0.6 }); }, 0.1); c.blocco(est, 10.85, 0.42, 1.4, 2.0, 0.22, K('#c4302b'));
  for (const [s, r] of [[3.6, 0.3], [9.4, 0.25]]) { c.rett(est, s, r * 3, 7.1 - r * 1.5, 7.1 + r * 1.5, VR.crema, 0.06); c.ovale(est, s, 7.1, r, r, T.vetro, 0.09); } c.fascia(est, 0, H, T.ferro, 1.24, 1.37, 0.1); c.fascia(sud, 0, H, T.ferro, 14.6, 14.73, 0.1);
  const o = { pend: 0.3, sporto: 1.0 }; c.tetto([[271.85, 712.19], [296.2, 708.61], [298.45, 720.85], [274.22, 724.28]], H, { ...o, testa: ['capanna', 'padiglione'], parete: VR.giallo });
  // ala dei tre archi sul parcheggio
  { const E = parete([270.49, 699.87], [271.85, 712.19]), W = parete([267.01, 725.36], [263.73, 700.91]), S = parete([263.73, 700.91], [270.49, 699.87]), N = parete([274.22, 724.28], [267.01, 725.36]), z = 6.6; for (const p of [E, W, S, N]) { c.fascia(p, -1, z, VR.pietra); c.fascia(p, -1, 0.5, VR.zoccolo, 0, p.len, 0.05); }
    conci(E, 3, 6.3, 34, 51); conci(S, 0.6, 6.3, 34, 77); for (const s of [2.7, 6.4, 10.1]) { c.ghiera(E, s, 2.75, 0, 1.85, 0.24, T.mattone, { h: 1.0 }); c.arco(E, s, 2.75, 0, 1.85, VR.giallino, { h: 1.0, off: 0.08 }); c.rett(E, s + 0.45, 0.95, 0.05, 2.1, T.vetro, 0.11); }
    c.finestre(E, [2.25, 5.8, 11.0], 1.1, 3.35, 4.75, { cornice: VR.crema, scuri: 'chiusi', ks: VR.scuri }); c.finestre(E, [5.8, 11.0], 1.0, 5.5, 6.1, { cornice: VR.crema }); c.serie(S, 2.9, 1.1, [[3.35, 4.75], [0.95, 2.3]], { cornice: VR.crema, scuri: 'chiusi', ks: VR.scuri }); c.serie(W, 4.2, 1.1, [[3.35, 4.75], [0.95, 2.3]], { cornice: VR.crema, scuri: 'chiusi', ks: VR.scuri });
    c.tetto([[270.49, 699.87], [274.22, 724.28], [267.01, 725.36], [263.73, 700.91]], z, { pend: 0.32, sporto: 0.9 }); }
  // corpi bassi verso i campi
  if (ha('RLB-07eaa1c7')) { const Q = [[268.01, 732.82], [260.95, 733.86], [257.62, 709.18], [264.7, 708.11]], p = new Percorso(Q, 1, true); c.fascia(p, -1, 3.1, VR.giallino); c.serie(parete(Q[1], Q[2]), 3.4, 1.5, [[0.9, 2.3]], { cornice: VR.crema }); c.tetto([Q[2], Q[1], Q[0], Q[3]], 3.1, { pend: 0.22, sporto: 0.5, testa: 'capanna', parete: VR.giallino }); }
  if (ha('RLB-d4c5880e')) { const Q = [[275.34, 731.69], [267.79, 731.18], [267.01, 725.36], [274.22, 724.28]]; c.fascia(new Percorso(Q, 1, true), -1, 3.25, VR.giallino); c.piano(Q, 3.25, T.tetto); }
  return c.fine();
}

export function casaOratorio(terreno, ha) {
  if (!ha('RLB-6292cd00')) return null;
  const c = new Cantiere(terreno, 'casa_oratorio', [302, 733], 0), H = 10.5, G = K('#f0d083'), F = new Percorso([[298.45, 720.85], [302.95, 739.75], [303.94, 743.95]], -1), R = [[298.45, 720.85], [302.95, 739.75], [303.94, 743.95], [295.98, 745.45], [292.44, 741.83], [290.72, 730.7], [289.7, 722.1]];
  c.fascia(new Percorso(R, -1, true), -1, H, G); c.fascia(F, -1, 0.35, VR.crema, 0, F.len, 0.05); const o = { cornice: null, scuri: 'chiusi', ks: VR.scuri, davanzale: VR.crema };
  c.finestre(F, [1.75, 6.35, 11.0, 16.3, 21.75], 1.2, 8.3, 9.85, o); c.finestre(F, [1.75, 6.6, 8.95, 13.6, 16.35, 22.35], 1.2, 4.65, 6.3, o);
  // portone murato con la finestra dentro la cornice, finestre con le grate, porta ad arco in mattoni
  for (const s of [8.75, 12.95]) c.rett(F, s, 0.55, 0, 3.6, VR.giallino, 0.05); c.fascia(F, 3.1, 3.65, VR.giallino, 8.48, 13.22, 0.055); c.finestre(F, [2.4, 6.6, 10.8, 16.4], 1.2, 0.95, 2.5, { croce: true, cornice: VR.crema, davanzale: VR.crema });
  c.ghiera(F, 21.35, 1.15, 0, 1.95, 0.32, T.mattone, { off: 0.08 }); c.arco(F, 21.35, 1.15, 0, 1.95, T.legno, { off: 0.1 }); c.rett(F, 18.6, 0.85, 1.15, 2.25, VR.crema, 0.08); c.rett(F, 19.65, 0.7, 0.7, 1.3, VR.scuri, 0.09);
  // stemma dipinto e meridiana
  c.tela(F, 11.25, 4.75, 1.95, 2.35, (x, W, H2) => { x.fillStyle = '#f2e4bd'; x.beginPath(); x.moveTo(0, H2); x.lineTo(0, H2 * 0.36); x.arc(W / 2, H2 * 0.36, W / 2, Math.PI, 0); x.lineTo(W, H2); x.fill(); x.fillStyle = '#8fb4cf'; x.beginPath(); x.ellipse(W / 2, H2 * 0.55, W * 0.33, H2 * 0.25, 0, 0, 7); x.fill(); x.fillStyle = '#f7f1e2'; x.beginPath(); x.arc(W / 2, H2 * 0.46, W * 0.09, 0, 7); x.fill(); x.fillRect(W * 0.41, H2 * 0.52, W * 0.18, H2 * 0.22); x.fillStyle = '#6a5a3c'; x.font = `bold ${Math.round(W * 0.13)}px Georgia, serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; [...'ORATORIO'].forEach((t, i) => { x.save(); x.translate(W / 2, H2 * 0.4); x.rotate((i - 3.5) * 0.36); x.fillText(t, 0, -W * 0.41); x.restore(); }); testo(x, W, H2 * 0.16, 'S. LUIGI', { colore: '#6a5a3c', font: 'bold 64px Georgia, serif', y: 5.7 }); }, 0.05);
  c.tela(F, 19.35, 3.85, 2.2, 2.45, (x, W, H2) => { const P = [[0.06, 0.2], [0.25, 0.04], [0.5, 0.1], [0.78, 0.0], [0.98, 0.16], [0.94, 0.42], [1, 0.62], [0.82, 0.78], [0.66, 0.98], [0.42, 0.92], [0.2, 0.98], [0.08, 0.72], [0, 0.5]]; x.fillStyle = '#f7efd9'; x.beginPath(); P.forEach(([a, b], i) => (i ? x.lineTo(a * W, b * H2) : x.moveTo(a * W, b * H2))); x.fill(); x.strokeStyle = '#a8762e'; x.lineWidth = 4; for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.12 + 0.76 * i / 8); x.beginPath(); x.moveTo(W * 0.5, H2 * 0.22); x.lineTo(W * (0.5 + 0.38 * Math.cos(a)), H2 * (0.22 + 0.56 * Math.sin(a))); x.stroke(); } x.strokeStyle = '#6b4a22'; x.lineWidth = 3; x.beginPath(); x.arc(W * 0.5, H2 * 0.22, W * 0.4, 0.38, 2.76); x.stroke(); x.fillStyle = '#d9952f'; x.beginPath(); x.arc(W * 0.5, H2 * 0.2, W * 0.09, 0, 7); x.fill(); }, 0.05);
  c.P.tubo([...F.at(19.35, 0.05), 5.75], [...F.at(19.35, 0.55), 5.1], 0.05, T.ferro); c.fascia(F, 0, H, T.ferro, 0.12, 0.25, 0.1);
  c.serie(parete([292.44, 741.83], [290.72, 730.7]), 3.6, 1.2, [[8.3, 9.85]], o); c.finestre(parete([303.94, 743.95], [295.98, 745.45]), [2.4, 5.6], 1.2, 8.3, 9.85, o);
  c.tetto([[298.45, 720.85], [303.94, 743.95], [295.6, 745.5], [289.7, 722.1]], H, { pend: 0.32, sporto: 1.05 }); return c.fine();
}

export function oratorio(terreno, ha) {
  const c = new Cantiere(terreno, 'oratorio', [282, 742], 0), o = { cornice: VR.crema, scuri: 'chiusi', ks: VR.scuri };
  if (ha('RLB-a602043f')) { const Q = [[274.22, 724.28], [290.1, 722.0], [291.95, 738.81], [277.53, 741.06]], z = 7.0; c.fascia(new Percorso(Q, -1, true), -1, z, VR.giallino); c.fascia(new Percorso(Q, -1, true), -1, 0.6, VR.crema, 0, undefined, 0.05); const n = parete(Q[2], Q[3]), w = parete(Q[3], Q[0]); c.serie(n, 3.2, 1.1, [[4.3, 5.8]], o); c.serie(w, 3.4, 1.1, [[4.3, 5.8]], o);
    for (const a of [-4.2, 0, 4.2]) { c.ghiera(n, n.len / 2 + a, 2.6, 0, 1.9, 0.25, T.mattone); c.arco(n, n.len / 2 + a, 2.6, 0, 1.9, T.ombra); } c.tetto([Q[3], Q[2], Q[1], Q[0]], z, { pend: 0.3, sporto: 0.8 }); }
  const casetta = (Q, z) => { const g = Math.min(...Q.map((p) => c.suolo(...p))); c.fascia(new Percorso(Q, 1, true), g - 0.5, g + z, VR.giallino); c.serie(parete(Q[2], Q[3]), 2.2, 1.1, [[g + 0.9, g + z - 0.5]], {}, 0.8); c.tetto(Q, g + z, { pend: 0.25, sporto: 0.4 }); };
  if (ha('RLB-15d3c4e2')) casetta([[161.13, 716.07], [155.31, 716.87], [154.73, 712.65], [160.55, 711.84]], 2.6); if (ha('RLB-f5e64b73')) casetta([[190.18, 711.94], [187.34, 712.35], [186.94, 709.72], [189.86, 709.28]], 1.8);
  return c.fine();
}

export function farmaciaComunale(terreno, ha) {
  if (!ha('RLB-87a2086c')) return null;
  const c = new Cantiere(terreno, 'farmacia_comunale', [307, 752], 0), lungo = ha('RLB-27c802d5'), H = 6.9, F = parete([303.94, 743.95], [312.1, 778.1]), C = { pannello: K('#cfd1cd'), giunto: K('#aeb2af'), bianco: K('#efeee9'), telaio: K('#dfe0dc'), lamelle: K('#666c72'), chiaro: K('#a3a9ad'), vetro: K('#b9cdd3'), verde: K('#1f9a4c') };
  const R = [[303.94, 743.95], [312.1, 778.1], [298.3, 781.1], [296.2, 771.9], [299.9, 771.0], [303.92, 770.01], [303.0, 763.0], [301.87, 757.9], [299.79, 758.55], [297.09, 745.2]], per = new Percorso(R, -1, true); void lungo;
  c.fascia(per, -1, 6.05, C.pannello); c.fascia(per, 6.05, H, C.bianco); for (const z of [1.1, 2.2, 3.3, 4.4]) c.fascia(per, z, z + 0.05, C.giunto, 0, per.len, 0.03); for (const s of [13.1, 15.6, 18.1, 24.6, 27.4, 30.2]) c.rett(F, s, 0.05, 0, 4.4, C.giunto, 0.03); c.piano(R, H - 0.25, T.tetto); c.sporto(per, 0, per.len, H - 0.12, H, 0.14, C.telaio);
  // nastri di finestre con le lamelle
  const nastro = (s0, s1, n) => { c.fascia(F, 4.5, 6.1, C.telaio, s0, s1, 0.05); const w = (s1 - s0 - 0.2) / n; for (let i = 0; i < n; i++) { const m = s0 + 0.1 + w * (i + 0.5); c.rett(F, m, w - 0.18, 4.65, 5.95, C.lamelle, 0.08); for (let j = 0; j < 5; j++) c.rett(F, m, w - 0.18, 4.78 + j * 0.24, 4.87 + j * 0.24, C.chiaro, 0.11); } }; nastro(2.5, 12.75, 6); nastro(20.2, 30.4, 6);
  // vetrine, tenda, insegna
  c.vetrata(F, 2.6, 3.75, 0.1, 2.5, 1); c.vetrata(F, 4.2, 7.3, 0.1, 2.5, 2); c.vetrata(F, 7.65, 8.8, 0, 2.5, 1, { k: T.vetro }); c.rett(F, 9.98, 1.7, 0.1, 2.5, C.bianco, 0.08); c.rett(F, 11.9, 1.3, 0.1, 2.5, C.bianco, 0.08);
  c.tela(F, 9.98, 0.2, 1.55, 2.2, (x, W, H2) => { const g = x.createLinearGradient(0, 0, 0, H2); g.addColorStop(0, '#f4faf0'); g.addColorStop(1, '#a9dc8c'); x.fillStyle = g; x.fillRect(0, 0, W, H2); x.fillStyle = '#1f9a4c'; x.fillRect(W * 0.42, H2 * 0.12, W * 0.16, H2 * 0.3); x.fillRect(W * 0.26, H2 * 0.21, W * 0.48, H2 * 0.12); testo(x, W, H2 * 0.12, 'FARMACIA COMUNALE', { colore: '#1c6b39', y: 5.0 }); testo(x, W, H2 * 0.12, 'RONCADELLE', { colore: '#1c6b39', y: 6.0 }); }, 0.12);
  c.tela(F, 11.9, 0.2, 1.2, 2.2, (x, W, H2) => { x.fillStyle = '#e6f5dd'; x.fillRect(0, 0, W, H2); x.fillStyle = '#c93b34'; x.fillRect(0, H2 * 0.13, W, H2 * 0.05); testo(x, W, H2 * 0.1, 'I NOSTRI SERVIZI', { colore: '#1c6b39', y: 0.7 }); x.fillStyle = '#6fa57f'; for (let i = 0; i < 9; i++) x.fillRect(W * 0.1, H2 * (0.25 + i * 0.075), W * (0.5 + 0.3 * ((i * 7) % 5) / 5), H2 * 0.03); }, 0.12); c.rett(F, 13.35, 0.5, 1.2, 1.7, C.telaio, 0.12);
  c.tenda(F, 3.7, 13.7, 2.62, 3.12, 1.35, [K('#dcdcd6')], 0.18); c.fascia(F, 3.2, 4.0, C.bianco, 4.05, 11.35, 0.07); c.insegna(F, 7.7, 3.22, 7.1, 0.76, 'FARMACIA COMUNALE', { colore: '#12823d', font: 'bold 64px Arial, sans-serif', alto: 0.92 });
  c.vetrata(F, 20.6, 21.9, 0, 2.5, 1); c.vetrata(F, 25.0, 29.4, 0.9, 2.5, 3);
  // croce verde accesa, a bandiera
  { const p = F.at(15.1, 0.75), n = F.n[0], b = (l, z0, z1, k, s) => c.scatola(p[0], p[1], n, l, s, z0, z1, k); c.P.tubo([...F.at(15.1, 0), 5.65], [...F.at(15.1, 0.4), 5.65], 0.09, T.ferro); b(1.05, 5.43, 5.87, T.ferro, 0.2); b(0.44, 5.13, 6.17, T.ferro, 0.2); const v = C.verde.clone().multiplyScalar(1.5); for (const [l, z0, z1] of [[0.95, 5.48, 5.82], [0.34, 5.18, 6.12]]) c.luci.scatola(p[0], p[1], n, l, 0.24, z0, z1, v); }
  // tettoia di vetro coi puntoni d'acciaio
  const s1 = lungo ? 34.6 : F.len; c.P.quad([...F.at(0.1, -0.5), H + 0.18], [...F.at(s1, -0.5), H + 0.18], [...F.at(s1, 1.75), H + 0.95], [...F.at(0.1, 1.75), H + 0.95], C.vetro); for (let s = 0.5; s <= s1; s += 1.9) { c.P.tubo([...F.at(s, -0.5), H + 0.12], [...F.at(s, 1.78), H + 0.9], 0.09, T.acciaio); c.P.tubo([...F.at(s, 0.02), 6.15], [...F.at(s, 1.15), H + 0.68], 0.08, T.acciaio); } c.P.tubo([...F.at(0.1, 1.78), H + 0.93], [...F.at(s1, 1.78), H + 0.93], 0.1, T.acciaio);
  return c.fine();
}

// ================================================================ 4. Biblioteca e sala civica
export function biblioteca(terreno) {
  const c = new Cantiere(terreno, 'biblioteca', [357.5, 834.6], 0), C = { muro: K('#dcc08d'), muro2: K('#cfb17c'), bordo: K('#f0e9da'), murale: K('#cbd6db'), chiaro: K('#e9ebe7'), alto: K('#c3cacc'), blu: K('#7aa0ba'), azzurro: K('#a9c4d2'), grigio: K('#93a9a6'), pietra: K('#ddd2c4') }, H = 11.75, h = 8.5;
  const S = parete([356.6, 835.65], [370.37, 831.29]), L0 = 9.54, R0 = [[356.6, 835.65], [365.7, 832.78], [373.14, 859.67], [367.23, 861.38], [365.41, 854.95], [359.18, 844.01]], R1 = [[365.7, 832.78], [370.37, 831.29], [370.62, 832.18], [374.04, 844.35], [378.77, 861.19], [370.82, 863.47], [373.14, 859.67]];
  const p0 = new Percorso(R0, -1, true); c.fascia(p0, -1, H, C.muro); c.piano(R0, H - 0.3, T.tetto); c.sporto(p0, 0, p0.len, H - 0.12, H + 0.05, 0.08, C.bordo);
  // corpo basso: sul davanti sta sospeso sopra un passaggio
  const p1 = new Percorso(R1, -1, true); c.fascia(p1, 4.0, h, C.muro, 0, p1.s[2]); c.fascia(p1, -1, h, C.muro, p1.s[2]); c.piano(R1, h - 0.2, T.tetto); c.sporto(p1, 0, p1.len, h - 0.12, h + 0.05, 0.08, C.bordo); { const Q = [[365.7, 832.78], [370.37, 831.29], [371.9, 836.7], [367.2, 838.2]]; c.piano(Q, 4.0, C.muro2); c.fascia(parete(Q[3], Q[2]), -1, 4.0, C.muro2); c.vetrata(parete(Q[3], Q[2]), 1.0, 4.0, 0.1, 2.6, 2); c.fascia(parete([370.37, 831.29], [374.04, 844.35]), -1, 4.0, C.muro2, 5.6); }
  // murale: grande ovale azzurro che esce sopra il portale, tratti verticali, cerchio chiaro in basso
  const taglia = (Q, [a0, b0, a1, b1]) => { const f = [[0, a0, 1], [1, b0, 1], [0, a1, -1], [1, b1, -1]]; let P = Q; for (const [i, v, g] of f) { const o = []; P.forEach((p, j) => { const q = P[(j + 1) % P.length], dp = (p[i] - v) * g, dq = (q[i] - v) * g; if (dp >= 0) o.push(p); if (dp * dq < 0) { const t = dp / (dp - dq); o.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } }); P = o; if (!P.length) break; } return P; };
  const ovale = (cx, cz, rx, rz, inc = 0, n = 40) => Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n, x = rx * Math.cos(a), z = rz * Math.sin(a); return [cx + x * Math.cos(inc) - z * Math.sin(inc), cz + x * Math.sin(inc) + z * Math.cos(inc)]; }), O = ovale(7.35, 7.3, 4.95, 6.75, -0.06), D = ovale(6.85, 2.75, 2.55, 2.15), dentro = (Q) => Q.length > 2;
  for (const [r, k] of [[[0.05, 0.3, L0, 8.45], C.murale], [[0.05, 8.45, L0, H - 0.15], C.alto], [[L0, 4.05, 14.3, 8.45], C.murale]]) { const Q = taglia(O, r); if (dentro(Q)) c.sagoma(S, Q, k, 0.04); }
  { const r = caso(11), ks = [C.blu, C.chiaro, C.azzurro, C.grigio, C.blu, C.azzurro]; for (let i = 0; i < 74; i++) { const s = 2.7 + 9.4 * (i + r() * 0.8) / 74, z1 = 8.4 - r() * 1.3, z0 = Math.max(s > L0 ? 4.2 : 3.6, z1 - 1.1 - r() * 3.0), w = 0.07 + r() * 0.11, Q = taglia(O, [s, z0, s + w, z1]); if (dentro(Q)) c.sagoma(S, Q, ks[i % 6], 0.055); } } c.sagoma(S, taglia(D, [0.05, 0.3, L0, 9]), C.chiaro, 0.07);
  // portale: soletta sporgente, due pilastri con i traversi, fianco chiuso a destra
  c.sporto(S, 0.4, 14.4, 8.45, 8.95, 2.35, C.muro, { sotto: C.muro2, sopra: C.bordo }); c.sporto(S, 0.4, 14.4, 8.95, 9.03, 2.42, C.bordo); for (const [s, o] of [[0.75, 2.05], [2.75, 2.05]]) { const p = S.at(s, o); c.scatola(p[0], p[1], S.t(), 0.42, 0.42, -0.5, 8.45, C.muro); c.scatola(p[0], p[1], S.t(), 0.46, 0.46, -0.5, 1.2, C.bordo); } c.blocco(S, 0.75, 0.34, 4.75, 5.15, 2.05, C.muro); c.blocco(S, 1.75, 2.3, 4.75, 5.15, 2.2, C.muro, 1.88); c.blocco(S, 14.2, 0.4, 4.0, 8.45, 2.35, C.muro);
  // fronte su via Roma (rifatto il 23-12 sulle foto di Look Around): pronao con le pinne tonde davanti alle vetrate, tettoia curva bianca, loggia a
  // pilastri al primo piano, scala esterna, bacheche. s = distanza dallo spigolo nord del fronte
  const W = parete([362.92, 856.1], [356.6, 835.65]), diag = parete([365.41, 854.95], [359.18, 844.01]), sN = -1.8, sL = 12.66, PP = [W.at(sN), W.at(sL), [365.41, 854.95], [366.1, 857.4]], pn = parete([366.1, 857.4], W.at(sN));
  c.piano(PP, 0.8, C.pietra); c.piano(PP, 5.65, C.muro2); c.piano(PP, 5.95, C.pietra); c.piano(PP, 9.5, C.muro2); c.piano(PP, 11.0, T.tetto); c.fascia(W, 5.65, 5.95, C.muro, sN, sL); c.fascia(W, 9.5, 11.1, C.muro, sN, W.len, 0.02); c.fascia(pn, 5.65, 11.1, C.muro); c.sporto(W, sN, W.len, 11.05, 11.2, 0.1, C.azzurro, { o0: -0.2 });
  for (const s of [sN + 0.25, 0.9, 3.25, 5.6, 7.95, 10.3, sL - 0.2]) c.blocco(W, s, 0.44, 5.95, 9.5, 0.03, C.muro, -0.42); c.ringhiera(W, sN, sL, 5.95, 1.05, C.chiaro, { off: -0.1, passo: 0.55 }); c.vetrata(diag, 0.8, 4.2, 6.0, 8.8, 3, { km: C.bordo }); c.vetrata(diag, 6.0, 9.4, 6.0, 8.8, 3, { km: C.bordo }); c.finestre(W, [15.2, 18.6], 1.3, 6.6, 8.4, { cornice: C.bordo });
  { const f = (q) => [0.05 + 1.75 * Math.sin(q), 5.45 + 0.7 * Math.cos(q)]; for (let i = 0; i < 5; i++) { const [o0, z0] = f(Math.PI / 2 * i / 5), [o1, z1] = f(Math.PI / 2 * (i + 1) / 5); c.P.quad([...W.at(-3.0, o0), z0], [...W.at(14.9, o0), z0], [...W.at(14.9, o1), z1], [...W.at(-3.0, o1), z1], C.chiaro); } c.fascia(W, 5.33, 5.46, K('#b9c0c2'), -3.0, 14.9, 1.8); for (let s = -2.8; s < 15; s += 2.5) c.P.tubo([...W.at(s, 0.02), 5.3], [...W.at(s, 1.78), 5.38], 0.07, C.chiaro); }
  c.blocco(W, -0.27, 2.85, 0.8, 5.65, 0.02, C.muro, -1.3); for (let i = 0; i < 9; i++) { const s = 1.35 + i * 0.34, z = 3.95 + i * 0.22; c.blocco(W, s, 0.36, z - 0.45, z, -0.15, C.muro2, -1.35); } c.P.tubo([...W.at(1.2, -0.15), 4.85], [...W.at(4.2, -0.15), 6.8], 0.06, C.chiaro); c.P.tubo([...W.at(1.2, -0.15), 4.4], [...W.at(4.2, -0.15), 6.35], 0.05, C.chiaro);
  c.vetrata(diag, 4.6, 12.4, 0.9, 5.3, 7, { km: C.bordo, k: T.vetro }); for (const [s, rr] of [[5.95, 0.52], [7.9, 0.42], [9.95, 0.42], [11.8, 0.42]]) { const q = W.at(s, -0.35); c.colonna(q[0], q[1], 0.8, 4.95, rr, C.muro, { n: 10, hc: 0, hb: 0 }); c.piano(Array.from({ length: 10 }, (_, i) => [q[0] + rr * 0.88 * Math.cos(i * 0.6283), q[1] + rr * 0.88 * Math.sin(i * 0.6283)]), 4.95, C.bordo); } c.vetrata(W, 13.6, 14.9, 0.85, 4.9, 2, { km: C.bordo, k: T.vetro });
  c.rett(W, 17.75, 3.75, 2.4, 3.75, T.montante, 0.1); for (const s of [16.5, 17.75, 19.0]) { c.rett(W, s, 1.08, 2.52, 3.62, C.bordo, 0.13); c.rett(W, s - 0.2, 0.42, 2.85, 3.4, C.azzurro, 0.15); c.rett(W, s + 0.28, 0.3, 2.7, 3.1, C.murale, 0.15); } c.insegna(W, 17.75, 4.05, 3.9, 0.7, 'BIBLIOTECA', { colore: '#6d5330', off: 0.06, alto: 0.86 });
  // passaggio verso il Municipio: porta in ombra, vetrata a riquadri, mosaico di tessere
  { const M = parete([370.3, 865.0], [367.0, 859.6]), r = caso(7), ks = ['#8fa58a', '#b7a77f', '#5f7f78', '#d8cdb2', '#a8b7a0', '#c98f55']; c.fascia(M, -0.5, 4.6, C.muro, 0, M.len); c.vetrata(M, 0.9, 3.1, 1.5, 3.4, 5, { km: C.bordo }); for (const z of [2.1, 2.7]) c.fascia(M, z, z + 0.07, C.bordo, 0.9, 3.1, 0.11); c.tela(M, 4.5, 0.9, 2.2, 3.2, (x, Wx, Hx) => { x.fillStyle = '#e3dccb'; x.fillRect(0, 0, Wx, Hx); for (let i = 0; i < 7; i++) for (let j = 0; j < 10; j++) if (r() > 0.22) { x.fillStyle = ks[Math.floor(r() * 6)]; x.fillRect(Wx * (i + 0.12) / 7, Hx * (j + 0.12) / 10, Wx * 0.76 / 7, Hx * 0.76 / 10); } }, 0.05); c.rett(W, -2.35, 0.8, 0.8, 4.6, T.ombra, -1.2); }
  { const a = [355.0, 838.5], P = [[356.65, 835.9], [354.3, 836.6], [360.3, 856.9], [362.92, 856.1], [359.18, 844.01]], z = 0.8, per = new Percorso(P, 1, true); void a; c.piano(P, z, C.pietra); c.calpestio(P, z); c.calpestio(PP, z); c.fascia(per, -0.6, z, C.pietra); const g = new Percorso([P[2], P[1]], -1); for (let i = 0; i < 4; i++) { const zi = z - 0.16 * (i + 1), o = 0.32 * (i + 1); c.sporto(g, 3.2, 11.2, -0.5, zi, o, C.pietra, { sopra: C.bordo }); c.calpestio([g.at(3.2, 0), g.at(11.2, 0), g.at(11.2, o), g.at(3.2, o)], zi); } c.ringhiera(g, 11.6, g.len - 0.3, z, 0.85, T.ferro, { off: -0.15, passo: 1.6 }); }
  // lati senza foto e pannelli solari sul tetto
  const est = parete([370.62, 832.18], [378.77, 861.19]); c.serie(est, 3.2, 1.5, [[5.3, 7.1], [1.2, 3.0]], { cornice: C.bordo }, 7); { const u = [0.267, 0.964], v = [0.964, -0.267]; for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const q = [362.3 + u[0] * (3 + i * 3.4) + v[0] * (0.6 + j * 3.6), 838.2 + u[1] * (3 + i * 3.4) + v[1] * (0.6 + j * 3.6)], f = (a, b, z) => [q[0] + u[0] * a + v[0] * b, q[1] + u[1] * a + v[1] * b, z]; c.P.quad(f(0, 0, H - 0.1), f(2.6, 0, H + 0.55), f(2.6, 3.1, H + 0.55), f(0, 3.1, H - 0.1), K('#26384f')); } }
  return c.fine();
}

// ================================================================ 5. Edicola e tabaccheria di via Roma
export function edicolaRoma(terreno, ha) {
  const c = new Cantiere(terreno, 'edicola_roma', [331.3, 751], 0), C = { ocra: K('#dc9d47'), cotto: K('#a9533b'), scuri: K('#74392b'), bianco: K('#efe8d8'), pesca: K('#ecb894'), giallo: K('#f2c02e'), giallo2: K('#dba21c') };
  if (ha('RLB-af83c6d6')) {
    const H = 8.8, R = [[339.4, 758.96], [333.78, 760.36], [328.57, 737.42], [360.25, 731.51], [362.27, 743.36], [345.38, 746.17], [336.45, 746.61], [338.8, 756.46]], per = new Percorso(R, -1, true), F = parete([333.78, 760.36], [328.57, 737.42]), N = parete([339.4, 758.96], [333.78, 760.36]), S = parete([328.57, 737.42], [360.25, 731.51]), o = { cornice: C.bianco, scuri: 'chiusi', ks: C.scuri, davanzale: C.bianco };
    c.fascia(per, -1, H, C.ocra); for (const p of [F, N]) c.fascia(p, -1, 2.35, C.cotto, 0, p.len, 0.05); c.fascia(F, 2.35, H, C.cotto, 0, 0.45, 0.05); c.fascia(F, 2.35, 2.5, C.bianco, 0.45, F.len, 0.07);
    c.finestre(F, [1.5, 5.95, 7.95, 11.4, 15.6, 19.1], 0.95, 7.05, 8.35, o); c.finestre(F, [1.5, 6.05, 8.05, 11.6, 15.9, 19.4], 0.95, 4.5, 6.05, o); c.finestre(F, [1.45], 0.95, 1.05, 2.15, { cornice: C.bianco, croce: true });
    c.vetrata(F, 5.4, 6.6, 0, 2.05, 1, { k: T.vetro }); c.vetrata(F, 7.3, 11.1, 0.35, 2.05, 3); c.tenda(F, 5.3, 11.3, 2.1, 2.85, 1.2, [K('#efe9d8'), K('#d9d0bb')]); c.blocco(F, 12.35, 0.12, 3.0, 4.4, 0.95, T.montante, 0.15); { const p = parete(F.at(12.28, 0.95), F.at(12.28, 0.15)), q = parete(F.at(12.42, 0.15), F.at(12.42, 0.95)); for (const l of [p, q]) c.insegna(l, 0.4, 3.35, 0.7, 0.95, 'T', { colore: '#fff', font: 'bold 64px Georgia, serif', off: 0.02, alto: 1.0 }); }
    for (const s of [13.6, 16.6, 20.6]) { c.rett(F, s, 1.35, 0, 2.3, C.bianco, 0.07); c.rett(F, s, 1.1, 0, 2.18, T.legno, 0.1); } c.finestre(F, [15.1, 18.7], 0.9, 1.0, 2.1, { cornice: C.bianco, croce: true }); c.fascia(F, 0, H, T.ferro, 13.05, 13.17, 0.1);
    c.serie(S, 3.9, 0.95, [[7.05, 8.35], [4.5, 6.05], [1.0, 2.4]], o); c.finestre(N, [2.9], 0.95, 7.05, 8.35, o); c.serie(parete([362.27, 743.36], [345.38, 746.17]), 3.9, 0.95, [[7.05, 8.35], [4.5, 6.05]], o); c.serie(parete([336.45, 746.61], [338.8, 756.46]), 3.6, 0.95, [[7.05, 8.35], [4.5, 6.05]], o);
    const t = { pend: 0.3, sporto: 0.85 }; c.tetto([[333.78, 760.36], [328.95, 739.1], [334.8, 738.0], [339.4, 758.96]], H, { ...t, testa: ['padiglione', 'capanna'] }); c.tetto([[328.57, 737.42], [360.25, 731.51], [362.27, 743.36], [331.0, 748.6]], H + 0.02, t); for (const [s, d] of [[9.5, -2.6], [18.5, -5]]) c.comignolo(...F.at(s, d), H + 0.5, H + 2.2, 0.6, T.mattone);
  }
  if (ha('RLB-c753c310')) {
    const H = 4.25, Q = [[334.96, 765.15], [333.78, 760.36], [339.4, 758.96], [340.58, 763.64]], F = parete(Q[0], Q[1]), g = [3.2]; c.fascia(new Percorso(Q, -1, true), -1, H, C.ocra); c.fascia(F, -1, 0.5, C.cotto, 0, F.len, 0.05);
    c.vetrata(F, 1.55, 4.7, 0, 2.2, 3, { k: T.vetro }); for (const [s, w, z, k] of [[2.1, 0.7, 0.3, '#e8dfc8'], [2.1, 0.7, 1.0, '#c9d6e2'], [4.2, 0.7, 0.3, '#d9b8a8'], [4.2, 0.7, 1.0, '#e8dfc8']]) c.rett(F, s, w, z, z + 0.55, K(k), 0.12); c.tenda(F, 1.45, 4.85, 1.95, 2.95, 1.25, [C.giallo, C.giallo2], 0.3); c.insegna(parete(F.at(1.45, 1.25), F.at(4.85, 1.25)), 1.7, 1.67, 3.2, 0.26, 'GIORNALE DI BRESCIA', { colore: '#2b2a22', off: 0.02, font: 'bold 64px Georgia, serif', alto: 0.9 }); void g;
    c.insegna(F, 2.5, 3.05, 4.6, 0.72, 'GIORNALE DI BRESCIA', { sfondo: '#efc32f', bordo: '#2b2a22', colore: '#1f1d16', font: 'bold 64px Georgia, serif', alto: 0.66 }); c.rett(F, 0.8, 0.75, 1.25, 1.95, C.bianco, 0.08); c.rett(F, 0.8, 0.6, 1.32, 1.88, K('#5f8fb5'), 0.1);
    c.tetto([Q[1], Q[2], Q[3], Q[0]], H, { pend: 0.26, sporto: 0.55 });
    // muro color pesca con l'arco e i coppi, verso la piazzetta
    const M = parete([336.95, 773.4], [334.96, 765.15]), L = M.len, a = L - 4.4, m = L - 2.2, w = 2.5, zs = 1.5, h = 3.4, A = [[a, -0.6], [m - w / 2, -0.6], [m - w / 2, zs]]; for (let i = 1; i < 10; i++) { const q = Math.PI * i / 10; A.push([m - w / 2 * Math.cos(q), zs + w / 2 * Math.sin(q)]); } A.push([m + w / 2, zs], [m + w / 2, -0.6], [L, -0.6], [L, h], [a, h]);
    for (const o of [0.02, -0.33]) c.sagoma(M, A, C.pesca, o); for (let i = 1; i < 12; i++) { const [s0, z0] = A[i], [s1, z1] = A[i + 1]; c.P.quad([...M.at(s0, 0.02), z0], [...M.at(s1, 0.02), z1], [...M.at(s1, -0.33), z1], [...M.at(s0, -0.33), z0], C.bianco); } c.fascia(M, 0, h, C.pesca, a, a, 0); c.blocco(M, a - 0.02, 0.04, -0.6, h, 0.02, C.pesca, -0.33); c.blocco(M, (a + L) / 2, 4.6, h, h + 0.18, 0.28, T.coppi, -0.6); c.blocco(M, a / 2, a, -0.6, 2.2, 0.02, C.pesca, -0.28); c.blocco(M, a / 2, a, 2.2, 2.32, 0.1, C.bianco, -0.36);
  }
  return c.fine();
}

// ================================================================ 6. Casa della sartoria
export function sartoria(terreno) {
  const c = new Cantiere(terreno, 'sartoria', [392, 686.4], 0), C = { mattone: K('#b5623f'), giallo: K('#f0cb5c'), crema: K('#ebe3d0'), bruno: K('#6e4030'), bordo: K('#7a2436'), pietra: K('#e4ddcd') }, H = 7.15, F = parete([382.47, 688.2], [401.38, 686.93]), L = F.len, a = 4.94, b = 14.0, R = [[382.47, 688.2], [401.38, 686.93], [402.22, 699.47], [383.31, 700.73]], per = new Percorso(R, -1, true), o = { cornice: C.crema, scuri: 'chiusi', ks: C.bruno, davanzale: C.pietra };
  const piani = (p, s0, s1, off = 0) => { c.fascia(p, -1, 3.05, C.mattone, s0, s1, off); c.fascia(p, 3.05, 3.45, C.crema, s0, s1, off + 0.03); c.fascia(p, 3.45, 6.3, C.giallo, s0, s1, off); c.fascia(p, 6.3, H, C.crema, s0, s1, off); };
  piani(F, 0, a); piani(F, b, L); piani(F, a, b, -1.6); piani(per, per.s[1], per.len); for (const p of [F, per]) c.fascia(p, -1, 0.3, C.pietra, p === F ? 0 : per.s[1], p === F ? a : per.len, 0.04); c.fascia(F, -1, 0.3, C.pietra, b, L, 0.04);
  for (const s of [a, b]) { const p = F.at(s, 0), q = F.at(s, -1.6); for (const [z0, z1, k] of [[-1, 3.05, C.mattone], [3.05, 6.3, C.giallo], [6.3, H, C.crema]]) c.P.quad([...p, z0], [...q, z0], [...q, z1], [...p, z1], k); } for (const [s0, s1] of [[0, 0.5], [a - 0.42, a], [L - 0.5, L]]) c.fascia(F, 3.45, 6.9, C.mattone, s0, s1, 0.04);
  // loggia su due piani con le balaustre bianche
  c.orizz(F, a, b, 0, -1.6, 0.12, C.pietra); c.sporto(F, a, b, 3.05, 3.4, 0.55, C.crema, { o0: -1.6 }); c.orizz(F, a, b, 0, -1.6, 6.3, C.crema); c.fascia(F, 6.3, H, C.crema, a, b); c.balaustra(F, a + 0.05, b - 0.05, 3.4, 0.98, C.pietra, { off: 0.42 }); c.balaustra(F, a + 0.05, 8.1, 0.1, 1.0, C.pietra, { off: -0.1 }); c.balaustra(F, 10.1, b - 0.05, 0.1, 1.0, C.pietra, { off: -0.1 });
  const D = parete(F.at(a, -1.6), F.at(b, -1.6)), d = (s) => s - a; c.finestre(D, [d(6.35), d(11.6)], 1.05, 3.45, 5.65, { cornice: C.crema, croce: true }); c.finestre(D, [d(6.35), d(11.6)], 1.15, 1.2, 2.7, { ...o, scuri: null, k: C.bruno }); c.finestre(D, [d(8.95)], 1.05, 0.12, 2.7, { cornice: C.crema, k: T.legno }); for (const [s0, s1] of [[a + 0.2, 9.35], [9.6, b - 0.2]]) c.tenda(F, s0, s1, 5.85, 6.25, 0.75, [K('#f1eddf'), K('#cfd8c4')], 0.15);
  c.finestre(F, [2.4, 16.55], 1.6, 4.25, 5.9, o); c.finestre(F, [16.6], 1.7, 0.3, 2.65, { ...o, davanzale: null }); c.finestre(F, [2.4, 16.45], 1.55, 6.5, 6.9); c.finestre(F, [6.65, 12.3], 1.05, 6.5, 6.88); c.rett(F, 9.5, 1.05, 6.5, 6.88, C.giallo);
  // negozio
  c.rett(F, 2.3, 2.1, 0, 2.45, C.crema, 0.08); c.vetrata(F, 1.4, 3.2, 0.05, 2.35, 3, { off: 0.1 }); c.tenda(F, 1.15, 3.6, 2.4, 3.05, 1.0, [C.bordo], 0.34); c.insegna(parete(F.at(1.15, 1.0), F.at(3.6, 1.0)), 1.22, 2.07, 2.1, 0.34, 'SARTORIA', { colore: '#f3e3df', off: 0.02, alto: 0.85 }); c.fascia(F, 0, H, T.ferro, 4.98, 5.08, 0.06);
  for (const [p, q] of [[1, 2], [2, 3], [3, 0]]) c.serie(parete(R[p], R[q]), 3.5, 1.2, [[4.25, 5.8], [1.0, 2.5]], o);
  c.tetto([R[0], R[1], R[2], R[3]], H, { pend: 0.24, sporto: 0.8 }); for (const [s, q] of [[5.2, -3], [10.2, -4], [14.2, -3.4]]) c.comignolo(...F.at(s, q), H + 0.5, H + 1.75, 0.5, T.mattone); return c.fine();
}
