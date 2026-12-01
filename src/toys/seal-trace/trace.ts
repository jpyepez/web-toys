/**
 * Seal Trace's Trace logic: pure functions, no React. The finger draws a path;
 * the seal swims it afterwards. Coordinates are stage px.
 */

export type Pt = { x: number; y: number };
export type Fish = { id: number; x: number; y: number; caught: boolean };
export type Catch = { id: number; /** arc length along the route where the seal reaches the fish */ s: number };

/** The finger must get at least this far from where it started for a Trace to count. */
export const MIN_TRACE_PX = 40;
/** A drawn line is cut off at this length, so a long scribble can't make the Toy slow. */
export const MAX_TRACE_PX = 1400;
/** A drawn line keeps at most this many points. */
export const MAX_POINTS = 48;
/** A fish this close to the route is caught: generous, for small fingers. */
export const CATCH_RADIUS_PX = 64;
/** How fast the seal swims. */
export const SWIM_PX_PER_S = 520;
/** The shortest swim, so a short Trace still reads as a swim. */
export const MIN_SWIM_MS = 450;

const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

export function pathLength(pts: readonly Pt[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += dist(pts[i - 1], pts[i]);
  return total;
}

/** A Trace counts when the finger got past the threshold from where it began. A tap or a jitter does not. */
export function isTrace(pts: readonly Pt[]): boolean {
  if (pts.length < 2) return false;
  return pts.some((p) => dist(p, pts[0]) >= MIN_TRACE_PX);
}

/**
 * Caps a raw finger path in length and in points, then smooths it. The ends
 * stay put, so the line still starts and stops under the finger.
 */
export function smoothPath(raw: readonly Pt[], maxLen = MAX_TRACE_PX, maxPoints = MAX_POINTS): Pt[] {
  if (raw.length === 0) return [];
  // 1. cap the length, cutting the last segment where the cap falls
  const capped: Pt[] = [raw[0]];
  let used = 0;
  for (let i = 1; i < raw.length; i++) {
    const seg = dist(raw[i - 1], raw[i]);
    if (used + seg >= maxLen) {
      const t = seg === 0 ? 0 : (maxLen - used) / seg;
      capped.push({ x: raw[i - 1].x + (raw[i].x - raw[i - 1].x) * t, y: raw[i - 1].y + (raw[i].y - raw[i - 1].y) * t });
      break;
    }
    used += seg;
    capped.push(raw[i]);
  }
  // 2. keep at most maxPoints, evenly picked
  let pts = capped;
  if (pts.length > maxPoints) {
    pts = Array.from({ length: maxPoints }, (_, i) => capped[Math.round((i * (capped.length - 1)) / (maxPoints - 1))]);
  }
  // 3. smooth the inside with two light passes
  for (let pass = 0; pass < 2; pass++) {
    pts = pts.map((p, i) =>
      i === 0 || i === pts.length - 1
        ? p
        : { x: (pts[i - 1].x + 2 * p.x + pts[i + 1].x) / 4, y: (pts[i - 1].y + 2 * p.y + pts[i + 1].y) / 4 },
    );
  }
  return pts;
}

/** The closest point on a polyline to `p`: how far away, and how far along the line it is. */
export function closestOnPath(path: readonly Pt[], p: Pt): { dist: number; s: number } {
  let best = { dist: Infinity, s: 0 };
  let before = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1];
    const b = path[i];
    const len = dist(a, b);
    const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / (len * len)));
    const d = dist(p, { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    if (d < best.dist) best = { dist: d, s: before + len * t };
    before += len;
  }
  if (path.length === 1) best = { dist: dist(p, path[0]), s: 0 };
  return best;
}

/**
 * Plans a swim: from where the seal rests, to the drawn line and along it. Every
 * uncaught fish within the radius of the drawn line is caught, in the order the seal reaches
 * them. If none is, the route bends on to the uncaught fish nearest the line's
 * end, so every Trace that counts makes progress.
 */
export function planSwim(
  seal: Pt,
  path: readonly Pt[],
  fish: readonly Fish[],
  radius = CATCH_RADIUS_PX,
): { route: Pt[]; catches: Catch[] } {
  const route: Pt[] = [seal];
  for (const p of path) if (dist(p, route[route.length - 1]) > 0.5) route.push(p);
  // Only the drawn line catches: the seal's swim out to where the line starts doesn't.
  const lead = path.length ? dist(seal, path[0]) : 0;
  const uncaught = fish.filter((f) => !f.caught);
  const catches = uncaught
    .map((f) => ({ id: f.id, ...closestOnPath(path, f) }))
    .filter((c) => c.dist <= radius)
    .sort((a, b) => a.s - b.s)
    .map(({ id, s }) => ({ id, s: s + lead }));
  if (catches.length === 0 && uncaught.length > 0) {
    const end = route[route.length - 1];
    const nearest = uncaught.reduce((a, b) => (dist(a, end) <= dist(b, end) ? a : b));
    route.push({ x: nearest.x, y: nearest.y });
    catches.push({ id: nearest.id, s: pathLength(route) });
  }
  return { route, catches };
}

/** How long a swim along `route` takes (ms). */
export function swimMs(route: readonly Pt[]): number {
  return Math.max(MIN_SWIM_MS, (pathLength(route) / SWIM_PX_PER_S) * 1000);
}

/** Keyframe times (0–1) for each route point, by arc length. */
export function routeTimes(route: readonly Pt[]): number[] {
  const total = pathLength(route) || 1;
  let before = 0;
  return route.map((p, i) => {
    if (i > 0) before += dist(route[i - 1], p);
    return before / total;
  });
}
