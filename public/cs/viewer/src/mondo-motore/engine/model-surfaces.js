// The surfaces of the hand-made buildings (corrections/surveys/landmarks): squared stone, rough stone, brick, roman tiles,
// railings and window grilles. A model used to draw every stone, every row of tiles and every bar with triangles of its
// own: the walls of the castle of Brescia were 95,000 of them. Now a wall is one face, and the name of its material in the
// glb says what the engine draws on it. Nothing to download: the patterns are computed (surfaces.js), one program a kind for
// all the models. A model carries only its metres along the face and up it (uv, light.py of the skill custom-building).
// As for the other surfaces, a pattern averages to 1 and fades before it flickers: from far the colour is the model's.
// One of them is not computed: «carved», the friezes, capitals, lion heads and mouldings of the monuments. They are drawn by us in
// carve.py (skill custom-building) and kept on one small sheet of slopes and shade (carvings.webp, read the first time a model
// has some), for every building; the uv of such a face is a place on the sheet.

// rows of blocks, each as long as it likes. ROW, LEN: metres of a course and of a block; ROUGH: how much both change; JOINT:
// half a joint in metres; WAVE, CUT: how far a row is from level and how deep the joints are (0 where they are finer than a pixel:
// such a joint only has a colour). The rows are never quite level and the blocks have a tone, a grain and a tilt of their own.
const COURSES = `{
  vec2 p = vPlate;
  vec4 f2 = sD(p, 2.), f16 = sD(p * vec2(1., .22), 16.);
  float wave = (sD(p, 8.).a - .5) * ROW * .22 * ROUGH * WAVE, y = (p.y + wave) / ROW, k = floor(y);
  float y0 = k + ROUGH * .42 * (flagHash(vec2(k, 3.)) - .5), y1 = k + 1. + ROUGH * .42 * (flagHash(vec2(k + 1., 3.)) - .5);
  float row = k - 1. + step(y0, y) + step(y1, y);
  float lo = row + ROUGH * .42 * (flagHash(vec2(row, 3.)) - .5), hi = row + 1. + ROUGH * .42 * (flagHash(vec2(row + 1., 3.)) - .5);
  float u = p.x / LEN + flagHash(vec2(row, 7.)) * 13., i = floor(u);
  float b0 = i + .5 * ROUGH * (flagHash(vec2(i, row)) - .5), b1 = i + 1. + .5 * ROUGH * (flagHash(vec2(i + 1., row)) - .5);
  float n = i - 1. + step(b0, u) + step(b1, u);
  float l = n + .5 * ROUGH * (flagHash(vec2(n, row)) - .5), r = n + 1. + .5 * ROUGH * (flagHash(vec2(n + 1., row)) - .5);
  vec2 d = vec2(min(u - l, r - u) * LEN, min(y - lo, hi - y) * ROW) + (f2.g - .5) * JOINT * ROUGH;
  vec2 f = sWide(p), pitch = vec2(LEN, ROW), seen = sGrid(f, pitch);
  float id = flagHash(vec2(n, row) + 31.), id2 = flagHash(vec2(n, row) + 57.), aa = min(seen.x, seen.y), nr = sNear(6., 70.);
  float joint = dot(sLine(d, JOINT, f) - 2. * JOINT / pitch, seen);
  float arris = dot(1. - smoothstep(vec2(JOINT) - .5 * f, vec2(3.5 * JOINT) + .5 * f, d) - 4.5 * JOINT / pitch, seen);      // worn, darker towards the joint
  vec3 tint = mix(vec3(1.05, 1., .92), vec3(.95, .99, 1.05), id2);
  float tone = (id - .5) * TONE * aa + (f2.a - .5) * .20 * nr + (f2.g - .5) * .07 * nr;
  float stain = (f16.a - .5) * .34 + (sD(sRot(p), 64.).a - .5) * .26;                      // rain and years: seen from far too
  diffuseColor.rgb *= mix(vec3(1.), tint, aa * STAINS) * (1. + tone) * (1. + stain * STAINS) * (1. - joint * DARK - arris * DARK * .3);
  surfH = (((id - .5) * (u - .5 * (l + r)) * LEN * .02 - joint * .006 - arris * .008) * CUT + f2.a * .006 + f2.g * .0015) * aa * sNear(5., 45.);
}`;
const courses = (o) => Object.entries(o).reduce((s, [k, v]) => s.replace(new RegExp(`\\b${k}\\b`, 'g'), v.toFixed(4)), COURSES);

// large dressed slabs of a white marble-like stone: thin joints, hardly a tone between one and the next, veins, and the grey runs of
// the rain, longer than wide
const SLABS = `${courses({ ROW: 0.78, LEN: 1.7, ROUGH: 0.7, JOINT: 0.0022, TONE: 0.075, DARK: 0.42, STAINS: 0.42, WAVE: 0, CUT: 0 })}
{
  vec2 p = vPlate; float nr = sNear(4., 45.), md = sNear(60., 400.);
  float vn = sD(sRot(p) * .5, 8.).a - .5, vein = (1. - smoothstep(0., fwidth(vn) + .012, abs(vn))) * (1. - smoothstep(.004, .02, fwidth(p.y)));
  float run = sD(p * vec2(1., .07), 4.).a - .5, broad = sD(p * vec2(1., .18), 32.).a - .5;
  diffuseColor.rgb *= 1. - vein * .07 + (run * .20 * md + broad * .20) * vec3(1., .98, .95) + (sD(p, .5).b - .5) * .06 * nr;
}`;

/** before the kind in the name of a material: «surface:ashlar» */
export const MODEL_MARK = 'surface:';
export const MODEL_KIND = {
  ashlar: courses({ ROW: 0.36, LEN: 0.74, ROUGH: 0.8, JOINT: 0.007, TONE: 0.20, DARK: 0.36, STAINS: 1, WAVE: 1, CUT: 1 }),
  rubble: courses({ ROW: 0.19, LEN: 0.33, ROUGH: 1, JOINT: 0.012, TONE: 0.30, DARK: 0.40, STAINS: 1, WAVE: 1, CUT: 1 }),
  brick: courses({ ROW: 0.07, LEN: 0.27, ROUGH: 0.12, JOINT: 0.005, TONE: 0.34, DARK: 0.30, STAINS: 0.8, WAVE: 1, CUT: 1 }),
  slabs: SLABS,
  // sheets of lead over a curved roof: a roll every 0.93 m, a lap every 1.55 m up the slope, its own tone each, white runs of the rain
  lead: `{
    vec2 p = vPlate, s = vec2(.93, 1.55); float i = floor(p.x / s.x + .5), k = floor(p.y / s.y); vec2 f = sWide(p), seen = sGrid(f, s);
    float x = abs(p.x - i * s.x), y = p.y - k * s.y, id = flagHash(vec2(floor(p.x / s.x), k)), nr = sNear(20., 160.);
    float roll = clamp((min(x + .5 * f.x, .042) - max(x - .5 * f.x, -.042)) / f.x, 0., 1.) * seen.x, lap = clamp((min(y + .5 * f.y, .03) - max(y - .5 * f.y, 0.)) / f.y, 0., 1.) * seen.y;
    float shade = (smoothstep(.042, .05, x) * (1. - smoothstep(.05, .10, x))) * seen.x * (1. - smoothstep(.02, .10, f.x));
    float run = sD(p * vec2(1., .06), 4.).a - .5, blot = sD(p, 16.).a - .5;
    diffuseColor.rgb *= 1. + (id - .5) * .16 * min(seen.x, seen.y) + run * .62 * nr + (sD(p * vec2(1., .10), 1.2).a - .5) * .30 * nr + blot * .30 + roll * .24 - shade * .42 - lap * .46;
    surfH = (sqrt(max(0., 1. - x * x / .0018)) * .035 * step(x, .042) * (1. - smoothstep(.006, .02, f.x)) + blot * .012) * min(seen.x, seen.y) * sNear(10., 90.);
  }`,
  // leaded panes in a window: small lozenges of old glass, each with a sky of its own
  panes: `{
    vec2 p = vPlate, s = vec2(.155, .21); vec2 f = sWide(p), seen = sGrid(f, s), c = floor(p / s), e = abs(fract(p / s + .5) - .5) * s;
    float lead = dot(sLine(e, .0045, f) - .009 / s, seen), id = flagHash(c), aa = min(seen.x, seen.y);
    diffuseColor.rgb *= (1. + (id - .5) * .5 * aa + step(.93, id) * 1.1 * aa); diffuseColor.rgb += vec3(.13, .14, .14) * lead;
    surfH = ((id - .5) * (p.x - (c.x + .5) * s.x) + (flagHash(c + 4.) - .5) * (p.y - (c.y + .5) * s.y)) * .05 * aa * sNear(6., 60.);
  }`,
  // a carving of the sheet: red and green are the slopes along the sheet, blue the shade in its hollows (1 at 204, as the eye sees it)
  carved: `{
    vec3 t = texture2D(surfCarved, vPlate).rgb; surfSlope = (t.rg * 255. - 128.) / 127.;
    diffuseColor.rgb *= pow(t.b * 1.25, 2.) * (1. + (sD(vSurf.xy + vSurf.z, 2.).a - .5) * .12);
  }`,
  // the skin of a large animal: uv.x is how much of it is pebbled (0-1), uv.y how wrinkled: over 0 lines that go up and down, under 0
  // lines that go round. Pebbles are cells in space, so a rounded body needs no unfolding
  hide: `{
    float peb = clamp(vPlate.x, 0., 1.), up = clamp(vPlate.y, 0., 1.), round_ = clamp(-vPlate.y, 0., 1.), nr = sNear(6., 45.), c = 0.;
    if (peb * nr > .02) {
      vec3 q = vSurf / .034, i = floor(q); float a = 9., b = 9.;
      for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) for (int z = -1; z < 2; z++) {
        vec3 k = i + vec3(x, y, z), w = mod(k, 61.); vec2 s = vec2(w.x + w.z * 61., w.y);
        float r = length(k + .5 + .42 * (2. * vec3(flagHash(s), flagHash(s + 71.), flagHash(s + 137.)) - 1.) - q); b = r < a ? a : min(b, r); a = min(a, r);
      }
      c = clamp((b - a) / .55, 0., 1.); c *= 2. - c;
    }
    float l = vSurf.x + vSurf.y * .73, e1 = abs(sD(vec2(l, vSurf.z * .16), .9).a - .5), e2 = abs(sD(vec2(l * .18, vSurf.z), .7).a - .5);
    float fold = (up * (1. - smoothstep(0., .07, e1)) + round_ * (1. - smoothstep(0., .08, e2))) * nr, dust = sD(vSurf.xz + vSurf.y, 2.).a - .5;
    diffuseColor.rgb *= 1. + peb * nr * (c - .72) * .17 - fold * .20 + dust * .14;
    surfH = (peb * c * .0042 - fold * .005) * nr;
  }`,
  // roman tiles: the engine's own picture of coppi, its rows level with the eaves; up the slope is uv.y
  coppi: `{
    vec2 q = vec2(vPlate.x, -vPlate.y);
    float s = texture2D(surfBuilt, q / vec2(2., 4.)).r, nr = sLong(q, .25);
    float old = (sD(q, 8.).a - .5) * .9 + (sD(q, 64.).a - .5) * .6;
    diffuseColor.rgb *= (1. + (s - .5) * .9 * nr) * (1. + old * vec3(.20, .22, .24));
    surfH = s * nr * .04;
  }`,
  // a railing: uv.x counts the bars, uv.y goes from its foot (0) to its top (1); a stouter bar every nine
  railing: `{
    vec2 p = vPlate, f = sWide(p);
    float bar = abs(fract(p.x + .5) - .5), post = step(mod(floor(p.x + .5), 9.), .5);
    float w = .05 + .075 * post, seen = 1. - smoothstep(.3, .9, f.x);
    float bars = mix(.12, clamp((min(bar + .5 * f.x, w) - max(bar - .5 * f.x, -w)) / f.x, 0., 1.), seen);
    vec2 rail = abs(p.y - vec2(.135, .965));
    vec2 rails = clamp((min(rail + .5 * f.y, vec2(.028)) - max(rail - .5 * f.y, vec2(-.028))) / f.y, 0., 1.);
    diffuseColor.a = max(bars, max(rails.x, rails.y));
    if (diffuseColor.a < .04) discard;
  }`,
  // the grille of a window: uv counts the bars both ways
  grille: `{
    vec2 p = vPlate, f = sWide(p), bar = abs(fract(p + .5) - .5), w = vec2(.10, .065), seen = 1. - smoothstep(vec2(.3), vec2(.9), f);
    vec2 bars = mix(2. * w, clamp((min(bar + .5 * f, w) - max(bar - .5 * f, -w)) / f, 0., 1.), seen);
    diffuseColor.a = max(bars.x, bars.y);
    if (diffuseColor.a < .04) discard;
  }`,
};
/** the kinds with a relief (surfH), and those with holes: drawn by the coverage of a pixel, no shadow of a full panel */
export const MODEL_BUMP = { ashlar: 1, rubble: 1, brick: 1, coppi: 1, slabs: 1, lead: 1, panes: 1, hide: 1 }, OPENWORK = { railing: 1, grille: 1 };
/** a kind that reads the sheet of the carvings: what it declares, and the normal turned by the slopes along the two ways of the sheet */
export const CARVED = {
  head: `uniform sampler2D surfCarved; vec2 surfSlope = vec2(0.);
vec3 carvedNormal(vec3 n) {
  vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition); vec2 a = dFdx(vPlate), b = dFdy(vPlate); float d = a.x * b.y - b.x * a.y;
  if (abs(d) < 1e-14) return n;
  vec3 r = (px * b.y - py * a.y) * sign(d), u = -(py * a.x - px * b.x) * sign(d); r = normalize(r - n * dot(r, n)); u = normalize(u - n * dot(u, n));
  return normalize(r * surfSlope.x + u * surfSlope.y + n * sqrt(max(.02, 1. - dot(surfSlope, surfSlope))));
}`,
  normal: 'normal = carvedNormal(normal);',
};
