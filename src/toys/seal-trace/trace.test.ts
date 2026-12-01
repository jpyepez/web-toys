import { describe, expect, it } from 'vitest';
import {
  CATCH_RADIUS_PX,
  MAX_POINTS,
  MAX_TRACE_PX,
  MIN_TRACE_PX,
  closestOnPath,
  isTrace,
  pathLength,
  planSwim,
  routeTimes,
  smoothPath,
  type Fish,
  type Pt,
} from './trace';

const line = (x0: number, y0: number, x1: number, y1: number, n = 10): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * i) / n }));

describe('Seal Trace — the Trace path', () => {
  it('smooths a jittery line: the ends stay and the wobble shrinks', () => {
    const raw = Array.from({ length: 20 }, (_, i) => ({ x: i * 10, y: i % 2 ? 12 : -12 }));
    const out = smoothPath(raw);
    expect(out[0]).toEqual(raw[0]);
    expect(out[out.length - 1]).toEqual(raw[raw.length - 1]);
    expect(Math.abs(out[5].y)).toBeLessThan(12);
  });

  it('caps a long scribble in length and in points', () => {
    const raw = Array.from({ length: 2000 }, (_, i) => ({ x: (i % 2) * 300, y: i }));
    const out = smoothPath(raw);
    expect(out.length).toBeLessThanOrEqual(MAX_POINTS);
    expect(pathLength(out)).toBeLessThanOrEqual(MAX_TRACE_PX + 1);
  });

  it('does not count a tap or a tiny Trace', () => {
    expect(isTrace([{ x: 5, y: 5 }])).toBe(false);
    expect(isTrace(line(0, 0, MIN_TRACE_PX - 5, 0))).toBe(false);
  });

  it('counts a Trace past the threshold', () => {
    expect(isTrace(line(0, 0, MIN_TRACE_PX + 5, 0))).toBe(true);
  });

  it('measures the closest point on a line, and how far along it is', () => {
    expect(closestOnPath(line(0, 0, 100, 0), { x: 50, y: 30 })).toEqual({ dist: 30, s: 50 });
  });

  it('gives route keyframe times from 0 to 1', () => {
    const t = routeTimes(line(0, 0, 100, 0, 4));
    expect(t[0]).toBe(0);
    expect(t[t.length - 1]).toBe(1);
  });
});

describe('Seal Trace — planning a swim', () => {
  const seal = { x: 0, y: 0 };
  const fish: Fish[] = [
    { id: 0, x: 100, y: 20, caught: false },
    { id: 1, x: 300, y: -10, caught: false },
    { id: 2, x: 200, y: 400, caught: false },
    { id: 3, x: 400, y: 400, caught: true },
  ];

  it('catches the uncaught fish near the path, in the order the seal reaches them', () => {
    const { catches } = planSwim(seal, line(0, 0, 400, 0), fish);
    expect(catches.map((c) => c.id)).toEqual([0, 1]);
    expect(catches[0].s).toBeLessThan(catches[1].s);
  });

  it('never catches a fish outside the radius, or one already caught', () => {
    // fish 9 sits on the line, fish 8 is ~283px off it, fish 3 is on it but already caught
    const near = { id: 9, x: 200, y: 200, caught: false };
    const off = { id: 8, x: 0, y: 400, caught: false };
    const { catches } = planSwim(seal, line(0, 0, 400, 400), [near, off, ...fish.slice(3)], 10);
    expect(catches.map((c) => c.id)).toEqual([9]);
  });

  it('a path that catches nothing is just a swim along the line: no catch, no detour', () => {
    const path = line(0, 0, 0, -200);
    const far = fish.filter((f) => !f.caught).every((f) => closestOnPath(path, f).dist > CATCH_RADIUS_PX);
    expect(far).toBe(true);
    const { route, catches } = planSwim(seal, path, fish);
    expect(catches).toHaveLength(0);
    expect(route[route.length - 1]).toEqual(path[path.length - 1]);
  });

  it('always ends the route where the drawn line ends, never at a fish off the line', () => {
    for (let i = 0; i < 20; i++) {
      const path = line(i * 13, -i * 40, i * 29, 700 - i * 31);
      const { route } = planSwim(seal, path, fish);
      expect(route[route.length - 1]).toEqual(path[path.length - 1]);
    }
  });
});
