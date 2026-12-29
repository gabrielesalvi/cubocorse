// The textures of the surfaces: grass, fields, the woods' floor, soil and gravel, asphalt, paved ground, water, plaster,
// roof tiles and flat roofs. The recipe's choice `aspetto.texture` (recipes/layers.json «aspetto»): 'si' draws them, 'no'
// draws the flat colours as before (every material exactly as it was: nothing of this file is added to it).
//
// How: two small tileable pictures made here in the page (no file, no licence), 512×512, four grey patterns each
// (DETAIL: grass, soil and gravel, asphalt grain, soft noise; BUILT: coppi, marsigliesi, setts, roofing membrane). A
// material keeps its colour and multiplies it by these patterns, read at the WORLD position of the point (so a texture
// never stretches and has no seam at a tile's border) at two or three sizes; the fine one fades with the distance and
// the mipmaps average the rest, and every pattern averages to 1: from far the map has the colours it always had.
// World positions are taken from an origin near the camera (a multiple of ORIGIN_STEP m, every pattern's period divides
// it): the shader's numbers stay small and exact also 30 km from the map's origin (Lake Idro).
// Street stones: a third picture (cobbles and setts, 1024² over 4 m) is baked only the first time a material asks for
// 'cobbles' or 'setts'; 'flagstones' are drawn from the slab grid in the shader. Suggested base colours (the far look):
// asphalt 0x4b4c4e, setts (porphyry) 0x74625b, cobbles 0x8c8478, flagstones 0x9b958b.
import * as THREE from 'three';
import { SURFACE_UNIFORMS, pictures } from './surface-pictures.js';
import { STONE_MEAN, carvings, stones } from './surface-stones.js';
import { CARVED, MODEL_BUMP, MODEL_KIND } from './model-surfaces.js';

/** the look of a map: its manifest's `aspetto` (the recipe), or the recipe written in its mondo.json; old maps: 'si'.
 *  override: the engine's own choice (createEngine({ look })) wins. */
export function lookOf(manifest, data, override = null) {
  const pick = (k, d) => override?.[k] ?? manifest?.aspetto?.[k] ?? manifest?.ricetta?.aspetto?.[k] ?? data?.ricetta?.aspetto?.[k] ?? d;
  const v = pick('texture', 'si'), w = pick('acqua', 'semplice');
  // acqua: 'realistica' = the water of water.js (reflection, ripples, foam at the shore); else the water of ground.js
  return { texture: v !== 'no' && v !== false, acqua: w === 'realistica' || w === true };
}

// ------------------------------------------------------------------ the shader code
const COMMON_V = 'varying vec3 vSurf;';
const COMMON_F = `varying vec3 vSurf;
uniform sampler2D surfDetail, surfBuilt;
float surfH = 0., surfWear = 0.;
vec4 sD(vec2 p, float P) { return texture2D(surfDetail, p / P); }
vec2 sRot(vec2 p) { return vec2(3. * p.x - p.y, p.x + 3. * p.y); }       // turned and enlarged ×3.16: hides the repetition
float sNear(float d0, float d1) { return 1. - smoothstep(d0, d1, length(vViewPosition)); }
// a regular pattern (tiles, setts) whose element of «size» metres covers less than ~4 pixels fades away (no moiré)
float sAA(vec2 q, float size) { vec2 w = fwidth(q); return 1. - smoothstep(.12, .3, max(w.x, w.y) / size); }
// … of a paving, seen at a grazing angle: a pixel of the street ten metres on is one centimetre wide and ten deep. The
// whole pattern went out by its depth, and the stones ended 4 m from the feet. sLong: a pattern read from a picture,
// whose filter (anisotropy) follows the pixel along its depth: it goes out by the width. sWide: how much of p.x and of
// p.y a pixel covers. sLine: the part of a pixel of width f covered by a line of half width w at the distance d — the
// joints along the view stay when those across it are gone; sGrid: the lines of pitch s melt in their mean
float sLong(vec2 q, float size) { float a = length(dFdx(q)), b = length(dFdy(q)); return 1. - smoothstep(.22, .8, max(min(a, b), max(a, b) / 16.) / size); }
vec2 sWide(vec2 q) { vec2 a = dFdx(q), b = dFdy(q); return sqrt(a * a + b * b) + 1e-6; }
vec2 sLine(vec2 d, float w, vec2 f) { return clamp((min(d + .5 * f, vec2(w)) - max(d - .5 * f, vec2(-w))) / f, 0., 1.); }
vec2 sGrid(vec2 f, vec2 s) { return 1. - smoothstep(vec2(.25), vec2(.7), f / s); }
// grass, soil, the woods' floor and built ground (yards, paved and gravel), mixed by w; sets surfH. Sizes: blades and
// pebbles (fine, near only), clumps and patches of 1–8 m (from the road and from above), stains of 30–150 m (from far)
vec3 surfNatural(vec4 w, vec2 p) {
  float nr = sNear(25., 220.);
  vec4 g1 = sD(p, 2.), c1 = sD(sRot(p), 32.), m1 = sD(p, 128.);     // four reads at most: this is most of the screen
  float pch = (g1.a - .5) * .5 + (c1.a - .5) * 1.1, stain = (m1.a - .5) * 1.1;
  float dry = smoothstep(.56, .74, m1.a * .5 + c1.a * .5) * .55;
  vec3 kg = (1. + ((g1.r - .5) * nr * 1.25 + pch + stain) * vec3(.40, .34, .17)) * mix(vec3(1.), vec3(1.10, 1.05, .80), dry);
  vec3 ks = 1. + ((g1.g - .5) * nr * 1.1 + pch * .8 + stain) * vec3(.30, .28, .25);
  vec3 kw = 1. + ((g1.g - .5) * nr * .7 + (g1.r - .5) * nr * .5 + pch * 1.3 + stain) * vec3(.40, .34, .24);
#ifdef SURF_BUILT
  float s = texture2D(surfBuilt, p / 1.6).b;
  vec3 kb = vec3(1. + ((s - .5) * .5 * sLong(p, .1) + (g1.g - .5) * .4 * nr + pch * .6 + stain * .8) * .24);
  surfH = (g1.r * w.x + g1.g * (w.y + w.z) + s * w.w * .5) * nr * .03;
  return kg * w.x + ks * w.y + kw * w.z + kb * w.w;
#else
  surfH = (g1.r * w.x + g1.g * (w.y + w.z)) * nr * .03;
  return kg * w.x + ks * w.y + kw * w.z;
#endif
}
vec3 surfBump(vec3 n, float h) {
  vec3 pos = -vViewPosition, dpx = dFdx(pos), dpy = dFdy(pos);
  float dhx = dFdx(h), dhy = dFdy(h);
  vec3 r1 = cross(dpy, n), r2 = cross(n, dpx);
  float det = dot(dpx, r1);
  vec3 g = sign(det) * (dhx * r1 + dhy * r2);
  return normalize(abs(det) * n - g);
}`;
// per kind: the code that multiplies diffuseColor.rgb (and sets surfH, the height of the bump, in metres)
const KIND = {
  // the ground of WorldCover (vertex weights aSurf: grass, soil, woods, built)
  // the ground of WorldCover (vertex weights aSurf: grass, soil, woods, built)
  ground: `{
    // A built-up 10 m pixel often spans both a road and its steep bank.
    // The classified road, retaining wall and sidewalk have their own meshes.
    float slope = 1. - abs(inverseTransformDirection(normalize(vNormal),viewMatrix).y);
    float bank = smoothstep(.006,.047,slope) * smoothstep(.5,.8,vSurfW.w);
    vec4 cover = mix(vSurfW,vec4(.71,.29,0.,0.),bank);
    diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.116,.151,.046),bank);
    diffuseColor.rgb *= surfNatural(cover, vSurf.xy);
  }`,
  island: `{
    // One draw for cut grass, shrubs, stone kerbs and the paved apron.
    float planted = smoothstep(.003,.04,diffuseColor.g - diffuseColor.r);
    diffuseColor.rgb *= surfNatural(vec4(planted, 1.-planted, 0., 0.), vSurf.xy);
  }`,
  grass: `{
    diffuseColor.rgb *= surfNatural(vec4(1., 0., 0., 0.), vSurf.xy);
  }`,
  soil: `{
    diffuseColor.rgb *= surfNatural(vec4(0., 1., 0., 0.), vSurf.xy);
  }`,
  // The G channel contains scattered pebbles. Mix two sizes over compacted sand.
  gravel: `{
    vec2 p = vSurf.xy;
    float nearRoad = sNear(8., 65.);
    vec4 sand = sD(p, 1.), stones = sD(sRot(p), 8.), dust = sD(p, 32.);
    float loose = smoothstep(.25, .75, dust.a + .22 * (stones.a - .5));
    float pebble = mix(sand.g, stones.g, .35 + .35 * loose) - .5;
    float grain = (sand.b - .5) * .28 + pebble * (.75 + loose * .55);
    diffuseColor.rgb *= mix(vec3(1.17, 1.02, .87), vec3(.83, .80, .78), loose);
    diffuseColor.rgb *= 1. + grain * nearRoad + (stones.a - .5) * .22;
    surfH = (pebble * .024 + sand.b * .003) * nearRoad;
  }`,
  // porphyry setts (cubetti, sampietrini) in offset rows: height and tone from the stones' picture, read LINEARLY (minus
  // their means) so the mipmaps average them right; high tone red-brown, low violet-grey; dust darkens the sand joints
  setts: `{
    vec2 p = vSurf.xy;
    vec4 st = texture2D(surfStones, p / 4.);
    float aa = sLong(p, .11), nr = sNear(8., 60.);
    float h = st.b - STONE_MEAN.b, tone = st.a - STONE_MEAN.a;
    float dust = sD(p, 8.).a - .5, grain = sD(p, 1.).b - .5;
    diffuseColor.rgb *= 1. + aa * (h * vec3(.46, .47, .50) + tone * vec3(.80, .58, .50) + dust * h * .6 + grain * .10 * nr)
      + dust * vec3(.09, .085, .07);
    surfH = (st.b * .007 + grain * .0004) * sAA(p, .11) * sNear(5., 40.);
    surfWear = max(h, 0.) * .22 * aa;
  }`,
  // river cobbles (ciottoli) in lime mortar: light stones warm (limestone, ochre), dark ones cool (serpentine, basalt)
  cobbles: `{
    vec2 p = vSurf.xy;
    vec4 st = texture2D(surfStones, p / 4.);
    float aa = sLong(p, .08);
    float h = st.r - STONE_MEAN.r, tone = st.g - STONE_MEAN.g;
    float dust = sD(p, 8.).a - .5, blot = sD(sRot(p), 32.).a - .5;
    diffuseColor.rgb *= 1. + aa * (h * vec3(.40, .40, .42) + tone * vec3(.95, .86, .72) + dust * h * .6)
      + (dust * .07 + blot * .06) * vec3(1., .96, .88);
    surfH = st.r * .014 * sAA(p, .08) * sNear(4., 35.);
    surfWear = max(h, 0.) * .3 * aa;
  }`,
  // large stone slabs (lastricato) in rows of 0.64 m, slabs 1.28 m ± 40 %: analytic, no picture. Joints antialiased by
  // their width in pixels, worn arrises, a tone and a restrained vein per slab, a slight tilt of every slab in the bump
  flagstones: `{
    vec2 p = vSurf.xy;
    vec4 f1 = sD(p, 2.), f8 = sD(p, 8.);
    float y = p.y / .64 + (f8.a - .5) * .02, row = floor(y), fy = (y - row) * .64;
    float u = p.x / 1.28 + flagHash(vec2(row, 7.)) * 13.;
    float i = floor(u), b0 = i + .4 * (flagHash(vec2(i, row)) - .5);
    // A shifted joint can cross either end of this nominal cell. Without
    // the right neighbour the last 20% can turn into a dark mortar strip.
    float b1 = i + 1. + .4 * (flagHash(vec2(i+1., row)) - .5);
    float i0 = i - 1. + step(b0, u) + step(b1, u);
    float l = i0 + .4 * (flagHash(vec2(i0, row)) - .5), r = i0 + 1. + .4 * (flagHash(vec2(i0 + 1., row)) - .5);
    vec2 d = vec2(min(u - l, r - u) * 1.28, min(fy, .64 - fy)), f = sWide(p), seen = sGrid(f, vec2(1.28, .64));
    float id = flagHash(vec2(i0, row) + 31.), id2 = flagHash(vec2(i0, row) + 57.);
    float fw = max(fwidth(p.x), fwidth(p.y)), aa = sAA(p, .5), nr = sNear(6., 60.);
    float jw = .004 + .004 * f1.a;
    vec2 lines = sLine(d, jw, f), worn = sLine(d, jw + .012, f);
    float joint = dot(lines, seen), arris = dot(worn, seen);
    float vn = sD(sRot(p + vec2(id, id2) * 64.), 16.).a - .5;
    float vein = (1. - smoothstep(0., fwidth(vn) + .010, abs(vn))) * (1. - smoothstep(.01, .05, fw));
    float tone = (id - .5) * .16 + (f8.a - .5) * .10 + (f1.g - .5) * .10 * nr;
    diffuseColor.rgb *= 1. + tone * vec3(1., .96, .88) + aa * vein * vec3(.06, .065, .07) - (joint - dot(vec2(.0094, .0188), seen)) * .55 - (arris - dot(vec2(.028, .056), seen)) * .10;
    surfH = (((u - .5 * (l + r)) * 1.28 * (id2 - .5) + (fy - .32) * (id - .5)) * .004 - joint * .004 - arris * .0015
      + f1.g * .0006 * nr) * aa * sNear(5., 50.);
    surfWear = (1. - arris) * .08 * aa;
  }`,
  paved: `{
    vec2 p = vSurf.xy; float nr = sNear(20., 160.), md = sNear(250., 1500.);
    float s = texture2D(surfBuilt, p / 1.6).b; vec4 f1 = sD(p, 2.), m1 = sD(p, 64.);
    float t = (s - .5) * .8 * sLong(p, .1) + (f1.g - .5) * .3 * nr + (m1.a - .5) * .4 * md;
    diffuseColor.rgb *= vec3(1. + t * .3);
    surfH = s * nr * .015;
  }`,
  // Close up: 4–7 mm aggregate with a few light stones, the binder's sand at the driver's feet. The broad tone is only a
  // whisper (lighter as often as darker: no dark blotches); tyres polish their tracks a hair lighter and smoother, a
  // faint oil strip between them. The low frequencies stay out of the bump: a flat road stays flat under grazing light.
  asphalt: `{
    vec2 p = vSurf.xy;
    float nearRoad = sNear(10., 80.), close = sNear(2., 16.);
    vec4 a2 = sD(p, 2.);
    float agg = a2.b - .5, sand = sD(sRot(p), 1.).b - .5;
    float grit = agg * .40 + (sD(sRot(p), 8.).b - .5) * .10 + sand * .16 * close;
    float tone = (sD(p, 64.).a - .5) * .04 * sNear(40., 600.);
    diffuseColor.rgb *= vec3(1.02, 1.01, .985) * (1. + grit * nearRoad + tone);
    surfH = (agg * .003 + sand * .0008 * close) * nearRoad;
    surfWear = nearRoad * (.5 - a2.b) * .07;
#ifdef LANE_PROFILE
    float lane = abs(vLane.x);
    float wheel = abs(abs(lane - 1.55) - .76);
    float track = (1. - smoothstep(.10,.45,wheel)) * vLane.y * nearRoad;
    float drip = (1. - smoothstep(.12,.40,abs(lane - 1.55))) * vLane.y * nearRoad;
    float seam = (1. - smoothstep(.006,.022,lane)) * sAA(p,.12) * vLane.y;
    diffuseColor.rgb *= 1. + track * .025 - drip * .03 - seam * .12;
    surfWear += track * .06;
#endif
  }`,
  paint: `{
    vec2 p = vSurf.xy;
    vec4 fine = sD(p, 2.), wear = sD(sRot(p), 16.);
    float chips = smoothstep(.61, .83, .46 * fine.b + .25 * fine.a + .29 * wear.a);
    diffuseColor.rgb *= 1. - sNear(15., 90.) * (.11 + chips * .64 + (fine.b - .5) * .25);
    surfH = fine.b * .004 * sNear(8., 45.);
  }`,
  // Staggered concrete pavers. The red inlays and the grey blocks use
  // the same world-space grid, so their joints meet at every bay.
  pavers: `{
    vec2 p = vSurf.xy;
    vec2 pitch = vec2(.25, .125);
    vec2 tile = p / pitch;
    tile.x += .5 * mod(floor(tile.y), 2.);
    vec2 edge = abs(fract(tile + .5) - .5) * pitch;
    vec2 f = sWide(p), seen = sGrid(f, pitch); float aa = min(seen.x, seen.y);
    float joint = dot(sLine(edge, .0045, f) - .009 / pitch, seen);
    float tone = sD(floor(tile) + .5, 64.).g - .5;
    float grain = (sD(p, 1.5).g - .5) * .32 + (sD(p, 16.).a - .5) * .23;
    diffuseColor.rgb *= 1. + grain + tone * .32 * aa - joint * .58;
    surfH = (grain * .003 - joint * .005) * sNear(8., 50.);
  }`,
  // Local runs of concrete slabs, block paving and older bituminous footway.
  // The pattern and the material regions stay fixed across tile boundaries.
  sidewalk: `{
    vec2 p = vSurf.xy;
    vec4 grain = sD(p, 1.5), speckle = sD(p, 18.);
    float zone = sD(p, 164.).a;
    float slab = smoothstep(.44, .47, zone), tar = smoothstep(.60, .63, zone);
    vec2 pitch = mix(vec2(.24, .12), vec2(.60, .40), slab);
    vec2 cell = p / pitch;
    cell.x += .5 * mod(floor(cell.y), 2.) * (1. - slab);
    vec2 edge = abs(fract(cell + .5) - .5) * pitch;
    vec2 f = sWide(p), seen = sGrid(f, pitch); float aa = min(seen.x, seen.y);
    float joint = dot(sLine(edge, .006, f) - .012 / pitch, seen) * (1. - tar);
    float block = sD(floor(cell) + .5, 64.).g - .5;
    vec3 tint = mix(vec3(1., .86, .78), vec3(.96, 1., 1.03), slab);
    tint = mix(tint, vec3(.39, .41, .45), tar);
    float grainK = (grain.g - .5) * .32 + (speckle.a - .5) * .36;
    diffuseColor.rgb *= tint * (1. + grainK + block * .23 * (1. - tar) * aa - .48 * joint);
    surfH = (grain.g * .003 - joint * .004) * sNear(8., 50.);
  }`,
  // Vertical faces need a separate projection from parking. Cast panel
  // joints, tie holes, aggregate and rain streaks in world metres.
  retaining: `{
    vec3 n = abs(normalize(vSurfN));
    vec2 p = vec2(n.x > n.y ? vSurf.y : vSurf.x, vSurf.z);
    vec2 cell = p / vec2(3.2, 1.35);
    vec2 edge = abs(fract(cell + .5) - .5) * vec2(3.2, 1.35);
    float seam = (1. - smoothstep(.006, .026, min(edge.x, edge.y))) * sAA(p, .85);
    vec2 tie = (fract(cell * vec2(4., 2.)) - .5) * vec2(.8, .675);
    float hole = (1. - smoothstep(.012, .027, length(tie))) * sAA(p, .25);
    float runoff = sD(p * vec2(1., .08), 3.).a;
    float speckle = sD(p, 9.).a;
    float grain = sD(p, 1.5).g;
    float panel = sD(floor(cell) + .5, 64.).g;
    diffuseColor.rgb *= 1. + (grain - .5) * .32 + (runoff - .5) * .36 + (speckle - .5) * .38
      + (panel - .5) * .16 - .50 * seam - .65 * hole;
    surfH = (grain * .003 - seam * .006 - hole * .01) * sNear(6., 60.);
  }`,
  boundary: `{
    vec2 p = vec2(vSurf.x + vSurf.y * .73, vSurf.z);
    float grain = sD(p, 1.5).g - .5;
    float runoff = sD(p * vec2(1.,.1), 2.).a - .5;
    float joint = (1. - smoothstep(.001,.008,.5 - abs(vPanel.x))) * sAA(p,.4);
    float foot = 1. - smoothstep(-.40,.10,vPanel.y);
    float wet = smoothstep(.40,.49,vPanel.y);
    float nr = sNear(8.,85.);
    diffuseColor.rgb *= 1. + nr * (.38*grain + .31*runoff - .23*joint - .32*foot - .13*wet);
    surfH = (.005*grain - .004*joint) * nr;
  }`,
  concrete: `{
    vec2 p = vSurf.xy + vSurf.z; float nr = sNear(10., 100.);
    vec4 f1 = sD(p, 2.);
    diffuseColor.rgb *= 1. + ((f1.g - .5) * .6 + (f1.a - .5) * .5) * nr * .25;
  }`,
  water: `{
    vec2 p = vSurf.xy; float nr = sNear(40., 600.);
    float h = sD(p, 16.).a * .6 + sD(sRot(p), 64.).a * .4;
    float wind = (sD(p, 512.).a - .5) * .9 + (sD(sRot(p), 1024.).a - .5) * .7;     // patches of wind on the lake
    diffuseColor.rgb *= 1. + wind * .22 + (h - .5) * .1 * nr;
    surfH = h * nr * .25;
  }`,
  // plaster: soft unevenness and a fine sand grain that catch the sun; nothing from far
  plaster: `{
    vec3 n = normalize(vSurfN); vec2 tg = normalize(vec2(-n.y, n.x) + vec2(1e-5, 0.));
    vec2 p = abs(n.z) < .6 ? vec2(dot(vSurf.xy, tg), vSurf.z) : vSurf.xy;
    float nr = sNear(8., 90.);
    vec4 f1 = sD(p, 2.), f2 = sD(p * 1.7, 8.);
    float t = (f1.a - .5) * .5 + (f1.g - .5) * .35 + (f2.a - .5) * .4;
    diffuseColor.rgb *= 1. + t * .16 * nr;
    surfH = (f1.a * .5 + f1.g * .5) * nr * .012;
  }`,
  // pitched roofs: rows along the roof's contour lines, coppi or marsigliesi by building
  roof: `{
    vec3 n = normalize(vSurfN); if (n.z < 0.) n = -n;
    vec2 d = n.xy / max(length(n.xy), 1e-4), tg = vec2(-d.y, d.x);
    vec2 q = vec2(dot(vSurf.xy, tg), dot(vSurf.xy, d) / max(n.z, .25));
    vec4 b = texture2D(surfBuilt, q / vec2(2., 4.));
    float kind = vSurfId;
    float s = kind < .72 ? b.r : b.g;
    float nr = sAA(q, .3);
    float old = (sD(q, 8.).a - .5) * .9 + (sD(vSurf.xy, 64.).a - .5) * .6;     // weathering: lichen, moss, newer tiles
    diffuseColor.rgb *= (1. + (s - .5) * .9 * nr) * (1. + old * vec3(.20, .22, .24));
    surfH = s * nr * .04;
  }`,
  // flat roofs: gravel or a membrane, by building
  flatroof: `{
    vec2 p = vSurf.xy; float nr = sNear(20., 300.);
    float kind = vSurfId;
    float g = sD(p, 1.).g, m = texture2D(surfBuilt, p / 4.).a, m1 = sD(p, 32.).a;
    float s = kind < .5 ? (g - .5) * 1.1 : (m - .5) * 1.2 * sAA(p, 1.);
    diffuseColor.rgb *= 1. + s * .28 * nr + (m1 - .5) * .2;
    surfH = (kind < .5 ? g : m) * nr * .015;
  }`,
  // agricultural fields (agricoli.js draws the rows): grain of soil and leaves under the rows
  field: `{
    vec2 p = vSurf.xy; float nr = sNear(20., 200.);
    vec4 f1 = sD(p, 2.), m1 = sD(p, 64.);
    diffuseColor.rgb *= 1. + ((f1.g - .5) * .6 + (f1.r - .5) * .5) * .35 * nr + (m1.a - .5) * .12;
    surfH = f1.g * nr * .02;
  }`,
  ...MODEL_KIND,                                 // the hand-made buildings' (model-surfaces.js), read at the metres of the face
};
// vSurfN: the face's normal in world axes (x, y north, h) from the vertex normal (the walls' and roofs' normals are their
// faces'): from the derivatives of the position it moved a little per pixel, and multiplied by a coordinate of
// thousands of metres that made the roof's rows a noise
const ATTR = { boundary: 'varying vec2 vPanel;', asphalt: '#ifdef LANE_PROFILE\nattribute vec2 aLane; varying vec2 vLane;\n#endif', ground: 'attribute vec4 aSurf; varying vec4 vSurfW;', roof: 'attribute float vid; varying float vSurfId; varying vec3 vSurfN;', flatroof: 'attribute float vid; varying float vSurfId;', retaining: 'varying vec3 vSurfN;', plaster: 'varying vec3 vSurfN;' };
const FLAG_HASH = 'float flagHash(vec2 c) { return fract(sin(dot(mod(c, 64.), vec2(12.9898, 78.233))) * 43758.5453); }';
const ATTR_F = { flagstones: FLAG_HASH, boundary: 'varying vec2 vPanel;', asphalt: '#ifdef LANE_PROFILE\nvarying vec2 vLane;\n#endif', ground: 'varying vec4 vSurfW;', roof: 'varying float vSurfId; varying vec3 vSurfN;', flatroof: 'varying float vSurfId;', retaining: 'varying vec3 vSurfN;', plaster: 'varying vec3 vSurfN;' };
const NORMAL = '{ vec3 wn = mat3(modelMatrix) * objectNormal; vSurfN = vec3(wn.x, -wn.z, wn.y); }';
const ATTR_SET = { boundary: 'vPanel = position.xy;', asphalt: '#ifdef LANE_PROFILE\nvLane = aLane / vec2(20.,127.);\n#endif', ground: 'vSurfW = aSurf;', roof: 'vSurfId = fract(sin(vid * 12.9898) * 43758.5453);' + NORMAL, flatroof: 'vSurfId = fract(sin(vid * 78.233) * 43758.5453);', retaining: NORMAL, plaster: NORMAL };
// the kinds that read the stones' picture (made the first time one is used), and the kinds whose wear polishes them
const STONE_KINDS = { setts: 1, cobbles: 1 }, WEAR = { asphalt: 1, setts: 1, cobbles: 1, flagstones: 1 };
// (the building's choice is made per vertex: in the fragment the tiny interpolation errors of a big id flip it per pixel)
const BUMP = { setts: 1, cobbles: 1, flagstones: 1, island: 1, pavers: 1, boundary: 1, retaining: 1, sidewalk: 1, ground: 1, grass: 1, soil: 1, gravel: 1, paved: 1, asphalt: 1, paint: 1, water: 1, plaster: 1, roof: 1, flatroof: 1, field: 1, ...MODEL_BUMP };

for (const k of Object.keys(MODEL_KIND)) { ATTR[k] = 'varying vec2 vPlate;'; ATTR_F[k] = `varying vec2 vPlate;\n${FLAG_HASH}`; ATTR_SET[k] = 'vPlate = uv;'; }

/** the same material, drawing the texture of `kind` (its earlier onBeforeCompile runs first). Returns the material. */
export function texturize(mat, kind) {
  if (!KIND[kind]) throw new Error('surface kind: ' + kind);
  pictures();
  if (STONE_KINDS[kind]) stones();
  if (kind === 'carved') carvings();
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  const hasBefore = before && before !== THREE.Material.prototype.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (hasBefore) before.call(mat, sh, r);
    Object.assign(sh.uniforms, { surfDetail: SURFACE_UNIFORMS.surfDetail, surfBuilt: SURFACE_UNIFORMS.surfBuilt, surfOrigin: SURFACE_UNIFORMS.surfOrigin });
    const stoneF = STONE_KINDS[kind] ? `uniform sampler2D surfStones;\n#define STONE_MEAN vec4(${STONE_MEAN.map((m) => m.toFixed(5)).join(', ')})\n` : '';
    if (stoneF) sh.uniforms.surfStones = SURFACE_UNIFORMS.surfStones;
    if (kind === 'carved') sh.uniforms.surfCarved = SURFACE_UNIFORMS.surfCarved;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${COMMON_V}\nuniform vec2 surfOrigin;\n${ATTR[kind] || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n{ vec4 sw = modelMatrix * ${kind === 'boundary' ? 'instanceMatrix * ' : ''}vec4(transformed, 1.);\nvSurf = vec3(sw.x, -sw.z, sw.y); ${kind === 'retaining' || kind === 'sidewalk' ? '' : 'vSurf.xy -= surfOrigin;'} }\n${ATTR_SET[kind] || ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${kind === 'ground' ? '#define SURF_BUILT\n' : ''}${COMMON_F}\n${stoneF}${ATTR_F[kind] || ''}${kind === 'carved' ? `\n${CARVED.head}` : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${KIND[kind]}`);
    if (WEAR[kind]) sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = max(.55, roughnessFactor - surfWear);');
    if (BUMP[kind]) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = surfBump(normal, surfH);');
    if (kind === 'carved') sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${CARVED.normal}`);
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|surf-' + kind;
  mat.userData.surface = kind;
  mat.needsUpdate = true;
  return mat;
}

/** the land cover weights of a WorldCover class: [grass, soil, woods, built] */
export function coverWeights(c) {
  switch (c) {
    case 10: return [0.15, 0, 0.85, 0];           // trees: the woods' floor
    case 20: return [0.6, 0.15, 0.25, 0];         // shrubs
    case 30: case 90: return [1, 0, 0, 0];        // grass, wetland
    case 40: return [0.55, 0.45, 0, 0];           // crops (where no field is drawn)
    case 50: return [0.08, 0.12, 0, 0.8];         // built: paved and gravel yards
    case 60: return [0, 1, 0, 0];                 // bare
    case 80: return [0, 0.6, 0, 0.4];             // water (under the water surface: the shore)
    default: return [1, 0, 0, 0];
  }
}
