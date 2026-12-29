// A building from a «recipe» (viewer/RICETTA.md), made again from photos.
import * as THREE from 'three';
import earcut from './vendor/earcut/src/earcut.js';
import { edgeOf, obox, quad, tri } from './gen-mesh.js';
import { drawGallery } from './gen-openings.js';
import { pitchedRoof } from './gen-roofs.js';

// La ricetta (viewer/ricetta.md) descrive l'edificio come pila di corpi: ogni corpo è la pianta (rilievo DBT o cerchio di
// pari area) scalata attorno al baricentro, fra due quote espresse in frazioni dell'altezza totale. Così si fanno torri,
// serbatoi a fungo, rastremature, attici arretrati, basamenti più larghi. In più: scanalature e costoloni verticali,
// finestre per piano, portico al piano terra (pilastri o archi), fasce, tetto (piano, falde, cono, cupola).
const hexN = (c, d) => (c == null || c === '' ? d : new THREE.Color(c).getHex());
function centroide(r) {
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], k = p[0] * q[1] - q[0] * p[1]; a += k; cx += (p[0] + q[0]) * k; cy += (p[1] + q[1]) * k; }
  return a ? [cx / (3 * a), cy / (3 * a), Math.abs(a / 2)] : [r[0][0], r[0][1], 0];
}
/** rientra i lati segnati di d metri (anello antiorario): intersezione delle rette spostate (pianta del portico) */
function rientra(r, dLato) {
  const n = r.length, L = r.map((p, i) => { const q = r[(i + 1) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return { p, q, nx: -(q[1] - p[1]) / l, ny: (q[0] - p[0]) / l, d: dLato[i] || 0 }; });
  return r.map((_, i) => {
    const A = L[(i - 1 + n) % n], B = L[i];
    const a1 = [A.p[0] + A.nx * A.d, A.p[1] + A.ny * A.d], a2 = [A.q[0] + A.nx * A.d, A.q[1] + A.ny * A.d];
    const b1 = [B.p[0] + B.nx * B.d, B.p[1] + B.ny * B.d], b2 = [B.q[0] + B.nx * B.d, B.q[1] + B.ny * B.d];
    const dx1 = a2[0] - a1[0], dy1 = a2[1] - a1[1], dx2 = b2[0] - b1[0], dy2 = b2[1] - b1[1], den = dx1 * dy2 - dy1 * dx2;
    if (Math.abs(den) < 1e-6) return b1;
    const t = ((b1[0] - a1[0]) * dy2 - (b1[1] - a1[1]) * dx2) / den;
    return [a1[0] + dx1 * t, a1[1] + dy1 * t];
  });
}
export function buildRicetta(v, vid, opz, out, sk, R) {
  if (R.nascondi) return { stile: 'ricetta', piani: 1, muro: hexN(R.colore_facciata, 0xd8d0c0) };   // monumento: solo i pezzi liberi
  const z0 = v.z - opz.zref, H = Math.max(2, +R.altezza_m || v.h), top = z0 + H;
  const bottom = v.sospeso ? z0 : Math.min(z0, v.zmin - opz.zref) - 0.5;
  const zf = (f) => z0 + Math.max(0, Math.min(1, +f)) * H;
  let base = v.anelli[0];
  const [cx, cy, area] = centroide(base);
  if (R.forma_pianta === 'cerchio') {
    const rr = Math.sqrt(area / Math.PI), n = 40;
    base = Array.from({ length: n }, (_, k) => [cx + rr * Math.cos(k / n * 2 * Math.PI), cy + rr * Math.sin(k / n * 2 * Math.PI)]);
  } else if (R.forma_pianta === 'rettangolo') {
    // rettangolo minimo allineato al lato più lungo
    let best = 0, bl = 0; base.forEach((p, i) => { const q = base[(i + 1) % base.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l > bl) { bl = l; best = i; } });
    const p = base[best], q = base[(best + 1) % base.length], ux = (q[0] - p[0]) / bl, uy = (q[1] - p[1]) / bl;
    let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const r of base) { const a = (r[0] - cx) * ux + (r[1] - cy) * uy, b = -(r[0] - cx) * uy + (r[1] - cy) * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    base = [[a0, b0], [a1, b0], [a1, b1], [a0, b1]].map(([a, b]) => [cx + a * ux - b * uy, cy + a * uy + b * ux]);
  }
  const scala = (r, k) => r.map((p) => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k]);
  const muroDef = hexN(R.colore_facciata, 0xd8d0c0);
  const corpi = (R.corpi && R.corpi.length ? R.corpi : [{ da: 0, a: 1 }]).map((c) => ({ ...c, da: +c.da || 0, a: c.a == null ? 1 : +c.a, scala_da: c.scala_da == null ? 1 : +c.scala_da, scala_a: c.scala_a == null ? (c.scala_da == null ? 1 : +c.scala_da) : +c.scala_a })).sort((p, q) => p.da - q.da);
  // portico: lati (indici della pianta) rientrati al piano terra
  const PO = R.portico && R.portico.lati && R.portico.lati !== 'nessuno' ? R.portico : null;
  const hPort = PO ? Math.min(H * 0.5, +PO.altezza_m || 3.6) : 0;
  let latiPort = [];
  if (PO) latiPort = base.map((_, i) => PO.lati === 'tutti' || (Array.isArray(PO.lati) ? PO.lati.includes(i) : (R.forma_pianta === 'impronta' || !R.forma_pianta) && v.lati[i]?.[1] && !v.lati[i]?.[0]));
  // --- pareti di ogni corpo (loft della pianta scalata), con coordinate di facciata per lo shader
  const pareti = (rA, rB, za, zb, col, perLato = null) => {          // perLato: { lato: colour } (a wall's own plaster)
    let u = 0;
    for (let i = 0; i < rA.length; i++) {
      const a0 = rA[i], b0 = rA[(i + 1) % rA.length], a1 = rB[i], b1 = rB[(i + 1) % rB.length], L = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]);
      const cl = perLato?.[i] ? hexN(perLato[i], col) : col;
      quad(out.muri, [a0[0], za, -a0[1]], [b0[0], za, -b0[1]], [b1[0], zb, -b1[1]], [a1[0], zb, -a1[1]], cl, vid, [[u, za - z0], [u + L, za - z0], [u + L, zb - z0], [u, zb - z0]]);
      u += L;
    }
  };
  const anello = (rOut, rIn, z, col, giu) => {           // corona orizzontale fra due anelli (rIn può essere null = pieno)
    const flat = [], holes = [];
    rOut.forEach((p) => flat.push(p[0], p[1]));
    if (rIn) { holes.push(rOut.length); rIn.forEach((p) => flat.push(p[0], p[1])); }
    const idx = earcut(flat, holes);
    for (let i = 0; i < idx.length; i += 3) {
      const P = (j) => [flat[idx[j] * 2], z, -flat[idx[j] * 2 + 1]];
      if (giu) tri(out.tettiPiani, P(i), P(i + 1), P(i + 2), col, vid); else tri(out.tettiPiani, P(i), P(i + 2), P(i + 1), col, vid);
    }
  };
  // facciate lette dalla foto: elementi messi dove stanno (frazioni di larghezza da sinistra, di altezza dal piede)
  const FAC = (Array.isArray(R.facciate) ? R.facciate : R.facciata ? [R.facciata] : []).filter((f) => f && Number.isInteger(+f.lato) && +f.lato < base.length && Array.isArray(f.elementi));
  const latiFoto = new Set(FAC.map((f) => +f.lato));
  let prevTop = null, prevK = 1;
  corpi.forEach((c, ci) => {
    const col = hexN(c.colore, muroDef);
    let za = ci === 0 ? bottom : zf(c.da), zb = zf(c.a);
    if (zb - za < 0.05) return;
    const rA = scala(base, c.scala_da), rB = scala(base, c.scala_a);
    if (ci === 0 && PO && hPort > 0) {
      // piano terra rientrato sotto il portico, poi il resto del corpo sulla pianta piena
      const kP = c.scala_da + (c.scala_a - c.scala_da) * Math.min(1, hPort / Math.max(0.1, zb - zf(c.da)));
      const dep = Math.max(1, +PO.profondita_m || 2.5);
      const rI = rientra(rA, latiPort.map((x) => (x ? dep : 0)));
      pareti(rI, rI, za, z0 + hPort, col, R.colori_muri);
      anello(scala(base, kP), rI, z0 + hPort, hexN(PO.colore, 0xe6dfd0), true);     // soffitto del portico (visto da sotto)
      pareti(scala(base, kP), rB, z0 + hPort, zb, col, R.colori_muri);
      // pilastri (o archi) lungo i lati del portico
      const campata = Math.max(2, +PO.campata_m || 3.6), colP = hexN(PO.colore, col);
      rA.forEach((p, i) => {
        if (!latiPort[i]) return;
        const q = rA[(i + 1) % rA.length], E = edgeOf(p, q), n = Math.max(1, Math.round(E.L / campata)), st = E.L / n;
        for (let k = 0; k <= n; k++) obox(out.finiture, E, k * st - 0.25, k * st + 0.25, z0, z0 + hPort, -0.5, 0, colP, vid);
        if (PO.archi) for (let k = 0; k < n; k++) {
          const t0 = k * st + 0.25, t1 = (k + 1) * st - 0.25, rr = (t1 - t0) / 2, zc = z0 + hPort - Math.min(rr, hPort * 0.35) - 0.3;
          for (let j = 0; j < 8; j++) {                    // arco a tutto sesto fatto a conci, sopra: muro pieno fino al solaio
            const a0 = Math.PI * j / 8, a1 = Math.PI * (j + 1) / 8, x0 = t0 + rr - Math.cos(a0) * rr, x1 = t0 + rr - Math.cos(a1) * rr;
            const h0 = zc + Math.sin(a0) * Math.min(rr, hPort * 0.35), h1 = zc + Math.sin(a1) * Math.min(rr, hPort * 0.35);
            obox(out.finiture, E, Math.min(x0, x1), Math.max(x0, x1), Math.min(h0, h1), z0 + hPort, -0.5, -0.02, colP, vid);
          }
        } else obox(out.finiture, E, 0, E.L, z0 + hPort - 0.45, z0 + hPort, -0.5, 0, colP, vid);   // architrave
      });
    } else pareti(rA, rB, za, zb, col, ci === 0 ? R.colori_muri : null);
    // gradino di pianta fra un corpo e il successivo (es. fondo del serbatoio, terrazzo di un attico arretrato)
    if (prevTop && Math.abs(prevK - c.scala_da) > 0.01) {
      if (c.scala_da > prevK) anello(rA, prevTop, za, col, true); else anello(prevTop, rA, za, hexN(R.tetto?.colore, 0x9a968e), false);
    }
    // scanalature (verticali rientranti, scure) e costoloni (sporgenti) distribuiti sul perimetro
    const per = (n, fn) => {
      if (!(n > 0)) return;
      const tot = rB.reduce((s2, p, i) => s2 + Math.hypot(rB[(i + 1) % rB.length][0] - p[0], rB[(i + 1) % rB.length][1] - p[1]), 0);
      for (let k = 0; k < n; k++) {
        let d = tot * (k + 0.5) / n;
        for (let i = 0; i < rA.length; i++) {
          const pA = rA[i], qA = rA[(i + 1) % rA.length], pB = rB[i], qB = rB[(i + 1) % rB.length];
          const LB = Math.hypot(qB[0] - pB[0], qB[1] - pB[1]);
          if (d <= LB) { fn(pA, qA, pB, qB, d / LB); break; }
          d -= LB;
        }
      }
    };
    const fasciaV = (pA, qA, pB, qB, t, w, sp, colS, f0, f1) => {      // striscia verticale lungo il corpo (anche inclinato)
      const za2 = zf(c.da + (c.a - c.da) * f0), zb2 = zf(c.da + (c.a - c.da) * f1);
      const P = (p, q, s2) => [p[0] + (q[0] - p[0]) * s2, p[1] + (q[1] - p[1]) * s2];
      const LA = Math.hypot(qA[0] - pA[0], qA[1] - pA[1]) || 1, LB = Math.hypot(qB[0] - pB[0], qB[1] - pB[1]) || 1;
      const nA = [(qA[1] - pA[1]) / LA * sp, -(qA[0] - pA[0]) / LA * sp], nB = [(qB[1] - pB[1]) / LB * sp, -(qB[0] - pB[0]) / LB * sp];
      const lerpZ = (f) => [P(pA, qA, t), P(pB, qB, t), f];
      const A0 = P(pA, qA, Math.max(0, t - w / 2 / LA)), A1 = P(pA, qA, Math.min(1, t + w / 2 / LA)), B0 = P(pB, qB, Math.max(0, t - w / 2 / LB)), B1 = P(pB, qB, Math.min(1, t + w / 2 / LB));
      const f0z = (f) => za2 + (zb2 - za2) * f;
      void lerpZ;
      const lerpP = (A, B, f) => [A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f];
      const g0 = (c.a - c.da) ? f0 : 0, g1 = (c.a - c.da) ? f1 : 1;
      const a = lerpP(A0, B0, g0), b = lerpP(A1, B1, g0), cc = lerpP(A1, B1, g1), d = lerpP(A0, B0, g1);
      const nn = [lerpP(nA, nB, g0), lerpP(nA, nB, g1)];
      quad(out.finiture, [a[0] + nn[0][0], f0z(0), -(a[1] + nn[0][1])], [b[0] + nn[0][0], f0z(0), -(b[1] + nn[0][1])], [cc[0] + nn[1][0], f0z(1), -(cc[1] + nn[1][1])], [d[0] + nn[1][0], f0z(1), -(d[1] + nn[1][1])], colS, vid);
    };
    per(c.scanalature, (pA, qA, pB, qB, t) => fasciaV(pA, qA, pB, qB, t, +c.larghezza_scanalature || 0.28, 0.015, new THREE.Color(col).multiplyScalar(0.62).getHex(), c.scanalature_da ?? 0.04, c.scanalature_a ?? 0.96));
    per(c.costoloni, (pA, qA, pB, qB, t) => fasciaV(pA, qA, pB, qB, t, 0.12, 0.03, new THREE.Color(col).multiplyScalar(1.12).getHex(), 0, 1));
    // finestre del corpo: file per piano su ogni lato abbastanza lungo (solo corpi verticali)
    const F = c.finestre;
    if (F && (F.piani || 0) > 0 && Math.abs(c.scala_a - c.scala_da) < 0.02) {
      const za2 = Math.max(zf(c.da), ci === 0 && PO ? z0 + hPort : z0), zb2 = zb, np = F.piani, hp = (zb2 - za2) / np;
      const w = +F.larghezza || 1.2, h = Math.min(+F.altezza || 1.5, hp * 0.7), passo = Math.max(w + 0.6, +F.passo_m || 3.2);
      const pers = F.persiane ? hexN(F.persiane, null) : null, tel = hexN(F.telaio, 0xe8e4da), daP = F.dal_piano || 0;
      rB.forEach((p, i) => {
        const q = rB[(i + 1) % rB.length], E = edgeOf(p, q);
        if (E.L < w + 0.8 || (v.lati[i]?.[0] && R.forma_pianta !== 'cerchio') || latiFoto.has(i)) return;
        const n = Math.max(1, Math.floor(E.L / passo)), st = E.L / n;
        for (let f = daP; f < np; f++) for (let k = 0; k < n; k++) {
          if (F.ogni_quanti_lati && i % F.ogni_quanti_lati) continue;
          const tm = st * (k + 0.5), zs = za2 + f * hp + (hp - h) * 0.55;
          out.vetri.add(E, tm - w / 2, tm + w / 2, zs, zs + h, -0.02, 0.02, 0x3b4852);
          out.telai.add(E, tm - w / 2 - 0.06, tm + w / 2 + 0.06, zs + h, zs + h + 0.08, 0, 0.05, tel);
          out.telai.add(E, tm - w / 2 - 0.06, tm + w / 2 + 0.06, zs - 0.06, zs, 0, 0.1, tel);
          if (F.forma === 'arco') obox(out.finiture, E, tm - w / 2, tm + w / 2, zs + h, zs + h + w / 2, 0, 0.03, tel, vid);
          if (pers) { out.persiane.add(E, tm - w, tm - w / 2, zs, zs + h, 0.02, 0.06, pers); out.persiane.add(E, tm + w / 2, tm + w, zs, zs + h, 0.02, 0.06, pers); }
        }
      });
    }
    // piano terra con vetrine (negozi) sul primo corpo
    if (ci === 0 && R.piano_terra?.vetrine) {
      rB.forEach((p, i) => {
        if ((!v.lati[i]?.[1] && R.piano_terra.vetrine !== 'tutti') || latiFoto.has(i)) return;
        const q = rB[(i + 1) % rB.length], E = edgeOf(p, q); if (E.L < 3) return;
        const n = Math.max(1, Math.floor(E.L / 4.5)), st = E.L / n;
        for (let k = 0; k < n; k++) { const tm = st * (k + 0.5); out.vetrine.add(E, tm - st / 2 + 0.4, tm + st / 2 - 0.4, z0 + 0.1, z0 + Math.min(3, (hPort || 3.6) - 0.4), 0, 0.03, 0x24303a); }
      });
    }
    prevTop = rB; prevK = c.scala_a;
  });
  for (const fac of FAC) {
    const i = +fac.lato, c0 = corpi[0], r0 = scala(base, c0.scala_da), E = edgeOf(r0[i], r0[(i + 1) % r0.length]);
    const Hf = H * (+fac.altezza_rel || 1);                       // la foto inquadra il muro fino alla gronda
    const X = (f) => Math.max(0, Math.min(1, +f)) * E.L, Z = (f) => z0 + Math.max(0, Math.min(1, +f)) * Hf;
    for (const e of fac.elementi) {
      if (e.galleria) { drawGallery(out, E, e.galleria, z0, vid, v); continue; }     // an element of the gallery (casa.js)
      const t0 = X(Math.min(e.x0, e.x1)), t1 = X(Math.max(e.x0, e.x1)), za = Z(Math.min(e.y0, e.y1)), zb = Z(Math.max(e.y0, e.y1));
      if (t1 - t0 < 0.15 || zb - za < 0.15) continue;
      const col = (d) => hexN(e.colore, d), tel = hexN(e.telaio, 0xe8e4da);
      switch (e.tipo) {
        case 'finestra': case 'portafinestra': {
          out.vetri.add(E, t0, t1, za, zb, -0.02, 0.02, 0x3b4852);
          out.telai.add(E, t0 - 0.06, t1 + 0.06, zb, zb + 0.08, 0, 0.05, tel);
          out.telai.add(E, t0 - 0.06, t1 + 0.06, za - 0.06, za, 0, e.tipo === 'finestra' ? 0.1 : 0.04, tel);
          out.telai.add(E, t0 - 0.05, t0, za, zb, 0, 0.04, tel); out.telai.add(E, t1, t1 + 0.05, za, zb, 0, 0.04, tel);
          if (t1 - t0 > 0.9) out.telai.add(E, (t0 + t1) / 2 - 0.025, (t0 + t1) / 2 + 0.025, za, zb, 0, 0.03, tel);
          if (e.forma === 'arco') obox(out.finiture, E, t0, t1, zb, zb + (t1 - t0) / 2, 0, 0.03, tel, vid);
          if (e.persiane) { const pc = hexN(e.persiane, 0x4c6b45), w = (t1 - t0) / 2; out.persiane.add(E, t0 - w, t0, za, zb, 0.02, 0.06, pc); out.persiane.add(E, t1, t1 + w, za, zb, 0.02, 0.06, pc); }
          break;
        }
        case 'porta': case 'portone': case 'garage': {
          const d = e.tipo === 'garage' ? 0x8a8c8c : e.tipo === 'portone' ? 0x4a3322 : 0x5a3b26;
          out.persiane.add(E, t0, t1, za, zb, -0.1, 0.01, col(d));
          out.telai.add(E, t0 - 0.12, t1 + 0.12, zb, zb + 0.12, 0, 0.06, hexN(e.cornice, 0xe0d8c8));
          out.telai.add(E, t0 - 0.12, t0, za, zb, 0, 0.06, hexN(e.cornice, 0xe0d8c8)); out.telai.add(E, t1, t1 + 0.12, za, zb, 0, 0.06, hexN(e.cornice, 0xe0d8c8));
          if (e.forma === 'arco') obox(out.finiture, E, t0, t1, zb, zb + (t1 - t0) / 2, -0.05, 0.02, col(d), vid);
          break;
        }
        case 'vetrina':
          out.vetrine.add(E, t0, t1, za, zb, -0.03, 0.03, 0x24303a);
          out.telai.add(E, t0 - 0.06, t1 + 0.06, zb, zb + 0.1, 0, 0.06, hexN(e.telaio, 0x2f3236));
          break;
        case 'insegna':
          obox(out.finiture, E, t0, t1, za, zb, 0, 0.08, col(0x2c4f7a), vid);
          break;
        case 'balcone': {
          const pr = Math.max(0.6, Math.min(2, +e.profondita_m || 1.1)), rc = hexN(e.ringhiera, 0x2e2f30);
          obox(out.finiture, E, t0, t1, za - 0.16, za, 0, pr, col(0xd9d2c4), vid);              // soletta
          if (e.parapetto === 'muro') { obox(out.finiture, E, t0, t1, za, za + 1, pr - 0.12, pr, col(0xd9d2c4), vid); break; }
          out.telai.add(E, t0, t1, za + 0.98, za + 1.04, pr - 0.05, pr, rc);                     // corrimano
          for (let t = t0 + 0.06; t < t1; t += 0.14) out.telai.add(E, t - 0.012, t + 0.012, za, za + 0.98, pr - 0.04, pr - 0.016, rc);
          for (const tt of [t0 + 0.02, t1 - 0.02]) for (let o = 0.08; o < pr; o += 0.14) out.telai.add(E, tt - 0.012, tt + 0.012, za, za + 0.98, o - 0.012, o + 0.012, rc);   // fianchi
          out.telai.add(E, t0, t0 + 0.04, za + 0.98, za + 1.04, 0, pr, rc); out.telai.add(E, t1 - 0.04, t1, za + 0.98, za + 1.04, 0, pr, rc);
          break;
        }
        case 'arco': case 'passaggio':                    // androne / passo carraio: fornice scuro nel muro, arco sopra
          obox(out.finiture, E, t0, t1, za, zb, -0.9, -0.88, 0x2b2a28, vid);
          obox(out.finiture, E, t0 - 0.3, t0, za, zb, -0.9, 0.04, col(0xd8d0c0), vid); obox(out.finiture, E, t1, t1 + 0.3, za, zb, -0.9, 0.04, col(0xd8d0c0), vid);
          break;
        case 'cornice': case 'fascia':
          obox(out.finiture, E, t0, t1, za, zb, 0, +e.sporgenza_m || 0.12, col(0xe9e1cf), vid);
          break;
        case 'zoccolo':
          obox(out.finiture, E, t0, t1, za, zb, 0, 0.04, col(0x8c867c), vid);
          break;
      }
    }
  }
  // fasce orizzontali (marcapiani, cornicioni, bordo del serbatoio)
  for (const fa of R.fasce || []) {
    const k = (() => { const c = corpi.find((c2) => fa.a >= c2.da && fa.a <= c2.a) || corpi[corpi.length - 1]; const t = (fa.a - c.da) / Math.max(1e-6, c.a - c.da); return c.scala_da + (c.scala_a - c.scala_da) * t; })();
    const r = scala(base, k), zc = zf(fa.a), hh = +fa.altezza_m || 0.3, sp = +fa.sporgenza_m || 0.15;
    r.forEach((p, i) => { const E = edgeOf(p, r[(i + 1) % r.length]); obox(out.finiture, E, -sp, E.L + sp, zc - hh, zc, 0, sp, hexN(fa.colore, 0xe9e1cf), vid); });
  }
  // tetto sull'ultimo corpo
  const T = R.tetto || { tipo: 'piano' }, kTop = corpi[corpi.length - 1].scala_a, rTop = scala(base, kTop), colT = hexN(T.colore, T.tipo === 'falde' ? 0xa8552f : 0x9a968e);
  const pend = +T.pendenza || 0.4;
  if (T.tipo === 'falde' && sk && R.forma_pianta !== 'cerchio' && R.forma_pianta !== 'rettangolo') {
    const sk2 = { vertices: sk.vertices.map((q) => [cx + (q[0] - cx) * kTop, cy + (q[1] - cy) * kTop, q[2] * kTop]), polygons: sk.polygons };
    pitchedRoof(out.tetti, sk2, top, pend, colT, vid, null, H);
  } else if (T.tipo === 'cono' || T.tipo === 'cupola' || (T.tipo === 'falde')) {
    // cono/piramide verso il baricentro; cupola = anelli su un quarto di cerchio
    const rMax = Math.max(...rTop.map((p) => Math.hypot(p[0] - cx, p[1] - cy)));
    const hT = T.tipo === 'cupola' ? rMax * (+T.altezza_rel || 1) : rMax * pend;
    const nR = T.tipo === 'cupola' ? 8 : 1;
    let prev = rTop, zp = top;
    for (let j = 1; j <= nR; j++) {
      const f = j / nR, kk = T.tipo === 'cupola' ? Math.cos(f * Math.PI / 2) : 0, zz = top + (T.tipo === 'cupola' ? Math.sin(f * Math.PI / 2) : 1) * hT;
      const ring = rTop.map((p) => [cx + (p[0] - cx) * kk, cy + (p[1] - cy) * kk]);
      for (let i = 0; i < ring.length; i++) {
        const a0 = prev[i], b0 = prev[(i + 1) % ring.length], a1 = ring[i], b1 = ring[(i + 1) % ring.length];
        quad(out.tetti, [a0[0], zp, -a0[1]], [b0[0], zp, -b0[1]], [b1[0], zz, -b1[1]], [a1[0], zz, -a1[1]], colT, vid);
      }
      prev = ring; zp = zz;
    }
  } else if (T.tipo !== 'nessuno') {
    anello(rTop, null, top + 0.02, colT, false);
    if (T.parapetto_m) rTop.forEach((p, i) => { const E = edgeOf(p, rTop[(i + 1) % rTop.length]); obox(out.finiture, E, 0, E.L, top, top + +T.parapetto_m, -0.25, 0, hexN(T.colore_parapetto, muroDef), vid); });
  }
  // costoloni radiali sotto un corpo che si allarga (nervature del serbatoio): sporgono dalla superficie inclinata
  return { stile: 'ricetta', piani: R.piani || (corpi.find((c) => c.finestre)?.finestre?.piani ?? 1), muro: muroDef };
}
