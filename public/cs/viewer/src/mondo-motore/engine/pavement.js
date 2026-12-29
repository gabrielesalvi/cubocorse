// A border of the paving crosses faces: `cut` lists them (runs) with the pieces drawn in their place, in whole
// millimetres from the corner of the tile (pipeline/mapillary_stone.py lay()).
// Half-open runs address the original road or sidewalk buffer. Leave its face
// order intact for collision, deck shading and any other index-based overlays.
// Colours read on the orthophoto of a paved centre, then set against the drawn map: the slabs of a square are a mid grey,
// not white. Pale and dark slabs are the inlays of a floor.
export const PAVEMENT = {setts:0x877970, cobbles:0x7f7a70, flagstones:0x918c82, pavers:0x8b8274, palestone:0xaaa392, darkstone:0x5b5654};
export const FINISH = {palestone:'flagstones', darkstone:'flagstones'};   // the kinds drawn with the joints of another one
const CUT = 'cut';
function partitionRuns(tris, layer) {
  const materials = layer?.materials || (layer?.runs?.length && {setts:layer.runs});
  const fallback = {plain:tris};
  if (!materials) return fallback;
  const spans = [], counts = {plain:tris.length};
  for (const [kind,runs] of Object.entries(materials)) {
    if ((kind !== CUT && !Object.hasOwn(PAVEMENT,kind)) || !Array.isArray(runs)) return fallback;
    counts[kind] = 0;
    for (const run of runs) {
      if (!Array.isArray(run)) return fallback;
      const [a,b] = run;
      if (!Number.isInteger(a) || !Number.isInteger(b) || a<0 || a>=b || b*9>tris.length) return fallback;
      spans.push([a*9,b*9,kind]);
      counts[kind] += (b-a)*9;
      counts.plain -= (b-a)*9;
    }
  }
  if (!spans.length) return fallback;
  spans.sort((a,b)=>a[0]-b[0]);
  if (spans.some(([a],i)=>i && a<spans[i-1][1])) return fallback;
  const result = {};
  for (const kind of Object.keys(counts)) {
    result[kind] = new Float32Array(counts[kind]);
    counts[kind] = 0;
  }
  let end = 0;
  for (const [a,b,kind] of spans) {
    result.plain.set(tris.subarray(end,a), counts.plain);
    counts.plain += a-end;
    result[kind].set(tris.subarray(a,b), counts[kind]);
    counts[kind] += b-a;
    end = b;
  }
  result.plain.set(tris.subarray(end), counts.plain);
  return result;
}

/** the faces of a road or walk mesh by finish ('plain' = the ordinary surface). layer: { materials | runs, cut };
 *  corner: [x, y] of the tile, for the pieces of `cut` */
export function partitionPavement(tris, layer, corner = [0, 0]) {
  const { faces, parts } = layer?.cut || {};
  if (!Array.isArray(faces) || !parts || !Object.keys(parts).every((k) => k === 'plain' || Object.hasOwn(PAVEMENT, k))) return partitionRuns(tris, layer);
  const out = partitionRuns(tris, { materials: { ...layer.materials, ...(layer.materials ? {} : { setts: layer.runs || [] }), [CUT]: faces } });
  if (!out[CUT]) return partitionRuns(tris, layer);          // the faces are not those of this mesh
  delete out[CUT];
  for (const [kind, list] of Object.entries(parts)) {
    const had = out[kind] || new Float32Array(0), all = new Float32Array(had.length + list.length);
    all.set(had);
    for (let k = 0; k < list.length; k++) all[had.length + k] = list[k] / 1000 + (k % 3 === 2 ? 0 : corner[k % 3]);
    out[kind] = all;
  }
  return out;
}
