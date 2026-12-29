// Tre Torri, Brescia (Via Labirinto): three office towers of 14 storeys and
// about 75 m (Aegis). Each tower is a pinwheel of DBT pieces: a central core
// carrying the glass crown, two glass bodies with external vertical fins, two
// grey wings with horizontal window ribbons and a small link. The DBT heights
// already step like the real roofline (66.7 / 69.4 / 72 / 75.4 m); here they
// are aligned per tower, so every piece of a tier ends at the same absolute
// height, and the generic 22-25 storeys become 14.
//
// Matched by id AND by every ring vertex, so a rebuilt map with other shapes
// gets no profile. Everything is drawn on the pieces' own outer edges, only
// where a wall is not covered by a neighbouring piece (seams are exposed only
// above the lower neighbour's roof). Large surfaces are plain quads (never
// distance-culled); obox is used only for small roof equipment. No logos.

export const PODIUM = 6.6;            // glazed ground storey (double height)
export const PITCH = 4.4;             // office storeys above it
export const FLOORS = 14;             // ground + 13 offices, up to OFFICE_TOP
export const OFFICE_TOP = PODIUM + (FLOORS - 1) * PITCH;   // 63.8
export const SLAB = .9;               // the light slab the tower body starts on
export const TIER = { wing: 66.6, link: 69.4, glass: 72.2, crown: 75.3 };
export const MAX_OUT = .5;            // nothing on a wall reaches further out

export const TOWERS = { S: 'Torre Sud', C: 'Torre Centro', N: 'Torre Nord' };

// id → tower, part, DBT ground z and ring (as in maps/mondo/t/53_46, 54_46)
export const SITES = {
  'RLB-1016cc6a-f59b-4e31-afc0-25e560b72441': { tower: 'C', kind: 'link', z: 126.78, ring: [[5500.44,1619.07],[5492.99,1621.01],[5492.14,1617.93],[5499.67,1616.1]] },
  'RLB-186a8e77-93f3-4ffa-ac73-cdfbccca1001': { tower: 'C', kind: 'glass', z: 126.59, ring: [[5501.93,1624.8],[5499.67,1616.1],[5500.3,1615.94],[5497.91,1606.98],[5506.18,1604.99],[5510.64,1622.5]] },
  'RLB-341e44fe-fa14-4319-9b66-acf48bfb0140': { tower: 'C', kind: 'wing', z: 126.86, ring: [[5502.8,1624.56],[5502.95,1625.45],[5487.06,1629.42],[5483.08,1613.82],[5487.89,1612.53],[5489.37,1618.61],[5492.14,1617.93],[5492.99,1621.01],[5500.44,1619.07],[5501.93,1624.8]] },
  'RLB-80dbf162-f9ae-4b0e-9faf-ae452e49fa21': { tower: 'C', kind: 'crown', z: 126.73, ring: [[5489.37,1618.61],[5487.89,1612.53],[5491.84,1611.56],[5490.57,1606.35],[5497.3,1604.71],[5500.3,1615.94]] },
  'RLB-b4fdaf24-bb76-458b-ae23-6a94aeab1421': { tower: 'C', kind: 'wing', z: 126.61, ring: [[5505.13,1605.25],[5497.91,1606.98],[5497.3,1604.71],[5493.04,1605.75],[5491.41,1599.5],[5502.92,1596.57]] },
  'RLB-fdf0f764-5dbb-4459-bc66-baaca358ae11': { tower: 'C', kind: 'glass', z: 126.89, ring: [[5484.09,1613.56],[5481.43,1603.1],[5491.67,1600.49],[5493.04,1605.75],[5490.57,1606.35],[5491.84,1611.56]] },
  'RLB-1cde8dde-0450-4735-b510-dfe88ca337a7': { tower: 'N', kind: 'wing', z: 126.87, ring: [[5546.07,1718.97],[5546.3,1720.02],[5530.6,1724.18],[5526.66,1708.36],[5531.49,1707.3],[5532.9,1713.17],[5535.85,1712.44],[5536.64,1715.53],[5544.03,1713.61],[5545.46,1719.11]] },
  'RLB-2f4fc212-e406-4e40-9fe4-72f962a6db2d': { tower: 'N', kind: 'link', z: 126.67, ring: [[5544.03,1713.61],[5536.64,1715.53],[5535.85,1712.44],[5543.25,1710.6]] },
  'RLB-b816daef-2e85-4040-889c-26f16d9e56f6': { tower: 'N', kind: 'glass', z: 126.44, ring: [[5545.46,1719.11],[5543.25,1710.6],[5543.82,1710.46],[5541.44,1701.43],[5549.92,1699.46],[5554.32,1716.84]] },
  'RLB-cb5aa6d5-7802-420d-b8c9-d285ff105684': { tower: 'N', kind: 'wing', z: 126.45, ring: [[5548.6,1699.8],[5541.44,1701.43],[5540.86,1699.24],[5536.66,1700.35],[5534.89,1693.76],[5546.38,1690.89]] },
  'RLB-ed3d348f-3b60-44b6-88fd-8611fa8ed1ae': { tower: 'N', kind: 'crown', z: 126.55, ring: [[5532.9,1713.17],[5531.49,1707.3],[5535.55,1706.23],[5534.17,1701.0],[5540.86,1699.24],[5543.82,1710.46]] },
  'RLB-fd3f50ae-1b5b-4a6e-b7eb-10886faf4a76': { tower: 'N', kind: 'glass', z: 126.7, ring: [[5527.76,1708.09],[5525.12,1697.48],[5535.19,1694.97],[5536.66,1700.35],[5534.17,1701.0],[5535.55,1706.23]] },
  'RLB-03097ebf-ce3b-40b4-b72f-70591aeef978': { tower: 'S', kind: 'wing', z: 126.44, ring: [[5460.91,1510.89],[5454.44,1512.53],[5453.85,1510.15],[5449.46,1511.3],[5447.96,1504.87],[5459.44,1502.26],[5461.44,1509.89],[5460.7,1510.09]] },
  'RLB-0fba8a6d-45f1-47ca-972e-2d94f0607d15': { tower: 'S', kind: 'glass', z: 126.67, ring: [[5444.35,1518.31],[5440.53,1519.23],[5437.87,1508.55],[5448.16,1506.09],[5449.46,1511.3],[5443.05,1512.97]] },
  'RLB-4561dae3-2657-44b4-ac18-075f96c89158': { tower: 'S', kind: 'glass', z: 126.24, ring: [[5466.64,1528.19],[5458.35,1530.14],[5456.2,1521.77],[5456.73,1521.64],[5454.44,1512.53],[5462.68,1510.42]] },
  'RLB-47041ee8-0815-4494-8eed-7114b71f2582': { tower: 'S', kind: 'wing', z: 126.22, ring: [[5466.64,1528.19],[5466.92,1529.45],[5443.66,1535.03],[5439.61,1519.63],[5444.35,1518.31],[5445.83,1524.33],[5456.2,1521.77],[5458.35,1530.14]] },
  'RLB-d1ce9a94-631d-488d-bd97-b30df0842c4b': { tower: 'S', kind: 'crown', z: 126.57, ring: [[5445.83,1524.33],[5443.05,1512.97],[5453.85,1510.15],[5456.73,1521.64]] },
};

const tone = {
  wing: 0xc4c7c8, joint: 0xa9adae, ribbon: 0x2b3c43, ribbonFrame: 0x8b9497, sill: 0xe0e2e1,
  glass: 0x36605f, glassLight: 0x4e7c78, glassDark: 0x2a4b4c, spandrel: 0x1f3436, mullion: 0x8f9c9c,
  fin: 0xd6dada, crown: 0x5c9186, crownLight: 0x76a89a, band: 0x1b272a, cap: 0xa7aeaf,
  podium: 0x26424a, podiumFrame: 0x6f7b7e, slab: 0xdcdedc, slabSoffit: 0xb8bbba,
  plant: 0x8e9496, mast: 0x9ca3a5,
};
const COLOUR = { wing: '#c4c7c8', link: '#36605f', glass: '#36605f', crown: '#36605f' };

// per tower, the lowest DBT ground: every tier is measured from it
const BASE = {};
for (const s of Object.values(SITES)) BASE[s.tower] = Math.min(BASE[s.tower] ?? Infinity, s.z);

// ---------------------------------------------------------------- seams
// For edge i of a piece: the stretches covered by a neighbouring piece of the
// same tower, with the neighbour's roof (metres above the tower base).
function coverOf(id, i) {
  const S = SITES[id], r = S.ring, a = r[i], b = r[(i+1) % r.length];
  const L = Math.hypot(b[0]-a[0], b[1]-a[1]), dx = (b[0]-a[0])/L, dy = (b[1]-a[1])/L;
  const cov = [];
  for (const [oid, O] of Object.entries(SITES)) {
    if (oid === id || O.tower !== S.tower) continue;
    const q = O.ring;
    for (let j = 0; j < q.length; j++) {
      const c = q[j], d = q[(j+1) % q.length];
      const off = p => Math.abs((p[0]-a[0])*dy - (p[1]-a[1])*dx);
      if (off(c) > .15 || off(d) > .15) continue;
      const tc = (c[0]-a[0])*dx + (c[1]-a[1])*dy, td = (d[0]-a[0])*dx + (d[1]-a[1])*dy;
      const s0 = Math.max(0, Math.min(tc, td)), s1 = Math.min(L, Math.max(tc, td));
      if (s1 - s0 > .05) cov.push([s0, s1, TIER[O.kind]]);
    }
  }
  // split into stretches, each with the highest neighbour roof over it
  const cuts = [...new Set([0, L, ...cov.flatMap(c => [c[0], c[1]])])].sort((x, y) => x-y);
  const out = [];
  for (let k = 0; k+1 < cuts.length; k++) {
    const t0 = cuts[k], t1 = cuts[k+1], m = (t0+t1)/2;
    if (t1 - t0 < 1e-3) continue;
    let hide = 0;
    for (const c of cov) if (c[0] <= m && m <= c[1]) hide = Math.max(hide, c[2]);
    const last = out[out.length-1];
    if (last && last.hide === hide) last.t1 = t1; else out.push({ t0, t1, hide });
  }
  return out;
}
export const SEAMS = {};
for (const id of Object.keys(SITES)) SEAMS[id] = SITES[id].ring.map((_, i) => coverOf(id, i));

// ---------------------------------------------------------------- profile
export function trioProfile(v) {
  const S = v && SITES[v.id], ring = v && v.anelli && v.anelli[0];
  if (!S || !ring || ring.length !== S.ring.length) return null;
  for (let k = 0; k < ring.length; k++)
    if (Math.hypot(ring[k][0]-S.ring[k][0], ring[k][1]-S.ring[k][1]) > .05) return null;
  if (!Number.isFinite(v.z) || Math.abs(v.z - S.z) > .5 || !(v.h > 30)) return null;
  const dz = v.z - BASE[S.tower];
  return {
    profile: 'trio', tower: TOWERS[S.tower], part: S.kind, colour: COLOUR[S.kind],
    height: +(TIER[S.kind] - dz).toFixed(2), floors: FLOORS, dz: +dz.toFixed(3),
  };
}

export function inside([x, y], r) {
  let c = false;
  for (let i = 0, j = r.length-1; i < r.length; j = i++)
    if ((r[i][1] > y) !== (r[j][1] > y) && x < r[j][0]+(y-r[j][1])*(r[i][0]-r[j][0])/(r[i][1]-r[j][1])) c = !c;
  return c;
}
// a point on the roof at least ~2.5 m from every wall (L-shaped wings included)
export function roofPoint(r) {
  const near = p => r.every((a, i) => {
    const b = r[(i+1) % r.length], ex = b[0]-a[0], ey = b[1]-a[1], L2 = ex*ex+ey*ey || 1;
    const t = Math.max(0, Math.min(1, ((p[0]-a[0])*ex + (p[1]-a[1])*ey) / L2));
    return Math.hypot(p[0]-a[0]-t*ex, p[1]-a[1]-t*ey) >= 2.5;
  });
  let cx = 0, cy = 0;
  for (const p of r) { cx += p[0]; cy += p[1]; }
  const c = [cx/r.length, cy/r.length];
  if (inside(c, r) && near(c)) return c;
  let best = c, bd = -1;
  const xs = r.map(p => p[0]), ys = r.map(p => p[1]);
  for (let gx = Math.min(...xs); gx <= Math.max(...xs); gx += .5)
    for (let gy = Math.min(...ys); gy <= Math.max(...ys); gy += .5) {
      const p = [gx, gy];
      if (!inside(p, r)) continue;
      let d = Infinity;
      r.forEach((a, i) => {
        const b = r[(i+1) % r.length], ex = b[0]-a[0], ey = b[1]-a[1], L2 = ex*ex+ey*ey || 1;
        const t = Math.max(0, Math.min(1, ((p[0]-a[0])*ex + (p[1]-a[1])*ey) / L2));
        d = Math.min(d, Math.hypot(p[0]-a[0]-t*ex, p[1]-a[1]-t*ey));
      });
      if (d > bd) { bd = d; best = p; }
    }
  return best;
}

// a cheap hash for the glass panels' tone
const hash = (a, b, c) => { let h = (a*73856093) ^ (b*19349663) ^ (c*83492791); h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- walls
export function trioWall({ v, E, i, out, vid, z, obox, quad }) {
  const s = v && v.survey;
  if (!s || s.profile !== 'trio') return false;
  const S = SITES[v.id], seams = SEAMS[v.id] && SEAMS[v.id][i];
  if (!S || !seams) return false;
  const L = E.L, kind = S.kind, top = TIER[kind];
  const B = out.finiture, base = z - s.dz;                   // tower base, render coordinates
  if (!(L > .05)) return true;
  const P = (t, h, o) => [E.ax + E.dx*t + E.nx*o, base + h, -(E.ay + E.dy*t + E.ny*o)];

  // current stretch [T0,T1], visible above LO
  let T0 = 0, T1 = L, LO = 0;
  const face = (t0, t1, h0, h1, o, c) => {
    t0 = Math.max(T0, t0); t1 = Math.min(T1, t1); h0 = Math.max(LO, h0); h1 = Math.min(top, h1);
    if (t1-t0 < 1e-3 || h1-h0 < 1e-3) return;
    quad(B, P(t0, h0, o), P(t1, h0, o), P(t1, h1, o), P(t0, h1, o), c, vid);
  };
  // a box made of quads (front, sides, and the top / soffit when asked)
  const box = (t0, t1, h0, h1, o0, o1, c, { topFace = true, under = false, sides = true } = {}) => {
    t0 = Math.max(T0, t0); t1 = Math.min(T1, t1); h0 = Math.max(LO, h0); h1 = Math.min(top, h1);
    if (t1-t0 < 1e-3 || h1-h0 < 1e-3) return;
    quad(B, P(t0, h0, o1), P(t1, h0, o1), P(t1, h1, o1), P(t0, h1, o1), c, vid);
    if (sides) {
      if (t0 > 1e-3) quad(B, P(t0, h0, o0), P(t0, h0, o1), P(t0, h1, o1), P(t0, h1, o0), c, vid);
      if (t1 < L-1e-3) quad(B, P(t1, h0, o1), P(t1, h0, o0), P(t1, h1, o0), P(t1, h1, o1), c, vid);
    }
    if (topFace) quad(B, P(t0, h1, o1), P(t1, h1, o1), P(t1, h1, o0), P(t0, h1, o0), c, vid);
    if (under) quad(B, P(t0, h0, o0), P(t1, h0, o0), P(t1, h0, o1), P(t0, h0, o1), tone.slabSoffit, vid);
  };
  // evenly spaced positions along the whole edge (so stretches line up)
  const grid = (pitch, margin) => {
    const n = Math.max(1, Math.round((L - 2*margin) / pitch)), w = (L - 2*margin) / n, xs = [];
    for (let k = 0; k <= n; k++) xs.push(margin + k*w);
    return xs;
  };
  const short = L < 1.2;
  const body0 = PODIUM + SLAB;

  for (const st of seams) {
    if (st.hide >= top - .01) continue;                    // wall inside the tower
    T0 = st.t0; T1 = st.t1; LO = st.hide;

    // ground storey: recessed dark glazing, frames, a transom; the slab above it
    if (LO < PODIUM) {
      face(0, L, 0, PODIUM, .05, tone.podium);
      if (!short) {
        for (const t of grid(1.8, 0)) face(t-.05, t+.05, 0, PODIUM, .09, tone.podiumFrame);
        face(0, L, 3.1, 3.22, .09, tone.podiumFrame);
        face(0, L, 0, .35, .08, tone.band);
      }
      box(0, L, PODIUM, PODIUM + SLAB, 0, .32, tone.slab, { under: true });
    }

    if (kind === 'wing') {
      // aluminium body, a window ribbon per storey, a deep cornice and coping
      if (!short) for (let f = 1; f < FLOORS; f++) {
        const h = PODIUM + (f-1)*PITCH;
        const w0 = Math.min(.45, L*.1), w1 = L - w0;
        if (f > 1) face(0, L, h + .02, h + .07, .04, tone.joint);       // panel joint at the floor line
        face(w0, w1, h + 1.25, h + 3.45, .05, tone.ribbon);
        face(w0, w1, h + 1.13, h + 1.25, .08, tone.sill);
        if (L > 2.5) for (const t of grid(1.5, w0)) face(t-.04, t+.04, h + 1.25, h + 3.45, .08, tone.ribbonFrame);
      }
      face(0, L, OFFICE_TOP + .25, OFFICE_TOP + .4, .04, tone.joint);
      box(0, L, top - .35, top, 0, .14, tone.cap);
      continue;
    }

    // glass bodies, link and crown: curtain wall with a spandrel per storey
    const crown = kind === 'crown';
    const g0 = body0, g1 = top - .5;
    face(0, L, g0, g1, .04, crown ? tone.crown : tone.glass);
    if (!short) {
      const cols = grid(1.5, 0);
      for (let k = 0; k+1 < cols.length; k++) for (let f = 0; f * PITCH + body0 < g1; f++) {
        const h0 = PODIUM + f*PITCH, r = hash(S.ring.length*31 + i, k, f);
        if (r < .3) face(cols[k], cols[k+1], Math.max(g0, h0 + .9), Math.min(g1, h0 + PITCH), .055,
          crown ? tone.crownLight : r < .12 ? tone.glassDark : tone.glassLight);
      }
      for (let h = PODIUM + PITCH; h < g1 - .5; h += PITCH) face(0, L, h - .05, h + .85, .06, tone.spandrel);
      for (const t of cols) face(t-.035, t+.035, g0, g1, .08, tone.mullion);
      // the external vertical structure: fins every other mullion, full height
      if (kind !== 'link' && L > 3)
        cols.forEach((t, k) => { if (k % 2 === 0 || k === cols.length-1) box(t-.11, t+.11, g0, g1, 0, .45, tone.fin); });
    }
    // the dark band the glass crown stands on, just above the roof it rises from
    if (crown) {
      const b0 = Math.max(OFFICE_TOP, LO);
      face(0, L, b0, b0 + 1.4, .07, tone.band);
    } else if (LO < OFFICE_TOP) face(0, L, OFFICE_TOP, OFFICE_TOP + .9, .07, tone.band);
    box(0, L, top - .5, top, 0, .22, tone.cap);
  }

  // roof equipment, once per piece (edge 0), small: obox
  if (i === 0) {
    const [cx, cy] = roofPoint(S.ring);
    const tc = (cx-E.ax)*E.dx + (cy-E.ay)*E.dy, oc = (cx-E.ax)*E.nx + (cy-E.ay)*E.ny;
    const R = base + top;
    const kit = (dt, do_, w, d, hh, c) => {
      const o = oc + do_*Math.sign(oc || -1);
      obox(B, E, tc+dt-w/2, tc+dt+w/2, R, R+hh, o-d/2, o+d/2, c, vid);
    };
    if (kind === 'crown') {
      kit(-1.2, 0, 2.4, 1.6, 1.3, tone.plant);
      kit(1.6, -1, .14, .14, 5.5, tone.mast);
      kit(2.4, 1.2, .1, .1, 3.8, tone.mast);
    } else if (kind === 'wing') {
      kit(-1.5, 0, 2.2, 1.3, 1.1, tone.plant);
      kit(1.5, 0, 1.4, 1.4, .9, tone.plant);
    }
  }
  return true;
}
