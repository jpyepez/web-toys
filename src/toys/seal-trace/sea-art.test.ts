import { describe, expect, it } from 'vitest';
import { lineViolations } from '../../shell/art/rules';
import { line as houseLine } from '../../shell/art/house';
import { buildSea, check, MARK_MAX, SCENERY_CONTOUR_RATIO, sceneryContour } from './sea-scene';
import { SEA, SEA_SEED } from './sea-config';
import { sealPx, stageWidth } from './sea';

/**
 * The sea's shape rules, as assertions rather than prose, evaluated at every frame the
 * Toy ships into. A phone is ~3.8 seals wide and a 16:10 desktop ~10, so sizes legal on
 * one silently change class on the other — this file is what catches that.
 */
const FRAMES: Array<[string, number, number]> = [
  ['phone 9:19.5', 390, 844],
  ['small phone', 320, 568],
  ['large phone', 430, 932],
  ['square', 600, 600],
  ['tablet portrait', 820, 1180],
  ['desktop 16:10', 1440, 900],
  ['laptop 1280x800', 1280, 800],
  // the Card builds a square sea and shows its lower part (see Preview.tsx)
  ['Card', 500, 500],
];

describe('Seal Trace — the sea scene', () => {
  it('passes its own shape-class rules at every shipped frame', () => {
    for (const [name, w, h] of FRAMES) expect(check(buildSea(SEA, w, h, SEA_SEED), SEA), name).toEqual([]);
  });

  it('rests the seal on the shelf: the shelf edge is above the seal at every frame', () => {
    for (const [name, w, h] of FRAMES) {
      const art = buildSea(SEA, w, h, SEA_SEED);
      const shelf = art.ice.find((s) => s.name === 'shelf')!;
      const under = shelf.edge.filter(([x]) => Math.abs(x - art.home[0]) < art.sw / 2);
      for (const [, y] of under) expect(y, name).toBeLessThan(art.home[1]);
    }
  });

  it('keeps open water around every fish: no ice reaches one', () => {
    for (const [name, w, h] of FRAMES) {
      const art = buildSea(SEA, w, h, SEA_SEED);
      for (const s of art.ice) {
        for (const [x, y] of s.edge) {
          for (const [fx, fy] of art.fish) expect(Math.hypot(fx - x, fy - y), `${name} ${s.name}`).toBeGreaterThan(art.fishR);
        }
      }
    }
  });

  it('crops every ice mass by the frame: no loose floe', () => {
    for (const [name, w, h] of FRAMES) {
      const art = buildSea(SEA, w, h, SEA_SEED);
      for (const s of art.ice) {
        const xs = s.edge.map((p) => p[0]);
        const ys = s.edge.map((p) => p[1]);
        const cropped = Math.min(...xs) < 0 || Math.max(...xs) > 100 || Math.min(...ys) < 0 || Math.max(...ys) > art.frame.h;
        expect(cropped, `${name} ${s.name}`).toBe(true);
      }
    }
  });

  it('gives a wide screen ice beside the water, and a phone none', () => {
    const names = (w: number, h: number) => buildSea(SEA, w, h, SEA_SEED).ice.map((s) => s.name).sort();
    expect(names(390, 844)).toEqual(['floe', 'shelf']);
    expect(names(1440, 900)).toEqual(['floe', 'left', 'right', 'shelf']);
  });

  it('keeps marks under 1/8 of a seal', () => {
    for (const [name, w, h] of FRAMES) {
      const art = buildSea(SEA, w, h, SEA_SEED);
      for (const s of art.slush) expect((s.r * 2) / art.sw, name).toBeLessThanOrEqual(MARK_MAX);
    }
  });

  it('is the same picture every time for the same size', () => {
    expect(JSON.stringify(buildSea(SEA, 390, 844, SEA_SEED))).toBe(JSON.stringify(buildSea(SEA, 390, 844, SEA_SEED)));
  });
});

describe('Seal Trace — line weights in rendered pixels', () => {
  it('holds every ice contour to half the seal’s, at every viewport width', () => {
    for (const w of [320, 360, 390, 430, 540, 820, 1280, 1440]) {
      const seal = (houseLine.contour * sealPx(stageWidth(w))) / 100;
      const ice = (sceneryContour((sealPx(stageWidth(w)) / w) * 100) * w) / 100;
      expect(lineViolations(seal, { ice }, SCENERY_CONTOUR_RATIO + 1e-9), `width ${w}`).toEqual([]);
    }
  });
});
