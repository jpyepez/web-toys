import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { OUTRO_MS, WindUpMouse } from './WindUpMouse';
import { KEY_REST_DEG } from './anchors';
import { DEMO_DURATION_MS, DEMO_TIMES, DEMO_TWIST_MS, IDLE_DEMO_DELAY_MS } from './demo';
import { ONE_FINGER_SLOWDOWN } from './twist';
import type { Sound } from '../../shell/sound';
import type { Haptics } from '../../shell/haptics';

/**
 * Wind-up Mouse, observed through the DOM: the mouse's `data-turns`,
 * `data-progress` and `data-fingers`, and the Toy's `data-wind` and `data-phase`.
 * jsdom has no layout, so the key's middle falls back to (150, 300).
 */
const MID = { x: 150, y: 300 };
const mouse = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-mouse]')!;
const key = (c: HTMLElement) => c.querySelector<HTMLElement>('[data-key]')!;
const turns = (c: HTMLElement) => Number(mouse(c).getAttribute('data-turns'));
const progress = (c: HTMLElement) => Number(mouse(c).getAttribute('data-progress'));
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

const pos = (deg: number, r = 40) => ({ clientX: MID.x + r * Math.cos((deg * Math.PI) / 180), clientY: MID.y + r * Math.sin((deg * Math.PI) / 180) });
const down = (el: HTMLElement, id: number, deg: number, r = 40) => fireEvent.pointerDown(el, { pointerId: id, ...pos(deg, r) });
const moveTo = (el: HTMLElement, id: number, deg: number, r = 40) => fireEvent.pointerMove(el, { pointerId: id, ...pos(deg, r) });

/** Two fingers down on opposite sides of the key. */
function fingers(el: HTMLElement, ids: [number, number] = [1, 2]) {
  down(el, ids[0], 0);
  down(el, ids[1], 180);
}
/** Turn the pair by `deg` from where they are, in 15° steps. `from` is the pair's current turn. */
function turnBy(el: HTMLElement, deg: number, from = 0, ids: [number, number] = [1, 2]) {
  const steps = Math.ceil(Math.abs(deg) / 15);
  for (let k = 1; k <= steps; k++) {
    const a = from + (deg * k) / steps;
    moveTo(el, ids[0], a);
    moveTo(el, ids[1], 180 + a);
  }
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('WindUpMouse', () => {
  it('starts idle, in the playing phase, with the key on the mouse', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    expect(turns(container)).toBe(0);
    expect(screen.getByRole('main')).toHaveAttribute('data-phase', 'playing');
    expect(screen.getByRole('main')).toHaveAttribute('data-wind', 'idle');
    expect(container.querySelector('[data-part="key"]')).not.toBeNull();
  });

  it('winds up with the angle turned, in either direction', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    fingers(key(container));
    turnBy(key(container), 180);
    expect(turns(container)).toBeCloseTo(0.5, 2);
    expect(screen.getByRole('main')).toHaveAttribute('data-wind', 'winding');
    turnBy(key(container), -90, 180);
    expect(turns(container)).toBeCloseTo(0.75, 2);
  });

  it('turns the key and the tail spring with the fingers', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    fingers(key(container));
    turnBy(key(container), 180);
    expect(container.querySelector<HTMLElement>('[data-part="key"]')!.style.transform).toBe('rotate(180deg)');
    expect(container.querySelector<HTMLElement>('[data-part="spring"]')!.style.transform).toBe('rotate(180deg)');
  });

  it('never unwinds: turning back, a lifted, cancelled or lost pointer and a third finger', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    const el = key(container);
    fingers(el);
    turnBy(el, 180);
    const before = turns(container);
    turnBy(el, -180, 180);
    expect(turns(container)).toBeGreaterThanOrEqual(before);
    const wound = turns(container);
    down(el, 3, 90);
    moveTo(el, 3, 200);
    expect(turns(container)).toBe(wound);
    expect(el.parentElement).toHaveAttribute('data-fingers', '2');
    fireEvent.pointerCancel(el, { pointerId: 2 });
    fireEvent.lostPointerCapture(el, { pointerId: 1 });
    fireEvent.pointerUp(el, { pointerId: 1 });
    expect(turns(container)).toBe(wound);
    expect(el.parentElement).toHaveAttribute('data-fingers', '0');
  });

  it('moving the fingers apart or together adds no winding', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    fingers(key(container));
    for (const r of [80, 120, 20, 5]) {
      moveTo(key(container), 1, 0, r);
      moveTo(key(container), 2, 180, r);
    }
    expect(turns(container)).toBe(0);
  });

  it('winds one finger about 2.5 times slower than two', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    const el = key(container);
    down(el, 1, 0);
    for (let a = 15; a <= 360; a += 15) moveTo(el, 1, a);
    expect(turns(container)).toBeCloseTo(1 / ONE_FINGER_SLOWDOWN, 2);
  });

  it('a tap or a tiny turn adds no visible progress and the mouse stays put', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    const el = key(container);
    down(el, 1, 0);
    fireEvent.pointerUp(el, { pointerId: 1 });
    fingers(el, [2, 3]);
    turnBy(el, 1, 0, [2, 3]);
    expect(progress(container)).toBe(0);
    expect(mouse(container)).not.toHaveAttribute('data-scampering');
    expect(screen.getByRole('main')).toHaveAttribute('data-wind', 'idle');
  });

  it('the mouse puffs its cheeks and shivers more as it winds', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    const cheek = () => Number(container.querySelector('[data-part="cheek"]')!.getAttribute('r'));
    const before = cheek();
    fingers(key(container));
    turnBy(key(container), 360);
    expect(cheek()).toBeGreaterThan(before);
  });

  it('ticks on each quarter turn climbing in pitch, brighter on a full turn, with a haptic tick per turn', () => {
    const sound = { play: vi.fn() } as unknown as Sound;
    const haptics = { tick: vi.fn() } as Haptics;
    const { container } = render(<WindUpMouse onComplete={vi.fn()} sound={sound} haptics={haptics} />);
    fingers(key(container));
    turnBy(key(container), 100);
    const play = sound.play as ReturnType<typeof vi.fn>;
    expect(play).toHaveBeenCalledTimes(1);
    turnBy(key(container), 270, 100);
    const freqs = play.mock.calls.map(([v]) => v.freq);
    expect(play.mock.calls.length).toBeGreaterThan(3);
    expect(freqs[1]).toBeGreaterThan(freqs[0]);
    expect(haptics.tick).toHaveBeenCalledTimes(1);
  });

  it('has no timer cutoff and no fail state: left alone, nothing changes', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    fingers(key(container));
    turnBy(key(container), 180);
    const wound = turns(container);
    advance(120_000);
    expect(turns(container)).toBe(wound);
    expect(screen.getByRole('main')).toHaveAttribute('data-phase', 'playing');
  });

  it('sets touch-action: none on the Toy surface, the key and the scene', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    expect(screen.getByRole('main').style.touchAction).toBe('none');
    expect(key(container).style.touchAction).toBe('none');
    expect(container.querySelector<HTMLElement>('[data-backdrop]')!.style.touchAction).toBe('none');
  });
});

describe('WindUpMouse: the Goal and the Outro', () => {
  it('plays from first touch to onComplete, once, at the third turn and not before', () => {
    const onComplete = vi.fn();
    const { container } = render(<WindUpMouse onComplete={onComplete} />);
    const el = key(container);
    fingers(el);
    turnBy(el, 360 * 2.9);
    expect(onComplete).not.toHaveBeenCalled();
    expect(screen.getByRole('main')).toHaveAttribute('data-phase', 'playing');
    turnBy(el, 360 * 0.2, 360 * 2.9);
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('main')).toHaveAttribute('data-phase', 'outro');
    expect(screen.getByRole('main')).toHaveAttribute('data-wind', 'wound');
    expect(mouse(container)).toHaveAttribute('data-scampering', 'true');
    expect(progress(container)).toBe(1);
  });

  it('adds nothing and calls onComplete no more after the Goal', () => {
    const onComplete = vi.fn();
    const { container } = render(<WindUpMouse onComplete={onComplete} />);
    const el = key(container);
    fingers(el);
    turnBy(el, 360 * 3.2);
    expect(turns(container)).toBe(3);
    turnBy(el, 720, 360 * 3.2);
    fingers(el, [8, 9]);
    turnBy(el, 720, 0, [8, 9]);
    advance(OUTRO_MS + 5000);
    expect(turns(container)).toBe(3);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('plays the zippy run on release', () => {
    const sound = { play: vi.fn() } as unknown as Sound;
    const { container } = render(<WindUpMouse onComplete={vi.fn()} sound={sound} />);
    fingers(key(container));
    turnBy(key(container), 360 * 3);
    const calls = (sound.play as ReturnType<typeof vi.fn>).mock.calls;
    expect(calls.some(([v]) => v.type === 'sine' && v.bendTo)).toBe(true);
  });
});

describe('WindUpMouse: idle ghost-finger demo', () => {
  const ghost = () => document.querySelector('[data-ghost-twist-fingers]');

  it('appears after the idle delay, not before, and adds no real progress', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    advance(IDLE_DEMO_DELAY_MS - 100);
    expect(ghost()).toBeNull();
    advance(200);
    expect(ghost()).not.toBeNull();
    expect(screen.getByRole('main')).toHaveAttribute('data-demo-active', 'true');
    advance(1200);
    expect(container.querySelector<HTMLElement>('[data-part="key"]')!.style.transform).toBe('rotate(90deg)');
    expect(turns(container)).toBe(0);
    advance(DEMO_DURATION_MS);
    expect(ghost()).toBeNull();
    expect(container.querySelector<HTMLElement>('[data-part="key"]')!.style.transform).toBe('rotate(0deg)');
    advance(IDLE_DEMO_DELAY_MS * 4);
    expect(ghost()).toBeNull();
    expect(turns(container)).toBe(0);
  });

  it('puts its fingertips on the key’s loops wherever the last Twist left the key', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    const el = key(container);
    fingers(el);
    turnBy(el, 75);
    fireEvent.pointerUp(el, { pointerId: 1 });
    fireEvent.pointerUp(el, { pointerId: 2 });
    advance(IDLE_DEMO_DELAY_MS + 50);
    const angle = Number(/rotate\((-?[\d.]+)deg\)/.exec(document.querySelector<HTMLElement>('[data-ghost-twist-fingers]')!.style.transform)![1]);
    // the two loops are half a turn apart, so either one will do
    const off = (((angle - (KEY_REST_DEG + turns(container) * 360)) % 180) + 180) % 180;
    expect(Math.min(off, 180 - off)).toBeLessThan(2);
  });

  it('turns the key at the ghost’s own pace, so the fingertips stay on its loops', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    advance(IDLE_DEMO_DELAY_MS + DEMO_TIMES[1] * DEMO_TWIST_MS + 50);
    const style = container.querySelector<HTMLElement>('[data-part="key"]')!.style;
    expect(style.transform).toBe('rotate(90deg)');
    expect(style.transition).toBe(`transform ${Math.round((DEMO_TIMES[2] - DEMO_TIMES[1]) * DEMO_TWIST_MS)}ms ease-in-out`);
  });

  it('a press cancels it', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    advance(IDLE_DEMO_DELAY_MS + 100);
    expect(ghost()).not.toBeNull();
    down(key(container), 7, 0);
    expect(ghost()).toBeNull();
    expect(screen.getByRole('main')).toHaveAttribute('data-demo-active', 'false');
    expect(turns(container)).toBe(0);
  });

  it('does not show while a finger is held down, nor after the Goal', () => {
    const { container } = render(<WindUpMouse onComplete={vi.fn()} />);
    fingers(key(container));
    advance(IDLE_DEMO_DELAY_MS + 100);
    expect(ghost()).toBeNull();
    turnBy(key(container), 360 * 3);
    advance(IDLE_DEMO_DELAY_MS * 4);
    expect(ghost()).toBeNull();
  });
});
