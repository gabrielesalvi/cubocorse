// Where a map comes from: its manifest on a map server (GET /v1/mappa, docs/API.md), and the addresses in it.
// The library reads a map's files ONLY at the addresses its manifest gives (cache.js address()); it never builds one.
//
//   map = 'http://host:9241/v1/mappa?mondo=mondo'   the address of a map's manifest (as /v1/mappe lists them)
//       | 'http://host:9241/'                      a map server: its default map (its /v1/mappa)
//       | 'mondo-data-only'                        a name: a map of the same server as the map shown (its /v1/mappe)
//       | { mondo, file, tasselli, foto, … }       a manifest already in hand (its addresses absolute)
import * as THREE from 'three';
import { FILES } from './old.js';

/** -> { manifest, from (the address it came from: its addresses are relative to it), server } */
export async function loadManifest(map, server = null) {
  if (map && typeof map === 'object') return { manifest: map, from: map.indirizzo || location.href, server: map.server || server };
  let url = String(map || '');
  if (!url) throw new Error('createEngine: map = the address of a map on a map server');
  if (!/[/:?]/.test(url)) {                                  // a name: the same server's list of maps
    if (!server) throw new Error('a map by name needs the server of the map shown: ' + url);
    const list = await getJSON(new URL('v1/mappe', server).href);
    const m = (list.mappe || []).find((x) => x.mondo === url);
    if (!m) throw new Error('map not on this server: ' + url);
    url = new URL(m.manifesto, server).href;
  } else {
    const abs = new URL(url, document.baseURI);
    url = /\/v1\/mappa$/.test(abs.pathname) ? abs.href                       // a manifest's address
      : new URL('v1/mappa', abs.origin + abs.pathname.replace(/\/?$/, '/')).href;   // a server's address: its default map
  }
  const manifest = await getJSON(url);
  return { manifest, from: url, server: new URL('/', url).href };
}
async function getJSON(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

// ---- files the old modules ask relative to the PAGE (gen.js, pezzi.js, gt/modelli.js): three.js loaders ask them
// through its loading manager, which sends them to the library's own folders and to the map's photos.
let photos = null;                                           // the map's «foto» base (absolute)
/** the photos of the map shown: the records' «img: foto/…» are at <manifest.foto>… */
export function setPhotos(manifest, from) { photos = manifest?.foto ? new URL(manifest.foto, from).href : null; }
let modifierSet = false;
export function routePageFiles() {
  if (modifierSet) return; modifierSet = true;
  const page = (u) => (/^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith('/') ? null : u.replace(/^\.\//, ''));
  THREE.DefaultLoadingManager.setURLModifier((url) => {
    const u = page(url); if (u == null) return url;
    if (u.startsWith('foto/') && photos) return photos + u.slice(5);
    if (u.startsWith('models/')) return FILES.models + u.slice(7);
    if (u.startsWith('catalogo/negozi/insegne/')) return FILES.signs + u.slice(24);
    return url;
  });
}

/** a worker from the library's files, also when they come from another origin (a page may start a worker only from
 *  its own origin: then a tiny worker of its own loads the library's script) */
export function libraryWorker(url, options = {}) {
  const u = new URL(url);
  if (u.origin === location.origin) return new Worker(u, options);
  const src = JSON.stringify(u.href);
  const body = options.type === 'module' ? `import ${src};`
    : `const _i = self.importScripts.bind(self); self.importScripts = (...a) => _i(...a.map((x) => new URL(x, ${src}).href)); importScripts(${src});`;
  return new Worker(URL.createObjectURL(new Blob([body], { type: 'text/javascript' })), options);
}

/** the roof skeleton library on the page (for the roofs when the worker is not available) */
let skeletonScript = null;
export function loadSkeleton() {
  if (typeof SkeletonBuilder !== 'undefined') return Promise.resolve();
  return (skeletonScript ||= new Promise((ok, no) => {
    const s = document.createElement('script'); s.src = FILES.skeleton; s.onload = ok; s.onerror = () => { s.remove(); skeletonScript = null; no(Object.assign(new Error('skeleton library'), { lost: true })); };      // asked again with the next tile
    document.head.append(s);
  }));
}
