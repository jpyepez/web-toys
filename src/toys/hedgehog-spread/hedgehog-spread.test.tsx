import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { GOAL, HedgehogSpread, OUTRO_MS } from './HedgehogSpread';
import { ONE_FINGER_OPEN_MS } from './spread';
import type { Sound } from '../../shell/sound';
import type { Haptics } from '../../shell/haptics';

/**
 * Hedgehog Spread, observed through the DOM: each hedgehog's
 * `data-hedgehog-stage` and `data-progress`, and the Toy's `data-phase`.
 * jsdom has no layout, so a hedgehog is 120 px wide here.
 */
const W = 120;
const hedgehog = (c: HTMLElement, i: number) => c.querySelector<HTMLElement>(`[data-hedgehog="${i}"]`)!;
const stage = (c: HTMLElement, i: number) => hedgehog(c, i).getAttribute('data-hedgehog-stage');
const progress = (c: HTMLElement, i: number) => Number(hedgehog(c, i).getAttribute('data-progress'));

const down = (el: HTMLElement, id: number, x: number, y = 300) => fireEvent.pointerDown(el, { pointerId: id, clientX: x, clientY: y });
const moveTo = (el: HTMLElement, id: number, x: number, y = 300) => fireEvent.pointerMove(el, { pointerId: id, clientX: x, clientY: y });
const up = (el: HTMLElement, id: number) => fireEvent.pointerUp(el, { pointerId: id });
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** Two fingers down side by side, then the right one spread `by` px further. */
function spread(el: HTMLElement, by: number, ids: [number, number] = [1, 2]) {
  down(el, ids[0], 100);
  down(el, ids[1], 120);
  moveTo(el, ids[1], 120 + by);
}

/** Open hedgehog `i` with one full Spread, then lift. */
function open(c: HTMLElement, i: number) {
  const el = hedgehog(c, i);
  spread(el, W * 2);
  up(el, 1);
  up(el, 2);
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('HedgehogSpread', () => {
  it('starts with four curled hedgehogs, in the playing phase', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    expect(container.querySelectorAll('[data-hedgehog]')).toHaveLength(GOAL);
    for (let i = 0; i < GOAL; i++) expect(stage(container, i)).toBe('curled');
    expect(screen.getByRole('main')).toHaveAttribute('data-phase', 'playing');
  });

  it('a Spread shows the nose, then the feet, then the open hedgehog', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const el = hedgehog(container, 0);
    const parts = () => [...container.querySelectorAll('[data-hedgehog="0"] [data-part]')].map((p) => p.getAttribute('data-part'));
    down(el, 1, 100);
    down(el, 2, 120);
    moveTo(el, 2, 120 + W * 0.1);
    expect(stage(container, 0)).toBe('nose');
    expect(parts()).toContain('nose');
    expect(parts()).not.toContain('feet');
    moveTo(el, 2, 120 + W * 0.5);
    expect(stage(container, 0)).toBe('feet');
    expect(parts()).toContain('feet');
    moveTo(el, 2, 120 + W * 1.2);
    expect(stage(container, 0)).toBe('open');
    expect(parts()).toContain('face');
  });

  it('lifting the fingers mid-uncurl keeps the progress, and a later Spread carries on', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const el = hedgehog(container, 0);
    spread(el, W * 0.5);
    const before = progress(container, 0);
    expect(before).toBeGreaterThan(0.4);
    up(el, 1);
    up(el, 2);
    expect(progress(container, 0)).toBe(before);
    expect(stage(container, 0)).toBe('feet');
    spread(el, W * 0.3, [3, 4]);
    expect(progress(container, 0)).toBeGreaterThan(before);
  });

  it('moving the fingers together does not undo the uncurling', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const el = hedgehog(container, 0);
    spread(el, W * 0.5);
    const before = progress(container, 0);
    moveTo(el, 2, 125);
    expect(progress(container, 0)).toBe(before);
  });

  it('a cancelled pointer keeps the progress', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const el = hedgehog(container, 0);
    spread(el, W * 0.5);
    const before = progress(container, 0);
    fireEvent.pointerCancel(el, { pointerId: 2 });
    fireEvent.pointerCancel(el, { pointerId: 1 });
    expect(progress(container, 0)).toBe(before);
    expect(el).toHaveAttribute('data-fingers', '0');
  });

  it('a lost pointer capture keeps the progress and stops adding to it', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const el = hedgehog(container, 0);
    spread(el, W * 0.5);
    const before = progress(container, 0);
    fireEvent.lostPointerCapture(el, { pointerId: 2 });
    moveTo(el, 2, 500);
    expect(progress(container, 0)).toBe(before);
  });

  it('a third finger is ignored', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const el = hedgehog(container, 0);
    down(el, 1, 100);
    down(el, 2, 120);
    down(el, 3, 140);
    moveTo(el, 3, 600);
    expect(progress(container, 0)).toBe(0);
  });

  it('one finger held opens the hedgehog, slower than two', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const el = hedgehog(container, 0);
    down(el, 1, 100);
    tick(1000);
    const after1s = progress(container, 0);
    expect(after1s).toBeGreaterThan(0);
    expect(after1s).toBeCloseTo(1000 / ONE_FINGER_OPEN_MS, 1);
    // a Spread of one width opens another hedgehog at once; one finger needs seconds
    expect(after1s).toBeLessThan(0.5);
    tick(ONE_FINGER_OPEN_MS);
    expect(stage(container, 0)).toBe('open');
  });

  it('a finger lifted stops the slow uncurl and keeps it', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const el = hedgehog(container, 0);
    down(el, 1, 100);
    tick(1000);
    up(el, 1);
    const kept = progress(container, 0);
    tick(5000);
    expect(progress(container, 0)).toBe(kept);
  });

  it('two hedgehogs can be uncurled at the same time', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    const a = hedgehog(container, 0);
    const b = hedgehog(container, 1);
    down(a, 1, 100);
    down(a, 2, 120);
    down(b, 3, 400);
    down(b, 4, 420);
    moveTo(a, 2, 120 + W * 0.5);
    moveTo(b, 4, 420 + W * 0.2);
    expect(stage(container, 0)).toBe('feet');
    expect(stage(container, 1)).toBe('nose');
    moveTo(a, 2, 120 + W * 1.2);
    expect(stage(container, 0)).toBe('open');
    expect(stage(container, 1)).toBe('nose');
  });

  it('a hedgehog that is open stays open', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    open(container, 0);
    const el = hedgehog(container, 0);
    down(el, 5, 100);
    down(el, 6, 120);
    moveTo(el, 6, 20);
    tick(2000);
    expect(stage(container, 0)).toBe('open');
    expect(progress(container, 0)).toBe(1);
  });

  it('plays the snuffle once at the pop-open, and ticks at the nose and feet', () => {
    const sound = { play: vi.fn() } as unknown as Sound;
    const haptics = { tick: vi.fn() } as Haptics;
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} sound={sound} haptics={haptics} />);
    const el = hedgehog(container, 0);
    down(el, 1, 100);
    down(el, 2, 120);
    moveTo(el, 2, 120 + W * 0.1);
    moveTo(el, 2, 120 + W * 0.5);
    expect(haptics.tick).toHaveBeenCalledTimes(2);
    expect(sound.play).not.toHaveBeenCalled();
    moveTo(el, 2, 120 + W * 1.5);
    const played = (sound.play as ReturnType<typeof vi.fn>).mock.calls.length;
    expect(played).toBeGreaterThan(0);
    moveTo(el, 2, 120 + W * 3);
    expect((sound.play as ReturnType<typeof vi.fn>).mock.calls).toHaveLength(played);
  });

  it('has no timer cutoff and no fail state: left alone, nothing changes', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    tick(120_000);
    for (let i = 0; i < GOAL; i++) expect(stage(container, i)).toBe('curled');
    expect(screen.getByRole('main')).toHaveAttribute('data-phase', 'playing');
  });

  it('sets touch-action: none on the Toy surface and on each hedgehog', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    expect(screen.getByRole('main').style.touchAction).toBe('none');
    for (let i = 0; i < GOAL; i++) expect(hedgehog(container, i).style.touchAction).toBe('none');
  });
});

describe('HedgehogSpread: the Goal and the Outro', () => {
  it('calls onComplete exactly once, after the 4th hedgehog opens and not before', () => {
    const onComplete = vi.fn();
    const { container } = render(<HedgehogSpread onComplete={onComplete} />);
    for (let i = 0; i < GOAL - 1; i++) {
      open(container, i);
      expect(onComplete).not.toHaveBeenCalled();
    }
    open(container, GOAL - 1);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('main')).toHaveAttribute('data-phase', 'outro');
    for (let i = 0; i < GOAL; i++) {
      const el = hedgehog(container, i);
      spread(el, W * 2, [10 + i, 20 + i]);
      down(el, 99, 100);
    }
    tick(OUTRO_MS + 5000);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('lines the hedgehogs up with an apple each', () => {
    const { container } = render(<HedgehogSpread onComplete={vi.fn()} />);
    expect(container.querySelectorAll('[data-apple]')).toHaveLength(0);
    const before = [0, 1, 2, 3].map((i) => hedgehog(container, i).style.left);
    for (let i = 0; i < GOAL; i++) open(container, i);
    const lined = [0, 1, 2, 3].map((i) => hedgehog(container, i));
    expect(lined.map((h) => h.getAttribute('data-line-slot'))).toEqual(['0', '1', '2', '3']);
    const lefts = lined.map((h) => parseFloat(h.style.left));
    expect(lefts).toEqual([...lefts].sort((a, b) => a - b));
    expect(new Set(lined.map((h) => h.style.bottom)).size).toBe(1);
    expect(lined.map((h) => h.style.left)).not.toEqual(before);
    for (const h of lined) expect(h.querySelectorAll('[data-apple]')).toHaveLength(1);
  });
});
