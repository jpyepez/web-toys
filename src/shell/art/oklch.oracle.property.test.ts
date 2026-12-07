// @vitest-environment node
/**
 * This oracle owns the promise that a colour lands on screen with the
 * lightness and hue it was authored at: `toGamut` and `hex` map by reducing
 * chroma alone, and the ink `inkOverPaper` returns, printed on its paper,
 * lands on that same colour. It owns `toGamut`, `outOfGamut`, `hex` and
 * `inkOverPaper` and `srgb` in `src/shell/art/oklch.ts`.
 *
 * ```ts
 * toGamut({ l: 0.5, c: 0.3, h: 20 })        // → { l: 0.5, c: ≈0.2015, h: 20 }: in sRGB, as much chroma as fits
 * hex({ l: 0.5, c: 0.3, h: 20 })            // → the 8-bit sRGB of toGamut's colour, ±1 per channel
 * srgb({ l: 0.5, c: 0.3, h: 20 })           // → the same landed colour, 0..1 per channel, unrounded
 * inkOverPaper(target, paper).hex × paper   // → hex(target), ±1 per channel, when not clipped
 * inkOverPaper(target, paper).clipped       // → true exactly when the landed target is lighter than the paper in a channel
 * ```
 *
 * Why does a dark navy's ink print as bright violet-blue? `{ l: 0.15, c: 0.3,
 * h: 250 }` is outside sRGB. Its landed colour is `#000b1f`, reached by
 * lowering chroma until it fits. Clipping each linear channel to 0..1 instead
 * gives a different colour, `#200087`: brighter and bluer, which is exactly
 * the shift the gamut mapping exists to prevent. Any step that reads a colour
 * through per-channel clipping, and not through the mapping, lands somewhere
 * else.
 *
 * Three parts decide the answer. The ceiling is the largest chroma that
 * still fits sRGB at a given lightness and hue. The landed colour is the
 * authored colour with its chroma lowered to the ceiling, quantised to 8
 * bits. The plate is the ink: landed target ÷ paper, per channel, which
 * multiply turns back into the landed target.
 *
 * Gamut mapping: for every colour with lightness 0..1 and chroma ≥ 0,
 * `toGamut` returns the same lightness and hue, and the chroma
 * min(authored, ceiling); `outOfGamut` is true exactly when the authored
 * chroma is above the ceiling. Source: "The nearest in-sRGB colour with the
 * SAME lightness and hue, reached by reducing chroma alone" (oklch.ts, toGamut).
 * Landed hex: `hex` is the 8-bit sRGB of the gamut-mapped colour, and `srgb`
 * is the same colour in 0..1, unrounded. Source: "gamut-MAPPED (chroma reduced,
 * lightness and hue kept)" (oklch.ts, hex); decision by JP Yepez (GitHub
 * jpyepez), 2026-12-06: `srgb` lands where `hex` does.
 * Ink lands: when not clipped, ink × paper is `hex(target)`. Source: the
 * ink is what "you would put on a plate to land on a target colour", and
 * `hex` "gives the landed colour itself" (critter-art PRIMITIVES.md, Colour
 * helpers); decision by JP Yepez (GitHub jpyepez), 2026-12-06: this holds
 * for out-of-gamut targets too. Clipped flag: `clipped` is true exactly when
 * a channel of the landed target is lighter than the paper's landed channel,
 * black paper included: a channel of 0 has no room for any lighter target.
 * Channels within 1e-9 of each other are a tie either answer may take.
 * Source: "The division clips when any channel of the target is lighter than
 * the paper" (oklch.ts, inkOverPaper); same decision. No throw: every call
 * returns well-formed data for every colour in the domain.
 *
 * The model converts OKLab through XYZ with the CSS Color 4 matrices, not the
 * combined matrix production uses, and finds the ceiling by its own bisection.
 * "Inside sRGB" means each linear channel is within 0.0005 of 0..1, the
 * threshold `outOfGamut` documents as the module's definition. Comparisons of
 * 8-bit channels allow ±1, because the model and production round values that
 * differ by float noise. The driver records each public result; histories pair
 * a target with a paper, both generated over the whole domain, and constructed
 * histories reach out-of-gamut targets on light paper, a target equal to its
 * paper, white over paper, and black.
 *
 * Limits. Lightness outside 0..1 and negative chroma are outside every law:
 * decision by JP Yepez (GitHub jpyepez), 2026-12-06, the helpers accept only
 * that domain. Chroma above 0.5 is not generated. `shade`, `tint`, `deltaL` and `css` belong to
 * another oracle.
 */
import fc from 'fast-check';
import { differs, oracleProperty, pass, violation, type Observation, type Verdict } from '@tanstack/oracles';
import { hex, inkOverPaper, outOfGamut, srgb, toGamut, type Oklch } from './oklch';

type History = { target: Oklch; paper: Oklch };
type Rgb8 = [number, number, number];
type Expected = {
  /** The target's authored chroma is at or below its ceiling. */
  inGamut: boolean;
  /** Inside sRGB by a margin wider than float noise: toGamut owes the authored chroma exactly. */
  clearlyInGamut: boolean;
  /** The target with its chroma lowered to the ceiling. */
  mapped: Oklch;
  /** The landed target, 0..1, unrounded. */
  landed01: [number, number, number];
  /** The landed target, 8-bit. */
  landed: Rgb8;
  /** The landed paper, 0..1, unrounded: what the plate multiplies with. */
  paper01: [number, number, number];
  /** A channel of the landed target is lighter than the paper's. */
  clipped: boolean;
  /** No channel decides `clipped` by more than float noise: either answer is allowed. */
  clippedTie: boolean;
};

/* --- the model: CSS Color 4 conversion, kept apart from production ------- */

const OKLAB_TO_LMS = [
  [1, 0.3963377773761749, 0.2158037573099136],
  [1, -0.1055613458156586, -0.0638541728258133],
  [1, -0.0894841775298119, -1.2914855480194092],
];
const LMS_TO_XYZ = [
  [1.2268798758459243, -0.5578149944602171, 0.2813910456659647],
  [-0.0405757452148008, 1.112286803280317, -0.0717110580655164],
  [-0.0763729366746601, -0.4214933324022432, 1.5869240198367816],
];
const XYZ_TO_LINEAR_SRGB = [
  [3.2409699419045226, -1.537383177570094, -0.4986107602930034],
  [-0.9692436362808796, 1.8759675015077202, 0.04155505740717559],
  [0.05563007969699366, -0.20397695888897652, 1.0569715142428786],
];
const times = (m: number[][], v: number[]) => m.map((row) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2]);

/** OKLCH → linear-light sRGB, unclamped. */
function linear({ l, c, h }: Oklch): number[] {
  const rad = (h * Math.PI) / 180;
  const lms = times(OKLAB_TO_LMS, [l, c * Math.cos(rad), c * Math.sin(rad)]).map((x) => x ** 3);
  return times(XYZ_TO_LINEAR_SRGB, times(LMS_TO_XYZ, lms));
}

/** "Inside sRGB", at the threshold `outOfGamut` documents (oklch.ts, outOfGamut). */
const GAMUT_SLACK = 0.0005;
const fits = (col: Oklch, slack = GAMUT_SLACK) => linear(col).every((x) => x >= -slack && x <= 1 + slack);

/** The largest chroma that fits at this lightness and hue. */
function ceiling(l: number, h: number, upTo: number): number {
  if (fits({ l, c: upTo, h })) return upTo;
  let lo = 0;
  let hi = upTo;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (fits({ l, c: mid, h })) lo = mid;
    else hi = mid;
  }
  return lo;
}

const encode = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const unit = (x: number) => Math.min(1, Math.max(0, x));
/** The landed colour, 0..1 per channel: mapped, then gamma-encoded. */
const landed01 = (col: Oklch) => {
  const mapped = { ...col, c: ceiling(col.l, col.h, col.c) };
  return linear(mapped).map((x) => unit(encode(unit(x)))) as [number, number, number];
};

function model(plan: History): Expected {
  const { target, paper } = plan;
  const c = ceiling(target.l, target.h, target.c);
  const t = landed01(target);
  const p = landed01(paper);
  return {
    inGamut: c === target.c,
    clearlyInGamut: fits(target, GAMUT_SLACK - 1e-9),
    mapped: { l: target.l, c, h: target.h },
    landed01: t,
    landed: t.map((x) => Math.round(x * 255)) as Rgb8,
    paper01: p,
    clipped: t.some((x, i) => x > p[i]),
    clippedTie: t.every((x, i) => x - p[i] <= TIE) && t.some((x, i) => Math.abs(x - p[i]) <= TIE),
  };
}

/** Below this, the model's arithmetic and production's cannot tell two channels apart. */
const TIE = 1e-9;

/* --- histories ------------------------------------------------------------ */

const colour = fc.record({
  l: fc.double({ min: 0, max: 1, noNaN: true }),
  c: fc.double({ min: 0, max: 0.5, noNaN: true }),
  h: fc.double({ min: 0, max: 360, maxExcluded: true, noNaN: true }),
});
const arbitrary = fc.record({ target: colour, paper: colour });

const HOUSE_PAPER: Oklch = { l: 0.94, c: 0.018, h: 85 };
const STATES = [
  'target in gamut',
  'target out of gamut',
  'ink unclipped, target out of gamut',
  'ink clipped',
  'ink unclipped',
  'grey target',
  'lightness edge',
] as const;

const constructed = [
  {
    name: 'dark saturated navy on house paper',
    enters: ['target out of gamut', 'ink unclipped, target out of gamut', 'ink unclipped'],
    build: (): History => ({ target: { l: 0.15, c: 0.3, h: 250 }, paper: HOUSE_PAPER }),
  },
  {
    name: 'lab sparrow at the chroma slider maximum',
    enters: ['target out of gamut', 'ink unclipped, target out of gamut', 'ink unclipped'],
    build: (): History => ({ target: { l: 0.5, c: 0.22, h: 40 }, paper: HOUSE_PAPER }),
  },
  {
    name: 'muted mid-tone on house paper',
    enters: ['target in gamut', 'ink unclipped'],
    build: (base: History): History => ({
      target: { l: 0.3 + 0.4 * base.target.l, c: 0.02, h: base.target.h },
      paper: HOUSE_PAPER,
    }),
  },
  {
    name: 'target is its own paper',
    enters: ['ink unclipped'],
    build: (base: History): History => ({ target: base.paper, paper: base.paper }),
  },
  {
    name: 'white over house paper',
    enters: ['target in gamut', 'ink clipped', 'grey target', 'lightness edge'],
    build: (): History => ({ target: { l: 1, c: 0, h: 0 }, paper: HOUSE_PAPER }),
  },
  {
    name: 'near-black target on black paper',
    enters: ['ink clipped'],
    build: (): History => ({ target: { l: 0.001, c: 0, h: 0 }, paper: { l: 0, c: 0, h: 0 } }),
  },
  {
    name: 'black at the generated hue',
    enters: ['lightness edge'],
    build: (base: History): History => ({ target: { l: 0, c: base.target.c, h: base.target.h }, paper: base.paper }),
  },
];

function reached(plan: History, _trace: ReadonlyArray<Observation>, expected: Expected): string[] {
  const states: string[] = [expected.inGamut ? 'target in gamut' : 'target out of gamut'];
  states.push(expected.clipped ? 'ink clipped' : 'ink unclipped');
  if (!expected.inGamut && !expected.clipped) states.push('ink unclipped, target out of gamut');
  if (plan.target.c === 0) states.push('grey target');
  if (plan.target.l === 0 || plan.target.l === 1) states.push('lightness edge');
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
  attempt(observe, 'toGamut', () => toGamut(plan.target));
  attempt(observe, 'outOfGamut', () => outOfGamut(plan.target));
  attempt(observe, 'hex', () => hex(plan.target));
  attempt(observe, 'srgb', () => srgb(plan.target));
  attempt(observe, 'inkOverPaper', () => inkOverPaper(plan.target, plan.paper));
}

/* --- the check helpers ---------------------------------------------------- */

const seen = (trace: ReadonlyArray<Observation>, checkpoint: string) =>
  trace.find((o) => o.checkpoint === checkpoint)?.value;
const HEX = /^#[0-9a-f]{6}$/;
const rgb8 = (h: string): Rgb8 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb8;
const within1 = (a: Rgb8, b: Rgb8) => a.every((x, i) => Math.abs(x - b[i]) <= 1);
/** How far apart two chromas may be: both searches stop far below an 8-bit step. */
const CHROMA_TOLERANCE = 1e-6;

const histories = { arbitrary, states: STATES, runs: 100, fixedSeeds: [4271], constructed };
const replace = (trace: ReadonlyArray<Observation>, checkpoint: string, value: (old: unknown) => unknown) =>
  trace.map((o) => (o.checkpoint === checkpoint ? { checkpoint, value: value(o.value) } : o));
const MUTED = { constructed: 'muted mid-tone on house paper' } as const;
const NAVY = { constructed: 'dark saturated navy on house paper' } as const;

/* --- the laws -------------------------------------------------------------- */

oracleProperty({
  id: 'oklch gamut mapping',
  // The 24 halvings are a fast path: enough to resolve chroma below an 8-bit step.
  work: { ratio: 1.02 },
  owns: ['src/shell/art/oklch.ts#toGamut', 'src/shell/art/oklch.ts#outOfGamut', 'src/shell/art/oklch.ts#hex', 'src/shell/art/oklch.ts#inkOverPaper', 'src/shell/art/oklch.ts#srgb'],
  law: {
    statement:
      'For every colour with lightness 0..1 and chroma ≥ 0, toGamut returns the same lightness and hue and the chroma min(authored, ceiling), where the ceiling is the largest chroma inside sRGB; outOfGamut is true exactly when the authored chroma is above the ceiling.',
    authority: 'src/shell/art/oklch.ts, toGamut: "The nearest in-sRGB colour with the SAME lightness and hue, reached by reducing chroma alone"; outOfGamut: "True when the colour falls outside sRGB".',
    limits: 'Lightness outside 0..1 and negative chroma (decision by JP Yepez, GitHub jpyepez, 2026-12-06). Chroma above 0.5 is not generated.',
  },
  histories,
  model,
  reached,
  driver,
  check(plan, trace, expected): Verdict {
    const law = 'gamut mapping';
    const got = seen(trace, 'toGamut') as Oklch;
    const out = seen(trace, 'outOfGamut');
    const sameLh = differs('toGamut', law, { l: got.l, h: got.h }, { l: plan.target.l, h: plan.target.h }, 'lightness or hue changed');
    if (sameLh) return sameLh;
    // min(authored, ceiling) is the authored chroma itself when it fits: not an approximation of it.
    if (expected.clearlyInGamut && got.c !== plan.target.c)
      return violation('toGamut', 'an in-gamut chroma was changed', law, { actual: got.c, expected: plan.target.c });
    if (!(Math.abs(got.c - expected.mapped.c) <= CHROMA_TOLERANCE))
      return violation('toGamut', 'chroma is not min(authored, ceiling)', law, { actual: got.c, expected: expected.mapped.c });
    return differs('outOfGamut', law, out, !expected.inGamut, 'outOfGamut disagrees with the ceiling') ?? pass;
  },
  calibrations: [
    { name: 'chroma left too high', law: 'gamut mapping', history: NAVY, corrupt: (t) => replace(t, 'toGamut', (v) => ({ ...(v as Oklch), c: (v as Oklch).c + 0.01 })) },
    { name: 'hue drifted', law: 'gamut mapping', history: NAVY, corrupt: (t) => replace(t, 'toGamut', (v) => ({ ...(v as Oklch), h: (v as Oklch).h + 1 })) },
    { name: 'membership inverted', law: 'gamut mapping', history: MUTED, corrupt: (t) => replace(t, 'outOfGamut', (v) => !v) },
  ],
});

oracleProperty({
  id: 'oklch landed hex',
  owns: ['src/shell/art/oklch.ts#toGamut', 'src/shell/art/oklch.ts#outOfGamut', 'src/shell/art/oklch.ts#hex', 'src/shell/art/oklch.ts#inkOverPaper', 'src/shell/art/oklch.ts#srgb'],
  law: {
    statement: 'For every colour with lightness 0..1 and chroma ≥ 0, hex is the 8-bit sRGB of the gamut-mapped colour, within one unit per channel, and srgb is that colour in 0..1, within 1e-5 per channel.',
    authority: 'src/shell/art/oklch.ts, hex: "gamut-MAPPED (chroma reduced, lightness and hue kept) with a per-channel clamp behind it only as a rounding guard". Decision by JP Yepez (GitHub jpyepez), 2026-12-06: srgb lands where hex does.',
    limits: 'Lightness outside 0..1 and negative chroma (decision by JP Yepez, GitHub jpyepez, 2026-12-06). ±1 per channel absorbs rounding of float noise.',
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const got = seen(trace, 'hex');
    if (typeof got !== 'string' || !HEX.test(got)) return violation('hex', 'not a #rrggbb string', 'landed hex', { actual: got, expected: expected.landed });
    if (!within1(rgb8(got), expected.landed))
      return violation('hex', 'hex is not the landed colour', 'landed hex', { actual: rgb8(got), expected: expected.landed });
    // 1e-5 covers float noise through the gamma curve's steepest part (slope ≈ 13).
    const unrounded = seen(trace, 'srgb') as number[];
    return Array.isArray(unrounded) && unrounded.every((x, i) => Math.abs(x - expected.landed01[i]) <= 1e-5)
      ? pass
      : violation('srgb', 'srgb is not the landed colour', 'landed hex', { actual: unrounded, expected: expected.landed01 });
  },
  calibrations: [
    { name: 'channel off by three', law: 'landed hex', history: MUTED, corrupt: (t) => replace(t, 'hex', (v) => '#' + rgb8(v as string).map((x, i) => (i === 0 ? (x + 3) % 256 : x).toString(16).padStart(2, '0')).join('')) },
    { name: 'clipped instead of mapped', law: 'landed hex', history: NAVY, corrupt: (t) => replace(t, 'hex', () => '#200087') },
    { name: 'srgb clipped instead of mapped', law: 'landed hex', history: MUTED, corrupt: (t) => replace(t, 'srgb', (v) => (v as number[]).map((x, i) => (i === 2 ? x + 0.01 : x))) },
  ],
});

oracleProperty({
  id: 'oklch ink lands',
  owns: ['src/shell/art/oklch.ts#toGamut', 'src/shell/art/oklch.ts#outOfGamut', 'src/shell/art/oklch.ts#hex', 'src/shell/art/oklch.ts#inkOverPaper', 'src/shell/art/oklch.ts#srgb'],
  law: {
    statement: 'For every target and paper with lightness 0..1 and chroma ≥ 0 whose ink is not clipped, the ink multiplied by the landed paper is hex(target), within one unit per channel.',
    authority:
      'critter-art PRIMITIVES.md, Colour helpers: inkOverPaper gives "the INK you would put on a plate to land on a target colour"; hex "gives the landed colour itself". Decision by JP Yepez (GitHub jpyepez), 2026-12-06: this holds for out-of-gamut targets too.',
    limits: 'Says nothing about the ink of a clipped target. Lightness outside 0..1 and negative chroma (same decision).',
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    if (expected.clipped) return pass;
    const ink = seen(trace, 'inkOverPaper') as { hex?: unknown };
    if (typeof ink?.hex !== 'string' || !HEX.test(ink.hex)) return violation('inkOverPaper', 'ink is not a #rrggbb string', 'ink lands', { actual: ink, expected: expected.landed });
    const printed = rgb8(ink.hex).map((x, i) => Math.round(x * expected.paper01[i])) as Rgb8;
    return within1(printed, expected.landed)
      ? pass
      : violation('inkOverPaper', 'ink printed on paper misses the landed target', 'ink lands', { actual: printed, expected: expected.landed });
  },
  calibrations: [
    { name: 'ink channel off by six', law: 'ink lands', history: MUTED, corrupt: (t) => replace(t, 'inkOverPaper', (v) => { const o = v as { hex: string; clipped: boolean }; return { ...o, hex: '#' + rgb8(o.hex).map((x, i) => (i === 1 ? Math.max(0, x - 6) : x).toString(16).padStart(2, '0')).join('') }; }) },
  ],
});

oracleProperty({
  id: 'oklch clipped flag',
  owns: ['src/shell/art/oklch.ts#toGamut', 'src/shell/art/oklch.ts#outOfGamut', 'src/shell/art/oklch.ts#hex', 'src/shell/art/oklch.ts#inkOverPaper', 'src/shell/art/oklch.ts#srgb'],
  law: {
    statement: 'For every target and paper with lightness 0..1 and chroma ≥ 0, inkOverPaper reports clipped exactly when some channel of the landed target is lighter than the same channel of the landed paper.',
    authority:
      'src/shell/art/oklch.ts, inkOverPaper: "The division clips when any channel of the target is lighter than the paper". Decision by JP Yepez (GitHub jpyepez), 2026-12-06: target and paper are read as their landed colours.',
    limits: 'Lightness outside 0..1 and negative chroma (same decision). When no channel of the target is lighter than the paper by more than 1e-9 and one is within it, either answer is allowed: an independent model cannot decide a tie that fine.',
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const ink = seen(trace, 'inkOverPaper') as { clipped?: unknown };
    if (expected.clippedTie && typeof ink?.clipped === 'boolean') return pass;
    return differs('inkOverPaper', 'clipped flag', ink?.clipped, expected.clipped, 'clipped disagrees with the landed channels') ?? pass;
  },
  calibrations: [
    { name: 'flag inverted', law: 'clipped flag', history: MUTED, corrupt: (t) => replace(t, 'inkOverPaper', (v) => ({ ...(v as object), clipped: !(v as { clipped: boolean }).clipped })) },
  ],
});

oracleProperty({
  id: 'oklch no throw',
  owns: ['src/shell/art/oklch.ts#toGamut', 'src/shell/art/oklch.ts#outOfGamut', 'src/shell/art/oklch.ts#hex', 'src/shell/art/oklch.ts#inkOverPaper', 'src/shell/art/oklch.ts#srgb'],
  law: {
    statement: 'For every target and paper with lightness 0..1 and chroma ≥ 0, toGamut, outOfGamut, hex, srgb and inkOverPaper return well-formed data: finite numbers, a boolean, a 0..1 triple, and #rrggbb strings.',
    authority: 'The contract of each function: each returns a value for a valid colour (src/shell/art/oklch.ts).',
    limits: 'Lightness outside 0..1 and negative chroma (decision by JP Yepez, GitHub jpyepez, 2026-12-06).',
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace): Verdict {
    const law = 'no throw';
    const g = seen(trace, 'toGamut') as Partial<Oklch> | undefined;
    if (![g?.l, g?.c, g?.h].every((x) => typeof x === 'number' && Number.isFinite(x)))
      return violation('toGamut', 'not a finite colour', law, { actual: g, expected: 'finite l, c, h' });
    const out = seen(trace, 'outOfGamut');
    if (typeof out !== 'boolean') return violation('outOfGamut', 'not a boolean', law, { actual: out, expected: 'boolean' });
    const h = seen(trace, 'hex');
    if (typeof h !== 'string' || !HEX.test(h)) return violation('hex', 'not a #rrggbb string', law, { actual: h, expected: '#rrggbb' });
    const s = seen(trace, 'srgb');
    if (!Array.isArray(s) || s.length !== 3 || !s.every((x) => typeof x === 'number' && x >= 0 && x <= 1))
      return violation('srgb', 'not a 0..1 triple', law, { actual: s, expected: '[r, g, b] in 0..1' });
    const ink = seen(trace, 'inkOverPaper') as { hex?: unknown; clipped?: unknown } | undefined;
    if (typeof ink?.hex !== 'string' || !HEX.test(ink.hex) || typeof ink.clipped !== 'boolean')
      return violation('inkOverPaper', 'not { hex: #rrggbb, clipped: boolean }', law, { actual: ink, expected: '{ hex, clipped }' });
    return pass;
  },
  calibrations: [
    { name: 'hex threw', law: 'no throw', history: MUTED, corrupt: (t) => replace(t, 'hex', () => ({ threw: 'TypeError' })) },
  ],
});
