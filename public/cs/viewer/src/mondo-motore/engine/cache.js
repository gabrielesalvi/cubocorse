// The browser cache of map files (IndexedDB), one entry per map folder.
// Reshaped copy of viewer/cache.js: that module keeps ONE map version and ONE table of fingerprints for the whole page,
// and its start-up clean-up throws away the files of every other map. The engine can hold two maps at once (the
// curtain), so here each map folder has its own version and fingerprints, and the clean-up touches only its own files.
// Same database and same keys as viewer/cache.js («h|url|fingerprint», «version|url»): the old viewer and the engine
// share what is already downloaded.
const DB = 'mondo-cache', STORE = 'file';
let dbPromise = null;
const maps = new Map();                       // folder prefix ('data/mondo/') -> { version, fingerprints }
export const counts = { read: 0, downloaded: 0, bytes: 0 };

// Where the map's files are: ONLY where the map's manifest (GET /v1/mappa, source.js) says. Inside the engine a map
// file is named «data/<map>/<name>» (the keys of this cache, shared with the old viewer; the old modules ask such names:
// agricoli.js «data/<map>/t/<k>-agricoli.bin»); address() gives the address of that name in the manifest: a file of
// `file`, or a tile file from the templates of `tasselli` (t/ = comuni, s/ = road belt). Any other name is an error.
const sources = new Map();                    // folder prefix ('data/mondo/') -> { manifest, from }
const TILE_KINDS = { t: 'comuni', s: 'fascia' };
const TILE_PARTS = [['-strade.bin', 'strade'], ['-aree.bin', 'aree'], ['-agricoli.bin', 'agricoli'], ['-terreno.bin', 'terreno'], ['-suolo.bin', 'suolo'], ['.json', 'dati']];
/** the map whose files are named «<prefix>…» comes from this manifest (fetched at `from`: its addresses are relative to it) */
export function setSource(prefix, manifest, from) { sources.set(prefix, { manifest, from }); }
/** the address of a map file named «data/<map>/<name>» */
export function address(url) {
  let src = null, rel = null;
  for (const [p, s] of sources) if (url.startsWith(p)) { src = s; rel = url.slice(p.length); break; }
  if (!src) throw new Error('not a file of an open map: ' + url);
  const M = src.manifest, f = M.file?.[rel];
  if (f) return new URL(f.indirizzo, src.from).href;
  const m = /^([ts])\/(-?\d+_-?\d+)(.+)$/.exec(rel);
  if (m) {
    const kind = M.tasselli?.[TILE_KINDS[m[1]]], part = TILE_PARTS.find(([s]) => s === m[3]);
    const tpl = part && kind?.file?.[part[1]];
    if (tpl) return new URL(tpl.replaceAll('{k}', m[2]), src.from).href;
  }
  throw new Error('not in the map\'s manifest: ' + url);
}
/** the fingerprint the manifest gives a file of the map (null for tiles: theirs are in the tile lists) */
export function manifestFingerprint(url) {
  for (const [p, s] of sources) if (url.startsWith(p)) return s.manifest.file?.[url.slice(p.length)]?.impronta || null;
  return null;
}

const openDb = () => (dbPromise ||= new Promise((ok) => {
  try {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => ok(r.result); r.onerror = () => ok(null);
  } catch { ok(null); }
}));
async function tx(mode, fn) {
  const db = await openDb(); if (!db) return null;
  return new Promise((ok) => { try { const t = db.transaction(STORE, mode), s = t.objectStore(STORE), r = fn(s); t.oncomplete = () => ok(r?.result); t.onerror = () => ok(null); } catch { ok(null); } });
}
// a file named after its content (curati-survey-<tile>-<20 hex digits>.json, curati/light/…) never changes: no date to ask
const SEALED = /-[0-9a-f]{20}\.(json|bin)$/;
const mapOf = (url) => { for (const [p, m] of maps) if (url.startsWith(p)) return m; return null; };
function key(url) {
  const m = mapOf(url), h = m?.fingerprints.get(url);
  return h ? 'h|' + url + '|' + h : (m?.version || '0') + '|' + url;
}

// A connection that drops for a moment must not cost a tile: a file is asked again. An answer that never comes (the
// computer slept, the VPN changed network) is given up when NOTHING has arrived from any request for SILENCE ms: a slow
// line, where files keep arriving one after the other, is left alone.
const TRIES = 3, SILENCE = 25000;
let heard = 0, watch = null; const asked = new Set();      // when something last arrived; the requests waiting
function listen() {
  watch ||= setInterval(() => {
    if (performance.now() - heard > SILENCE) { heard = performance.now(); for (const c of asked) c.abort(); }
    if (!asked.size) { clearInterval(watch); watch = null; }
  }, 2000);
}
/** the bytes of a map file from the server; an error carries `lost` when it is the connection (or a busy server) and not the file */
async function download(url) {
  const from = address(url);
  for (let n = 0; ; n++) {
    const c = new AbortController(); let bad;
    if (!asked.size) heard = performance.now();
    asked.add(c); listen();
    try {
      const r = await fetch(from, { cache: 'no-cache', signal: c.signal }); heard = performance.now();
      if (r.ok) {                                  // piece by piece: a big file on a slow line is not silence
        const parts = []; for (const it = r.body.getReader(); ;) { const { done, value } = await it.read(); heard = performance.now(); if (done) break; parts.push(value); }
        return await new Blob(parts).arrayBuffer();
      }
      bad = Object.assign(new Error(`${url}: ${r.status}`), { lost: r.status >= 500 || r.status === 429 });
    } catch (e) { bad = Object.assign(new Error(`${url}: ${e.message}`), { lost: true }); } finally { asked.delete(c); }
    if (!bad.lost || n + 1 >= TRIES) throw bad;
    await new Promise((ok) => setTimeout(ok, 500 * 4 ** n));
  }
}
/** ms to wait after the failure number n (from 0) of something that is tried for long: 2 seconds, two more each time, 8 at most */
export const waitAgain = (n) => 2000 * Math.min(4, n + 1);
/** work that asks files again by itself while it is the connection that fails (for four minutes): the
 *  hand-made models, whose loader does its own fetching */
export async function insist(work) {
  for (let n = 0; ; n++) {
    try { return await work(); } catch (e) {
      const busy = e.response?.status >= 500 || e.response?.status === 429;      // three's loaders: a server that restarts
      if (n >= 30 || !(e.lost || busy || (e instanceof TypeError && /fetch|network|load failed/i.test(e.message)))) throw e;      // the words of Chrome, Firefox and Safari
      await new Promise((ok) => setTimeout(ok, waitAgain(n)));
    }
  }
}

/** a map folder is opened: its version (mondo.json «creato» …) and its fingerprints (url -> content hash).
 *  Cached files of THIS folder with another version or an outdated fingerprint are deleted. */
export async function openMap(prefix, version, fingerprints) {
  maps.set(prefix, { version: String(version || '0'), fingerprints: fingerprints || new Map() });
  const m = maps.get(prefix);
  const keys = await tx('readonly', (s) => s.getAllKeys()) || [];
  const old = keys.filter((k) => {
    k = String(k);
    if (k.startsWith('h|')) {
      const i = k.lastIndexOf('|'), u = k.slice(2, i); if (!u.startsWith(prefix)) return false;
      const h = m.fingerprints.get(u); return h !== undefined && h !== k.slice(i + 1);
    }
    const i = k.indexOf('|'); return k.slice(i + 1).startsWith(prefix) && k.slice(0, i) !== m.version;
  });
  if (old.length) await tx('readwrite', (s) => { for (const k of old) s.delete(k); });
}

/** ArrayBuffer (type 'buf') or JSON (type 'json') of url, from the cache when there.
 *  global = a file rebuilt on its own (backdrop, outlines, context): its key carries its date on the server (HEAD) */
export async function fetchCached(url, type = 'buf', global = false) {
  const early = ahead.get(url);
  if (early) {                                    // asked ahead (prefetch): the same bytes, once
    ahead.delete(url);
    const b = await early;
    if (b) return type === 'json' ? JSON.parse(new TextDecoder().decode(b)) : b;
  }
  const m = mapOf(url), h = m?.fingerprints.get(url);
  let k = key(url);
  if (!h && SEALED.test(url)) k = 'h|' + url + '|';
  else if (!h && global) { k = 'h|' + url + '|'; try { const r = await fetch(address(url), { method: 'HEAD', cache: 'no-cache' }); k += r.headers.get('Last-Modified') || ''; } catch { /* offline */ } }
  const v = await tx('readonly', (s) => s.get(k));
  if (v !== undefined && v !== null) { counts.read++; return type === 'json' ? JSON.parse(new TextDecoder().decode(v)) : v; }
  const b = await download(url);
  counts.downloaded++; counts.bytes += b.byteLength;
  if (global && !h && !SEALED.test(url)) {
    const old = (await tx('readonly', (s) => s.getAllKeys()) || []).filter((x) => String(x).startsWith('h|' + url + '|') && x !== k);
    if (old.length) await tx('readwrite', (s) => { for (const x of old) s.delete(x); });
  }
  tx('readwrite', (s) => s.put(b, k));
  return type === 'json' ? JSON.parse(new TextDecoder().decode(b)) : b;
}
// Files asked ahead: the tiles are BUILT one at a time (the page's thread), but the files of the next ones are fetched
// meanwhile, so the network and the building overlap. url -> Promise<ArrayBuffer | null>, kept until asked (or AHEAD
// newer ones arrive); a failed one is null and fetchCached asks it again (with its own error).
const ahead = new Map(), AHEAD = 120;
/** fetch url now (from the cache or the server) and keep it for the fetchCached that will ask it; -> its promise */
export function prefetch(url) {
  if (ahead.has(url)) return ahead.get(url);
  const p = fetchCached(url).catch(() => null);
  ahead.set(url, p);
  while (ahead.size > AHEAD) ahead.delete(ahead.keys().next().value);
  return p;
}
/** a tile was rebuilt: its files now have this fingerprint (the old cached copies stop matching) */
export function setFingerprint(url, h) { const m = mapOf(url); if (m) m.fingerprints.set(url, h); ahead.delete(url); }
/** data computed here (roof skeletons of a tile), stored under the key url would have */
export async function readComputed(url) { const v = await tx('readonly', (s) => s.get(key(url))); return v ?? undefined; }
export function writeComputed(url, buf) { tx('readwrite', (s) => s.put(buf, key(url))); }
