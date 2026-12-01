import { describe, expect, it } from 'vitest';
import { headingDeg, MAX_HEADING_DEG, resample, strokeProgress, strokeTime } from './swim';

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
