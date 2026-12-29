// The materials of the buildings.
import * as THREE from 'three';

const WALL_SHADER = (m) => {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aWall; varying vec2 vWall;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = aWall;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vWall;
        float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
        float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vWall.y > -50.0) {
          float n = vn(vWall*vec2(0.35,0.5))*0.6 + vn(vWall*vec2(2.1,1.7))*0.4;
          diffuseColor.rgb *= 0.9 + 0.12*n;
          // colature sotto i davanzali e sporco alla base
          float streak = smoothstep(0.55, 1.0, vn(vec2(vWall.x*1.3, 0.0))) * smoothstep(0.0, 6.0, vWall.y) * 0.08;
          diffuseColor.rgb *= 1.0 - streak;
          diffuseColor.rgb *= mix(0.78, 1.0, smoothstep(-0.3, 1.2, vWall.y));
        }`);
  };
  return m;
};
const ROOF_SHADER = (m) => {
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix*vec4(transformed,1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWp;
        float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        #ifndef SURF_ROOF
        // coppi: file lungo la quota, colonne sfalsate, toni diversi (SURF_ROOF: le texture di engine/surfaces.js al loro posto)
        float row = floor(vWp.y / 0.32);
        float colv = floor((vWp.x + vWp.z + row*0.11) / 0.24);
        float t = h21(vec2(row, colv));
        diffuseColor.rgb *= 0.86 + 0.22*t;
        diffuseColor.rgb *= 0.88 + 0.12*smoothstep(0.0, 0.08, fract(vWp.y / 0.32));
        #endif`);
  };
  return m;
};

export function makeMaterials() {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  return {
    muri: WALL_SHADER(std({ vertexColors: true, roughness: 0.92 })),
    tetti: ROOF_SHADER(std({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide })),
    tettiPiani: std({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }),
    finiture: std({ vertexColors: true, roughness: 0.8 }),
    trim: std({ roughness: 0.8 }),
    vetri: std({ roughness: 0.08, metalness: 0.35, envMapIntensity: 2.2 }),
    vetrine: std({ roughness: 0.1, metalness: 0.5 }),
    telai: std({ roughness: 0.6 }),
    persiane: std({ roughness: 0.75 }),
    porte: std({ roughness: 0.7 }),
    insegne: std({ roughness: 0.6 }),
    tende: std({ roughness: 0.9, side: THREE.DoubleSide }),
    solette: std({ roughness: 0.9 }),
    ringhiere: std({ roughness: 0.5, metalness: 0.6 }),
    parapetti: std({ roughness: 0.9 }),
    vetroRing: std({ roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.45 }),
    comignoli: std({ roughness: 0.9 }),
    farWalls: std({ vertexColors: true, roughness: 0.92, side: THREE.DoubleSide }),      // walls and roofs of a tile seen only from far (farShell)
    // the openings seen from far (farFacades): in front of their wall whatever the distance and the camera's near plane
    farOpenings: std({ vertexColors: true, roughness: 0.75, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8 }),
    farGlass: std({ vertexColors: true, roughness: 0.08, metalness: 0.35, envMapIntensity: 2.2, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -8 }),
  };
}

const _fotoMats = {};
let _onFoto = null;
export function onFotoCaricata(f) { _onFoto = f; }
export function fotoMat(url) {
  if (!_fotoMats[url]) {
    const tex = new THREE.TextureLoader().load(url, () => _onFoto && _onFoto());
    tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    _fotoMats[url] = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 });
  }
  return _fotoMats[url];
}
