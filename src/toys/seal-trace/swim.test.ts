import { describe, expect, it } from 'vitest';
import { headingDeg, MAX_HEADING_DEG, resample, routeFacings, routeHeadings, strokeProgress, strokeTime, TURN_DX_PX } from './swim';

describe('swim rhythm', () => {
  it('starts and ends on the same marks as a steady swim, and only moves forward', () => {
    expect(strokeProgress(0, 3)).toBeCloseTo(0);
    expect(strokeProgress(1, 3)).toBeCloseTo(1);
    let prev = -1;
    for (let i = 0; i <= 100; i++) {
      const p = strokeProgress(i / 100, 3);
      expect(p).toBeGreaterThan(prev);
      prev = p;
    }
  });
  it('strokeTime inverts strokeProgress', () => {
    expect(strokeProgress(strokeTime(0.37, 2), 2)).toBeCloseTo(0.37, 5);
  });
});

describe('heading', () => {
  const o = { x: 0, y: 0 };
  it('is level to the right and to the left (the flip handles the side)', () => {
    expect(headingDeg(o, { x: 10, y: 0 }, 1)).toBe(0);
    expect(headingDeg(o, { x: -10, y: 0 }, -1)).toBe(0);
  });
  it('tilts up and down, and is capped', () => {
    expect(headingDeg(o, { x: 10, y: -10 }, 1)).toBeCloseTo(-45);
    expect(headingDeg(o, { x: 0, y: -10 }, 1)).toBe(-MAX_HEADING_DEG);
    expect(headingDeg(o, { x: -10, y: 10 }, -1)).toBeCloseTo(45);
  });
});

describe('resample', () => {
  it('keeps the ends and splits long segments', () => {
    const r = resample([o2(0), o2(100)], 25);
    expect(r).toHaveLength(5);
    expect(r[4]).toEqual(o2(100));
  });
});
function o2(x: number) {
  return { x, y: 0 };
}

describe('facing', () => {
  const pts = (...xy: Array<[number, number]>) => xy.map(([x, y]) => ({ x, y }));

  it('turns round where the route does: out to the right, then back along a line to the left', () => {
    // from the floe out right to where the line starts, then left along the line
    const route = pts([0, 0], [24, -10], [48, -20], [24, -20], [0, -20], [-24, -20]);
    expect(routeFacings(route, 1)).toEqual([1, 1, -1, -1, -1, -1]);
  });

  it('never faces away from where it is going on a stretch that clearly goes sideways', () => {
    const route = pts([0, 0], [-30, 5], [-60, 0], [-20, -10], [30, -20], [80, -20]);
    const facings = routeFacings(route, 1);
    for (let i = 0; i < route.length - 1; i++) {
      const dx = route[i + 1].x - route[i].x;
      if (Math.abs(dx) >= TURN_DX_PX) expect(facings[i]).toBe(Math.sign(dx));
    }
  });

  it('keeps its facing on a near-vertical wobble, so it does not flicker', () => {
    const route = pts([0, 0], [2, -24], [-2, -48], [3, -72], [-1, -96]);
    expect(routeFacings(route, -1)).toEqual([-1, -1, -1, -1, -1]);
  });

  it('tilts in its own facing: swimming down-left dips the nose like swimming down-right', () => {
    const downRight = routeHeadings(pts([0, 0], [20, 20], [40, 40]), [1, 1, 1]);
    const downLeft = routeHeadings(pts([0, 0], [-20, 20], [-40, 40]), [-1, -1, -1]);
    expect(downRight[0]).toBeCloseTo(45);
    expect(downLeft).toEqual(downRight);
  });
});
