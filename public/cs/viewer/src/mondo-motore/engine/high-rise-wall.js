import { belfryWall } from './belfry.js';

// Reuse per-district buffers. Geometry costs depend on exposed area,
// not the full perimeter of overlapping DBT shafts and service cores.
export function highRiseWall(ctx) {
  const {v,E,i,out,vid,z,quad,obox,lod}=ctx;
  const {kind,variant,floors}=v.survey;
  const H=v.h, L=E.L, B=out.finiture, full=lod>=2;
  const blind=Math.max(0,(v.lati?.[i]?.[0] || 0)-v.z);
  if (blind>=H-.02 || L<.1) return true;
  if (['pallata','broletto','francesi','belfry'].includes(kind)) {
    belfryWall(ctx);
    return true;
  }
  const pos=(x,y,d)=>[E.ax+E.dx*x+E.nx*d,z+y,-E.ay-E.dy*x-E.ny*d];
  const rect=(a,b,y,h,c,d=.07)=>{
    a=Math.max(0,a); b=Math.min(b,L); y=Math.max(blind,y); h=Math.min(h,H);
    if (b-a<.01 || h-y<.01) return;
    quad(B,pos(a,y,d),pos(b,y,d),pos(b,h,d),pos(a,h,d),c,vid);
  };
  const beam=(a,b,y,h,c,d)=>{
    a=Math.max(0,a); b=Math.min(b,L); y=Math.max(blind,y); h=Math.min(h,H);
    if (b-a<.01 || h-y<.01) return;
    if (full) obox(B,E,a,b,z+y,z+h,.015,d,c,vid);
    else rect(a,b,y,h,c,d);
  };
  const trim=0xe0dcd2, dark=0x30414d, iron=0x505c62, shadow=0x232e36;
  if (kind==='core' || kind==='stack' || kind==='water' || kind==='cylinder') {
    const stack=kind==='stack', tank=kind==='water';
    const base=H-(tank?7:stack?2:1.55);
    rect(0,L,base,H,stack?0x75848d:tank?0x8e999e:0x99978f);
    beam(0,L,H-.35,H,iron,.15);
    if (tank) beam(0,L,base-.5,base,trim,.24);
    if (kind==='core' && L>2 && full) {
      const w=Math.min(1.3,L*.48);
      for (let k=1;k<floors;k++) {
        const y=k*H/floors;
        if (y<blind+.15) continue;
        rect((L-w)/2,(L+w)/2,y,y+.72,dark);
      }
    } else if (kind==='cylinder') {
      rect(0,.14,0,base,0x928e87);
      if (full) for (let y=4;y<base;y+=4) rect(0,L,y,y+.13,iron,.1);
    }
    return true;
  }
  if (kind==='gas') {
    // Steel polygonal tank. Horizontal courses and paired uprights run
    // around its measured twelve-sided footprint.
    if (full) for (let y=.7;y<H-.7;y+=1.02) rect(0,L,y,y+.13,0x938776);
    for(const y of [2,H*.38,H*.73,H-1.6]) beam(0,L,y,y+.36,0x393834,.24);
    beam(0,.18,0,H,0x322d29,.29);
    rect(.2,.3,0,H,0xb4a68b,.14);
    beam(0,L,H-.42,H,0x272829,.32);
    return true;
  }
  if (kind==='lantern' || kind==='drum' || kind==='church') {
    const y=H-(kind==='church'?10:7);
    beam(0,L,H-.54,H,0xc3ac91,.23);
    beam(0,L,y-.32,y,0xe2cdaa,.17);
    if (L>1.6 && (kind!=='drum' || i%2===0)) {
      const count=Math.max(1,Math.floor(L/4));
      for(let j=0;j<count;j++){
        const x=L*(j+.5)/count,r=Math.min(L/count*.26,1.08);
        const arc=k=>pos(x+r*Math.cos(k*Math.PI/8),H-2.7+r*Math.sin(k*Math.PI/8),.12);
        rect(x-r,x+r,y+.5,H-2.7,shadow,.12);
        for(let k=0;k<8;k+=2) quad(B,pos(x,H-2.7,.12),arc(k),arc(k+1),arc(k+2),shadow,vid);
        if (full) rect(x-.065,x+.065,y+.5,H-2.6,trim,.15);
      }
    }
    return true;
  }
  if (kind==='plant') {
    rect(0,L,H*.67,H*.83,dark);
    if (full) for(let x=1;x<L;x+=3.8) rect(x,x+.13,0,H,0xabb7bb,.12);
    beam(0,L,H-.42,H,iron,.21);
    return true;
  }
  const bank=kind==='bank', court=kind==='court';
  const step=(H-.55)/floors;
  if (bank || court || kind==='office') {
    const edge=bank?Math.min(L*.21,3.8):.36;
    beam(0,L,H-.6,H,trim,.2);
    if (L<(bank?10:2.4)) return true;
    const glass=bank?0x5d839d:court?0x575a4e:[0x456372,0x496371,0x486570][variant%3];
    for (let k=0;k<floors;k++) {
      const a=k*step;
      if (a<blind-.1) continue;
      const low=k?a+step*.28:.14;
      rect(edge,L-edge,low,a+step*.94,k?glass:shadow);
      rect(edge,L-edge,a+step*.94,a+step,bank?0xb7c6ce:0xd9d8d1,.11);
      if (full && bank) rect(edge,L-edge,a+step*.61,a+step*.67,0x99a9b1,.12);
    }
    if(full || court) {
      const n=Math.max(1,Math.round((L-2*edge)/(court?2.45:1.68)));
      for(let j=0;j<=n;j++){
        const x=edge+j*(L-2*edge)/n;
        if (court) beam(x-.15,x+.15,0,H-.62,0xc4b698,.21);
        else rect(x-.055,x+.055,0,H-.6,bank?0xa9bbc5:0xbec4c4,.16);
      }
    }
    for (const x of [edge,L-edge]) beam(x-.12,x+.12,0,H-.6,trim,.24);
    return true;
  }

  const polo=kind==='raffaello'||kind==='tiziano', masonry=kind==='masonry';
  const brick=kind==='brick';
  // San Polo, Raffaello. Broad stacked balcony bays separated by
  // blank concrete piers above the recessed red plinth.
  if (kind==='raffaello' && L>60) {
    const podium=2*step, bay=L/6;
    rect(0,L,0,podium,0x974f50);
    rect(0,L,podium,H,0xaea698);
    for(let j=0;j<6;j++) {
      const a=j*bay, b=a+bay;
      const left=a+1.24, right=b-1.24;
      for(let k=0;k<floors;k++) {
        const y=k*step;
        if(k<2) {
          for (let m=0;m<3;m++) rect(left+3*m,left+3*m+1.23,y+.8,y+2.25,dark,.12);
          continue;
        }
        rect(left,right,y+.44,y+step-.29,0x4e5a5d,.1);
        if(full) for(let m=1;m<5;m++) {
          const x=left+(right-left)*m/5;
          rect(x-.075,x+.075,y+.48,y+step-.29,0xbdb7ae,.17);
          if ((k*13+m*7+j)%4===0) rect(x+.1,x+1.85,y+1.7,y+step-.32,0xd3cfc5,.16);
        }
        beam(left,right,y-.13,y+.69,0xb7b1a6,.36);
        if (full) rect(left,right,y+.7,y+.8,iron,.37);
      }
      beam(a,a+1.23,0,H,0xcac3b6,.43);
      beam(b-1.23,b,0,H,0xcac3b6,.43);
    }
    beam(0,L,H-.55,H,0x9d958a,.29);
    return true;
  }
  const end=polo && L>=10 && L<15;
  if (polo) {
    rect(0,L,0,3*step,kind==='raffaello'?0x974f50:0xaf7366,.04);
    rect(0,L,0,.92,iron,.06);
  }
  if (end || L<2.1) return true;
  const bays=Math.max(1,Math.floor(L/(polo?2.7:masonry?3:3.18)));
  const pitch=L/bays;
  const w=Math.min(polo?1.18:1.51,pitch*.54);
  const ledge=masonry?0xdbceb5:trim;
  beam(0,L,H-.43,H,masonry?0x937961:0xd7d5ca,.19);
  for(let j=0;j<bays;j++){
    const x=(j+.5)*pitch;
    const service=polo && (j+3)%7===0;
    const loggia=full && !polo && !masonry && !brick && bays>=4 && (j+variant)%4===1;
    if (service) {
      rect(x-.95,x+.95,0,H-.43,0xabb9b6,.06);
      rect(x-1.04,x-.94,0,H-.43,trim,.1);
      rect(x+.94,x+1.04,0,H-.43,trim,.1);
    }
    for (let k=0;k<floors;k++) {
      const y=k*step;
      if (y<blind-.1) continue;
      const low=y+(loggia?.23:.87), high=y+step*.81;
      const glass=(j*31+k*17+variant)%9<2?0x748184:dark;
      if (service) {
        rect(x-.74,x+.74,y+.55,y+1.12,0x607578,.13);
      } else if (loggia && k>0) {
        rect(x-pitch*.42,x+pitch*.42,low,high,shadow);
        rect(x-w*.48,x+w*.48,low,high-.12,0x4c6069,.1);
        beam(x-pitch*.45,x+pitch*.45,low-.19,low+.02,ledge,.39);
        rect(x-pitch*.44,x+pitch*.44,low+.06,low+.9,0x839090,.35);
        rect(x-pitch*.45,x+pitch*.45,low+.91,low+.99,iron,.36);
      } else {
        const left=x-w/2,right=x+w/2;
        rect(left,right,low,high,glass,.11);
        if (full) {
          rect(left-.1,right+.1,low-.13,low,ledge,.15);
          if (!polo) rect(x-.034,x+.034,low,high,ledge,.15);
          if ((j*5+k*13+variant)%8===0) rect(left,right,high-.51,high,0xbeb9ad,.14);
        }
      }
    }
  }
  if (full && (masonry || polo || brick)) {
    for(let k=1;k<floors;k++) rect(0,L,k*step-.17,k*step,ledge,.09);
  }
  return true;
}
