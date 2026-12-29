// Edifici disegnati come nella mappa di Mondo (18-12-2026), per i circuiti creati dalla mappa. Si usa il codice del motore
// di Mondo, caricato dal map server (stesso three.js della pagina, per import map), sui dati di edifici-mondo.json.
// Se il server non risponde o manca il file → null: chi chiama disegna gli edifici di Circuit Studio.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const DETTAGLI = 200;                     // m: oltre, niente finestre e persiane
const CELLA = 100;                        // m: le minuterie si accendono a riquadri (a tasselli di 250 m: 13 M di triangoli in Maddalena)

/** le InstancedMesh di un tassello divise in riquadri, ognuno con il suo LOD; telai e ringhiere (detailRange) a meno */
export function dettagliARiquadri(mesh, padre, fino = DETTAGLI) {
  const celle = new Map(), M = new THREE.Matrix4(), v = new THREE.Vector3(), col = new THREE.Color();
  for (const m of mesh) {
    const D = Math.min(m.userData.detailRange ?? fino, fino), per = new Map();
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, M); v.setFromMatrixPosition(M);
      const k = `${Math.floor(v.x / CELLA)},${Math.floor(v.z / CELLA)},${D}`;
      (per.get(k) || per.set(k, []).get(k)).push(i);
    }
    for (const [k, ids] of per) {
      const im = new THREE.InstancedMesh(m.geometry, m.material, ids.length);
      ids.forEach((id, n) => { m.getMatrixAt(id, M); im.setMatrixAt(n, M); if (m.instanceColor) { m.getColorAt(id, col); im.setColorAt(n, col); } });
      im.castShadow = m.castShadow; im.receiveShadow = m.receiveShadow; im.computeBoundingSphere();
      (celle.get(k) || celle.set(k, []).get(k)).push(im);
    }
    m.removeFromParent(); m.dispose();
  }
  for (const [k, lista] of celle) {
    const D = +k.split(',')[2], B = new THREE.Box3();
    for (const im of lista) { im.computeBoundingBox(); B.union(im.boundingBox); }
    const P = B.getCenter(new THREE.Vector3()), dentro = new THREE.Group(); dentro.position.copy(P).negate(); dentro.add(...lista);
    const lod = new THREE.LOD(); lod.position.copy(P);
    lod.addLevel(dentro, 0); lod.addLevel(new THREE.Group(), D + B.getSize(v).length() / 2);
    padre.add(lod);
  }
}
let libreria = null, foto = null, materiali = null;

/** il motore di Mondo dal map server (23-12: anche per edifici-gioco.js, che non vuole le foto) */
export async function motore(server) {
  return (libreria ||= (async () => {
    const FILE = ['gen.js', 'engine/architecture.js', 'engine/tile-content.js', 'engine/source.js'];
    // 29-12: prima la copia nel progetto (viewer/src/mondo-motore/, tools/vendora-motore.py): il gioco pubblico non vede il server di claw04
    let moduli = null;
    try { moduli = await Promise.all(FILE.map((f) => import(new URL('../mondo-motore/' + f, import.meta.url).href))); } catch (e) { console.warn('motore di Mondo locale non disponibile, provo il server:', e); }
    if (!moduli) {
      const r = await fetch(server + '/v1/cliente.js', { signal: AbortSignal.timeout(8000) });
      const v = (await r.text()).match(/"versione":\s*"([0-9a-f]+)"/)[1], B = `${server}/v1/cliente/${v}/`;
      moduli = await Promise.all(FILE.map((f) => import(B + f)));
    }
    const [gen, arch, tc, src] = moduli;
    src.routePageFiles();                  // insegne e modelli si chiedono al server, non alla pagina
    return { gen, arch, tc, src };
  })().catch((e) => { libreria = null; throw e; }));
}
async function carica(server, conFoto = true) {
  const M = await motore(server);
  if (!conFoto) return M;
  const mappa = server + '/v1/mappa';
  await (foto ||= (async () => M.src.setPhotos(await (await fetch(mappa, { signal: AbortSignal.timeout(15000) })).json(), mappa))().catch((e) => { foto = null; throw e; }));   // foto vere di facciata
  return M;
}

// gli shader di Mondo hanno la quota del MONDO in Y; nel viewer di Circuit Studio è in Z (nella Guida è in Y)
function perZ(m) {
  const prima = m.onBeforeCompile, chiave = m.customProgramCacheKey;
  m.onBeforeCompile = (sh, r) => {
    prima.call(m, sh, r);
    sh.vertexShader = sh.vertexShader.replaceAll('vec3(sw.x, -sw.z, sw.y)', 'sw.xyz').replaceAll('vec3(wn.x, -wn.z, wn.y)', 'wn')
      .replaceAll('vWp = (modelMatrix*vec4(transformed,1.0)).xyz', 'vWp = (modelMatrix*vec4(transformed,1.0)).xzy');
  };
  m.customProgramCacheKey = () => chiave.call(m) + '|quota-z';
}

/** toglie da un edificio le foto sue (facciate intere e ritagli incollati sul muro): restano forma, colori e aperture */
function senzaFoto(o) {
  if (o?.facciate) for (const [lato, f] of Object.entries(o.facciate)) if (f?.img) delete o.facciate[lato];   // quel lato prende le finestre del generatore
  if (o?.ricetta?.pezzi) o.ricetta.pezzi = o.ricetta.pezzi.filter((p) => !p.img);
}

/** il gruppo è nelle coordinate del pacchetto (x est, y nord, z quota), come gli altri costruttori.
 *  opz: base (cartella del pacchetto), terreno, mondoZ (la scena ha la quota in Z: viewer), renderer (riflessi dei vetri), ridisegna,
 *  foto (false = niente foto vere di facciata e nessuna richiesta al server: il gioco pubblico; forme e colori restano gli stessi) */
export async function edificiMondo({ base, terreno, mondoZ = false, renderer = null, ridisegna = () => {}, foto: conFoto = true }) {
  try {
    const r = await fetch(base + 'edifici-mondo.json', { cache: 'no-cache' });
    if (!r.ok) return null;
    const D = await r.json(), [ox, oy] = D.spostamento;
    const { gen, arch, tc } = await carica(D.server, conFoto);
    gen.onFotoCaricata(ridisegna);
    if (!materiali) {
      materiali = arch.buildingMaterials({}, { texture: true });
      const env = renderer && new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
      for (const m of Object.values(materiali)) if (m?.isMaterial) {
        if (mondoZ) perZ(m);
        if (env) { m.envMap = env; m.envMapIntensity *= 0.35; }
      }
    }
    const radice = new THREE.Group(); radice.name = 'edifici';
    const g = new THREE.Group(); radice.add(g);
    g.position.set(-ox, -oy, 0);
    g.rotation.x = Math.PI / 2;             // da (x, quota, −nord) di Mondo a (est, nord, quota)
    const quota = (x, y) => terreno.z(x - ox, y - oy);
    const opz = { seed: 0, lod: 2, densita: 1, balconi: 1, palette: 'lombarda', zref: 0, override: {}, instanceTrim: true };
    for (const t of D.tasselli) {
      const td = { volumi: t.volumi };
      if (!conFoto) for (const v of td.volumi) senzaFoto(v._override);
      tc.prepareVolumes(td, quota);
      tc.annotateActivities(td, D.luoghi, () => '');
      const override = {};
      for (const v of td.volumi) if (v._override) override[v.id] = v._override; else if (v._zona) override[v.id] = { ricetta: { casa: v._zona.casa, tipo: v._zona.fonte }, zona: true };
      const tetti = await tc.tileSkeletons(td, `${D.server}/cs/${t.i}_${t.j}${tc.SKELETON_VERSION}`);
      const q = gen.buildDistrict(td, tetti, { ...opz, override }, materiali).group;
      g.add(q);
      dettagliARiquadri(q.children.filter((o) => o.isInstancedMesh), g);
      await new Promise((ok) => setTimeout(ok, 0));
    }
    radice.traverse((o) => { if (o.isMesh) o.userData.noTassella = true; });
    for (const ms of [1500, 5000]) setTimeout(ridisegna, ms);   // le texture arrivano dopo
    return radice;
  } catch (e) { console.warn('edifici di Mondo non disponibili, uso quelli di Circuit Studio:', e); return null; }
}
