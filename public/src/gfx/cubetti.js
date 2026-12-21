// Attrezzi per le cose fatte a cubetti fuori dalla pista di gara (pagina dei record): una geometria sola con le sole facce
// che si vedono, il carattere a 3×5 cubetti per lettere e cifre, e la «caduta» dei cubetti che si posano al loro posto.
import * as THREE from 'three';

// per ogni faccia: vicino da controllare e i 4 spigoli del cubetto unitario, in senso antiorario visti da fuori
const FACCE = [
  [[1, 0, 0], [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]]],
  [[-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  [[0, 1, 0], [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]]],
  [[0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  [[0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
  [[0, 0, -1], [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]]],
];
export const chiave = (x, y, z) => `${x},${y},${z}`;

/**
 * celle: Map «x,y,z» → colore (numero, sRGB). lato = misura del cubetto, origine = dove va la cella 0,0,0.
 * Solo le facce verso una cella vuota. `ritardo` (cella → secondi) aggiunge l'attributo per conCaduta.
 */
export function geometriaCubetti(celle, lato = 1, origine = [0, 0, 0], ritardo = null) {
  const pos = [], nor = [], col = [], rit = [], idx = [], c = new THREE.Color();
  for (const [k, hex] of celle) {
    const [x, y, z] = k.split(',').map(Number);
    c.setHex(hex, THREE.SRGBColorSpace);
    const r = ritardo ? ritardo(x, y, z) : 0;
    for (const [n, v] of FACCE) {
      if (celle.has(chiave(x + n[0], y + n[1], z + n[2]))) continue;
      const b = pos.length / 3;
      for (const p of v) {
        pos.push(origine[0] + (x + p[0]) * lato, origine[1] + (y + p[1]) * lato, origine[2] + (z + p[2]) * lato);
        nor.push(...n); col.push(c.r, c.g, c.b); rit.push(r);
      }
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  if (ritardo) g.setAttribute('aRitardo', new THREE.Float32BufferAttribute(rit, 1));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

// carattere a 3×5: righe dall'alto, 1 = cubetto pieno
const CARATTERI = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101110011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', '?': '110001010000010',
};
/** pixel accesi del carattere: [[colonna 0-2, riga 0-4 dall'alto], …] */
export function glifo(ch) {
  const s = CARATTERI[String(ch).toUpperCase()] || CARATTERI['?'], out = [];
  for (let i = 0; i < 15; i++) if (s[i] === '1') out.push([i % 3, Math.floor(i / 3)]);
  return out;
}

/**
 * Cubetti che cadono dall'alto e si posano: ogni vertice (o istanza) ha un `aRitardo` in secondi; uniformi.uTempo è
 * l'orologio della scena. Prima del suo ritardo il cubetto non si vede, poi scende in 0,75 s rallentando.
 */
export function conCaduta(materiale, uniformi) {
  materiale.onBeforeCompile = (sh) => {
    sh.uniforms.uTempo = uniformi.uTempo;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aRitardo;\nuniform float uTempo;')
      .replace('#include <project_vertex>', `vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
#endif
{ float kC = clamp((uTempo - aRitardo) / 0.75, 0.0, 1.0);
  float eC = 1.0 - pow(1.0 - kC, 3.0);
  mvPosition.y += (1.0 - eC) * 24.0;
  if (kC <= 0.0) mvPosition.y -= 5000.0; }
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;`);
  };
  materiale.customProgramCacheKey = () => 'caduta';
  return materiale;
}
