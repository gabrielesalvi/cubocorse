// 27-11 (Gabriele: «quando un muro e un tecpro sono contigui il muro sporge leggermente verso la pista rispetto al
// tecpro, creando un angolino infame in cui è molto facile incastrarsi. Vorrei che fosse il contrario»).
// Il muro sta centrato sulla linea (faccia 12,5 cm davanti), TecPro e gomme avevano la faccia SULLA linea: la testa
// del muro sporgeva di 12,5 cm. Ora TecPro e gomme stanno AVANTI m davanti alla linea (12,5 cm davanti al muro) e,
// ai capi che toccano un muro, rientrano in RACCORDO m fino a stare a filo della faccia del muro (AVANTI_CAPO):
// niente scalino né andando dal TecPro al muro né dal muro al TecPro (con il solo spostamento la testa del TecPro
// fermava chi arrivava lungo il muro: 16 prove su 19).
// Un solo posto per la fisica (guida/src/sim/pista.js) e per il disegno (linee.js: viewer, editor, guida).
export const AVANTI = 0.25, AVANTI_CAPO = 0.125, RACCORDO = 2.5, DENTINO = 1.0;
const TIPI = new Set(['assorbitore', 'pneumatici']), MURI = new Set(['barriera', 'varco']);

function distLinea(p, P) {
  let b = Infinity;
  for (let k = 0; k + 1 < P.length; k++) {
    const a = P[k], c = P[k + 1], ex = c[0] - a[0], ey = c[1] - a[1], L2 = ex * ex + ey * ey || 1;
    let t = ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    b = Math.min(b, Math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t));
  }
  return b;
}

/** Prepara una funzione che, per una linea di TecPro o gomme, dà { punti, av } (av[k] = metri davanti alla linea nel
 *  punto k; punti con in più quelli dove finisce il raccordo). Per gli altri tipi: null. */
export function preparaAvanti(tutte) {
  const muri = [];
  for (const m of tutte || []) {
    if (!MURI.has(m.tipo) || !m.punti || m.punti.length < 2) continue;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const q of m.punti) { x0 = Math.min(x0, q[0]); y0 = Math.min(y0, q[1]); x1 = Math.max(x1, q[0]); y1 = Math.max(y1, q[1]); }
    muri.push({ P: m.punti, x0, y0, x1, y1 });
  }
  const tocca = (e) => muri.some((m) => e[0] > m.x0 - 0.3 && e[0] < m.x1 + 0.3 && e[1] > m.y0 - 0.3 && e[1] < m.y1 + 0.3 && distLinea(e, m.P) < 0.3);
  return (l) => {
    if (!TIPI.has(l.tipo) || !l.punti || l.punti.length < 2) return null;
    let P0 = l.punti; const t0 = tocca(P0[0]), t1 = tocca(P0[P0.length - 1]);
    // 27-11 (punto 5, Sud ingresso box): un capo che finiva poco prima del muro viene collegato dalla ricostruzione con
    // un tratto corto, spesso di traverso (21 cm). Con quel dentino la testa del TecPro finiva davanti al muro e fermava
    // chi arrivava lungo il TecPro. Se l'ultimo tratto verso il muro è corto (< DENTINO m) e piega di più di 20°, il punto
    // prima si toglie: il TecPro va dritto fino al muro.
    const piega = (a, b, c) => { const ux = b[0] - a[0], uy = b[1] - a[1], vx = c[0] - b[0], vy = c[1] - b[1];
      return (ux * vx + uy * vy) / ((Math.hypot(ux, uy) * Math.hypot(vx, vy)) || 1) < Math.cos(20 * Math.PI / 180); };
    const corto = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]) < DENTINO;
    if (t1 && P0.length >= 3) { const m = P0.length; if (corto(P0[m - 2], P0[m - 1]) && piega(P0[m - 3], P0[m - 2], P0[m - 1])) P0 = [...P0.slice(0, m - 2), P0[m - 1]]; }
    if (t0 && P0.length >= 3) { if (corto(P0[0], P0[1]) && piega(P0[0], P0[1], P0[2])) P0 = [P0[0], ...P0.slice(2)]; }
    const n = P0.length;
    const S = [0]; for (let k = 1; k < n; k++) S.push(S[k - 1] + Math.hypot(P0[k][0] - P0[k - 1][0], P0[k][1] - P0[k - 1][1]));
    const Lt = S[n - 1];
    // punti dove finisce il raccordo (se un segmento li scavalca), con la quota interpolata se c'è
    const tagli = []; if (t0 && RACCORDO < Lt) tagli.push(RACCORDO); if (t1 && Lt - RACCORDO > 0) tagli.push(Lt - RACCORDO);
    const punti = [], ss = [];
    for (let k = 0; k < n; k++) {
      if (k > 0) for (const st of tagli) if (st > S[k - 1] + 0.05 && st < S[k] - 0.05) {
        const u = (st - S[k - 1]) / (S[k] - S[k - 1]), a = P0[k - 1], b = P0[k];
        const q = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; if (a.length > 2 && b.length > 2) q.push(a[2] + (b[2] - a[2]) * u);
        punti.push(q); ss.push(st);
      }
      punti.push(P0[k]); ss.push(S[k]);
    }
    const av = ss.map((s) => {
      const dc = Math.min(t0 ? s : Infinity, t1 ? Lt - s : Infinity);
      return dc >= RACCORDO ? AVANTI : AVANTI_CAPO + (AVANTI - AVANTI_CAPO) * (dc / RACCORDO);
    });
    return { punti, av };
  };
}
