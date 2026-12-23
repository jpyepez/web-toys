import { describe, expect, it } from 'vitest';
import { lineViolations } from '../../shell/art/rules';
import { hex } from '../../shell/art/oklch';
import { FEET_Y, KEY_AT, KEY_HIT, KEY_REACH, MOUSE_BOX, mouseWidth } from './anchors';
import { scenePalette, source } from './palette';
import { CARD_PX, CARD_WINDOW, cardScene } from './Preview';
import { FACING, FACING_TIMES, SCAMPER_TIMES, SCAMPER_X } from './scamper';
import { SHELF, SHELF_SEED } from './shelf-config';
import { buildShelf, check, MOUSE_CONTOUR, SCENERY_CONTOUR_RATIO, sceneryContour } from './shelf-scene';

/**
 * The shelf's shape rules, evaluated at every frame the Toy ships into. A phone is
 * ~1.4 mice wide and a 16:10 desktop ~3.8, so a size legal on one can change class
 * on the other: this file is what catches that.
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

describe('Wind-up Mouse: the shelf scene', () => {
  it('passes its own shape-class rules at every shipped frame', () => {
    for (const [name, w, h] of FRAMES) expect(check(buildShelf(SHELF, w, h, SHELF_SEED)), name).toEqual([]);
  });

  it('reports a scene that breaks them', () => {
    const wide = buildShelf({ ...SHELF, curtainTop: 0.9, rimBack: -0.2 }, 390, 844, SHELF_SEED);
    expect(check(wide)).toEqual(expect.arrayContaining(['the curtain is a wall', 'the mouse stands behind the shelf’s far edge']));
  });

  it('fits the whole mouse, with its key at any angle, inside every frame', () => {
    for (const [name, w, h] of FRAMES) {
      const { frame, feetY, mw } = buildShelf(SHELF, w, h, SHELF_SEED);
      const scale = mw / MOUSE_BOX.w;
      expect(mw, name).toBeLessThanOrEqual(frame.w);
      expect(feetY - (FEET_Y - KEY_AT.y + KEY_REACH) * scale, name).toBeGreaterThan(0);
      expect(mw, name).toBeCloseTo((mouseWidth({ w, h }) * 100) / w, 9);
    }
  });

  it('is the same picture every time for the same size', () => {
    expect(JSON.stringify(buildShelf(SHELF, 390, 844, SHELF_SEED))).toBe(JSON.stringify(buildShelf(SHELF, 390, 844, SHELF_SEED)));
  });

  it('holds every scenery contour to half the mouse’s, at every viewport', () => {
    for (const [name, w, h] of FRAMES) {
      const px = mouseWidth({ w, h });
      const scenery = (sceneryContour((px / w) * 100) * w) / 100;
      expect(lineViolations((MOUSE_CONTOUR / MOUSE_BOX.w) * px, { scenery }, SCENERY_CONTOUR_RATIO), name).toEqual([]);
    }
  });

  it('lists every scene colour as corridor or object, so the house rules see all of them', () => {
    const ruled = new Set([...source.corridor, ...source.objects].map(hex));
    for (const [token, value] of Object.entries(scenePalette)) expect(ruled.has(value), token).toBe(true);
  });

  it('shows the whole mouse in the Card’s window', () => {
    const { art, scale, left, top } = cardScene();
    expect(left).toBeGreaterThanOrEqual(0);
    expect(left + art.mw).toBeLessThanOrEqual(100);
    expect(top + (KEY_AT.y - KEY_REACH) * scale).toBeGreaterThanOrEqual(CARD_WINDOW.top);
    expect(art.feetY).toBeLessThanOrEqual(CARD_WINDOW.top + CARD_WINDOW.h);
  });
});

describe('Wind-up Mouse: the key’s hit area', () => {
  it('covers the drawn key at any angle, with room to spare', () => {
    expect((KEY_HIT * MOUSE_BOX.w) / 2).toBeGreaterThan(KEY_REACH);
  });
});

describe('Wind-up Mouse: the scamper', () => {
  /** The value of a keyframed track at `t`. */
  const at = (values: readonly number[], times: readonly number[], t: number) => {
    const i = Math.max(1, times.findIndex((x) => x >= t));
    return values[i - 1] + ((values[i] - values[i - 1]) * (t - times[i - 1])) / (times[i] - times[i - 1]);
  };

  it('runs nose first on every leg', () => {
    for (let leg = 1; leg < SCAMPER_X.length; leg++) {
      const middle = (SCAMPER_TIMES[leg - 1] + SCAMPER_TIMES[leg]) / 2;
      expect(at(FACING, FACING_TIMES, middle), `leg ${leg}`).toBe(Math.sign(SCAMPER_X[leg] - SCAMPER_X[leg - 1]));
    }
  });

  it('starts and ends in the middle, facing the way it was drawn', () => {
    expect([SCAMPER_X[0], SCAMPER_X.at(-1), FACING[0], FACING.at(-1)]).toEqual([0, 0, 1, 1]);
  });
});
