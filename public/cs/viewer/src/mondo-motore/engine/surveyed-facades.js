import { highRiseWall } from './high-rise-wall.js';
import { labelFor, shopPanel } from './shopfronts.js';
import { trioWall } from './trio.js';
import { landmarkWall } from './landmark-profiles.js';
import { crystalWall } from './crystal.js';
import { arcadeWall, parkingWall } from './arcade.js';
import { campoWall } from './campo-grande.js';
import { retailWall } from './retail-park.js';
import { centreFront } from './centre-front.js';
// Reusable wall profiles in metres, all dimensions local to an outward-facing edge.
// Geometry goes into the district's existing instanced trims and per-volume buffers.
const stone = 0xe9dfca, iron = 0x343936, glass = 0x29404b, wood = 0x51362b, green = 0x24493e;
export function surveyedWall({ v, E, i, out, vid, z, obox, quad, pannello, cartello, lod }) {
  if (v.survey.profile === 'high-rise') return highRiseWall({v,E,i,out,vid,z,obox,quad,lod});
  const { profile, front } = v.survey;
  const L = E.L, c = L/2, H = v.h, main = i === front;
  if (profile === 'parking-deck') return parkingWall({v,E,i,out,vid,z,obox,quad});
  if (profile === 'arcade') return arcadeWall({v,E,i,out,vid,z,obox,quad,pannello,cartello});
  if (profile === 'landmark') return landmarkWall({v,E,i,out,vid,z,obox,quad});
  if (profile === 'trio') return trioWall({v,E,i,out,vid,z,obox,quad});
  if (profile === 'crystal') return crystalWall({v,E,i,out,vid,z,obox,quad});
  if (profile === 'campo-grande') return campoWall({v,E,i,out,vid,z,obox,quad,pannello,cartello});
  if (profile === 'retail-park') return retailWall({v,E,i,out,vid,z,obox,quad,pannello,cartello});
  if (profile === 'brescia-centre' && !main && v.survey.business?.tipo === 'farmacia' &&
      i === v.survey.sideFront) {
    const corner = {...v, survey:{...v.survey,front:i,columns:4,side:true}};
    return centreFront({v:corner,E,i,out,vid,z,obox,quad});
  }
  if (profile === 'brescia-centre') return !v.survey.finishOnly && main && centreFront({v,E,i,out,vid,z,obox,quad});
  if (HISTORIC.has(profile)) return main && historicWall(profile, { v, E, out, vid, z, obox, quad });
  const box = (x, y, w, h, color, depth = .08, back = 0) =>
    obox(out.finiture, E, x-w/2, x+w/2, z+y, z+y+h, back, depth, color, vid);
  const point = (t,y,o) => [E.ax+E.dx*t+E.nx*o, z+y, -E.ay-E.dy*t-E.ny*o];
  const face = (a,b,d,e,color) => quad(out.finiture, point(...a), point(...b), point(...d), point(...e), color, vid);
  function arch(x,y,r,h,colour,depth) {
    for (let j=0; j<16; j++) {
      const a = j*Math.PI/16, b = (j+1)*Math.PI/16;
      const left = x-r*Math.cos(a), right = x-r*Math.cos(b);
      face([left,y,depth],[right,y,depth],[right,y+h*Math.sin(b),depth],[left,y+h*Math.sin(a),depth],colour);
    }
  }
  function opening(x,y,w,h,shutters=false,curve=0,pane=glass) {
    box(x,y-.07,w+.3,h+.16,stone,.077);
    box(x,y,w,h,pane,.095);
    if (curve) {
      arch(x,y+h,w/2+.15,curve+.14,stone,.078);
      arch(x,y+h,w/2,curve,pane,.097);
    }
    box(x,y,.055,h,iron,.12);
    box(x,y+h*.68,w,.06,iron,.12);
    if (y>.4) box(x,y-.11,w+.4,.105,stone,.22);
    if (shutters) for (const sign of [-1,1]) {
      const t = x+sign*(w*.72+.14);
      box(t,y,w*.41,h,green,.14);
      for (let j=0; j<3; j++) box(t,y+.1+(h-.28)*j/2,w*.42,.065,0x446153,.17);
    }
  }
  function balcony(x,y,w,d) {
    box(x,y-.21,w+.16,.21,stone,d+.08);
    box(x,y+.92,w,.075,iron,d+.03,d-.04);
    box(x,y+.1,w,.055,iron,d+.03,d-.04);
    const n = Math.ceil(w/.17);
    for (let j=0; j<=n; j++) box(x-w/2+w*j/n,y,.033,.96,iron,d+.018,d-.02);
    for (const sign of [-1,1]) {
      const t = x+sign*w/2;
      box(t,y+.92,.06,.075,iron,d);
      for (let j=.15; j<d-.1; j+=.18) box(t,y,.035,.94,iron,j+.02,j-.02);
    }
  }
  function label(name,y,w,h,colour,bg,depth=.15,centre=c) {
    if (typeof document === 'undefined') return;
    const url = cartello(name,{fondo:bg,colore:colour,w:1024,h:Math.round(1024*h/w)});
    pannello(out,E,centre-w/2,centre+w/2,z+y,z+y+h,depth,url,vid);
  }
  function coping(colour=stone) {
    box(c,-.24,L,.8,0x908679,.05);
    box(c,H-.26,L+.35,.2,colour,.33);
    box(c,H-.075,L+.5,.09,wood,.47);
  }
  if (profile === 'municipio' && main) {
    coping();
    const floor = H/3;
    for (let j=1; j<=2; j++) {
      box(c,j*floor-.11,L,.2,stone,.17);
      box(c,j*floor-.18,L,.07,0x938776,.2);
    }
    for (const t of [.09,.237,.368,.5,.632,.763,.91]) {
      const x = t*L, centre = t===.5;
      opening(x,centre ? .08 : 1.12,centre?1.84:1.34,centre?3.56:2.5,false,.28,centre?glass:green);
      for (let j=1; j<=2; j++) {
        const base = j*floor+(centre && j===1 ? .02 : .46);
        opening(x,base,1.15,j*floor+3.46-base,false,.23,green);
        if (!centre || j===2) {
          box(x,base+.6,1.2,.045,iron,.24);
          for (let k=-3;k<=3;k++) box(x+.16*k,base,.027,.61,iron,.23,.2);
        }
      }
    }
    balcony(c,floor+.24,3.8,1.06);
    for (const s of [-1,1]) {
      box(c+s*1.35,floor-.42,.28,.52,stone,.83);
      box(c+s*4.4,.15,3,.54,0x734939,1.47,.54);
      for(let j=0;j<7;j++) box(c+s*4.4+(j-3)*.41,.69,.43,.32+.1*(j%3),j%2?0x5e7339:0x495631,1.42,.59);
    }
    label('M U N I C I P I O',floor-.74,3.65,.49,'#272520','#e5ab95');
    for (const s of [-1,0,1]) {
      const x = c+s*1.25;
      box(x,H-3.68,.045,3.4,iron,.61,.56);
      const colours = [[0x244a8d,0x244a8d,0x244a8d],[0x167647,0xf5f2dc,0xc3382a],[0x3386b5,0xf5f2dc,0x3386b5]][s+1];
      colours.forEach((col,j) => box(x+.125+j*.25,H-2.25-.09*j,.255,1.77,col,.66+.06*j,.6+.06*j));
    }
    return true;
  }
  if (profile === 'station' && L>5) {
    coping();
    const base=H*.49, n=L>11?3:1;
    box(c,.46,L,base-.46,0xb54426,.035);
    box(c,base,L,.18,stone,.17);
    box(c,base+.22,L,.08,stone,.13);
    for(const x of [.15,L-.15]) box(x,0,.13,H-.18,0x685e52,.16);
    for (let j=0;j<n;j++) {
      const x=L*(j+.5)/n;
      opening(x,base+1.13,1.22,2.1);
      box(x,base+3.26,1.76,.14,stone,.24);
      box(x,base+2.01,1.22,.05,stone,.124);
      opening(x,.04,1.46,2.98,false,0,j===1?wood:glass);
    }
    label('CASTEGNATO',base-.91,3.04,.62,'#ffffff','#154888');
    return true;
  }
  if (profile === 'loggia' && main) {
    // Recessed gallery suggested by the shadow wall and freestanding piers.
    const span=L*.43;
    box(span/2,0,span,H-.2,0x61362a,.03);
    for(const x of [1.32,span-1.26]) {
      opening(x,.06,1.38,2.65);
      opening(x,4.59,1.18,1.85);
    }
    balcony(span/2,3.62,span,1.62);
    for(const x of [.18,span-.18]) box(x,0,.4,H,0xb97257,1.88,1.39);
    box(span/2,H-.25,span+.56,.22,wood,2.1);
    box(span/2,H-.04,span+.64,.12,iron,2.2);
    for(let j=0;j<6;j++) box(.55+j*.83,3.88,.42,.33,[0xae4444,0xecc477,0x7d8c47][j%3],1.73,1.63);
    box(c+span/2,1.2,L-span-.64,H-1.8,0xc38362,.02);
    const middle = c+span/2;
    label('BIBLIOTECA',H-1.66,4.35,.67,'#fff2dc','#954e3a',.15,middle);
    // A small open-book relief, independent of the photographic reference.
    for(const s of [-1,1]) {
      for(let j=0;j<3;j++) {
        const base=4.47+j*.13;
        const x=middle+s*1.05, o=.1+j*.018;
        const a=[middle,base,o], b=[x,base+.29,o], d=[x,base+1.31,o], e=[middle,base+1.02,o];
        const shade=[0x864939,0xcca073,0xf5dfb9][j];
        if(s===1) face(a,b,d,e,shade);
        else face(b,a,e,d,shade);
      }
    }
    box(L-1.4,.15,2.1,.58,0x834e36,1.36,.28);
    for(let j=0;j<6;j++) box(L-2.25+j*.34,.73,.36,.33+(j%3)*.1,j%2?0x68784a:0x435936,1.29,.37);
    return true;
  }
  if (profile === 'annex') {
    box(c,H-.12,L+.21,.16,iron,.16);
    if(main) opening(c,.06,1.28,2.37,false,0,wood);
    return true;
  }
  if (profile === 'clock') {
    const y=H-5.73;
    box(c,-.35,L,2.45,0x928779);
    for (const x of [.11,L-.11]) box(x,2.1,.19,H-2.1,stone,.11);
    for (const base of [2.1,H-3.78,H-.38,H-.18]) box(c,base,L+.22,.15,stone,.23);
    opening(c,H-3.54,1.33,2,false,.76,0x262525);
    box(c,6.6,.18,.69,iron);
    if(main || i===0) {
      for (const [radius,colour,o] of [[1.13,iron,.12],[1.04,0xf4efe4,.13]]) {
        arch(c,y,radius,radius,colour,o);
        arch(c,y,-radius,-radius,colour,o);
      }
      for(let j=0;j<12;j++) {
        const a=j*Math.PI/6;
        box(c+.89*Math.cos(a),y+.89*Math.sin(a)-.071,.067,.142,iron,.16);
      }
      box(c,y,.064,.75,iron,.18);
      box(c+.22,y-.04,.48,.08,iron,.18);
    }
    return true;
  }
  if (profile === 'oratory' || profile === 'chapel') {
    coping();
    const chapel = profile==='chapel';
    if (main) {
      opening(c,.05,1.6,2.54,false,chapel?.54:0,wood);
      arch(c,4.6,.59,.78,glass,.11);
      arch(c,4.6,-.59,-.78,glass,.11);
      for (const s of [-1,1]) box(c+s*(c-.22),0,.38,H,stone,.13);
      if (chapel) {
        box(c,H,1.3,2.55,0xb9ac94,.13,-.36);
        box(c,H+2.55,1.53,.21,wood,.23,-.52);
        opening(c,H+.92,.55,.85,false,.25,iron);
      }
    } else if (L>4) for(const t of [.27,.73]) opening(t*L,2.42,.63,2.46,false,.19);
    return true;
  }
  if (profile === 'portal' && main) {
    for(let j=0;j<3;j++) box(c,j*.12,4.56-j*.3,.12,0xbcb2a2,1.66-j*.31);
    for(const s of [-1,1]) {
      for(const h of [.72,2.51]) box(c+s*.55,h,.86,1.54,0x54382a,.36,.25);
      for(const h of [.34,4.67,5.29]) box(c+s*1.86,h,.84,.21,stone,.98);
      box(c+s*.13,1.63,.045,.58,0xb28c48,.46);
    }
    box(c,4.91,3.7,.24,stone,.91);
    return true;
  }
  if (profile === 'aisle' && (main || i===1)) {
    const count=Math.ceil(L/6.4);
    for(let j=0;j<=count;j++) {
      const x=.3+(L-.6)*j/count;
      box(x,.14,.53,8.48,0xd1c2a8,.22);
      box(x,7.99,.74,.29,stone,.28);
    }
    box(c,8.3,L,.21,stone,.24);
    return true;
  }
  if (['terrace','villa','farm'].includes(profile) && main) {
    const farm=profile==='farm', villa=profile==='villa';
    const n = Math.max(1,Math.round(L/(farm?4.7:5.7))), w=L/n;
    const floor=H/v.piani;
    coping(farm?0x7d5942:stone);
    for(let j=0;j<n;j++) {
      const x=w*(j+.5);
      if(!farm&&!villa) box(x,.55,w,H-.86,[0xe6c398,0xe5ccad,0xdba780,0xf3ddad][j%4],.036);
      if(farm && !j) {
        opening(x,.02,Math.min(w-.7,2.6),2.72,false,.63,wood);
        for(let l=-4;l<=4;l++) box(x+l*.23,.06,.023,2.65,0x31271e,.125);
      } else opening(x,j%2?.04:.93,1.28,j%2?2.45:1.53,true,0,j%2?wood:glass);
      for(let level=1;level<v.piani;level++) {
        const y=floor*level, deck=!farm && level===1;
        opening(x,y+(deck?.05:.85),1.27,deck?2.22:1.52,true);
        if(deck) {
          balcony(x,y,Math.min(w-.51,3.94),1.02);
          if(j%3!==2) for(let k=0;k<10;k++) {
            const a=x-1.5+k*.3, b=a+.301, col=k%2?0xf0dfbb:(villa?0x596347:0xb0593d);
            face([a,y+2.15,1.22],[b,y+2.15,1.22],[b,y+2.6,.05],[a,y+2.6,.05],col);
            box((a+b)/2,y+2,.301,.155,col,1.24,1.2);
          }
        }
      }
    }
    return true;
  }
  return false;
}

// ------------------------------------------------ Brescia's historic centre
// Street-level treatments read from photos of the old town: a pink court wall
// beside a stone fountain, a rusticated palazzo with barred windows, an apricot
// row with rolling shop shutters, an arched stone portal on a cobbled lane.
// Everything is drawn on the selected front only, in metres along the wall
// (t from the wall start), never more than MAX_OUT in front of the plaster.
// Each layer has its own front depth so overlapping trims never share a plane.
export const HISTORIC = new Set(['brescia-court', 'brescia-civic', 'brescia-palazzo', 'brescia-shop', 'brescia-portal']);
export const MAX_OUT = .2;
export const COURT_CLEAR = 2.45;     // fountain zone at the start of the court wall
const tone = {
  stone:0xe4ddcd, white:0xf0ece3, granite:0xb6b1a6, rust:0xd8cdb6, plinth:0x9d978c,
  iron:0x222524, glass:0x34474f, glassDark:0x263035, shutter:0x2d4a3a, slat:0x3d5d4a,
  oak:0x99683d, walnut:0x6e4529, green:0x21382e, brass:0xb08d45,
  steel:0x8b9093, steelLight:0xa8adaf, fascia:0x676d71, bronze:0x3a3027, apricot:0xc48b66,
};
// front depths, one per layer
const D = { pane:.012, transom:.022, steel:.022, kick:.025, leaf:.03, mullion:.028, plinth:.03,
  slatBack:.034, persiana:.036, rust:.04, panel:.05, slat:.052, frame:.06, pilaster:.07,
  dframe:.075, shopJamb:.08, cartouche:.09, band:.095, fascia:.1, sill:.11, hood:.15, awning:.18, step:.18 };

function historicWall(profile, { v, E, out, vid, z, obox, quad }) {
  const L = E.L, H = v.h;
  if (!(L > 1.5 && H > 2.5)) return false;
  const floors = Math.max(1, Math.min(8, Math.round(v.piani || H/3.3)));
  const fh = H/floors;
  const B = out.finiture;
  const rect = (t0, t1, y0, y1, o1, colour, o0 = 0) => {
    t0 = Math.max(0, t0); t1 = Math.min(L, t1); o1 = Math.min(MAX_OUT, o1);
    if (t1-t0 < 1e-3 || y1-y0 < 1e-3 || o1-o0 < 1e-3) return;
    if (v.survey.mirror) [t0,t1]=[L-t1,L-t0];
    obox(B, E, t0, t1, z+y0, z+y1, o0, o1, colour, vid);
  };
  const P = (t, y, o) => [E.ax+E.dx*t+E.nx*o, z+y, -E.ay-E.dy*t-E.ny*o];
  const face = (a,b,c,d,colour) => {
    const point = ([t,y,depth]) => P(v.survey.mirror ? L-t : t,y,depth);
    const pts = [a,b,c,d].map(point);
    if (v.survey.mirror) pts.reverse();
    quad(B,...pts,colour,vid);
  };
  // a flat bar from (t0,y0) to (t1,y1), facing out at depth o
  function bar(t0, y0, t1, y1, width, o, colour) {
    const l = Math.hypot(t1-t0, y1-y0); if (l < .02) return;
    const nx = -(y1-y0)/l*width/2, ny = (t1-t0)/l*width/2;
    face([t0-nx, y0-ny, o], [t1-nx, y1-ny, o], [t1+nx, y1+ny, o], [t0+nx, y0+ny, o], colour);
  }
  // pane + stone surround; returns the surround's extent [t0, t1, y0, y1]
  function framed(x, y, w, h, fw = .12, colour = tone.stone, pane = tone.glass) {
    rect(x-w/2, x+w/2, y, y+h, D.pane, pane);
    rect(x-w/2-fw, x-w/2, y, y+h, D.frame, colour);
    rect(x+w/2, x+w/2+fw, y, y+h, D.frame, colour);
    rect(x-w/2-fw, x+w/2+fw, y+h, y+h+fw, D.frame, colour);
    rect(x-w/2-fw-.05, x+w/2+fw+.05, y-.07, y, D.sill, colour);
    return [x-w/2-fw-.05, x+w/2+fw+.05, y-.07, y+h+fw];
  }
  function mullions(x, y, w, h, colour = tone.white) {
    rect(x-.025, x+.025, y, y+h, D.mullion, colour);
    rect(x-w/2, x+w/2, y+h*.64, y+h*.64+.045, D.transom, colour);
  }
  // open louvred shutters folded flat beside the surround
  function shutters(x, y, w, h, fw) {
    const lw = w/2;
    for (const s of [-1, 1]) {
      const a = s < 0 ? x-w/2-fw-.02-lw : x+w/2+fw+.02, b = a+lw;
      rect(a, b, y, y+h, D.persiana, tone.shutter);
      for (let k = y+.12; k < y+h-.12; k += .19) rect(a+.04, b-.04, k, k+.05, D.slat, tone.slat);
    }
  }
  // Brescian diamond lattice: two families of diagonal bars, at two depths
  function grille(x0, x1, y0, y1) {
    const e = .035, pitch = .215, a = 1.3, xm = (x0+x1)/2, ym = (y0+y1)/2;
    rect(x0, x1, y0, y0+e, D.panel, tone.iron);
    rect(x0, x1, y1-e, y1, D.panel, tone.iron);
    rect(x0, x0+e, y0+e, y1-e, D.panel, tone.iron);
    rect(x1-e, x1, y0+e, y1-e, D.panel, tone.iron);
    const l = x0+e, r = x1-e, b = y0+e, t = y1-e;
    const reach = (x1-x0)/2+(y1-y0)/(2*a)+pitch;
    for (const [s, o] of [[1, .03], [-1, .04]])
      for (let j = -Math.ceil(reach/pitch); j <= Math.ceil(reach/pitch); j++) {
        const k = xm+j*pitch, ya = ym+s*a*(l-k), yb = ym+s*a*(r-k);
        const lo = Math.max(b, Math.min(ya, yb)), hi = Math.min(t, Math.max(ya, yb));
        if (hi-lo < .05) continue;
        const xt = y => k+s*(y-ym)/a;
        bar(xt(lo), lo, xt(hi), hi, .024, o, tone.iron);
      }
  }
  function bars(x, y, w, h) {
    const n = Math.max(3, Math.round(w/.12));
    for (let j = 1; j < n; j++) { const t = x-w/2+w*j/n; rect(t-.014, t+.014, y, y+h, D.rust+.005, tone.iron); }
    for (const f of [.3, .7]) rect(x-w/2, x+w/2, y+h*f, y+h*f+.03, D.panel+.005, tone.iron);
  }
  // panelled double door from y0 to y1
  function door(x, w, y0, y1, colour) {
    const h = y1-y0;
    rect(x-w/2, x+w/2, y0, y1, D.leaf, colour);
    for (const s of [-1, 1]) {
      const a = s < 0 ? x-w/2+.09 : x+.06, b = s < 0 ? x-.06 : x+w/2-.09;
      rect(a, b, y0+.15, y0+h*.42, D.panel, colour);
      rect(a, b, y0+h*.48, y1-.13, D.panel, colour);
      rect(x+s*.1-.02, x+s*.1+.02, y0+h*.43, y0+h*.47, D.frame, tone.brass);
    }
    rect(x-.025, x+.025, y0, y1, D.mullion+.014, tone.iron);
  }
  // eaves cornice: frieze, fillet, optional dentils, crown at MAX_OUT
  function cornice(dentils) {
    rect(0, L, H-.62, H-.44, D.panel, tone.stone);
    rect(0, L, H-.44, H-.32, D.fascia, tone.stone);
    if (dentils) for (let t = .12; t+.11 < L-.05; t += .24) rect(t, t+.11, H-.32, H-.24, .14, tone.stone);
    else rect(0, L, H-.32, H-.24, .14, tone.white);
    rect(0, L, H-.24, H-.04, MAX_OUT, tone.stone);
  }
  // horizontal rusticated courses, interrupted around openings
  function courses(t0, t1, y0, y1, holes) {
    for (let y = y0; y < y1-.12; y += .42) {
      const top = Math.min(y1, y+.385);
      const cuts = holes.filter(h => h[2] < top && h[3] > y).sort((p, q) => p[0]-q[0]);
      let s = t0;
      for (const [l, r] of cuts) { if (l > s) rect(s, l, y, top, D.rust, tone.rust); s = Math.max(s, r); }
      if (t1 > s) rect(s, t1, y, top, D.rust, tone.rust);
    }
  }
  // a band split around [t0,t1] gaps
  function band(y0, y1, o, colour, gaps = []) {
    let s = 0;
    for (const [l, r] of [...gaps].sort((p, q) => p[0]-q[0])) { if (l > s) rect(s, l, y0, y1, o, colour); s = Math.max(s, r); }
    if (L > s) rect(s, L, y0, y1, o, colour);
  }
  function upper(xs, w, sill, maxH, fw, hood) {
    for (let k = 1; k < floors; k++) for (const x of xs) {
      const y = k*fh+sill, h = Math.min(maxH, fh-sill-1.0);
      if (h < .6) continue;
      framed(x, y, w, h, fw);
      mullions(x, y, w, h);
      if (shuttersOn) shutters(x, y, w, h, fw);
      if (hood && k === 1) {
        rect(x-w/2-fw, x+w/2+fw, y+h+fw, y+h+fw+.12, D.cartouche, tone.stone);
        rect(x-w/2-fw-.12, x+w/2+fw+.12, y+h+fw+.12, y+h+fw+.22, D.hood, tone.stone);
      }
    }
  }
  let shuttersOn = true;

  if (profile === 'brescia-court' && v.survey.courtCentre) {
    cornice(false);
    const mid = v.survey.courtCentre;
    for (const sign of [-1, 1]) {
      const x = mid+sign*1.86;
      framed(x, 1.48, .9, 1.98, .03, tone.stone, 0x7d867f);
      grille(x-.45, x+.45, 1.48, 3.46);
      const t = mid+sign*4.02;
      framed(t, .07, 1.36, 2.66, .16, tone.white, tone.oak);
      door(t, 1.36, .07, 2.73, 0x996543);
    }
    return true;
  }

  if (profile === 'brescia-civic') {
    // Brick ground floor with a stone dado and a glazed transom.
    cornice(false);
    const x = L*.67, w = Math.min(1.38, L*.24), top = Math.min(3.55,H-.66);
    const gap = [x-w/2-.09,x+w/2+.09];
    framed(x,.07,w,top-.62,.09,tone.white,tone.glass);
    door(x,w,.07,top-.97,0x462e2a);
    const opening = x-L*.31, ww = Math.min(L*.18,1.8);
    framed(opening,1.24,ww,top-1.87,.08);
    bars(opening,1.24,ww,top-1.87);
    band(0,1.15,.019,0xbeb9ac,[gap]);
    for (let y=1.15; y<top-.06; y+=.095)
      band(y,Math.min(y+.087,top-.06),.007,0xaa7359,
           [...(y<top-.46?[gap]:[]),...(y<top-.50?[[opening-ww/2-.08,opening+ww/2+.08]]:[])]);
    band(top-.06,top,.09,tone.stone);
    shuttersOn=false;
    upper([L*.12, x, L*.89], Math.min(.95,L*.12), .84, 1.68, .055, false);
    if (L>10 && floors>1 && fh>2.9) {
      for (let k=1; k<floors; k++) {
        const y=k*fh+.54;
        framed(opening,y,.98,2.1,.055);
        mullions(opening,y,.98,2.1);
        rect(opening-1.26,opening+1.26,y-.11,y,.19,tone.iron);
        rect(opening-1.24,opening+1.24,y+.86,y+.9,.19,tone.iron,.15);
        for (let j=-9;j<=9;j++) {
          const t=opening+j*.135;
          rect(t-.012,t+.012,y,y+.86,.18,tone.iron,.158);
        }
      }
    } else upper([opening], Math.min(.95,L*.12), .84, 1.68, .055, false);
    return true;
  }

  if (profile === 'brescia-court') {
    // Pink court wall: fountain at the start, grilled window, white stone door.
    cornice(false);
    const gx = COURT_CLEAR+.85, gw = .72, gy = 1.45, gh = Math.min(1.35, fh-1.9);
    const gaps = [];
    if (gx+gw/2+.12 < L-.1 && gh > .5) {
      framed(gx, gy, gw, gh, .07, 0xd9d1c4);
      mullions(gx, gy, gw, gh);
      grille(gx-gw/2, gx+gw/2, gy, gy+gh);
    }
    const dw = 1.0, dh = Math.min(2.3, fh-.5), fw = .17;
    let dx = Math.max(gx+1.75, L-1.55);
    if (dx+dw/2+fw > L-.1) dx = L-.1-dw/2-fw;
    if (dx-dw/2-fw > gx+gw/2+.3 && dh > 1.8) {
      door(dx, dw, 0, dh, tone.oak);
      rect(dx-dw/2-fw, dx-dw/2, 0, dh, D.dframe, tone.white);
      rect(dx+dw/2, dx+dw/2+fw, 0, dh, D.dframe, tone.white);
      rect(dx-dw/2-fw, dx+dw/2+fw, dh, dh+fw, D.dframe, tone.white);
      gaps.push([dx-dw/2-fw, dx+dw/2+fw]);
    }
    gaps.push([0, COURT_CLEAR+.05]);
    band(0, .32, D.plinth, tone.plinth, gaps);
    const n = Math.max(1, Math.floor(L/2.45));
    upper(Array.from({ length:n }, (_, j) => L*(j+.5)/n), .85, .75, 1.55, .1, false);
    return true;
  }

  if (profile === 'brescia-palazzo') {
    const edge = Math.min(.5, L/8), n = Math.max(1, Math.round((L-2*edge)/3.4)), bw = (L-2*edge)/n;
    const mid = n >= 3 && n % 2 ? (n-1)/2 : -1;
    const ground = floors > 1 ? fh-.25 : H-.7;
    const holes = [], gaps = [];
    for (let j = 0; j < n; j++) {
      const x = edge+bw*(j+.5);
      if (j === mid) {
        const w = Math.min(1.9, bw-.8), h = Math.min(3.3, ground-.5), f = .22;
        door(x, w, 0, h, tone.walnut);
        rect(x-w/2-f, x-w/2, 0, h, D.pilaster, tone.stone);
        rect(x+w/2, x+w/2+f, 0, h, D.pilaster, tone.stone);
        rect(x-w/2-f, x+w/2+f, h, h+f, D.pilaster, tone.stone);
        rect(x-.13, x+.13, h-.05, h+f+.06, D.cartouche, tone.white);
        holes.push([x-w/2-f-.02, x+w/2+f+.02, 0, h+f+.08]);
        gaps.push([x-w/2-f, x+w/2+f]);
        continue;
      }
      const w = Math.min(.95, bw-.9), y = 1.25, h = Math.min(1.5, ground-y-.6);
      if (h < .6 || w < .4) continue;
      const f = framed(x, y, w, h, .13);
      mullions(x, y, w, h);
      bars(x, y, w, h);
      // carved cartouche over the lintel, as on via Moretto
      rect(x-.28, x+.28, y+h+.15, y+h+.31, D.cartouche, tone.white);
      rect(x-.1, x+.1, y+h+.31, y+h+.39, D.sill, tone.white);
      holes.push([f[0]-.02, f[1]+.02, f[2]-.02, y+h+.41]);
    }
    band(0, .6, D.frame, tone.granite, gaps);
    courses(edge, L-edge, .6, ground, holes);
    for (const t of [0, L-edge]) rect(t, t+edge, .6, H-.62, D.pilaster, tone.stone);
    if (floors > 1) rect(0, L, fh-.25, fh-.05, D.band, tone.stone);
    for (let k = 2; k < floors; k++) rect(edge, L-edge, k*fh-.1, k*fh, D.panel-.005, tone.stone);
    shuttersOn = false;
    upper(Array.from({ length:n }, (_, j) => edge+bw*(j+.5)), Math.min(1.0, bw-.9), .8, 2.0, .13, true);
    cornice(true);
    return true;
  }

  if (profile === 'brescia-shop') {
    const n = Math.max(1, Math.round(L/3.8)), bw = L/n, gaps = [];
    for (let j = 0; j < n; j++) {
      const x = bw*(j+.5), w = Math.min(2.6, bw-1.0), h = Math.min(2.7, fh-.91);
      if (w < .8 || h < 1.8) continue;
      const l = x-w/2, r = x+w/2;
      rect(l-.22, l, 0, h, D.shopJamb, tone.granite);
      rect(r, r+.22, 0, h, D.shopJamb, tone.granite);
      rect(l-.22, r+.22, h, h+.2, D.shopJamb, tone.granite);
      rect(l-.1, r+.1, h+.2, h+.68, D.fascia, tone.fascia);
      rect(l-.3, r+.3, h+.68, h+.78, D.awning, tone.walnut);
      gaps.push([l-.22, r+.22]);
      const activity = v.attivita?.[j];
      if (activity) shopPanel(out,E,l-.08,r+.08,z+h+.22,z+h+.66,.108,vid,
        labelFor(activity,{fondo:'#323935',testo:'#ffecd1'}));
      // shop window behind
      rect(l, r, 0, h, D.pane, tone.glassDark);
      rect(l, r, 0, .3, D.kick, tone.bronze);
      rect(x-.03, x+.03, .3, h, D.leaf, tone.bronze);
      rect(l, r, h-.45, h-.4, D.transom-.001, tone.bronze);
      // rolling shutter: half the bays closed, the others pulled up
      const sy = j % 2 ? 0 : h*.62;
      rect(l, r, sy, h, D.steel, tone.steel);
      for (let k = sy+.08; k < h-.06; k += .11) rect(l+.02, r-.02, k, k+.06, D.slatBack, tone.steelLight);
      rect(l, r, sy, sy+.06, D.panel-.004, tone.iron);
      rect(l, l+.04, 0, h, D.panel, tone.steel);
      rect(r-.04, r, 0, h, D.panel, tone.steel);
    }
    band(0, .45, D.plinth, tone.apricot, gaps);
    for (let k = 1; k < floors; k++) rect(0, L, k*fh-.14, k*fh, D.band, tone.stone);
    upper(Array.from({ length:n }, (_, j) => bw*(j+.5)), .9, .85, 1.6, .1, true);
    cornice(true);
    return true;
  }

  if (profile === 'brescia-portal') {
    const r = Math.min(.75, (L-1.4)/2), w = 2*r;
    const px = Math.min(Math.max(+v.survey.door || L/2, r+1.0), L-r-1.0);
    const floor = v.survey.threshold || 0;
    const s = floor + Math.max(1.6, Math.min(2.6, (floors > 1 ? fh : H-.7)-r-.7));
    const top = s+r+.5;
    rect(px-r-.55, px+r+.55, 0, floor+.16, D.step, tone.granite);
    // alternating long and short blocks up the jambs
    for (let y = floor+.16, i = 0; y < s-.1; y += .38, i++) {
      const b = Math.min(s-.02, y+.36), bw = i % 2 ? .3 : .44;
      rect(px-r-bw, px-r, y, b, D.pilaster, tone.stone);
      rect(px+r, px+r+bw, y, b, D.pilaster, tone.stone);
    }
    door(px, w, floor+.16, s-.05, tone.green);
    rect(px-r, px+r, s-.05, s, D.rust, tone.iron);
    // fanlight with radial iron, inside a ring of voussoirs
    for (let j = 0; j < 16; j++) {
      const a = j*Math.PI/16, b = (j+1)*Math.PI/16, tl = px-r*Math.cos(a), tr = px-r*Math.cos(b);
      face([tl, s, D.pane], [tr, s, D.pane], [tr, s+r*Math.sin(b), D.pane], [tl, s+r*Math.sin(a), D.pane], tone.glassDark);
    }
    rect(px-.1, px+.1, s, s+.1, D.slatBack, tone.iron);
    for (let m = 1; m < 8; m++) {
      const a = m*Math.PI/8;
      bar(px+.1*Math.cos(a), s+.1*Math.sin(a), px+(r-.03)*Math.cos(a), s+(r-.03)*Math.sin(a), .022, .026, tone.iron);
    }
    const N = 11, gap = .012;
    for (let i = 0; i < N; i++) {
      const key = i === (N-1)/2, R = r+(key ? .5 : i % 2 ? .3 : .42), o = key ? D.cartouche : D.pilaster;
      const a = Math.PI-i*Math.PI/N-gap, b = Math.PI-(i+1)*Math.PI/N+gap;
      const at = (rad, th) => [px+rad*Math.cos(th), s+rad*Math.sin(th)];
      const ia = at(r, a), ib = at(r, b), oa = at(R, a), ob = at(R, b);
      face([...ia, o], [...ib, o], [...ob, o], [...oa, o], key ? tone.white : tone.stone);
      face([...ob, 0], [...oa, 0], [...oa, o], [...ob, o], key ? tone.white : tone.stone);
      for (const [a,b] of [[ia,oa],[ob,ib],[ib,ia]]) face([...a,0],[...b,0],[...b,o],[...a,o],tone.granite);
    }
    const plate = px-r-.44-.45;
    if (plate-.13 > .05) rect(plate-.13, plate+.13, 2.0, 2.3, D.plinth-.01, tone.white);
    band(0, .5, D.plinth, tone.plinth, [[px-r-.6, px+r+.6]]);
    const n = Math.max(1, Math.round(L/3.2)), xs = Array.from({ length:n }, (_, j) => L*(j+.5)/n);
    for (const x of xs) {
      if (Math.abs(x-px) < r+1.6) continue;     // clear of the surround and the number plate
      const y = 1.5, h = Math.min(.95, fh-2.3), ww = .7;
      if (h < .5) continue;
      framed(x, y, ww, h, .1);
      bars(x, y, ww, h);
    }
    upper(xs.filter(x => floors > 1 || Math.abs(x-px) > r+1), .85, .85, 1.5, .1, false);
    if (top < H-.7) cornice(false);
    return true;
  }
  return false;
}
