// Roncadelle retail park: the big boxes of the furniture and the sports shop and the mall.
// Facade detail for a few surveyed volumes, matched by id AND by geometry
// (first vertex and vertex count), so a rebuilt map with other shapes simply
// gets no profile. Everything is drawn on the volume's own outer edges, in
// metres along the wall, inside the wall height and at most MAX_OUT in front of
// the plaster; only the main entrance canopy (facing the car park) reaches
// CANOPY_OUT. Names are playful distortions; no logos.

export const MAX_OUT = .35;
export const CANOPY_OUT = .9;

// target: a point in the car park the main entrance faces (from the tile's
// parcheggi/stalli). secondary: edges that carry a smaller sign.
export const SITES = {
  // The 20 m box around OSM n4642385882 (IKEA, 3045.69,3025.84); its DBT
  // volume carries the mall's OSM tags by mistake. The NE wall faces the
  // 167-stall car park.
  'RLB-30e613d0-baf3-4c54-9a9a-30ca2129048e': {
    brand: 'SVITOLA', role: 'store', first: [2989.81, 3106.81], n: 10, target: [3036, 3148],
    colour: '#40597a', band: '#c2a24e', accent: '#2c4260', sign: { fg: '#e3c766', bg: '#2c4260' },
    secondary: true,
  },
  // Decathlon, Via Enrico Mattei 33;35: the west wall faces the stalls.
  'RLB-c5170864-4b80-4cf5-a7ff-c52b50375a4e': {
    brand: 'SGAMBETTA', role: 'store', first: [2156.07, 2661.15], n: 5, target: [2050, 2652],
    colour: '#5d7f98', band: '#2e5170', accent: '#a9bfcd', sign: { fg: '#f4f6f4', bg: '#2e5170' },
    secondary: true,
  },
  'RLB-60fbe8cb-b3b4-4ca6-999a-b0ab6ea6dccd': {
    brand: 'SGAMBETTA', role: 'annex', first: [2143.68, 2641.1], n: 4,
    colour: '#6f8798', band: '#2e5170', accent: '#a9bfcd',
  },
};

const tone = {
  plinth: 0x55595b, joint: 0x2f3437, glass: 0x2b3f4a, glassLight: 0x4d6673, frame: 0x8d9396,
  steel: 0x9aa0a3, vent: 0x6c7275, louvre: 0x3e4447, roller: 0xa3a7a8, pier: 0xd8d4cc, canopy: 0xe6e3dc,
};
const hex = s => parseInt(String(s).slice(1), 16);

function ringOf(v) { return v && v.anelli && v.anelli[0]; }

// outward normal of edge i of a ring (x,y plane), whatever the winding
export function edgeFrames(ring) {
  let A = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i+1) % ring.length];
    A += a[0]*b[1]-b[0]*a[1];
  }
  const s = A > 0 ? 1 : -1;
  return ring.map((a, i) => {
    const b = ring[(i+1) % ring.length], L = Math.hypot(b[0]-a[0], b[1]-a[1]) || 1;
    const dx = (b[0]-a[0])/L, dy = (b[1]-a[1])/L;
    return { i, L, mx: (a[0]+b[0])/2, my: (a[1]+b[1])/2, nx: s*dy, ny: -s*dx };
  });
}

// the long edge looking most squarely at the car park
export function frontEdge(ring, target) {
  let best = -1, score = 0;
  for (const e of edgeFrames(ring)) {
    const tx = target[0]-e.mx, ty = target[1]-e.my, d = Math.hypot(tx, ty) || 1;
    const cos = (tx*e.nx+ty*e.ny)/d;
    if (cos <= .2 || e.L < 12) continue;
    const sc = e.L*cos;
    if (sc > score) { score = sc; best = e.i; }
  }
  return best;
}

export function retailProfile(v) {
  const site = v && SITES[v.id], ring = ringOf(v);
  if (!site || !ring || ring.length !== site.n) return null;
  if (Math.hypot(ring[0][0]-site.first[0], ring[0][1]-site.first[1]) > .5) return null;
  if (!(v.h > .5)) return null;
  const front = site.target ? frontEdge(ring, site.target) : -1;
  if (site.target && front < 0) return null;
  const frames = edgeFrames(ring);
  const secondary = site.secondary
    ? frames.filter(e => e.i !== front && e.L >= 40).map(e => e.i) : [];
  return {
    profile: 'retail-park', brand: site.brand, role: site.role, colour: site.colour,
    band: site.band, accent: site.accent, sign: site.sign || null, front, secondary,
  };
}

export function retailWall({ v, E, i, out, vid, z, obox, quad, pannello, cartello }) {
  const s = v && v.survey;
  if (!s || s.profile !== 'retail-park') return false;
  const L = E.L, H = v.h;
  if (!(L > .3) || !(H > .5)) return false;
  const B = out.finiture;
  const rect = (t0, t1, y0, y1, o1, colour, o0 = 0, cap = MAX_OUT) => {
    t0 = Math.max(0, t0); t1 = Math.min(L, t1);
    y0 = Math.max(0, y0); y1 = Math.min(H, y1); o1 = Math.min(cap, o1);
    if (t1-t0 < 1e-3 || y1-y0 < 1e-3 || o1-o0 < 1e-3) return;
    obox(B, E, t0, t1, z+y0, z+y1, o0, o1, colour, vid);
  };
  const band = hex(s.band), accent = hex(s.accent), main = i === s.front;
  const low = H < 3;                                    // a volume the DBT gives as a slab
  const bandH = low ? H*.45 : Math.min(3.2, H*.22);
  const top = H-bandH, plinth = low ? Math.min(.18, H*.15) : .6;

  // base, crown band, a thin accent line under it
  rect(0, L, 0, plinth, .05, tone.plinth);
  rect(0, L, top, H-.06, .07, band);
  rect(0, L, H-.06, H, .1, tone.steel);
  if (!low) rect(0, L, top-.18, top-.1, .08, accent);

  // vertical joints of the sandwich panels
  if (!low && L > 2) for (let t = 2.4; t < L-.3; t += 2.4) rect(t-.025, t+.025, plinth, top-.18, .03, tone.joint);

  if (s.role === 'annex') return true;

  if (main) {
    // glazed entrance with piers and a shallow canopy, facing the car park
    const w = Math.min(18, L*.32), x = L/2, l = x-w/2, r = x+w/2;
    const eh = low ? H*.5 : Math.min(5.2, top-.6);
    rect(l, r, plinth*0, eh, .02, tone.glass);
    for (let t = l; t <= r+1e-6; t += w/Math.max(2, Math.round(w/1.8)))
      rect(t-.04, t+.04, 0, eh, .06, tone.frame);
    if (!low) {
      rect(l, r, eh*.55, eh*.55+.06, .05, tone.frame);
      rect(l+w*.35, r-w*.35, 0, Math.min(2.6, eh-.3), .035, tone.glassLight);   // sliding doors
      rect(l-.4, r+.4, eh, eh+.35, CANOPY_OUT, tone.canopy, 0, CANOPY_OUT);
      for (const t of [l-.2, l+w/3, r-w/3, r+.2]) rect(t-.2, t+.2, 0, eh, CANOPY_OUT-.05, tone.pier, .45, CANOPY_OUT);
    }
  } else if (!low && L > 30) {
    // industrial vents high on the long sides, roller doors on the service walls
    for (let t = 12; t < L-10; t += 24) {
      rect(t-1.1, t+1.1, top-2.4, top-.9, .12, tone.vent);
      for (let y = top-2.3; y < top-1; y += .22) rect(t-1, t+1, y, y+.08, .18, tone.louvre);
    }
    if (!s.secondary.includes(i) && s.role === 'store') for (let t = L*.3; t < L*.8; t += L*.25) {
      rect(t-2, t+2, 0, Math.min(4.6, top-1), .05, tone.roller);
      for (let y = .3; y < Math.min(4.4, top-1.2); y += .3) rect(t-1.95, t+1.95, y, y+.04, .07, tone.joint);
    }
  }

  // stylized signage on the band, never wider than the wall
  if (s.sign && (main || s.secondary.includes(i)) && typeof document !== 'undefined') {
    const name = s.brand.split('').join(' ');
    const h = Math.min(main ? bandH*.88 : bandH*.7, 3.4), w = Math.min(L*(main ? .55 : .4), h*name.length*.42);
    if (w > 1 && h > .2) {
      const url = cartello(name, { fondo: s.sign.bg, colore: s.sign.fg, w: 1024, h: Math.max(64, Math.round(1024*h/w)) });
      const c = main ? L/2 : L/2, y0 = top+(bandH-h)/2;
      pannello(out, E, c-w/2, c+w/2, z+y0, z+y0+h, .16, url, vid);
    }
  }
  return true;
}
