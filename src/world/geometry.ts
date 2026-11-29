/* ------------------------------------------------------------------
   EDO 1603 — Core geometry & projection
   ------------------------------------------------------------------
   One consistent world coordinate system:
     • plan coordinates (x = east, y = south), 1 unit ~= 1 metre
     • height axis z (upwards, 1 storey ~= 26 units)

   The plan is rendered with a dimetric projection.  Everything that
   lives in the world (buildings, people, boats, trees, roads, water)
   shares the SAME plan space, so occlusion, culling and hit-testing
   all agree with one another.

   Screen space (before the camera transform) is produced by:
       sx = (x - y) * ISO_X
       sy = (x + y) * ISO_Y - z * Z_SCALE
   The camera then applies a single uniform scale + translate, which
   is exactly what the SVG root <g> transform does (and what the
   Canvas overlay reproduces by hand).
-------------------------------------------------------------------*/

export const ISO_X = 0.82;
export const ISO_Y = 0.45;
export const Z_SCALE = 0.92;

export interface Pt {
  x: number;
  y: number;
}

export interface P3 {
  x: number;
  y: number;
  z: number;
}

export const isoX = (x: number, y: number) => (x - y) * ISO_X;
export const isoY = (x: number, y: number) => (x + y) * ISO_Y;

/** plan -> screen (base space, camera scale = 1) */
export function project(x: number, y: number, z = 0): Pt {
  return { x: (x - y) * ISO_X, y: (x + y) * ISO_Y - z * Z_SCALE };
}

/** screen (base space) -> plan */
export function unproject(sx: number, sy: number): Pt {
  const a = sx / ISO_X;
  const b = sy / ISO_Y;
  return { x: (a + b) / 2, y: (b - a) / 2 };
}

/** depth key for painter ordering: larger = nearer the viewer */
export const depthOf = (x: number, y: number) => x + y;

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smoothstep = (t: number) => t * t * (3 - 2 * t);
export const TAU = Math.PI * 2;

/** deterministic pseudo random generator so the city is always the same city */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Rng = () => number;

export const rand = (rng: Rng, lo: number, hi: number) => lo + rng() * (hi - lo);
export const randInt = (rng: Rng, lo: number, hi: number) => Math.floor(rand(rng, lo, hi + 1));
export const pick = <T,>(rng: Rng, arr: readonly T[]): T => arr[Math.floor(rng() * arr.length) % arr.length];
export const chance = (rng: Rng, p: number) => rng() < p;

/** local (building space) -> plan */
export function localToPlan(
  cx: number,
  cy: number,
  rot: number,
  lx: number,
  ly: number,
): Pt {
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  return { x: cx + lx * c - ly * s, y: cy + lx * s + ly * c };
}

/** footprint corners, counter-clockwise in plan space */
export function rectCorners(cx: number, cy: number, w: number, d: number, rot: number): Pt[] {
  const hw = w / 2;
  const hd = d / 2;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  const corners: Array<[number, number]> = [
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
    [-hw, -hd],
  ];
  return corners.map(([lx, ly]) => ({ x: cx + lx * c - ly * s, y: cy + lx * s + ly * c }));
}

/** centroid of a polygon */
export function centroid(pts: Pt[]): Pt {
  let x = 0;
  let y = 0;
  for (const p of pts) {
    x += p.x;
    y += p.y;
  }
  return { x: x / pts.length, y: y / pts.length };
}

/** scale a polygon about its centroid */
export function scalePoly(pts: Pt[], k: number): Pt[] {
  const c = centroid(pts);
  return pts.map((p) => ({ x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k }));
}

/** offset a polyline sideways, mitring the joints so the result stays
 *  straight instead of zig-zagging at every bend */
export function offsetPolyline(pts: Pt[], dist: number, side: 1 | -1): Pt[] {
  const out: Pt[] = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(n - 1, i + 1)];
    let d0x = pts[i].x - prev.x;
    let d0y = pts[i].y - prev.y;
    let d1x = next.x - pts[i].x;
    let d1y = next.y - pts[i].y;
    const l0 = Math.hypot(d0x, d0y) || 1;
    const l1 = Math.hypot(d1x, d1y) || 1;
    d0x /= l0;
    d0y /= l0;
    d1x /= l1;
    d1y /= l1;
    const n0x = -d0y * side;
    const n0y = d0x * side;
    const n1x = -d1y * side;
    const n1y = d1x * side;
    const dot = Math.max(-0.999, n0x * n1x + n0y * n1y);
    const mx = n0x + n1x;
    const my = n0y + n1y;
    const k = dist / (1 + dot);
    out.push({ x: pts[i].x + mx * k, y: pts[i].y + my * k });
  }
  return out;
}

/** offset a polyline into a closed ribbon polygon of the given width */
export function ribbon(pts: Pt[], width: number): Pt[] {
  const half = width / 2;
  const left = offsetPolyline(pts, half, 1);
  const right = offsetPolyline(pts, half, -1);
  return [...left, ...right.reverse()];
}

/** resample a polyline into evenly spaced points */
export function resample(pts: Pt[], step: number): Pt[] {
  const out: Pt[] = [];
  let carry = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const seg = Math.hypot(b.x - a.x, b.y - a.y);
    let t = carry;
    while (t < seg) {
      const k = t / seg;
      out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
      t += step;
    }
    carry = t - seg;
  }
  out.push(pts[pts.length - 1]);
  return out;
}

export function polyLength(pts: Pt[]): number {
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  return total;
}

/** point at a given arc-length along a polyline */
export function pointAt(pts: Pt[], dist: number): { p: Pt; dir: Pt } {
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const seg = Math.hypot(b.x - a.x, b.y - a.y) || 1e-6;
    if (acc + seg >= dist) {
      const t = (dist - acc) / seg;
      return {
        p: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
        dir: { x: (b.x - a.x) / seg, y: (b.y - a.y) / seg },
      };
    }
    acc += seg;
  }
  const n = pts.length - 1;
  const a = pts[n - 1];
  const b = pts[n];
  return { p: b, dir: { x: b.x - a.x, y: b.y - a.y } };
}

/** format a list of points for an SVG polygon */
export function polyPoints(pts: Pt[]): string {
  let s = '';
  for (let i = 0; i < pts.length; i++) {
    s += (i ? ' ' : '') + pts[i].x.toFixed(1) + ',' + pts[i].y.toFixed(1);
  }
  return s;
}

/** a single straight segment as SVG path data */
export function seg(a: Pt, b: Pt): string {
  return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}L${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
}

/** join many segments into one path — one DOM node instead of hundreds */
export function segPath(parts: string[]): string {
  return parts.join('');
}

/** convert a polygon in PLAN space to screen space */
export function projectPoly(pts: Pt[], z = 0): Pt[] {
  return pts.map((p) => project(p.x, p.y, z));
}
