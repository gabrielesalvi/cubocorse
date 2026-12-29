import { highRises } from './high-rise-data.js';
import { planKey } from './high-rise-key.js';

const finish = {
  residential:[0xe2d6c5,0xd1c0ae,0xe6e1d8,0xd7b89a,0xd4cfc3,0xe3c7b2],
  core:[0xcec4b8,0xbcafa2,0xd6d2ca,0xc0ad9c,0xc1beb8,0xd4bda9],
  masonry:[0xe1ceb0,0xbe9776,0xe4ddce,0xcfa777,0xdfb790,0xd1c4b5],
  office:[0x8e9da5,0x829398,0x8e9da8,0x858f95,0xa5aaa4,0x98a3a8],
  bank:[0xe6e4dd], court:[0xc4b698], brick:[0xb16550],
  raffaello:[0xbfb8ab], tiziano:[0xcdd4d0],
  belfry:[0xd9c7a3,0xb3a894,0xa8745a,0xd8d0bf], lantern:[0xaa7055],
  pallata:[0xa59a86], broletto:[0x988d7b], francesi:[0x9c9688],
  drum:[0xd8cbaf], church:[0xb89c80], gas:[0x635d55], water:[0xbcb8a9],
  cylinder:[0xb7b5af], stack:[0x9caab3], plant:[0x8da1af]
};
const detailed=new Map(), outlines=new Map();
for (const [id,tile,near,far,kind,floors,variant] of highRises) {
  const palette=finish[kind];
  const profile={profile:'high-rise',kind,floors,variant,colour:palette[variant%palette.length]};
  detailed.set(id,{near,profile});
  outlines.set(tile+'/'+far,profile);
}

export function highRiseProfile(v) {
  if (v.h<20 || v.survey || v._override || v._zona || v.passaggio) return;
  const entry=detailed.get(v.id);
  if (!entry || entry.near!==planKey(v.z,v.h,v.anelli[0].flat(),100)) return;
  return {...entry.profile, height:v.h};
}

export function highRiseOutline([i,j,z,h,,,ring]) {
  if (h<20) return;
  return outlines.get(i+'_'+j+'/'+planKey(z,h,ring,10));
}

// Reuse ordinary district batches. A single dark band helps separate glazing
// from masonry without sending every individual window to the distant mesh.
export function highRiseBands({kind,colour},h,length,draw) {
  if (length>6 && (kind==='office' || kind==='bank' || kind==='court' || kind==='plant')) {
    draw(0,h*.18,colour);
    draw(h*.18,h-.95,kind==='plant'?0x768c98:kind==='court'?0x898778:0x5d788a);
    draw(h-.95,h,colour);
  } else if (length>8 && (kind==='raffaello' || kind==='tiziano')) {
    const base=kind==='raffaello'?h*2/15:h*3/15;
    draw(0,base,kind==='raffaello'?0x974f50:0xad7063);
    draw(base,h,colour);
  } else draw(0,h,colour);
}

// The Pallata shaft and its bell lantern have separate footprints.
// Recess the roof so battlements never raise the surveyed building.
function battlements(plan) {
  const rise=1.28;
  return {rise,colour:0xb0987c,emit(top,triangle) {
    const n=plan.length, base=top-rise;
    let x=0,y=0;
    for(let i=0;i<n;i+=2) { x+=plan[i]; y+=plan[i+1]; }
    const centre=[x*2/n,base,-y*2/n];
    for(let i=0;i<n;i+=2) {
      const j=(i+2)%n;
      const dx=plan[j]-plan[i],dy=plan[j+1]-plan[i+1],L=Math.hypot(dx,dy);
      const point=(u,d,y)=>[plan[i]+(dx*u-dy*d)/L,y,-plan[i+1]-(dy*u+dx*d)/L];
      triangle(point(0,0,base),point(L,0,base),centre);
      if (L<1.6) continue;
      const count=Math.max(1,Math.round(L/1.94)), step=L/count;
      for(let m=0;m<count;m++){
        const a=step*(m+.23),b=step*(m+.77);
        const ring=[[a,0],[b,0],[b,.55],[a,.55]];
        const bottom=ring.map(([u,d])=>point(u,d,base));
        const head=ring.map(([u,d])=>point(u,d,top));
        for(let k=0;k<4;k++){
          const l=(k+1)%4;
          triangle(bottom[k],bottom[l],head[k]);triangle(head[k],bottom[l],head[l]);
        }
        triangle(head[0],head[1],head[2]);triangle(head[0],head[2],head[3]);
      }
    }
  }};
}

// Reserve the crown inside the recorded height. Narrow bell chambers use
// a hipped cap, the polygonal drum uses a succession of tapered rings.
export function crown(profile, plan) {
  if (profile?.profile!=='high-rise') return;
  const {kind}=profile;
  if (kind==='pallata') return battlements(plan);
  if (!['belfry','lantern','drum'].includes(kind)) return;
  const n=plan.length;
  let x=0,y=0;
  for(let k=0;k<n;k+=2) { x+=plan[k]; y+=plan[k+1]; }
  x*=2/n; y*=2/n;
  let radius=Infinity;
  for(let k=0;k<n;k+=2) {
    const l=(k+2)%n, dx=plan[l]-plan[k], dy=plan[l+1]-plan[k+1];
    const distance=(dx*(y-plan[k+1])-dy*(x-plan[k]))/Math.hypot(dx,dy);
    if (!(distance>.1)) return;
    radius=Math.min(radius,distance);
  }
  const dome=kind==='drum';
  const rise=Math.min(7,radius*(dome?.8:.83));
  const colour=dome?0x778783:0x95634d;
  return {rise,colour,emit(top,triangle) {
    const steps=dome?5:1;
    const at=(k,s)=>{
      const a=s/steps*Math.PI/2, scale=Math.cos(a);
      return [x+(plan[k]-x)*scale,top-rise+rise*Math.sin(a),-y-(plan[k+1]-y)*scale];
    };
    for(let k=0;k<n;k+=2) {
      const l=(k+2)%n;
      for(let s=0;s<steps;s++){
        triangle(at(k,s),at(l,s),at(k,s+1));
        if (s+1<steps) triangle(at(k,s+1),at(l,s),at(l,s+1));
      }
    }
  }};
}
