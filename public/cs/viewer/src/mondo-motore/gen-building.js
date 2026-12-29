// A building of the generator: from a volume of the map (real data and declared estimates) to walls, roof, openings. The same volume and the same
// seed give the same building: every part throws the same dice (R) in the same order.
import * as THREE from 'three';
import { STILI } from './catalogo/stili/stili.js';
import { crown } from './engine/high-rise.js';
import { shopPanel } from './engine/shopfronts.js';
import { surveyedWall } from './engine/surveyed-facades.js';
import { edgeOf, hex, newBuf, num, obox, pick, quad, r2, rng, tri } from './gen-mesh.js';
import { cartello, drawOpening, eaves, pannello, replayDescription, wallColour, withDescription } from './gen-openings.js';
import { distToBoundary, flatRoof, pitchedRoof, pointIn } from './gen-roofs.js';

// Windows by wall. The front of a house has one in every bay (3.2 m, the median of the fronts measured in the photos of the
// centre of Brescia); its other walls do not: a wall over a neighbour's roof is a party wall, blind; one on a courtyard
// has fewer and plainer windows, one above the other; a jog of a wall, a stair turret, a lantern on a roof have none or
// one. Drawn alike on every wall they were 144,000 in the old centre, 84,000 of them away from the street.
const REAR = { storico: .55, rurale: .55, dopoguerra: .8, contemporaneo: .8, servizi: .75 };      // part of the bays with windows on a courtyard
const JOG = 3.4, LOW = 4.2, TURRET = 25, STOREYS = 6.5;      // m, m, m², m
/** the bays (0 … n−1) of wall `ed` that have windows: an array of booleans, or null for all of them.
 *  edges: the walls of the volume; house: { stile, seed, area, z0, top } */
export function windowedBays(ed, n, edges, { stile, seed, area, z0, top }) {
  const share = REAR[stile]; if (!share) return null;
  const { E, cieco, strada } = ed, free = strada && cieco === null, none = () => Array(n).fill(false);
  if (free) {
    if (E.L >= JOG || !edges.some((o) => o !== ed && o.strada && o.cieco === null && o.E.L > Math.max(E.L, JOG))) return null;
    return none();
  }
  const random = rng((seed ^ Math.imul(ed.i + 1 + ed.ri * 977, 2654435761)) >>> 0);
  let part = share;
  if (cieco !== null && cieco - z0 > LOW) {              // over the roof of a real house, not of a garage or a porch
    if (top - cieco < STOREYS) return none();
    part *= .4;
  }
  if (area < TURRET) {                                   // one window, on its longest free wall
    const open = edges.filter((o) => o.cieco === null);
    if (open.some((o) => o.strada) || open.some((o) => o.E.L > E.L || (o.E.L === E.L && o.i < ed.i)) || cieco !== null) return none();
    return none().map((_, k) => k === n >> 1);
  }
  if (E.L < JOG) part *= .35;
  const out = none().map(() => random() < part);
  if (E.L >= 5 && cieco === null && !out.includes(true)) out[Math.floor(random() * n)] = true;
  return out;
}

/** style, size and colours of the building */
function character(v, opz, ov, CG) {
  const stile = ov.stile || (v.stazione ? 'stazione' : v.stile);
  const G = STILI[stile] || STILI.dopoguerra;
  const R = rng((v.seed ^ (opz.seed * 2654435761)) >>> 0);
  const cap = v.survey?.profile === 'high-rise' && !ov.tetto && !CG && crown(v.survey, v.anelli[0].flat());
  if (cap) v = {...v,h:v.h-cap.rise};
  const z0 = v.z - opz.zref, top = z0 + v.h;
  const piani = Math.max(1, ov.piani || (stile === v.stile ? v.piani : Math.max(1, 1 + Math.round((v.h - G.piano0) / G.piano))));
  let wallC = pick(R, G.muri);
  if (stile === 'dopoguerra' && R() < 0.15) wallC = G.mattoni;
  if (opz.palette === 'neutra') wallC = new THREE.Color(wallC).lerp(new THREE.Color(0xd8d4cc), 0.6).getHex();
  if (opz.palette === 'vivace') { const c = new THREE.Color(wallC); const h = {}; c.getHSL(h); c.setHSL(h.h, Math.min(1, h.s * 1.6), h.l * 0.95); wallC = c.getHex(); }
  if (v.survey?.colour) wallC = num(v.survey.colour);
  if (ov.colore) wallC = new THREE.Color(ov.colore).getHex();          // facciata rifatta a mano
  if (opz.lod === 0 && v.survey?.profile !== 'high-rise') wallC = 0xd9d6cf;
  let roofC = new THREE.Color(G.tetto).offsetHSL((R() - 0.5) * 0.04, -0.12 - R() * 0.12, (R() - 0.5) * 0.12).getHex();   // coppi: spenti e diversi da tetto a tetto
  const seen = v.tinta_tetto ? num(v.tinta_tetto) : null;               // its colour on the aerial photo (pipeline/roofs.py)
  if (seen !== null) roofC = seen;
  if (CG?.colori?.tetto || CG?.tetto?.colore) roofC = new THREE.Color(CG.tetto?.colore || CG.colori.tetto).getHex();
  // volume staccato da terra (sopra un portico o un altro volume): i muri partono dalla sua quota, non dal terreno
  const bottom = v.sospeso ? z0 : Math.min(z0, v.zmin - opz.zref) - 0.5;
  const tettoia = !!v.tettoia && opz.lod > 0;
  const foto = ov.facciate || {};
  const tetto = opz.lod === 0 ? 'piano' : (ov.tetto || v.tetto);
  const tower = v.survey?.profile === 'trio' || v.survey?.profile === 'crystal' || v.survey?.profile === 'landmark' || v.survey?.profile === 'high-rise';
  const parapetto = v.survey?.profile !== 'arcade' && !tower && tetto === 'piano' && opz.lod > 0 && v.h > 3.5 && !tettoia ? 0.6 : 0;
  // pilastri: tettoie (solo tetto, lati aperti) e volumi sospesi sopra un portico
  const zground = v.zmin - opz.zref;
  // Residential profiles use garage as a bay number. Only a parking deck has posts.
  const supported = Array.isArray(v.survey?.garage);
  return { v, stile, G, R, cap, z0, top, piani, wallC, roofC, seen, bottom, tettoia, foto, tetto, tower, parapetto, zground, supported };
}

/** the posts of a canopy, of a parking deck, of a volume over a porch */
function posts(H) {
  const { v, opz, out, z0, top, tettoia, zground, supported } = H;
  if (opz.lod > 0 && supported) {
    for (const [x,y,cap] of v.survey.garage) {
      const head = cap == null ? z0 : cap-opz.zref;
      const M = new THREE.Matrix4().makeScale(.55, head-zground+.3, .55);
      M.setPosition(x, (head+zground)/2-.15,-y);
      out.comignoli.m.push(M); out.comignoli.c.push(new THREE.Color(0xbab5a8));
    }
  } else if (opz.lod > 0 && !v.passaggio && (tettoia || (v.sospeso && z0 - zground > 2))) {
    const r0 = v.anelli[0], pil = tettoia ? top : z0;
    r0.forEach((p, i) => {
      const q = r0[(i + 1) % r0.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const n = Math.max(1, Math.round(L / 4.5));
      for (let k = 0; k < n; k++) {
        const t = k / n, x = p[0] + (q[0] - p[0]) * t, y = p[1] + (q[1] - p[1]) * t;
        const M = new THREE.Matrix4().makeScale(0.3, pil - zground + 0.3, 0.3); M.setPosition(x, (pil + zground) / 2 - 0.15, -y);
        out.comignoli.m.push(M); out.comignoli.c.push(new THREE.Color(tettoia ? 0x8a8378 : 0xd8d0c0));
      }
    });
  }
}

/** the walls, with the photo or the surveyed face of a side. Returns the walls left to the generator's openings */
function walls(H) {
  const { v, vid, opz, out, CG, z0, top, wallC, bottom, tettoia, foto, tower, parapetto } = H;
  // muri (con coordinate di facciata per lo shader: metri lungo il muro, metri sopra il piede)
  let u0 = 0;
  const edges = [];
  v.anelli.forEach((ring, ri) => ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    const E = edgeOf(a, b);
    if (!(E.L > 0.05)) return;
    const lato = ri === 0 ? v.lati[i] || [0, 0] : [0, 0];
    const zt = tettoia ? top - 0.35 : top + parapetto;
    const zb = tettoia ? top - 0.35 : bottom;           // tettoia: solo la fascia del tetto, sotto è aperta
    const zg = ri === 0 && v.zedge ? v.zedge[i] - opz.zref : z0;
    const F = ri === 0 && opz.lod > 0 && !tettoia ? foto[i] : null;
    const wc = CG ? wallColour(CG, ri, i, wallC) : wallC;
    if (F && F.img) {
      // facciata fotografata: la foto raddrizzata copre il muro dal terreno di quel lato alla gronda
      const zf0 = Math.max(z0, Math.min(zg, top - 1));
      if (zf0 > zb + 0.01) quad(out.muri, [a[0], zb, -a[1]], [b[0], zb, -b[1]], [b[0], zf0, -b[1]], [a[0], zf0, -a[1]], wc, vid, [[u0, zb - z0], [u0 + E.L, zb - z0], [u0 + E.L, zf0 - z0], [u0, zf0 - z0]]);
      (out.foto[F.img] ||= newBuf());
      const nx = E.nx * 0.03, ny = E.ny * 0.03;
      const P = [[a[0] + nx, zf0, -(a[1] + ny)], [b[0] + nx, zf0, -(b[1] + ny)], [b[0] + nx, zt, -(b[1] + ny)], [a[0] + nx, zt, -(a[1] + ny)]];
      quad(out.foto[F.img], ...P, 0xffffff, vid, [[0, 0], [1, 0], [1, 1], [0, 1]]);
    } else {
      const A0 = [a[0], zb, -a[1]], B0 = [b[0], zb, -b[1]], B1 = [b[0], zt, -b[1]], A1 = [a[0], zt, -a[1]];
      quad(out.muri, A0, B0, B1, A1, wc, vid, [[u0, zb - z0], [u0 + E.L, zb - z0], [u0 + E.L, zt - z0], [u0, zt - z0]]);
    }
    u0 += E.L;
    if (F && F.img) return;                              // niente finestre procedurali sopra la foto
    // A manually described wall supersedes the profile for that face alone.
    if (v.survey && ri === 0 && (opz.lod >= 2 || (tower && opz.lod === 1)) && !tettoia && !v.passaggio &&
        !CG?.facciate?.some(f => !f.anello && +f.lato === i) &&
        surveyedWall({ v, E, i, out, vid, z:z0, obox, quad, pannello, cartello, lod:opz.lod })) return;
    edges.push({ E, cieco: lato[0] ? lato[0] - opz.zref : null, strada: !!lato[1], ri, zg, i });
  }));
  return edges;
}

function roof(H) {
  const { v, vid, opz, out, sk, CG, trace, stile, G, R, cap, z0, top, piani, wallC, roofC, seen, bottom, tettoia, tetto, supported, edges } = H;
  if (cap) cap.emit(top+cap.rise, (a,b,c)=>tri(out.tettiPiani,a,b,c,cap.colour,vid));
  else if (tetto === 'falde' && sk) pitchedRoof(out.tetti, sk, top, v.pendenza, roofC, vid, R, v.h);
  else if (tetto !== 'pezzi') flatRoof(out.tettiPiani, v.anelli, top + 0.05, seen !== null ? roofC : opz.lod === 0 ? 0xbdbab3 : tettoia ? 0x7d7a74 : 0x9a968e, vid);
  if (CG) eaves(out, v, CG, top, vid);
  if (trace) trace.info = { stile, piani, G, z0, top, muro: wallC, tetto: roofC, forma: tetto, edges, tettoia };
  // A surveyed street portal spans between its adjoining walls. Keep
  // columns, doors and balconies out of the lane and finish the soffit.
  if (v.passaggio || supported) flatRoof(out.tettiPiani, v.anelli, bottom, 0x918a7f, vid);
}

/** cornice, string course, plinth, parapet */
function trims(H) {
  const { v, vid, out, stile, G, z0, top, piani, bottom, tetto, parapetto, edges, floorZ } = H;
  for (const { E, cieco } of edges) {
    if (G.cornicione && v.h > 4 && tetto === 'falde') obox(out.finiture, E, -0.2, E.L + 0.2, top - 0.3, top, 0, 0.24, 0xe9e1cf, vid);
    if (G.marcapiano && piani > 1 && !cieco) obox(out.finiture, E, 0, E.L, floorZ(1) - 0.18, floorZ(1), 0, 0.06, 0xefe7d6, vid);
    if (G.zoccolo && v.h > 3) obox(out.finiture, E, 0, E.L, bottom, z0 + (stile === 'storico' ? 0.9 : 0.5), 0, 0.03, G.zoccolo, vid);
    if (parapetto) obox(out.finiture, E, 0, E.L, top + parapetto - 0.08, top + parapetto + 0.04, -0.15, 0.05, 0xc9c6c0, vid);
  }
}

/** typical shops (negozi.js, from the OSM places in the building): each on the street wall nearest to its point */
function shopsByWall(H) {
  const { v, edges } = H;
  const negoziLato = new Map();
  const surveyedShop = v.survey?.profile === 'brescia-shop' || (v.survey?.profile === 'brescia-centre' && v.survey.shop);
  for (const a of surveyedShop ? [] : v.attivita || []) {
    let best = null, bd = Infinity;
    for (const ed of edges) {
      const { E } = ed; if (E.L < 3 || ed.cieco !== null) continue;
      const t = Math.max(0, Math.min(E.L, (a.p[0] - E.ax) * E.dx + (a.p[1] - E.ay) * E.dy));
      const d = Math.hypot(a.p[0] - (E.ax + E.dx * t), a.p[1] - (E.ay + E.dy * t)) - (ed.strada ? 3 : 0);
      if (d < bd) { bd = d; best = [ed, t]; }
    }
    if (!best) continue;
    const [ed, t] = best, L = best[0].E.L, w = Math.min(L - 0.6, Math.max(3.2, Math.min(7.5, L * 0.6)));
    let t0 = Math.max(0.3, Math.min(L - 0.3 - w, t - w / 2));
    const usati = negoziLato.get(ed) || [];
    if (usati.some(([u0, u1]) => t0 < u1 && t0 + w > u0)) continue;    // one shop per stretch
    usati.push([t0, t0 + w, a]); negoziLato.set(ed, usati);
  }
  return negoziLato;
}

/** a shed: ribbon windows and gates */
function shedOpenings(H, W) {
  const { v, G, z0, top, apri } = H;
  const { ed, margin, step, nb, front } = W;
  const { E, cieco } = W.ed;
  for (let k = 0; k < nb; k++) {
    const tm = margin + step * (k + 0.5), w = Math.min(step - 0.8, G.fin[0]);
    if (cieco !== null && top - 1.4 < cieco) continue;
    apri(ed, { k: 'scatola', tipo: 'finestra', inst: 'vetri', t0: tm - w / 2, t1: tm + w / 2, z0: top - 2.2, z1: top - 1.0, w0: 0, w1: 0.04, col: 0x2a3640, piano: 0 });
    if (front && k % 3 === 1 && v.h > 4.5) apri(ed, { k: 'scatola', tipo: 'portone', inst: 'porte', t0: tm - 2, t1: tm + 2, z0, z1: z0 + Math.min(4.2, v.h - 1), w0: 0, w1: 0.05, col: 0x7d858b, piano: 0 });
  }
}

/** a church: few tall windows */
function churchOpenings(H, W) {
  const { v, z0, doorDone, apri } = H;
  const { ed, margin, step, nb, front } = W;
  const { E, cieco } = W.ed;
  for (let k = 0; k < nb; k++) {
    const tm = margin + step * (k + 0.5);
    if (v.h > 6 && (cieco === null || cieco < z0 + 3)) apri(ed, { k: 'scatola', tipo: 'finestra', inst: 'vetri', t0: tm - 0.6, t1: tm + 0.6, z0: z0 + 3, z1: z0 + Math.min(v.h - 1.5, 7), w0: 0, w1: 0.04, col: 0x2b2f38, piano: 0 });
  }
  if (front && !doorDone.v) { doorDone.v = true; const tm = E.L / 2; apri(ed, { k: 'scatola', tipo: 'portone', inst: 'porte', t0: tm - 1.1, t1: tm + 1.1, z0, z1: z0 + 3.6, w0: 0, w1: 0.08, col: 0x4a3324, piano: 0 }); }
}

/** what a bay of the ground floor has instead of a window: a door, a shop window, a garage, nothing. False: a window (after the garage too) */
function groundFloor(H, W, { k, f, tm, zf, hf }) {
  const { v, vid, out, ov, CG, stile, G, R, z0, doorDone, apri, entrance } = H;
  const { ed, step, front, residential, doorBay } = W;
  const { E, cieco } = ed;
  const isDoor = k === doorBay;
  const shop = front && (v.negozi > 0 || G.vetrine || ov.categoria) && !isDoor && (G.vetrine || ov.categoria || R() < 0.7);
  if (cieco !== null && cieco > zf + 2.2) return true;
  if (isDoor) {
    doorDone.v = true;
    const dw = stile === 'storico' ? 1.4 : 1.1, dh = Math.min(hf - 0.5, stile === 'storico' ? 2.9 : 2.3);
    // Editing a window replays the description. Keep the entrance
    // accessories with the actual ground-floor door, including when
    // the editor moved or removed it.
    const wall = CG?.facciate?.find(w => (+w.anello || 0) === ed.ri && +w.lato === ed.i);
    const door = wall?.aperture?.find(a => !+a.piano && ['porta','portone'].includes(a.tipo));
    if (residential && (!CG || door) && step > dw+.95 && hf > 2) {
      const u = door ? door.u_m ?? (door.x0+door.x1)*E.L/2 : tm;
      const y = door?.z_m != null ? z0+door.z_m : zf;
      const x = u+(door?.larghezza_m ?? dw)*.5+.32;
      if (ed === entrance && x+.17<E.L && Math.abs(u-v.address[1])<2.2) {
        out.entrances?.push([E.ax+u*E.dx,E.ay+u*E.dy,E.nx,E.ny]);
        shopPanel(out,E,x-.16,x+.16,y+1.67,y+1.87,.079,vid,{number:v.address[2]});
      }
      if (x+.105<E.L) {
        out.telai.add(E,x-.105,x+.105,y+1.17,y+1.51,.03,.075,0x4f504d);
        out.telai.add(E,x-.075,x+.075,y+1.27,y+1.32,.075,.08,0xf5ebca);
        out.telai.add(E,x-.06,x+.06,y+1.38,y+1.46,.075,.08,0x979189);
      }
    }
    const colP = stile === 'contemporaneo' ? 0x3a3a3a : pick(R, [0x5a3b26, 0x6b4a2f, 0x3f3a35, 0x4c3a2a, 0x2f3b2f]);
    if (stile === 'storico') apri(ed, { k: 'el', tipo: 'portone', p: { larghezza_m: r2(dw), altezza_m: r2(dh), ante: 2, stile: R() < 0.5 ? 'doghe' : 'pannelli', arco: R() < 0.35, cornice: !!G.contorni, colore: hex(colP) }, u: tm, za: zf, piano: f });
    else apri(ed, { k: 'el', tipo: 'porta', p: { larghezza_m: r2(dw), altezza_m: r2(dh), stile: pick(R, stile === 'contemporaneo' ? ['liscia', 'vetro', 'blindata'] : ['pannelli', 'vetro', 'blindata']), sopraluce: stile === 'servizi', cornice: !!G.contorni, colore: hex(colP) }, u: tm, za: zf, piano: f });
    return true;
  }
  if (shop) {
    const sw = Math.min(step - 0.4, 4.2), sh = Math.min(hf - 0.9, 2.7);
    const pV = { larghezza_m: r2(sw), altezza_m: r2(sh - 0.1), porta: R() < 0.45 ? 'centro' : 'nessuna', telaio: hex(G.telaio === 0xeae6dc ? 0x3a3530 : G.telaio) };
    // insegna generica, senza marchi
    const insegna = [tm - sw / 2, tm + sw / 2, zf + sh + 0.2, zf + sh + 0.7, 0, 0.08, pick(R, [0x7a2f2a, 0x2f4a6a, 0x3d5a3a, 0x5a4a3a, 0x8a6a2a, 0x2a2a2a])];
    const tenda = R() < 0.4 ? [tm - sw / 2, tm + sw / 2, zf + sh + 0.05, zf + sh + 0.25, 0.05, 1.1, pick(R, [0x8a3a30, 0x3a5a40, 0x9a8a60, 0x405a7a])] : null;
    apri(ed, { k: 'el', tipo: 'vetrina', p: pV, u: tm, za: zf + 0.1, insegna, tenda, piano: f });
    return true;
  }
  if (stile === 'dopoguerra' && front && R() < 0.25) {   // box auto
    apri(ed, { k: 'el', tipo: 'garage', p: { larghezza_m: 2.4, altezza_m: 2.2, stile: pick(R, ['basculante', 'basculante', 'sezionale', 'serranda']), colore: hex(pick(R, [0x8a8c8e, 0x9a9488, 0x6f6a5e, 0xc9c6bd])) }, u: tm, za: zf, piano: f }); return true;
  }
  if (!front && R() < 0.35) return true;                   // retro e cortili: meno aperture al piano terra
  return false;
}

/** a window, or a French window with its balcony */
function windowAndBalcony(H, W, { k, f, tm, w, h, zf, hf, bare }) {
  const { v, stile, G, R, piani, wallC, telaio, pers, balconiP, apri, attic } = H;
  const { ed, margin, step, front, balconeLato } = W;
  const { zg } = ed;
  if (!front && (stile === 'storico' || stile === 'rurale')) { w *= .9; h *= .85; }
  if (attic && f === piani - 1) h *= .62;
  const zs = zf + (f === 0 ? Math.max(G.davanzale, 1.0) : G.davanzale);
  if (zs < zg + 0.3) return;
  let zt = Math.min(zs + h, zf + hf - 0.35);
  if (zt - zs < 0.5) return;
  const balcone = f > 0 && (balconeLato ? (stile === 'dopoguerra' || stile === 'contemporaneo') : (G.balconi && R() < balconiP * 0.5 && f === 1 && (front || stile !== 'storico')));
  const zsill = balcone ? zf + 0.02 : zs;                 // con il balcone la finestra diventa portafinestra
  // the window of the catalogue (elementi.js): frame, panes, sill, trims, shutters or roller blind by style
  const pF = { larghezza_m: r2(w), altezza_m: r2(zt - zsill), telaio: hex(telaio), ante: stile === 'contemporaneo' ? (w > 1.6 ? 2 : 1) : w < 0.75 ? 1 : 2 };
  if (stile === 'storico' || stile === 'servizi' || stile === 'stazione') { pF.traverso = true; pF.cornice = !!G.contorni && front; }
  if (!balcone) pF.davanzale = true;
  if (pers && f > 0) { pF.persiane = stile === 'rurale' ? 'scuri' : R() < 0.18 ? 'chiuse' : 'aperte'; pF.colore_persiane = hex(pers); }
  else if (G.tapparelle) { pF.persiane = 'tapparella'; pF.tapparella_giu = R() < 0.5 ? Math.round(R() * 8) / 10 : 0; }
  else pF.persiane = 'nessuna';
  if (f === 0 && (stile === 'storico' || stile === 'rurale') && R() < 0.35) pF.inferriata = true;
  if (!bare) apri(ed, { k: 'el', tipo: balcone ? 'portafinestra' : 'finestra', p: pF, u: tm, za: zsill, piano: f });
  if (balcone) {
    const bw = balconeLato ? step : w + 1.0, bt = balconeLato ? margin + step * k : tm - bw / 2;
    const dep = stile === 'storico' || G.balconeTipo === 'ferro' ? 0.65 : 1.25;
    const colS = stile === 'contemporaneo' ? 0xe8e6e0 : 0xb8b2a6;
    const ringh = G.balconeTipo === 'vetro' ? 0x8fb0c0 : G.balconeTipo === 'cemento' ? (R() < 0.6 ? wallC : 0xd6d2ca) : 0x2c2c2c;
    const inst = G.balconeTipo === 'ferro' || G.balconeTipo === 'legno' ? 'ringhiere' : G.balconeTipo === 'vetro' ? 'vetroRing' : 'parapetti';
    if (!bare && (!v.clearSign || f>1)) apri(ed, { k: 'balcone', t0: bt, t1: bt + bw, zf, dep, colS, ringh, inst, piano: f });
  }
}

/** the openings of a wall, floor by floor and bay by bay */
function wallOpenings(H, ed) {
  const { v, opz, out, trace, stile, G, R, z0, top, piani, edges, fh, floorZ, dens, doorDone, balconiP, negoziLato, apri, entrance, house } = H;
  const { E, cieco, strada, zg } = ed;
  const bay = G.campata / dens;
  const negoziQui = negoziLato.get(ed) || [];
  for (const [t0, t1, a] of negoziQui) if (opz.lod > 1) apri(ed, { k: 'negozio', a, t0, t1, za: Math.max(z0, zg), hp: G.piano0 > 10 ? 3.6 : G.piano0, piano: 0 });
  const margin = Math.min(0.9, E.L * 0.15);
  let nb = Math.floor((E.L - 2 * margin) / bay);
  if (nb < 1) nb = E.L > 2.4 ? 1 : 0;
  if (!nb) return;
  const step = (E.L - 2 * margin) / nb;
  const front = strada && cieco === null;
  const windows = windowedBays(ed, nb, edges, house);
  // balcone continuo per piano (condomini): deciso per lato
  const balconeLato = R() < balconiP && E.L > 5;
  const residential = !trace && !v.sospeso && !negoziQui.length &&
    ['storico','dopoguerra','contemporaneo','rurale'].includes(stile);
  const canEnter = front && !doorDone.v && (!entrance || ed === entrance);
  if (residential && canEnter && E.L > 4 && v.h > 4) {
    const x = v.seed & 1 ? .23 : E.L-.23;
    const copper = v.seed & 2 ? 0x705646 : 0x616264;
    out.telai.add(E,x-.04,x+.04,z0,top-.12,.04,.12,copper);
    for (const y of [z0+.63,top-.54]) out.telai.add(E,x-.055,x+.055,y,y+.06,0,.135,0x444444);
  }
  const doorBay = !canEnter ? -1 : ed === entrance ?
    Math.max(0, Math.min(nb-1, Math.floor((v.address[1]-margin)/step))) : Math.floor(R()*nb);
  const W = { ed, margin, step, nb, front, windows, balconeLato, residential, doorBay, negoziQui };
  if (stile === 'industriale') return shedOpenings(H, W);
  if (stile === 'culto') return churchOpenings(H, W);
  for (let f = 0; f < piani; f++) {
    const zf0 = floorZ(f), hf = f === 0 ? G.piano0 : fh;
    const zf = f === 0 ? Math.max(zf0, zg) : zf0;
    if (f === 0 && zg > zf0 + G.piano0 - 2.2) continue;   // piano terra interrato su questo lato
    if (zf + hf > top + 0.3) break;
    for (let k = 0; k < nb; k++) {
      const bare = windows && !windows[k];                    // drawn from the same dice all the same: the rest of the house (balconies, chimneys) stays as it was
      const jit = G.irregolare ? (R() - 0.5) * step * 0.35 : 0;
      const tm = margin + step * (k + 0.5) + jit;
      let [w, h] = G.fin;
      if (G.irregolare) { w *= 0.8 + R() * 0.4; h *= 0.85 + R() * 0.3; }
      w = Math.min(w, step - 0.5);
      if (w < 0.5) continue;
      if (f === 0 && negoziQui.some(([a0, a1]) => tm + w / 2 > a0 - 0.2 && tm - w / 2 < a1 + 0.2)) continue;   // a shop is there
      if (f === 0 && stile === 'stazione') {                    // station: arched doors with fanlight all along
        if (cieco !== null && cieco > zf + 2.2) continue;
        const dh = Math.min(hf - 0.7, 3.3), dw = Math.min(step - 0.9, 1.5);
        apri(ed, { k: 'el', tipo: 'porta', p: { larghezza_m: r2(dw), altezza_m: r2(dh), ante: 2, stile: 'vetro', arco: true, sopraluce: true, cornice: true, colore: '#4a3a2a' }, u: tm, za: zf, piano: f });
        doorDone.v = true; continue;
      }
      if (f === 0) {
        if (groundFloor(H, W, { k, f, tm, zf, hf })) continue;
      } else if (cieco !== null && zf + G.davanzale + h > cieco - 0.3 && zf < cieco) continue;
      else if (cieco !== null && zf < cieco) continue;
      windowAndBalcony(H, W, { k, f, tm, w, h, zf, hf, bare });
    }
  }
}

/** station: the name painted on the two long fronts, the blue boards on the short ends */
function stationSigns(H) {
  const { v, vid, out, G, z0, wallC, edges } = H;
  const nome = v.stazione.nome.toUpperCase(), lunghi = [...edges].sort((a, b) => b.E.L - a.E.L);
  const dipinto = cartello(nome, { fondo: hex(wallC), colore: '#1d1d1b', w: 1400, h: 180 }), blu = cartello(nome, { fondo: '#1f4e8c', colore: '#ffffff', bordo: '#ffffff', w: 1200, h: 220 });
  const zN = z0 + G.piano0 - 0.95;
  for (const { E } of lunghi.slice(0, 2)) {
    const lw = Math.min(E.L * 0.55, nome.length * 0.42 + 1), lh = lw / (1400 / 180), tm = E.L / 2;
    pannello(out, E, tm - lw / 2, tm + lw / 2, zN, zN + lh, 0.02, dipinto, vid);
  }
  for (const { E } of lunghi.slice(2, 4)) if (E.L > 3) {
    const bw = Math.min(E.L - 1, 2.6), bh = bw / (1200 / 220), tm = E.L / 2;
    pannello(out, E, tm - bw / 2, tm + bw / 2, z0 + 2.6, z0 + 2.6 + bh, 0.06, blu, vid);
  }
}

/** the chimneys of a pitched roof */
function chimneys(H) {
  const { v, out, sk, stile, R, top } = H;
  const n = Math.min(4, Math.floor(R() * (1 + Math.sqrt(v.area) / 8)));
  const r0 = v.anelli[0];
  let xs = r0.map(p => p[0]), ys = r0.map(p => p[1]);
  const bx = [Math.min(...xs), Math.max(...xs)], by = [Math.min(...ys), Math.max(...ys)];
  let tmax = 0; for (const q of sk.vertices) tmax = Math.max(tmax, q[2]);
  const kk = Math.min(v.pendenza, Math.min(3.8, Math.max(1.0, v.h * 0.55)) / Math.max(tmax, 0.01));
  for (let i = 0, tries = 0; i < n && tries < 30; tries++) {
    const x = bx[0] + R() * (bx[1] - bx[0]), y = by[0] + R() * (by[1] - by[0]);
    if (!pointIn(x, y, r0)) continue;
    const d = distToBoundary(x, y, v.anelli);
    if (d < 0.8) continue;
    const zr = top + Math.min(d, tmax) * kk;
    const M = new THREE.Matrix4().makeRotationY(R() * Math.PI);
    M.scale(new THREE.Vector3(0.5, 1.4, 0.5)); M.setPosition(x, zr + 0.4, -y);
    out.comignoli.m.push(M); out.comignoli.c.push(new THREE.Color(stile === 'storico' ? 0xc98a5e : 0xb5aea2));
    i++;
  }
}

/** the generator's building. CG: a description (casa, origine 'generatore') whose openings are drawn instead of the
 *  generator's; trace: an array that receives every opening the generator places ({ ed, rec }, drawOpening) */
export function generatedVolume(v, vid, opz, out, sk, ov, CG, trace) {
  if (CG) ({ v, ov } = withDescription(v, ov, CG));
  const H = { vid, opz, out, sk, ov, CG, trace, ...character(v, opz, ov, CG) };
  v = H.v;
  const { stile, G, R, z0, top, piani, wallC, roofC, tetto, tettoia } = H;
  posts(H);
  const edges = H.edges = walls(H);
  roof(H);
  if (opz.lod < 2 || tettoia || v.passaggio) return { stile, piani, muro: wallC };

  const fh = piani > 1 ? (v.h - G.piano0) / (piani - 1) : v.h;
  const floorZ = f => z0 + (f === 0 ? 0 : G.piano0 + (f - 1) * fh);
  const dens = opz.densita;
  const telaio = G.telaio;
  const pers = ov.persiane === 'nessuna' ? null : ov.persiane ? new THREE.Color(ov.persiane).getHex() : G.persiane ? pick(R, G.persiane) : null;
  const doorDone = { v: false };
  const balconiP = (G.balconi || 0) * opz.balconi;
  Object.assign(H, { fh, floorZ, dens, telaio, pers, doorDone, balconiP });
  trims(H);
  const negoziLato = H.negoziLato = shopsByWall(H);
  const apri = (ed, rec) => { if (trace) trace.push({ ed, rec }); if (!CG) drawOpening(out, ed.E, rec, vid, v); };
  // The door stays within its bay, on the mapped street edge. Keep the
  // ordinary entrance if a shop or a high ground level blocks that edge.
  const entrance = v.address && !v.sospeso && edges.find(ed =>
    !ed.ri && ed.i === v.address[0] && ed.strada && ed.cieco === null &&
    !negoziLato.has(ed) && ed.zg <= z0+G.piano0-2.2 && Math.max(z0,ed.zg)+G.piano0 <= top+.3);
  const ring0 = v.anelli[0], house = { stile, seed: v.seed, z0, top,
    area: Math.abs(ring0.reduce((s, p, i) => { const q = ring0[(i + 1) % ring0.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2 };
  const attic = stile === 'storico' && piani > 2 && (v.seed >>> 3) % 5 < 2;      // the low windows of a top floor under the roof
  Object.assign(H, { apri, entrance, house, attic });
  for (const ed of edges) wallOpenings(H, ed);
  if (CG) replayDescription(out, edges, CG, { z0, top, G, piani, v, vid });
  if (stile === 'stazione' && v.stazione?.nome && edges.length) stationSigns(H);
  if (tetto === 'falde' && sk && (stile === 'storico' || stile === 'dopoguerra' || stile === 'rurale')) chimneys(H);
  return { stile, piani, muro: wallC };
}
