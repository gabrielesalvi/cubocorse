// Parco commerciale Campo Grande, Brescia. The DBT solids already contain
// the round stair towers, returns and steps in the roofs. Preserve them.
// OSM business points locate the individual shops inside the retail slabs.
// Mapillary 16/06/2016, Via Genova and the garage (2876435715942702,
// 151634003575852, 177520534239688). Via Tadini, April and June 2016
// (170484771527993, 907190413397219, 318609129618491, 210394870590962).
// https://rossettogroup.it/nuova-apertura-a-brescia/ confirms the supermarket
// changed hands in 2024. The names below are fictional, for display only.
import { shopPanel } from './shopfronts.js';

// Exact DBT ID, role, vertex count, first and last corner guard the wall
// indices against a different version of the plan.
const sites = {
  'RLB-7ca29e3b-c479-45d1-9afe-38227415491e': ['furniture', 6, 4355.25, 1559.74, 4341.53, 1522.11],
  'RLB-9a07b7ab-419e-40df-ae8a-47f0ec1c8b64': ['depot', 6, 4393.24, 1557.93, 4385.42, 1501.87],
  'RLB-32e7b075-b3ea-47cc-9940-64eb27b72e99': ['diy', 9, 4396.11, 1492.77, 4409.91, 1589.79],
  'RLB-ca735b48-d9e4-4e8b-809c-d62660b0b1d1': ['depot', 4, 4407.7, 1573.86, 4397.19, 1500.19],
  'RLB-646ba4fe-9314-40fd-8362-0c6985b63814': ['gallery', 6, 4270.78, 1614.32, 4267.73, 1606.14],
  'RLB-a58dec83-6e75-46ab-afb7-e738681a06c0': ['lobby', 10, 4341.99, 1659.26, 4380.04, 1645.8],
  'RLB-1e67f2d2-e1d1-4b7d-9005-b4849290f9a7': ['gallery', 4, 4383.91, 1637.03, 4380.18, 1626.75],
  'RLB-709b8a09-0ba4-4bbd-8996-5d7d3a1ad99b': ['gallery', 8, 4336.03, 1647.57, 4332.01, 1636.32],
  'RLB-11c83721-9a7e-4943-aadd-06d71298dcac': ['market', 8, 4335.83, 1669.12, 4333.22, 1662.08],
  'RLB-1e0068db-ce89-413b-b9e8-38ba76e2163d': ['marketEast', 7, 4380.04, 1645.8, 4345.83, 1657.86],
  'RLB-f770ee69-a180-4e37-80b9-f268ce9dc272': ['gallery', 4, 4339.74, 1653.14, 4337.58, 1647.03],
  'RLB-2f3c76a3-dca2-4412-a7f8-4952bb4c5fa4': ['portal', 8, 4348.48, 1665.1, 4345.83, 1657.86],
  'RLB-c08f5d84-d8be-4e2d-b32c-e86d26ed166f': ['gallery', 4, 4364.83, 1646.51, 4363.39, 1642.89],
  'RLB-bac0b932-c9c1-4f4d-a81e-43de24fa9d34': ['gallery', 4, 4293.5, 1657.31, 4289.88, 1647.92],
  'RLB-f265964a-fee5-46a3-9075-7d58401a421f': ['gallery', 10, 4289.68, 1658.71, 4286.06, 1649.32],
  'RLB-5c3caf93-8607-4227-bf88-ef4db91f3362': ['deck', 6, 4281.39, 1643.83, 4327.46, 1627.08],
  'RLB-2497ba8b-3888-4a52-8c22-610ddff95c65': ['shops', 36, 4547.93, 1536.55, 4546.95, 1529.21],
  'RLB-54bcc2d2-d3f4-48bb-93a5-53440158946f': ['centre', 12, 4594.55, 1529.65, 4594.3, 1527.17],
  'RLB-145e7bb6-4de0-409e-aedf-f0aeb372540b': ['burger', 4, 4654.93, 1551.92, 4652.18, 1539.87],
  'RLB-938286c7-03a5-4480-9611-80bd44abd969': ['shoes', 14, 4787.57, 1499.59, 4781.68, 1484.26],
  'RLB-9c8c7342-059f-42c2-87ea-17059da74dbb': ['shaft', 4, 4542.87, 1476.14, 4539.33, 1476.65],
  'RLB-ee914d17-0203-4076-978e-853b9227e973': ['shaft', 4, 4550.91, 1532.14, 4550.33, 1528.77],
  'RLB-82111146-999d-4984-9c99-295768533de1': ['shaft', 6, 4551.53, 1536.92, 4550.91, 1532.14],
  'RLB-ee606d62-a959-4bb3-b74b-b9f2d0f61a82': ['shaft', 4, 4621.36, 1522.04, 4620.97, 1518.59],
  'RLB-c9cbd207-3748-4bdb-9007-bfccf46bf518': ['shaft', 4, 4574.31, 1528.99, 4573.77, 1525.14],
  'RLB-237dbcf5-95f4-4d1f-993d-2b8acc76f601': ['shaft', 6, 4527.87, 1540.72, 4527.33, 1535.54],
  'RLB-141ef810-4ac7-4e5f-b626-19d3dae323f8': ['shaft', 4, 4668.54, 1515.32, 4667.97, 1511.81],
  'RLB-6e0ccb8e-a593-43ce-b6dd-ef3c4c31ce52': ['shaft', 6, 4598.39, 1530.37, 4598.09, 1526.63],
  'RLB-4825ecd2-7cf3-44b5-b3ec-f75ee8bd6a08': ['shaft', 7, 4621.95, 1525.51, 4621.36, 1522.04],
  'RLB-5a499c4e-ef66-4e14-be01-81dc2f8d2db7': ['shaft', 7, 4574.8, 1532.39, 4574.31, 1528.99],
  'RLB-7e2a1aba-5c82-4219-8d05-b2121b0b3f33': ['shaft', 6, 4645.73, 1523.38, 4645.09, 1518.81],
  'RLB-52bde3bc-0e1f-4c06-b362-431b596a9092': ['shaft', 4, 4645.09, 1518.81, 4644.6, 1515.23],
  'RLB-6057f6b3-993c-4a57-8d88-260d0961415e': ['shaft', 7, 4669.01, 1519.32, 4668.54, 1515.32],
  'RLB-a65566a6-fcdc-4bc6-8e31-b5474baf8594': ['shaft', 4, 4527.33, 1535.54, 4526.97, 1532.21],
};

const colours = {
  furniture: '#24486f', depot: '#b7bdaf', diy: '#dddeda',
  gallery: '#d9d9d4', lobby: '#d9d9d4', market: '#e5e4dc', marketEast: '#e5e4dc',
  deck: '#d8d8d5', portal: '#cacbc6', shops: '#c4bfb4', centre: '#bab9b4',
  shaft: '#d5d0c3', shoes: '#e4dfd9', burger: '#604839',
};

export function campoProfile(v) {
  const site = sites[v?.id], ring = v?.anelli?.[0];
  if (!site || !ring || v._override || v._zona || v.sospeso || v.passaggio || v.tettoia ||
      !(v.h > 3 && v.h < 13) || !(v.z > 122 && v.z < 126)) return null;
  const [role, n, x, y, u, w] = site;
  if (ring.length !== n || Math.hypot(ring[0][0]-x,ring[0][1]-y) > .05 ||
      Math.hypot(ring[n-1][0]-u,ring[n-1][1]-w) > .05) return null;
  return { profile: 'campo-grande', role, colour: colours[role], floors: 1 };
}

const brands = {
  park: ['PRATO BIRILLO', '#2d3e50', '#fffdf1'],
  market: ['IPER CARRIOLA', '#f4f2e8', '#2f6b4f'],
  diy: ['TRAPANOTTI', '#f9f9f3', '#b4622a'],
  furniture: ['SOFFICIOTTI', '#5d4a7a', '#fcf2e6'],
  clothes: ['MATASSA', '#27252a', '#f6f7ed', 'MODA'],
  moto: ['MOTO BIRULÒ', '#2f3940', '#edcc55'],
  home: ['CASA CUSCINO', '#262629', '#f6f3eb'],
  house: ['C A S A', '#262629', '#f6f3eb'],
  tech: ['VALVOLA', '#264278', '#ffffff'],
  food: ['PIGNATTA', '#6d3b2e', '#f3e3c0'],
  shoes: ['ZOCCOLANDIA', '#efece4', '#2f6f73', 'CALZATURE'],
  toys: ['BIRILLOPOLI', '#2a5b88', '#ffdb46'],
  burger: ['PATATRAC', '#39434d', '#f0e6d2'],
};

export function campoWall({v, E, i, out, vid, z, obox, quad}) {
  if (v.survey?.profile !== 'campo-grande') return false;
  const role = v.survey.role, H = v.h, L = E.L;
  if (L < .3 || v.lati?.[i]?.[0] > v.z + .2) return true;
  const B = out.finiture;
  const pos = (t,h,o) => [E.ax + E.dx*t + E.nx*o, z+h, -(E.ay + E.dy*t + E.ny*o)];
  function rect(a,b,low,high,c,o=.03) {
    a = Math.max(a,0); b = Math.min(b,L);
    low = Math.max(low,0); high = Math.min(high,H);
    if (b-a < .005 || high-low < .005) return;
    quad(B,pos(a,low,o),pos(b,low,o),pos(b,high,o),pos(a,high,o),c,vid);
  }
  function box(a,b,low,high,c,depth,back=0) {
    a = Math.max(a,0); b = Math.min(b,L);
    low = Math.max(low,0); high = Math.min(high,H);
    if (b-a < .005 || high-low < .005) return;
    obox(B,E,a,b,z+low,z+high,back,depth,c,vid);
  }
  function label(key) {
    const [name,bg,fg,trade] = brands[key];
    return {name,bg,fg,trade};
  }
  function sign(key,x,w,y,h) {
    const a = Math.max(.08,x-w/2), b = Math.min(L-.08,x+w/2);
    if (b-a < 1 || y < .05 || y+h+.05 > H) return;
    box(a-.05,b+.05,y-.05,y+h+.05,0x353c3e,.18);
    shopPanel(out,E,a,b,z+y,z+y+h,.194,vid,label(key));
  }
  // Slim box girders and diagonal steel bracing spanning the recessed entries.
  function truss(y,c) {
    const n = Math.round(L/1.35);
    for (let k=0;k<n;k++) {
      const a = k*L/n, b = (k+1)*L/n, l = y + (k%2)*.74, r = 2*y+.74-l;
      quad(B,pos(a,l,.21),pos(b,r,.21),pos(b,r+.09,.21),pos(a,l+.09,.21),c,vid);
    }
    for (const h of [y,y+.74]) box(0,L,h,h+.1,c,.25);
  }
  function glazing(key,a,b,head,display=false) {
    const m = (a+b)/2;
    rect(a,b,.12,head,0x243039,.052);
    if (!display) rect(a,b,1.3,head-.96,0x3e5961,.062);
    rect(a,b,head-.7,head-.12,0x556b72,.067);
    if (display && b-a>9) {
      for (const [l,r] of [[a+.23,m-1.9],[m+1.9,b-.23]])
        shopPanel(out,E,l,r,z+.36,z+head-.82,.07,vid,label(key),true);
    }
    const bays = Math.max(2,Math.round((b-a)/1.65));
    for (let k=0;k<=bays;k++) {
      const t = a+(b-a)*k/bays;
      rect(t-.045,t+.045,.12,head,0x98a0a0,.086);
    }
    rect(a,b,head-.82,head-.71,0x97a09f,.094);
    if (b-a>6) {
      rect(m-1.65,m+1.65,.03,2.77,0x202d33,.102);
      for (const p of [-1.6,0,1.6]) rect(m+p-.05,m+p+.05,.03,2.77,0x9ca5a5,.119);
      rect(m-1.6,m+1.6,1.11,1.2,0xe7dcb8,.13);
      for (const p of [-.21,.21]) box(m+p-.03,m+p+.03,.87,1.62,0xabaea8,.195,.133);
      box(m-1.8,m+1.8,2.77,3.01,0x858d8a,.31);
    }
  }
  function canopy(a,b,h,c) {
    box(a,b,h,h+.27,c,.86);
    rect(a,b,h+.04,h+.12,0x394147,.872);
  }
  const grey = 0x767d7e, white = 0xe7e6dd, red = 0xb82e38, brick = 0x9d6754;
  if (role === 'shaft') {
    // Cylindrical ends, modelled by the DBT as six- and seven-sided prisms.
    for (let h=1.5;h<H;h+=2.25) rect(0,L,h-.085,h,grey);
    rect(0,L,H-.32,H,grey,.045);
    return true;
  }
  rect(0,L,.01,.46,grey);
  rect(0,L,H-.27,H,grey);
  for (let t=4.8;t<L-.08;t+=4.8) rect(t,t+.044,.46,H-.27,role==='furniture'?0x183754:0x9ea3a0);
  if (role === 'furniture') {
    rect(0,L,.04,.57,0xa9493a,.043);
    if (i===0 || i===1) {
      const x = i===0 ? L-13 : 13;
      sign('furniture',x,19,H-3.74,3.16);
      for (let t=2;t<L-1;t+=5) rect(t-.96,t+.96,3.1,4.14,0x1b2c38,.06);
      if (i===1) { glazing('furniture',20,42,3.85,true); canopy(19.7,42.3,3.95,white); }
    } else if (i===2) sign('furniture',L/2,21,H-3.8,3.15);
  } else if (role==='diy' || role==='depot') {
    rect(0,L,H-1.1,H-.15,0x639342,.048);
    rect(0,L,.14,.7,0x64874c,.05);
    if (role==='diy' && i===1) {
      glazing('diy',L-40,L-9,3.7,true);
      canopy(L-40.4,L-8.6,3.86,0x679731);
      sign('diy',L-24.5,21,4.39,2.56);
      for (let t=5;t<L-43;t+=9) {
        rect(t,t+3.4,.15,3.7,0x88918e,.046);
        for (let y=.33;y<3.7;y+=.48) rect(t,t+3.4,y,y+.047,0x545e5d,.055);
      }
    } else if (role==='diy' && (i===0 || i===4)) sign('diy',L/2,Math.min(21,L-.5),H-3.7,2.57);
  } else if (role==='burger') {
    rect(0,L,H-.92,H,0x304332,.043);
    if (L>14) {
      glazing('burger',1.8,L-1.8,3.05);
      canopy(.7,L-.7,3.08,0x49392c);
      sign('burger',L*.5,6.6,3.4,.72);
    } else {
      for (let t=.14;t<L-.07;t+=.42) rect(t-.065,t+.065,.47,H-.94,0x886249,.06);
      sign('burger',L*.5,6.6,2.3,1.17);
    }
  } else if (role==='shoes') {
    if ([2,3,5].includes(i)) {
      const key = i===5?'toys':'shoes';
      glazing(key,.36,L-.36,3.52,true);
      canopy(.22,L-.22,3.63,grey);
      sign(key,L/2,Math.min(19,L-1.6),4.09,1.94);
    }
  } else if (role==='shops' || role==='centre') {
    const key = role==='shops' ? ({0:'clothes',32:'home',20:'food',24:'food'})[i] : ({0:'house',8:'tech'})[i];
    if (key) {
      const dark = key==='home' || key==='house', c = key==='food'?0x963c32:grey;
      rect(0,L,.48,H-.1,dark?0x292a2b:0xc2bdb5,.046);
      glazing(key,.25,L-.25,3.53,true);
      truss(3.55,c);
      if (key==='food') {
        truss(H-1.06,c);
        sign(key,L/2,7.7,H-2.86,2.4);
      } else {
        const w = key==='house'?10.5:dark?L-.4:Math.min(L-.5,14), h = dark?3.1:2.33;
        sign(key,L/2,w,H-h-.45,h);
      }
    } else if (role==='shops' && i===6) sign('moto',L/2,15,H-3.25,2.36);
  } else {
    // Via Genova. Terracotta masonry below silver cladding, an open-looking
    // ventilated parking level and a glazed vertical entrance bay.
    if (role==='deck' || role==='market' || role==='marketEast' || role==='lobby') {
      rect(0,L,.45,Math.min(3.26,H-.5),brick,.042);
      rect(0,L,H-.18,H,red,.044);
      for (let y=4.34;y<H-.44;y+=1.15) rect(0,L,y,y+.035,0x999e9e,.05);
    }
    if (role==='deck' && i<=2) {
      rect(.4,L-.4,4.4,6.45,0x303739,.052);
      const n = Math.round(L/6.5);
      for (let k=1;k<n;k++) {
        const t=k*L/n;
        rect(t-.23,t+.23,4.4,6.45,0xb8bbba,.071);
      }
      rect(.4,L-.4,4.45,4.62,grey,.09);
    } else if (role==='market' && i===0) {
      glazing('market',1,L-1,3.35);
      sign('market',L/2,23,4.15,2.86);
    } else if (role==='marketEast' && i===4) {
      glazing('market',.6,L-.6,3.35);
      for (let t=.6;t<L-.6;t+=1.35) rect(t,t+.32,3.63,H-.47,0xb7bdbe,.055);
      sign('market',L/2,14.4,4.1,2.88);
    } else if (role==='portal' && i===0) {
      glazing('market',.55,L-.55,6.85);
      canopy(.25,L-.25,3.46,white);
      sign('park',L/2,L-.72,7.17,2.34);
      for (const x of [.1,L-.5]) box(x,x+.4,0,H,white,.49);
    } else if (role==='lobby' && i===4) {
      glazing('market',.6,L-.6,3.36); canopy(.36,L-.36,3.47,white);
      sign('market',L/2,L-1.7,3.86,1.28);
    }
  }
  return true;
}
