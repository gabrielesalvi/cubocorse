// Walls of the tall bell towers and historical towers of Brescia.
// v.survey.kind: 'belfry' (church campanile), 'pallata', 'broletto', 'francesi'.
// Facade only, in metres local to an outward-facing edge: nothing rises above
// v.h or passes the ends of the edge. Roofs and merlons belong to the caller.
// The proportions are estimates for each architectural type.
const DARK = 0x23211f, BRONZE = 0x6b5a35, IRON = 0x2b2b2a, DIAL = 0xe9e3d2;

// wall, trim, joint (scattered darker stones), light (scattered paler stones)
const STONES = {
  pallata:  { wall:0xa59a86, trim:0xd3cab7, joint:0x8d8372, light:0xb9ae99 },
  broletto: { wall:0x988d7b, trim:0xc9bfab, joint:0x7f7565, light:0xada28e },
  francesi: { wall:0x9c9688, trim:0xb9b3a4, joint:0x827c70, light:0xaea899 },
};
const CAMPANILI = [
  { wall:0xd9c7a3, trim:0xe8dfcb },                                // ochre plaster
  { wall:0xb3a894, trim:0xd8cfbd, joint:0x9a8f7c, light:0xc4baa6 }, // exposed stone
  { wall:0xa8745a, trim:0xd9cdb8, joint:0x94624a, light:0xb7836a }, // brick
  { wall:0xd8d0bf, trim:0xc2b7a1 },                                // pale plaster
];

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
function hash(text) {
  let h = 2166136261;
  for (const c of String(text)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}
function longestEdge(ring) {
  let best = 0, length = -1;
  ring.forEach((a, i) => {
    const b = ring[(i+1) % ring.length], l = Math.hypot(b[0]-a[0], b[1]-a[1]);
    if (l > length + .01) { length = l; best = i; }
  });
  return best;
}

export function belfryWall({ v, E, i, out, vid, z, quad, obox, lod = 2 }) {
  const kind = v.survey?.kind, L = E.L, H = v.h, B = out.finiture;
  if (kind !== 'belfry' && !Object.hasOwn(STONES, kind)) return false;
  if (!(L > .05) || !(H > 6)) return false;
  const full = lod >= 2, seed = hash(v.id);
  const style = STONES[kind] || CAMPANILI[seed % CAMPANILI.length];
  const { trim } = style, wall = v.survey.colour ? Number(v.survey.colour) || style.wall : style.wall;
  const front = v.survey.front ?? longestEdge(v.anelli[0]);
  const foot = Math.min(0, (v.zmin ?? v.z) - v.z) - .5;
  // Top of the neighbour leaning on this side: no opening below it.
  const blind = v.lati?.[i]?.[0] ? v.lati[i][0] - v.z : 0;

  const point = (x, y, d) => [E.ax+E.dx*x+E.nx*d, z+y, -E.ay-E.dy*x-E.ny*d];
  const face = (a, b, c, d, colour) => quad(B, point(...a), point(...b), point(...c), point(...d), colour, vid);
  const rect = (a, b, y, h, colour, d) => {
    a = Math.max(0, a); b = Math.min(L, b); h = Math.min(H, h);
    if (b-a > .01 && h-y > .01) face([a,y,d], [b,y,d], [b,h,d], [a,h,d], colour);
  };
  const beam = (a, b, y, h, colour, depth) => {
    a = Math.max(0, a); b = Math.min(L, b); h = Math.min(H, h);
    if (b-a > .01 && h-y > .01) obox(B, E, a, b, z+y, z+h, .015, depth, colour, vid);
  };
  // Fan of a half circle (turn = PI) or of a whole one (turn = 2 PI).
  const fan = (x, y, r, colour, d, turn = Math.PI) => {
    const n = (full ? 10 : 4) * (turn > 4 ? 2 : 1);
    const at = k => [x+r*Math.cos(turn*k/n), y+r*Math.sin(turn*k/n), d];
    for (let k = 0; k < n; k += 2) face([x,y,d], at(k), at(k+1), at(k+2), colour);
  };
  // Voussoirs around an arch, alternating two stones.
  const archivolt = (x, y, r, width, c0, c1, d) => {
    const n = 9, at = (k, q) => [x+q*Math.cos(Math.PI*k/n), y+q*Math.sin(Math.PI*k/n), d];
    for (let k = 0; k < n; k++) face(at(k,r), at(k,r+width), at(k+1,r+width), at(k+1,r), k%2 ? c1 : c0);
  };
  // y: sill, spring: where the round head starts.
  const arched = (x, r, y, spring, frame, d = .09) => {
    if (y < blind+.3 || spring <= y || spring+r+frame > H || x-r-frame < 0 || x+r+frame > L) return false;
    if (full && frame) {
      beam(x-r-frame, x-r, y, spring, trim, d+.1);
      beam(x+r, x+r+frame, y, spring, trim, d+.1);
      archivolt(x, spring, r, frame, trim, style.light ?? wall, d+.1);
    }
    rect(x-r, x+r, y, spring, DARK, d);
    fan(x, spring, r, DARK, d);
    return true;
  };
  const slit = (x, y, w, h) => {
    if (y < blind+.3 || y+h > H-1 || x-w < .1 || x+w > L-.1) return;
    if (full) rect(x-w/2-.14, x+w/2+.14, y-.16, y+h+.16, trim, .075);
    rect(x-w/2, x+w/2, y, y+h, DARK, .11);
  };
  const clock = (y, r) => {
    const x = L/2;
    if (y-r < blind+.3 || y+r > H-.3 || r+.3 > L/2) return;
    fan(x, y, r+.16, trim, .1, Math.PI*2);
    fan(x, y, r, DIAL, .15, Math.PI*2);
    if (!full) return;
    for (let k = 0; k < 12; k++) {
      const a = k*Math.PI/6, s = k%3 ? .035 : .06, u = x+r*.84*Math.cos(a), w = y+r*.84*Math.sin(a);
      rect(u-s, u+s, w-s, w+s, IRON, .18);
    }
    rect(x-.035, x+.035, y, y+r*.72, IRON, .2);
    rect(x, x+r*.5, y-.045, y+.045, IRON, .21);
  };
  // Squared corner stones, long and short in turn; one strip from afar.
  const quoins = (from, to, width, step) => {
    if (L < width*3.2) return;
    if (!full) {
      rect(0, width*.8, from, to, trim, .07);
      rect(L-width*.8, L, from, to, trim, .07);
      return;
    }
    const n = Math.max(1, Math.round((to-from)/step)), h = (to-from)/n;
    for (let k = 0; k < n; k++) {
      const y = from+k*h, w = (k+i)%2 ? width : width*.62;
      rect(0, w, y+.03, y+h-.03, trim, .07);
      rect(L-w, L, y+.03, y+h-.03, trim, .07);
    }
  };
  // Scattered stones break the flat sheet; the layout is the same at each load.
  const rubble = (from, to, count) => {
    if (!full || !style.joint || L < 1.2 || to-from < 1) return;
    let s = (seed ^ Math.imul(i+1, 2654435761)) >>> 0;
    const next = () => (s = (Math.imul(s, 1664525)+1013904223) >>> 0) / 4294967296;
    for (let k = 0; k < count; k++) {
      const w = .35+next()*.5, h = .18+next()*.2;
      const x = next()*Math.max(0, L-w), y = from+next()*(to-from-h);
      rect(x, x+w, y, y+h, k%2 ? style.joint : style.light, k%2 ? .048 : .058);
    }
  };
  // Sloping foot, closed at both ends.
  const scarp = (top, depth) => {
    const d = .04;
    face([0,foot,depth], [L,foot,depth], [L,top,d], [0,top,d], style.joint ?? trim);
    face([0,foot,0], [0,foot,depth], [0,top,d], [0,top,0], trim);
    face([L,foot,depth], [L,foot,0], [L,top,0], [L,top,d], trim);
  };
  // Corbels under the parapet that carries the battlements.
  const corbels = (y, height, depth, pitch) => {
    beam(0, L, y+height, H, trim, depth);
    if (!full) { rect(0, L, y, y+height, style.joint ?? wall, .08); return; }
    const n = Math.max(1, Math.round(L/pitch)), step = L/n;
    for (let k = 0; k < n; k++) {
      const x = (k+.5)*step;
      beam(x-step*.2, x+step*.2, y+height*.45, y+height, trim, depth*.9);
      beam(x-step*.15, x+step*.15, y, y+height*.45, trim, depth*.5);
    }
  };

  rect(0, L, foot, H, wall, .035);

  if (kind === 'pallata') {
    // Massive rough shaft, pale corner stones, few slits, a clock, corbelled top.
    const crown = H-clamp(H*.07, 1.4, 2.8);
    scarp(Math.min(3.2, H*.12), .42);
    rubble(3.4, crown, 34);
    quoins(Math.min(3.2, H*.12), crown, Math.min(1.15, L*.2), .72);
    corbels(crown, Math.min(1, (H-crown)*.5), .42, .95);
    if (L > 3) {
      for (const f of [.3, .48, .62]) slit(L/2, H*f, .32, 1.25);
      if (i === front) clock(crown-2.8, Math.min(1.93, L*.23));
      else slit(L/2, crown-3, .55, 1.3);
    }
  } else if (kind === 'broletto') {
    // Communal tower: plain stone shaft and one tall arch on each side of the
    // bell chamber, between string courses, under a corbelled parapet.
    const crown = H-clamp(H*.05, 1.2, 2.2), room = clamp(H*.19, 3.5, 8.5), sill = crown-room;
    rubble(1, sill-.4, 38);
    quoins(0, crown, Math.min(.95, L*.17), .6);
    beam(0, L, sill-.35, sill, trim, .24);
    corbels(crown, Math.min(.75, (H-crown)*.45), .34, .8);
    if (L > 2.4) {
      const r = Math.min(L*.21, 1.45, room*.22), spring = crown-.55-r-.34;
      if (arched(L/2, r, sill+.15, spring, .32) && full) {
        beam(L/2-r, L/2+r, sill+.15, sill+1.05, trim, .16);
        bell(L/2, spring-.15, r*.55);
        beam(L/2-r-.45, L/2-r+.05, spring-.16, spring+.04, trim, .28);
        beam(L/2+r-.05, L/2+r+.45, spring-.16, spring+.04, trim, .28);
      }
      for (const f of [.28, .44, .6]) slit(L/2, H*f, .3, 1.15);
    }
  } else if (kind === 'francesi') {
    // Castle tower: no bells and no clock. Scarped foot, round moulding, gun
    // slits. On a many-sided ring the slits fall on one face out of three.
    const cordon = H*.3, crown = H-clamp(H*.06, 1.1, 2.2);
    scarp(cordon, .48);
    beam(0, L, cordon, cordon+.32, trim, .3);
    rubble(cordon+.5, crown, Math.round(clamp(L*4, 4, 30)));
    quoins(cordon+.32, crown, Math.min(.9, L*.15), .68);
    corbels(crown, Math.min(.7, (H-crown)*.45), .36, .85);
    const many = v.anelli[0].length > 8;
    if (L > 1.1 && (!many || i%3 === 0)) {
      const n = L > 9 ? 2 : 1;
      for (let k = 0; k < n; k++) {
        const x = L*(k+.5)/n;
        for (const f of [.46, .7]) {
          slit(x, H*f, .22, 1.2);
          if (full && H*f > blind+.3 && L > 1.4) rect(x-.34, x+.34, H*f+.47, H*f+.69, DARK, .11);
        }
      }
    }
  } else {
    // Church campanile: shaft in panels, bell chamber with arches, deep cornice.
    const cornice = clamp(H*.025, .35, .8), crown = H-cornice;
    const room = clamp(Math.min(H*.23, L*1.5), 2.6, 8), sill = crown-room;
    const pilaster = Math.min(.7, L*.13), plinth = Math.min(1.4, H*.07);
    rect(0, L, foot, plinth, trim, .09);
    if (style.joint) rubble(plinth, sill-.4, 26);
    if (L > 2) {
      if (style.joint) quoins(plinth, sill-.3, pilaster*1.2, .55);
      else for (const x of [0, L-pilaster]) rect(x, x+pilaster, plinth, sill-.3, trim, .07);
      for (const x of [0, L-pilaster]) beam(x, x+pilaster, sill, crown, trim, .17);
      if (H > 18) beam(0, L, sill*.52, sill*.52+.24, trim, .19);
    }
    beam(0, L, sill-.3, sill, trim, .27);
    beam(0, L, crown, H-cornice*.45, trim, .26);
    beam(0, L, H-cornice*.45, H, trim, .46);
    if (L > 2) {
      const pair = L > 4.6 && seed%3 !== 0, centre = L/2;
      const inner = L-2*pilaster, frame = Math.min(.24, L*.05);
      const r = pair ? Math.min(inner*.17, 1) : Math.min(inner*.27, 1.35, room*.26);
      const gap = pair ? r+.17 : 0, spring = crown-.4-frame-r;
      for (const x of pair ? [centre-gap, centre+gap] : [centre]) {
        // The two lights share one small column, so a pair has no inner frame.
        if (!arched(x, r, sill+.12, spring, pair ? 0 : frame) || !full) continue;
        bell(x, spring-.1, r*.58);
        for (let k = 0; k <= 4; k++) {
          const u = x-r+.08+(2*r-.16)*k/4;
          rect(u-.045, u+.045, sill+.12, sill+.95, trim, .16);
        }
        beam(x-r, x+r, sill+.95, sill+1.08, trim, .22);
      }
      if (full && pair && sill+.12 >= blind+.3) {
        beam(centre-.13, centre+.13, sill+.12, spring-.15, trim, .24);
        beam(centre-.17, centre+.17, spring-.15, spring+.06, trim, .28);
        for (const x of [centre-gap, centre+gap]) archivolt(x, spring, r, .15, trim, trim, x < centre ? .17 : .175);
      }
      const dial = Math.min(1.05, L*.2);
      if (i === front && H > 16) clock(sill-.85-dial, dial);
      for (const f of [.24, .4, .68]) slit(L/2, sill*f, .28, .95);
    }
  }
  return true;

  // Dark bronze bell hung in the opening, only close to.
  function bell(x, y, r) {
    if (r < .2) return;
    const d = .12, h = r*1.5;
    face([x-r,y-h,d], [x+r,y-h,d], [x+r*.55,y,d], [x-r*.55,y,d], BRONZE);
    rect(x-r*1.5, x+r*1.5, y, y+.1, IRON, d);
  }
}
