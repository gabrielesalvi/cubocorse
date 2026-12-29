// Crystal Palace, Brescia 2 (OSM w125410312): the 110 m glass tower.
// The DBT splits it in three volumes: two corner pieces that make the
// rectangular slab and a round middle piece (the projection of the landing
// pad, it bulges out of the slab's long sides). The profile recognises the three
// by id AND geometry (first vertex, vertex count, centre), so a rebuilt map with
// other shapes simply gets no profile.
//
// The building, from the reference photographs: a slab of blue-green
// reflective curtain wall on a dark glazed lobby; 27 office floors; in the
// middle of each long side a dark recessed slot between two royal-blue fins,
// full height; a mechanical floor at the top wrapped by two red bands; above the
// slab a dark louvred drum carrying the round landing pad, which overhangs it,
// with a safety net and the usual deck markings. No logos.
//
// Heights are absolute (metres a.s.l.), so the three pieces, whose feet differ
// by 1.5 m, share floor lines, red bands and roof line.
// Everything big is a quad in out.finiture (never culled); obox only for the
// small roof masts and lights, which can vanish at distance.

const GROUND = 134.2;                 // DBT foot of the building
const LOBBY = 5.6, STOREY = 3.5, FLOORS = 27;
const LOBBY_TOP = GROUND + LOBBY;                     // 139.8
const OFFICE_TOP = LOBBY_TOP + FLOORS * STOREY;       // 234.3
const BOX_TOP = OFFICE_TOP + 3.3;                     // 237.6: slab roof, 103.4 m
const PAD = GROUND + 110;                             // 244.2: landing pad deck
export const LEVELS = { GROUND, LOBBY_TOP, OFFICE_TOP, BOX_TOP, PAD, STOREY, FLOORS };

export const SITES = {
  'RLB-693d9935-82e8-4c71-80a9-4286fbd80509': { role: 'slab', first: [6943.64, 1938.82], n: 12, centre: [6930.44, 1935.01] },
  'RLB-445607e5-cf75-4746-abb9-434958207de7': { role: 'crown', first: [6947.59, 1956.2], n: 30, centre: [6934.04, 1949.8] },
  'RLB-8e53c6d1-cac2-4682-8ec0-0722e99486a8': { role: 'slab', first: [6927.34, 1970.33], n: 12, centre: [6937.83, 1964.74] },
};

const C = {
  glass: '#56767f', pane: 0x6f8f98, paneDark: 0x3f5a63, paneSky: 0x86a5ad, open: 0x1b2427,
  spandrel: 0x34484f, mullion: 0x9eabb0, lobby: 0x243136, lobbyFrame: 0x8b979b,
  red: 0xc0333b, blue: 0x2648ad, slot: 0x1f2a2f, coping: 0xb9c0c2,
  drum: 0x2c3337, louvre: 0x4b5458, deck: 0x6f7774, deckEdge: 0xe4e4df, under: 0x8d9295,
  net: 0x2e3336, mark: 0xeeeeea, aim: 0xd9b43a, mast: 0xb8bcbd, light: 0xd8262b,
};
const TALL = 200;                     // a neighbour above this is another piece of the tower

function ringOf(v) { return v && v.anelli && v.anelli[0]; }

function centroid(r) {
  let A = 0, x = 0, y = 0;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], k = a[0] * b[1] - b[0] * a[1];
    A += k; x += (a[0] + b[0]) * k; y += (a[1] + b[1]) * k;
  }
  return { A: A / 2, x: x / (3 * A), y: y / (3 * A) };
}

// deterministic 0..1 from integers
function hash(...k) {
  let h = 2166136261;
  for (const n of k) { h ^= n | 0; h = Math.imul(h, 16777619); h ^= h >>> 13; }
  return ((h >>> 0) % 100000) / 100000;
}

export function crystalProfile(v) {
  const site = v && SITES[v.id], ring = ringOf(v);
  if (!site || !ring || ring.length !== site.n) return null;
  if (Math.hypot(ring[0][0] - site.first[0], ring[0][1] - site.first[1]) > .05) return null;
  if (!(typeof v.z === 'number') || Math.abs(v.z - GROUND) > 4) return null;
  const c = centroid(ring);
  if (Math.hypot(c.x - site.centre[0], c.y - site.centre[1]) > .5) return null;
  const sg = c.A > 0 ? 1 : -1;        // gen.js edge normals point outward on counter-clockwise rings

  const crown = site.role === 'crown';
  const top = crown ? PAD : BOX_TOP;
  // per edge: absolute foot of what shows (above a neighbour), and length
  const edges = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nb = +((v.lati || [])[i] || [0])[0] || 0;
    const tower = nb > TALL;
    // a slab piece next to the crown is hidden; the crown next to a slab piece shows above the slab roof
    const lo = tower ? (crown ? BOX_TOP : Infinity) : Math.max(GROUND - 3, nb);
    return { L, lo, facade: !tower, slot: [] };
  });

  let disc = null;
  if (crown) {
    // the slot: middle of each run of exposed edges (the bulges of the long sides)
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      if (!edges[i].facade || edges[(i - 1 + n) % n].facade) continue;      // a run starts here
      const run = [];
      for (let j = i; edges[j].facade && run.length < n; j = (j + 1) % n) run.push(j);
      const len = run.reduce((s, j) => s + edges[j].L, 0);
      if (len < 10) continue;
      const m = len / 2, parts = [[m - 2.4, m - 1.5, 'fin'], [m - 1.5, m + 1.5, 'recess'], [m + 1.5, m + 2.4, 'fin']];
      let s0 = 0;
      for (const j of run) {
        for (const [a, b, kind] of parts) {
          const t0 = Math.max(0, a - s0), t1 = Math.min(edges[j].L, b - s0);
          if (t1 - t0 > .01) edges[j].slot.push([t0, t1, kind]);
        }
        s0 += edges[j].L;
      }
    }
    const R = ring.reduce((s, p) => s + Math.hypot(p[0] - c.x, p[1] - c.y), 0) / ring.length;
    disc = { x: c.x, y: c.y, R, edge: edges.findIndex(e => e.L > .05) };
  }

  return {
    profile: 'crystal', role: site.role, colour: C.glass,
    height: +(top - v.z).toFixed(2), floors: FLOORS, lobby: 1, crownFloors: 1,
    top, sg, edges, disc,
  };
}

export function crystalWall({ v, E, i, out, vid, z, obox, quad }) {
  const s = v && v.survey;
  if (!s || s.profile !== 'crystal') return false;
  const e = s.edges[i];
  if (!e || !(E.L > .05)) return true;
  const B = out.finiture, L = E.L, sg = s.sg;
  const rel = a => a - v.z + z;                        // absolute height → the scene's height
  const P = (t, h, o) => [E.ax + E.dx * t + E.nx * o * sg, h, -(E.ay + E.dy * t + E.ny * o * sg)];
  const face = (t0, t1, a0, a1, o, col) => {           // a facade quad facing out, absolute heights
    t0 = Math.max(0, t0); t1 = Math.min(L, t1);
    if (t1 - t0 < .005 || a1 - a0 < .005) return;
    const h0 = rel(a0), h1 = rel(a1);
    if (sg > 0) quad(B, P(t0, h0, o), P(t1, h0, o), P(t1, h1, o), P(t0, h1, o), col, vid);
    else quad(B, P(t1, h0, o), P(t0, h0, o), P(t0, h1, o), P(t1, h1, o), col, vid);
  };
  const side = (t, a0, a1, o0, o1, col, dir) => {      // a fin's side, facing along -t (dir -1) or +t (dir +1)
    const h0 = rel(a0), h1 = rel(a1);
    const [p, q] = (dir < 0) === (sg > 0) ? [o0, o1] : [o1, o0];
    quad(B, P(t, h0, p), P(t, h0, q), P(t, h1, q), P(t, h1, p), col, vid);
  };
  // a span without the slot's columns
  const free = (t0, t1) => {
    let segs = [[t0, t1]];
    for (const [a, b] of e.slot) segs = segs.flatMap(([x, y]) => (b <= x || a >= y) ? [[x, y]] : [[x, a], [b, y]].filter(([p, q]) => q - p > .01));
    return segs;
  };

  const lo = e.lo, boxTop = BOX_TOP;
  if (lo < boxTop - .1) {
    // lobby: dark glass, stout frames, a transom
    if (lo < LOBBY_TOP) {
      face(0, L, lo, LOBBY_TOP, .03, C.lobby);
      const n = Math.max(1, Math.round(L / 3));
      for (let k = 0; k <= n; k++) face(k * L / n - .08, k * L / n + .08, lo, LOBBY_TOP, .06, C.lobbyFrame);
      if (lo < GROUND + 3) face(0, L, GROUND + 2.95, GROUND + 3.1, .06, C.lobbyFrame);
    }
    // office floors: tinted panes (reflections), a few open windows, spandrels, mullions
    const bays = Math.max(1, Math.round(L / 1.5)), w = L / bays;
    const seed = (vid | 0) * 131 + i * 7919;
    for (let f = 0; f < FLOORS; f++) {
      const a0 = LOBBY_TOP + f * STOREY;
      if (a0 + STOREY <= lo) continue;
      for (let j = 0; j < bays; j++) {
        const h = hash(seed, f, j), t0 = j * w;
        const col = h < .16 ? C.paneSky : h < .3 ? C.paneDark : h < .36 ? C.pane : 0;
        if (col) for (const [x, y] of free(t0, t0 + w)) face(x, y, Math.max(lo, a0 + .35), a0 + STOREY - .45, .04, col);
        if (h > .975 && w > 1) for (const [x, y] of free(t0 + w / 2 - .55, t0 + w / 2 + .55)) face(x, y, Math.max(lo, a0 + 1.0), a0 + 2.1, .05, C.open);
      }
    }
    for (let f = 0; f <= FLOORS; f++) {
      const a = LOBBY_TOP + f * STOREY;
      if (a + .35 > lo) for (const [x, y] of free(0, L)) face(x, y, Math.max(lo, a - .45), a + .35, .06, C.spandrel);
    }
    for (let j = 0; j <= bays; j++) for (const [x, y] of free(j * w - .045, j * w + .045)) face(x, y, Math.max(lo, LOBBY_TOP), OFFICE_TOP, .08, C.mullion);
    // mechanical floor: two red bands, glass between, aluminium coping
    for (const [x, y] of free(0, L)) {
      face(x, y, Math.max(lo, OFFICE_TOP + .5), OFFICE_TOP + 1.2, .07, C.red);
      face(x, y, Math.max(lo, BOX_TOP - .8), BOX_TOP - .12, .07, C.red);
    }
    face(0, L, Math.max(lo, BOX_TOP - .12), BOX_TOP + .25, .12, C.coping);
    // the slot: dark recess between two blue fins, lobby to roof
    for (const [t0, t1, kind] of e.slot) {
      const a0 = Math.max(lo, LOBBY_TOP - 1.2);
      if (kind === 'recess') { face(t0, t1, a0, BOX_TOP - .12, .1, C.slot); continue; }
      face(t0, t1, a0, BOX_TOP + .4, .6, C.blue);
      if (t0 > .01) side(t0, a0, BOX_TOP + .4, 0, .6, C.blue, -1);
      if (t1 < L - .01) side(t1, a0, BOX_TOP + .4, 0, .6, C.blue, +1);
      const ht = rel(BOX_TOP + .4);                    // the fin's cap, facing up
      if (sg > 0) quad(B, P(t0, ht, .6), P(t1, ht, .6), P(t1, ht, 0), P(t0, ht, 0), C.blue, vid);
      else quad(B, P(t1, ht, .6), P(t0, ht, .6), P(t0, ht, 0), P(t1, ht, 0), C.blue, vid);
    }
  }

  if (s.role === 'crown') {
    // the drum under the pad: dark, louvred
    const d0 = Math.max(lo, boxTop + .25), d1 = PAD - .9;
    if (d1 > d0) {
      face(0, L, d0, d1, .03, C.drum);
      for (let a = d0 + .4; a < d1 - .2; a += .7) face(0, L, a, a + .22, .07, C.louvre);
    }
    if (i === s.disc.edge) landingPad(s.disc, B, vid, quad, rel);
  } else if (e.facade && obox && L > 8) {
    // small masts and an obstruction light near the slab's corners (near view only)
    const top = rel(BOX_TOP), inside = (a, b) => [Math.min(-a * sg, -b * sg), Math.max(-a * sg, -b * sg)];
    obox(B, E, 1.0, 1.15, top, top + 4.2, ...inside(1.0, 1.15), C.mast, vid);
    obox(B, E, L - 1.3, L - 1.0, top + .25, top + .55, ...inside(.6, .9), C.light, vid);
  }
  return true;
}

// The landing pad: deck, overhanging rim with its underside, a safety net,
// the touchdown circle and the H. Horizontal quads are oriented by hand.
function landingPad(D, B, vid, quad, rel) {
  const N = 48, R = D.R, Ro = R + 1.4, top = rel(PAD), deck = top + .1;
  const at = (r, a, h) => [D.x + r * Math.cos(a), h, -(D.y + r * Math.sin(a))];
  const flat = (a, b, c, d, col, up) => {             // a horizontal quad facing up (or down)
    const u = [b[0] - a[0], b[2] - a[2]], w = [d[0] - a[0], d[2] - a[2]];
    const ny = u[1] * w[0] - u[0] * w[1];               // y of (b-a)×(d-a)
    if ((ny > 0) === up) quad(B, a, b, c, d, col, vid); else quad(B, a, d, c, b, col, vid);
  };
  for (let k = 0; k < N; k++) {
    const a0 = 2 * Math.PI * k / N, a1 = 2 * Math.PI * (k + 1) / N;
    flat(at(0, 0, deck), at(Ro - .3, a0, deck), at(Ro - .3, a1, deck), at(Ro - .3, a1, deck), C.deck, true);   // a triangle
    flat(at(Ro - .3, a0, deck + .02), at(Ro, a0, deck + .02), at(Ro, a1, deck + .02), at(Ro - .3, a1, deck + .02), C.deckEdge, true);
    flat(at(R - .2, a0, top - .9), at(Ro, a0, top - .9), at(Ro, a1, top - .9), at(R - .2, a1, top - .9), C.under, false);
    quad(B, at(Ro, a0, top - .9), at(Ro, a1, top - .9), at(Ro, a1, deck + .02), at(Ro, a0, deck + .02), C.deckEdge, vid);
    // safety net, tilted out and up, seen from above and below
    flat(at(Ro, a0, top - .4), at(Ro + 1.2, a0, top + .05), at(Ro + 1.2, a1, top + .05), at(Ro, a1, top - .4), C.net, true);
    flat(at(Ro, a0, top - .41), at(Ro + 1.2, a0, top + .04), at(Ro + 1.2, a1, top + .04), at(Ro, a1, top - .41), C.net, false);
    // touchdown circle
    const rm = Math.min(9.6, R * .66);
    flat(at(rm - .6, a0, deck + .03), at(rm, a0, deck + .03), at(rm, a1, deck + .03), at(rm - .6, a1, deck + .03), C.aim, true);
  }
  // the H, aligned with the slab (the long axis runs about 14° east of north)
  const ang = Math.atan2(35.18, 9.08), cx = D.x, cy = D.y, h = deck + .04;
  const p = (u, w) => [cx + Math.cos(ang) * w + Math.cos(ang - Math.PI / 2) * u, h, -(cy + Math.sin(ang) * w + Math.sin(ang - Math.PI / 2) * u)];
  const rect = (u0, u1, w0, w1) => flat(p(u0, w0), p(u1, w0), p(u1, w1), p(u0, w1), C.mark, true);
  rect(-2.2, -1.5, -3, 3); rect(1.5, 2.2, -3, 3); rect(-1.5, 1.5, -.35, .35);
}
