// @vitest-environment node
/**
 * This oracle owns the promise that a derived colour stays a colour: `shade`
 * and `tint` move lightness, chroma and hue by what the caller asked and land
 * inside the OKLCH domain, `deltaL` measures the lightness gap, and `css`
 * prints a valid `oklch()` string. It owns `shade`, `tint`, `deltaL` and `css`
 * in `src/shell/art/oklch.ts`.
 *
 * ```ts
 * shade({ l: 0.5, c: 0.22, h: 40 }, { dl: 0.12, hueRotate: 24, dc: 0.02 }) // → { l: 0.38, c: 0.24, h: 64 }
 * shade({ l: 0.95, c: 0.05, h: 80 }, { dl: -0.1, hueRotate: 0, dc: 0 })    // → l: 1, not 1.05
 * tint({ l: 0.03, c: 0.02, h: 80 }, { dl: -0.06, hueRotate: 10 })          // → l: 0, not -0.03
 * shade({ l: 0.5, c: 0.1, h: 300 }, { dl: 0, hueRotate: -700, dc: 0 }).h    // → 320, not -40
 * css({ l: 0.5, c: 0.1, h: 359.97 })                                       // → 'oklch(0.500 0.100 360.0)'
 * css({ l: 0.5, c: Infinity, h: 0 })                                       // → 'oklch(0.500 1.000 0.0)'
 * ```
 *
 * Why can a highlight come out darker than black? Toys call `tint` with a
 * negative `dl` to darken a colour a little off the paper (a bird's belly), and
 * `shade` with a negative `dl` would lighten. Each helper guarded only the end
 * its name points at, so the other end leaked: `tint` gave lightness -0.03, and
 * every ΔL measured on it described a colour the screen cannot show.
 *
 * Three parts decide the answer. The move is base + the caller's offsets. The
 * clamp holds lightness in 0..1 and chroma at 0 or above. The wrap brings hue
 * back into 0..360 however many turns the rotation makes.
 *
 * Shade: for every base colour with lightness 0..1, chroma ≥ 0 and hue
 * 0..360, and every finite `dl`, `dc` and `hueRotate`, `shade` returns
 * lightness base − `dl` clamped to 0..1, chroma base + `dc` and at least 0,
 * and hue base + `hueRotate` wrapped into 0..360. Tint: the same, with
 * lightness base + `dl` and chroma unchanged. Source: RULE 8, a shadow is
 * "darker, hue-rotated toward the ambient" (oklch.ts, shade), and `tint` is
 * "the highlight counterpart"; decisions by JP Yepez (GitHub jpyepez),
 * 2026-12-06: lightness is clamped at both ends, hue wraps for every
 * rotation, and `dc` is the caller's choice, so a negative one lowers chroma.
 * ΔL: `deltaL(a, b)` is |a.l − b.l|, the same either way round. Source:
 * "Perceptual lightness distance — RULE 3's ΔL assertion" (oklch.ts, deltaL).
 * CSS: `css` prints `oklch(L C H)` with L and C to three places and H to one,
 * each within half its last place of the colour, chroma capped at 1, and no
 * number negative. Source: the CSS Color 4 `oklch()` syntax, which `tokens.ts`
 * feeds straight to the browser; decision by JP Yepez (GitHub jpyepez),
 * 2026-12-07: chroma prints capped at 1. The browser lowers chroma onto the
 * screen's gamut and keeps lightness and hue, so any chroma past about 0.4
 * draws the same colour, while 1e21 would print as `1e+21` and Infinity as
 * `Infinity`, which CSS rejects. No throw: each call returns a colour in the domain, a
 * number, or a string.
 *
 * The model applies each law sentence to the history's numbers. It wraps hue
 * with a floor, not a remainder, and compares hues as angles, so a 359.9999…
 * that rounds to 360 is the same hue as 0; its tolerance grows with the size of
 * base + rotation, because a float sum that large carries no finer hue. The
 * driver observes `shade` and `tint` on one base, `deltaL` both ways round and
 * against the base itself, and `css` of the base, the shade and the tint, so
 * a derived colour reaches `css` the way a palette passes one. The histories
 * spread lightness, chroma, hue and the offsets evenly, with float edges, huge
 * offsets and chroma up to Infinity mixed in. Constructed histories reach each
 * clamp, rotations past a full turn either way, a drained chroma, the house
 * shadow, a hue that prints as 360, and a chroma too large to print.
 *
 * Limits. Lightness outside 0..1, negative chroma and hue outside 0..360 in
 * the base are outside every law: decision by JP Yepez (GitHub jpyepez),
 * 2026-12-06, the helpers accept only that domain. Non-finite offsets are not
 * generated. `toGamut`, `hex`, `srgb`, `outOfGamut` and `inkOverPaper` belong to
 * the landing oracle.
 */
import fc from 'fast-check';
import { differs, oracleProperty, pass, violation, type Observation, type Verdict } from '@tanstack/oracles';
import { css, deltaL, shade, tint, type Oklch } from './oklch';

type History = { base: Oklch; other: Oklch; dl: number; dc: number; hueRotate: number };
type Expected = {
  shade: Oklch;
  tint: Oklch;
  /** The unwrapped hue both helpers rotate to: base + rotation. */
  turned: number;
  deltaL: number;
};

/* --- the model: each law sentence applied to the history's numbers -------- */

/** The clamp: lightness held in 0..1. */
const unit = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
/** The wrap: an angle brought into 0..360 by whole turns. */
const wrap = (deg: number) => deg - 360 * Math.floor(deg / 360);

function model(plan: History): Expected {
  const { base, dl, dc, hueRotate } = plan;
  const turned = base.h + hueRotate;
  const h = wrap(turned);
  return {
    shade: { l: unit(base.l - dl), c: Math.max(0, base.c + dc), h },
    tint: { l: unit(base.l + dl), c: base.c, h },
    turned,
    deltaL: Math.abs(base.l - plan.other.l),
  };
}

/** How far apart two hues are, as angles: 0 and 360 are the same hue. */
const angleGap = (a: number, b: number) => {
  const d = wrap(a - b);
  return Math.min(d, 360 - d);
};
/** A hue is owed only to the precision its float sum carries. */
const hueTolerance = (turned: number) => 1e-12 * Math.max(360, Math.abs(turned));

/* --- histories ------------------------------------------------------------ */

/** Evenly spread values on a grid of `steps` between `from` and `to`, taken back exactly. */
const grid = (from: number, to: number, steps: number) =>
  fc.integer({ min: 0, max: steps }).map(
    (n) => from + (n / steps) * (to - from),
    (v) => {
      const n = typeof v === 'number' ? Math.round(((v - from) / (to - from)) * steps) : NaN;
      if (!(n >= 0 && n <= steps && from + (n / steps) * (to - from) === v)) throw new Error('not on the grid');
      return n;
    },
  );
const finite = fc.double({ noNaN: true, noDefaultInfinity: true });
const colour = fc.record({
  l: fc.oneof({ arbitrary: grid(0, 1, 1e6), weight: 5 }, { arbitrary: fc.double({ min: 0, max: 1, noNaN: true }), weight: 1 }),
  c: fc.oneof(
    { arbitrary: grid(0, 0.4, 4e5), weight: 6 },
    { arbitrary: fc.double({ min: 0, max: 0.5, noNaN: true }), weight: 1 },
    { arbitrary: fc.double({ min: 0.5, noNaN: true }), weight: 1 },
  ),
  h: fc.oneof(
    { arbitrary: grid(0, 359.999, 359999), weight: 5 },
    { arbitrary: fc.double({ min: 0, max: 360, maxExcluded: true, noNaN: true }), weight: 1 },
  ),
});
const offset = (span: number) =>
  fc.oneof({ arbitrary: grid(-span, span, 2e6), weight: 5 }, { arbitrary: finite, weight: 1 });
const arbitrary = fc.record({ base: colour, other: colour, dl: offset(1), dc: offset(0.4), hueRotate: offset(1080) });

const STATES = [
  'shade clamps at 0',
  'shade clamps at 1',
  'tint clamps at 0',
  'tint clamps at 1',
  'chroma clamps at 0',
  'rotation below one turn back',
  'rotation past one turn forward',
  'inside every clamp',
  'equal lightness',
  'css hue prints as 360',
  'chroma too large to print',
] as const;

const constructed = [
  {
    name: 'the house shadow of the lab sparrow',
    enters: ['inside every clamp'],
    build: (base: History): History => ({ ...base, base: { l: 0.5, c: 0.22, h: 40 }, dl: 0.12, dc: 0.02, hueRotate: 24 }),
  },
  {
    name: 'a shade with negative dl past white',
    enters: ['shade clamps at 1'],
    build: (base: History): History => ({ ...base, base: { l: 0.95, c: 0.05, h: 80 }, dl: -0.1, dc: 0, hueRotate: 0 }),
  },
  {
    name: 'a tint with negative dl below black',
    enters: ['tint clamps at 0'],
    build: (base: History): History => ({ ...base, base: { l: 0.03, c: 0.02, h: 80 }, dl: -0.06, dc: 0, hueRotate: 10 }),
  },
  {
    name: 'a deep shadow and a bright highlight',
    enters: ['shade clamps at 0', 'tint clamps at 1'],
    build: (base: History): History => ({ ...base, base: { l: 0.5, c: 0.1, h: 200 }, dl: 0.75, dc: 0, hueRotate: 0 }),
  },
  {
    name: 'two turns backwards',
    enters: ['rotation below one turn back'],
    build: (base: History): History => ({ ...base, base: { l: 0.5, c: 0.1, h: 300 }, dl: 0, dc: 0, hueRotate: -700 }),
  },
  {
    name: 'three turns forwards',
    enters: ['rotation past one turn forward'],
    build: (base: History): History => ({ ...base, base: { l: 0.5, c: 0.1, h: 300 }, dl: 0, dc: 0, hueRotate: 1000 }),
  },
  {
    name: 'a chroma drained below grey',
    enters: ['chroma clamps at 0'],
    build: (base: History): History => ({ ...base, base: { l: 0.5, c: 0.05, h: 0 }, dl: 0.1, dc: -0.1, hueRotate: 0 }),
  },
  {
    name: 'a hue that prints as 360',
    enters: ['css hue prints as 360'],
    build: (base: History): History => ({ ...base, base: { l: 0.5, c: 0.1, h: 359.97 }, dl: 0, dc: 0, hueRotate: 0 }),
  },
  {
    name: 'a colour against itself',
    enters: ['equal lightness'],
    build: (base: History): History => ({ ...base, other: base.base }),
  },
  {
    name: 'a chroma too large to print',
    enters: ['chroma too large to print'],
    build: (base: History): History => ({ ...base, base: { l: 0.5, c: 1e21, h: 0 }, dl: 0, dc: 0, hueRotate: 0 }),
  },
];

function reached(plan: History): string[] {
  const { base, dl, dc, hueRotate } = plan;
  const states: string[] = [];
  if (base.l - dl < 0) states.push('shade clamps at 0');
  if (base.l - dl > 1) states.push('shade clamps at 1');
  if (base.l + dl < 0) states.push('tint clamps at 0');
  if (base.l + dl > 1) states.push('tint clamps at 1');
  if (base.c + dc < 0) states.push('chroma clamps at 0');
  if (base.h + hueRotate < -360) states.push('rotation below one turn back');
  if (base.h + hueRotate >= 720) states.push('rotation past one turn forward');
  if (Math.abs(dl) <= base.l && Math.abs(dl) <= 1 - base.l && base.c + dc >= 0) states.push('inside every clamp');
  if (base.l === plan.other.l) states.push('equal lightness');
  if (base.h >= 359.95) states.push('css hue prints as 360');
  if (base.c >= 1e21) states.push('chroma too large to print');
  return states;
}

/* --- the driver: the public calls, recorded as data ----------------------- */

function attempt(observe: (checkpoint: string, value: unknown) => void, checkpoint: string, call: () => unknown) {
  try {
    observe(checkpoint, call());
  } catch (error) {
    observe(checkpoint, { threw: String(error) });
  }
}

function driver(plan: History, observe: (checkpoint: string, value: unknown) => void) {
  const { base, other, dl, dc, hueRotate } = plan;
  attempt(observe, 'shade', () => shade(base, { dl, hueRotate, dc }));
  attempt(observe, 'tint', () => tint(base, { dl, hueRotate }));
  attempt(observe, 'deltaL', () => deltaL(base, other));
  attempt(observe, 'deltaL reversed', () => deltaL(other, base));
  attempt(observe, 'deltaL itself', () => deltaL(base, base));
  attempt(observe, 'css base', () => css(base));
  // Derived colours reach css the way a palette passes them: straight from the helper.
  attempt(observe, 'css shade', () => css(shade(base, { dl, hueRotate, dc })));
  attempt(observe, 'css tint', () => css(tint(base, { dl, hueRotate })));
}

/* --- the check helpers ---------------------------------------------------- */

const seen = (trace: ReadonlyArray<Observation>, checkpoint: string) =>
  trace.find((o) => o.checkpoint === checkpoint)?.value;
const replace = (trace: ReadonlyArray<Observation>, checkpoint: string, value: (old: unknown) => unknown) =>
  trace.map((o) => (o.checkpoint === checkpoint ? { checkpoint, value: value(o.value) } : o));

/** One derived colour against the model's: lightness and chroma exactly, hue as an angle in 0..360. */
function sameColour(checkpoint: string, law: string, got: unknown, want: Oklch, turned: number): Verdict | undefined {
  const g = got as Partial<Oklch> | undefined;
  if (g?.l !== want.l) return violation(checkpoint, 'lightness is not base ± dl clamped to 0..1', law, { actual: g?.l, expected: want.l });
  if (g.c !== want.c) return violation(checkpoint, 'chroma is not the law’s chroma', law, { actual: g.c, expected: want.c });
  if (!(typeof g.h === 'number' && g.h >= 0 && g.h < 360))
    return violation(checkpoint, 'hue is outside 0..360', law, { actual: g.h, expected: want.h });
  if (!(angleGap(g.h, want.h) <= hueTolerance(turned)))
    return violation(checkpoint, 'hue is not base + rotation', law, { actual: g.h, expected: want.h });
  return undefined;
}

/** The CSS Color 4 `oklch()` form, with the places `css` promises. */
/** Chroma prints capped at 1 (decision by JP Yepez, GitHub jpyepez, 2026-12-07). */
const CSS = /^oklch\((\d\.\d{3}) (\d+\.\d{3}) (\d+\.\d)\)$/;
function printed(checkpoint: string, law: string, got: unknown, want: Oklch, hueSlack = 0): Verdict | undefined {
  const m = typeof got === 'string' ? CSS.exec(got) : null;
  if (!m) return violation(checkpoint, 'not a valid oklch() string', law, { actual: got, expected: 'oklch(L C H)' });
  const [L, C, H] = [Number(m[1]), Number(m[2]), Number(m[3])];
  // Half a last place, plus the float error of printing a number near a rounding edge.
  if (!(Math.abs(L - want.l) <= 0.0005 + 1e-12 && Math.abs(C - Math.min(want.c, 1)) <= 0.0005 + 1e-12 && angleGap(H, want.h) <= Math.max(0.05 + 1e-9, hueSlack)))
    return violation(checkpoint, 'a printed number is not the colour’s', law, { actual: [L, C, H], expected: [want.l, want.c, want.h] });
  return undefined;
}

const histories = { arbitrary, states: STATES, runs: 100, fixedSeeds: [4271], constructed };
const SPARROW = { constructed: 'the house shadow of the lab sparrow' } as const;
const ITSELF = { constructed: 'a colour against itself' } as const;
const DOMAIN = 'Lightness outside 0..1, negative chroma and hue outside 0..360 in the base (decision by JP Yepez, GitHub jpyepez, 2026-12-06). Non-finite offsets are not generated.';
const DECIDED = 'Decisions by JP Yepez (GitHub jpyepez), 2026-12-06: lightness is clamped at both ends, hue wraps for every rotation, and dc is the caller’s choice.';

/* --- the laws -------------------------------------------------------------- */

oracleProperty({
  id: 'oklch shade',
  owns: ['src/shell/art/oklch.ts#shade', 'src/shell/art/oklch.ts#tint', 'src/shell/art/oklch.ts#deltaL', 'src/shell/art/oklch.ts#css'],
  law: {
    statement:
      'For every base colour in the domain and every finite dl, dc and hueRotate, shade returns lightness base − dl clamped to 0..1, chroma base + dc and at least 0, and hue base + hueRotate wrapped into 0..360.',
    authority: `src/shell/art/oklch.ts, shade (RULE 8): a shadow is "darker, hue-rotated toward the ambient". ${DECIDED}`,
    limits: `${DOMAIN} Hue is compared as an angle, to 1e-12 of the size of base + rotation.`,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    return sameColour('shade', 'shade', seen(trace, 'shade'), expected.shade, expected.turned) ?? pass;
  },
  calibrations: [
    { name: 'shadow lightened', law: 'shade', history: SPARROW, corrupt: (t) => replace(t, 'shade', (v) => ({ ...(v as Oklch), l: (v as Oklch).l + 0.24 })) },
    { name: 'hue left unwrapped', law: 'shade', history: { constructed: 'two turns backwards' }, corrupt: (t) => replace(t, 'shade', (v) => ({ ...(v as Oklch), h: -40 })) },
    { name: 'lightness past white', law: 'shade', history: { constructed: 'a shade with negative dl past white' }, corrupt: (t) => replace(t, 'shade', (v) => ({ ...(v as Oklch), l: 1.05 })) },
    { name: 'chroma not drained', law: 'shade', history: { constructed: 'a chroma drained below grey' }, corrupt: (t) => replace(t, 'shade', (v) => ({ ...(v as Oklch), c: 0.05 })) },
  ],
});

oracleProperty({
  id: 'oklch tint',
  owns: ['src/shell/art/oklch.ts#shade', 'src/shell/art/oklch.ts#tint', 'src/shell/art/oklch.ts#deltaL', 'src/shell/art/oklch.ts#css'],
  law: {
    statement:
      'For every base colour in the domain and every finite dl and hueRotate, tint returns lightness base + dl clamped to 0..1, the base chroma, and hue base + hueRotate wrapped into 0..360.',
    authority: `src/shell/art/oklch.ts, tint: "The highlight counterpart — rotates toward the light rather than the ambient". ${DECIDED}`,
    limits: `${DOMAIN} Hue is compared as an angle, to 1e-12 of the size of base + rotation.`,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    return sameColour('tint', 'tint', seen(trace, 'tint'), expected.tint, expected.turned) ?? pass;
  },
  calibrations: [
    { name: 'highlight darkened', law: 'tint', history: SPARROW, corrupt: (t) => replace(t, 'tint', (v) => ({ ...(v as Oklch), l: (v as Oklch).l - 0.24 })) },
    { name: 'lightness below black', law: 'tint', history: { constructed: 'a tint with negative dl below black' }, corrupt: (t) => replace(t, 'tint', (v) => ({ ...(v as Oklch), l: -0.03 })) },
    { name: 'chroma changed', law: 'tint', history: SPARROW, corrupt: (t) => replace(t, 'tint', (v) => ({ ...(v as Oklch), c: (v as Oklch).c + 0.02 })) },
  ],
});

oracleProperty({
  id: 'oklch deltaL',
  owns: ['src/shell/art/oklch.ts#shade', 'src/shell/art/oklch.ts#tint', 'src/shell/art/oklch.ts#deltaL', 'src/shell/art/oklch.ts#css'],
  law: {
    statement: 'For every two colours in the domain, deltaL(a, b) is |a.l − b.l|: the same either way round, and 0 for a colour and itself.',
    authority: 'src/shell/art/oklch.ts, deltaL: "Perceptual lightness distance — RULE 3\'s ΔL assertion, in one place".',
    limits: DOMAIN,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const law = 'deltaL';
    return (
      differs('deltaL', law, seen(trace, 'deltaL'), expected.deltaL, 'not the lightness gap') ??
      differs('deltaL reversed', law, seen(trace, 'deltaL reversed'), expected.deltaL, 'not the same either way round') ??
      differs('deltaL itself', law, seen(trace, 'deltaL itself'), 0, 'a colour is not 0 from itself') ??
      pass
    );
  },
  calibrations: [
    { name: 'signed gap', law: 'deltaL', history: SPARROW, corrupt: (t) => replace(t, 'deltaL reversed', (v) => -(v as number)) },
    { name: 'gap to itself', law: 'deltaL', history: ITSELF, corrupt: (t) => replace(t, 'deltaL itself', () => 0.01) },
  ],
});

oracleProperty({
  id: 'oklch css',
  owns: ['src/shell/art/oklch.ts#shade', 'src/shell/art/oklch.ts#tint', 'src/shell/art/oklch.ts#deltaL', 'src/shell/art/oklch.ts#css'],
  law: {
    statement:
      'For every colour in the domain, and every colour shade or tint derives from one, css returns oklch(L C H) with L and C to three places and H to one, each within half its last place of the colour with chroma capped at 1, and no number negative.',
    authority: 'CSS Color 4, the oklch() syntax: src/shell/tokens.ts passes css() straight to the browser. Decision by JP Yepez (GitHub jpyepez), 2026-12-07: chroma prints capped at 1, since the browser maps any chroma past the gamut to the same colour.',
    limits: `${DOMAIN} H may print as 360.0 for a hue just below 360: the same angle.`,
  },
  histories,
  model,
  reached,
  driver,
  check(plan, trace, expected): Verdict {
    const law = 'css';
    return (
      printed('css base', law, seen(trace, 'css base'), plan.base) ??
      printed('css shade', law, seen(trace, 'css shade'), expected.shade, hueTolerance(expected.turned)) ??
      printed('css tint', law, seen(trace, 'css tint'), expected.tint, hueTolerance(expected.turned)) ??
      pass
    );
  },
  calibrations: [
    { name: 'negative zero printed', law: 'css', history: SPARROW, corrupt: (t) => replace(t, 'css tint', (v) => (v as string).replace('oklch(', 'oklch(-')) },
    { name: 'lightness off by a step', law: 'css', history: SPARROW, corrupt: (t) => replace(t, 'css base', () => 'oklch(0.502 0.220 40.0)') },
    { name: 'exponent printed', law: 'css', history: { constructed: 'a chroma too large to print' }, corrupt: (t) => replace(t, 'css shade', () => 'oklch(0.380 1e+21 64.0)') },
  ],
});

oracleProperty({
  id: 'oklch derive no throw',
  owns: ['src/shell/art/oklch.ts#shade', 'src/shell/art/oklch.ts#tint', 'src/shell/art/oklch.ts#deltaL', 'src/shell/art/oklch.ts#css'],
  law: {
    statement:
      'For every base colour in the domain and every finite dl, dc and hueRotate, shade and tint return a colour in the domain, deltaL a finite number at least 0, and css a string.',
    authority: 'The contract of each function: each returns a value for a valid colour (src/shell/art/oklch.ts).',
    limits: DOMAIN,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace): Verdict {
    const law = 'derive no throw';
    for (const at of ['shade', 'tint']) {
      const g = seen(trace, at) as Partial<Oklch> | undefined;
      const ok = typeof g?.l === 'number' && g.l >= 0 && g.l <= 1 && typeof g.c === 'number' && g.c >= 0 && typeof g.h === 'number' && g.h >= 0 && g.h < 360;
      if (!ok) return violation(at, 'not a colour in the domain', law, { actual: g, expected: 'l 0..1, c ≥ 0, h 0..360' });
    }
    for (const at of ['deltaL', 'deltaL reversed', 'deltaL itself']) {
      const d = seen(trace, at);
      if (!(typeof d === 'number' && Number.isFinite(d) && d >= 0)) return violation(at, 'not a finite number ≥ 0', law, { actual: d, expected: '≥ 0' });
    }
    for (const at of ['css base', 'css shade', 'css tint']) {
      const s = seen(trace, at);
      if (typeof s !== 'string') return violation(at, 'not a string', law, { actual: s, expected: 'string' });
    }
    return pass;
  },
  calibrations: [
    { name: 'shade threw', law: 'derive no throw', history: SPARROW, corrupt: (t) => replace(t, 'shade', () => ({ threw: 'TypeError' })) },
  ],
});
