// Hotel President in stile gioco (22-12-2026): stesse forme e misure del modello realistico (landmark-president.js), ma con il
// linguaggio del resto della città: tinte piatte, finestre a rettangoli scuri, poche righe larghe, nessuna texture sulle pareti.
// Gabriele: «molto bello, fin troppo … provane anche una un po' più nello stile del gioco». File autonomo: si può tenere solo uno dei due.
// Coordinate del pacchetto (x est, y nord); quote del rilievo, spostate in blocco sul terreno del gioco (dz).
import * as THREE from 'three';
import { Pezzi } from './landmark.js';
import { forma, suddividi } from './geom.js';
import { SUPERFICI } from './stile.js';

const K = (h) => new THREE.Color(h);
const C = { cemento: K('#ddd5c3'), cornice: K('#cdc4b0'), sotto: K('#a39b8a'), granito: K('#c4beb1'), granitoSu: K('#d6d0c3'), riga: K('#59616a'), finestra: K('#2f353b'), chiusa: K('#b8ad97'), vetro: K('#33485a'), montante: K('#1f272e'),
  blocchi: K('#8fa9b8'), rosso: K('#c9282d'), legno: K('#c79a62'), tetto: K('#666a6e'), ghiaia: K('#a8a294'), acciaio: K('#8d949a'), chiaro: K('#e9e6de'), oro: K('#c9a855'),
  prato: K(SUPERFICI.verde), pavimento: K('#dcbf9f'), rossoPav: K('#9a5f52'), gradino: K('#a9604c'), gradinoSu: K('#bd7a64'), acqua: K('#4f8fa8'), cespuglio: K('#4f8a3c'), ulivo: K('#7f9a63') };
const Z = { suolo: 118.5, nord: 122.95, ovest: 125.86, solaio: 122.45, terrazza: 124.95, tetto: 136.5, tettoNE: 136.1, portico: 121.17, g3: [132.18, 134.45], g2: [128.93, 131.22], g1: [125.95, 128.05] };
const RIGHE = [[118.95, 119.27], [120.05, 120.37], [121.17, 121.55]], RIGA_OVEST = [124.85, 125.17];          // vere: sei righe sottili e tre gole

// ------------------------------------------------------------------ pianta (DBT, spigoli ritoccati col rilievo)
const S = [213.25, 114.73], T2 = [221.98, 141.31], US = [215.63, 113.97], UN = [224.24, 140.57], B = [206.9, 116.82], CC = [203.53, 106.54], CE = [231.08, 97.51], CN = [234.43, 107.73], U0 = [228.76, 109.59];
const E = [259.1, 150.75], F = [250.52, 153.49], F2 = [248.79, 153.79], G = [248.02, 151.26], K1 = [245.26, 152.23], K2 = [244.46, 149.82], Y1 = [241.68, 148.28], Y2 = [234.87, 144.42];
const W1 = [262.9, 163.6], O1 = [264.92, 170.41], O2 = [280.45, 166.94], E1 = [270.57, 134.85], E2 = [275.97, 152.69], E3 = [277.14, 152.34], IS = [246.05, 142.27], IS2 = [243.91, 135.2], R1 = [237.33, 137.28], R0 = [234.31, 126.54];
const Z1 = [222.58, 147.3], T1C = [223.04, 145.07];
const arco = (cx, cy, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
const CILINDRO = [Y1, ...arco(239.1, 144.68, 4.3, 56, 184, 10).slice(1, -1), Y2];
const CONCAVA = [Y2, [234.0, 143.55], [232.9, 143.0], [231.8, 142.85], [230.5, 143.1], [228.03, 144.32]];
// filo esterno del basamento a nord, da Z1 (spigolo sotto la torre) all'arco di nord-est
const BASAMENTO = [Z1, [229.02, 147.62], [229.61, 148.43], [230.94, 149.93], [232.43, 151.25], [234.08, 152.38], [235.85, 153.3], [237.72, 153.99], [239.66, 154.46], [241.4, 154.72], [242.9, 155.1], [244.6, 155.95], [246.2, 156.95],
  [247.6, 158.2], [248.8, 159.8], [249.9, 161.7], [250.9, 163.4], [251.8, 164.8], [253.2, 166.1], [254.5, 166.85], [258.45, 168.95], [262.7, 171.2], [268.8, 174.4], [270.6, 175.0], [272.5, 175.22], [274.3, 175.0],
  [275.9, 174.35], [277.3, 173.3], [278.5, 171.9], [279.4, 170.3], [280.0, 168.6], [280.42, 166.96]];
const GALLERIA_BASSA = [[245.5, 152.4], [248.3, 154.2], [250.0, 155.55], [251.3, 157.0], [252.5, 158.8], [253.45, 160.55]];
const GALLERIA_ALTA = [[254.3, 161.5], [253.6, 163.1], [257.1, 165.2], [260.2, 166.8], [263.3, 168.4], [264.0, 169.9], [265.0, 171.15], [268.4, 172.2], [270.4, 172.85], [272.2, 173.2], [273.8, 173.2], [275.4, 172.75], [276.9, 171.75], [278.1, 170.3], [279.0, 168.7], [279.6, 167.2]];
const FUSTO = [[223.44, 144.72], [222.68, 141.38], [224.55, 140.75], [226.3, 142.3], [228.15, 143.85], [226.95, 145.95], [224.7, 145.0]];          // torre degli ascensori
const TESTA = [[223.2, 145.4], [221.6, 141.25], [224.75, 140.2], [226.95, 141.8], [228.9, 143.95], [227.2, 146.65], [224.94, 145.6]];
const PENSILINA = [T1C, [222.5, 146.0], [221.0, 146.0], [219.4, 145.45], [218.15, 144.4], [217.25, 142.95], [216.65, 141.1], [216.42, 139.1], [216.5, 137.0], [216.85, 135.1], [217.54, 133.52]];

// ------------------------------------------------------------------ percorso in pianta: pareti dritte, spezzate e curve
class Percorso {
  /** verso = +1 se l'esterno è a sinistra di chi cammina da p[0] a p[n], -1 se è a destra */
  constructor(p, verso = 1, chiuso = false) {
    this.p = chiuso ? [...p, p[0]] : p; this.chiuso = chiuso; this.s = [0]; this.n = [];
    for (let i = 0; i < this.p.length - 1; i++) { const a = this.p[i], b = this.p[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.s.push(this.s[i] + l); this.n.push([-(b[1] - a[1]) / l * verso, (b[0] - a[0]) / l * verso]); }
    this.len = this.s[this.s.length - 1]; const N = this.n.length;
    this.m = this.p.map((_, i) => { const a = this.n[i ? i - 1 : chiuso ? N - 1 : 0], b = this.n[i < N ? i : chiuso ? 0 : N - 1], k = Math.max(0.35, 1 + a[0] * b[0] + a[1] * b[1]); return [(a[0] + b[0]) / k, (a[1] + b[1]) / k]; });
  }
  i(s) { let i = 0; while (i < this.n.length - 1 && s > this.s[i + 1] - 1e-6) i++; return i; }
  /** punto a distanza s, scostato di off verso l'esterno; i = tratto (agli spigoli lo scostamento segue la bisettrice) */
  at(s, off = 0, i = this.i(s)) {
    const l = this.s[i + 1] - this.s[i], u = (s - this.s[i]) / l, a = this.p[i], b = this.p[i + 1];
    const n = u < 1e-4 && (i || this.chiuso) ? this.m[i] : u > 1 - 1e-4 && (i < this.n.length - 1 || this.chiuso) ? this.m[i + 1] : this.n[i];
    return [a[0] + (b[0] - a[0]) * u + n[0] * off, a[1] + (b[1] - a[1]) * u + n[1] * off];
  }
  pezzi(s0 = 0, s1 = this.len) { const o = []; for (let i = 0; i < this.n.length; i++) { const a = Math.max(s0, this.s[i]), b = Math.min(s1, this.s[i + 1]); if (b - a > 1e-3) o.push([i, a, b]); } return o; }
}
const retta = (a, b, verso) => new Percorso([a, b], verso);

export function presidentGioco(terreno) {
  const P = new Pezzi(), extra = [], dz = terreno.z(213.74, 147.45) - 117.35;     // piede vero del muro sul marciapiede → terreno del gioco
  // --- mattoni di base
  const orizz = (per, s0, s1, o0, o1, z, k) => { for (const [i, a, b] of per.pezzi(s0, s1)) P.quad([...per.at(a, o0, i), z], [...per.at(b, o0, i), z], [...per.at(b, o1, i), z], [...per.at(a, o1, i), z], k); };
  const fascia = (per, z0, z1, k, s0 = 0, s1 = per.len, off = 0) => { for (const [i, a, b] of per.pezzi(s0, s1)) { const p = per.at(a, off, i), q = per.at(b, off, i); P.quad([...p, z0], [...q, z0], [...q, z1], [...p, z1], k); } };
  const righe = (per, R, s0 = 0, s1 = per.len) => { for (const [a, b] of R) fascia(per, a, b, C.riga, s0, s1, 0.04); };
  /** file di finestre: s = inizi, piani = [[z0, z1], stati]; stato 1 = tapparella chiusa (tinta unita), 0 = scura */
  const file = (per, s, piani, l = 1.05) => { for (const [[z0, z1], st] of piani) s.forEach((a, i) => fascia(per, z0, z1, st[i % st.length] ? C.chiusa : C.finestra, a - 0.06, a - 0.06 + l, 0.07)); };
  /** vetrata scura con pochi montanti */
  const vetrata = (per, z0, z1, s0, s1, off, n) => { fascia(per, z0, z1, C.vetro, s0, s1, off); for (let j = 1; j < n; j++) { const s = s0 + (s1 - s0) * j / n; fascia(per, z0, z1, C.montante, s - 0.06, s + 0.06, off + 0.05); } };
  const piano = (R, z, k) => P.piano(R, z, k);
  const cimasa = (per, z, w = 0.35, giu = 0.32, k = C.cornice) => { orizz(per, 0, per.len, 0.02, -w, z, k); fascia(per, z - giu, z, C.sotto, 0, per.len, -w); };
  const sporto = (per, s0, s1, z0, z1, o, k) => { fascia(per, z0, z1, k, s0, s1, o); orizz(per, s0, s1, 0, o, z1, k); orizz(per, s0, s1, 0, o, z0, C.sotto); for (const s of [s0, s1]) { const a = per.at(s, 0), b = per.at(s, o); P.quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], k); } };
  const nicchia = (per, a, b, prof, k) => { fascia(per, Z.suolo - 0.6, Z.portico, k, a, b, -prof); for (const s of [a, b]) { const p = per.at(s, 0), q = per.at(s, -prof); P.quad([...p, Z.suolo - 0.6], [...q, Z.suolo - 0.6], [...q, Z.portico], [...p, Z.portico], C.cornice); } orizz(per, a, b, 0, -prof, Z.portico, C.sotto); orizz(per, a, b, 0.02, -prof, Z.suolo, C.rossoPav); fascia(per, 116.8, Z.suolo, C.granito, a, b, 0.02); };
  const colonna = (per, s) => { const p = per.at(s, -0.5); P.cilindro(p[0], p[1], 0.3, Z.suolo - 0.4, Z.portico, C.rosso, 8); };

  // ================================================================ 1. corpi alti
  const corpo = (per, z0, z1, k = C.cemento) => { fascia(per, z0, z1, k); return per; }, g = (a, b, c) => [[Z.g3, a], [Z.g2, b], [Z.g1, c]];
  file(corpo(retta(US, UN, 1), Z.terrazza, Z.tetto), [5.95, 7.69, 15.16, 17.49, 24.62, 26.4], g([0, 1, 0, 0, 0, 1], [1, 1, 0, 0, 1, 0], [0, 1, 0, 0, 0, 1]));
  file(corpo(retta(US, B, -1), Z.ovest, Z.tetto), [3.8], g([0], [0], [0]));
  file(corpo(retta(B, CC, -1), Z.ovest, Z.tetto), [5.0, 7.38], g([0, 1], [0, 0], [0, 0]));
  file(corpo(retta(CC, CE, -1), 116.4, Z.tetto), [5.6, 8.0, 12.9, 15.3, 20.0, 22.4, 26.8], [...g([0, 1, 0, 0, 1], [0, 0, 1], [1, 0, 0, 0]), [[119.5, 121.3], [0]]]);
  file(corpo(retta(CE, CN, -1), 116.4, Z.tetto), [3.0, 5.6], g([0], [1, 0], [0]));
  file(corpo(new Percorso([CN, U0, R0, R1, [243.53, 135.31], IS2, IS], -1), 116.4, Z.tetto), [9.0, 10.8, 17, 18.8, 27, 28.8, 36.1, 37.7, 39.4], g([0, 1, 0], [0, 0, 0, 1], [0]));
  file(corpo(retta(IS, E1, -1), 116.4, Z.tettoNE), [2.2, 5.7, 7.3, 12.8, 14.4, 19.1, 21.0], [...g([0, 0, 1], [0, 1, 0, 0], [0]), [[119.5, 121.3], [0]]]);
  const est = corpo(new Percorso([E1, E2, E3, O2], -1), 116.4, Z.tettoNE); file(est, [2.5, 4.5, 9, 11, 15.5, 21.5, 23.5, 30], [[Z.g2, [0, 0, 1]], [Z.g1, [0]]]); file(est, [2.5, 4.5, 9, 11, 15.5], [[Z.g3, [0, 1, 0]]]);
  const nord1 = corpo(new Percorso([E, F, F2], -1), Z.solaio, Z.tettoNE), alaO = corpo(new Percorso([E, W1, O1], 1), Z.solaio, Z.tettoNE), alaN = corpo(retta(O1, O2, 1), Z.solaio, 131.7);
  file(nord1, [4.68, 7.14], g([1, 0], [1, 1], [1, 0]));
  file(corpo(new Percorso([F2, G, K1, K2, Y1], -1), Z.solaio, Z.tetto), [3.85, 6.77], [...g([0], [0], [0]), [[123.4, 124.6], [0]]], 0.95);
  const curvo = [...g([0], [0], [0]), [[123.5, 124.7], [0]]];
  file(corpo(new Percorso(CILINDRO, -1), Z.solaio, Z.tetto), [0.3, 1.93, 6.62, 8.2], curvo, 1.0); file(corpo(new Percorso(CONCAVA, -1), Z.solaio, Z.tetto), [4.4, 5.98], curvo, 1.0);
  corpo(new Percorso([[228.03, 144.32], [226.2, 142.4], UN], 1), Z.solaio, Z.tetto);
  file(alaO, [4.67, 6.18, 9.71, 11.33], g([1, 0, 1, 0], [1, 0, 0, 1], [1, 1, 0, 1])); file(alaO, [14.0, 18.85], [[Z.g2, [1, 0]], [Z.g1, [1, 0]]]); file(alaN, [5.02, 7.7, 10.3, 12.83], [[Z.g2, [0, 1, 0, 0]], [Z.g1, [0, 1, 0, 0]]]);
  // ultimo piano a sbalzo, col finestrone
  const SB = [[262.15, 163.2], [264.72, 171.7], [280.85, 168.1], [278.6, 158.5]], sb = corpo(new Percorso([SB[3], SB[2], SB[1], SB[0], [263.0, 163.0]], -1), 131.65, 136.08), l1 = sb.s[2];
  vetrata(sb, 132.3, 134.5, l1 - 11.7, l1 - 2.3, 0.07, 4); piano(SB, 131.65, C.sotto); piano(SB, 135.95, C.granitoSu); cimasa(sb, 136.12);
  sporto(nord1, 0, nord1.len, 134.77, 136.22, 0.75, C.cornice); sporto(alaO, 0, 13.3, 134.77, 136.22, 0.75, C.cornice);
  // tetti
  piano([G, K1, K2, ...CILINDRO, ...CONCAVA.slice(1), [226.2, 142.4], UN, US, U0, R0, R1, [243.53, 135.31], IS2, IS], 136.2, C.tetto); piano([F2, G, IS, E1, E2, E3, SB[3], [262.9, 163.1], E, F], 135.85, C.tetto); piano([US, B, CC, CE, CN, U0], 136.2, C.tetto);
  for (const [R, v, z] of [[[F2, G, K1, K2, ...CILINDRO, ...CONCAVA.slice(1)], -1, Z.tetto], [[US, UN], 1, Z.tetto], [[US, B, CC, CE, CN, U0, R0, R1, [243.53, 135.31], IS2, IS], -1, Z.tetto], [[IS, E1, E2, E3, SB[3]], -1, Z.tettoNE]]) cimasa(new Percorso(R, v), z);
  // cilindro di vetrocemento nell'angolo: tinta piatta e tre anelli chiari
  const vc = new Percorso(arco(215.58, 116.62, 1.36, 60, 330, 9), -1); fascia(vc, Z.terrazza, 136.2, C.blocchi); for (const [a, b] of [[126.4, 126.9], [129.6, 130.1], [132.9, 133.4]]) fascia(vc, a, b, C.chiaro, 0, vc.len, 0.06);
  { const t = [vc.p[0], [218.2, 116.8], [217.2, 114.9], vc.p[vc.p.length - 1]]; fascia(vc, 136.2, 138.05, C.chiaro, 0, vc.len, 0.06); fascia(new Percorso(t, 1), 136.1, 138.05, C.cemento); piano([...vc.p, t[2], t[1]], 138.05, C.cornice); }

  // ================================================================ 2. basamento ovest: granito a righe, nastro di finestre, portico rosso
  const fronte = retta(S, T2, 1), spalla = retta(S, B, -1), testaSO = retta(B, CC, -1), A0 = 4.3, A1 = 19.33, D0 = 22.72, D1 = 27.95;
  fascia(fronte, Z.portico, Z.ovest, C.granito); for (const [a, b] of [[0, A0], [A1, D0]]) { fascia(fronte, 117.2, Z.portico, C.granito, a, b); righe(fronte, RIGHE.slice(0, 2), a, b); }
  for (const per of [spalla, testaSO]) { fascia(per, 117.2, Z.ovest, C.granito); righe(per, [...RIGHE, RIGA_OVEST]); } righe(fronte, [RIGHE[2], RIGA_OVEST]);
  for (const [per, a, b, n] of [[fronte, 1.09, 5.25, 3], [fronte, 6.05, 11.04, 3], [fronte, 11.95, 16.33, 3], [fronte, 17.06, 21.61, 3], [spalla, 1.2, 4.62, 2], [spalla, 5.55, 6.6, 1], [testaSO, 0.05, 2.03, 1], [testaSO, 2.96, 6.44, 2]]) vetrata(per, 123.1, 124.8, a, b, 0.07, n);
  fascia(spalla, 118.6, Z.portico, C.legno, 1.0, 4.2, 0.08); fascia(testaSO, 118.6, Z.portico, C.legno, 3.1, 6.2, 0.08);
  cimasa(fronte, Z.ovest, 0.35, 0.9, C.granitoSu); piano([S, T2, UN, US], Z.terrazza, C.ghiaia);
  nicchia(fronte, A0, A1, 2.4, C.cornice); vetrata(fronte, Z.suolo + 0.1, 120.9, 6.2, 16.6, -2.3, 5); fascia(fronte, Z.suolo, 120.95, C.legno, 17.0, 19.2, -2.25); for (const s of [5.55, 7.3, 11.05, 14.65, 16.4]) colonna(fronte, s);
  nicchia(fronte, D0, D1, 0.8, C.cornice); vetrata(fronte, Z.suolo, Z.portico, D0, D1, -0.72, 4); { const p = fronte.at(25.72, -0.3); P.cilindro(p[0], p[1], 1.0, Z.suolo, 120.6, C.vetro, 10); P.cilindro(p[0], p[1], 1.1, 120.6, 120.95, C.oro, 10); }
  // finestrone ad arco sopra la pensilina
  { const c = 25.5, a = 2.72, h = 1.45, n = 10, f = (t) => [c - a * Math.cos(t), 123.2 + h * Math.sin(t)]; for (let j = 0; j < n; j++) { const [s0, z0] = f(Math.PI * j / n), [s1, z1] = f(Math.PI * (j + 1) / n); P.quad([...fronte.at(s0, 0.08), 123.2], [...fronte.at(s1, 0.08), 123.2], [...fronte.at(s1, 0.08), z1], [...fronte.at(s0, 0.08), z0], C.vetro); }
    for (const q of [-1.2, 0, 1.2]) fascia(fronte, 123.2, 123.2 + h * Math.sqrt(1 - (q / a) ** 2), C.montante, c + q - 0.06, c + q + 0.06, 0.13); }
  const pilone = new Percorso([Z1, T1C, T2], -1), pen = new Percorso(PENSILINA, -1), PENS = [...PENSILINA, fronte.at(27.9)];
  fascia(pilone, 117.2, Z.nord, C.granito); righe(pilone, RIGHE); fascia(pen, 121.42, 122.88, C.granito); righe(pen, [[121.42, 121.78]]); piano(PENS, 122.88, C.granitoSu); piano(PENS, 121.42, C.sotto);

  // ================================================================ 3. basamento nord: parete ondulata, luci larghe, atrio, arco
  const bas = new Percorso(BASAMENTO, 1), kb = bas.s[20] / 44.3, at0 = 40.3 * kb, at1 = 49.55 * kb;
  fascia(bas, 116.8, Z.nord, C.granito, 0, at0); fascia(bas, Z.portico, Z.nord, C.granito, at0, at1); fascia(bas, 116.8, Z.nord, C.granito, at1); righe(bas, RIGHE, 0, at0); righe(bas, [RIGHE[2]], at0, at1); righe(bas, RIGHE, at1); cimasa(bas, Z.nord, 0.35, 0.45, C.granitoSu);
  for (let j = 0; j < 10; j++) fascia(bas, 119.15, 121.05, C.finestra, (10.9 + j * 2.1) * kb, (12.35 + j * 2.1) * kb, 0.07);
  for (let j = 0; j < 4; j++) fascia(bas, 120.45, 121.05, C.finestra, (32.3 + j * 2.0) * kb, (33.75 + j * 2.0) * kb, 0.07);
  for (let j = 0; j < 11; j++) { const a = (50.1 + j * 2.1) * kb; if (a + 1.5 * kb < bas.len - 0.3) fascia(bas, 119.0, 121.05, C.finestra, a, a + 1.5 * kb, 0.07); }
  nicchia(bas, at0, at1, 2.6, C.cornice); vetrata(bas, Z.suolo, 120.9, at0 + 3.0, at0 + 6.0, -2.5, 3); colonna(bas, 42.65 * kb); colonna(bas, 47.3 * kb);
  piano([...BASAMENTO, O2, O1, W1, E, F, F2, G, K1, K2, ...CILINDRO, ...CONCAVA.slice(1), [226.2, 142.4], UN, T2, T1C], Z.solaio, C.ghiaia);
  // galleria: fascia di vetro scuro con pochi montanti
  const alta = new Percorso(GALLERIA_ALTA, 1), bassa = new Percorso(GALLERIA_BASSA, 1), ZG = 125.5; vetrata(alta, Z.solaio, ZG, 0, alta.len, 0, 16); vetrata(bassa, Z.solaio, ZG, 0, bassa.len, 0, 6);
  for (const q of [alta, bassa]) fascia(q, ZG - 0.05, ZG + 0.2, C.riga, 0, q.len, 0.08); piano([...GALLERIA_BASSA, ...GALLERIA_ALTA, O2, O1, W1, E, F, F2, G], ZG, C.riga);

  // ================================================================ 4. torre degli ascensori e portale
  const fu = new Percorso(FUSTO, -1, true), te = new Percorso(TESTA, -1, true), sT4 = fu.s[5], Lt = fu.s[6] - sT4, zt = 138.45, RT = Array.from({ length: 10 }, (_, i) => [123.4 + i * 1.55, 123.95 + i * 1.55]);
  fascia(fu, Z.solaio, zt, C.granito); righe(fu, RT); fascia(te, 139.5, 142.2, C.granito); righe(te, [[139.75, 140.3], [141.2, 141.75]]); piano(TESTA, 142.2, C.granitoSu);
  for (let i = 0; i < 7; i++) P.quad([...FUSTO[i], zt], [...FUSTO[(i + 1) % 7], zt], [...TESTA[(i + 1) % 7], 139.5], [...TESTA[i], 139.5], C.cornice);
  fascia(fu, Z.nord, zt - 0.1, C.finestra, 1.0, 2.33, 0.08); fascia(fu, Z.nord, zt - 0.1, C.finestra, sT4 + Lt - 1.3, sT4 + Lt - 0.06, 0.08);
  const cabina = (p, z0, r) => { P.cilindro(p[0], p[1], r, z0, z0 + 0.9, C.chiaro, 10); P.cilindro(p[0], p[1], r * 0.97, z0 + 0.9, z0 + 2.9, C.blocchi, 10); P.cilindro(p[0], p[1], r, z0 + 2.9, z0 + 3.3, C.chiaro, 10); };
  cabina(fu.at(sT4 + Lt - 0.66, 0.4), 131.15, 0.95); cabina(fu.at(1.66, 0.4), Z.nord, 0.85);
  { const PR = [221.92, 141.13], PP = [220.68, 144.19], PT = [223.25, 145.0], pr = new Percorso([PR, PP, PT], 1), Q = [PR, PP, PT, FUSTO[0], FUSTO[1]]; fascia(pr, 124.82, 126.05, C.granito); piano(Q, 126.05, C.granitoSu); piano(Q, 124.82, C.sotto); const m = pr.at(pr.len - 0.5, -0.25); P.scatola(m[0], m[1], [0.95, 0.3], 0.95, 0.5, Z.solaio, 124.85, C.granito); }

  // ================================================================ 5. in copertura: vano scale, passerella, fari
  { const V = [[233.4, 138.72], [234.45, 141.75], [237.6, 140.68], [236.55, 137.65]], va = new Percorso(V, 1, true); fascia(va, 136, 145.5, C.cemento); piano(V, 145.5, C.tetto); fascia(va, 144.6, 145.55, C.cornice, 0, va.len, 0.12); }
  { const a = [[233.5, 140.2, 141.75], [229.5, 140.4, 138.8], [227.5, 142.6, 138.8]]; for (let j = 0; j < 2; j++) { const p = a[j], q = a[j + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [-(q[1] - p[1]) / l * 0.5, (q[0] - p[0]) / l * 0.5]; for (const h of [0, 1]) for (const s of [-1, 1]) P.tubo([p[0] + n[0] * s, p[1] + n[1] * s, p[2] + h], [q[0] + n[0] * s, q[1] + n[1] * s, q[2] + h], h ? 0.08 : 0.2, C.acciaio); P.quad([p[0] - n[0], p[1] - n[1], p[2]], [p[0] + n[0], p[1] + n[1], p[2]], [q[0] + n[0], q[1] + n[1], q[2]], [q[0] - n[0], q[1] - n[1], q[2]], C.acciaio); } P.tubo([229.5, 140.4, 136], [229.5, 140.4, 138.8], 0.18, C.acciaio); }
  for (const [a, q] of [[[221.85, 128.2, 136.45], [220.2, 128.72, 137.0]], [[205.0, 111.0, 136.45], [203.3, 111.5, 137.1]], [[223.2, 145.4, 142.2], [221.75, 147.4, 142.75]], [[280.85, 168.1, 136.05], [283.2, 169.0, 136.5]], [[264.72, 171.7, 136.05], [264.0, 174.0, 137.0]]]) { P.tubo(a, q, 0.09, C.acciaio); P.scatola(q[0], q[1], [0.6, 0.8], 0.6, 0.45, q[2] - 0.2, q[2] + 0.1, C.riga); }
  { const Q = [[240.33, 124.72], [234.31, 126.54], [237.33, 137.28], [243.53, 135.31]]; fascia(new Percorso(Q, -1, true), 116.4, 122.95, C.cemento); piano(Q, 122.95, C.tetto); }

  // ================================================================ 6. piazzale: prato rialzato, muri, scalinate, fontana, vialetto
  const suolo = (x, y) => terreno.z(x, y) - dz, zf = Z.suolo, liscio = (u) => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
  const rampa = (x, y) => Math.max(suolo(x, y) + 0.05, 117.4 + 1.06 * liscio(((x - 194.4) * 0.56 - (y - 133) * 0.83) / 7.4) * liscio((30 - Math.hypot(x - 219.6, y - 137)) / 12));
  const stendi = (R, fz, k) => { const a = suddividi(new THREE.ShapeGeometry(forma({ anello: R, buchi: [] }, 1e9)), 2.2).attributes.position.array; for (let i = 0; i < a.length; i += 9) P.tri(...[0, 3, 6].map((q) => [a[i + q], a[i + q + 1], fz(a[i + q], a[i + q + 1])]), k); };
  const MURO_F = [[213.74, 147.45], [223.29, 154.65]], SCALA = [[224.52, 153.4], [230.87, 159.62]], MURO_N = [[229.64, 160.87], [235.63, 163.56], [238.24, 164.02], [252.19, 173.27], [258.29, 169.32]], PATIO = [Z1, [220.19, 146.62], [217.86, 145.37], [216.29, 143.78], [213.74, 147.45]];
  const PRATO_SO = [[195.26, 113.2], [198.1, 122.1], [200.21, 124.59], [202.2, 125.52], [214.27, 131.22], [216.77, 130.65], [218.26, 130.0]], GIARDINO = [[262.42, 171.64], [261.44, 179.31], [262.48, 180.08], [263.46, 179.32], [282.62, 192.4], [284.58, 192.71], [287.35, 191.72]];
  piano([...MURO_F, ...SCALA, ...MURO_N, ...BASAMENTO.slice(0, 20).reverse(), ...PATIO.slice(1, -1)], zf - 0.02, C.prato);
  stendi([...GIARDINO, [284.6, 180.0], ...BASAMENTO.slice(22, -1).reverse()], (x, y) => Math.max(suolo(x, y) + 0.05, zf - 0.1), C.prato); stendi([...PRATO_SO, [213.92, 116.75], [207.0, 117.0], [204.94, 116.0], [202.31, 109.84]], (x, y) => Math.max(suolo(x, y) + 0.05, zf - 0.1), C.prato);
  const muro = (R, z1, sp = 0.34) => { const per = new Percorso(R, 1), g0 = Math.min(...R.map((p) => suolo(p[0], p[1]))) - 0.25; for (const o of [sp / 2, -sp / 2]) fascia(per, g0, z1, C.granito, 0, per.len, o); orizz(per, 0, per.len, sp / 2, -sp / 2, z1, C.granitoSu); for (const s of [0, per.len]) { const A = per.at(s, sp / 2), D = per.at(s, -sp / 2); P.quad([...A, g0], [...D, g0], [...D, z1], [...A, z1], C.granito); } };
  muro(MURO_F, 118.62); muro([MURO_F[1], SCALA[0]], 118.62); muro([SCALA[1], MURO_N[0]], 118.75); muro(MURO_N, 118.75); muro(GIARDINO, 118.75); muro([[182.4, 125.75], [190.7, 131.2], [192.6, 131.2], [193.2, 130.2], [189.65, 114.91]], 118.2); muro(PRATO_SO, zf + 0.05); muro(PATIO, zf + 0.06);
  const scalinata = (A, D, giu, n, z0, z1, prof, allarga) => { const l = Math.hypot(D[0] - A[0], D[1] - A[1]), t = [(D[0] - A[0]) / l, (D[1] - A[1]) / l]; for (let j = 0; j < n; j++) { const o = prof * (j + 0.5) / n; P.scatola((A[0] + D[0]) / 2 + giu[0] * o, (A[1] + D[1]) / 2 + giu[1] * o, t, l + j * allarga, prof / n + 0.03, z0 - 0.5, z1 - (z1 - z0) * (j + 0.5) / n, C.gradino, C.gradinoSu); } };
  scalinata(...SCALA, [-0.70, 0.714], 4, 117.25, zf + 0.05, 1.75, 0); scalinata([215.75, 143.95], [214.25, 141.75], [-0.62, 0.785], 4, 117.4, 118.3, 3.6, 0.3);
  stendi([[211.35, 145.75], [213.0, 143.4], [214.25, 141.6], [216.29, 143.78], [217.86, 145.37], [220.19, 146.62], Z1, T1C, T2, fronte.at(16.1), [216.77, 130.65], [214.27, 131.22], [202.2, 125.52], [200.21, 124.59], [198.1, 122.1], [195.26, 113.2], [189.65, 114.91], [194.42, 130.76], [193.6, 132.6], [199.6, 131.6], [207.03, 133.0], [207.5, 136.9], [210.0, 138.9], [210.0, 140.4], [207.9, 143.6]], rampa, C.pavimento);
  { const an = new Percorso(PENSILINA.slice(3), -1); for (const [i, s0, s1] of an.pezzi()) for (let u = 0; u < 2; u++) { const a = s0 + (s1 - s0) * u / 2, b = s0 + (s1 - s0) * (u + 1) / 2; P.quad(...[an.at(a, 0, i), an.at(b, 0, i), an.at(b, 2.2, i), an.at(a, 2.2, i)].map((p) => [...p, rampa(...p) + 0.12]), C.rossoPav); } }      // anello rosso davanti all'ingresso
  // fontana
  { const R = [[199.05, 136.21], [199.06, 137.2], [199.42, 138.52], [200.52, 140.19], [201.93, 141.59], [203.61, 142.67], [205.48, 143.37], [207.37, 143.37], [209.6, 140.12], [209.33, 138.92], [205.82, 136.78], [207.04, 134.45], [207.03, 133.66], [203.91, 132.19], [202.92, 132.21], [201.06, 132.91], [199.68, 134.33]], v = arco(0, 0, 1, -28, 262, 13).map(([x, y]) => [203.8 + 3.0 * x, 137.4 + 4.0 * y]);
    stendi(R, () => 117.95, C.prato); muro([...R, R[0]], 118.02); muro(v, 118.72); piano(v, 118.1, C.acqua); P.scatola(203.75, 137.7, [0, 1], 4.0, 1.3, 117.8, 119.12, C.granito, C.granitoSu); P.scatola(203.5, 138.25, [0, 1], 2.3, 0.8, 117.8, 120.0, C.granito, C.granitoSu); }
  for (const [x, y, z] of [[214.55, 147.0, 124.8], [214.2, 146.75, 124.35]]) P.cilindro(x, y, 0.07, zf - 0.1, z, C.chiaro, 6);
  const chioma = (x, y, w, h, k) => { const a = new THREE.IcosahedronGeometry(1, 1).toNonIndexed().attributes.position.array; for (let i = 0; i < a.length; i += 9) P.tri(...[0, 3, 6].map((q) => [x + a[i + q] * w, y + a[i + q + 1] * w, zf - 0.2 + h * (0.5 + a[i + q + 2] * 0.5)]), k); };
  for (const [x, y, w, h] of [[205.0, 112.2, 1.5, 2.4], [212.6, 118.4, 1.0, 1.7], [217.0, 127.0, 0.9, 1.6]]) chioma(x, y, w, h, C.cespuglio); chioma(284.2, 173.6, 2.9, 5.2, C.ulivo); chioma(285.8, 178.8, 2.3, 4.2, C.ulivo);
  // logo nel pavimento: l'unica scritta (come le insegne degli altri landmark)
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#9a5f52'; x.beginPath(); x.arc(128, 128, 126, 0, 7); x.fill(); x.fillStyle = '#f3e6d2'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = 'bold 40px Georgia, serif'; x.fillText('PRESIDENT', 128, 104, 222); x.fillText('HOTEL', 128, 156, 160);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const q = new THREE.PlaneGeometry(3.3, 3.3, 5, 5).rotateZ(228 * Math.PI / 180).translate(211.5, 141.0, 0), a = q.attributes.position; for (let i = 0; i < a.count; i++) a.setZ(i, rampa(a.getX(i), a.getY(i)) + 0.12); q.computeVertexNormals(); q.computeBoundingSphere();
    extra.push(new THREE.Mesh(q, new THREE.MeshLambertMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }))); }

  const gr = new THREE.Group(); gr.name = 'landmark-hotel_president'; const m = new THREE.Mesh(P.geometria(), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); m.name = 'president-gioco'; gr.add(m, ...extra); gr.position.z = dz; return gr;
}
