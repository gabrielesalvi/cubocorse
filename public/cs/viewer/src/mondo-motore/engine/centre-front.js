import { labelFor, shopPanel } from './shopfronts.js';
// Street front of a building in the historic centre of Brescia, drawn from explicit choices read on photos
// (v.survey, profile 'brescia-centre'). Everything goes into the district's existing trims (out.finiture):
// lettering and displays share a district texture. Dimensions in metres along the outward edge: t along the wall, y above the wall's base,
// o out of the wall (never more than MAX_OUT). Overlapping parts sit at distinct depths, so nothing z-fights.
const MAX_OUT = .2, CAP = 300;
const TRIM = { stone: 0xd8cdb4, cream: 0xebdfc0, white: 0xf1eee6 };
const WOOD = { green: 0x2e4a3b, brown: 0x5b3b27, grey: 0x6d716d };
const IRON = 0x2b2e2d, GLASS = 0x2a3d47, BASE = 0xa39a8a, SHADOW = 0x1d1a18;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
function shade(c, k) {
  const f = x => clamp(Math.round(x*k), 0, 255);
  return (f(c>>16&255)<<16) | (f(c>>8&255)<<8) | f(c&255);
}
function parseColour(s, fallback) {
  return typeof s === 'string' && /^#[0-9a-f]{6}$/i.test(s) ? parseInt(s.slice(1), 16) : fallback;
}

export function centreFront({ v, E, i, out, vid, z, obox, quad }) {
  const s = v && v.survey;
  if (!s || s.profile !== 'brescia-centre' || s.front !== i || !E) return false;
  const L = E.L, H = v.h;
  if (!(L >= .8) || !(H >= 2.2)) return false;
  const B = out.finiture;
  const trim = TRIM[s.trim] ?? TRIM.stone, wood = WOOD[s.wood] ?? WOOD.green;
  const plaster = parseColour(s.colour, 0xd9b48a);
  const frame = s.wood === 'grey' ? 0xe6e2d8 : wood;
  let count = 0;

  // Every part is clipped to the wall; past the budget, details are dropped instead of drawn.
  const box = (t0, t1, y0, y1, o0, o1, colour) => {
    t0 = Math.max(t0, 0); t1 = Math.min(t1, L); y0 = Math.max(y0, 0); y1 = Math.min(y1, H); o1 = Math.min(o1, MAX_OUT);
    if (!(t1-t0 > .005 && y1-y0 > .005 && o1 > o0) || count >= CAP) return;
    count++;
    obox(B, E, t0, t1, z+y0, z+y1, o0, o1, colour, vid);
  };
  const at = (x, w, y0, y1, o0, o1, colour) => box(x-w/2, x+w/2, y0, y1, o0, o1, colour);
  const point = (t, y, o) => [E.ax+E.dx*t+E.nx*o, z+y, -E.ay-E.dy*t-E.ny*o];
  const face = (a, b, d, e, colour) => {
    if (count >= CAP) return;
    count++;
    quad(B, point(...a), point(...b), point(...d), point(...e), colour, vid);
  };

  // Floors and columns: integers, bounded so a huge or tiny wall stays cheap and legible.
  let floors = Number.isFinite(v.piani) && v.piani >= 1 ? Math.round(v.piani) : Math.round(H/3.1);
  floors = clamp(Math.min(floors, Math.floor(H/2.4)), 1, 7);
  const fh = H/floors;
  const cols = clamp(Math.round(Number(s.columns) || 1), 1, Math.max(1, Math.min(9, Math.floor(L/.9))));
  const cw = L/cols;
  const portal = Number.isInteger(s.portal) && s.portal >= 0 && s.portal < cols ? s.portal : -1;
  const rich = cols*(floors-1) <= 12;                       // full detail on ordinary fronts
  const eaveH = Math.min(.42, H*.08);
  const gaps = [];                                          // where the stone base stops for an opening

  const shop = s.shop && (s.business || v.attivita?.[0]);
  const label = shop && labelFor(shop,{fondo:'#433e38',testo:'#fff3df'});
  const signBay = Math.floor(cols/2) === portal ? 0 : Math.floor(cols/2);
  // Ground floor.
  for (let c = 0; c < cols; c++) {
    const x = (c+.5)*cw;
    if (s.arcade && cw > 1.8 && fh >= 2.8) {
      // The three stone portals are recesses, never holes through the building.
      const r=Math.min(cw*.36,fh-2.15), spring=fh-r-.23;
      const pane = c===portal ? 0x182025 : c===0 ? 0x726053 : 0x625e55;
      gaps.push([x-cw/2,x+cw/2]);
      for (let j=0;j<8;j++) {
        const y=j*fh/8;
        at(x,cw-.008,y,y+fh/8-.018,0,.025,shade(trim,.94+.015*(j%3)));
      }
      at(x,2*r,0,spring,.027,.04,pane);
      for (const k of [-1,1]) {
        at(x+k*(r+.09),.18,0,spring,.025,.085,trim);
        at(x+k*(r+.10),.28,spring-.08,spring+.015,.03,.106,trim);
        if(c!==portal) at(x+k*r*.45,r*.74,.16,spring-.05,.04,.055,shade(pane,.8));
      }
      if (c===portal) {
        for(const k of [-1,1]) at(x+k*r*.88,r*.18,0,spring,.04,.055,0x444441);
        at(x,2*r,.01,.09,.04,.086,0x9a9182);
        at(x,.045,0,spring,.04,.058,IRON);
      }
      fanlight(x,spring,r,r,pane,trim,.05);
      continue;
    }
    if (c === portal) {
      const dw = s.grand ? 2.15 : s.arch ? clamp((fh-2.44)*2, .88, 1.55) : clamp(cw*.62, .8, 1.6), half = Math.min(dw, cw-.4)/2;
      if (half < .35) continue;
      let arch = !!s.arch, dh = Math.min(2.7, fh-(s.grand ? .12 : .32)-(arch ? half+.2 : .22));
      if (arch && dh < 1.9) { arch = false; dh = Math.min(2.7, fh-.62); }
      if (dh < 1.6) continue;
      gaps.push([x-half-.18, x+half+.18]);
      for (const k of [-1, 1]) at(x+k*(half+.09), .18, 0, dh, 0, .06, trim);   // jambs
      at(x, half*2+.5, 0, .06, 0, .14, trim);                                  // threshold
      // Two old leaves with raised panels, a dark meeting line and iron knobs.
      at(x, half*2, .06, dh, 0, .025, wood);
      at(x, .02, .06, dh, 0, .032, SHADOW);
      const pw = half-.2, dark = shade(wood, .8);
      if (pw > .12) for (const k of [-1, 1]) {
        const px = x+k*half/2;
        at(px, pw, .3, dh*.36, .02, .04, dark);
        at(px, pw, dh*.43, dh-.22, .02, .04, dark);
        at(x+k*.07, .05, dh*.45, dh*.45+.09, .03, .06, IRON);
      }
      if (s.grand) {
        for (const sign of [-1,1]) {
          const t = x+sign*(half+.36);
          at(t,.38,0,fh-.18,0,.115,trim);
          for (const h of [.07,dh-.15,dh+.02]) at(t,.53,h,h+.13,0,.145,trim);
        }
        at(x,2*half+1.4,fh-.32,fh-.17,0,.15,trim);
      }
      if (arch) {
        // Fanlight under a slim stone ring, with iron bars.
        const r = half, R = half+.18, n = 8;
        for (let j = 0; j < n; j++) {
          const a = Math.PI*(1-j/n), b = Math.PI*(1-(j+1)/n);
          const ia = [x+r*Math.cos(a), dh+r*Math.sin(a)], ib = [x+r*Math.cos(b), dh+r*Math.sin(b)];
          const oa = [x+R*Math.cos(a), dh+R*Math.sin(a)], ob = [x+R*Math.cos(b), dh+R*Math.sin(b)];
          face([...ia, .06], [...ib, .06], [...ob, .06], [...oa, .06], trim);
          face([ia[0], dh, .012], [ib[0], dh, .012], [...ib, .012], [...ia, .012], GLASS);
        }
        at(x, half*2, dh-.06, dh, 0, .03, wood);                               // transom under the fanlight
        for (const k of [-.5, 0, .5]) at(x+k*r, .025, dh, dh+r*Math.sqrt(1-k*k)-.03, .01, .03, IRON);
      } else at(x, half*2+.56, dh, dh+.22, 0, .07, trim);                       // lintel
    } else if (c === s.garage) {
      const w=cw-.58, h=Math.min(2.62,fh-.5);
      gaps.push([x-cw/2,x+cw/2]);
      if (s.masonry) {
        const pitch=(h+.2)/7;
        for (let j=0;j<9;j++) {
          const y=j*pitch, colour=shade(trim,1-.025*(j%3));
          if(j<7)for(const d of [-1,1])at(x+d*(cw/2-.14),.28,y,y+pitch-.02,0,.046,colour);
          else for(let r=0;r<4;r++) at(x+(r-1.5)*cw/4,cw/4-.018,y,y+pitch-.02,0,.046,colour);
        }
      }
      for(const d of [-1,1])at(x+d*(w/2+.065),.13,0,h,0,.08,trim);
      at(x,w+.26,h,h+.17,0,.095,trim);
      at(x,w,0,h,0,.014,SHADOW);
      for(let j=0;j<12;j++) at(x,w-.035,j*h/12,(j+1)*h/12-.014,0,.031,wood);
    } else if (s.shop) {
      const half = Math.min(cw-.45, s.shopWidths?.[c] ?? 2.25)/2, sh = Math.min(2.7, fh-.55);
      if (half < .3 || sh < 1.6) continue;
      gaps.push([x-half-.15, x+half+.15]);
      for (const k of [-1, 1]) at(x+k*(half+.075), .15, 0, sh, 0, .06, trim);
      at(x, half*2+.4, sh, sh+.26, 0, .07, trim);                              // fascia
      at(x, half*2, 0, .14, 0, .05, BASE);                                     // low stallriser
      at(x, half*2, .14, sh, 0, .012, GLASS);
      at(x, half*2, .14, .2, .012, .035, frame);
      at(x, half*2, sh-.55, sh-.5, .012, .035, frame);
      if (half > .7) at(x, .05, .2, sh, .012, .035, frame);
      for(const k of [-1,1]) at(x+k*(half-.04),.064,.14,sh,.012,.042,frame);
      at(x,2*half-.14,.22,.52,.012,.029,shade(GLASS,1.45));
      at(x,2*half-.14,sh-.49,sh-.07,.012,.029,shade(GLASS,1.6));
      if (s.business) {
        const left = Math.max(0,x-cw/2), right = Math.min(L,x+cw/2);
        for (const [a,b] of [[left,x-half-.15],[x+half+.15,right]]) {
          const n=s.business.tipo==='fiorista'?7:1;
          for (let j=0;j<n;j++) box(a,b,j*sh/n,(j+1)*sh/n-.018,0,.052,trim);
        }
        at(x,cw,sh+.26,sh+.46,0,.055,trim);
        if (s.business.tipo==='fiorista') {
          at(x,2*half-.06,sh-.46,sh-.09,.04,.12,0x325442);
          for (let j=0;j<10;j++) at(x+(j-4.5)*(2*half-.1)/10,.16,sh-.54,sh-.46,.04,.12,0x42644a);
        }
      }
      if (label?.green && s.side && c !== signBay && fh > sh+.5) {
        fanlight(x,sh-.22,half-.05,.59,0xffefbf,IRON,.123);
        at(x,2*half,sh-.27,sh-.22,.08,.15,IRON);
      }
      if (label && c === signBay) {
        const w = Math.min(cw-.1, Math.max(2*half+.32, 2.85));
        shopPanel(out,E,x-w/2,x+w/2,z+sh+.01,z+sh+.44,.091,vid,label);
        if (label.green && !s.side && L>5) {
          const cx = L-.48;
          at(cx,.62,sh+.09,sh+.29,0,.18,0x0b9a59);
          at(cx,.2,sh-.12,sh+.5,0,.179,0x0b9a59);
        }
      }
      const display = label && c !== signBay && shopPanel(out,E,x-half+.08,x+half-.08,z+.53,z+sh-.56,.028,vid,label,true);
      if (!display && s.shopWidths && half>.62) {
        // Small shop display behind the glazing, clear of the vertical frame.
        for (const sign of [-1,1]) {
          const t=x+sign*half*.48;
          at(t,half*.74,sh-.43,sh-.39,.03,.032,0xf5dfad);
          at(t,half*.79,.28,.54,.03,.034,0x89715e);
          for (let j=0;j<3;j++) {
            const colours=[0xbba481,0x8c5142,0x75918a,0xcac0a0];
            at(t+(j-1)*half*.235,half*.18,.54,.75+.1*((j+c)%3),.015,.026,colours[(j+c)%4]);
          }
        }
      }
    } else {
      const ww = clamp(cw*.36, .45, .95), wy = Math.max(.75, fh*.3), wh = Math.min(1.35, fh-wy-.55);
      if (wh < .45 || ww > cw-.3) continue;
      opening(x, ww, wy, wh, false, false, true);
    }
  }

  // Low stone base, interrupted by the openings that reach the ground.
  gaps.sort((a, b) => a[0]-b[0]);
  let from = 0;
  for (const [a, b] of gaps) { box(from, a, 0, .5, 0, .05, BASE); from = Math.max(from, b); }
  box(from, L, 0, .5, 0, .05, BASE);

  // Upper floors: string courses, windows, the balcony.
  const balconyCol = s.balcony && floors > 1 ? (portal >= 0 ? portal : Math.floor((cols-1)/2)) : -1;
  for (let f = 1; f < floors; f++) {
    const y = f*fh;
    box(0, L, y-.08, y+.04, 0, .06, f === 1 ? trim : shade(plaster, .9));
    const top = f === floors-1 ? H-eaveH : y+fh;
    if (f===1 && s.side) balcony(L/2,L-.5,y);
    for (let c = 0; c < cols; c++) {
      const x = (c+.5)*cw, ww = clamp(cw*.42, .5, 1.1);
      if (ww > cw-.3) continue;
      const room = top-y;
      const wh = clamp(room*.55, .8, 1.9), wy = y+Math.max(.6, (room-wh)*.55);
      if (wy+wh+.18 > top-.05) continue;
      if ((f === 1 && (c === balconyCol || s.side)) || (f === 2 && s.business?.tipo==='fiorista' && c===balconyCol)) {
        if (!s.side) balcony(x, s.grand ? cw-.15 : ww+.7, y);
        opening(x, ww, y+.03, wy+wh-y-.03, true, s.shutters, false);
      } else opening(x, ww, wy, wh, false, s.shutters, false);
    }
  }

  // Eaves: a stone cornice and the shadowed wooden overhang above it.
  box(0, L, H-eaveH, H-eaveH*.55, 0, .1, trim);
  box(0, L, H-eaveH*.55, H, 0, MAX_OUT, shade(wood, .7));
  return count > 0;

  // Shallow elliptical pharmacy transoms and semicircular stone arches.
  function fanlight(x,y,r,h,fill,border,depth) {
    for (let j=0;j<10;j++) {
      const p=(n,k)=>[x+(r+k)*Math.cos(Math.PI*(1-n/10)),y+(h+k)*Math.sin(Math.PI*(1-n/10)),depth];
      const a=p(j,0),b=p(j+1,0),rim=depth>.1?.05:.14;
      face([a[0],y,depth],[b[0],y,depth],b,a,fill);
      face(a,b,p(j+1,rim),p(j,rim),border);
    }
  }

  // A window with slim stone surround and sill, divided glass, shutter leaves (open when there is room,
  // closed otherwise) or, on the ground floor, an iron grille.
  function opening(x, ww, wy, wh, door, shutters, grille) {
    const sw = .1;
    if (s.arcade && shutters && cw>ww+.8) {
      at(x,ww+.2,wy-.06,wy+wh+.12,0,.025,trim);
      at(x,ww+.36,wy+wh+.11,wy+wh+.19,.02,.1,trim);
      for(const k of [-1,1]) at(x+k*ww*.25,ww*.5-.026,wy,wy+wh,.025,.052,0x58745a);
      return;
    }
    // Keep every storey on long walls. A single stone backplate and a
    // recessed pane replace the individual jambs and rails at this density.
    if (cols*(floors-1)>12 || s.arcade || s.side) {
      at(x,ww+.2,wy-.06,wy+wh+.12,0,.017,trim);
      at(x,ww,wy,wy+wh,.017,.024,GLASS);
      at(x,.045,wy,wy+wh,.024,.04,frame);
      if (!door) at(x,ww+.3,wy-.08,wy,0,.09,trim);
      if (grille) for (const k of [-.3,.3]) at(x+k*ww,.027,wy,wy+wh,.04,.055,IRON);
      if (shutters && cw>ww+1) for (const k of [-1,1]) at(x+k*(ww/2+.28),.35,wy,wy+wh,0,.04,wood);
      return;
    }
    for (const k of [-1, 1]) at(x+k*(ww/2+sw/2), sw, wy, wy+wh, 0, .045, trim);
    at(x, ww+2*sw+.08, wy+wh, wy+wh+.15, 0, .055, trim);
    if (!door) at(x, ww+2*sw+.12, wy-.07, wy, 0, .1, trim);
    const reach = ww+sw+.04;                                 // outer edge of an open leaf from the centre
    const open = shutters && reach <= cw/2-.04;
    if (shutters && !open) {
      for (const k of [-1, 1]) at(x+k*ww/4, ww/2-.01, wy, wy+wh, 0, .03, wood);
      return;
    }
    at(x, ww, wy, wy+wh, 0, .012, GLASS);
    at(x, .045, wy, wy+wh, .012, .035, frame);
    if (rich) at(x, ww, wy+wh*.7, wy+wh*.7+.045, .012, .035, frame);
    if (grille) {
      for (const k of [-1/3, 1/3]) at(x+k*ww, .025, wy, wy+wh, .05, .075, IRON);
      at(x, ww, wy+wh*.5, wy+wh*.5+.025, .05, .075, IRON);
    }
    if (open) for (const k of [-1, 1]) {
      const lx = x+k*(ww/2+sw+.02+ww/4);
      at(lx, ww/2, wy, wy+wh, 0, .04, wood);
      if (rich) for (const q of [.33, .66]) at(lx, ww/2, wy+wh*q, wy+wh*q+.04, .04, .055, shade(wood, .75));
    }
  }

  // A shallow stone slab with an iron railing, all within MAX_OUT of the wall.
  function balcony(x, w, y) {
    w = Math.min(w, (s.side?L:cw)-.1);
    at(x, w, y-.14, y, 0, MAX_OUT, trim);
    at(x, w-.06, y+.92, y+1, .15, .19, s.grand ? trim : IRON);
    at(x, w-.06, y+.1, y+.14, .15, .19, IRON);
    const railing = s.grand ? trim : IRON;
    const n = Math.max(2, Math.round(w/.22));
    for (let j = 1; j < n; j++) at(x-w/2+w*j/n, s.grand ? .11 : .02, y, y+.92, .16, .18, railing);
    for (const k of [-1, 1]) at(x+k*(w/2-.015), .03, y, y+.97, .01, .19, IRON);
  }
}
