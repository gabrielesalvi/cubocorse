// DBT Brescia, tile coordinates in local metres. Both renderers use
// the same (role, tile, base, height, footprint) signatures. The coarse
// mesh has no IDs and rounds vertices to decimetres.
// Sources for interpretation and reference shots in docs/WORLD.md.
export const LANDMARKS = {
  'RLB-516c2a3d-e956-443d-8769-d0f655ad5e3b': ['mercury', '59_47', 133.37, 73.13, [6819.2, 1963.72, 6813.68, 1941.77, 6829.48, 1937.72, 6830.85, 1943.06, 6836.74, 1941.55, 6841.05, 1958.24]],
  'RLB-05483f64-2a04-4185-8f44-e03d80a77e9f': ['capRoof', '59_47', 133.62, 81.4, [6832.89, 1951.32, 6827.9, 1952.64, 6827.17, 1949.87, 6822.36, 1951.15, 6821.12, 1946.31, 6830.9, 1943.82]],
  'RLB-ecae351f-3b8f-4296-8fed-22658d3e16bc': ['inaWing', '60_53', 145.15, 46.39, [7157.09, 3496.77, 7151.43, 3497.4, 7150.52, 3489.37, 7171.02, 3487.06, 7171.52, 3491.26, 7156.65, 3492.99]],
  'RLB-86952631-6199-4da0-aa1d-5ff1fa605af8': ['ina', '60_53', 145.2, 54.89, [7173.15, 3505.16, 7158.25, 3506.74, 7156.65, 3492.99, 7171.52, 3491.26]],
  'RLB-ccab611c-fcdd-4b16-b16c-7d0406451445': ['inaRoof', '60_53', 145.19, 57.76, [7167.19, 3503.89, 7160.16, 3504.73, 7159.82, 3501.74, 7158.13, 3501.94, 7157.64, 3497.66, 7159.28, 3497.47, 7158.95, 3494.62, 7166.03, 3493.81]],
  'RLB-33240263-5e27-44d7-9671-5960f00f26ed': ['plant', '58_41', 120.01, 32.59, [6497.67, 427.75, 6500.41, 438.36, 6480.13, 443.6, 6473.52, 416.55, 6482.8, 414.21, 6480.46, 404.38, 6510.74, 396.72, 6513.09, 406.73, 6522.43, 404.34, 6529.27, 430.98, 6509.23, 436.16, 6506.47, 425.48, 6507.01, 425.33, 6505.25, 418.47, 6495.37, 420.94, 6497.18, 427.85]],
  'RLB-e88e2429-54fc-4ad1-ac04-ffb3c08067b7': ['plant', '58_41', 120.09, 34.2, [6495.87, 529.77, 6487.05, 494.71, 6484.88, 485.27, 6507.67, 479.15, 6529.79, 473.86, 6560.85, 465.9, 6577.1, 462.08, 6588.08, 506.78]],
  'RLB-18bb864e-48d3-4144-ac82-aa47abbbbb1c': ['plant', '58_41', 132.68, 24.71, [6497.18, 427.85, 6495.37, 420.94, 6505.25, 418.47, 6507.01, 425.33]],
  'RLB-3bf6fa56-ec33-4364-8e2b-8fc76d93efe4': ['plant', '58_41', 120.16, 30.83, [6507.08, 476.51, 6498.96, 478.61, 6497.56, 473.25, 6505.93, 471.46]],
  'RLB-4e18d881-c6fa-4b50-aa94-713f971f3588': ['plant', '58_41', 120.2, 31.14, [6506.22, 435.73, 6502.78, 436.63, 6500.98, 429.45, 6504.43, 428.59]],
  'RLB-46eaec7a-1161-4031-b2fb-7cfb83249335': ['plant', '58_41', 120.16, 10.03, [6505.93, 471.46, 6510.86, 470.41, 6511.96, 475.28, 6507.08, 476.51]],
  'RLB-2972e730-6337-4aca-ae07-9a989ef408d9': ['plant', '58_41', 120.18, 9.98, [6520.87, 473.25, 6516.08, 474.31, 6515.01, 469.48, 6519.73, 468.48]],
  'RLB-d7e1eb05-e07d-4452-8f6d-316d80a68d55': ['plant', '58_41', 120.2, 30.94, [6529.18, 471.19, 6520.87, 473.25, 6519.54, 467.79, 6527.94, 465.76]],
  'RLB-80fbc914-6ce3-4d9d-bd72-fad3ae8ed3d5': ['stack', '58_41', 120.17, 118.42, [6547.94, 441.2, 6543.13, 449.23, 6535.18, 444.41, 6539.95, 436.44]],
  'RLB-e6045eac-61cb-4af8-9461-687c70256cf6': ['plant', '58_41', 119.97, 32.47, [6568.09, 421.54, 6547.92, 426.51, 6541.28, 399.57, 6561.43, 394.59]],
  'RLB-eb2236a0-2951-4acb-9c28-efd7acb3eac2': ['plant', '58_41', 120.25, 10.01, [6552.02, 465.63, 6547.28, 466.79, 6546.12, 461.42, 6550.77, 460.41]],
  'RLB-4e5af85b-14fa-4953-a722-95286cf1368c': ['plant', '58_41', 120.19, 31.2, [6560.28, 463.57, 6552.02, 465.63, 6550.75, 459.69, 6558.9, 457.9]],
  'RLB-d4edb869-34c6-4367-a5b4-e702f42bcd6f': ['plant', '58_41', 119.9, 15.59, [6620.42, 497.36, 6598.42, 502.88, 6594.11, 485.58, 6616.11, 480.1]],
  'RLB-89eecd73-9f28-4f87-b63d-a722ab8fd157': ['west', '73_44', 124.54, 56.32, [10323.5, 1121.26, 10292.47, 1105.47, 10299.52, 1091.86, 10330.37, 1107.84]],
  'RLB-361f7abf-a7aa-426c-b4a7-ae8c201deaa0': ['shaft', '73_44', 124.64, 58.48, [10313.17, 1105.08, 10309.87, 1111.46, 10306.13, 1109.52, 10309.43, 1103.14]],
  'RLB-a65fa20d-4b9e-4ebf-963b-9f5f031f5390': ['core', '73_44', 124.83, 62.58, [10332.34, 1118.13, 10329.6, 1123.44, 10323.95, 1120.48, 10326.54, 1115.34]],
  'RLB-ce35284b-c65a-4088-92f7-d2dd770b2805': ['east', '73_44', 124.53, 55.42, [10334.81, 1111.17, 10335.37, 1110.09, 10371.53, 1128.57, 10364.59, 1142.26, 10328.37, 1123.63, 10328.8, 1122.99, 10329.6, 1123.44, 10335.55, 1111.66]],
  'RLB-9aba5e85-1326-4ef5-a278-ae8085429f16': ['shaft', '73_44', 124.92, 58.42, [10352.84, 1124.56, 10349.54, 1131.01, 10345.72, 1129.05, 10349.01, 1122.6]],
  'RLB-5a2927a3-1bf0-47e6-8d01-40e94e8cd167': ['shaft', '73_44', 125.16, 58.42, [10367.66, 1132.11, 10364.3, 1138.48, 10360.49, 1136.65, 10363.87, 1130.19]],
  'RLB-44fde5fe-2ded-4127-a128-848c83162f30': ['core', '73_44', 124.56, 59.22, [10335.55, 1111.66, 10332.34, 1118.13, 10326.54, 1115.34, 10329.94, 1108.65]],
  'RLB-4f47b76b-9a47-4de0-ad65-9980c77ef37c': ['shaft', '73_44', 124.59, 58.48, [10303.55, 1099.43, 10300.21, 1105.72, 10296.45, 1103.72, 10299.79, 1097.44]],
  'RLB-10612414-2162-488f-9f72-b7cc05a38484': ['retired', '72_44', 124.65, 55.86, [10068.48, 1053.73, 10061.5, 1067.22, 10025.66, 1048.92, 10032.68, 1035.21]],
  'RLB-d4bf2859-b08e-41dc-b7c9-01cdd45c4335': ['retired', '72_44', 124.79, 58.31, [10049.06, 1045.21, 10050.14, 1046.28, 10050.53, 1047.75, 10050.43, 1048.51, 10050.14, 1049.22, 10049.06, 1050.29, 10048.36, 1050.59, 10046.84, 1050.59, 10045.52, 1049.83, 10045.06, 1049.22, 10044.76, 1048.51, 10044.76, 1046.99, 10045.52, 1045.68, 10046.13, 1045.21, 10047.6, 1044.82]],
  'RLB-274143f6-d942-47a8-86fd-7c57aabde1f7': ['retired', '72_44', 124.72, 58.15, [10064.71, 1057.07, 10063.1, 1060.17, 10059.93, 1058.52, 10061.54, 1055.42]],
  'RLB-11aa4653-deb5-4ca1-9682-20e977354038': ['retired', '72_44', 124.63, 63.25, [10030.63, 1039.39, 10026.34, 1047.78, 10020.96, 1045.26, 10025.34, 1036.68]],
  'RLB-37ca4af7-205f-46a9-b726-82d1d0dde284': ['retired', '72_44', 124.72, 58.31, [10058.35, 1057.87, 10059.66, 1058.62, 10060.12, 1059.23, 10060.42, 1059.93, 10060.42, 1061.44, 10060.12, 1062.15, 10059.06, 1063.22, 10057.6, 1063.61, 10056.84, 1063.51, 10056.14, 1063.22, 10055.07, 1062.15, 10054.68, 1060.69, 10054.78, 1059.93, 10055.53, 1058.62, 10056.14, 1058.16, 10057.6, 1057.77]],
  'RLB-54aef494-fc80-4934-8317-6b1f2a236a2d': ['retired', '72_44', 124.58, 60.73, [10031.99, 1036.71, 10030.63, 1039.39, 10025.34, 1036.68, 10026.85, 1034.1]],
  'RLB-f1f71cae-0646-4413-9d37-da574a90f10e': ['retired', '72_44', 124.02, 56.02, [10020.61, 1046.08, 10009.46, 1040.31, 9996.11, 1033.95, 9989.87, 1030.72, 9996.89, 1016.96, 10027.6, 1032.66]],
  'RLB-54742129-7f2e-4307-823c-8543225fc35f': ['retired', '72_44', 124.36, 58.52, [10010.89, 1033.61, 10012.19, 1034.36, 10012.65, 1034.96, 10013.04, 1036.41, 10012.94, 1037.16, 10012.19, 1038.46, 10011.59, 1038.92, 10010.89, 1039.21, 10009.4, 1039.21, 10008.1, 1038.46, 10007.64, 1037.86, 10007.25, 1036.41, 10007.35, 1035.66, 10008.1, 1034.36, 10008.7, 1033.9, 10010.15, 1033.51]],
  'RLB-e9f6c303-f4d6-4fea-a50b-1717427c8d2f': ['retired', '71_44', 124.01, 58.52, [9998.67, 1027.36, 9999.41, 1027.69, 10000.5, 1028.85, 10000.87, 1030.4, 10000.74, 1031.19, 9999.65, 1032.55, 9998.94, 1032.91, 9997.36, 1033.03, 9996.61, 1032.78, 9995.41, 1031.75, 9994.88, 1030.25, 9995.36, 1028.67, 9995.86, 1028.12, 9997.04, 1027.37]],
  'RLB-fac86f37-217b-4c2f-9b33-6727b9a67128': ['retired', '71_44', 124.01, 58.36, [9998.99, 1023.46, 9997.38, 1026.65, 9994.21, 1025.06, 9995.82, 1021.86]],
  'RLB-64e61db6-1bb4-424e-a37a-667a179f5605': ['plant', '57_41', 120.24, 10.41, [6435.26, 508.15, 6432.57, 497.38, 6457.62, 491.17, 6457.78, 491.8, 6454.91, 492.49, 6457.46, 502.65]],
  'RLB-1c205bd3-274b-4851-84a7-538114ab8696': ['plant', '57_41', 120.17, 14.81, [6420.62, 500.36, 6407.78, 448.91, 6444.64, 439.72, 6457.62, 491.17]],
  'RLB-5bfcc4e9-79cd-4df2-a083-1327583c022d': ['plant', '57_42', 120.29, 26.88, [6495.37, 568.14, 6490.26, 569.07, 6485.23, 569.31, 6480.21, 568.89, 6475.29, 567.82, 6470.55, 566.11, 6466.08, 563.81, 6461.94, 560.93, 6458.21, 557.55, 6454.96, 553.7, 6452.24, 549.46, 6450.1, 544.91, 6448.56, 540.11, 6486.03, 530.76]],
  'RLB-1095868e-099f-4782-807b-803abe17c468': ['plant', '57_42', 120.27, 23.25, [6485.43, 528.34, 6465.14, 533.41, 6454.91, 492.49, 6477.74, 486.98, 6479.97, 496.23, 6487.05, 494.71, 6493.1, 518.77, 6485.37, 520.78, 6486.59, 525.63, 6494.34, 523.69, 6495.87, 529.77, 6486.34, 531.96]],
  'RLB-8b161cf1-73d6-4efe-abcf-01da6486cb30': ['plant', '57_42', 130.09, 19.55, [6474.33, 541.92, 6473.36, 537.8, 6479.65, 536.47, 6480.59, 540.41]],
  'RLB-b7c0d018-28d0-43da-86a6-1ae1fbe3f7e1': ['plant', '57_42', 129.45, 9.47, [6481.92, 547.39, 6474.97, 549.02, 6473.36, 542.17, 6480.2, 540.5]],
  'RLB-1fa997d1-ffa7-4148-99c5-0493a5d093c3': ['plant', '57_42', 129.81, 19.0, [6482.06, 540.06, 6482.74, 542.95, 6484.04, 542.68, 6484.69, 545.33, 6481.6, 546.0, 6480.2, 540.5]],
  'RLB-75d08b72-8004-47f4-a889-574cdd5396a2': ['plant', '57_42', 130.74, 20.71, [6494.34, 523.69, 6486.59, 525.63, 6485.37, 520.78, 6493.1, 518.77]],
  'RLB-34c08ac1-aaa8-4f5b-b815-b9930de54b35': ['plant', '57_42', 129.8, 9.42, [6497.49, 567.68, 6495.37, 568.14, 6486.34, 531.96, 6488.6, 531.46]],
  'RLB-96ebe7f7-9a76-4b6e-8483-616f9c79aabd': ['plant', '58_42', 131.76, 22.12, [6526.12, 522.23, 6532.66, 548.49, 6495.0, 557.88, 6488.6, 531.46]],
  'RLB-feceb605-d90f-4080-8ed9-8f6573fc4e4e': ['plant', '58_42', 120.32, 29.91, [6624.78, 496.28, 6631.6, 523.63, 6632.23, 531.29, 6631.04, 539.44, 6627.8, 546.81, 6622.86, 553.1, 6616.26, 557.97, 6609.02, 560.94, 6502.54, 587.55, 6495.0, 557.88, 6532.66, 548.49, 6526.12, 522.23, 6595.12, 505.02, 6594.81, 503.78]],
};

const STYLES = {
  stack:[0x95b5ce,1], plant:[0x879db0,1],
  mercury:[0x375369,22], capRoof:[0x798692,1],
  ina:[0x935e47,13], inaWing:[0x935e47,11], inaRoof:[0x925941,1],
  east:[0xa6a59e,18], west:[0xa6a59e,18], core:[0x94c3b9,18], shaft:[0x799cb2,18]
};
const tiles = new Map();
for (const [id,entry] of Object.entries(LANDMARKS)) {
  const tile=entry[1];
  if (!tiles.has(tile)) tiles.set(tile,[]);
  tiles.get(tile).push([id,entry]);
}

function profile(id,[role,,z,height,ring]) {
  const [colour,floors]=STYLES[role] || [];
  return {profile:'landmark',role,id,colour,floors,z,height,ring};
}

export function landmarkProfile(v) {
  const entry=LANDMARKS[v.id];
  if (!entry || v._override || v._zona || v.passaggio) return;
  const [,,z,h,plan]=entry, pts=v.anelli[0];
  if (Math.abs(z-v.z)>.02 || Math.abs(h-v.h)>.02 || plan.length!==2*pts.length ||
      !pts.every(([x,y],i)=>Math.hypot(x-plan[i*2],y-plan[i*2+1])<.02)) return;
  return profile(v.id,entry);
}

export function outlineProfile([i,j,z,h,,,ring]) {
  if (h<9) return;
  const sites=tiles.get(i+'_'+j);
  if (!sites) return;
  for (const [id,entry] of sites) {
    const [,,base,height,plan]=entry;
    if (Math.abs(base-z)<.051 && Math.abs(height-h)<.051 &&
        ring.length===plan.length && plan.every((n,k)=>Math.abs(n-ring[k])<.051))
      return profile(id,entry);
  }
}

// The 2022 demolition of the Tintoretto tower affects ten high
// volumes together. Keep the low service buildings and manual corrections.
export function retireTintoretto(td) {
  if (td.retiredTower || !td.tassello) return;
  const parts=tiles.get(td.tassello.join('_'))?.filter(([,entry])=>entry[0]==='retired');
  if (!parts?.length) return;
  const group=td.volumi.filter(v=>landmarkProfile(v)?.role==='retired' && !v.survey);
  if (group.length!==parts.length || !parts.every(([id])=>group.some(v=>v.id===id))) return;
  td.volumi=td.volumi.filter(v=>!group.includes(v));
  td.retiredTower=true;
}

// Detailed façade bands, in metres above the DBT foot.
function landmarkBands({role,height:H,colour},i,L,band) {
  if (role==='stack') {
    const sky=[0x658dad,0x719aba,0x80a7c3,0x8db1cb,0x9abbcf,0xa9c5d9,0xb6cfe0,0xc3d8e6];
    sky.forEach((c,j)=>band(j*(H-.6)/8,(j+1)*(H-.6)/8,c));
    band(H-.6,H,0x84949d);
  } else if (role==='plant') {
    band(0,H*.68,0x798f9e);
    band(H*.68,H*.85,0x344c61);
    band(H*.85,H-.38,0xc5cbd0);
    band(H-.38,H,0x5f7386);
  } else if (role==='mercury') {
    band(0,13,0xc4bba7);
    band(13,18,0x42505b);
    band(18,H-.7,0x446a87);
    band(H-.7,H,0xc1c6c3);
    if(i===1 || i===4) {
      const w=i===1?.7:.32;
      for(let j=0;j<16;j++) {
        const a=18+(H-18.7)*j/16;
        band(a,a+.65,0xcac6b9,i===1?w:0,i===1?1:w);
      }
    }
  } else if(role==='ina'||role==='inaWing') {
    band(0,9,0xdacdb3);
    band(9,H,colour);
    for(let n=0;n<5;n++) {
      const y=12+n*8.15;
      if(y<H-.4) band(y,y+.36,0x614133);
    }
    band(H-.5,H,0x714939);
  } else if(role==='west'||role==='east') {
    band(0,4.2,0x89887e);
    band(4.2,H-2,colour);
    band(H-2,H,0xc9cbc5);
    if(L>20) for(const [x,c] of [[.02,0x5b9c9b],[.48,0x708dae],[.94,0x68a699]])
      band(4,H,c,x,x+.04);
  } else {
    band(0,H,colour);
    band(H-.6,H,0xb5b7ad);
  }
}

// Vertex gradients keep the silhouette cheap at kilometre scale.
export function distantWall({role,colour,height},base,ground,strip) {
  const top=ground+height;
  if (role==='stack') strip(base,top,0x658dad,0,1,0xc3d8e6);
  else if (role==='plant') strip(base,top,0x798f9e,0,1,0xb5c4ce);
  else if (role==='mercury') {
    strip(base,ground+18,0xc4bba7);
    strip(ground+18,top,0x375369,0,1,0x698da5);
  } else if (role==='ina'||role==='inaWing') {
    strip(base,ground+9,0xdacdb3);
    strip(ground+9,top,colour);
  } else strip(base,top,colour);
}

// Partition bands into disjoint panels to avoid coplanar faces.
function panelLayout(part,i,L,strip) {
  const bands=[];
  landmarkBands(part,i,L,(a,b,c,u=0,v=1)=>bands.push([a,b,c,u,v]));
  const levels=[...new Set(bands.flatMap(b=>b.slice(0,2)))].sort((a,b)=>a-b);
  for(let n=1;n<levels.length;n++) {
    const low=levels[n-1], high=levels[n];
    const rows=bands.filter(b=>b[0]<=low && b[1]>=high);
    const cuts=[...new Set(rows.flatMap(b=>b.slice(3)))].sort((a,b)=>a-b);
    for(let k=1;k<cuts.length;k++){
      const u=cuts[k-1],v=cuts[k];
      const row=rows.findLast(b=>b[3]<=u && b[4]>=v);
      if(row) strip(low,high,row[2],u,v);
    }
  }
}

export function landmarkWall({v,E,i,out,vid,z,quad,obox}) {
  const part=v.survey, {role,height:H}=part, L=E.L, B=out.finiture;
  const point=(x,y,d)=>[E.ax+E.dx*x+E.nx*d,z+y,-E.ay-E.dy*x-E.ny*d];
  const rect=(a,b,y,h,c,d=.11)=>{
    if (b<=a || h<=y) return;
    quad(B,point(a,y,d),point(b,y,d),point(b,h,d),point(a,h,d),c,vid);
  };
  const beam=(a,b,y,h,c,depth=.28)=>obox(B,E,a,b,z+y,z+h,.015,depth,c,vid);
  panelLayout(part,i,L,(a,b,c,l,r)=>rect(l*L,r*L,a,b,c,.045));
  const stone=0xd2cabb,steel=0xa7b2b7,shadow=0x202c38;
  if(role==='stack'){
    for(const x of [.28,.72]) rect(L*x-.17,L*x+.17,H-4.1,H-2.8,shadow);
    for(const x of [.18,L-.18]) rect(x-.08,x+.08,0,H,0xc0ccd6);
  } else if(role==='plant'){
    if(L>3) {
      const n=Math.ceil(L/4);
      for(let j=0;j<n;j++){
        const x=(j+.5)*L/n;
        rect(x-.064,x+.064,H*.68,H*.85,steel);
        rect(x-.026,x+.026,.15,H*.68,0x617786);
      }
      beam(0,L,H*.67,H*.68,0xaab8be);
      beam(0,L,H*.85,H*.86,0xcdd4da);
    }
  } else if(role==='mercury'){
    const a=i===4?L*.32:0,b=i===1?L*.7:L;
    const cols=Math.max(1,Math.round((b-a)/1.4));
    for(let j=0;j<=cols;j++){
      const x=a+(b-a)*j/cols;
      rect(Math.max(a,x-.046),Math.min(x+.046,b),18,H-.7,steel,.14);
    }
    for(let j=0;j<16;j++){
      const y=18+(H-18.7)*j/16;
      rect(a,b,y,y+.15,0x849eac);
      rect(a,b,y+1.6,y+1.67,0x91afc0);
      if(i===1||i===4){
        const [u,w]=i===1?[b,L]:[0,a];
        rect(u,w,y+.68,y+3.33,shadow);
        beam(u,w,y,y+.53,stone,.42);
      }
    }
    const bays=Math.max(1,Math.round(L/4.7));
    for(let j=0;j<bays;j++){
      const left=L*j/bays,right=L*(j+1)/bays,m=(left+right)/2;
      for(const x of [left+.22,right-.22])
        quad(B,point(m-.18,13,.22),point(m+.18,13,.22),point(x+.18,18,.22),point(x-.18,18,.22),stone,vid);
      rect(m-.46,m+.46,.35,12.5,0x455b68);
    }
    beam(0,L,17.65,18,0x818c90);
    if(i===2 || i===3) for(let j=0;j<32;j++){
      const y=18+(H-18.7)*j/32;
      beam(.1,L-.1,y,y+.19,stone,.48);
    }
  } else if(role==='capRoof'||role==='inaRoof'){
    const bottom=role==='capRoof'?73:55;
    const step=role==='capRoof'?.48:.93;
    for(let x=.25;x<L-.4;x+=step) rect(x,x+step*.54,bottom,H-.27,shadow);
  } else if(role==='ina'||role==='inaWing'){
    const ledge=0xb68970, brick=0x6f4535;
    // Arches have a dark reveal and a rounded head made from sectors.
    const arch=(x,r,lo,hi,c,d)=>{
      rect(x-r,x+r,lo,hi,c,d);
      const arc=k=>point(x+r*Math.cos(k*Math.PI/10),hi+r*Math.sin(k*Math.PI/10),d);
      for(let k=0;k<10;k+=2) quad(B,point(x,hi,d),arc(k),arc(k+1),arc(k+2),c,vid);
    };
    if(L>4){
      const bays=Math.max(1,Math.round(L/4.7));
      for(let j=0;j<bays;j++) arch((j+.5)*L/bays,Math.min(1.78,L/bays*.39),.1,6.35,0x312c29,.16);
      beam(0,L,8.85,9.12,stone,.34);
    }
    if(L>6){
      const major=role==='ina' && (i===3 || i===1);
      const n=major?3:Math.max(1,Math.round(L/2.95));
      const step=major?3:L/(n+1);
      for(let j=0;j<n;j++){
        const x=L/2+(j-(n-1)/2)*step;
        for(let level=0;level<4;level++){
          const y=12.4+level*8.15;
          if(y+7.5>H) break;
          if(major){
            arch(x,1.29,y,y+6.03,ledge,.12);
            arch(x,1.08,y,y+6.03,brick,.15);
          }
          for(const low of [y+.33,y+4.08]){
            rect(x-.65,x+.65,low,low+2.6,shadow,.18);
            rect(x-.49,x+.49,low+.14,low+2.43,0x48515a,.21);
            rect(x-.045,x+.045,low,low+2.48,0x272723,.24);
            rect(x-.76,x+.76,low-.14,low,ledge,.26);
          }
        }
      }
      for(let y=12;y<H-1;y+=8.15) beam(0,L,y,y+.22,brick,.3);
      if(role==='ina'){
        rect(L*.15,L*.85,48.25,51.58,shadow,.15);
        for(let j=0;j<10;j++){
          const x=(.16+.074*j)*L;
          rect(x-.07,x+.07,48.25,51.58,0xb18a70,.18);
          rect(x-.32,x+.32,52.4,54.3,shadow,.15);
        }
        beam(L*.12,L*.88,47.87,48.21,brick,.48);
      }
    }
  } else if(role==='east'||role==='west'){
    if(L>8){
      const n=Math.floor(L/2.95);
      for(let j=0;j<n;j++){
        const x=(j+.5)*L/n;
        for(let k=0;k<17;k++){
          const y=5.1+k*2.88;
          rect(x-.56,x+.56,y,y+1.36,(j*17+k*13)%7<2?0x757675:0x39464d);
          rect(x-.62,x+.62,y-.095,y,0xd1d2c8,.14);
        }
      }
      beam(0,L,3.98,4.27,0xd4d5ce);
    }
  } else if(role==='shaft'||role==='core'){
    for(let x=.16;x<L;x+=1.24) rect(x-.055,x+.055,4,H-.4,0xc1ddd7);
    for(let k=0;k<17;k++) rect(.06,L-.06,5+k*2.88,5.25+k*2.88,0x456071);
  }
  return true;
}
