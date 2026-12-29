// Plan coordinates in metres, z above sea level. Bake occlusion once per
// tile into the existing colours. No shadow map or per-frame scene query.
import * as THREE from 'three';

export const insideRing = (x, y, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [xi, yi] = r[i], [xj, yj] = r[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };

export function blockPaving(data, x, y) {
  return data.paverAreas?.some(ring => insideRing(x, y, ring)) ?? false;
}

export function deckShade(td) {
  const segments = [];
  const decks=td.overhead ?? (td.ponti || []).map(p => [p.w, p.pts]);
  for (const [width, pts] of td.roofShade ? decks.concat(td.roofShade) : decks) {
    const r = width / 2 + .6;
    for (let i = 1; i < pts.length; ++i) {
      const [x, y, h] = pts[i - 1], [xx, yy, hh] = pts[i];
      const dx = xx - x, dy = yy - y, l = dx * dx + dy * dy;
      if (l < .001) continue;
      segments.push({ x, y, h, dx, dy, dh: hh - h, l, r,
        minX: Math.min(x, xx) - r - 3, maxX: Math.max(x, xx) + r + 3,
        minY: Math.min(y, yy) - r - 3, maxY: Math.max(y, yy) + r + 3 });
    }
  }
  if (!segments.length) return null;
  return (x, y, h) => {
    let light = 1;
    for (const s of segments) {
      if (x < s.minX || x > s.maxX || y < s.minY || y > s.maxY) continue;
      const a = x - s.x, b = y - s.y;
      const t = Math.max(0, Math.min(1, (a * s.dx + b * s.dy) / s.l));
      const gap = s.h + t * s.dh - h;
      if (gap < 1) continue;  // the top of the deck and its approach
      const d = Math.hypot(a - t * s.dx, b - t * s.dy) - s.r;
      const u = Math.max(0, Math.min(1, (3 - d) / 5));
      light = Math.min(light, 1 - .78 * u * u * (3 - 2 * u) * Math.min(1, (gap - 1) / 2, 15 / gap));
    }
    return light;
  };
}

export function shadeVertices(geometry, shade, zref) {
  if (!shade) return;
  const { position: p, color } = geometry.attributes;
  const c = color || new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3);
  for (let i = 0; i < p.count; i++) {
    const v = shade(p.getX(i), -p.getZ(i), p.getY(i) + zref);
    if (v !== 1) c.setXYZ(i, c.getX(i) * v, c.getY(i) * v, c.getZ(i) * Math.min(1, v * 1.12));
  }
  if (!color) geometry.setAttribute('color', c);
}

// Legacy packs carry the retaining walls after the parking triangles.
// A wall is vertical even when clipped by a tile edge. Compare projected
// and actual areas, so thin but horizontal parking slivers stay asphalt.
export function splitWalls(s) {
  const parking = [], walls = [];
  for (let i = 0; i < s.length; i += 9) {
    const x = s[i + 3] - s[i], y = s[i + 4] - s[i + 1], z = s[i + 5] - s[i + 2];
    const u = s[i + 6] - s[i], v = s[i + 7] - s[i + 1], w = s[i + 8] - s[i + 2];
    const dest = Math.abs(x * v - y * u) < .02 * (Math.abs(y * w - z * v) + Math.abs(z * u - x * w)) ? walls : parking;
    for (let k = i; k < i + 9; k++) dest.push(s[k]);
  }
  return [parking, walls];
}

// Markings share the actual surface used by the wheels. Build a small
// temporary spatial index once during tessellation, never while driving.
// The profile is the fallback beyond a tile edge (stripes have one owner).
export function asphaltSurface(roads, sections) {
  const end = sections?.carreggiate_tri * 9;
  if (!roads || !end) return null;
  const bins = new Map(), cell = x => Math.floor(x / 5);
  for (let i = 0; i < end; i += 9) {
    const x = roads[i], y = roads[i+1], bx = roads[i+3], by = roads[i+4], cx = roads[i+6], cy = roads[i+7];
    const x1 = cell(Math.max(x, bx, cx)), y1 = cell(Math.max(y, by, cy));
    for (let row = cell(Math.min(y, by, cy)); row <= y1; row++) {
      for (let col = cell(Math.min(x, bx, cx)); col <= x1; col++) {
        const key = row * 100003 + col;
        let bin = bins.get(key);
        if (!bin) bins.set(key, bin = []);
        bin.push(i);
      }
    }
  }
  function height(x, y, profile) {
    const bin = bins.get(cell(y) * 100003 + cell(x));
    if (!bin) return;
    for (const i of bin) {
      const ax = roads[i], ay = roads[i+1], ah = roads[i+2];
      const u = roads[i+3] - ax, v = roads[i+4] - ay, w = roads[i+6] - ax, z = roads[i+7] - ay;
      const det = u * z - v * w;
      if (Math.abs(det) < 1e-8) continue;
      const b = ((x - ax) * z - (y - ay) * w) / det;
      if (b < -1e-5 || b > 1.00001) continue;
      const c = ((y - ay) * u - (x - ax) * v) / det;
      if (c < -1e-5 || b + c > 1.00001) continue;
      const h = ah + b * (roads[i+5] - ah) + c * (roads[i+8] - ah);
      if (profile == null || Math.abs(h - profile) < 1) return h;
    }
  }

  // At a camber change the sides of a wide strip alone can be several
  // centimetres too low. Clip each road triangle to the convex marking, carrying
  // its elevation through each cut. A tile owns whole crossing stripes, so
  // use the ordinary profile fallback if the strip leaves its mesh.
  function project(corners, profile, target, lift) {
    if (corners.some(([x, y]) => height(x, y, profile) == null)) return false;
    const cols = corners.map(p => cell(p[0])), rows = corners.map(p => cell(p[1]));
    const hits = new Set();
    for (let r = Math.min(...rows); r <= Math.max(...rows); r++) {
      for (let c = Math.min(...cols); c <= Math.max(...cols); c++) {
        const bin = bins.get(r * 100003 + c);
        if (bin) for (const i of bin) hits.add(i);
      }
    }
    const emit = p => target.push(p[0], p[2] + lift, -p[1]);
    for (const i of hits) {
      let poly = [[roads[i], roads[i+1], roads[i+2]], [roads[i+3], roads[i+4], roads[i+5]],
                  [roads[i+6], roads[i+7], roads[i+8]]];
      if (profile != null && poly.every(p => Math.abs(p[2] - profile) > 1)) continue;
      for (let k = 0; k < corners.length && poly.length >= 3; k++) {
        const [x, y] = corners[k], [xx, yy] = corners[(k + 1) % corners.length];
        const distance = p => (xx - x) * (p[1] - y) - (yy - y) * (p[0] - x);
        const next = [];
        let a = poly[poly.length - 1], da = distance(a);
        for (const b of poly) {
          const db = distance(b);
          if ((da < 0) !== (db < 0)) {
            const t = da / (da - db);
            next.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1]), a[2] + t * (b[2] - a[2])]);
          }
          if (db >= 0) next.push(b);
          a = b; da = db;
        }
        poly = next;
      }
      for (let j = 2; j < poly.length; j++) { emit(poly[0]); emit(poly[j - 1]); emit(poly[j]); }
    }
    return true;
  }
  return { height, project };
}

// Store the signed distance from the local lane divider and the confidence
// of that estimate. Interpolate the distance, not the tyre marks: a single
// triangle can span both lanes. No road-specific image or additional draw.
export function laneProfile(triangles, lines) {
  const bins = new Map(), cell = x => Math.floor(x / 8);
  for (const { tipo, pts } of lines || []) {
    if (tipo !== 'mezzeria') continue;
    for (let i=1; i<pts.length; i++) {
      const [x,y,z] = pts[i-1], [xx,yy,zz] = pts[i];
      const length = Math.hypot(xx-x, yy-y);
      if (length < .025 || !Number.isFinite(z+zz+length)) continue;
      // Short tessellation segments are not separate roads. Fading
      // at each joint produced alternating triangular patches on the A4.
      const seg = {x,y,z,length, first:i===1, last:i===pts.length-1, dx:(xx-x)/length, dy:(yy-y)/length, slope:(zz-z)/length};
      for (let r=cell(Math.min(y,yy)-4); r<=cell(Math.max(y,yy)+4); r++) {
        for (let c=cell(Math.min(x,xx)-4); c<=cell(Math.max(x,xx)+4); c++) {
          const key = r*100003+c;
          if (!bins.has(key)) bins.set(key, []);
          bins.get(key).push(seg);
        }
      }
    }
  }
  if (!bins.size) return null;
  const lane = new Int8Array(triangles.length / 3 * 2);
  for (let i=0, j=0; i<triangles.length; i+=9, j+=6) {
    const x=(triangles[i]+triangles[i+3]+triangles[i+6])/3;
    const y=(triangles[i+1]+triangles[i+4]+triangles[i+7])/3;
    const z=(triangles[i+2]+triangles[i+5]+triangles[i+8])/3;
    const bin=bins.get(cell(y)*100003+cell(x));
    if (!bin) continue;
    let axis, best=16;
    for (const s of bin) {
      const along=Math.min(s.length,Math.max(0,(x-s.x)*s.dx+(y-s.y)*s.dy));
      if (Math.abs(s.z+along*s.slope-z) > .85) continue;
      const dist=(x-s.x-along*s.dx)**2+(y-s.y-along*s.dy)**2;
      if (dist<best) { axis=s; best=dist; }
    }
    if (!axis) continue;
    const {x:ox,y:oy,dx,dy,length}=axis;
    for (let k=0;k<3;k++) {
      const a=triangles[i+3*k]-ox, b=triangles[i+3*k+1]-oy;
      const along=a*dx+b*dy, cross=b*dx-a*dy;
      lane[j+2*k]=Math.round(Math.max(-127,Math.min(127,cross*20)));
      lane[j+2*k+1]=Math.round(127*Math.max(0,1-Math.max(0,axis.first ? -along : 0,axis.last ? along-length : 0)/4));
    }
  }
  return new THREE.BufferAttribute(lane,2);
}
