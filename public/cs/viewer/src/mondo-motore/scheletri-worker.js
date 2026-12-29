// Falde dei tetti (straight skeleton, CGAL in WebAssembly) fuori dal thread della pagina: nel centro di Brescia un
// tassello ne ha centinaia e bloccavano tutto per secondi. Riceve per ogni volume gli anelli chiusi (o null), risponde
// con un solo Float32Array: [nVolumi, poi per volume: nv (-1 = niente/fallito), x y z × nv, np, (len, indici…) × np].
// Lo stesso formato va in cache (IndexedDB) e si rilegge con decodificaScheletri() in app.js.
importScripts('./vendor/straight-skeleton/dist/index.js');
const pronto = SkeletonBuilder.init();
onmessage = async (e) => {
  await pronto;
  const { id, anelli } = e.data, out = [anelli.length];
  for (const a of anelli) {
    let r = null;
    if (a) { try { r = SkeletonBuilder.buildFromPolygon(a); } catch { r = null; } }
    if (!r || !r.polygons.length) { out.push(-1); continue; }
    out.push(r.vertices.length);
    for (const v of r.vertices) out.push(v[0], v[1], v[2]);
    out.push(r.polygons.length);
    for (const p of r.polygons) { out.push(p.length); for (const i of p) out.push(i); }
  }
  const buf = new Float32Array(out).buffer;
  postMessage({ id, buf }, [buf]);
};
