// «Pezzi liberi» di una ricetta: geometria composta da primitive, senza incasellare l'edificio in una categoria.
// Servono per tutto ciò che non è una finestra/porta/balcone standard: lesene, cornici e modanature, timpani, nicchie,
// colonne, balaustre, pinnacoli, statue, croci, lanterne, cuspidi, obelischi, fontane, monumenti interi.
// Formato in viewer/RICETTA.md («pezzi»). Ogni pezzo ha:
//   forma   blocco | nicchia | timpano | cornice | colonna | tornito | prisma | cupola | sfera | statua | croce
//   su      {lato: i}  → sul muro i del volume: x, x0..x1 = frazioni della larghezza da sinistra guardando da fuori,
//                        y, y0..y1 = frazioni dell'altezza del muro (0 piede, 1 gronda), profondità in metri verso fuori
//           "pianta"   → in metri attorno a ricetta.origine_pezzi [x, y, z] (x verso est, y verso nord, z dal piede)
//   colore, materiale (intonaco, pietra, marmo, mattoni, metallo, bronzo, rame, legno, vetro, coppi, ferro)
//   ripeti {n, passo} (frazioni sul muro, metri in pianta, direzione_gradi in pianta), simmetrico (sul muro: anche
//   la copia specchiata rispetto al centro del muro)
// Tutto in metri veri: l'altezza del muro è quella misurata (DBT), la larghezza è il lato della pianta.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const MAT = {   // roughness, metalness
  intonaco: [0.92, 0], pietra: [0.85, 0], marmo: [0.35, 0], mattoni: [0.95, 0], metallo: [0.35, 0.8], bronzo: [0.4, 0.85],
  rame: [0.45, 0.7], ferro: [0.55, 0.7], legno: [0.75, 0], vetro: [0.08, 0.3], coppi: [0.85, 0], oro: [0.25, 1],
};
const num = (x, d, lo = -1e4, hi = 1e4) => { const v = +x; return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : d; };
const col = (c, d) => { try { return new THREE.Color(typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c) ? c : d); } catch (e) { return new THREE.Color(d); } };
const MAX_GEO = 6000;

/** buildPezzi([{v, vid, R}], opz) → THREE.Group (una mesh per materiale), o null se non c'è niente */
export function buildPezzi(lista, opz) {
  const perMat = {}, extra = [];
  let n = 0;
  for (const { v, vid, R } of lista) {
    for (const p of R.pezzi || []) {
      if (n > MAX_GEO) break;
      if (p && p.forma === 'ritaglio') { try { const m = ritaglio(p, v, R, opz); if (m) extra.push(m); } catch (e) { console.warn('ritaglio non disegnabile', p, e); } continue; }
      let geos;
      try { geos = pezzo(p, v, R, opz); } catch (e) { console.warn('pezzo non disegnabile', p, e); continue; }
      const c = col(p.colore, '#d9d2c3'), m = MAT[p.materiale] ? p.materiale : 'intonaco';
      for (const g0 of geos) {
        const cc = g0.userData.scuro ? (p.colore_fondo ? col(p.colore_fondo, '#555') : c.clone().multiplyScalar(g0.userData.scuro)) : c;
        let g = g0.index ? g0.toNonIndexed() : g0;
        if (g !== g0) g0.dispose();
        for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
        if (!g.attributes.normal) g.computeVertexNormals();
        const N = g.attributes.position.count;
        const ca = new Float32Array(N * 3); for (let i = 0; i < N; i++) { ca[i * 3] = cc.r; ca[i * 3 + 1] = cc.g; ca[i * 3 + 2] = cc.b; }
        g.setAttribute('color', new THREE.Float32BufferAttribute(ca, 3));
        g.setAttribute('vid', new THREE.Float32BufferAttribute(new Float32Array(N).fill(vid), 1));
        (perMat[m] ||= []).push(g); n++;
      }
    }
  }
  if (!n && !extra.length) return null;
  const G = new THREE.Group();
  for (const m of extra) G.add(m);
  for (const [m, gs] of Object.entries(perMat)) {
    const g = mergeGeometries(gs, false); gs.forEach((x) => x.dispose());
    if (!g) continue;
    const [r, me] = MAT[m];
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: r, metalness: me, side: THREE.DoubleSide, ...(m === 'vetro' ? { transparent: true, opacity: 0.55 } : {}) }));
    mesh.castShadow = mesh.receiveShadow = true; mesh.userData.pick = true; mesh.userData.pezzi = true;
    G.add(mesh);
  }
  return G;
}

// ------------------------------------------------------------------ ritagli di foto incollati sul muro
// Per tutto quello che non si prevede (scritte, insegne, targhe, stemmi, bandiere, murales…): il pezzo di foto stesso,
// su un piano parallelo al muro (o poco davanti, «sporge_m»), nelle sue misure vere.
const _tex = {};
function texMat(url) {
  if (!_tex[url]) {
    const t = new THREE.TextureLoader().load(url, () => { const f = window.__draw || window.__redraw; if (f) f(); });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    _tex[url] = new THREE.MeshStandardMaterial({ map: t, roughness: 0.8, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
  }
  return _tex[url];
}
function ritaglio(p, v, R, opz) {
  if (!p.img || !(p.su && Number.isInteger(+p.su.lato) && +p.su.lato < v.anelli[0].length)) return null;
  const W = muro(v, R, +p.su.lato, opz);
  const u0 = num(p.x0, 0, -0.5, 1.5) * W.L, u1 = num(p.x1, 1, -0.5, 1.5) * W.L, v0 = num(p.y0, 0, -0.2, 3) * W.H, v1 = num(p.y1, 1, -0.2, 3) * W.H;
  if (u1 - u0 < 0.05 || v1 - v0 < 0.05) return null;
  const g = new THREE.PlaneGeometry(u1 - u0, v1 - v0);
  g.translate((u0 + u1) / 2, (v0 + v1) / 2, num(p.sporge_m, 0.04, 0, 3));
  g.applyMatrix4(W.M);
  const m = new THREE.Mesh(g, texMat(p.img)); m.receiveShadow = true; m.castShadow = num(p.sporge_m, 0.04, 0, 3) > 0.2;
  return m;
}

// ------------------------------------------------------------------ sistemi di riferimento
function muro(v, R, lato, opz) {
  const r = v.anelli[0], a = r[lato], b = r[(lato + 1) % r.length];
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, dx = (b[0] - a[0]) / L, dy = (b[1] - a[1]) / L;
  const H = Math.max(1, +R.altezza_m || v.h), z0 = v.z - opz.zref;
  // base: X lungo il muro (da sinistra guardando da fuori = dal vertice «lato»), Y in alto, Z verso fuori
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(dx, 0, -dy), new THREE.Vector3(0, 1, 0), new THREE.Vector3(dy, 0, dx));
  M.setPosition(a[0], z0, -a[1]);
  return { M, L, H };
}
function pianta(v, R, opz) {
  const o = Array.isArray(R.origine_pezzi) ? R.origine_pezzi : null;
  const ox = o ? +o[0] : centro(v.anelli[0])[0], oy = o ? +o[1] : centro(v.anelli[0])[1], oz = o ? +o[2] : v.z;
  return new THREE.Matrix4().makeTranslation(ox, oz - opz.zref, -oy);
}
function centro(r) { let x = 0, y = 0; for (const p of r) { x += p[0]; y += p[1]; } return [x / r.length, y / r.length]; }
// in pianta: (x est, y nord, z su) → three (x, z, -y)
const P3 = (x, y, z) => new THREE.Vector3(x, z, -y);

// ------------------------------------------------------------------ un pezzo (con ripetizioni e simmetria)
function pezzo(p, v, R, opz) {
  const out = [];
  const sulMuro = p.su && typeof p.su === 'object' && Number.isInteger(+p.su.lato) && +p.su.lato >= 0 && +p.su.lato < v.anelli[0].length;
  const rip = p.ripeti && typeof p.ripeti === 'object' ? { n: Math.round(num(p.ripeti.n, 1, 1, 60)), passo: num(p.ripeti.passo, 0) } : { n: 1, passo: 0 };
  if (sulMuro) {
    const W = muro(v, R, +p.su.lato, opz);
    const copie = [];
    for (let k = 0; k < rip.n; k++) copie.push(k * rip.passo);
    for (const dxf of copie) {
      for (const spec of p.simmetrico ? [false, true] : [false]) {
        if (spec && Math.abs(spostaX(p, dxf, false).xm - 0.5) < 0.01) continue;    // al centro: niente doppione
        const q = spostaX(p, dxf, spec);
        for (const g of formaMuro(q, W)) { g.applyMatrix4(W.M); out.push(g); }
      }
    }
  } else {
    const M0 = pianta(v, R, opz), dir = num(p.ripeti?.direzione_gradi, 0) * Math.PI / 180;
    for (let k = 0; k < rip.n; k++) {
      const q = { ...p, x: num(p.x, 0) + Math.cos(dir) * rip.passo * k, y: num(p.y, 0) + Math.sin(dir) * rip.passo * k };
      for (const g of formaPianta(q)) { g.applyMatrix4(M0); out.push(g); }
    }
  }
  return out;
}
function spostaX(p, d, spec) {
  const f = (x) => (x == null ? x : spec ? 1 - (num(x, 0) + d) : num(x, 0) + d);
  const q = { ...p };
  if (p.x != null) q.x = f(p.x);
  if (p.x0 != null || p.x1 != null) { const a = f(p.x0 ?? 0), b = f(p.x1 ?? 1); q.x0 = Math.min(a, b); q.x1 = Math.max(a, b); }
  q.xm = p.x != null ? q.x : ((q.x0 ?? 0) + (q.x1 ?? 1)) / 2;
  return q;
}

// ------------------------------------------------------------------ forme sul muro (coordinate: u lungo, v su, w fuori)
function box(u0, u1, v0, v1, w0, w1) {
  const g = new THREE.BoxGeometry(Math.max(0.01, Math.abs(u1 - u0)), Math.max(0.01, Math.abs(v1 - v0)), Math.max(0.005, Math.abs(w1 - w0)));
  g.translate((u0 + u1) / 2, (v0 + v1) / 2, (w0 + w1) / 2);
  return g;
}
function formaMuro(p, W) {
  const U = (f) => num(f, 0, -0.5, 1.5) * W.L, V = (f) => num(f, 0, -0.2, 3) * W.H;
  const u0 = U(p.x0 ?? (p.x != null ? p.x : 0)), u1 = U(p.x1 ?? (p.x != null ? p.x : 1)), v0 = V(p.y0 ?? (p.y ?? 0)), v1 = V(p.y1 ?? (p.y ?? 1));
  const sp = num(p.sporge_m, 0.15, -3, 6), da = num(p.da_m, 0, -3, 6);
  switch (p.forma) {
    case 'blocco': return [box(u0, u1, v0, v1, da, da + sp)];
    case 'nicchia': {
      // rientranza: fondo scuro appena davanti al muro + cornice in rilievo (il muro non si buca)
      const pr = num(p.profondita_m, 0.4, 0.05, 3), cm = num(p.cornice_m, 0.12, 0, 1);
      const g = [];
      const arco = !!p.arco, r = (u1 - u0) / 2, vt = arco ? v1 - r : v1;
      const sh = new THREE.Shape(); sh.moveTo(u0, v0); sh.lineTo(u1, v0); sh.lineTo(u1, vt);
      if (arco) sh.absarc((u0 + u1) / 2, vt, r, 0, Math.PI, false); else sh.lineTo(u0, vt);
      sh.closePath();
      const f = new THREE.ShapeGeometry(sh, 12); f.translate(0, 0, 0.012); f.userData.scuro = 0.45 + 0.1 * Math.min(1, pr); g.push(f);
      if (cm > 0) {   // cornice: due stipiti, soglia, e architrave o arco a conci
        g.push(box(u0 - cm, u0, v0, vt, 0, cm * 0.8), box(u1, u1 + cm, v0, vt, 0, cm * 0.8), box(u0 - cm, u1 + cm, v0 - cm, v0, 0, cm));
        if (arco) for (let j = 0; j < 10; j++) {
          const a0 = Math.PI * j / 10, a1 = Math.PI * (j + 1) / 10, cx = (u0 + u1) / 2;
          const s = new THREE.Shape(); s.moveTo(cx + Math.cos(a0) * r, vt + Math.sin(a0) * r); s.lineTo(cx + Math.cos(a0) * (r + cm), vt + Math.sin(a0) * (r + cm));
          s.lineTo(cx + Math.cos(a1) * (r + cm), vt + Math.sin(a1) * (r + cm)); s.lineTo(cx + Math.cos(a1) * r, vt + Math.sin(a1) * r); s.closePath();
          g.push(new THREE.ExtrudeGeometry(s, { depth: cm * 0.8, bevelEnabled: false }));
        } else g.push(box(u0 - cm, u1 + cm, v1, v1 + cm, 0, cm));
      }
      return g;
    }
    case 'timpano': {
      const cm = num(p.cornice_m, 0.25, 0, 2), curvo = p.tipo === 'curvo', apex = Math.max(v0 + 0.2, v1);
      const tri = (a, b, ya, yb) => { const s = new THREE.Shape(); s.moveTo(a, ya); s.lineTo(b, ya); if (curvo) s.quadraticCurveTo((a + b) / 2, yb + (yb - ya), a, ya); else { s.lineTo((a + b) / 2, yb); s.closePath(); } return s; };
      const g = [];
      const fondo = new THREE.ExtrudeGeometry(tri(u0 + cm, u1 - cm, v0 + cm * 0.6, apex - cm * 0.8), { depth: Math.max(0.02, sp * 0.4), bevelEnabled: false, curveSegments: 16 });
      g.push(fondo);
      if (cm > 0) {   // cornice: triangolo pieno con il triangolo interno come buco
        const o = tri(u0, u1, v0, apex), h = tri(u0 + cm, u1 - cm, v0 + cm * 0.6, apex - cm * 0.8);
        o.holes.push(new THREE.Path(h.getPoints(16).reverse()));
        g.push(new THREE.ExtrudeGeometry(o, { depth: Math.max(0.03, sp), bevelEnabled: false, curveSegments: 16 }));
      }
      return g;
    }
    case 'cornice': {
      // modanatura orizzontale: y = quota del suo BORDO SUPERIORE (1 = gronda); profilo dal basso [[sporgenza, altezza], ...]
      const prof = Array.isArray(p.profilo) && p.profilo.length ? p.profilo.slice(0, 12) : [[0.08, 0.12], [0.18, 0.1], [0.3, 0.18], [0.36, 0.06]];
      const g = []; let z = V(p.y ?? 1) - prof.reduce((s, q) => s + num(q[1], 0.1, 0.01, 2), 0);
      for (const q of prof) { const s = num(q[0], 0.1, 0, 3), h = num(q[1], 0.1, 0.01, 2); g.push(box(u0 - s, u1 + s, z, z + h, da, da + s)); z += h; }
      return g;
    }
    case 'colonna': {
      const d = num(p.diametro_m, 0.6, 0.05, 6), um = (u0 + u1) / 2, w = da + num(p.sporge_m, d / 2, -3, 6);
      return colonna(d, v0, v1, p).map((g) => g.translate(um, 0, w));
    }
    case 'tornito': case 'statua': case 'croce': case 'sfera': case 'prisma': case 'cupola': {
      // forme «di pianta» appoggiate su un punto del muro (pinnacolo sulla facciata, statua nella nicchia, croce sul timpano)
      const um = (u0 + u1) / 2, w = da + num(p.sporge_m, 0, -3, 6);
      const q = { ...p, x: 0, y: 0, z: 0 };
      return formaPianta(q).map((g) => g.applyMatrix4(new THREE.Matrix4().makeTranslation(um, v0, w)));
    }
    default: return [];
  }
}

// ------------------------------------------------------------------ forme in pianta (metri: x est, y nord, z su)
function formaPianta(p) {
  const x = num(p.x, 0), y = num(p.y, 0), z = num(p.z ?? p.z0, 0, -200, 400);
  const rot = num(p.rotazione_gradi, 0) * Math.PI / 180;
  const T = (g) => { g.rotateY(rot); g.translate(x, z, -y); return g; };
  switch (p.forma) {
    case 'blocco': {
      const l = num(p.larghezza_m, 1, 0.01, 300), pr = num(p.profondita_m, l, 0.01, 300), h = num(p.altezza_m, num(p.z1, z + 1) - z, 0.01, 400);
      return [T(box(-l / 2, l / 2, 0, h, -pr / 2, pr / 2))];
    }
    case 'colonna': return colonna(num(p.diametro_m, 0.6, 0.05, 6), 0, num(p.altezza_m, num(p.z1, z + 4) - z, 0.1, 200), p).map(T);
    case 'falda': {
      // lastra inclinata (tetti a capanna e a una falda, abbaini, tende, pensiline, pannelli): bordo basso sul lato +z locale
      // (dopo la rotazione: verso fuori), sale verso -z con la pendenza; z = quota del bordo basso
      const l = num(p.larghezza_m, 4, 0.05, 300), pr = num(p.profondita_m, 3, 0.05, 300), pd = num(p.pendenza, 0.4, -3, 3), sp = num(p.spessore_m, 0.18, 0.01, 2);
      const g = box(-l / 2, l / 2, 0, sp, -pr / 2, pr / 2), P = g.attributes.position;
      for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + (pr / 2 - P.getZ(i)) * pd);
      g.computeVertexNormals();
      return [T(g)];
    }
    case 'tornito': {
      // profilo [[raggio, quota], ...] dal basso, in metri; «lati» 4 = pilastro quadro, 8 = ottagonale, default tondo
      const pr = (Array.isArray(p.profilo) ? p.profilo : [[0.3, 0], [0.3, 1]]).slice(0, 64).map((q) => new THREE.Vector2(num(q[0], 0.1, 0, 100), num(q[1], 0, -50, 300)));
      if (pr.length < 2) return [];
      const n = Math.round(num(p.lati, 24, 3, 64));
      const g = new THREE.LatheGeometry(pr, n, n <= 8 ? Math.PI / n : 0);
      return [T(g)];
    }
    case 'prisma': {
      // base: «punti» [[x, y], ...] in metri attorno a (x, y) oppure poligono regolare (lati, raggio_m);
      // sezioni [[quota, scala], ...]: 1 = come la base; [[0,1],[h,0]] = piramide/cuspide; [[0,1],[h,0.6]] = obelisco
      const base = Array.isArray(p.punti) && p.punti.length >= 3 ? p.punti.slice(0, 200).map((q) => [num(q[0], 0), num(q[1], 0)])
        : (() => { const n = Math.round(num(p.lati, 4, 3, 64)), r = num(p.raggio_m, 1, 0.01, 200); return Array.from({ length: n }, (_, k) => [r * Math.cos(k / n * 2 * Math.PI + Math.PI / n), r * Math.sin(k / n * 2 * Math.PI + Math.PI / n)]); })();
      const h = num(p.altezza_m, num(p.z1, z + 3) - z, 0.01, 400);
      const sez = Array.isArray(p.sezioni) && p.sezioni.length >= 2 ? p.sezioni.slice(0, 40).map((s) => [num(s[0], 0, -10, 400), num(s[1], 1, 0, 20)]) : [[0, 1], [h, num(p.scala_alto, 1, 0, 20)]];
      return [T(loft(base, sez))];
    }
    case 'cupola': {
      const r = num(p.raggio_m, 3, 0.05, 200), h = num(p.altezza_m, r, 0.05, 200), n = Math.round(num(p.lati, 32, 3, 64)), k = 10;
      const base = Array.from({ length: n }, (_, j) => [r * Math.cos(j / n * 2 * Math.PI + Math.PI / n), r * Math.sin(j / n * 2 * Math.PI + Math.PI / n)]);
      const sez = Array.from({ length: k + 1 }, (_, j) => { const a = j / k * Math.PI / 2; return [Math.sin(a) * h, Math.max(0.001, Math.cos(a))]; });
      return [T(loft(base, sez))];
    }
    case 'sfera': { const r = num(p.raggio_m, 0.5, 0.01, 100); const g = new THREE.SphereGeometry(r, 16, 12); g.translate(0, r, 0); return [T(g)]; }
    case 'croce': {
      const h = num(p.altezza_m, 2, 0.1, 50), l = num(p.larghezza_m, h * 0.6, 0.05, 50), s = num(p.spessore_m, h * 0.08, 0.01, 5);
      return [T(box(-s / 2, s / 2, 0, h, -s / 2, s / 2)), T(box(-l / 2, l / 2, h * 0.62, h * 0.62 + s, -s / 2, s / 2))];
    }
    case 'statua': {
      // figura stilizzata (sagoma di lato) su un piedistallo facoltativo: la posa vera la dice il nome
      const h = num(p.altezza_m, 1.8, 0.2, 60), ped = num(p.piedistallo_m, 0, 0, 30), g = [];
      if (ped > 0) g.push(T(box(-h * 0.22, h * 0.22, 0, ped, -h * 0.22, h * 0.22)));
      const s = h / 1.8, pr = [[0.0, 0], [0.2, 0], [0.24, 0.1], [0.2, 0.8], [0.22, 1.05], [0.25, 1.3], [0.2, 1.45], [0.07, 1.5], [0.06, 1.55], [0.11, 1.62], [0.11, 1.74], [0.05, 1.8], [0, 1.8]];
      const lt = new THREE.LatheGeometry(pr.map((q) => new THREE.Vector2(q[0] * s, q[1] * s + ped)), 12);
      lt.scale(1, 1, 0.7); g.push(T(lt));
      return g;
    }
    default: return [];
  }
}
function colonna(d, v0, v1, p) {
  const h = Math.max(0.1, v1 - v0), r = d / 2, rt = r * num(p.rastremazione, 0.88, 0.3, 1.2), g = [];
  const base = p.base !== false, cap = p.capitello !== false, hb = base ? Math.min(h * 0.08, d * 0.5) : 0, hc = cap ? Math.min(h * 0.1, d * 0.7) : 0;
  const n = p.lati ? Math.round(num(p.lati, 16, 3, 32)) : 16;
  const fusto = new THREE.CylinderGeometry(rt, r, h - hb - hc, n); fusto.translate(0, v0 + hb + (h - hb - hc) / 2, 0); g.push(fusto);
  if (base) g.push(box(-r * 1.3, r * 1.3, v0, v0 + hb, -r * 1.3, r * 1.3));
  if (cap) { g.push(box(-rt * 1.45, rt * 1.45, v1 - hc * 0.45, v1, -rt * 1.45, rt * 1.45)); const ec = new THREE.CylinderGeometry(rt * 1.35, rt, hc * 0.55, n); ec.translate(0, v1 - hc * 0.45 - hc * 0.275, 0); g.push(ec); }
  return g;
}
/** pianta (punti in metri, attorno all'origine) estrusa per sezioni [[quota, scala], ...] attorno al baricentro */
function loft(base, sez) {
  const [cx, cy] = centro(base);
  let a = 0; for (let i = 0; i < base.length; i++) { const p = base[i], q = base[(i + 1) % base.length]; a += p[0] * q[1] - q[0] * p[1]; }
  if (a < 0) base = base.slice().reverse();
  const anelli = sez.map(([z, k]) => base.map(([x, y]) => P3(cx + (x - cx) * k, cy + (y - cy) * k, z)));
  const pos = [];
  const t = (A, B, C) => pos.push(A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z);
  for (let s = 0; s + 1 < anelli.length; s++) {
    const A = anelli[s], B = anelli[s + 1];
    for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; t(A[i], A[j], B[j]); t(A[i], B[j], B[i]); }
  }
  const tri = THREE.ShapeUtils.triangulateShape(base.map(([x, y]) => new THREE.Vector2(x, y)), []);
  const capo = (R, su) => { for (const [i, j, k] of tri) su ? t(R[i], R[j], R[k]) : t(R[i], R[k], R[j]); };
  capo(anelli[0], false);
  if (sez[sez.length - 1][1] > 0.002) capo(anelli[anelli.length - 1], true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  return g;
}

/** «cornice tutto intorno» a un volume: la stessa modanatura su ogni lato libero (comodo per i cornicioni) */
export function espandiTuttoIntorno(R, v) {
  if (!Array.isArray(R.pezzi)) return R;
  const out = [];
  for (const p of R.pezzi) {
    if (p && p.forma === 'cornice' && p.tutto_intorno) {
      v.anelli[0].forEach((a, i) => { if (!(v.lati[i]?.[0])) out.push({ ...p, tutto_intorno: false, su: { lato: i }, x0: 0, x1: 1 }); });
    } else out.push(p);
  }
  return { ...R, pezzi: out };
}

/** sagoma al piano terra di un volume rifatto da ricetta (per gli urti della guida): la pianta (o il cerchio/rettangolo
 *  della ricetta) scalata come il primo corpo fino a 2,5 m da terra. Un volume «nascondi» non ha muri. */
export function anelliUrto(v, R) {
  if (R.nascondi) return [];
  let r = v.anelli[0];
  let a = 0, cx = 0, cy = 0;
  for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], k = p[0] * q[1] - q[0] * p[1]; a += k; cx += (p[0] + q[0]) * k; cy += (p[1] + q[1]) * k; }
  if (!a) return v.anelli;
  cx /= 3 * a; cy /= 3 * a;
  if (R.forma_pianta === 'cerchio') { const rr = Math.sqrt(Math.abs(a / 2) / Math.PI); r = Array.from({ length: 40 }, (_, k) => [cx + rr * Math.cos(k / 20 * Math.PI), cy + rr * Math.sin(k / 20 * Math.PI)]); }
  const corpi = (R.corpi || []).slice().sort((p, q) => (+p.da || 0) - (+q.da || 0));
  const c = corpi[0]; if (!c) return R.forma_pianta === 'cerchio' ? [r] : v.anelli;
  const H = Math.max(1, +R.altezza_m || v.h), sd = c.scala_da ?? 1, sa = c.scala_a ?? sd, f = Math.min(1, 2.5 / H / Math.max(0.01, (+c.a || 1) - (+c.da || 0)));
  const k = Math.max(sd, sd + (sa - sd) * f);
  if (Math.abs(k - 1) < 0.01 && R.forma_pianta !== 'cerchio') return v.anelli;
  return [r.map((p) => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k])];
}
