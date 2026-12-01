import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { SealTrace } from './SealTrace';
import { DEMO_DURATION_MS, IDLE_DEMO_DELAY_MS } from './demo';

/** The idle ghost-finger Trace demo: a hint, never a move. */

const ghost = () => document.querySelector('[data-ghost-trace-finger]');
const advance = (ms: number) => act(() => void vi.advanceTimersByTime(ms));

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Seal Trace — idle ghost-finger demo', () => {
  it('starts after the idle delay, not before', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    const main = screen.getByRole('main');
    advance(IDLE_DEMO_DELAY_MS - 200);
    expect(ghost()).toBeNull();
    expect(main).toHaveAttribute('data-demo-active', 'false');
    advance(400);
    expect(ghost()).not.toBeNull();
    expect(main).toHaveAttribute('data-demo-active', 'true');
  });

  it('moves nothing, fades away, and shows once', () => {
    const onComplete = vi.fn();
    render(<SealTrace onComplete={onComplete} />);
    advance(IDLE_DEMO_DELAY_MS + 100);
    expect(screen.getByRole('main')).toHaveAttribute('data-fish-caught', '0');
    expect(screen.getByRole('main')).toHaveAttribute('data-seal-state', 'resting');
    advance(DEMO_DURATION_MS + 100);
    expect(ghost()).toBeNull();
    advance(IDLE_DEMO_DELAY_MS * 4);
    expect(ghost()).toBeNull();
    expect(onComplete).not.toHaveBeenCalled();
  });

  it('is cancelled by a touch', () => {
    render(<SealTrace onComplete={vi.fn()} />);
    advance(IDLE_DEMO_DELAY_MS + 100);
    expect(ghost()).not.toBeNull();
    fireEvent.pointerDown(screen.getByRole('main'), { clientX: 100, clientY: 300, pointerId: 1 });
    expect(ghost()).toBeNull();
  });
});
