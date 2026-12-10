import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { Preview } from './Preview';
import { palette } from './palette';

describe('Hedgehog Spread: Preview', () => {
  it('renders a decorative SVG, hidden from screen readers', () => {
    const { container } = render(<Preview />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('draws the real hedgehog, one curled and one open', () => {
    const { container } = render(<Preview />);
    const stages = [...container.querySelectorAll('[data-hedgehog-figure]')].map((g) => g.getAttribute('data-stage'));
    expect(stages).toEqual(['curled', 'open']);
  });

  it('sources every colour from the palette, with no stroke', () => {
    const values = new Set<string>(Object.values(palette));
    const { container } = render(<Preview />);
    for (const el of container.querySelectorAll('svg *')) {
      const fill = el.getAttribute('fill');
      if (fill && fill !== 'none') expect(values).toContain(fill);
    }
    expect(container.querySelectorAll('[stroke], [stroke-width], ellipse')).toHaveLength(0);
  });
});
