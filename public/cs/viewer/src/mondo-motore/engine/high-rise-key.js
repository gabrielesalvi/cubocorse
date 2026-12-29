// Centimetres in the detailed map, decimetres in the outline stream.
// Always hash the original row of the corresponding stream. Rounding
// ties in the published files can differ from JS Math.round.
export function planKey(z, h, ring, scale) {
  let hash = 2166136261;
  const add = x => { hash = Math.imul(hash ^ Math.round(x*scale), 16777619); };
  add(z); add(h);
  for (const x of ring) add(x);
  return hash >>> 0;
}
