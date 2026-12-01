import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { FISH_AT, FISH_COUNT, SealTrace } from './SealTrace';

/**
 * Seal Trace played end to end. jsdom has no layout, so the stage falls back to
 * the viewport (capped at the stage's widest): fish sit at FISH_AT × that size.
 * Each play deals its own fish layout from `Math.random`; pinned at 0.5 it deals the
 * tuned layout unmirrored and unnudged, which is what these tests aim at.
 */

const W = Math.min(window.innerWidth, 520);
const H = window.innerHeight;
const fishAt = (i: number) => ({ x: FISH_AT[i][0] * W, y: FISH_AT[i][1] * H });
const HOME = { x: 0.5 * W, y: 0.86 * H };

const main = () => screen.getByRole('main');
const caught = () => Number(main().getAttribute('data-fish-caught'));
const sealState = () => main().getAttribute('data-seal-state');
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

/** Draws a line through `pts` and lets go on the last one. */
function trace(pts: Array<{ x: number; y: number }>) {
  const [first, ...rest] = pts;
  fireEvent.pointerDown(main(), { clientX: first.x, clientY: first.y, pointerId: 1 });
  for (const p of rest) fireEvent.pointerMove(main(), { clientX: p.x, clientY: p.y, pointerId: 1 });
  const last = pts[pts.length - 1];
  fireEvent.pointerUp(main(), { clientX: last.x, clientY: last.y, pointerId: 1 });
}

/** A straight Trace in a few steps. */
const draw = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  trace([0, 0.25, 0.5, 0.75, 1].map((t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })));

/** A Trace that ends on fish `i`, then run until the seal rests again. */
function catchByTrace(i: number) {
  const f = fishAt(i);
  draw({ x: f.x - 30, y: f.y + 40 }, { x: f.x + 30, y: f.y });
  advance(8000);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('Seal Trace — a Trace moves the seal', () => {
  it('starts with the seal resting and no fish caught', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    expect(sealState()).toBe('resting');
    expect(caught()).toBe(0);
    expect(document.querySelectorAll('[data-fish]')).toHaveLength(FISH_COUNT);
  });

  it('shows the wake trail under the finger while drawing', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    fireEvent.pointerDown(main(), { clientX: 100, clientY: 600, pointerId: 1 });
    fireEvent.pointerMove(main(), { clientX: 160, clientY: 560, pointerId: 1 });
    fireEvent.pointerMove(main(), { clientX: 220, clientY: 500, pointerId: 1 });
    expect(sealState()).toBe('tracing');
    expect(document.querySelectorAll('[data-wake-dot]').length).toBeGreaterThan(1);
  });

  it('does nothing on a tap or a tiny Trace, and the seal waits', () => {
    const onComplete = vi.fn();
    render(<SealTrace onComplete={onComplete} />);
    trace([{ x: 200, y: 400 }]);
    expect(sealState()).toBe('resting');
    draw({ x: 200, y: 400 }, { x: 210, y: 405 });
    advance(5000);
    expect(sealState()).toBe('resting');
    expect(caught()).toBe(0);
    expect(document.querySelectorAll('[data-wake-dot]')).toHaveLength(0);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('swims on a Trace past the threshold, and rests again after', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    draw({ x: 100, y: 600 }, { x: 200, y: 600 });
    expect(sealState()).toBe('swimming');
    advance(8000);
    expect(sealState()).toBe('resting');
  });

  it('catches the fish near the path', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    draw(HOME, fishAt(2));
    advance(8000);
    expect(document.querySelector('[data-fish="2"]')).toHaveAttribute('data-fish-caught', 'true');
  });

  it('catches a fish along a line drawn anywhere, and only the line catches', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    draw({ x: fishAt(3).x - 30, y: fishAt(3).y }, { x: fishAt(3).x + 30, y: fishAt(3).y });
    advance(8000);
    expect(caught()).toBe(1);
    expect(document.querySelector('[data-fish="3"]')).toHaveAttribute('data-fish-caught', 'true');
  });

  it('a line that misses every fish is just a swim: nothing caught, and the seal can be traced again', () => {
    const onComplete = vi.fn();
    render(<SealTrace onComplete={onComplete} />);
    draw({ x: 20, y: 740 }, { x: 20, y: 700 });
    expect(sealState()).toBe('swimming');
    advance(8000);
    expect(caught()).toBe(0);
    expect(document.querySelectorAll('[data-fish-caught="true"]')).toHaveLength(0);
    expect(sealState()).toBe('resting');
    expect(onComplete).not.toHaveBeenCalled();
    catchByTrace(0);
    expect(caught()).toBe(1);
  });

  it('keeps a caught fish caught, and ignores a new Trace during a swim', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    catchByTrace(0);
    expect(caught()).toBe(1);
    draw({ x: fishAt(1).x - 30, y: fishAt(1).y + 40 }, { x: fishAt(1).x + 30, y: fishAt(1).y });
    expect(sealState()).toBe('swimming');
    // a second Trace mid-swim is ignored: no tracing state, no wake of its own
    fireEvent.pointerDown(main(), { clientX: 50, clientY: 50, pointerId: 2 });
    expect(sealState()).toBe('swimming');
    fireEvent.pointerMove(main(), { clientX: 120, clientY: 50, pointerId: 2 });
    fireEvent.pointerUp(main(), { clientX: 220, clientY: 50, pointerId: 2 });
    advance(8000);
    expect(document.querySelector('[data-fish="0"]')).toHaveAttribute('data-fish-caught', 'true');
    expect(caught()).toBe(2);
  });

  it('can be traced again as soon as the seal rests', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    catchByTrace(0);
    expect(sealState()).toBe('resting');
    draw({ x: 100, y: 600 }, { x: 200, y: 600 });
    expect(sealState()).toBe('swimming');
  });
});

describe('Seal Trace — Completion', () => {
  it('fires onComplete exactly once, after the 4th fish, and never before', () => {
    const onComplete = vi.fn();
    render(<SealTrace onComplete={onComplete} />);
    for (let i = 0; i < FISH_COUNT - 1; i++) {
      catchByTrace(i);
      expect(onComplete).not.toHaveBeenCalled();
    }
    expect(main()).toHaveAttribute('data-phase', 'playing');
    catchByTrace(FISH_COUNT - 1);
    expect(caught()).toBe(FISH_COUNT);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(main()).toHaveAttribute('data-phase', 'outro');
    // further touches during the Outro do nothing
    draw(HOME, fishAt(0));
    advance(8000);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('never completes on taps or tiny Traces alone', () => {
    const onComplete = vi.fn();
    render(<SealTrace onComplete={onComplete} />);
    for (let i = 0; i < 10; i++) draw(fishAt(0), { x: fishAt(0).x + 5, y: fishAt(0).y });
    advance(10000);
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('plays a chime and a haptic tick on each catch, through the Shell helpers', () => {
    const sound = { unlock: vi.fn(), play: vi.fn(), celebrate: vi.fn(), isMuted: () => false, setMuted: vi.fn() };
    const haptics = { tick: vi.fn() };
    render(<SealTrace onComplete={vi.fn()} sound={sound} haptics={haptics} />);
    catchByTrace(0);
    expect(haptics.tick).toHaveBeenCalledTimes(1);
    expect(sound.play).toHaveBeenCalled();
  });
});

describe('Seal Trace — the stage and the seal share one size', () => {
  const realRO = globalThis.ResizeObserver;
  afterEach(() => {
    globalThis.ResizeObserver = realRO;
  });

  /** A fake ResizeObserver that remembers which element each callback watches. */
  function fakeResizeObserver() {
    const watching = new Map<Element, ResizeObserverCallback>();
    globalThis.ResizeObserver = class {
      constructor(private cb: ResizeObserverCallback) {}
      observe(el: Element) {
        watching.set(el, this.cb);
      }
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    return (selector: string, width: number, height: number) => {
      const el = document.querySelector(selector)!;
      act(() => watching.get(el)!([{ contentRect: { width, height } } as ResizeObserverEntry], {} as ResizeObserver));
    };
  }

  it('rests on the floe, and follows the stage when its size changes after mount', () => {
    const resize = fakeResizeObserver();
    render(<SealTrace onComplete={vi.fn()} />);
    const seal = () => document.querySelector('[data-seal]')!.getAttribute('data-seal-at');
    const floe = document.querySelector<HTMLElement>('[data-floe]')!;
    expect(seal()).toBe(`${Math.round(0.5 * W)},${Math.round(0.86 * H)}`);
    expect(floe.style.left).toBe('50%');
    expect(floe.style.top).toBe('86%');
    resize('[data-sea-stage]', 300, 600);
    expect(seal()).toBe('150,516');
    expect(floe.style.top).toBe('86%');
  });

  it('builds the sea from the measured root size, not the window, so the shelf stays under the seal', () => {
    const resize = fakeResizeObserver();
    render(<SealTrace onComplete={vi.fn()} />);
    const sea = () => document.querySelector('[data-sea-backdrop]')!.getAttribute('viewBox');
    resize('main', 300, 600);
    // 300 x 600 px is a 100 x 200 frame
    expect(sea()).toBe('0 0 100 200');
    expect(document.querySelectorAll('[data-ice="shelf"]')).toHaveLength(1);
  });

  it('keeps a seal that has swum at the same spot of a resized stage', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    draw({ x: 100, y: 600 }, { x: 200, y: 600 });
    advance(8000);
    expect(document.querySelector('[data-seal]')).toHaveAttribute('data-seal-at', '200,600');
  });
});

describe('Seal Trace — the seal heads where the line goes', () => {
  const heading = () => Number(document.querySelector('[data-seal]')!.getAttribute('data-heading'));

  it('turns differently for a line drawn up than for one drawn to the right', () => {
    const { unmount } = render(<SealTrace onComplete={vi.fn()} />);
    draw({ x: HOME.x, y: HOME.y - 20 }, { x: HOME.x, y: HOME.y - 300 });
    const up = heading();
    advance(8000);
    unmount();
    render(<SealTrace onComplete={vi.fn()} />);
    draw({ x: HOME.x + 5, y: HOME.y }, { x: HOME.x + 250, y: HOME.y });
    const right = heading();
    expect(up).toBeLessThan(-45);
    expect(right).toBe(0);
    expect(up).not.toBe(right);
  });

  it('rests facing the way it swam: left after a line drawn to the left, right after one to the right', () => {
    const facing = () => document.querySelector('[data-seal-facing]')!.getAttribute('data-seal-facing');
    render(<SealTrace onComplete={vi.fn()} />);
    expect(facing()).toBe('1');
    draw({ x: HOME.x - 5, y: HOME.y - 40 }, { x: HOME.x - 160, y: HOME.y - 60 });
    advance(8000);
    expect(sealState()).toBe('resting');
    expect(facing()).toBe('-1');
    draw({ x: HOME.x - 140, y: HOME.y - 80 }, { x: HOME.x + 60, y: HOME.y - 90 });
    advance(8000);
    expect(facing()).toBe('1');
  });

  it('keeps the mirror on its own element, never as an inline transform on an animated one', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    draw({ x: HOME.x - 5, y: HOME.y - 40 }, { x: HOME.x - 160, y: HOME.y - 60 });
    const seal = document.querySelector('[data-seal]')!;
    for (const el of Array.from(seal.querySelectorAll<HTMLElement>('div:not([data-seal-facing])'))) {
      expect(el.style.transform).not.toMatch(/scaleX\(/);
    }
  });
});

describe('Seal Trace — a fresh sea every play', () => {
  const fishSpots = () =>
    [...document.querySelectorAll<HTMLElement>('[data-fish]')].map((el) => `${Math.round(parseFloat(el.style.left))},${Math.round(parseFloat(el.style.top))}`);
  const facings = () => [...document.querySelectorAll('[data-fish]')].map((el) => el.getAttribute('data-fish-facing'));

  it('deals each play its own fish places and facings, and "Play again" (a fresh mount) deals anew', () => {
    const values = [0.1, 0.9, 0.3, 0.7, 0.2, 0.8, 0.6, 0.4, 0.15, 0.85, 0.35, 0.65, 0.45, 0.55, 0.25];
    let k = 0;
    vi.spyOn(Math, 'random').mockImplementation(() => values[k++ % values.length]);
    const first = render(<SealTrace onComplete={vi.fn()} />);
    const a = { spots: fishSpots(), facing: facings() };
    first.unmount();
    k = 5;
    render(<SealTrace onComplete={vi.fn()} />);
    const b = { spots: fishSpots(), facing: facings() };
    expect(b.spots).not.toEqual(a.spots);
    expect(new Set([...a.facing, ...b.facing])).toEqual(new Set(['1', '-1']));
  });

  it('mirrors a right-facing fish on a plain element, never on the one Motion animates', () => {
    vi.spyOn(Math, 'random').mockReturnValue(0.1); // every fish faces right
    render(<SealTrace onComplete={vi.fn()} />);
    for (const fish of document.querySelectorAll('[data-fish]')) {
      expect(fish.getAttribute('data-fish-facing')).toBe('1');
      const drawing = fish.querySelector('[data-fish-figure]')!.closest('svg')!.parentElement!;
      expect(drawing.style.transform).toBe('scaleX(-1)');
    }
  });
});
