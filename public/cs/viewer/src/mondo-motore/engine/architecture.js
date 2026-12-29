// Shared material factory for the viewer and embedded maps. The host owns
// lighting and reflections. No environment map is generated per window.
import { makeMaterials } from './old.js';
import { texturize } from './surfaces.js';

export function buildingMaterials(cache, look) {
  const key = look?.texture ? 'si' : 'no';
  if (cache[key]) return cache[key];
  const m = makeMaterials();
  if (look?.texture) {
    texturize(m.muri, 'plaster');
    m.tetti.defines = { ...m.tetti.defines, SURF_ROOF: '' };
    texturize(m.tetti, 'roof');
    texturize(m.tettiPiani, 'flatroof');
    // Keep glass from reading as a solid black opening. A reflected ray
    // above the horizon sees the sky, at grazing angles it reflects more.
    for (const pane of [m.vetri, m.vetrine, m.farGlass]) {
      pane.roughness = .19;
      pane.onBeforeCompile = shader => {
        shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
          vec3 toEye = normalize(vViewPosition);
          vec3 ray = inverseTransformDirection(reflect(-toEye, normal), viewMatrix);
          float angle = pow(1. - clamp(dot(toEye,normal),0.,1.),4.);
          float upper = smoothstep(-.04,.18,ray.y);
          vec3 reflected = mix(vec3(.033,.043,.044),vec3(.29,.44,.55),upper);
          outgoingLight += reflected * (.115 + .32 * angle);
          #include <opaque_fragment>`);
      };
    }
  }
  for (const item of Object.values(m)) if (item?.isMaterial) item.userData.shared = true;
  return cache[key] = m;
}

export function disposeBuildingMaterials(cache) {
  for (const group of Object.values(cache))
    for (const item of Object.values(group)) if (item?.isMaterial) item.dispose();
}
