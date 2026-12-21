// Geometria della pista e del terreno: asfalto (con gommatura), cordoli a voxel, vie di fuga,
// barriere istanziate, terreno a colonne voxel, acqua, traguardo, corsia box.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SURF, BAR } from '../sim/track.js';
import { quotaGriglia } from '../sim/tracks.js';
import { Clearance } from './clearance.js';
import { asphaltTextures, pixelTexture, fenceTexture, waterNormal, checkerTexture, stripeTexture, kerbTexture } from './textures.js';

const smoothstep = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// rumore a valori (deterministico)
function hash2(x, z) {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = hash2(xi, zi), b = hash2(xi + 1, zi), c = hash2(xi, zi + 1), d = hash2(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** tinta della cima delle colonne di terreno per bioma (0 erba, 1 erba secca, 2 terra, 3 lastricato, 4 sabbia, 5 scogli,
 *  6 sottobosco, 7 prato fresco), sopra la trama del suolo; la usa anche il plastico dei record */
export const TINTE_SUOLO = [
  [0.95, 1.0, 0.92], [1.18, 1.08, 0.72], [1.25, 0.95, 0.75], [1, 1, 1], [1.2, 1.12, 0.92], [0.55, 0.55, 0.58],
  [0.6, 0.74, 0.5], [0.88, 1.02, 0.8],
];

export function fbm(x, z, oct = 4) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, z * f); n += a; a *= 0.5; f *= 2.03; }
  return s / n;
}

/** quota "naturale" del paesaggio lontano dalla pista `id` (anche per il plastico della pagina dei record) */
export function quotaNaturale(id, x, z, T = null, TL = null) {
  if (T) {
    // Spa: LiDAR (10 m entro 470 m dalla pista, poi 60 m fino a 2 km)
    let h = quotaGriglia(T, x, z);
    if (Number.isNaN(h)) h = quotaGriglia(TL, x, z);
    return Number.isNaN(h) ? 0 : h;
  }
  if (id === 'colline') {
    const n = fbm(x / 420 + 3.1, z / 420 + 7.7, 4);
    const ridge = fbm(x / 160, z / 160, 3);
    let h = 4 + n * 48 + ridge * 8;
    // lago dentro la Curva del Lago
    const lx = -305 * 1.45, lz = 62 * 1.45;
    const d = Math.hypot((x - lx) / 1.3, z - lz);
    h -= 26 * (1 - smoothstep(40, 95, d));
    return h;
  }
  if (id === 'porto') {
    if (mare(id, x, z)) return -7;
    let h = 2.2 + Math.max(0, (-z - 30) * 0.075) + fbm(x / 120, z / 120) * 4;
    // collina sopra la galleria
    const d = Math.hypot((x + 140) / 1.6, z + 205);
    h += 24 * (1 - smoothstep(30, 140, d));
    return h;
  }
  // monza: parco quasi piano
  return 4 + fbm(x / 300, z / 300, 3) * 10;
}
/** mare di Porto Azzurro: a sud del lungomare, darsena fra le banchine a ovest */
export function mare(id, x, z) {
  return id === 'porto' && (z > 14 + Math.sin(x / 90) * 3 || (x < -620 && z > -120));
}

/**
 * 15-12 notte: superfici che devono guardare in su (righe, piazzali, sopraelevate): ogni triangolo con la normale verso
 * il basso si gira. Anche se il materiale è a doppia faccia serve: in Ultra il GTAO ridisegna la scena con un materiale a
 * faccia singola e le facce al contrario lì spariscono (si vedeva «attraverso»). tests/facce-rovesce.py le conta.
 */
export function facceInSu(geo) {
  const P = geo.attributes.position, I = geo.index;
  if (!I) return geo;
  const a = I.array;
  for (let t = 0; t + 2 < a.length; t += 3) {
    const i0 = a[t], i1 = a[t + 1], i2 = a[t + 2];
    const ax = P.getX(i1) - P.getX(i0), az = P.getZ(i1) - P.getZ(i0), bx = P.getX(i2) - P.getX(i0), bz = P.getZ(i2) - P.getZ(i0);
    if (az * bx - ax * bz < 0) { a[t + 1] = i2; a[t + 2] = i1; }   // componente y della normale (b-a)×(c-a)
  }
  I.needsUpdate = true;
  return geo;
}

export class TrackWorld {
  /** track: Track; rl: traiettoria ideale (per la gommatura); quality: {terrainRange, terrainCell} */
  constructor(track, rl, quality = {}) {
    this.track = track;
    this.rl = rl;
    this.q = { terrainRange: 380, cell: 3, ...quality };
    this.group = new THREE.Group();
    this.group.name = 'pista';
    this.lights = []; // posizioni lampioni/torri (riempite dallo scenario)
    this.water = [];
    // Spa (11-12): terreno vero dal LiDAR (griglie di spa.json) e boschi di OpenStreetMap
    this.T = track.def.terreno || null;
    this.TL = track.def.terrenoLontano || null;
    if (this.T) {
      if (track.def.json.chiome) this._chiome(track.def.json.chiome, track.def.json.chiome_lontane);
      else this._boschi(track.def.json.boschi || []);
    }
    this._raster();
    this._road();
    this._lines();
    this._kerbs();
    this._runoff();
    this._barriers();
    this.clear = new Clearance(track);
    // piazzali (Spa, isola di La Source): il terreno a colonne sta sotto
    this._piazzali = (track.def.pit?.percorso?.piazzali || []).map((Z) => {
      const P = Z.punti; let y = Infinity; for (const p of P) y = Math.min(y, p[1]);
      return { y, dentro: (x, z) => { let c = false; for (let a = 0, b = P.length - 1; a < P.length; b = a++) if ((P[a][2] > z) !== (P[b][2] > z) && x < ((P[b][0] - P[a][0]) * (z - P[a][2])) / (P[b][2] - P[a][2]) + P[a][0]) c = !c; return c; } };
    });
    this._terrain();
    this._waterAndFar();
    this._startLine();
    this._pitLane();
  }

  // ------------------------------------------------------------ raster distanza/indice
  _raster() {
    const tr = this.track, b = tr.bounds;
    const M = this.q.terrainRange + 60;
    const R = (this.cellR = 3);
    this.rx0 = b.minx - M; this.rz0 = b.minz - M;
    this.rw = Math.ceil((b.maxx - b.minx + 2 * M) / R);
    this.rh = Math.ceil((b.maxz - b.minz + 2 * M) / R);
    const N = this.rw * this.rh;
    this.rIdx = new Int32Array(N).fill(-1);
    this.rDist = new Float32Array(N).fill(1e9);
    this.rSide = new Int8Array(N);
    const reach = M;
    // 15-12 sera: anche FRA una normale e l'altra. All'esterno delle curve strette le normali (una ogni passo) si aprono
    // a ventaglio: a La Source (raggio 11 m) a 20 m dal centro distano 5,6 m, più di una cella; le celle rimaste nei buchi
    // prendevano la stazione di un altro tratto a centinaia di metri e il terreno non si tagliava sotto le vie di fuga.
    // Ora si fanno normali intermedie dove il ventaglio, a quella distanza, supera ~1 m.
    const n = tr.n;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const px = tr.px[i], pz = tr.pz[i], nx = tr.nx[i], nz = tr.nz[i];
      const dpx = tr.px[j] - px, dpz = tr.pz[j] - pz, dnx = tr.nx[j] - nx, dnz = tr.nz[j] - nz;
      const ap = Math.hypot(dnx, dnz);                       // apertura del ventaglio per metro di distanza
      for (let o = -reach; o <= reach; o += 1.5) {
        const sub = Math.min(16, Math.max(1, Math.ceil(Math.hypot(dpx + dnx * o, dpz + dnz * o) / 1.0)));
        for (let q = 0; q < sub; q++) {
          const t = q / sub, sx = px + dpx * t, sz = pz + dpz * t;
          let mx = nx + dnx * t, mz = nz + dnz * t; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
          const x = sx + mx * o, z = sz + mz * o;
          const cx = Math.floor((x - this.rx0) / R), cz = Math.floor((z - this.rz0) / R);
          if (cx < 0 || cz < 0 || cx >= this.rw || cz >= this.rh) continue;
          const k = cz * this.rw + cx;
          const ao = Math.abs(o);
          if (ao < this.rDist[k]) { this.rDist[k] = ao; this.rIdx[k] = t < 0.5 ? i : j; this.rSide[k] = o >= 0 ? 1 : -1; }
        }
      }
      void ap;
    }
  }
  _cell(x, z) {
    const cx = Math.floor((x - this.rx0) / this.cellR), cz = Math.floor((z - this.rz0) / this.cellR);
    if (cx < 0 || cz < 0 || cx >= this.rw || cz >= this.rh) return -1;
    return cz * this.rw + cx;
  }
  /** distanza dal centro pista e indice del campione più vicino */
  info(x, z) {
    const k = this._cell(x, z);
    if (k < 0 || this.rIdx[k] < 0) return { i: -1, dist: 1e9, side: 0 };
    return { i: this.rIdx[k], dist: this.rDist[k], side: this.rSide[k] };
  }
  /** spazio libero per lo scenario: oltre la barriera + margine */
  isFree(x, z, margin = 3) {
    const f = this.info(x, z);
    if (f.i < 0) return true;
    const E = f.side > 0 ? this.track.R : this.track.L;
    return f.dist > E.barD[f.i] + margin;
  }

  /** boschi (poligoni OSM) in una maschera a 5 m: terreno più scuro e alberi */
  _boschi(polys) {
    if (!polys.length) { this.bosco = null; return; }
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const P of polys) for (const [x, z] of P) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    const R = 5, W = Math.ceil((x1 - x0) / R) + 1, H = Math.ceil((z1 - z0) / R) + 1, m = new Uint8Array(W * H);
    // riempimento a righe (pari-dispari) di ogni poligono
    for (const P of polys) {
      if (P.length < 3) continue;
      let pz0 = Infinity, pz1 = -Infinity;
      for (const p of P) { pz0 = Math.min(pz0, p[1]); pz1 = Math.max(pz1, p[1]); }
      for (let j = Math.max(0, Math.floor((pz0 - z0) / R)); j <= Math.min(H - 1, Math.ceil((pz1 - z0) / R)); j++) {
        const zc = z0 + (j + 0.5) * R, xs = [];
        for (let k = 0; k < P.length; k++) {
          const a = P[k], b = P[(k + 1) % P.length];
          if ((a[1] <= zc) !== (b[1] <= zc)) xs.push(a[0] + ((zc - a[1]) / (b[1] - a[1])) * (b[0] - a[0]));
        }
        xs.sort((u, v) => u - v);
        for (let k = 0; k + 1 < xs.length; k += 2) {
          const i0 = Math.max(0, Math.ceil((xs[k] - x0) / R - 0.5)), i1 = Math.min(W - 1, Math.floor((xs[k + 1] - x0) / R - 0.5));
          for (let i = i0; i <= i1; i++) m[j * W + i] = 1;
        }
      }
    }
    this.bosco = { x0, z0, R, W, H, m };
  }
  /**
   * Spa (15-12): boschi dove sono gli alberi veri = altezza delle chiome dal LiDAR (MNS - MNT, spa.json chiome: griglia
   * del terreno a 10 m, poi quella a 60 m). Bosco dove la chioma interpolata supera i 4 m.
   */
  _chiome(G, GL) {
    const dec = (g) => {
      if (!g) return null;
      const s = atob(g.dati), h = new Float32Array(s.length);
      for (let k = 0; k < s.length; k++) { const v = s.charCodeAt(k); h[k] = v === 255 ? NaN : v / 10; }
      return { x0: g.x0, z0: g.z0, passo: g.passo, nx: g.nx, nz: g.nz, h };
    };
    this.bosco = { chiome: [dec(G), dec(GL)] };
  }
  /** altezza della chioma in (x,z) (m, 0 = niente; solo Spa con le chiome) */
  chioma(x, z) {
    const C = this.bosco?.chiome;
    if (!C) return 0;
    for (const g of C) {
      if (!g) continue;
      const v = quotaGriglia(g, x, z);
      if (!Number.isNaN(v)) return v;
    }
    return 0;
  }
  /** (x,z) è in un bosco? (solo Spa) */
  inBosco(x, z) {
    const B = this.bosco;
    if (!B) return false;
    if (B.chiome) return this.chioma(x, z) >= 4;
    const i = Math.floor((x - B.x0) / B.R), j = Math.floor((z - B.z0) / B.R);
    return i >= 0 && j >= 0 && i < B.W && j < B.H && B.m[j * B.W + i] === 1;
  }

  /** quota "naturale" del paesaggio lontano dalla pista */
  natural(x, z) { return quotaNaturale(this.track.id, x, z, this.T, this.TL); }
  isSea(x, z) { return mare(this.track.id, x, z); }

  heightAt(x, z) {
    const f = this.info(x, z);
    const nat = this.natural(x, z);
    if (f.i < 0) return nat;
    const tr = this.track;
    const E = f.side > 0 ? tr.R : tr.L;
    const bar = E.barD[f.i];
    const base = tr.py[f.i] - 0.3;
    // Spa: il rilievo vero combacia già col tracciato (95% entro 35 cm): si raccorda subito dietro la barriera
    const t = this.T ? smoothstep(bar + 0.5, bar + 14, f.dist) : smoothstep(bar + 3, bar + 85, f.dist);
    if (this.track.id === 'porto' && this.isSea(x, z) && f.dist > bar + 2) return -7;
    return base + (nat - base) * t;
  }

  // ------------------------------------------------------------ asfalto
  _road() {
    const tr = this.track, n = tr.n, M = 10;
    const { albedo, rough } = asphaltTextures();
    this.asphalt = { albedo, rough };
    const pos = [], uv = [], col = [], idx = [];
    const rl = this.rl;
    for (let i = 0; i <= n; i++) {
      const k = i % n;
      const w = tr.w[k];
      const s = i * tr.step;
      // zone di frenata: dove la velocità ideale cala
      let brake = 0;
      if (rl) {
        const ahead = rl.v[(k + 15) % n];
        brake = Math.max(0, Math.min(1, (rl.v[k] - ahead) / 8));
      }
      for (let j = 0; j <= M; j++) {
        const d = -w / 2 + (j / M) * w;
        const x = tr.px[k] + tr.nx[k] * d, z = tr.pz[k] + tr.nz[k] * d;
        const y = tr.py[k] + d * Math.tan(tr.bank[k]) + 0.02;
        pos.push(x, y, z);
        uv.push(d / 8, s / 8);
        let c = 1;
        if (rl) {
          const g = Math.exp(-(((d - rl.off[k]) / 1.5) ** 2));
          c -= g * (0.16 + brake * 0.18);
        }
        c *= 0.94 + hash2(i >> 3, j) * 0.1;
        col.push(c, c, c);
      }
    }
    for (let i = 0; i < n; i++)
      for (let j = 0; j < M; j++) {
        const a = i * (M + 1) + j, b = a + M + 1;
        idx.push(a, a + 1, b, a + 1, b + 1, b);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    // 15-12 notte (schegge verdi all'apice di La Source): coi traversi a ventaglio sulla punta dell'isola qualche
    // triangolo sottile del bordo interno si girava al contrario, spariva (faccia singola) e lasciava vedere il terreno
    facceInSu(geo);
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ map: albedo, roughnessMap: rough, vertexColors: true, roughness: 1, metalness: 0 });
    // asfalto bagnato: ruvidità ridotta, pozzanghere quasi a specchio
    this.wetU = { value: 0 };
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uWet = this.wetU;
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float uWet;')
        .replace(
          '#include <roughnessmap_fragment>',
          `float roughnessFactor = roughness;
           vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );
           float puddle = smoothstep(0.25, 0.7, texelRoughness.b) * uWet;
           roughnessFactor *= mix(texelRoughness.g, 0.3, uWet * 0.75);
           roughnessFactor = mix(roughnessFactor, 0.04, puddle);`
        )
        .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= 1.0 - uWet * 0.38 - 0.0;');
    };
    this.roadMat = mat;
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    mesh.name = 'asfalto';
    this.group.add(mesh);
  }

  // strisce bianche di bordo
  _lines() {
    const tr = this.track, n = tr.n;
    const pos = [], idx = [];
    const lw = 0.22;
    let v = 0;
    for (const side of [-1, 1]) {
      for (let i = 0; i <= n; i++) {
        const k = i % n;
        const d0 = side * (tr.w[k] / 2 - 0.25), d1 = d0 - side * lw;
        for (const d of [d0, d1]) {
          const y = tr.py[k] + d * Math.tan(tr.bank[k]) + 0.035;
          pos.push(tr.px[k] + tr.nx[k] * d, y, tr.pz[k] + tr.nz[k] * d);
        }
        if (i < n) {
          const a = v + i * 2;
          if (side > 0) idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
          else idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      v += (n + 1) * 2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xe9e9e4, roughness: 0.6 }));
    m.receiveShadow = true;
    this.group.add(m);
  }

  // ------------------------------------------------------------ cordoli
  /**
   * 15-12 sera (Gabriele: «i cordoli svolazzano rispetto al terreno», per tutte le piste voxel con dislivelli): il cordolo
   * è un NASTRO continuo che segue la pista punto per punto (quota, pendenza e inclinazione laterale del bordo), non più
   * blocchi rigidi girati solo in pianta (su Eau Rouge un capo di un blocco da 2,38 m stava 35 cm fuori). Profilo a due
   * gradini voxel (vedi prof), sotto il bordo esterno una gonna fino a 40 cm sotto (niente fessure sul terreno a gradini).
   * Colori a blocchi (Spa: giallo-rossi da def.cordoli.striscia; altrove bianco-rossi da 1 m, in città anche verdi),
   * capi raccordati in 1 m.
   */
  _kerbs() {
    const tr = this.track, K = tr.def.cordoli, L = K?.striscia || 1.0;
    const red = new THREE.Color(0xc4161c), white = new THREE.Color(0xf2f2ee), green = new THREE.Color(0x2f8f3f);
    // colori a sequenza (Spa: giallo-rosso; Monza: bianco-rosso-bianco-verde): blocco 0 = colori[1], 1 = colori[2]…
    const KC = (K?.colori || [0xf2f2ee, 0xc4161c]).map((v) => new THREE.Color(v));
    const blocco = (s) => Math.floor(s / L);
    const colore = (s) => {
      const rosso = blocco(s) % 2 === 0;
      if (K) return KC[(((blocco(s) + 1) % KC.length) + KC.length) % KC.length];
      return rosso ? red : this.track.stile === 'citta' && s % 4 < 1 ? green : white;
    };
    // 15-12 notte (Gabriele: «lisci e lucidi stonano, vanno bene anche bloccosi»): profilo a due gradini voxel (3,5 e 6 cm,
    // alzate verticali), vernice opaca con grana e giunti fra i blocchi (kerbTexture), ogni blocco un po' diverso di tinta
    const prof = (kw) => {
      const m = Math.max(0.15, kw * 0.45), e = Math.max(m + 0.05, kw - 0.12);
      return [[0, 0], [0, 0.035], [m, 0.035], [m, 0.06], [e, 0.06], [kw, 0.0], [kw, -0.4]];
    };
    const NP = 7;
    const P = [], S = [], V = [], TX = [], TZ = [];   // per punto: posizione, s, frazione di traverso; per sezione: tangente
    const quads = [];                              // [sezione di partenza, sezione d'arrivo]
    // 15-12 notte (Gabriele: «il gradino perpendicolare, che la ruota saltelli»): denti di traverso, ~0,8 m (tr._kerbDente,
    // 3 per blocco a Spa, 1 per blocco da 1 m altrove): mezzo dente alto, mezzo basso (35%), alzate verticali fra i due.
    // Sezioni ai bordi di ogni mezzo dente (due allo stesso s dove cambia l'altezza)
    const HD = (tr._kerbDente || L) / 2;
    const kwAt = (E, s) => { const f = tr.wrapS(s) / tr.step, i = Math.floor(f) % tr.n, j = (i + 1) % tr.n, t = f - Math.floor(f); return E.kerb[i] * (1 - t) + E.kerb[j] * t; };
    const pt = {};
    const sezione = (E, side, s, kw, fattore, capo) => {
      const f = tr.wrapS(s) / tr.step, i = Math.floor(f) % tr.n, j = (i + 1) % tr.n, t = f - Math.floor(f);
      const hw = (tr.w[i] * (1 - t) + tr.w[j] * t) / 2, bank = tr.bank[i] * (1 - t) + tr.bank[j] * t;
      const yE = tr.py[i] * (1 - t) + tr.py[j] * t + side * hw * Math.tan(bank);
      const base = P.length / 3;
      for (const [dd, h] of prof(kw)) {
        tr.pointAt(s, side * (hw + dd), pt);
        P.push(pt.x, yE + (h > 0 ? h * capo * fattore : h) + 0.02, pt.z);
        S.push(s); V.push(Math.max(0, Math.min(1, dd / kw)));
      }
      TX[base] = Math.cos(pt.yaw); TZ[base] = Math.sin(pt.yaw);
      return base;
    };
    for (const [E, side] of [[tr.L, -1], [tr.R, 1]]) {
      let s0 = 0; while (s0 < tr.length && kwAt(E, s0) > 0.05) s0 += HD;
      s0 = Math.ceil(s0 / HD) * HD;
      const N = Math.ceil(tr.length / HD);
      let prev = -1, inizio = 0;
      for (let k = 0; k < N; k++) {
        const sa = s0 + k * HD, sb = sa + HD, kwa = kwAt(E, sa), kwb = kwAt(E, sb);
        if (kwa <= 0.05 || kwb <= 0.05) { prev = -1; continue; }
        if (prev < 0) inizio = sa;
        let fine = 0; while (fine < 1.0 && kwAt(E, sb + fine + HD) > 0.05) fine += HD;
        const fat = tr.denteCordolo ? tr.denteCordolo(sa + HD / 2) : 1;
        const capoA = Math.min(1, (sa - inizio) / 1.0, (fine + HD) / 1.0), capoB = Math.min(1, (sb - inizio) / 1.0, fine / 1.0);
        const a0 = sezione(E, side, sa, kwa, fat, capoA);
        if (prev >= 0) quads.push([prev, a0, side]);          // alzata (stesso s) o continuità
        const b0 = sezione(E, side, sb, kwb, fat, capoB);
        quads.push([a0, b0, side]);
        prev = b0;
      }
    }
    // triangoli srotolati (facce piatte, colore e UV per blocco)
    const pos = [], col = [], uv = [], c = new THREE.Color();
    // 15-12 notte (schermate di Gabriele: cordoli «semitrasparenti», si vedevano le diagonali di sotto): ogni triangolo
    // girato con la faccia verso l'esterno del solido (su per i piani, verso l'interno per le alzate, fuori per la gonna).
    // In Ultra il GTAO ridisegna la scena con un materiale a faccia singola: le facce al contrario lì sparivano e
    // l'ombreggiatura si calcolava sulla via di fuga sotto il cordolo.
    const V3 = (k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]];
    for (const [a0, b0, side] of quads) {
      const sm = (S[a0] + S[b0]) / 2, bs = blocco(sm) * L;
      c.copy(colore(sm));
      const h = Math.sin(blocco(sm) * 12.9898 + side * 78.233) * 43758.5453;
      c.multiplyScalar(0.9 + (h - Math.floor(h)) * 0.14);       // tinta un po' diversa per blocco
      const pI = V3(a0), pE = V3(a0 + NP - 2);
      let ox = pE[0] - pI[0], oz = pE[2] - pI[2]; const ol = Math.hypot(ox, oz) || 1; ox /= ol; oz /= ol;   // verso l'esterno
      const alzata = Math.abs(S[b0] - S[a0]) < 1e-6;
      for (let q = 0; q < NP - 1; q++) {
        const A = V3(a0 + q), B = V3(a0 + q + 1);
        const to = (B[0] - A[0]) * ox + (B[2] - A[2]) * oz, ty = B[1] - A[1];
        let Nx = -ty * ox, Ny = to, Nz = -ty * oz;            // normale voluta: profilo ruotato di 90° (solido sotto)
        if (alzata) {                                         // alzata di traverso: guarda indietro se sale, avanti se scende
          const su = V3(b0 + q)[1] + V3(b0 + q + 1)[1] > A[1] + B[1] ? -1 : 1;
          Nx = TX[a0] * su; Ny = 0; Nz = TZ[a0] * su;
        }
        const tri = [a0 + q, b0 + q, a0 + q + 1, a0 + q + 1, b0 + q, b0 + q + 1];
        const buoni = [];
        for (let t = 0; t < 6; t += 3) {
          const p0 = V3(tri[t]), p1 = V3(tri[t + 1]), p2 = V3(tri[t + 2]);
          const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2], wx = p2[0] - p0[0], wy = p2[1] - p0[1], wz = p2[2] - p0[2];
          const gx = uy * wz - uz * wy, gy = uz * wx - ux * wz, gz = ux * wy - uy * wx;
          // 15-12 notte: triangoli degeneri (area nulla: alzate dove le due sezioni coincidono) via. Avevano normale nulla →
          // normalize() = NaN nello shader → il bloom la allargava in quadrati neri su tutto lo schermo
          if (gx * gx + gy * gy + gz * gz < 1e-12) continue;
          if (gx * Nx + gy * Ny + gz * Nz < 0) buoni.push(tri[t], tri[t + 2], tri[t + 1]); else buoni.push(tri[t], tri[t + 1], tri[t + 2]);
        }
        void side;
        for (const v of buoni) {
          pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
          col.push(c.r, c.g, c.b);
          uv.push((S[v] - bs) / L, V[v]);
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.computeVertexNormals();
    const tx = kerbTexture();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tx, vertexColors: true, roughness: 0.92, metalness: 0 }));
    m.receiveShadow = true; m.castShadow = false; m.name = 'cordoli';
    this.group.add(m);
  }

  // ------------------------------------------------------------ vie di fuga
  _runoff() {
    const tr = this.track, n = tr.n;
    const kinds = { [SURF.GRASS]: 'erba', [SURF.GRAVEL]: tr.def.colori?.ghiaia || 'ghiaia', [SURF.RUNOFF]: 'fuga', [SURF.SIDEWALK]: 'marciapiede' };
    const buf = {};
    for (const [E, side] of [[tr.L, -1], [tr.R, 1]]) {
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n;
        const type = E.run[i];
        // Spa: asfalto dipinto (strisce nero-giallo-rosse, turchese)
        const pz = type === SURF.RUNOFF && E.paint ? E.paint[i] : 0;
        const k = pz === 1 ? 'strisce' : pz === 2 ? 'turchese' : pz === 3 ? 'pista' : kinds[type] || 'erba';
        if (!buf[k]) buf[k] = { pos: [], uv: [], idx: [] };
        const quad = (iA, iB, a0, a1, b0, b1, B = buf[k], dipinto = false) => {
          const base = B.pos.length / 3;
          for (const [ii, d] of [[iA, a0], [iA, a1], [iB, b1], [iB, b0]]) {
            const x = tr.px[ii] + tr.nx[ii] * d * side, z = tr.pz[ii] + tr.nz[ii] * d * side;
            const yEdge = tr.py[ii] + side * (tr.w[ii] / 2) * Math.tan(tr.bank[ii]);
            let y = yEdge - (type === SURF.GRAVEL && !dipinto ? 0.06 : 0.02) - (d - tr.w[ii] / 2) * 0.004;
            if (E.pendF) y = yEdge - (type === SURF.GRAVEL && !dipinto ? 0.06 : 0.02) + Math.max(0, d - tr.w[ii] / 2 - E.kerb[ii]) * E.pendF[ii];
            if (E.pitIn && E.pitIn[ii] > 0) y = tr.groundY({ i: ii, t: 0, d: side * d, cy: tr.py[ii], w: tr.w[ii], bank: tr.bank[ii] }) - (type === SURF.GRAVEL ? 0.04 : 0);
            B.pos.push(x, y, z);
            if (dipinto) B.uv.push(x / 4, z / 4);
            else if (k === 'strisce') B.uv.push((d - (tr.w[ii] / 2 + E.kerb[ii])) / 4.5, (ii * tr.step) / 6);
            else if (k === 'pista') B.uv.push(x / 8, z / 8);
            else B.uv.push(x / 4, z / 4);
          }
          if (side > 0) B.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
          else B.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
        };
        const a0 = tr.w[i] / 2 + E.kerb[i] - 0.05, b0 = tr.w[j] / 2 + E.kerb[j] - 0.05;
        let a1 = E.barD[i] + 0.3, b1 = E.barD[j] + 0.3;
        // Spa: verso la corsia box la via di fuga si ferma al suo bordo (oltre c'è l'asfalto della corsia, con le sue quote)
        if (E.pitIn && (E.pitIn[i] > 0 || E.pitIn[j] > 0)) {
          // (15-12 notte: ogni capo per conto suo: se solo uno tocca la corsia, l'altro non deve attraversarla)
          if (E.pitIn[i] > 0) a1 = Math.min(a1, E.pitIn[i] + 0.2);
          if (E.pitIn[j] > 0) b1 = Math.min(b1, E.pitIn[j] + 0.2);
          if (a1 <= a0 + 0.1 && b1 <= b0 + 0.1) continue;    // corsia attaccata al bordo: niente via di fuga in mezzo
          a1 = Math.max(a1, a0 + 0.05); b1 = Math.max(b1, b0 + 0.05);
        }
        // Spa (11-12): all'interno delle curve strette la fascia oltre il raggio si ripiegava (macchie scure al Bus Stop):
        // si ferma a 0,9 raggi (le barriere hanno già il loro taglio dei cappi)
        if (this.T) {
          const rI = tr.kappa[i] * side > 0 ? 0.9 / Math.abs(tr.kappa[i]) : Infinity, rJ = tr.kappa[j] * side > 0 ? 0.9 / Math.abs(tr.kappa[j]) : Infinity;
          a1 = Math.max(a0 + 0.2, Math.min(a1, rI)); b1 = Math.max(b0 + 0.2, Math.min(b1, rJ));
        }
        // 15-12 notte (schegge d'erba sull'asfalto all'apice interno di La Source): dove le normali si stringono (traversi
        // a ventaglio, curve strette all'interno) il lato esterno del quad si rovescia rispetto a quello interno e il
        // quad si ripiega sulla pista: si accorcia finché non è dritto (o si salta)
        {
          const sx_ = side, P0 = (ii, d) => [tr.px[ii] + tr.nx[ii] * d * sx_, tr.pz[ii] + tr.nz[ii] * d * sx_];
          const [ix0, iz0] = P0(i, a0), [jx0, jz0] = P0(j, b0), ex = jx0 - ix0, ez = jz0 - iz0;
          let f = 1;
          for (let t = 0; t < 8; t++) {
            const [ix1, iz1] = P0(i, a0 + (a1 - a0) * f), [jx1, jz1] = P0(j, b0 + (b1 - b0) * f);
            if ((jx1 - ix1) * ex + (jz1 - iz1) * ez > 0.05 * (ex * ex + ez * ez)) break;
            f *= 0.6;
          }
          if (f < 0.05) continue;
          a1 = a0 + (a1 - a0) * f; b1 = b0 + (b1 - b0) * f;
        }
        // Monza: fascia d'asfalto dipinta di verde dietro il cordolo, poi la via di fuga di sempre
        if (E.verde && (E.verde[i] > 0.05 || E.verde[j] > 0.05)) {
          const va = Math.min(a1, a0 + E.verde[i]), vb = Math.min(b1, b0 + E.verde[j]);
          const kv = E.verdeK || tr.def.colori?.vernice || 'verde';
          if (!buf[kv]) buf[kv] = { pos: [], uv: [], idx: [] };
          quad(i, j, a0, va, b0, vb, buf[kv], true);
          if (a1 > va + 0.05 || b1 > vb + 0.05) quad(i, j, va, Math.max(a1, va), vb, Math.max(b1, vb));
          continue;
        }
        quad(i, j, a0, a1, b0, b1);
      }
    }
    const rough = { erba: 0.95, ghiaia: 0.98, ghiaiaChiara: 0.98, fuga: 0.82, marciapiede: 0.9, strisce: 0.7, turchese: 0.75, verde: 0.75 };
    for (const k in buf) {
      const B = buf[k];
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
      geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
      geo.setIndex(B.idx);
      geo.computeVertexNormals();
      const mat = k === 'pista' ? new THREE.MeshStandardMaterial({ map: this.asphalt.albedo, roughness: 0.95, color: 0xeeeeee })
        : new THREE.MeshStandardMaterial({ map: k === 'strisce' ? stripeTexture() : pixelTexture(k), roughness: rough[k] });
      if (k === 'fuga' || k === 'strisce' || k === 'turchese' || k === 'verde') mat.onBeforeCompile = (sh) => {
        sh.uniforms.uWet = this.wetU;
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uWet;')
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.25, uWet);');
      };
      const m = new THREE.Mesh(geo, mat);
      m.receiveShadow = true;
      m.name = 'fuga-' + k;
      this.group.add(m);
    }
  }

  // ------------------------------------------------------------ barriere
  _barriers() {
    const tr = this.track;
    const segs = { wall: [], rail: [], post: [], tecpro: [], fence: [] };
    const city = tr.stile === 'citta';
    // pezzi lungo le polilinee delle barriere (le stesse delle collisioni): niente cappi ripiegati né buchi
    // all'esterno delle curve larghe. Ogni segmento si spezza in pezzi da ~2 m.
    const cum = { 1: 0, [-1]: 0 };
    for (const sg of tr.barSeg) {
      const Eb = sg.side > 0 ? tr.R : tr.L;
      if (Eb.nobar && (Eb.nobar[sg.i] || Eb.nobar[(sg.i + 1) % tr.n])) continue;   // Spa: senza barriera (interno di La Source)
      const nPz = Math.max(1, Math.round(sg.len / 2));
      const len = sg.len / nPz;
      for (let q = 0; q < nPz; q++) {
        const f = (q + 0.5) / nPz;
        const rec = { s: cum[sg.side], side: sg.side, y: sg.y - 0.05, yaw: Math.atan2(sg.uz, sg.ux), len,
          x: sg.ax + (sg.bx - sg.ax) * f, z: sg.az + (sg.bz - sg.az) * f, ox: -sg.nx, oz: -sg.nz, i: sg.i };
        cum[sg.side] += len;
        const type = sg.type;
        if (type === BAR.WALL) segs.wall.push(rec);
        else if (type === BAR.TECPRO) segs.tecpro.push(rec);
        else if (type === BAR.FENCE) { segs.wall.push({ ...rec, low: true }); segs.fence.push(rec); }
        else { segs.rail.push(rec); segs.post.push(rec); }
      }
    }
    const tmp = new THREE.Object3D();
    const place = (im, list, thick, h, colorFn, scalaX = true) => {
      list.forEach((r, k) => {
        tmp.position.set(r.x + r.ox * thick / 2, r.y + h / 2, r.z + r.oz * thick / 2);
        tmp.rotation.set(0, -r.yaw, 0);
        tmp.scale.set(scalaX ? r.len / 2 : 1, 1, 1);
        tmp.updateMatrix();
        im.setMatrixAt(k, tmp.matrix);
        if (colorFn) im.setColorAt(k, colorFn(r, k));
      });
      im.castShadow = true;
      im.receiveShadow = true;
      this.group.add(im);
    };
    // muri in cemento (in città bianco/rosso alternato)
    // 15-12 notte (Gabriele: «muri volanti»): ogni barriera ha una fondazione che scende FOND m sotto la sua base: dove il
    // terreno oltre la via di fuga è più basso della pista (quota della barriera = bordo pista) non resta il vuoto sotto
    const FOND = 2.5;
    if (segs.wall.length) {
      const H = city ? 1.15 : 1.0;
      const geo = new THREE.BoxGeometry(2.02, H + FOND, 0.5); geo.translate(0, -FOND / 2, 0);
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.85 }), segs.wall.length);
      const c1 = new THREE.Color(0xe9e6df), c2 = new THREE.Color(0xc2272d), c3 = new THREE.Color(0xb7b3aa), c4 = new THREE.Color(0x1d5fa8);
      const CM = tr.def.colori?.muro;   // Spa: cemento grezzo a lastre, niente fasce blu
      const m1 = CM && new THREE.Color(CM[0]), m2 = CM && new THREE.Color(CM[1]);
      place(im, segs.wall, 0.5, H, (r, k) => (city ? (Math.floor(r.s / 6) % 2 ? c1 : c2) : CM ? (Math.floor(r.s / 4) % 2 ? m1 : m2)
        : r.low ? c3 : (Math.floor(r.s / 10) % 5 === 0 ? c4 : c1)));
    }
    if (segs.tecpro.length) {
      const geo = new THREE.BoxGeometry(1.9, 1.0 + FOND, 1.0); geo.translate(0, -FOND / 2, 0);
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.7 }), segs.tecpro.length);
      const r1 = new THREE.Color(0xd2232a), w1 = new THREE.Color(0xf2f2ee), b1 = new THREE.Color(0x1f4fa0);
      const CT = tr.def.colori?.tecpro;   // Spa: TecPro rossi e gialli alternati (sulle foto aeree)
      const t1 = CT && new THREE.Color(CT[0]), t2 = CT && new THREE.Color(CT[1]);
      place(im, segs.tecpro, 1.0, 1.0, (r, k) => (CT ? (Math.floor(r.s / 2) % 2 ? t2 : t1) : [r1, w1, r1, b1][Math.floor(r.s / 2) % 4]));
    }
    if (segs.rail.length) {
      const g1 = new THREE.BoxGeometry(2.04, 0.32, 0.06); g1.translate(0, 0.62, 0);
      const g2 = new THREE.BoxGeometry(2.04, 0.32, 0.06); g2.translate(0, 0.98, 0);
      const geo = mergeGeometries([g1, g2]);
      const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.35, metalness: 0.85 }), segs.rail.length);
      place(im, segs.rail, 0.1, 0, null);
      const pg = new THREE.BoxGeometry(0.12, 1.15 + FOND, 0.12); pg.translate(0, 0.575 - FOND / 2, 0.08);
      const ip = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: 0x7b8087, roughness: 0.5, metalness: 0.7 }), segs.post.length);
      place(ip, segs.post, 0.1, 0, null, false);
    }
    if (segs.fence.length) {
      const ft = fenceTexture();
      ft.repeat.set(2, 3);
      const geo = new THREE.PlaneGeometry(2.02, 3.0); geo.translate(0, 2.5, 0);
      const mat = new THREE.MeshStandardMaterial({ map: ft, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5 });
      const im = new THREE.InstancedMesh(geo, mat, segs.fence.length);
      place(im, segs.fence, 0.5, 0, null);
      im.castShadow = false;
      const pg = new THREE.BoxGeometry(0.1, 3.6, 0.1); pg.translate(0, 1.8, 0);
      const posts = segs.fence.filter((r, k) => k % 2 === 0);
      const ip = new THREE.InstancedMesh(pg, new THREE.MeshStandardMaterial({ color: 0x5c6168, metalness: 0.7, roughness: 0.4 }), posts.length);
      place(ip, posts, 0.5, 0, null, false);
    }
  }

  // ------------------------------------------------------------ terreno a colonne voxel
  _terrain() {
    const R = this.q.cell;
    const tr = this.track, b = tr.bounds;
    const range = this.q.terrainRange;
    const x0 = Math.floor((b.minx - range) / R) * R, z0 = Math.floor((b.minz - range) / R) * R;
    const W = Math.ceil((b.maxx - b.minx + 2 * range) / R), H = Math.ceil((b.maxz - b.minz + 2 * range) / R);
    const STEP = 0.5;
    const hq = new Float32Array(W * H).fill(NaN);
    const biome = new Uint8Array(W * H);
    const porto = tr.id === 'porto', colline = tr.id === 'colline';
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const x = x0 + (i + 0.5) * R, z = z0 + (j + 0.5) * R;
        const f = this.info(x, z);
        if (f.i < 0 || f.dist > range) continue;
        let h = this.heightAt(x, z);
        const E = f.side > 0 ? tr.R : tr.L;
        const near = f.dist < E.barD[f.i] + 2.5;
        if (!near) h = Math.round(h / STEP) * STEP;
        // 15-12 notte (schegge verdi all'apice di La Source): sotto la quota della pista INCLINATA lì (a La Source -4° su
        // 12 m di mezza larghezza: il bordo interno sta 0,85 m sotto il centro), per tutta la larghezza della colonna
        else {
          const tb = Math.tan(tr.bank[f.i]), e = tr.w[f.i] / 2 + E.kerb[f.i], dd = f.side * Math.min(f.dist, e);
          // (e la via di fuga con la sua pendenza vera, Spa: dietro la barriera il terreno non fa il fosso)
          const pf = E.pendF ? E.pendF[f.i] : 0, df = Math.max(0, Math.min(f.dist, E.barD[f.i] + 2.5) - e);
          h = Math.min(h, tr.py[f.i] + dd * tb + df * pf - (Math.abs(tb) + Math.abs(pf)) * R - 0.12);
        }
        // la colonna (larga R) deve restare sotto asfalto, cordoli e vie di fuga in tutta la sua impronta,
        // anche dove la strada è inclinata di lato o un altro tratto di pista passa vicino
        if (f.dist < Math.max(tr.L.barD[f.i], tr.R.barD[f.i]) + R + 25) {
          let fl = Infinity;
          for (const [ox, oz] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
            const y = this.clear.floorAt(x + ox * R, z + oz * R, 0.6);
            if (y < fl) fl = y;
          }
          if (fl < Infinity) h = Math.min(h, fl - 0.15);
        }
        if (this._piazzali) for (const Z of this._piazzali) if (Z.dentro(x, z)) h = Math.min(h, Z.y - 0.2);
        // corsia box vera (Spa): il terreno sta sotto la sua quota in tutta l'impronta della colonna (la corsia può stare
        // oltre la barriera lato pista, dove il taglio qui sopra non arriva, ed è fino a 1,8 m più bassa della pista)
        if (tr.pit?.percorso) for (const [ox, oz] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
          const yc = tr.quotaCorsia(x + ox * R, z + oz * R);
          if (!Number.isNaN(yc)) h = Math.min(h, yc - 0.15);
        }
        hq[j * W + i] = h;
        // bioma: 0 erba, 1 erba secca, 2 terra (vigna), 3 lastricato, 4 sabbia, 5 scogli
        let bm = 0;
        const n = fbm(x / 60, z / 60, 2);
        if (porto) {
          if (this.isSea(x, z)) bm = 5;
          else if (z > 4) bm = 4;
          else bm = n > 0.62 ? 0 : 3;
        } else if (colline) {
          const vine = fbm(x / 140 + 9, z / 140 + 2, 2);
          bm = vine > 0.55 && f.dist > E.barD[f.i] + 25 ? 2 : n > 0.6 ? 1 : 0;
        } else if (this.T) bm = this.inBosco(x, z) ? 6 : n > 0.62 ? 7 : 0;   // Spa: sottobosco, prato più fresco
        else bm = n > 0.66 ? 1 : 0;
        biome[j * W + i] = bm;
      }
    this.terrainGrid = { x0, z0, W, H, R, hq, biome };
    const tints = TINTE_SUOLO;
    // Spa: pendii veri e ripidi, tanti gradini: i fianchi restano d'erba (più scura), la terra solo sotto la pista
    const sideTint = this.T ? [0.7, 0.78, 0.6] : [0.62, 0.48, 0.36];
    // costruisci per blocchi (frustum culling)
    const CH = Math.max(16, Math.floor(240 / R));
    const tex = porto ? pixelTexture('marciapiede') : pixelTexture('erba');
    const texDirt = pixelTexture(this.T ? 'erba' : 'terra');
    const mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.95 });
    const matSide = new THREE.MeshStandardMaterial({ map: texDirt, vertexColors: true, roughness: 0.95 });
    for (let cj = 0; cj < H; cj += CH)
      for (let ci = 0; ci < W; ci += CH) {
        const top = { pos: [], nor: [], col: [], uv: [], idx: [] };
        const sid = { pos: [], nor: [], col: [], uv: [], idx: [] };
        const quad = (B, p, nrm, c, uvs) => {
          const base = B.pos.length / 3;
          for (let k = 0; k < 4; k++) {
            B.pos.push(p[k][0], p[k][1], p[k][2]);
            B.nor.push(nrm[0], nrm[1], nrm[2]);
            B.col.push(c[0], c[1], c[2]);
            B.uv.push(uvs[k][0], uvs[k][1]);
          }
          B.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        };
        for (let j = cj; j < Math.min(H, cj + CH); j++) {
          // corse orizzontali di celle uguali (greedy lungo x)
          let i = ci;
          const iEnd = Math.min(W, ci + CH);
          while (i < iEnd) {
            const k = j * W + i;
            const h = hq[k];
            if (Number.isNaN(h)) { i++; continue; }
            const bm = biome[k];
            let run = 1;
            while (i + run < iEnd && hq[k + run] === h && biome[k + run] === bm && !Number.isNaN(hq[k + run])) run++;
            const xa = x0 + i * R, xb = x0 + (i + run) * R, za = z0 + j * R, zb = za + R;
            const t = tints[bm];
            const jit = 0.94 + hash2(i, j) * 0.1;
            quad(top, [[xa, h, za], [xa, h, zb], [xb, h, zb], [xb, h, za]], [0, 1, 0], [t[0] * jit, t[1] * jit, t[2] * jit],
              [[xa / 8, za / 8], [xa / 8, zb / 8], [xb / 8, zb / 8], [xb / 8, za / 8]]);
            i += run;
          }
          // facce laterali dove il vicino è più basso
          for (let ii = ci; ii < iEnd; ii++) {
            const k = j * W + ii;
            const h = hq[k];
            if (Number.isNaN(h)) continue;
            const xa = x0 + ii * R, xb = xa + R, za = z0 + j * R, zb = za + R;
            const nb = [
              [ii + 1, j, [1, 0, 0], [[xb, 0, zb], [xb, 0, za]]],
              [ii - 1, j, [-1, 0, 0], [[xa, 0, za], [xa, 0, zb]]],
              [ii, j + 1, [0, 0, 1], [[xa, 0, zb], [xb, 0, zb]]],
              [ii, j - 1, [0, 0, -1], [[xb, 0, za], [xa, 0, za]]],
            ];
            for (const [ni, nj, nrm, e] of nb) {
              let hn = ni >= 0 && nj >= 0 && ni < W && nj < H ? hq[nj * W + ni] : NaN;
              if (Number.isNaN(hn)) hn = h - 3;
              if (hn >= h - 0.01) continue;
              const st = biome[k] === 5 || biome[k] === 3 ? [0.7, 0.68, 0.64] : sideTint;
              const [a, bb] = e;
              const L = Math.hypot(bb[0] - a[0], bb[2] - a[2]);
              quad(sid, [[a[0], h, a[2]], [a[0], hn, a[2]], [bb[0], hn, bb[2]], [bb[0], h, bb[2]]], nrm, st,
                [[0, h / 4], [0, hn / 4], [L / 4, hn / 4], [L / 4, h / 4]]);
            }
          }
        }
        for (const [B, m] of [[top, mat], [sid, matSide]]) {
          if (!B.idx.length) continue;
          const geo = new THREE.BufferGeometry();
          geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
          geo.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
          geo.setAttribute('color', new THREE.Float32BufferAttribute(B.col, 3));
          geo.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2));
          geo.setIndex(B.idx);
          geo.computeBoundingSphere();
          const mesh = new THREE.Mesh(geo, m);
          mesh.receiveShadow = true;
          mesh.castShadow = m === matSide;
          mesh.name = 'terreno';
          this.group.add(mesh);
        }
      }
  }

  // ------------------------------------------------------------ acqua e piano lontano
  _waterAndFar() {
    const tr = this.track, b = tr.bounds;
    const cx = (b.minx + b.maxx) / 2, cz = (b.minz + b.maxz) / 2;
    // piano lontano (sotto il terreno, coperto dalla nebbia)
    let farY = tr.id === 'porto' ? -7.5 : Math.min(...tr.py) - 1.5;
    if (this.TL) { farY = Infinity; for (const h of this.TL.h) if (h < farY) farY = h; farY -= 4; this._colline(farY); }
    const far = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), new THREE.MeshStandardMaterial({ map: (() => { const t = pixelTexture(tr.id === 'porto' ? 'sabbia' : 'erba'); t.repeat.set(1400, 1400); return t; })(), roughness: 1, color: tr.id === 'colline' ? 0xb8c49a : 0xa8b890 }));
    far.rotation.x = -Math.PI / 2;
    far.position.set(cx, farY, cz);
    far.receiveShadow = false;
    far.name = 'lontano';
    this.group.add(far);
    const wn = waterNormal();
    wn.repeat.set(60, 60);
    this.waterNormal = wn;
    const waterMat = new THREE.MeshPhysicalMaterial({ color: 0x0b3a52, roughness: 0.06, metalness: 0.0, normalMap: wn, normalScale: new THREE.Vector2(0.35, 0.35), clearcoat: 1, clearcoatRoughness: 0.08 });
    if (tr.id === 'porto') {
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), waterMat);
      sea.rotation.x = -Math.PI / 2;
      sea.position.set(cx, 0.15, cz + 1500);
      sea.receiveShadow = true;
      this.group.add(sea);
      this.water.push(sea);
    }
    if (tr.id === 'colline') {
      const lake = new THREE.Mesh(new THREE.CircleGeometry(115, 48), waterMat.clone());
      lake.material.color.set(0x23475a);
      lake.rotation.x = -Math.PI / 2;
      lake.position.set(-305 * 1.45, 9.2, 62 * 1.45);
      this.group.add(lake);
      this.water.push(lake);
    }
  }

  /** Spa: le colline intorno (griglia LiDAR a 60 m per 2 km), sotto il terreno a colonne dove questo c'è */
  _colline(farY) {
    const G = this.TL, range = this.q.terrainRange, tr = this.track;
    const pos = [], col = [], uv = [], idx = [];
    const prato = new THREE.Color(0.92, 1.0, 0.86), bosco = new THREE.Color(0.5, 0.64, 0.44), c = new THREE.Color();   // tinte sopra la texture dell'erba
    const vid = new Int32Array(G.nx * G.nz).fill(-1);
    const coperto = (x, z) => { const f = this.info(x, z); return f.i >= 0 && f.dist < range - 25; };
    for (let j = 0; j < G.nz; j++)
      for (let i = 0; i < G.nx; i++) {
        const k = j * G.nx + i, h = G.h[k];
        if (Number.isNaN(h)) continue;
        const x = G.x0 + i * G.passo, z = G.z0 + j * G.passo;
        vid[k] = pos.length / 3;
        // dove c'è il terreno a colonne si tiene un po' sotto (niente sfarfallio), più giù vicino alla pista
        const f = this.info(x, z), sotto = f.i >= 0 && f.dist < range + 40 ? 6 : 0.5;
        // bordo della griglia (2 km oltre la pista) giù fino al piano lontano: niente scalino all'orizzonte
        const bordo = i === 0 || j === 0 || i === G.nx - 1 || j === G.nz - 1;
        pos.push(x, bordo ? farY : h - sotto, z);
        uv.push(x / 8, z / 8);
        c.copy(this.inBosco(x, z) ? bosco : prato).multiplyScalar(0.9 + fbm(x / 300, z / 300, 2) * 0.2);
        col.push(c.r, c.g, c.b);
      }
    for (let j = 0; j < G.nz - 1; j++)
      for (let i = 0; i < G.nx - 1; i++) {
        const a = vid[j * G.nx + i], b = vid[j * G.nx + i + 1], d = vid[(j + 1) * G.nx + i], e = vid[(j + 1) * G.nx + i + 1];
        if (a < 0 || b < 0 || d < 0 || e < 0) continue;
        const x = G.x0 + (i + 0.5) * G.passo, z = G.z0 + (j + 0.5) * G.passo, r = G.passo / 2;
        if (coperto(x - r, z - r) && coperto(x + r, z - r) && coperto(x - r, z + r) && coperto(x + r, z + r)) continue;
        idx.push(a, d, b, b, d, e);
      }
    void tr;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const t = pixelTexture('erba');
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, vertexColors: true, roughness: 1 }));
    m.receiveShadow = true;
    m.name = 'colline';
    this.group.add(m);
  }

  // ------------------------------------------------------------ traguardo e griglia
  _startLine() {
    const tr = this.track;
    const pt = tr.pointAt(tr.startS, 0);
    const i = pt.i;
    const w = tr.w[i];
    const tex = checkerTexture();
    tex.repeat.set(1, 1);
    const geo = new THREE.PlaneGeometry(1.6, w);
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
    m.rotation.set(-Math.PI / 2, 0, -pt.yaw + Math.PI / 2, 'XYZ');
    m.rotation.order = 'YXZ';
    m.rotation.set(-Math.PI / 2, -pt.yaw, 0);
    m.position.set(pt.x, pt.y + 0.045, pt.z);
    m.receiveShadow = true;
    this.group.add(m);
    // piazzole della griglia
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f0, roughness: 0.6 });
    for (let slot = 0; slot < 10; slot++) {
      const dist = -(7 + slot * 8.5) + 2.6;
      const d = (slot % 2 ? 1 : -1) * w * 0.22;
      const p = tr.pointAt(tr.startS + dist, d);
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 2.6), lineMat);
      bar.rotation.set(-Math.PI / 2, 0, 0);
      const holder = new THREE.Group();
      holder.add(bar);
      holder.position.set(p.x, p.y + 0.045, p.z);
      holder.rotation.y = -p.yaw;
      bar.rotation.z = 0;
      this.group.add(holder);
    }
  }

  /** corsia box dalla geometria di Track.pit: muretto (cemento + rete) e linee bianche dei bordi corsia */
  _pitLane() {
    const tr = this.track, P = tr.pit;
    if (!P) return;
    if (P.percorso) { this._pitLanePercorso(); return; }
    const E = P.E, side = E === tr.R ? 1 : -1, step = 2;
    const wall = [], lines = { pos: [], idx: [] };
    const yAt = (i, d) => tr.py[i] + side * (tr.w[i] / 2) * Math.tan(tr.bank[i]) - 0.02 - (d - tr.w[i] / 2) * 0.004;
    for (let s = 0; s < tr.length; s += step) {
      const i = Math.floor(s / tr.step) % tr.n;
      if (!E.pitC[i]) continue;
      const pt = tr.pointAt(s + step / 2, 0);
      if (E.isl0[i] > 0) {
        const dm = (E.isl0[i] + E.isl1[i]) / 2;
        wall.push({ x: pt.x + tr.nx[i] * side * dm, z: pt.z + tr.nz[i] * side * dm, y: yAt(i, dm), yaw: pt.yaw, s });
      }
    }
    // linee bianche: bordo interno ed esterno della corsia
    const c = E.pitC;
    for (const edge of [-1, 1]) {
      let prev = -1;
      for (let i = 0; i < tr.n; i++) {
        if (!c[i]) { prev = -1; continue; }
        const d = c[i] + edge * (P.w / 2 - 0.2);
        if (d < tr.w[i] / 2 + E.kerb[i] + 0.3) { prev = -1; continue; } // nei raccordi la linea interna comincia dopo il cordolo
        const base = lines.pos.length / 3;
        for (const o of [-0.08, 0.08]) {
          const dd = side * (d + o);
          lines.pos.push(tr.px[i] + tr.nx[i] * dd, yAt(i, d) + 0.025, tr.pz[i] + tr.nz[i] * dd);
        }
        if (prev >= 0) lines.idx.push(prev, base, prev + 1, prev + 1, base, base + 1);
        prev = base;
      }
    }
    if (lines.idx.length) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(lines.pos, 3));
      geo.setIndex(lines.idx);
      facceInSu(geo);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
      m.receiveShadow = true;
      m.name = 'corsia-linee';
      this.group.add(m);
    }
    if (wall.length) {
      const tmp = new THREE.Object3D();
      const cg = new THREE.BoxGeometry(2.02, 1.05, 0.8); cg.translate(0, 0.52, 0);
      const im = new THREE.InstancedMesh(cg, new THREE.MeshStandardMaterial({ roughness: 0.85 }), wall.length);
      const bianco = new THREE.Color(0xe9e6df), blu = new THREE.Color(0x1d5fa8);
      const ft = fenceTexture(); ft.repeat.set(2, 3);
      const fg = new THREE.PlaneGeometry(2.02, 2.6); fg.translate(0, 1.05 + 1.3, 0);
      const fm = new THREE.InstancedMesh(fg, new THREE.MeshStandardMaterial({ map: ft, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5 }), wall.length);
      wall.forEach((w, k) => {
        tmp.position.set(w.x, w.y, w.z); tmp.rotation.set(0, -w.yaw, 0); tmp.updateMatrix();
        im.setMatrixAt(k, tmp.matrix); fm.setMatrixAt(k, tmp.matrix);
        im.setColorAt(k, Math.floor(w.s / 10) % 4 === 0 ? blu : bianco);
      });
      im.castShadow = true; im.receiveShadow = true; im.name = 'muretto-box';
      fm.name = 'muretto-box-rete';
      this.group.add(im, fm);
    }
  }

  /**
   * Spa (15-12): corsia box vera. Asfalto lungo la linea della corsia (mezze larghezze sx/dx per punto), righe bianche
   * (ingresso e uscita), riga rossa fra corsia veloce e corsia davanti ai box, muri come i corpi solidi: muretto box in
   * cemento con la rete, TecPro rossi e gialli all'ingresso, muri in cemento verso box e parcheggio. Quote: quelle della
   * fisica (Track: punti della corsia proiettati sulla pista).
   */
  _pitLanePercorso() {
    const tr = this.track, P = tr.pit, C = P.percorso === true ? tr.def.pit.percorso : P.percorso;
    const pts = P.pts, m = pts.length;
    const nor = pts.map((_, k) => {
      const a = pts[Math.max(0, k - 1)], b = pts[Math.min(m - 1, k + 1)];
      const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
      return [-dz / l, dx / l];
    });
    const nastro = (offA, offB, dy, k0 = 0, k1 = m - 1) => {
      const pos = [], idx = [];
      for (let k = k0; k <= k1; k++) {
        const p = pts[k], [nx, nz] = nor[k], a = offA(k), b = offB(k);
        const pe = p.pend || 0;   // pendenza laterale della corsia (15-12 notte)
        pos.push(p.x + nx * a, p.y + a * pe + dy, p.z + nz * a, p.x + nx * b, p.y + b * pe + dy, p.z + nz * b);
        if (k < k1) { const v = (k - k0) * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    // asfalto della corsia (sopra le vie di fuga: polygonOffset)
    const asf = new THREE.Mesh(nastro((k) => -C.sx[k], (k) => C.dx[k], 0.01),
      new THREE.MeshStandardMaterial({ map: this.asphalt.albedo, roughness: 0.95, color: 0xeeeeee, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));   // stesso tono della pista (dove confluisce non si vede la toppa)
    asf.receiveShadow = true; asf.name = 'corsia-asfalto';
    this.group.add(asf);
    const bianco = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 });
    const uDi = (k) => (k * P.len) / (m - 1);
    const tratto = (u0, u1) => { let a = 0, b = m - 1; while (a < m - 1 && uDi(a) < u0) a++; while (b > 0 && uDi(b) > u1) b--; return [a, b]; };
    const righe = [];
    // bordi della corsia dove non c'è un muro: riga bianca continua (ingresso e uscita) dalle righe misurate
    for (const R of C.righe || []) {
      const g = []; for (const [x, , z] of R) g.push([x, z]);
      righe.push(g);
    }
    for (const g of righe) {
      const pos = [], idx = [];
      for (let k = 0; k < g.length; k++) {
        const a = g[Math.max(0, k - 1)], b = g[Math.min(g.length - 1, k + 1)];
        const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l;
        const q = {}; tr.project(g[k][0], g[k][1], -1, q); const y = tr.groundY(q) + 0.03;
        pos.push(g[k][0] - nx * 0.1, y, g[k][1] - nz * 0.1, g[k][0] + nx * 0.1, y, g[k][1] + nz * 0.1);
        if (k < g.length - 1) { const v = k * 2; idx.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
      const mm = new THREE.Mesh(geo, bianco); mm.name = 'corsia-riga'; mm.receiveShadow = true;
      this.group.add(mm);
    }
    // righe bianche di traverso (Spa): linea d'entrata e d'uscita del limite di velocità, linea di rientro
    for (const uL of C.linee_traverso || []) {
      const [k0] = tratto(uL, uL + 0.6);
      const k1 = Math.min(m - 1, k0 + 1), p = pts[k0], q = pts[k1], f = Math.min(1, Math.max(0, (uL - uDi(k0)) / Math.max(1e-6, uDi(k1) - uDi(k0))));
      const cx = p.x + (q.x - p.x) * f, cz = p.z + (q.z - p.z) * f, cy = p.y + (q.y - p.y) * f;
      const [nx, nz] = nor[k0], tx = nz, tz = -nx;   // tx,tz = lungo la corsia
      const a = -C.sx[k0] + 0.15, b = Math.min(C.dx[k0], 3.4) - 0.15, h = 0.15;
      const pos = [];
      for (const [d, l] of [[a, -h], [b, -h], [b, h], [a, h]]) pos.push(cx + nx * d - tx * l, cy + d * (p.pend || 0) + 0.035, cz + nz * d - tz * l);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex([0, 1, 2, 0, 2, 3]); facceInSu(g); g.computeVertexNormals();
      const mm = new THREE.Mesh(g, bianco); mm.name = 'corsia-linea-traverso'; this.group.add(mm);
    }
    // riga rossa del rettilineo dei box (fra corsia veloce e corsia di lavoro) e riga d'ingresso tratteggiata
    const [r0, r1] = tratto(244, 496);
    const rossa = new THREE.Mesh(nastro(() => 1.95, () => 2.25, 0.025, r0, r1),
      new THREE.MeshStandardMaterial({ color: 0xc8242b, roughness: 0.6, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
    rossa.name = 'corsia-riga-rossa'; this.group.add(rossa);
    // muri
    const tipi = { 'muretto box': [], muretto: [], box: [], tecpro: [], newjersey: [] };
    for (const W of P.muri) {
      const L = W.punti;
      let cum = 0;
      for (let k = 0; k + 1 < L.length; k++) {
        const [ax, az, ay] = L[k], [bx, bz, by] = L[k + 1], len = Math.hypot(bx - ax, bz - az);
        if (len < 0.05) continue;
        const nPz = Math.max(1, Math.round(len / 2));
        for (let qq = 0; qq < nPz; qq++) {
          const f = (qq + 0.5) / nPz;
          const x = ax + (bx - ax) * f, z = az + (bz - az) * f, y = ay + (by - ay) * f - 0.05;
          // muro verso la pista più basso della striscia d'erba: muro di contenimento, la cima 1 m sopra il lato più alto
          let alza = 0;
          if (W.lato === 'sx') { const q = {}; tr.project(x, z, -1, q); q.d -= Math.sign(q.d || 1) * (W.spessore / 2 + 0.3); alza = Math.max(0, tr.groundY(q) - y - 0.05); }
          tipi[W.tipo]?.push({ x, z, y, yaw: Math.atan2(bz - az, bx - ax), len: len / nPz, s: cum + len * f, sp: W.spessore, alza });
        }
        cum += len;
      }
    }
    const tmp = new THREE.Object3D();
    const posa = (lista, geo, mat, colore) => {
      if (!lista.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, lista.length);
      lista.forEach((r, k) => {
        // alza: il blocco (fondazione compresa) si allunga verso l'alto; la base resta 1,5 m sotto la corsia
        if (!geo.boundingBox) geo.computeBoundingBox();
        const y0 = geo.boundingBox.min.y, hb = geo.boundingBox.max.y - y0, ks = (hb + (r.alza || 0)) / hb;
        tmp.position.set(r.x, r.y + y0 * (1 - ks), r.z);
        tmp.rotation.set(0, -r.yaw, 0); tmp.scale.set(r.len / 2, ks, 1); tmp.updateMatrix();
        im.setMatrixAt(k, tmp.matrix);
        if (colore) im.setColorAt(k, colore(r));
      });
      im.castShadow = true; im.receiveShadow = true;
      this.group.add(im);
      return im;
    };
    const cem = [new THREE.Color(0xc9c6bf), new THREE.Color(0xbdb9b1)];
    // muri con 1,5 m di fondazione sotto la quota della corsia: dove il terreno di fuori è più basso non restano sospesi
    const gMb = new THREE.BoxGeometry(2.02, 2.55, 0.8); gMb.translate(0, 1.05 - 1.275, 0);
    const im1 = posa(tipi['muretto box'], gMb, new THREE.MeshStandardMaterial({ roughness: 0.85 }), (r) => cem[Math.floor(r.s / 4) % 2]);
    if (im1) {
      im1.name = 'muretto-box';
      const ft = fenceTexture(); ft.repeat.set(2, 3);
      const fg = new THREE.PlaneGeometry(2.02, 2.6); fg.translate(0, 1.05 + 1.3, 0);
      const fm = posa(tipi['muretto box'], fg, new THREE.MeshStandardMaterial({ map: ft, alphaTest: 0.4, side: THREE.DoubleSide, metalness: 0.6, roughness: 0.5 }));
      fm.castShadow = false; fm.name = 'muretto-box-rete';
    }
    const gM = new THREE.BoxGeometry(2.02, 2.5, 0.5); gM.translate(0, 1.0 - 1.25, 0);
    // (Spa: davanti ai garage il muro «box» resta per la fisica, ma si vede l'edificio dei box: garage aperti)
    posa([...tipi.muretto, ...(C.edificio_box ? [] : tipi.box)], gM, new THREE.MeshStandardMaterial({ roughness: 0.9 }), (r) => cem[Math.floor(r.s / 4) % 2]);
    const CT = tr.def.colori?.tecpro || [0xd0202a, 0xf2c40c], t1 = new THREE.Color(CT[0]), t2 = new THREE.Color(CT[1]);
    const gT = new THREE.BoxGeometry(1.9, 1.0, 1.0); gT.translate(0, 0.5, 0);
    posa(tipi.tecpro, gT, new THREE.MeshStandardMaterial({ roughness: 0.7 }), (r) => (Math.floor(r.s / 2) % 2 ? t2 : t1));
    // new jersey (corsia chiusa, come nelle piste di Circuit Studio): moduli da 2 m bianchi e rossi, profilo a «F»
    if (tipi.newjersey.length) {
      const sh = new THREE.Shape([[-0.3, 0], [0.3, 0], [0.3, 0.08], [0.1, 0.33], [0.075, 0.81], [-0.075, 0.81], [-0.1, 0.33], [-0.3, 0.08]].map(([a, b]) => new THREE.Vector2(a, b)));
      const gN = new THREE.ExtrudeGeometry(sh, { depth: 1.96, bevelEnabled: false });
      gN.rotateY(Math.PI / 2); gN.translate(-0.98, 0, 0); gN.computeVertexNormals();
      const nb = new THREE.Color(0xf2f2ee), nr = new THREE.Color(0xc8202a);
      const imN = posa(tipi.newjersey, gN, new THREE.MeshStandardMaterial({ roughness: 0.8 }), (r) => (Math.round(r.s / 2) % 2 ? nr : nb));
      if (imN) imN.name = 'newjersey';
    }
    // piazzali (isola di La Source): asfalto del parcheggio fra i muri, alla quota della pista
    for (const Z of C.piazzali || []) {
      const v2 = Z.punti.map((p) => new THREE.Vector2(p[0], p[2]));
      const tri = THREE.ShapeUtils.triangulateShape(v2, []);
      const pos = []; for (const p of Z.punti) pos.push(p[0], p[1] - 0.03, p[2]);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(Z.punti.flatMap((p) => [p[0] / 8, p[2] / 8]), 2));
      g.setIndex(tri.flat()); facceInSu(g); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: this.asphalt.albedo, color: 0xb8b8b8, roughness: 0.92, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 }));
      m.receiveShadow = true; m.name = 'piazzale';
      this.group.add(m);
    }
  }

  _pitLaneMonza() {
    const box = this.track.def.json.box;
    if (!box || box.length < 2) return;
    const pos = [], idx = [];
    const W = 12;
    for (let k = 0; k < box.length; k++) {
      const a = box[Math.max(0, k - 1)], b = box[Math.min(box.length - 1, k + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1];
      const l = Math.hypot(tx, tz) || 1;
      tx /= l; tz /= l;
      const nx = -tz, nz = tx;
      const f = this.info(box[k][0], box[k][1]);
      const y = (f.i >= 0 ? this.track.py[f.i] : 0) - 0.02;
      for (const d of [-W / 2, W / 2]) pos.push(box[k][0] + nx * d, y, box[k][1] + nz * d);
      if (k < box.length - 1) {
        const v = k * 2;
        idx.push(v, v + 2, v + 1, v + 1, v + 2, v + 3);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    // la normale potrebbe puntare in basso: forziamo double side
    const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: this.asphalt.albedo, roughness: 0.9, side: THREE.DoubleSide, color: 0xd0d0d0 }));
    mesh.receiveShadow = true;
    this.group.add(mesh);
  }

  update(dt, t) {
    if (this.waterNormal) {
      this.waterNormal.offset.x = t * 0.004;
      this.waterNormal.offset.y = t * 0.0025;
    }
  }
}
