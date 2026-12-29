// Raised central islands. The map has already checked the full disc against
// the road mesh. Everything, including the collision ring, stays inside it.
import * as THREE from 'three';
import { texturize } from './surfaces.js';

const TAU = 2 * Math.PI;
export function indexIslands(records, detailed) {
  const tiles = new Map();
  for (const r of records || []) {
    const k = Math.floor(r.x/250+32) + '_' + Math.floor(r.y/250+40);
    const owner = detailed.has(k) ? k : 's'+k;
    if (!tiles.has(owner)) tiles.set(owner, []);
    tiles.get(owner).push(r);
  }
  return tiles;
}

// Both the renderer and the driving window use these same sections. Preserve
// the triangle indices of the old carriageways and shift sidewalks as a block.
export function addAprons(td, roads) {
  const extra = td.roundabouts?.flatMap(r => r.apron || []);
  if (!extra?.length) return roads;
  const start = td.superfici.carreggiate_tri*9;
  const result = new Float32Array(roads.length+extra.length);
  result.set(roads.subarray(0,start));
  result.set(extra,start);
  result.set(roads.subarray(start),start+extra.length);
  td.superfici = {...td.superfici, carreggiate_tri:(start+extra.length)/9};
  return result;
}

function rim(r, fraction) {
  const a = fraction * r.rim.length, i = Math.floor(a), u = a-i;
  return ((1-u)*r.rim[i % r.rim.length] + u*r.rim[(i+1) % r.rim.length])/100;
}

export function islandBoundary(r) {
  const n = r.radius > 8 ? 48 : 24;
  return Array.from({length:n}, (_,i) => {
    const a = TAU*i/n, d = r.radius-.18;
    return [r.x+d*Math.cos(a), r.y+d*Math.sin(a), r.z+rim(r,i/n)];
  });
}

// A single coloured mesh per occupied tile. World coordinates X, -Y on
// the ground, heights relative to the map datum as in triangleMesh.
export function islandMesh(records, zref, textured=false) {
  const positions = [], colours = [], tint = new THREE.Color();
  function face(a,b,c,colour,light=1) {
    positions.push(...a,...b,...c);
    tint.setHex(colour).multiplyScalar(light);
    for (let k=0;k<3;k++) colours.push(tint.r,tint.g,tint.b);
  }
  for (const r of records) {
    const {x,y,z,radius:R,style} = r;
    const red = ['square','rosette','brick'].includes(style);
    const n = Math.min(128, Math.max(32, Math.ceil(R*.52)*16));
    const apron = Math.min(1.65, R*(style === 'stone' ? .29 : .14));
    const inner = R-apron, crown = .31+Math.min(.6, inner*.047);
    const vertex = (u,v,h) => [x+u,z-zref+h,-y-v];
    const polar = (i,d,h) => vertex(d*Math.cos(TAU*i/n),d*Math.sin(TAU*i/n),h+rim(r,i/n)*d/R);
    function band(outer,h0,inside,h1,col,variation=0) {
      for (let i=0;i<n;i++) {
        const a=polar(i,outer,h0), b=polar(i+1,outer,h0), c=polar(i+1,inside,h1), d=polar(i,inside,h1);
        const lum=1+variation*Math.sin(13.71*i+x);
        face(a,b,c,col,lum);
        if (inside) face(a,c,d,col,lum);
      }
    }
    band(R,-.35,R,.208,0xa59c8e,.06);
    band(R,.208,R-.04,.25,0xe1d6b9);
    band(R-.04,.25,R-.17,.25,0xd3cabb,.08);
    band(R-.17,.25,inner,.29,red ? 0xb5664f : 0xb8aa98,.13);
    band(inner,.29,inner-.06,.34,0x726958);
    const grass = red ? 0x899450 : 0x759346;
    band(inner-.06,.34,inner*.68,.33+(crown-.33)*.57,grass,.009);
    band(inner*.68,.33+(crown-.33)*.57,inner*.34,crown-.04,grass,.007);
    band(inner*.34,crown-.04,0,crown,grass,.006);

    // Tapered polygon sections for trimmed plants, plinths and metalwork.
    function solid(u,v,h,levels,col,sides=8,angle=0) {
      const row = (i,[height,width,offset=0]) => vertex(u+offset+width*Math.cos(angle+TAU*i/sides),
        v+width*Math.sin(angle+TAU*i/sides),h+height);
      for (let j=1;j<levels.length;j++) {
        const low=levels[j-1], high=levels[j];
        for (let i=0;i<sides;i++) {
          const a=row(i,low), b=row(i+1,low), c=row(i+1,high), d=row(i,high);
          face(a,b,c,col);
          if (high[1]) face(a,c,d,col);
        }
      }
    }
    const monument = style === 'anfo' || style === 'sculpture';
    if (monument) {
      // Symbolic silhouettes only. The data confirms a work here, not its shape.
      const size = Math.min(1, R/4);
      const base = crown+.56*size;
      solid(0,0,crown,[[-.55,1.34*size],[.12*size,1.34*size],[.16*size,1.22*size],[.16*size,0]],0xbcb19c,12);
      solid(0,0,crown,[[.15*size,.88*size],[.56*size,.77*size],[.56*size,0]],0xd9d3c4,4,.78);
      if (style === 'anfo') {
        solid(0,0,base,[[0,.54],[.18,.54],[.23,.41],[2.5,.23,.16],[2.95,0,.26]],0xe3dbc7,6);
        for (const side of [-1,1]) solid(.28*side,0,base,
          [[0,.22],[.9,.26,.28*side],[1.84,.12,.58*side],[2.12,0,.64*side]],0x557268,5);
      } else {
        for (const side of [-1,1]) solid(.25*side*size,0,base,
          [[0,.24*size],[1.1*size,.26*size,.31*side*size],[(2.4+.4*side)*size,0,-.12*side*size]],0x905637,4);
      }
    }
    if (style === 'square') {
      solid(0,0,crown,[[-.7,inner*.52],[.42,inner*.5],[.57,inner*.46],[.58,0]],0x315e31,4,.34);
    }
    // 'monument': the tile has the real one (pipeline/monuments.py), nothing grows into it
    if (style === 'square' || style === 'rosette' || style === 'garden' || (!monument && style !== 'monument' && R>5)) {
      const count = style === 'square' ? 24 : 14;
      const extent = style === 'square' ? .36 : .22;
      const w = Math.min(1.6, inner*.15);
      for (let k=0;k<count;k++) {
        const a = TAU*k/count+.34;
        const u = Math.cos(a), v = Math.sin(a);
        const scale = style === 'square' ? 1/Math.max(Math.abs(Math.cos(a+.445)),Math.abs(Math.sin(a+.445))) : 1;
        const h = crown + rim(r,a/TAU)*extent + (style === 'square' ? .26 : 0) + w*.09*Math.cos(k*10);
        solid(inner*extent*u*scale,inner*extent*v*scale,h,
          [[-w*.74,w*.75],[w*.16,w],[w*.6,w*.73],[w*.78,0]],k%3 ? 0x476f31 : 0x658337,7,a);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
  geo.computeVertexNormals();
  const material = new THREE.MeshStandardMaterial({vertexColors:true, roughness:.94});
  if (textured) texturize(material,'island');
  const mesh = new THREE.Mesh(geo,material);
  mesh.name = 'roundabouts';
  mesh.receiveShadow = mesh.castShadow = true;
  return mesh;
}
