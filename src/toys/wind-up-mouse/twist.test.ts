import { describe, expect, it } from 'vitest';
import { DEAD_ZONE, GOAL_TURNS, ONE_FINGER_SLOWDOWN, initial, move, press, progressOf, release, type Point, type TwistState } from './twist';

const C: Point = { x: 0, y: 0 };
const at = (id: number, deg: number, r = 40) => ({ id, x: r * Math.cos((deg * Math.PI) / 180), y: r * Math.sin((deg * Math.PI) / 180) });

/** Two fingers on opposite sides, turned `deg` (in 15° steps), at distance `r`. */
function pair(deg: number, r = 40, from: TwistState = initial): TwistState {
  let s = press(press(from, at(1, 0, r), C), at(2, 180, r), C);
  const steps = Math.ceil(Math.abs(deg) / 15);
  for (let k = 1; k <= steps; k++) {
    const a = (deg * k) / steps;
    s = move(s, at(1, a, r), C);
    s = move(s, at(2, 180 + a, r), C);
  }
  return s;
}

describe('twist rules', () => {
  it('winds with the angle turned, in either direction', () => {
    expect(pair(90).turns).toBeCloseTo(0.25, 2);
    expect(pair(-90).turns).toBeCloseTo(0.25, 2);
    expect(pair(360).turns).toBeCloseTo(1, 2);
    expect(progressOf(pair(360 * 1.5))).toBeCloseTo(0.5, 2);
  });

  it('adds nothing for a tap, a tiny turn, or a Spread', () => {
    expect(pair(0).turns).toBe(0);
    expect(pair(1).turns).toBe(0);
    let s = press(press(initial, at(1, 0, 40), C), at(2, 180, 40), C);
    for (const r of [60, 120, 200, 20, 10]) {
      s = move(s, at(1, 0, r), C);
      s = move(s, at(2, 180, r), C);
    }
    expect(s.turns).toBe(0);
  });

  it('counts a slow turn made of many tiny moves', () => {
    let s = press(press(initial, at(1, 0), C), at(2, 180), C);
    for (let a = 1; a <= 90; a++) {
      s = move(s, at(1, a), C);
      s = move(s, at(2, 180 + a), C);
    }
    expect(s.turns).toBeCloseTo(0.25, 1);
    expect(DEAD_ZONE).toBeGreaterThan(0);
  });

  it('never goes down: turning back, lifting, a third finger and a lost pointer', () => {
    const wound = pair(180);
    const back = move(move(wound, at(1, 0), C), at(2, 180), C);
    expect(back.turns).toBeGreaterThanOrEqual(wound.turns);
    const lifted = release(release(wound, 1, C), 2, C);
    expect(lifted.turns).toBe(wound.turns);
    expect(lifted.pointers).toHaveLength(0);
    const third = move(press(wound, at(3, 10), C), at(3, 200), C);
    expect(third.turns).toBe(wound.turns);
    expect(third.pointers).toHaveLength(2);
    expect(release(wound, 99, C)).toBe(wound);
  });

  it('winds one finger about 2.5 times slower than two', () => {
    let s = press(initial, at(1, 0), C);
    for (let a = 15; a <= 360; a += 15) s = move(s, at(1, a), C);
    expect(s.turns).toBeCloseTo(1 / ONE_FINGER_SLOWDOWN, 2);
  });

  it('carries on from where the fingers land after a lift', () => {
    const s = pair(90, 40, release(release(pair(90), 1, C), 2, C));
    expect(s.turns).toBeCloseTo(0.5, 2);
  });

  it('has a Goal of three turns', () => {
    expect(GOAL_TURNS).toBe(3);
    expect(progressOf(pair(360 * 4))).toBe(1);
  });
});
