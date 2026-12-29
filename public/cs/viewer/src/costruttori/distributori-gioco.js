// Distributori di Roncadelle in stile gioco (22-12-2026), dalle foto di Gabriele: Ronca (via Martiri 97: pensilina blu col bordo chiaro, un'isola
// con due erogatori e la cassa automatica, chiosco basso con la fascia blu) e Mella (statale 235: grande pensilina arancio col filo blu, quattro
// pilastri, due isole, chiosco e autolavaggio). Marchi inventati, nessun logo vero. Stessa firma di distributori.js: {gruppo, usate}.
// `chioschi` dice a landmark-su-misura.js quali edifici generici ridisegna.
import * as THREE from 'three';
import { rettangolo, pip } from './landmark.js';
import { Percorso, Cantiere, parete, testo, K, T } from './gioco-attrezzi.js';

export const chioschi = { 'osm-191813906': ['RLB-8a4bdcea'], 'osm-145123226': ['osm-179456543', 'RLB-85a646c1'] };
const cen = (R) => { let x = 0, y = 0; for (const p of R) { x += p[0]; y += p[1]; } return [x / R.length, y / R.length]; };
const C = { blu: K('#1f5fc0'), bluScuro: K('#1b3f86'), chiaro: K('#eceae4'), grigio: K('#c9cac6'), arancio: K('#ee7a34'), arancio2: K('#d9632a'), rosso: K('#d33a32'), luce: K('#fffbe8'), pompa: K('#f4f3ee'), porfido: K('#8f7f78'), cordolo: K('#cfc9bb'), serranda: K('#8f969b'), giallo: K('#f2c230') };

/** erogatore: corpo bianco col piede colorato, schermo e pistole sui due lati */
function erogatore(c, p, u, z, k) {
  const v = [-u[1], u[0]]; c.scatola(p[0], p[1], u, 1.15, 0.58, z, z + 0.85, k); c.scatola(p[0], p[1], u, 1.2, 0.62, z + 0.85, z + 1.75, C.pompa); c.scatola(p[0], p[1], u, 1.24, 0.66, z + 1.75, z + 1.9, k);
  for (const g of [-1, 1]) { const w = parete([p[0] - u[0] * 0.6 * g + v[0] * 0.31 * -g, p[1] - u[1] * 0.6 * g + v[1] * 0.31 * -g], [p[0] + u[0] * 0.6 * g + v[0] * 0.31 * -g, p[1] + u[1] * 0.6 * g + v[1] * 0.31 * -g]); c.rett(w, 0.6, 0.62, z + 1.25, z + 1.62, T.montante, 0.02); c.rett(w, 0.6, 0.5, z + 1.36, z + 1.52, K('#8fe0a2'), 0.035); for (const [s, q] of [[0.14, T.montante], [0.32, T.verde], [0.88, C.giallo], [1.06, T.montante]]) c.rett(w, s, 0.1, z + 0.55, z + 1.15, q, 0.06); }
}
function totem(c, p, u, z, alto, D, k, kp) {
  const w = 1.9, h = 2.5, Z = z + alto - h, per = (g) => parete([p[0] - u[0] * w / 2 * g, p[1] - u[1] * w / 2 * g], [p[0] + u[0] * w / 2 * g, p[1] + u[1] * w / 2 * g]); if (alto > 3) c.scatola(p[0], p[1], u, 0.28, 0.28, z - 0.3, Z, C.chiaro); c.scatola(p[0], p[1], u, w, 0.3, alto > 3 ? Z : z - 0.2, z + alto, C.chiaro);
  for (const g of [1, -1]) c.tela(per(g), w / 2, Z + 0.06, w - 0.14, h - 0.12, (x, W, H) => { x.fillStyle = k; x.fillRect(0, 0, W, H); testo(x, W, H * 0.24, D.nome.split(' ')[0], { y: 0.72, alto: 0.8 }); testo(x, W, H * 0.12, D.nome.split(' ').slice(1).join(' '), { y: 2.6, alto: 0.8 }); const n = D.prezzi.length; D.prezzi.forEach(([t, e], i) => { const y = H * (0.42 + i * 0.56 / n), q = H * 0.5 / n; x.fillStyle = kp; x.fillRect(W * 0.05, y, W * 0.9, q); testo(x, W, q, t, { y: (y + q / 2) / q, cx: 0.27, largo: 0.36, alto: 0.42 }); testo(x, W, q, e, { y: (y + q / 2) / q, cx: 0.7, largo: 0.44, alto: 0.72, colore: '#fff3c4' }); }); }, 0.16);
}

export function distributori(circuito, contesto, terreno, versioni = null) {
  const vietati = []; for (const V of Object.values(versioni || {})) for (const k of ['pista', 'fuga_asfalto', 'fuga_erba', 'fuga_ghiaia']) for (const p of V.livelli?.[k]?.poligoni || []) vietati.push(p.anello);
  const libero = (q, m = 1) => ![[0, 0], [m, 0], [-m, 0], [0, m], [0, -m]].some(([a, b]) => vietati.some((A) => pip(q[0] + a, q[1] + b, A)));
  const G = new THREE.Group(); G.name = 'distributori'; const usate = new Set();
  for (const D of circuito.distributori || []) {
    const pens = (contesto.pensiline || []).find((p) => p.id === D.pensilina); if (!pens) continue;
    const r = rettangolo(pens.anello), c0 = cen(pens.anello), vicino = (p) => { const q = cen(p.anello); return Math.hypot(q[0] - c0[0], q[1] - c0[1]) < Math.max(r.L, r.W) / 2 + 3; }, parti = (contesto.pensiline || []).filter((p) => p === pens || (p.uso !== 'tettoia' && vicino(p))); parti.forEach((p) => usate.add(p));
    const mella = !!D.negozio, c = new Cantiere(terreno, 'distributore-' + D.pensilina, c0, 0), zt = pens.base - terreno.z(...c0), ed = (id) => contesto.edifici.find((e) => String(e.id).startsWith(id));
    const Q = (s, t) => [r.c[0] + r.u[0] * s + r.v[0] * t, r.c[1] + r.u[1] * s + r.v[1] * t], l = r.L / 2, w = r.W / 2, sm = mella ? 0.7 : 0.02, O = [Q(-l + sm, -w), Q(l - sm, -w), Q(l, -w + sm), Q(l, w - sm), Q(l - sm, w), Q(-l + sm, w), Q(-l, w - sm), Q(-l, -w + sm)], per = new Percorso(O, -1, true);
    // pensilina: bordo a due fasce (Mella: arancio sopra il filo blu; Ronca: blu sopra il bordo chiaro), sotto chiaro con le luci
    const z1 = zt + (mella ? 0.42 : 0.3), z2 = zt + (mella ? 1.2 : 1.05); c.fascia(per, zt, z1, mella ? C.blu : C.chiaro); c.fascia(per, z1, z2, mella ? C.arancio : C.blu, 0, per.len, mella ? 0.1 : 0); if (mella) { c.orizz(per, 0, per.len, 0, 0.1, z1, C.arancio2); c.orizz(per, 0, per.len, 0, 0.1, z2, C.arancio); } c.piano(O, z2 - (mella ? 0 : 0.1), C.grigio); c.piano(O, zt, C.chiaro);
    for (let s = -l + 2; s < l - 1; s += 3) for (let t = -w + 1.8; t < w - 1; t += 2.8) { const q = Q(s, t); c.scatola(q[0], q[1], r.u, 1.1, 0.5, zt - 0.05, zt - 0.02, C.luce); }
    for (const i of [0, 4, 2, 6]) { const p = per, m = (p.s[i] + p.s[i + 1]) / 2, len = p.s[i + 1] - p.s[i]; c.insegna(p, m, z1 + 0.1, Math.min(len * 0.6, 5.6), z2 - z1 - 0.18, D.nome, { alto: 0.8, off: mella ? 0.12 : 0.02 }); }
    const isola = (p, len) => { c.scatola(p[0], p[1], r.u, len, 1.25, -0.4, 0.16, C.cordolo); }, colonna = (p, q = 0.42) => { c.scatola(p[0], p[1], r.u, q, q, -0.3, zt, C.chiaro); if (mella) { c.scatola(p[0], p[1], r.u, q + 0.06, q + 0.06, 1.7, 2.9, C.bluScuro); c.scatola(p[0] - r.v[0] * 0.35, p[1] - r.v[1] * 0.35, r.u, 0.24, 0.16, 0.6, 1.15, C.rosso); } };
    if (mella) {
      for (const t of [-2.2, 2.2]) { isola(Q(0, t), 11.4); for (const s of [-4.3, 4.3]) colonna(Q(s, t)); for (const s of [-2.0, 1.9]) erogatore(c, Q(s, t), r.u, 0.16, C.blu); const k = Q(5.3, t); c.P.cilindro(k[0], k[1], 0.12, 0.1, 0.95, C.rosso, 6); }
    } else {
      const P = parti.filter((p) => p.elemento === 'pilastro').map((p) => cen(p.anello)), m = P.length > 1 ? [(P[0][0] + P[1][0]) / 2, (P[0][1] + P[1][1]) / 2] : c0, d = P.length > 1 ? Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]) : 4, u = P.length > 1 ? [(P[1][0] - P[0][0]) / d, (P[1][1] - P[0][1]) / d] : r.u;
      const v = [-u[1], u[0]], lim = (g) => { let a = d / 2 + 1.7; while (a > d / 2 - 0.35 && ![-0.7, 0, 0.7].every((b) => libero([m[0] + u[0] * g * a + v[0] * b, m[1] + u[1] * g * a + v[1] * b], 0.05))) a -= 0.1; return a; }, la = lim(-1), lb = lim(1);   // l'isola si accorcia se finirebbe su una via di fuga
      c.scatola(m[0] + u[0] * (lb - la) / 2, m[1] + u[1] * (lb - la) / 2, u, la + lb, 1.3, -0.4, 0.16, C.cordolo); for (const p of P) c.scatola(p[0], p[1], u, 0.34, 0.34, -0.3, zt, C.chiaro); for (const s of [-1.05, 1.0]) erogatore(c, [m[0] + u[0] * s, m[1] + u[1] * s], u, 0.16, C.blu);
      const e = lb >= la ? 1 : -1, g = [m[0] + u[0] * e * (d / 2 + 0.85), m[1] + u[1] * e * (d / 2 + 0.85)]; if (Math.max(la, lb) > d / 2 + 1.2) c.scatola(g[0], g[1], u, 0.7, 0.6, 0.16, 2.0, C.chiaro), c.scatola(g[0], g[1], u, 0.5, 0.64, 1.35, 1.7, T.vetro), c.scatola(g[0], g[1], u, 0.3, 0.66, 0.95, 1.1, T.acciaio);
    }
    // chiosco
    const dir0 = (() => { let b = null; for (const p of circuito.asse.punti) { const d = Math.hypot(p[0] - c0[0], p[1] - c0[1]); if (!b || d < b.d) b = { d, p }; } return [(b.p[0] - c0[0]) / (b.d || 1), (b.p[1] - c0[1]) / (b.d || 1)]; })();
    const ch = ed(mella ? 'RLB-85a646c1' : 'RLB-8a4bdcea');
    if (ch) {
      let R = ch.anello.map((p) => [p[0], p[1]]); if (R[0][0] === R[R.length - 1][0] && R[0][1] === R[R.length - 1][1]) R = R.slice(0, -1); const ar = R.reduce((s, p, i) => { const q = R[(i + 1) % R.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0); if (ar > 0) R.reverse(); const pc = new Percorso(R, 1, true), g = c.suolo(...cen(R)), h = 2.75;       // R in senso orario: esterno a sinistra
      c.fascia(pc, g - 0.5, g + h, C.serranda); c.fascia(pc, g - 0.5, g + 0.15, C.cordolo, 0, pc.len, 0.04); for (let s = 0.2; s < pc.len; s += 0.34) c.fascia(pc, g + 0.15, g + h, T.acciaio, s, s + 0.07, 0.03); c.sporto(pc, 0, pc.len, g + h, g + h + 0.16, 0.42, C.chiaro); c.sporto(pc, 0, pc.len, g + h + 0.16, g + h + 0.62, 0.42, mella ? C.arancio : C.blu); c.piano(R, g + h + 0.5, C.grigio);
      let best = 0, bv = -9; pc.n.forEach((n, i) => { const v = n[0] * dir0[0] + n[1] * dir0[1] + (pc.s[i + 1] - pc.s[i]) * 0.05; if (v > bv) { bv = v; best = i; } }); const a = pc.s[best], b = pc.s[best + 1], m = (a + b) / 2; c.vetrata(pc, m - 0.8, m + 0.8, g + 0.05, g + 2.2, 2, { off: 0.08 }); c.fascia(pc, g + 0.1, g + h, C.chiaro, a, a + 0.7, 0.06); c.insegna(pc, m, g + h + 0.2, Math.min(2.6, b - a - 0.2), 0.38, mella ? 'MELLA' : 'RONCA', { off: 0.44, alto: 0.85 });
    }
    // Mella: tenda del bar e autolavaggio, con la parete blu e il telaio chiaro
    if (mella && ed('osm-179456543')) {
      const L = parete([859.6, 628.0], [851.6, 622.7]), g = c.suolo(855, 625), n = L.len, dentro = parete([851.6, 622.7], [859.6, 628.0]);
      for (const p of [L, dentro]) c.fascia(p, g - 0.3, g + 3.0, C.bluScuro, 0, n, p === L ? 0.0 : 0.02); for (const p of [dentro, L]) c.tela(p, n / 2, g + 0.5, 5.4, 2.0, (x, W, H) => { x.fillStyle = '#274f9c'; x.fillRect(0, 0, W, H); x.fillStyle = '#5b8fd6'; for (let i = 0; i < 22; i++) { x.beginPath(); x.arc(W * ((i * 0.37) % 1), H * ((i * 0.61) % 1), H * (0.03 + 0.05 * ((i * 7) % 5) / 5), 0, 7); x.fill(); } testo(x, W, H * 0.5, 'LAVAGGIO', { y: 0.75, colore: '#f4e04a', alto: 0.85 }); testo(x, W, H * 0.3, 'SELF H24', { y: 2.45, alto: 0.7 }); }, 0.05);
      for (const s of [0, n / 2, n]) for (const o of [0.1, 3.6]) { const p = dentro.at(s, o); c.scatola(p[0], p[1], dentro.t(), 0.16, 0.16, g - 0.3, g + 3.2, C.chiaro); } for (const o of [0.1, 3.6]) c.sporto(dentro, 0, n, g + 3.2, g + 3.36, o + 0.08, C.chiaro, { o0: o - 0.08 }); for (const s of [0, n / 2, n]) c.P.tubo([...dentro.at(s, 0.1), g + 3.28], [...dentro.at(s, 3.6), g + 3.28], 0.14, C.chiaro);
      const k = dentro.at(n - 0.6, 4.3); c.scatola(k[0], k[1], dentro.t(), 0.6, 0.45, g - 0.2, g + 1.7, C.rosso); const te = [[862.2, 623.3], [858.8, 623.5], [859.0, 626.3], [862.4, 626.0]], gg = c.suolo(860.5, 624.8); c.falda([te[0], te[1], te[2], te[3]], gg + 2.5, 0.25, C.giallo, 0.08, C.arancio); for (const p of [te[1], te[2]]) c.P.cilindro(p[0], p[1], 0.06, gg - 0.2, gg + 2.5, C.chiaro, 6);
    }
    // totem dei prezzi: Mella alto sul palo, Ronca basso accanto al chiosco; arretra finché è fuori da pista e vie di fuga
    const lato = r.u, m1 = Math.max(r.L, r.W) / 2; let tp = mella ? [c0[0] + dir0[0] * (m1 + 0.5) + lato[0] * (l + 6), c0[1] + dir0[1] * (m1 + 0.5) + lato[1] * (l + 6)] : (ch ? (() => { const q = cen(ch.anello); return [q[0] + dir0[0] * 3.6, q[1] + dir0[1] * 3.6]; })() : [c0[0] + dir0[0] * (m1 + 1), c0[1] + dir0[1] * (m1 + 1)]);
    for (let k = 0; k < 40 && !libero(tp, 1.4); k++) tp = [tp[0] - dir0[0] * 0.4, tp[1] - dir0[1] * 0.4];
    if (libero(tp, 0.6)) totem(c, tp, mella ? [dir0[0], dir0[1]] : [-dir0[1], dir0[0]], c.suolo(...tp), mella ? 6.6 : 2.6, D, '#1f56b0', mella ? '#e2662b' : '#16202c');
    const g = c.fine(); g.name = 'distributore-' + D.pensilina; g.traverse((m) => { if (m.isMesh) m.userData.pick = () => ({ livello: 'Distributore', elemento: D.nome + ' (marchio inventato)' }); }); G.add(g);
  }
  return { gruppo: G, usate };
}
