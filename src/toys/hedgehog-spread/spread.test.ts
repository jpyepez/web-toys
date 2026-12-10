import { describe, expect, it } from 'vitest';
import { FEET_AT, FULL_SPREAD_WIDTHS, ONE_FINGER_OPEN_MS, hold, initial, move, press, release, stageOf, type SpreadState } from './spread';

const W = 100;
const at = (id: number, x: number, y = 0) => ({ id, x, y });
const pair = (gap = 20): SpreadState => press(press(initial, at(1, 0)), at(2, gap));

describe('spread — progress', () => {
  it('rises as two pointers move apart, in hedgehog widths', () => {
    const s = move(pair(20), at(2, 20 + W / 2), W);
    expect(s.progress).toBeCloseTo(0.5 / FULL_SPREAD_WIDTHS);
  });

  it('counts any direction', () => {
    const s = move(press(press(initial, at(1, 0, 0)), at(2, 0, 20)), at(2, 0, 20 + W / 2), W);
    expect(s.progress).toBeCloseTo(0.5);
  });

  it('adds nothing until a second pointer is down', () => {
    expect(move(press(initial, at(1, 0)), at(1, 500), W).progress).toBe(0);
  });

  it('never lowers when the pointers move together', () => {
    const wide = move(pair(20), at(2, 70), W);
    const narrow = move(wide, at(2, 25), W);
    expect(narrow.progress).toBe(wide.progress);
  });

  it('never lowers when the pointers lift, are lost, or come back', () => {
    const wide = move(pair(20), at(2, 70), W);
    const one = release(wide, 2);
    expect(one.progress).toBe(wide.progress);
    expect(release(one, 1).progress).toBe(wide.progress);
    expect(press(release(one, 1), at(3, 0)).progress).toBe(wide.progress);
  });

  it('measures a new pair from where it starts', () => {
    const s = release(move(pair(20), at(2, 45), W), 2);
    const again = move(press(s, at(3, 10)), at(3, 40), W);
    expect(again.progress).toBeCloseTo(s.progress + 0.3);
  });

  it('is capped at 100%', () => {
    expect(move(pair(20), at(2, 5000), W).progress).toBe(1);
  });

  it('ignores a third pointer', () => {
    const s = move(press(pair(20), at(3, 400)), at(3, 900), W);
    expect(s.progress).toBe(0);
    expect(s.pointers.map((p) => p.id)).toEqual([1, 2]);
  });
});

describe('spread — one finger', () => {
  it('rises with time at the slower rate', () => {
    const one = hold(press(initial, at(1, 0)), 1000);
    expect(one.progress).toBeCloseTo(1000 / ONE_FINGER_OPEN_MS);
  });

  it('opens in about 2.5 times the time a calm Spread takes', () => {
    // a calm Spread opens a hedgehog in ~2.4 s
    expect(ONE_FINGER_OPEN_MS / 2400).toBeCloseTo(2.5);
  });

  it('adds nothing with no finger or two', () => {
    expect(hold(initial, 1000).progress).toBe(0);
    expect(hold(pair(), 1000).progress).toBe(0);
  });

  it('is capped at 100% and never lowers', () => {
    const s = hold(press(initial, at(1, 0)), 10 * ONE_FINGER_OPEN_MS);
    expect(s.progress).toBe(1);
    expect(release(s, 1).progress).toBe(1);
  });
});

describe('spread — stage', () => {
  it('follows from progress: curled, nose, feet, open', () => {
    expect(stageOf(0)).toBe('curled');
    expect(stageOf(0.01)).toBe('nose');
    expect(stageOf(FEET_AT - 0.01)).toBe('nose');
    expect(stageOf(FEET_AT)).toBe('feet');
    expect(stageOf(0.99)).toBe('feet');
    expect(stageOf(1)).toBe('open');
  });
});
