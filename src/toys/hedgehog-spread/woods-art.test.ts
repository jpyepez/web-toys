import { describe, expect, it } from 'vitest';
import { lineViolations } from '../../shell/art/rules';
import { line as houseLine } from '../../shell/art/house';
import { mulberry32 } from '../../shell/art/rng';
import { boxOf, drawLayout, hedgehogWidth, placeHedgehogs } from './layout';
import { buildWoods, check, MARK_MAX, SCENERY_CONTOUR_RATIO, sceneryContour } from './woods-scene';
import { WOODS, WOODS_SEED } from './woods-config';
import { CARD_PX, CARD_SHOWN, cardScene } from './Preview';

/**
 * The woods' shape rules, as assertions rather than prose, evaluated at every
 * frame the Toy ships into. A phone is ~3 hedgehogs wide and a 16:10 desktop
 * ~8.5, so sizes legal on one silently change class on the other: this file is
 * what catches that.
 */
const FRAMES: Array<[string, number, number]> = [
  ['phone 9:19.5', 390, 844],
  ['small phone', 320, 568],
  ['large phone', 430, 932],
  ['phone landscape', 844, 390],
  ['square', 600, 600],
  ['tablet portrait', 820, 1180],
  ['desktop 16:10', 1440, 900],
  ['laptop 1280x800', 1280, 800],
  ['Card', CARD_PX.w, CARD_PX.h],
];

describe('Hedgehog Spread: the woods scene', () => {
  it('passes its own shape-class rules at every shipped frame', () => {
    for (const [name, w, h] of FRAMES) expect(check(buildWoods(WOODS, w, h, WOODS_SEED)), name).toEqual([]);
  });

  it('keeps every hedgehog below the drawn rim of the floor, for every layout', () => {
    const draws = Array.from({ length: 200 }, (_, i) => drawLayout(mulberry32(500 + i)));
    for (const [name, w, h] of FRAMES) {
      const art = buildWoods(WOODS, w, h, WOODS_SEED);
      const k = 100 / w;
      // the lowest point of the rim on screen, in px up from the bottom
      const rimLowPx = (art.frame.h - Math.max(...art.rim.filter(([x]) => x >= 0 && x <= 100).map(([, y]) => y))) / k;
      for (const draw of draws) {
        const layout = placeHedgehogs(draw, { w, h });
        for (const spot of layout.spots) expect(boxOf(spot, layout.width).top, name).toBeLessThanOrEqual(rimLowPx + 1e-6);
      }
    }
  });

  it('sizes the scene by the hedgehog the layout places', () => {
    for (const [name, w, h] of FRAMES) expect(buildWoods(WOODS, w, h, WOODS_SEED).hw, name).toBeCloseTo((hedgehogWidth({ w, h }) * 100) / w, 9);
  });

  it('crops every trunk by the top of the frame and sinks it behind the floor', () => {
    for (const [name, w, h] of FRAMES) {
      const art = buildWoods(WOODS, w, h, WOODS_SEED);
      for (const t of art.trunks) {
        const ys = t.pts.map((p) => p[1]);
        expect(Math.min(...ys), name).toBeLessThan(0);
        expect(Math.max(...ys), name).toBeGreaterThan(art.groundTop);
      }
    }
  });

  it('gives a wide screen more trunks, never wider ones', () => {
    const phone = buildWoods(WOODS, 390, 844, WOODS_SEED);
    const desk = buildWoods(WOODS, 1440, 900, WOODS_SEED);
    expect(desk.trunks.length).toBeGreaterThan(phone.trunks.length);
    const widest = (a: typeof phone) => Math.max(...a.trunks.map((t) => t.width / a.hw));
    expect(widest(desk)).toBeLessThanOrEqual(WOODS.trunkWidth * (1 + WOODS.trunkVary / 2) + 1e-9);
    expect(widest(phone)).toBeLessThanOrEqual(WOODS.trunkWidth * (1 + WOODS.trunkVary / 2) + 1e-9);
  });

  it('keeps every leaf under 1/8 of a hedgehog, and puts a scatter of them on the floor', () => {
    for (const [name, w, h] of FRAMES) {
      const art = buildWoods(WOODS, w, h, WOODS_SEED);
      expect(art.leaves.length, name).toBeGreaterThan(10);
      for (const l of art.leaves) expect(l.len / art.hw, name).toBeLessThanOrEqual(MARK_MAX + 1e-9);
    }
  });

  it('stands the Card’s hedgehogs inside its window, below the rim, apart', () => {
    const { art, boxes } = cardScene();
    for (const b of boxes) {
      expect(b.top).toBeGreaterThanOrEqual(art.rimFloor);
      expect(b.top + b.size).toBeLessThanOrEqual(CARD_SHOWN);
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.left + b.size).toBeLessThanOrEqual(100);
    }
    expect(boxes[0].left + boxes[0].size).toBeLessThanOrEqual(boxes[1].left);
  });

  it('is the same picture every time for the same size', () => {
    expect(JSON.stringify(buildWoods(WOODS, 390, 844, WOODS_SEED))).toBe(JSON.stringify(buildWoods(WOODS, 390, 844, WOODS_SEED)));
  });
});

describe('Hedgehog Spread: woods line weights in rendered pixels', () => {
  it('holds every scenery contour to half the hedgehog’s, at every viewport', () => {
    for (const [name, w, h] of FRAMES) {
      const hwPx = hedgehogWidth({ w, h });
      const hedgehog = (houseLine.contour * hwPx) / 100;
      const scenery = (sceneryContour((hwPx / w) * 100) * w) / 100;
      expect(lineViolations(hedgehog, { scenery }, SCENERY_CONTOUR_RATIO + 1e-9), name).toEqual([]);
    }
  });
});
