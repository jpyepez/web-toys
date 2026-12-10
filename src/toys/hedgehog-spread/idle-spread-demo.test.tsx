import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { GOAL, HedgehogSpread } from './HedgehogSpread';
import { DEMO_DURATION_MS, DEMO_SPREAD_MS, IDLE_DEMO_DELAY_MS, PEEK_FROM } from './demo';

/**
 * Hedgehog Spread's idle ghost-finger Spread demo, and each play's random
 * facing. The demo is a hint, never a move: no hedgehog's progress changes.
 */

const ghost = () => document.querySelector('[data-ghost-spread-fingers]');
const hedgehog = (c: HTMLElement, i: number) => c.querySelector<HTMLElement>(`[data-hedgehog="${i}"]`)!;
const progresses = (c: HTMLElement) => Array.from({ length: GOAL }, (_, i) => hedgehog(c, i).getAttribute('data-progress'));
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** Open hedgehog `i` with one wide Spread, then lift. */
function open(c: HTMLElement, i: number) {
  const el = hedgehog(c, i);
  fireEvent.pointerDown(el, { pointerId: 1, clientX: 100, clientY: 300 });
  fireEvent.pointerDown(el, { pointerId: 2, clientX: 120, clientY: 300 });
  fireEvent.pointerMove(el, { pointerId: 2, clientX: 500, clientY: 300 });
  fireEvent.pointerUp(el, { pointerId: 1 });
  fireEvent.pointerUp(el, { pointerId: 2 });
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Hedgehog Spread: idle ghost-finger Spread demo', () => {
  it('shows the ghost fingers on a curled hedgehog after the idle delay, not before', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const main = screen.getByRole('main');
    advance(IDLE_DEMO_DELAY_MS - 100);
    expect(ghost()).toBeNull();
    advance(200);
    expect(main).toHaveAttribute('data-demo-active', 'true');
    expect(hedgehog(container, 0).querySelector('[data-ghost-spread-fingers]')).not.toBeNull();
  });

  it('peeks the nose without changing any real progress, then goes away by itself, once per quiet spell', () => {
    const onComplete = vi.fn();
    const { container } = render(<HedgehogSpread onComplete={onComplete} />);
    const before = progresses(container);
    advance(IDLE_DEMO_DELAY_MS + PEEK_FROM * DEMO_SPREAD_MS + 50);
    expect(hedgehog(container, 0)).toHaveAttribute('data-demo-peek', 'true');
    expect(container.querySelector('[data-hedgehog="0"] [data-part="nose"]')).not.toBeNull();
    expect(hedgehog(container, 0)).toHaveAttribute('data-hedgehog-stage', 'curled');
    expect(progresses(container)).toEqual(before);
    advance(DEMO_DURATION_MS);
    expect(ghost()).toBeNull();
    expect(hedgehog(container, 0)).not.toHaveAttribute('data-demo-peek');
    advance(IDLE_DEMO_DELAY_MS * 4);
    expect(ghost()).toBeNull();
    expect(progresses(container)).toEqual(before);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('disappears the moment a finger lands', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    advance(IDLE_DEMO_DELAY_MS + 100);
    expect(ghost()).not.toBeNull();
    fireEvent.pointerDown(hedgehog(container, 2), { pointerId: 7, clientX: 100, clientY: 300 });
    expect(ghost()).toBeNull();
    expect(screen.getByRole('main')).toHaveAttribute('data-demo-active', 'false');
  });

  it('does not show while a finger is held down', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    fireEvent.pointerDown(hedgehog(container, 0), { pointerId: 1, clientX: 100, clientY: 300 });
    advance(IDLE_DEMO_DELAY_MS + 100);
    expect(ghost()).toBeNull();
  });

  it('comes back after the child plays and goes quiet again, on a hedgehog that is still curled', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    open(container, 0);
    advance(IDLE_DEMO_DELAY_MS + 100);
    expect(ghost()).not.toBeNull();
    expect(hedgehog(container, 0).querySelector('[data-ghost-spread-fingers]')).toBeNull();
    expect(hedgehog(container, 1).querySelector('[data-ghost-spread-fingers]')).not.toBeNull();
  });

  it('never shows after the Goal', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    for (let i = 0; i < GOAL; i++) open(container, i);
    expect(screen.getByRole('main')).toHaveAttribute('data-phase', 'outro');
    advance(IDLE_DEMO_DELAY_MS * 4);
    expect(ghost()).toBeNull();
  });
});

describe('Hedgehog Spread: random facing', () => {
  it('pinned low, every hedgehog faces left and its drawing is mirrored', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    for (let i = 0; i < GOAL; i++) expect(hedgehog(container, i)).toHaveAttribute('data-facing', 'left');
    expect(hedgehog(container, 0).querySelector('div > div > div')?.getAttribute('style')).toContain('scaleX(-1)');
  });

  it('a different source deals hedgehogs facing both ways', () => {
    const values = [0.3, 0.2, 0.8, 0.6, 0.1, 0.9, 0.4, 0.5, 0.7, 0.1, 0.9, 0.2, 0.8];
    let k = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => values[k++ % values.length]);
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const facings = new Set(Array.from({ length: GOAL }, (_, i) => hedgehog(container, i).getAttribute('data-facing')));
    expect([...facings].sort()).toEqual(['left', 'right']);
  });

  it('in the Outro they all face the way the line trundles', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1);
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    for (let i = 0; i < GOAL; i++) open(container, i);
    for (let i = 0; i < GOAL; i++) expect(hedgehog(container, i)).toHaveAttribute('data-facing', 'right');
  });
});
