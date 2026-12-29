// Roncadelle shopping mall (profile 'arcade'): one suspended volume over a
// drive-under car park. gen.js draws the main walls, the flat roof (top+.05),
// the soffit and the pillars; this module adds, on each outer edge, a facade in
// metres along the wall (t from the edge start, y above the soffit, o out of the
// plaster, never more than MAX_OUT, never below the soffit) and, once per
// volume, a light roof: a glazed atrium over the main entrance, ridge
// skylights along the mall's axis and a few solar fields and plant boxes.
// One fictional name, no logos: a single sign over the main entrance.
// Everything goes into out.finiture (quads for the big surfaces) except the
// sign (pannello, one picture).

export const MAX_OUT = .6;
export const TARGET = [2990, 2850];          // the east car park the main facade looks at
export const SE = [Math.SQRT1_2, -Math.SQRT1_2];
export const SIGN = 'GIROTONDO    SHOPPING';
const BAY = 8.1;                              // structural grid of the cladding
const ROOF_MARGIN = 4;                        // roof objects keep this far from the eaves

const tone = {
  fascia: 0x5d6266, coping: 0xdcd8cf, pilaster: 0xc7c2b8, joint: 0x9c968b,
  glass: 0x2b3f4a, glassLight: 0x557482, frame: 0x8d9396, portal: 0xe9e6df,
  green: [0x2f4a2c, 0x3f6233, 0x56793c, 0x6d8c45], planter: 0x6a6158,
  red: [0xa93f2c, 0xc2573c, 0xd98a62], pastel: [0xe7e1d3, 0x9fb7c4, 0xd9b8a6, 0xc9cdb0],
  skylight: 0x8fb3cf, skyFrame: 0xb8bcbd, solar: 0x2c3a52, solarFrame: 0x7f868c,
  plant: 0xa9aaa6, plantTop: 0x8e918f, atrium: 0x6f93a6, atriumTop: 0x9cc0d2,
};

// ------------------------------------------------------------------ geometry helpers
function frames(ring) {
  return ring.map((a, i) => {
    const b = ring[(i+1) % ring.length], L = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1;
    const dx = (b[0]-a[0])/L, dy = (b[1]-a[1])/L;
    return { i, L, ax: a[0], ay: a[1], dx, dy, nx: dy, ny: -dx, mx: (a[0]+b[0])/2, my: (a[1]+b[1])/2 };
  });
}
export function pointIn(x, y, ring) {
  let c = false;
  for (let i = 0, j = ring.length-1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i], [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < (xj-xi)*(y-yi)/(yj-yi)+xi) c = !c;
  }
  return c;
}
export function boundaryDist(x, y, ring) {
  let d = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i+1) % ring.length];
    const ex = b[0]-a[0], ey = b[1]-a[1], l2 = ex*ex+ey*ey || 1;
    const t = Math.max(0, Math.min(1, ((x-a[0])*ex+(y-a[1])*ey)/l2));
    d = Math.min(d, Math.hypot(x-a[0]-t*ex, y-a[1]-t*ey));
  }
  return d;
}
function segDist(e, p) {
  const t = Math.max(0, Math.min(e.L, (p[0]-e.ax)*e.dx+(p[1]-e.ay)*e.dy));
  return [Math.hypot(e.ax+e.dx*t-p[0], e.ay+e.dy*t-p[1]), t];
}

// ------------------------------------------------------------------ layout (once per ring)
const cache = new WeakMap();
export function arcadeLayout(v) {
  const ring = v.anelli[0];
  if (cache.has(ring)) return cache.get(ring);
  const target = v.survey?.target || TARGET;
  const F = frames(ring);
  const front = new Set(F.filter(e => e.L >= 6 && e.nx*SE[0]+e.ny*SE[1] > .3 &&
    Math.hypot(e.mx-target[0], e.my-target[1]) < 140).map(e => e.i));
  // main entrance: the front edge, long enough for the portal, nearest the target
  let main = -1, best = Infinity, at = 0;
  for (const e of F) {
    if (!front.has(e.i) || e.L < 24) continue;
    const [d, t] = segDist(e, target);
    if (d < best) { best = d; main = e.i; at = t; }
  }
  const portalW = 16;
  if (main >= 0) at = Math.min(Math.max(at, portalW/2+2), F[main].L-portalW/2-2);
  // perimeter position of each edge start: the bays' rhythm runs round the corners
  const s0 = []; let acc = 0;
  for (const e of F) { s0.push(acc); acc += e.L; }
  const L = { ring, F, front, main, at, portalW, s0, perimeter: acc };
  cache.set(ring, L);
  return L;
}

// ------------------------------------------------------------------ the wall
export function arcadeWall({ v, E, i, out, vid, z, obox, quad, pannello, cartello }) {
  const s = v && v.survey;
  if (!s || s.profile !== 'arcade') return false;
  const L = E.L, H = v.h;
  if (!(L > .05) || !(H > 3)) return true;
  const lay = arcadeLayout(v);
  const B = out.finiture;
  const P = (t, y, o) => [E.ax+E.dx*t+E.nx*o, z+y, -(E.ay+E.dy*t+E.ny*o)];
  // clamp to the wall; a part standing out keeps clear of the corners by its own depth
  const span = (t0, t1, o) => {
    const m = Math.min(o, MAX_OUT)+.02;
    return [Math.max(m, t0), Math.min(L-m, t1)];
  };
  const face = (t0, t1, y0, y1, o, colour) => {           // flat panel facing out, two triangles
    [t0, t1] = span(t0, t1, o);
    y0 = Math.max(0, y0); y1 = Math.min(H, y1); o = Math.min(MAX_OUT, o);
    if (t1-t0 < 1e-3 || y1-y0 < 1e-3) return;
    quad(B, P(t0, y0, o), P(t1, y0, o), P(t1, y1, o), P(t0, y1, o), colour, vid);
  };
  const box = (t0, t1, y0, y1, o1, colour, o0 = 0) => {   // a real box, for the few parts with depth
    [t0, t1] = span(t0, t1, o1);
    y0 = Math.max(0, y0); y1 = Math.min(H, y1); o1 = Math.min(MAX_OUT, o1);
    if (t1-t0 < 1e-3 || y1-y0 < 1e-3 || o1-o0 < 1e-3) return;
    obox(B, E, t0, t1, z+y0, z+y1, o0, o1, colour, vid);
  };

  // every edge: steel fascia over the soffit, coping, two floor lines
  box(0, L, 0, .55, .2, tone.fascia);
  box(0, L, H-.5, H, .24, tone.coping);
  if (L > 2) for (const y of [4.7, 8.9]) face(0, L, y, y+.14, .03, tone.joint);

  const isFront = lay.front.has(i);
  if (!isFront) {
    if (L < 6) return true;
    // cladding grid; the long blind sides get a pastel stripe band under the coping
    const n = Math.max(1, Math.round(L/BAY)), bw = L/n;
    for (let j = 1; j < n; j++) face(j*bw-.22, j*bw+.22, .55, H-.5, .05, tone.pilaster);
    if (L >= 25) {
      const k0 = Math.round(lay.s0[i]/3);
      for (let t = 1.5, k = 0; t+3 <= L-1.5; t += 3.2, k++)
        face(t, t+3, H-3.1, H-.75, .07, tone.pastel[(k0+k) % tone.pastel.length]);
    }
    return true;
  }

  // ---------------------------------------------------------------- the front
  const main = i === lay.main;
  const pl = main ? lay.at-lay.portalW/2 : -1, pr = main ? lay.at+lay.portalW/2 : -1;
  const n = Math.max(1, Math.round((L-1.2)/BAY)), bw = (L-1.2)/n;
  const kinds = ['glass', 'green', 'glass', 'panel', 'glass', 'pastel', 'green', 'glass', 'panel'];
  const k0 = Math.round(lay.s0[i]/BAY);
  for (let j = 0; j <= n; j++) {                           // white piers between the bays
    const t = .6+j*bw;
    if (main && t > pl-1 && t < pr+1) continue;
    face(t-.3, t+.3, .55, H-.5, .16, tone.portal);
  }
  for (let j = 0; j < n; j++) {
    const a = .6+j*bw+.35, b = .6+(j+1)*bw-.35;
    if (main && b > pl-.6 && a < pr+.6) continue;          // the portal takes these bays
    const kind = kinds[(k0+j) % kinds.length];
    if (kind === 'glass') {
      // two storeys of shop windows with a slim frame
      face(a, b, 1.1, H-1.3, .06, tone.glass);
      face(a, b, 1.1, 1.55, .08, tone.frame);
      for (const y of [4.6, 8.8]) face(a, b, y, y+.18, .1, tone.frame);
      const m = Math.max(2, Math.round((b-a)/1.6));
      for (let q = 1; q < m; q++) { const t = a+(b-a)*q/m; face(t-.04, t+.04, 1.55, H-1.3, .1, tone.frame); }
      face(a+.2, b-.2, 1.55, 3.9, .07, tone.glassLight);  // lit shop interior
    } else if (kind === 'green') {
      // vertical garden on a steel frame, a planter at its foot
      face(a, b, 1.0, H-1.1, .06, tone.green[0]);
      face(a-.05, b+.05, .7, 1.3, .2, tone.planter);
      let seed = (k0+j)*97+13;
      const rnd = () => (seed = (seed*16807) % 2147483647)/2147483647;
      for (let q = 0; q < 14; q++) {
        const w = 1.0+rnd()*1.8, h = .9+rnd()*1.6;
        const t = a+rnd()*(b-a-w), y = 1.3+rnd()*(H-2.6-h);
        face(t, t+w, y, y+h, .1+rnd()*.12, tone.green[1+(q % 3)]);
      }
    } else if (kind === 'panel') {
      // patterned terracotta fins in three tones, stepped in depth
      for (let t = a, q = 0; t+.42 <= b; t += .62, q++)
        face(t, t+.42, 1.0, H-1.1, .08+(q % 3)*.07, tone.red[q % 3]);
    } else {
      // pastel cladding squares, offset course by course
      for (let y = 1.0, r = 0; y+2.2 <= H-1.0; y += 2.4, r++)
        for (let t = a+(r % 2)*1.2, q = 0; t+2.2 <= b; t += 2.4, q++)
          face(t, t+2.2, y, y+2.2, .06, tone.pastel[(r+q) % tone.pastel.length]);
    }
  }

  if (main) {
    // glazed entrance portal: white frame standing out, curtain wall, a sign at the top
    box(pl-.9, pl, .55, H, MAX_OUT, tone.portal);
    box(pr, pr+.9, .55, H, MAX_OUT, tone.portal);
    box(pl-.9, pr+.9, H-2.1, H, MAX_OUT, tone.portal, .3);
    face(pl, pr, .55, H-2.1, .12, tone.glass);
    for (let t = pl+2; t < pr-.5; t += 2) face(t-.05, t+.05, .55, H-2.1, .18, tone.frame);
    for (let y = 3.1; y < H-2.4; y += 2.6) face(pl, pr, y, y+.1, .2, tone.frame);
    face(pl+5, pr-5, .55, 3.4, .14, tone.glassLight);      // doors
    if (typeof document !== 'undefined') {
      const w = lay.portalW-1, h = 1.3;
      const url = cartello(SIGN, { fondo: '#e9e6df', colore: '#3b4a52', w: 1024, h: Math.round(1024*h/w) });
      pannello(out, E, lay.at-w/2, lay.at+w/2, z+H-1.75, z+H-1.75+h, MAX_OUT, url, vid);
    }
    roof({ v, lay, B, quad, z, H, vid });
  }
  return true;
}

// ------------------------------------------------------------------ the roof (drawn with the main edge)
function roof({ v, lay, B, quad, z, H, vid }) {
  const { ring, F } = lay;
  const h0 = z+H+.05;
  // quad facing `want` (a direction in plan+up), whatever the corner order
  const q4 = (a, b, c, d, colour, want) => {
    const u = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], w = [d[0]-a[0], d[1]-a[1], d[2]-a[2]];
    const n = [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]];
    if (n[0]*want[0]+n[1]*want[1]+n[2]*want[2] < 0) quad(B, a, d, c, b, colour, vid);
    else quad(B, a, b, c, d, colour, vid);
  };
  // a frame in plan: origin (cx,cy), axis (ux,uy); R(s,r,h) -> world
  const frame = (cx, cy, ux, uy) => {
    const wx = -uy, wy = ux;
    const R = (s, r, h) => [cx+ux*s+wx*r, h, -(cy+uy*s+wy*r)];
    const dirOf = (s, r) => [ux*s+wx*r, 0, -(uy*s+wy*r)];
    const fits = (s0, s1, r0, r1) => {
      for (const [s, r] of [[s0, r0], [s1, r0], [s1, r1], [s0, r1], [(s0+s1)/2, (r0+r1)/2], [(s0+s1)/2, r0], [(s0+s1)/2, r1], [s0, (r0+r1)/2], [s1, (r0+r1)/2]]) {
        const x = cx+ux*s+wx*r, y = cy+uy*s+wy*r;
        if (!pointIn(x, y, ring) || boundaryDist(x, y, ring) < ROOF_MARGIN) return false;
      }
      return true;
    };
    return { R, dirOf, fits, toPlan: (s, r) => [cx+ux*s+wx*r, cy+uy*s+wy*r] };
  };
  const taken = [];                         // plan circles already used (centre, radius)
  const free = (x, y, rad) => taken.every(([a, b, c]) => Math.hypot(x-a, y-b) > rad+c);
  // a box standing on the roof: top and four sides
  const block = (f, s0, s1, r0, r1, ha, hb, side, top) => {
    const c = [[s0, r0], [s1, r0], [s1, r1], [s0, r1]];
    q4(f.R(s0, r0, hb), f.R(s1, r0, hb), f.R(s1, r1, hb), f.R(s0, r1, hb), top, [0, 1, 0]);
    for (let k = 0; k < 4; k++) {
      const [sa, ra] = c[k], [sb, rb] = c[(k+1) % 4];
      const out = f.dirOf((sa+sb)/2-(s0+s1)/2, (ra+rb)/2-(r0+r1)/2);
      q4(f.R(sa, ra, ha), f.R(sb, rb, ha), f.R(sb, rb, hb), f.R(sa, ra, hb), side, out);
    }
  };

  // 1. glazed atrium behind the entrance, aligned with the main facade
  const M = F[lay.main];
  const ex = M.ax+M.dx*lay.at, ey = M.ay+M.dy*lay.at;
  for (const back of [16, 20, 26]) {
    const f = frame(ex-M.nx*back, ey-M.ny*back, M.dx, M.dy);
    if (!f.fits(-9, 9, -7, 7)) continue;
    const ht = h0+3.4;
    block(f, -9, 9, -7, 7, h0, ht, tone.atrium, tone.atriumTop);
    // mullions on the four glass walls and a ridge frame
    for (let s = -7; s <= 7.01; s += 2) for (const r of [-7.04, 7.04])
      q4(f.R(s-.06, r, h0), f.R(s+.06, r, h0), f.R(s+.06, r, ht), f.R(s-.06, r, ht), tone.frame, f.dirOf(0, r));
    for (let r = -5; r <= 5.01; r += 2) for (const s of [-9.04, 9.04])
      q4(f.R(s, r-.06, h0), f.R(s, r+.06, h0), f.R(s, r+.06, ht), f.R(s, r-.06, ht), tone.frame, f.dirOf(s, 0));
    for (let s = -8; s <= 8.01; s += 2) q4(f.R(s-.08, -7, ht+.01), f.R(s+.08, -7, ht+.01), f.R(s+.08, 7, ht+.01), f.R(s-.08, 7, ht+.01), tone.frame, [0, 1, 0]);
    const [px, py] = f.toPlan(0, 0);
    taken.push([px, py, 14]);
    break;
  }

  // 2. the mall's axis: its longest edge; skylights, solar fields and plant on a grid along it
  let ax = F[0];
  for (const e of F) if (e.L > ax.L) ax = e;
  let ux = ax.dx, uy = ax.dy;
  if (uy < 0) { ux = -ux; uy = -uy; }
  let cx = 0, cy = 0;
  for (const p of ring) { cx += p[0]; cy += p[1]; }
  cx /= ring.length; cy /= ring.length;
  const f = frame(cx, cy, ux, uy);
  let sMin = Infinity, sMax = -Infinity, rMin = Infinity, rMax = -Infinity;
  for (const p of ring) {
    const s = (p[0]-cx)*ux+(p[1]-cy)*uy, r = -(p[0]-cx)*uy+(p[1]-cy)*ux;
    sMin = Math.min(sMin, s); sMax = Math.max(sMax, s); rMin = Math.min(rMin, r); rMax = Math.max(rMax, r);
  }
  let budget = 900;                          // quads on the roof
  const ridge = (s0, s1, r0, r1, h) => {     // a ridge skylight along s, glazed slopes and a frame
    const rm = (r0+r1)/2, hb = h0+.35, ht = hb+h;
    q4(f.R(s0, r0, h0), f.R(s1, r0, h0), f.R(s1, r1, h0), f.R(s0, r1, h0), tone.skyFrame, [0, 1, 0]);
    for (const [ra, sg] of [[r0, -1], [r1, 1]]) {
      q4(f.R(s0, ra, h0), f.R(s1, ra, h0), f.R(s1, ra, hb), f.R(s0, ra, hb), tone.skyFrame, f.dirOf(0, sg));
      q4(f.R(s0, ra, hb), f.R(s1, ra, hb), f.R(s1, rm, ht), f.R(s0, rm, ht), tone.skylight, [0, 1, 0]);
    }
    budget -= 5;
  };
  // One interleaved grid along the axis, 34 m x 24 m cells: a ridge skylight
  // strip (22 x 4.4) as on the photos, a solar field behind it (16 x 11) in
  // every other cell, a plant box in the gap between strips (6 x 4).
  // The cells never overlap; only the atrium is checked by distance.
  const inCell = (s0, s1, r0, r1, rad) => {
    const [x, y] = f.toPlan((s0+s1)/2, (r0+r1)/2);
    return free(x, y, rad) && f.fits(s0, s1, r0, r1);
  };
  let row = 0;
  for (let r = rMin+10; r < rMax-6; r += 24, row++) {
    let col = 0;
    for (let s = sMin+8; s < sMax-8; s += 34, col++) {
      if (budget < 30) break;
      if (inCell(s, s+22, r, r+4.4, 11)) ridge(s, s+22, r, r+4.4, .9);
      if ((row+col) % 2 === 0 && inCell(s+3, s+19, r+7, r+18, 9)) {
        for (let q = r+7; q+2 <= r+18; q += 2.8) {
          q4(f.R(s+3, q, h0+.25), f.R(s+19, q, h0+.25), f.R(s+19, q+2, h0+.6), f.R(s+3, q+2, h0+.6), tone.solar, [0, 1, 0]);
          q4(f.R(s+3, q+2, h0+.08), f.R(s+19, q+2, h0+.08), f.R(s+19, q+2, h0+.6), f.R(s+3, q+2, h0+.6), tone.solarFrame, f.dirOf(0, 1));
          budget -= 2;
        }
      }
      if ((row+col) % 3 === 1 && inCell(s+25, s+31, r+8, r+12, 5)) {
        block(f, s+25, s+31, r+8, r+12, h0, h0+2.2, tone.plant, tone.plantTop);
        budget -= 5;
      }
    }
  }
}

// Upper open car park. Bay axes follow the two surveyed kerbs of w500000315.
// The lower parking aisles and their collision surface are independent.
export function parkingBays(visit) {
  for (let row=0; row<13; row++) for (let side=0;side<2;side++) {
    const start=10+16.4*row+5*side;
    for (let i=0;i<15;i++) {
      const along=start+2.5, depth=10+i*2.6;
      visit(2984.9+.44*along-.898*depth,2716.7+.898*along+.44*depth,
        Math.atan2(.898,.44)+side*Math.PI,(row*31+i*19+i*row+side*23)%17<5);
    }
  }
}

// The only long straight edge of w500000315 faces the approach from
// w500000288. Use the same opening for the visible rim and the car.
const entry = 8.2, halfWidth = 2.8, radius = 5.8;
function rim(length) {
  const offset = halfWidth + .4;
  return length>200 ? [[0,entry-offset],[entry+offset,length]] : [[0,length]];
}

export function parkingAccess(ring, height) {
  const barriers = [], supports = [];
  let ramp;
  for (const e of frames(ring)) {
    const at = (s,d,h) => [e.ax+e.dx*s+e.nx*d,e.ay+e.dy*s+e.ny*d,h];
    for (const [a,b] of rim(e.L)) barriers.push([at(a,0,height),at(b,0,height)]);
    if (e.L<=200) continue;
    // w500000290. Ease from the lower asphalt over 60 m, finishing
    // the climb before the tight turn. Bridge stations are slab levels.
    const pts = [];
    for (let i=0;i<=30;i++) {
      const t=i/30;
      pts.push(at(entry+radius+60-2*i,radius,123.99+(height-123.99)*t*t*(3-2*t)-.12));
    }
    for (let i=1;i<=12;i++) {
      const angle=Math.PI*i/24;
      pts.push(at(entry+radius*(1-Math.sin(angle)),radius*Math.cos(angle),height-.12));
    }
    // Paired posts on the verges leave the lower lane and its lateral
    // exit (station 24) open. Reuse the garage column instances.
    for (const i of [21,30]) for (const side of [-1,1])
      supports.push(at(entry+radius+60-2*i,radius+side*(halfWidth+.28),pts[i][2]-.65));
    ramp={w:halfWidth*2,pts,pile:[]};
  }
  return {barriers,ramp,supports};
}

export function parkingWall({v,E,i,out,vid,z,obox,quad}) {
  const B=out.finiture, top=z+v.h+.05;
  if (E.L>40) for (const [a,b] of rim(E.L)) {
    obox(B,E,a,b,top-.10,top+.72,-.18,.01,0xb7b5ac,vid);
    obox(B,E,a,b,top+.72,top+.81,-.19,.02,0x535960,vid);
    for(let s=a;s<b;s+=5)
      obox(B,E,s,s+.09,top+.76,top+1.12,-.14,-.05,0x424e56,vid);
    obox(B,E,a,b,top+1.08,top+1.15,-.14,-.05,0x424e56,vid);
  }
  if (i===0) parkingBays((x,y)=>{
    const at=(a,d)=>[x+.44*a-.898*d,top+.021,-(y+.898*a+.44*d)];
    quad(B,at(-2.44,-1.34),at(2.44,-1.34),at(2.44,-1.23),at(-2.44,-1.23),0xece9df,vid);
  });
  return true;
}
