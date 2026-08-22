import type { WorldConfig } from "@/lib/types";

/* =========================================================================
 *  Deterministic procedural terrain shared by the data layer and the
 *  Three.js renderer so plot elevations always match the mesh.
 * ========================================================================= */

export const WORLD_SIZE = 200; // metres (square)

/** Mulberry32 — tiny deterministic PRNG */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x: number, y: number, seed: number) {
  const h = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

function smoothstep(t: number) {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, y: number, seed: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = smoothstep(xf);
  const v = smoothstep(yf);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export function fbm(x: number, y: number, seed: number, octaves = 4) {
  let value = 0;
  let amp = 0.5;
  let freq = 1;
  for (let i = 0; i < octaves; i++) {
    value += amp * valueNoise(x * freq, y * freq, seed + i * 17);
    freq *= 2.03;
    amp *= 0.5;
  }
  return value;
}

/* ---------------- Catmull-Rom polyline helpers ---------------- */

export function splinePoints(
  control: [number, number][],
  segments = 12,
): [number, number][] {
  if (control.length < 2) return control;
  const pts: [number, number][] = [];
  const p = (i: number) => control[Math.max(0, Math.min(control.length - 1, i))];
  for (let i = 0; i < control.length - 1; i++) {
    const p0 = p(i - 1);
    const p1 = p(i);
    const p2 = p(i + 1);
    const p3 = p(i + 2);
    for (let s = 0; s < segments; s++) {
      const t = s / segments;
      const t2 = t * t;
      const t3 = t2 * t;
      const x =
        0.5 *
        (2 * p1[0] +
          (-p0[0] + p2[0]) * t +
          (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 +
          (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3);
      const y =
        0.5 *
        (2 * p1[1] +
          (-p0[1] + p2[1]) * t +
          (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 +
          (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3);
      pts.push([x, y]);
    }
  }
  pts.push(control[control.length - 1]);
  return pts;
}

export function distanceToPolyline(
  x: number,
  z: number,
  poly: [number, number][],
) {
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < poly.length - 1; i++) {
    const [ax, az] = poly[i];
    const [bx, bz] = poly[i + 1];
    const dx = bx - ax;
    const dz = bz - az;
    const len2 = dx * dx + dz * dz || 1;
    let t = ((x - ax) * dx + (z - az) * dz) / len2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = ax + t * dx;
    const pz = az + t * dz;
    const d = Math.hypot(x - px, z - pz);
    if (d < best) best = d;
  }
  return best;
}

/* ---------------- Height field ---------------- */

const riverCache = new WeakMap<WorldConfig, [number, number][]>();
const roadCache = new WeakMap<WorldConfig, [number, number][][]>();

const streamCache = new WeakMap<WorldConfig, [number, number][][]>();

export function riverPath(cfg: WorldConfig) {
  let p = riverCache.get(cfg);
  if (!p) {
    p = splinePoints(cfg.river, 16);
    riverCache.set(cfg, p);
  }
  return p;
}

export function streamPaths(cfg: WorldConfig) {
  let p = streamCache.get(cfg);
  if (!p) {
    p = (cfg.streams ?? []).map((s) => splinePoints(s, 14));
    streamCache.set(cfg, p);
  }
  return p;
}

export function roadPaths(cfg: WorldConfig) {
  let p = roadCache.get(cfg);
  if (!p) {
    p = cfg.roads.map((r) => splinePoints(r, 12));
    roadCache.set(cfg, p);
  }
  return p;
}

export const RIVER_WIDTH = 9.6;
export const RIVER_DEPTH = 2.8;
export const STREAM_WIDTH = 2.6;
export const STREAM_DEPTH = 1.15;
export const POND_DEPTH = 2.6;
export const ROAD_WIDTH = 4.6;

export function distanceToWater(x: number, z: number, cfg: WorldConfig) {
  let best = distanceToPolyline(x, z, riverPath(cfg));
  for (const stream of streamPaths(cfg)) {
    best = Math.min(best, distanceToPolyline(x, z, stream));
  }
  for (const pond of cfg.ponds ?? []) {
    best = Math.min(best, Math.hypot(x - pond.x, z - pond.z) - pond.r);
  }
  return best;
}

/** Elevation of the ground at scene coordinates (x, z), in metres. */
export function terrainHeight(x: number, z: number, cfg: WorldConfig): number {
  const s = cfg.seed;
  // rolling base
  let h =
    (fbm(x * 0.012, z * 0.012, s, 4) - 0.5) * cfg.amplitude * 2 +
    (fbm(x * 0.045, z * 0.045, s + 9, 3) - 0.5) * cfg.amplitude * 0.35;

  // mountains at the edges
  for (const m of cfg.mountains) {
    const d = Math.hypot(x - m.x, z - m.z);
    if (d < m.r) {
      const t = 1 - d / m.r;
      const ridge = 0.85 + 0.3 * fbm(x * 0.06, z * 0.06, s + 31, 3);
      h += m.h * t * t * (3 - 2 * t) * 0.5 * ridge;
    }
  }

  // carve main river valley
  const rd = distanceToPolyline(x, z, riverPath(cfg));
  const bank = RIVER_WIDTH * 2.8;
  if (rd < bank) {
    const t = 1 - rd / bank;
    h -= RIVER_DEPTH * t * t * (3 - 2 * t);
  }

  // carve tributary streams
  for (const stream of streamPaths(cfg)) {
    const d = distanceToPolyline(x, z, stream);
    const sw = STREAM_WIDTH * 2.4;
    if (d < sw) {
      const t = 1 - d / sw;
      h -= STREAM_DEPTH * t * t * (3 - 2 * t);
    }
  }

  // carve ponds / forest pools
  for (const pond of cfg.ponds ?? []) {
    const d = Math.hypot(x - pond.x, z - pond.z);
    const rim = pond.r * 1.35;
    if (d < rim) {
      const t = 1 - d / rim;
      h -= POND_DEPTH * t * t * (3 - 2 * t);
    }
  }

  // flatten roads slightly
  for (const road of roadPaths(cfg)) {
    const d = distanceToPolyline(x, z, road);
    if (d < ROAD_WIDTH * 1.6) {
      const t = 1 - d / (ROAD_WIDTH * 1.6);
      h *= 1 - 0.35 * t;
    }
  }

  return h;
}

/** Constant fallback used for lighting / fog. Prefer waterSurfaceAt. */
export function waterLevel(cfg: WorldConfig) {
  return -RIVER_DEPTH * 0.5 + cfg.amplitude * -0.12;
}

/** Water surface sits just above the carved riverbed. */
export function waterSurfaceAt(x: number, z: number, cfg: WorldConfig) {
  return terrainHeight(x, z, cfg) + 0.28;
}

/** Is this spot suitable for scattering vegetation? */
export function isPlantable(
  x: number,
  z: number,
  cfg: WorldConfig,
  keepOut: { x: number; z: number; r: number }[],
) {
  if (distanceToPolyline(x, z, riverPath(cfg)) < RIVER_WIDTH * 1.35) return false;
  for (const stream of streamPaths(cfg)) {
    if (distanceToPolyline(x, z, stream) < STREAM_WIDTH * 1.5) return false;
  }
  for (const pond of cfg.ponds ?? []) {
    if (Math.hypot(x - pond.x, z - pond.z) < pond.r + 2.2) return false;
  }
  for (const road of roadPaths(cfg)) {
    if (distanceToPolyline(x, z, road) < ROAD_WIDTH * 1.4) return false;
  }
  for (const k of keepOut) {
    if (Math.hypot(x - k.x, z - k.z) < k.r) return false;
  }
  return true;
}

/* ---------------- Geo helpers ---------------- */

/** Convert scene metres to lat/lng around a camp origin. */
export function sceneToGeo(
  x: number,
  z: number,
  originLat: number,
  originLng: number,
): [number, number] {
  const lat = originLat - z / 111_320;
  const lng = originLng + x / (111_320 * Math.cos((originLat * Math.PI) / 180));
  return [lng, lat];
}
