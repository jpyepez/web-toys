import { describe, expect, it } from 'vitest';
import { stream } from '../../shell/art/rng';
import { boxOf, drawLayout, GRASS_EDGE_SHARE, HEDGEHOGS, hedgehogLayout, placeHedgehogs, type Layout } from './layout';

/** Phones both ways, a tablet, a desktop, and a very short landscape strip. */
const STAGES = [
  { w: 390, h: 844 },
  { w: 844, h: 390 },
  { w: 360, h: 640 },
  { w: 820, h: 1180 },
  { w: 1440, h: 900 },
  { w: 740, h: 320 },
];
const DRAWS = 300;

function eachLayout(check: (l: Layout, stage: { w: number; h: number }) => void) {
  for (const stage of STAGES) {
    for (let k = 0; k < DRAWS; k++) check(hedgehogLayout(stage, stream(k, 'hedgehog-layout')), stage);
  }
}

describe('hedgehog layout', () => {
  it('places four hedgehogs with a usable width', () => {
    eachLayout((l) => {
      expect(l.spots).toHaveLength(HEDGEHOGS);
      expect(l.width).toBeGreaterThan(60);
    });
  });

  it('keeps every hedgehog wholly on screen and inside the ground band, below the grass edge', () => {
    eachLayout((l, stage) => {
      for (const s of l.spots) {
        const b = boxOf(s, l.width);
        expect(b.left).toBeGreaterThanOrEqual(0);
        expect(b.right).toBeLessThanOrEqual(stage.w + 1e-9);
        expect(b.bottom).toBeGreaterThanOrEqual(-1e-9);
        expect(b.top).toBeLessThanOrEqual(l.ground * (1 - GRASS_EDGE_SHARE) + 1e-9);
      }
    });
  });

  it('never lets two hedgehogs overlap', () => {
    eachLayout((l) => {
      const boxes = l.spots.map((s) => boxOf(s, l.width));
      for (let i = 0; i < boxes.length; i++) {
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i];
          const b = boxes[j];
          const apart = a.right <= b.left || b.right <= a.left || a.top <= b.bottom || b.top <= a.bottom;
          expect(apart).toBe(true);
        }
      }
    });
  });

  it('rejects a layout that puts a hedgehog in the sky (calibration)', () => {
    const l = hedgehogLayout(STAGES[0], stream(1, 'hedgehog-layout'));
    const sky = { ...l.spots[0], feet: l.ground };
    expect(boxOf(sky, l.width).top).toBeGreaterThan(l.ground * (1 - GRASS_EDGE_SHARE));
  });

  it('deals hedgehogs facing both ways, and a different draw deals a different set', () => {
    const facings = new Set<string>();
    const sets = new Set<string>();
    for (let k = 0; k < 50; k++) {
      const f = drawLayout(stream(k, 'hedgehog-layout')).facing;
      f.forEach((x) => facings.add(x));
      sets.add(f.join());
    }
    expect([...facings].sort()).toEqual(['left', 'right']);
    expect(sets.size).toBeGreaterThan(1);
  });

  it('nudges the spots: two draws place the hedgehogs differently', () => {
    const a = hedgehogLayout(STAGES[0], stream(1, 'hedgehog-layout'));
    const b = hedgehogLayout(STAGES[0], stream(2, 'hedgehog-layout'));
    expect(a.spots.map((s) => [s.x, s.feet])).not.toEqual(b.spots.map((s) => [s.x, s.feet]));
  });

  it('a resize re-places the same draw instead of dealing a new one', () => {
    const draw = drawLayout(stream(3, 'hedgehog-layout'));
    const a = placeHedgehogs(draw, STAGES[0]);
    const b = placeHedgehogs(draw, STAGES[4]);
    expect(b.spots.map((s) => s.facing)).toEqual(a.spots.map((s) => s.facing));
  });
});
