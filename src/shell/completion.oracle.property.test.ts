/**
 * This oracle owns the Shell's half of the Toy contract: what a child sees and
 * hears from the moment a Toy calls `onComplete()`, checked on the fanfare
 * (`sound.celebrate()`), the "You did it!" overlay and its end state, and the
 * Toy's mounts, after every step of a play. It owns `src/shell/ToyHost.tsx`.
 *
 * ```ts
 * onComplete(); onComplete(); onComplete()        // → one fanfare, one "You did it!"
 * onComplete() // winDelayMs: 1200               // → fanfare and overlay at exactly 1200 ms
 * // no onComplete, for any time                 // → no fanfare, no end state
 * onComplete(); tap Home // before the hold ends // → no fanfare, ever
 * oldPlay.onComplete() // after Play again       // → nothing: the new play has not met its Goal
 * tap Play again                                 // → a fresh Toy; its onComplete celebrates again
 * ```
 *
 * Why does a play that has ended need a rule of its own? The Shell keeps one
 * host per visit to a Toy, and Play again only remounts the Toy inside it. A
 * Toy from the previous play that still holds `onComplete` (a timer it did not
 * clear) would reach the same host as the new play, and celebrate a Goal the
 * child has not met. After Home the host is gone, but the fanfare is the
 * Shell's shared sound, so a late call would play it over the launcher.
 *
 * Two parts decide every answer. The play starts when the Toy mounts and ends
 * at Play again or Home. The hold starts at the current play's first
 * `onComplete` and, once `winDelayMs` has passed with the play still going,
 * lands the fanfare and the overlay together.
 *
 * One celebration: for every play, however often and whenever the Toy calls
 * `onComplete`, the fanfare plays at most once and the overlay shows at most
 * once, and a play whose hold ran out has exactly one fanfare. That includes a
 * real Toy played to its Goal. Source: ADR-0001, "`onComplete` remains a
 * one-shot signal" and "Confetti, the celebratory sound, and the end state …
 * are the Shell's". The hold: for every `winDelayMs` of 0 or more, or none,
 * the fanfare plays exactly `winDelayMs` after the play's first `onComplete`,
 * and the overlay shows from the same step. Source: `winDelayMs` in
 * `src/shell/registry.ts`, the "grace period … the Shell waits AFTER the Toy
 * fires `onComplete` before it celebrates (sound) and raises the Completion
 * overlay". Goal first: for every play, nothing celebrates before its own Toy
 * calls `onComplete`, whatever time passes. Source: ADR-0001, "no timer cutoff
 * and no failure/lose state". An ended play: for every play that has ended,
 * nothing it does afterwards makes a fanfare or an overlay, neither a hold
 * that was running nor a late `onComplete`. Source: decision by JP Yepez
 * (GitHub jpyepez), 2026-12-11: the Shell ignores a call from an ended play.
 * Play again: for every Play again, and every return from Home, the Toy mounts
 * afresh and the previous play's overlay and end state are gone. Source: ADR-0001's lifecycle "Completion → replay/back".
 *
 * The model walks the steps of a history: each wait moves time, each tap
 * changes the play, and each `onComplete` the wrapped Toy recorded (its time
 * and its mount) starts or misses the hold. The Toy's calls are the Shell's
 * input, so the model reads them from the trace; it never reads what the Shell
 * did. The driver mounts the real app on a virtual clock with a counting
 * sound, wraps the Toy so every mount hands out its own `onComplete`, and
 * records a snapshot after each step. Generated histories mix calls from the
 * current and earlier mounts, waits around the hold, Play again, Home from the
 * corner pill or the end state, and coming back. Some stand-ins meet their Goal
 * as they mount, before the Shell's own effects run, and one history in eight
 * plays the real Seal Trace by tracing to its fish. The driver records a thrown
 * error as an observation. Constructed histories reach each edge.
 *
 * Limits. A negative `winDelayMs` is outside every law. Of the real Toys, only
 * Seal Trace is played to its Goal; the other nine call `onComplete` from an
 * effect, a tap, or a timer they clear on unmount, and the stand-in covers
 * each of those paths. What the Toy draws under the overlay is not observed.
 */
import fc from 'fast-check';
import { createElement, useEffect, useRef, useState, type ComponentType } from 'react';
import { act, cleanup, fireEvent, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import { oracleProperty, pass, useOracleClock, violation, type Observation, type Verdict } from '@tanstack/oracles';
import { renderApp } from './test-support/renderApp';
import type { ToyEntry, ToyProps } from './registry';
import type { Sound } from './sound';
import { SealTrace, FISH_AT } from '../toys/seal-trace/SealTrace';

/* --- histories ------------------------------------------------------------- */

type Step =
  | { kind: 'call'; back: number }
  | { kind: 'wait'; ms: number }
  | { kind: 'playAgain' }
  | { kind: 'home' }
  | { kind: 'enter' }
  | { kind: 'endHome' }
  | { kind: 'catch'; fish: number };
/** `eager` is a stand-in that calls `onComplete` as it mounts, before the Shell's own effects run. */
type History = {
  toy: 'stand-in' | 'eager' | 'seal-trace';
  winDelayMs: number | null;
  steps: Step[];
};

/** How long the driver lets a Seal Trace swim run after a Trace. */
const SWIM_MS = 8000;

const wait = fc.integer({ min: 0, max: 4000 }).map(
  (ms): Step => ({ kind: 'wait', ms }),
  (s) => {
    if ((s as Step)?.kind !== 'wait') throw new Error('not a wait');
    return (s as { ms: number }).ms;
  },
);
const call = fc.integer({ min: 0, max: 2 }).map(
  (back): Step => ({ kind: 'call', back }),
  (s) => {
    if ((s as Step)?.kind !== 'call') throw new Error('not a call');
    return (s as { back: number }).back;
  },
);
const catchFish = fc.integer({ min: 0, max: FISH_AT.length - 1 }).map(
  (fish): Step => ({ kind: 'catch', fish }),
  (s) => {
    if ((s as Step)?.kind !== 'catch') throw new Error('not a catch');
    return (s as { fish: number }).fish;
  },
);
const TAPS = ['playAgain', 'home', 'enter', 'endHome'] as const;
const tap = fc.constantFrom(...TAPS).map(
  (kind): Step => ({ kind }),
  (s) => {
    const kind = (s as Step)?.kind;
    if (!TAPS.includes(kind as (typeof TAPS)[number]) || Object.keys(s as object).length !== 1) throw new Error('not a tap');
    return kind as (typeof TAPS)[number];
  },
);
const delay = fc.oneof(
  { arbitrary: fc.constant(null), weight: 1 },
  { arbitrary: fc.constant(0), weight: 1 },
  { arbitrary: fc.integer({ min: 1, max: 3000 }), weight: 4 },
);
const standIn = fc.record({
  toy: fc.constantFrom('stand-in' as const, 'eager' as const),
  winDelayMs: delay,
  steps: fc.array(fc.oneof({ arbitrary: call, weight: 3 }, { arbitrary: wait, weight: 3 }, { arbitrary: tap, weight: 2 }), {
    minLength: 1,
    maxLength: 12,
  }),
});
const sealTrace = fc.record({
  toy: fc.constant('seal-trace' as const),
  winDelayMs: delay,
  steps: fc.array(fc.oneof({ arbitrary: catchFish, weight: 4 }, { arbitrary: wait, weight: 1 }, { arbitrary: tap, weight: 1 }), {
    minLength: 1,
    maxLength: 8,
  }),
});
const arbitrary = fc.oneof({ arbitrary: standIn, weight: 7 }, { arbitrary: sealTrace, weight: 1 });

/* --- the model: the play and the hold --------------------------------------- */

type ToyCall = { step: number; t: number; mount: number };
type Fanfare = { step: number; t: number };
type Snapshot = {
  home: boolean;
  mounts: number;
  overlay: number;
  endState: boolean;
  fanfares: number;
};
type Expected = {
  snapshots: Snapshot[];
  /** Every fanfare, with the step it lands in. */
  fanfares: Fanfare[];
  /** Per step: the play going on after the step's tap (null on Home). */
  play: Array<number | null>;
  /** Per play: when its own Toy first called onComplete, if it did. */
  firstCall: Array<number | null>;
  /** Per play: whether its hold ran out, so it owes one fanfare. */
  celebrated: boolean[];
  /** The calls that came from a mount whose play had ended. */
  ended: ToyCall[];
  /** Calls that came after the current play's first. */
  repeats: ToyCall[];
  /** Holds cut short by Home. */
  leftInHold: number;
};

const toyCalls = (trace: ReadonlyArray<Observation>): ToyCall[] =>
  trace.filter((o) => o.checkpoint === 'toy call').map((o) => o.value as ToyCall);

function model(plan: History, trace: ReadonlyArray<Observation>): Expected {
  const hold = plan.winDelayMs ?? 0;
  const calls = toyCalls(trace);
  let t = 0;
  let home = false;
  let mount = 0;
  let play = 0;
  let due: number | null = null;
  const out: Expected = {
    snapshots: [],
    fanfares: [],
    play: [],
    firstCall: [null],
    celebrated: [false],
    ended: [],
    repeats: [],
    leftInHold: 0,
  };
  const newPlay = () => {
    mount += 1;
    play += 1;
    due = null;
    out.firstCall.push(null);
    out.celebrated.push(false);
  };
  const leave = () => {
    if (due !== null) out.leftInHold += 1;
    home = true;
    due = null;
  };
  /** The Toy's calls in step `i`, and the hold, up to time `end`. Step -1 is the first mount. */
  const run = (i: number, end: number) => {
    const celebrate = (at: number) => {
      out.fanfares.push({ step: i, t: at });
      out.celebrated[play] = true;
      due = null;
    };
    for (const c of calls.filter((x) => x.step === i).sort((a, b) => a.t - b.t)) {
      if (due !== null && due <= c.t) celebrate(due);
      if (home || c.mount !== mount) out.ended.push(c);
      else if (out.firstCall[play] !== null) out.repeats.push(c);
      else {
        out.firstCall[play] = c.t;
        if (hold > 0) due = c.t + hold;
        else celebrate(c.t);
      }
    }
    if (due !== null && due <= end) celebrate(due);
    t = end;
  };
  run(-1, 0);
  plan.steps.forEach((step, i) => {
    const ended = !home && out.celebrated[play];
    if (step.kind === 'home' && !home) leave();
    else if (step.kind === 'endHome' && ended) leave();
    else if (step.kind === 'enter' && home) {
      home = false;
      newPlay();
    } else if (step.kind === 'playAgain' && ended) newPlay();
    run(i, t + (step.kind === 'wait' ? step.ms : step.kind === 'catch' ? SWIM_MS : 0));
    out.play.push(home ? null : play);
    const shown = !home && out.celebrated[play];
    out.snapshots.push({
      home,
      mounts: mount + 1,
      overlay: shown ? 1 : 0,
      endState: shown,
      fanfares: out.fanfares.length,
    });
  });
  return out;
}

/* --- the driver: the real app, a wrapped Toy, a counting sound --------------- */

type Recorder = {
  mounts: number;
  step: number;
  t0: number;
  handles: Array<() => void>;
  observe: (checkpoint: string, value: unknown) => void;
};

/** Wraps a Toy so each mount hands out its own `onComplete` and records every call. */
function wrap(Inner: ComponentType<ToyProps>, rec: Recorder): ComponentType<ToyProps> {
  return function Wrapped(props: ToyProps) {
    const [mount] = useState(() => rec.mounts++);
    const latest = useRef(props.onComplete);
    const [onComplete] = useState(() => () => {
      rec.observe('toy call', {
        step: rec.step,
        t: Date.now() - rec.t0,
        mount,
      });
      latest.current();
    });
    latest.current = props.onComplete;
    rec.handles[mount] = onComplete;
    return createElement(Inner, { ...props, onComplete });
  };
}

const StandIn = () => createElement('div', null, 'stand-in');
/** Calls `onComplete` in its mount effect, which runs before the Shell's own. */
function Eager({ onComplete }: ToyProps) {
  useEffect(() => onComplete(), [onComplete]);
  return createElement('div', null, 'eager');
}

/** A Trace that ends on fish `i`, as Seal Trace's own tests draw one. */
function traceTo(i: number) {
  const W = Math.min(window.innerWidth, 520);
  const H = window.innerHeight;
  const f = { x: FISH_AT[i][0] * W, y: FISH_AT[i][1] * H };
  const a = { x: f.x - 30, y: f.y + 40 };
  const b = { x: f.x + 30, y: f.y };
  const pts = [0, 0.25, 0.5, 0.75, 1].map((s) => ({
    x: a.x + (b.x - a.x) * s,
    y: a.y + (b.y - a.y) * s,
  }));
  const main = screen.getByRole('main');
  fireEvent.pointerDown(main, {
    clientX: pts[0].x,
    clientY: pts[0].y,
    pointerId: 1,
  });
  for (const p of pts.slice(1)) fireEvent.pointerMove(main, { clientX: p.x, clientY: p.y, pointerId: 1 });
  fireEvent.pointerUp(main, { clientX: b.x, clientY: b.y, pointerId: 1 });
}

const advance = (ms: number) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });

async function driver(plan: History, observe: (checkpoint: string, value: unknown) => void) {
  // Seal Trace runs many short timers (swim, splashes, idle demo) in a legal play.
  const clock = useOracleClock({ maxTimers: 50_000 });
  const random = vi.spyOn(Math, 'random').mockReturnValue(0.5);
  const rec: Recorder = {
    mounts: 0,
    step: -1,
    t0: Date.now(),
    handles: [],
    observe,
  };
  const fanfares: Fanfare[] = [];
  const noop = () => {};
  const sound = new Proxy(
    {},
    {
      get: (_, key) =>
        key === 'celebrate' ? () => fanfares.push({ step: rec.step, t: Date.now() - rec.t0 }) : key === 'isMuted' ? () => false : noop,
    },
  ) as Sound;
  const title = plan.toy === 'seal-trace' ? 'Seal Trace' : 'Stand-in';
  const toy: ToyEntry = {
    id: 'oracle-toy',
    title,
    component: wrap(plan.toy === 'seal-trace' ? SealTrace : plan.toy === 'eager' ? Eager : StandIn, rec),
    ...(plan.winDelayMs === null ? {} : { winDelayMs: plan.winDelayMs }),
  };
  try {
    // Production's errors are observations: law `completion once` holds that a valid play does not throw.
    try {
      const router = renderApp('/toy/oracle-toy', { toys: [toy], sound });
      await advance(0);
      for (const [i, step] of plan.steps.entries()) {
        rec.step = i;
        const onHome = router.state.location.pathname === '/';
        if (step.kind === 'call') {
          const handle = rec.handles[Math.max(0, rec.mounts - 1 - step.back)];
          await act(async () => handle?.());
        } else if (step.kind === 'wait') {
          await advance(step.ms);
        } else if (step.kind === 'catch') {
          if (!onHome) act(() => traceTo(step.fish));
          await advance(SWIM_MS);
        } else if (step.kind === 'home') {
          const pill = screen.queryAllByRole('button', { name: 'Home' }).find((b) => !b.closest('[data-testid="end-state"]'));
          if (pill) await act(async () => pill.click());
          await advance(0);
        } else if (step.kind === 'enter') {
          const card = screen.queryByRole('link', { name: new RegExp(title) });
          if (card) await act(async () => card.click());
          await advance(0);
        } else {
          const endState = screen.queryByTestId('end-state');
          const name = step.kind === 'playAgain' ? 'Play again' : 'Home';
          const button = endState && within(endState).queryByRole('button', { name });
          if (button) await act(async () => button.click());
          await advance(0);
        }
        observe('snapshot', {
          home: router.state.location.pathname === '/',
          mounts: rec.mounts,
          overlay: screen.queryAllByText('You did it!').length,
          endState: screen.queryByTestId('end-state') !== null,
          fanfares: fanfares.length,
        });
      }
    } catch (error) {
      observe('error', String(error));
    }
    observe('fanfares', fanfares);
  } finally {
    cleanup();
    random.mockRestore();
    clock.release();
  }
}

/* --- reach -------------------------------------------------------------------- */

const STATES = [
  'no hold',
  'hold runs out',
  'repeat call',
  'left during the hold',
  'call from an ended play',
  'play again',
  'second visit',
  'no call, long wait',
  'real Toy reaches its Goal',
  'call while mounting',
  'Home from the end state',
] as const;

function reached(plan: History, _trace: ReadonlyArray<Observation>, expected: Expected): string[] {
  const states: string[] = [];
  const held = (plan.winDelayMs ?? 0) > 0;
  if (!held && expected.fanfares.length > 0) states.push('no hold');
  if (held && expected.fanfares.length > 0) states.push('hold runs out');
  if (expected.repeats.length > 0) states.push('repeat call');
  if (expected.leftInHold > 0) states.push('left during the hold');
  if (expected.ended.length > 0) states.push('call from an ended play');
  const taps = plan.steps.map((s, i) => [s.kind, expected.play[i], i > 0 ? expected.play[i - 1] : 0] as const);
  if (taps.some(([k, now, before]) => k === 'playAgain' && now !== before)) states.push('play again');
  if (taps.some(([k, now, before]) => k === 'enter' && now !== before)) states.push('second visit');
  const waited = plan.steps.reduce((sum, s) => sum + (s.kind === 'wait' ? s.ms : 0), 0);
  if (expected.firstCall.every((c) => c === null) && waited >= 30_000) states.push('no call, long wait');
  if (plan.toy === 'seal-trace' && expected.firstCall.some((c) => c !== null)) states.push('real Toy reaches its Goal');
  if (plan.toy === 'eager' && expected.fanfares.length > 0) states.push('call while mounting');
  if (taps.some(([k, now, before]) => k === 'endHome' && now === null && before !== null)) states.push('Home from the end state');
  return states;
}

/* --- constructed histories ------------------------------------------------- */

const s = {
  call: (back = 0): Step => ({ kind: 'call', back }),
  wait: (ms: number): Step => ({ kind: 'wait', ms }),
  home: { kind: 'home' } as Step,
  enter: { kind: 'enter' } as Step,
  again: { kind: 'playAgain' } as Step,
  fish: (fish: number): Step => ({ kind: 'catch', fish }),
  endHome: { kind: 'endHome' } as Step,
};
const constructed = [
  {
    name: 'Seal Trace played to its Goal',
    enters: ['real Toy reaches its Goal', 'hold runs out'],
    build: (): History => ({
      toy: 'seal-trace',
      winDelayMs: 1200,
      steps: [s.fish(0), s.fish(1), s.fish(2), s.fish(3), s.wait(3000)],
    }),
  },
  {
    name: 'repeat calls around the hold',
    enters: ['repeat call', 'hold runs out'],
    build: (): History => ({
      toy: 'stand-in',
      winDelayMs: 300,
      steps: [s.call(), s.wait(100), s.call(), s.call(), s.wait(200), s.call(), s.wait(1000), s.call()],
    }),
  },
  {
    name: 'no hold',
    enters: ['no hold', 'repeat call'],
    build: (): History => ({
      toy: 'stand-in',
      winDelayMs: null,
      steps: [s.call(), s.call(), s.wait(500)],
    }),
  },
  {
    name: 'a zero hold',
    enters: ['no hold'],
    build: (): History => ({
      toy: 'stand-in',
      winDelayMs: 0,
      steps: [s.call(), s.wait(1)],
    }),
  },
  {
    name: 'Home during the hold',
    enters: ['left during the hold'],
    build: (): History => ({
      toy: 'stand-in',
      winDelayMs: 1000,
      steps: [s.call(), s.wait(400), s.home, s.wait(2000)],
    }),
  },
  {
    name: 'a call from the play before Play again',
    enters: ['call from an ended play', 'play again', 'hold runs out'],
    build: (): History => ({
      toy: 'stand-in',
      winDelayMs: 300,
      steps: [s.call(), s.wait(300), s.again, s.call(1), s.wait(1000)],
    }),
  },
  {
    name: 'a call after going Home',
    enters: ['call from an ended play'],
    build: (): History => ({
      toy: 'stand-in',
      winDelayMs: 300,
      steps: [s.home, s.call(), s.wait(1000)],
    }),
  },
  {
    name: 'a call from the first visit on the second',
    enters: ['call from an ended play', 'second visit'],
    build: (): History => ({
      toy: 'stand-in',
      winDelayMs: null,
      steps: [s.home, s.enter, s.call(1), s.wait(500)],
    }),
  },
  {
    name: 'Play again, then the Goal again',
    enters: ['play again', 'hold runs out'],
    build: (): History => ({
      toy: 'stand-in',
      winDelayMs: 300,
      steps: [s.call(), s.wait(300), s.again, s.wait(50), s.call(), s.wait(300)],
    }),
  },
  {
    name: 'a Toy that meets its Goal as it mounts',
    enters: ['call while mounting', 'hold runs out', 'play again'],
    build: (): History => ({
      toy: 'eager',
      winDelayMs: 300,
      steps: [s.wait(300), s.again, s.wait(300)],
    }),
  },
  {
    name: 'Home from the end state, during the next hold',
    enters: ['Home from the end state', 'no hold', 'second visit'],
    build: (): History => ({
      toy: 'stand-in',
      winDelayMs: 0,
      steps: [s.call(), s.endHome, s.enter, s.wait(10)],
    }),
  },
  {
    name: 'a long wait with no call',
    enters: ['no call, long wait'],
    build: (): History => ({
      toy: 'stand-in',
      winDelayMs: 300,
      steps: [s.wait(4000), ...Array.from({ length: 11 }, () => s.wait(4000))],
    }),
  },
];

/* --- check helpers ------------------------------------------------------------ */

const snapshots = (trace: ReadonlyArray<Observation>) => trace.filter((o) => o.checkpoint === 'snapshot').map((o) => o.value as Snapshot);
const heard = (trace: ReadonlyArray<Observation>) => (trace.find((o) => o.checkpoint === 'fanfares')?.value as Fanfare[] | undefined) ?? [];
/** Swaps the value of the `n`th observation at `checkpoint`. */
const replaceAt = (trace: ReadonlyArray<Observation>, checkpoint: string, n: number, value: (old: unknown) => unknown) => {
  let seen = -1;
  return trace.map((o) => (o.checkpoint === checkpoint && ++seen === n ? { checkpoint, value: value(o.value) } : o));
};

const histories = {
  arbitrary,
  states: STATES,
  runs: 25,
  fixedSeeds: [4271],
  constructed,
};
const NEGATIVE = 'A negative winDelayMs is not generated. Of the real Toys, only Seal Trace is played to its Goal.';
const SEAL = { constructed: 'Seal Trace played to its Goal' } as const;
const REPEATS = { constructed: 'repeat calls around the hold' } as const;

/* --- the laws ------------------------------------------------------------------ */

oracleProperty({
  id: 'completion once',
  owns: ['src/shell/ToyHost.tsx'],
  law: {
    statement:
      'For every play, however often and whenever the Toy calls onComplete, the fanfare plays at most once and the overlay shows at most once, and a play whose hold ran out has exactly one fanfare. This includes a real Toy played to its Goal, and no step of a valid play throws.',
    authority:
      'ADR-0001 amendment: "`onComplete` remains a one-shot signal"; "Confetti, the celebratory sound, and the end state (Play again / Home) are the Shell\'s".',
    limits: NEGATIVE,
  },
  histories,
  model,
  reached,
  driver,
  check(plan, trace, expected): Verdict {
    const law = 'completion once';
    const error = trace.find((o) => o.checkpoint === 'error');
    if (error)
      return violation('error', 'a valid play threw', law, {
        actual: error.value,
        expected: 'no throw',
      });
    const got = snapshots(trace);
    for (const [i, snap] of got.entries()) {
      if (snap.overlay > 1)
        return violation(`step ${i}`, 'the overlay shows more than once', law, {
          actual: snap.overlay,
          expected: 1,
        });
    }
    const perPlay = new Map<number, number>();
    for (const f of heard(trace)) {
      const play = f.step < 0 ? 0 : expected.play[f.step];
      if (play === null || play === undefined) continue;
      perPlay.set(play, (perPlay.get(play) ?? 0) + 1);
    }
    for (const [play, n] of perPlay)
      if (n > 1)
        return violation(`play ${play}`, 'more than one fanfare in one play', law, { actual: { fanfares: n, toy: plan.toy }, expected: 1 });
    for (const [play, owed] of expected.celebrated.entries())
      if (owed && (perPlay.get(play) ?? 0) !== 1)
        return violation(`play ${play}`, 'a play whose hold ran out has no fanfare', law, { actual: perPlay.get(play) ?? 0, expected: 1 });
    return pass;
  },
  calibrations: [
    {
      name: 'a second fanfare',
      law: 'completion once',
      history: REPEATS,
      corrupt: (t) => replaceAt(t, 'fanfares', 0, (v) => [...(v as Fanfare[]), ...(v as Fanfare[])]),
    },
    {
      name: 'no fanfare at all',
      law: 'completion once',
      history: SEAL,
      corrupt: (t) => replaceAt(t, 'fanfares', 0, () => []),
    },
    {
      name: 'a crash',
      law: 'completion once',
      history: REPEATS,
      corrupt: (t) => [...t, { checkpoint: 'error', value: 'TypeError: liveRef is undefined' }],
    },
    {
      name: 'two overlays',
      law: 'completion once',
      history: REPEATS,
      corrupt: (t) =>
        replaceAt(t, 'snapshot', 7, (v) => ({
          ...(v as Snapshot),
          overlay: 2,
        })),
    },
  ],
});

oracleProperty({
  id: 'completion hold',
  owns: ['src/shell/ToyHost.tsx'],
  law: {
    statement:
      "For every winDelayMs of 0 or more, or none, the fanfare plays exactly winDelayMs after the play's first onComplete, and the overlay and end state show from the same step while the play goes on.",
    authority:
      'src/shell/registry.ts, winDelayMs: the "grace period, in milliseconds, the Shell waits AFTER the Toy fires `onComplete` before it celebrates (sound) and raises the Completion overlay"; "Omitted → no hold".',
    limits: NEGATIVE,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const law = 'completion hold';
    const got = heard(trace);
    for (const want of expected.fanfares) {
      if (!got.some((f) => f.t === want.t))
        return violation(`step ${want.step}`, 'the fanfare is not winDelayMs after the first onComplete', law, {
          actual: got.map((f) => f.t),
          expected: want.t,
        });
    }
    for (const f of got) {
      const play = f.step < 0 ? 0 : expected.play[f.step];
      if (play !== null && play !== undefined && expected.celebrated[play] && !expected.fanfares.some((w) => w.t === f.t))
        return violation(`step ${f.step}`, 'a fanfare off the hold', law, {
          actual: f.t,
          expected: expected.fanfares.map((w) => w.t),
        });
    }
    for (const [i, snap] of snapshots(trace).entries()) {
      const want = expected.snapshots[i];
      const play = expected.play[i];
      if (play === null || play === undefined || expected.firstCall[play] === null) continue;
      if (snap.overlay > 0 !== want.endState || snap.endState !== want.endState)
        return violation(`step ${i}`, 'the overlay does not land with the fanfare', law, { actual: snap, expected: want });
    }
    return pass;
  },
  calibrations: [
    {
      name: 'a fanfare a millisecond early',
      law: 'completion hold',
      history: REPEATS,
      corrupt: (t) => replaceAt(t, 'fanfares', 0, (v) => (v as Fanfare[]).map((f) => ({ ...f, t: f.t - 1 }))),
    },
    {
      name: 'an overlay before the hold ends',
      law: 'completion hold',
      history: REPEATS,
      corrupt: (t) =>
        replaceAt(t, 'snapshot', 1, (v) => ({
          ...(v as Snapshot),
          overlay: 1,
          endState: true,
        })),
    },
  ],
});

oracleProperty({
  id: 'completion goal first',
  owns: ['src/shell/ToyHost.tsx'],
  law: {
    statement:
      'For every play, nothing celebrates before its own Toy calls onComplete: no fanfare, no overlay and no end state, whatever time passes.',
    authority:
      'ADR-0001: "there is no timer cutoff and no failure/lose state"; "Individual toys must not implement their own timeouts or fail states."',
    limits: NEGATIVE,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const law = 'completion goal first';
    for (const f of heard(trace)) {
      const play = f.step < 0 ? 0 : expected.play[f.step];
      if (play === null || play === undefined) continue;
      const first = expected.firstCall[play];
      if (first === null || f.t < first)
        return violation(`step ${f.step}`, 'a fanfare before this play met its Goal', law, { actual: f.t, expected: first ?? 'none' });
    }
    for (const [i, snap] of snapshots(trace).entries()) {
      const play = expected.play[i];
      if (play === null || play === undefined || expected.firstCall[play] !== null) continue;
      if (snap.overlay > 0 || snap.endState)
        return violation(`step ${i}`, 'an end state before this play met its Goal', law, { actual: snap, expected: 'nothing' });
    }
    return pass;
  },
  calibrations: [
    {
      name: 'a fanfare on a timer',
      law: 'completion goal first',
      history: { constructed: 'a long wait with no call' },
      corrupt: (t) => replaceAt(t, 'fanfares', 0, () => [{ step: 3, t: 15_000 }]),
    },
    {
      name: 'an end state on a timer',
      law: 'completion goal first',
      history: { constructed: 'a long wait with no call' },
      corrupt: (t) =>
        replaceAt(t, 'snapshot', 5, (v) => ({
          ...(v as Snapshot),
          endState: true,
        })),
    },
  ],
});

oracleProperty({
  id: 'completion ended play',
  owns: ['src/shell/ToyHost.tsx'],
  law: {
    statement:
      'For every play that has ended, by Play again or by going Home, nothing it does afterwards makes a fanfare or an overlay: neither a hold that was running nor a late onComplete.',
    authority:
      'Decision by JP Yepez (GitHub jpyepez), 2026-12-11: the Shell ignores a call from an ended play. src/shell/ToyHost.tsx: the hold "is cleared on unmount".',
    limits: NEGATIVE,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const law = 'completion ended play';
    const got = snapshots(trace);
    for (const f of heard(trace)) {
      if (f.step >= 0 && expected.play[f.step] === null)
        return violation(`step ${f.step}`, 'a fanfare after leaving the Toy', law, { actual: f.t, expected: 'none on Home' });
    }
    // A late call may start a hold that lands steps later, so every step after it,
    // up to the next tap that changes the play, must match the model.
    for (const c of expected.ended) {
      const play = expected.play[Math.max(c.step, 0)];
      for (let j = Math.max(c.step, 0); j < got.length && expected.play[j] === play; j++) {
        const after = got[j];
        const want = expected.snapshots[j];
        if (after.fanfares !== want.fanfares || after.overlay !== want.overlay)
          return violation(`step ${j}`, 'a call from an ended play celebrated', law, { actual: { call: c, after }, expected: want });
      }
    }
    return pass;
  },
  calibrations: [
    {
      name: 'a fanfare on Home',
      law: 'completion ended play',
      history: { constructed: 'Home during the hold' },
      corrupt: (t) => replaceAt(t, 'fanfares', 0, () => [{ step: 3, t: 1000 }]),
    },
    {
      name: 'an old play celebrates the new one',
      law: 'completion ended play',
      history: { constructed: 'a call from the play before Play again' },
      // The old play's call (step 3) starts a 300 ms hold that would land in the wait (step 4).
      corrupt: (t) =>
        replaceAt(t, 'snapshot', 4, (v) => ({
          ...(v as Snapshot),
          overlay: 1,
          fanfares: (v as Snapshot).fanfares + 1,
        })),
    },
  ],
});

oracleProperty({
  id: 'completion play again',
  owns: ['src/shell/ToyHost.tsx'],
  law: {
    statement: 'For every Play again, and every return to the Toy from Home, the Toy mounts afresh, and the previous play\'s overlay and end state are gone.',
    authority:
      'ADR-0001: the Shell owns "entry → play → Goal met → Completion → replay/back"; src/shell/completion-lifecycle.test.tsx, "resets the Toy on Play again".',
    limits: NEGATIVE,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const law = 'completion play again';
    for (const [i, snap] of snapshots(trace).entries()) {
      const want = expected.snapshots[i];
      if (snap.mounts !== want.mounts || snap.home !== want.home)
        return violation(`step ${i}`, 'the Toy did not mount afresh', law, {
          actual: snap,
          expected: want,
        });
      const fresh = i > 0 && expected.play[i] !== null && expected.play[i] !== expected.play[i - 1];
      // Only the new play's own Goal may raise the end state again (a Toy can meet it as it mounts).
      if (fresh && (snap.overlay !== want.overlay || snap.endState !== want.endState))
        return violation(`step ${i}`, 'the end state outlived Play again', law, { actual: snap, expected: want });
    }
    return pass;
  },
  calibrations: [
    {
      name: 'no remount',
      law: 'completion play again',
      history: { constructed: 'Play again, then the Goal again' },
      corrupt: (t) => replaceAt(t, 'snapshot', 2, (v) => ({ ...(v as Snapshot), mounts: 1 })),
    },
    {
      name: 'the overlay stays',
      law: 'completion play again',
      history: { constructed: 'Play again, then the Goal again' },
      corrupt: (t) =>
        replaceAt(t, 'snapshot', 2, (v) => ({
          ...(v as Snapshot),
          overlay: 1,
          endState: true,
        })),
    },
  ],
});
