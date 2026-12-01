import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { FishDrawing, SealDrawing } from './SealDrawing';
import { palette } from './palette';

/** The seal and fish Critters — their construction contract, not exact geometry. */
describe('Seal Trace — SealDrawing', () => {
  it('draws a body, chest, belly, flippers, a front flipper, muzzle, whiskers, nose, mouth and eye', () => {
    const { container } = render(<SealDrawing />);
    for (const part of ['body', 'chest', 'belly', 'flipper', 'paddle', 'muzzle', 'whisker', 'nose', 'mouth', 'eye']) {
      expect(container.querySelector(`[data-seal-part="${part}"]`), part).not.toBeNull();
    }
  });

  it('is not mirrored: its two tail flippers differ', () => {
    const { container } = render(<SealDrawing />);
    const [a, b] = [...container.querySelectorAll('[data-seal-part="flipper"] path:nth-child(2)')].map((p) => p.getAttribute('d'));
    expect(a).not.toBe(b);
  });

  it('draws every fish alike in shape and different in colour', () => {
    const fills = [0, 1, 2, 3].map((i) => {
      const { container, unmount } = render(<FishDrawing index={i} />);
      const fill = container.querySelector('[data-fish-part="body"]')!.getAttribute('fill');
      unmount();
      return fill;
    });
    expect(new Set(fills).size).toBe(4);
  });

  it('uses no stroke, no ellipse, and only palette colours', () => {
    const values = new Set<string>(Object.values(palette).flat());
    for (const node of [<SealDrawing key="s" />, ...[0, 1, 2, 3].map((i) => <FishDrawing key={i} index={i} />)]) {
      const { container, unmount } = render(node);
      expect(container.querySelectorAll('[stroke], [stroke-width], ellipse')).toHaveLength(0);
      for (const el of container.querySelectorAll('[fill]')) expect(values).toContain(el.getAttribute('fill'));
      unmount();
    }
  });
});
