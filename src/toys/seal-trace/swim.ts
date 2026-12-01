/**
 * How the seal moves along a swim: pure functions, no React. The route is always the
 * drawn line; this only shapes the rhythm (stroke and glide) and the heading.
 */
import type { Pt } from './trace';

/** One flipper stroke lasts about this long (ms); a swim is a whole number of strokes. */
export const STROKE_MS = 650;
/** How strongly speed surges within a stroke (0 = constant speed; must stay below 1). */
export const SURGE = 0.6;
/** The body never turns further than this from level, so it never swims upside down. */
export const MAX_HEADING_DEG = 75;
/** The last swim ends with a hop back onto the floe (ms). */
export const HOP_MS = 450;
/** Resampling step along the route (px), so the surge shows within a long straight line. */
const STEP_PX = 24;

export const strokesFor = (ms: number) => Math.max(1, Math.round(ms / STROKE_MS));

/** Share of the route covered at time share `t` (0–1): a surge then a glide, per stroke. */
export function strokeProgress(t: number, strokes: number, amp = SURGE): number {
  return t + (amp * Math.sin(2 * Math.PI * strokes * t)) / (2 * Math.PI * strokes);
}

/** The time share at which the seal has covered route share `f`: the inverse of `strokeProgress`. */
export function strokeTime(f: number, strokes: number, amp = SURGE): number {
  if (f <= 0) return 0;
  if (f >= 1) return 1;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 30; i++) {
    const mid = (lo + hi) / 2;
    if (strokeProgress(mid, strokes, amp) < f) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** The route with extra points so no segment is longer than `step`. */
export function resample(route: readonly Pt[], step = STEP_PX): Pt[] {
  const out: Pt[] = route.length ? [route[0]] : [];
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1];
    const b = route[i];
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step));
    for (let k = 1; k <= n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n });
  }
  return out;
}

/**
 * A stretch only turns the seal round when it moves sideways by at least this much (px).
 * Near-vertical stretches keep the facing it had, so a wobbly up-or-down line doesn't
 * make it flicker left and right.
 */
export const TURN_DX_PX = 6;

/**
 * Which way the seal faces (1 right, -1 left) at each route point: the way the stretch
 * ahead goes sideways, so it turns round when the route does. `from` is the facing it
 * starts the swim with, kept until a stretch clearly goes one way.
 */
export function routeFacings(route: readonly Pt[], from: number): number[] {
  const out: number[] = [];
  let face = from;
  for (let i = 0; i < route.length; i++) {
    const next = route[Math.min(i + 1, route.length - 1)];
    const dx = next.x - route[i].x;
    if (Math.abs(dx) >= TURN_DX_PX) face = dx < 0 ? -1 : 1;
    out.push(face);
  }
  // The last point has no stretch ahead: it keeps the facing it arrived with.
  if (out.length > 1) out[out.length - 1] = out[out.length - 2];
  return out;
}

/**
 * Body rotation (deg) for travelling from `a` to `b`, given which way the seal faces
 * (1 right, -1 left). The angle is in the seal's own mirrored frame, so it must be
 * applied inside the left/right mirror: then a positive angle always dips the nose.
 */
export function headingDeg(a: Pt, b: Pt, facing: number): number {
  const dx = (b.x - a.x) * facing;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return 0;
  const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
  return Math.max(-MAX_HEADING_DEG, Math.min(MAX_HEADING_DEG, deg));
}

/**
 * Rotation at each route point: the heading of the stretch ahead, in the facing the seal
 * has there (one per point, from `routeFacings`), eased with its neighbours.
 */
export function routeHeadings(route: readonly Pt[], facings: readonly number[]): number[] {
  if (route.length < 2) return route.map(() => 0);
  const seg = route.slice(1).map((p, i) => headingDeg(route[i], p, facings[i]));
  const at = route.map((_, i) => seg[Math.min(i, seg.length - 1)]);
  return at.map((h, i) => (at[Math.max(0, i - 1)] + 2 * h + at[Math.min(at.length - 1, i + 1)]) / 4);
}

/** The swim's overall heading: start to end. */
export function netHeadingDeg(route: readonly Pt[], facing: number): number {
  return route.length < 2 ? 0 : headingDeg(route[0], route[route.length - 1], facing);
}

