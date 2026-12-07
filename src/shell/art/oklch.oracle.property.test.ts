// @vitest-environment node
/**
 * This oracle owns the promise that a colour lands on screen with the
 * lightness and hue it was authored at: `toGamut`, `hex` and `srgb` map by
 * reducing chroma alone, and the ink `inkOverPaper` returns, printed on its
 * paper, lands on that same colour. It owns `toGamut`, `outOfGamut`, `hex`,
 * `srgb` and `inkOverPaper` in `src/shell/art/oklch.ts`.
 *
 * ```ts
 * toGamut({ l: 0.5, c: 0.3, h: 20 })        // → { l: 0.5, c: ≈0.2015, h: 20 }: in sRGB, as much chroma as fits
 * hex({ l: 0.5, c: 0.3, h: 20 })            // → the 8-bit sRGB of toGamut's colour, rounded to nearest
 * srgb({ l: 0.5, c: 0.3, h: 20 })           // → the same landed colour, 0..1 per channel, unrounded
 * inkOverPaper(target, paper).hex × paper   // → hex(target) in every channel the paper can reach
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
 * Three parts decide the answer. The ceiling is the chroma at which a
 * lightness and hue first leave sRGB, counting up from grey. The landed colour
 * is the authored colour with its chroma lowered to the ceiling. The plate is
 * the ink: per channel, landed target ÷ landed paper, which multiply turns
 * back into the landed target wherever the paper is light enough.
 *
 * Gamut mapping: for every colour with lightness 0..1 and chroma ≥ 0,
 * Infinity included, `toGamut` keeps lightness and hue and returns the chroma
 * min(authored, ceiling); `outOfGamut` is true exactly when the authored
 * chroma is above the ceiling. Source: "The nearest in-sRGB colour with the
 * SAME lightness and hue, reached by reducing chroma alone" (oklch.ts,
 * toGamut). Decision by JP Yepez (GitHub jpyepez), 2026-12-06: inside sRGB is
 * strict, every linear channel in 0..1, with no slack. Landed hex: `hex` is
 * the landed colour rounded to the nearest 8-bit step, `srgb` is the same
 * colour unrounded, and `hex` is `srgb` rounded. Source: "gamut-MAPPED
 * (chroma reduced, lightness and hue kept)" (oklch.ts, hex); decision by JP
 * Yepez (GitHub jpyepez), 2026-12-06: `srgb` lands where `hex` does. Ink
 * lands: per channel, over a black paper channel the ink is 0; where the
 * landed target is lighter than the paper the ink is full; elsewhere ink ×
 * paper is `hex(target)`. Source: the ink is what "you would put on a plate to
 * land on a target colour", and `hex` "gives the landed colour itself"
 * (critter-art PRIMITIVES.md, Colour helpers); decisions by JP Yepez (GitHub
 * jpyepez), 2026-12-06: this holds for out-of-gamut targets, and the rule
 * holds per channel for clipped targets. Clipped flag: `clipped` is true
 * exactly when a channel of the landed target is lighter than the landed
 * paper's, black paper included. Source: "The division clips when any channel
 * of the target is lighter than the paper" (oklch.ts, inkOverPaper). No throw:
 * every call returns well-formed data for every colour in the domain.
 *
 * The model converts OKLab through XYZ with the CSS Color 4 matrices, not the
 * combined matrix production uses, and finds the ceiling by scanning chroma
 * up from grey, not by bisecting from the authored chroma. The two sets of
 * matrices disagree by about 1e-10 in a linear channel, so the model allows
 * 1e-9 at the gamut's edge, and accepts either membership answer within 1e-6
 * chroma of the ceiling. Two relations hold production to its own answers:
 * `toGamut`'s colour is not out of gamut, and 2e-7 more chroma would be. The
 * histories spread lightness, chroma and hue evenly, with float edges and
 * chroma up to Infinity mixed in. Constructed histories reach colours that
 * leave sRGB high and low, out-of-gamut papers, colours either side of the
 * ceiling, identical and tied channels, white over paper, and black paper. The
 * search inside `toGamut` holds a work bound: more halvings change no
 * observation, only cost.
 *
 * Limits. Lightness outside 0..1 and negative chroma are outside every law:
 * decision by JP Yepez (GitHub jpyepez), 2026-12-06. Hue is generated
 * in 0..360 only. Swaps of `<` and `<=` at
 * exact float thresholds in `outOfGamut` and `gamma` are not judged: an
 * independent model cannot place an exact hit on either side. `shade`, `tint`,
 * `deltaL` and `css` belong to another oracle.
 */
import fc from 'fast-check';
import { differs, oracleProperty, pass, violation, type Observation, type Verdict } from '@tanstack/oracles';
import { hex, inkOverPaper, outOfGamut, srgb, toGamut, type Oklch } from './oklch';

type History = { target: Oklch; paper: Oklch };
type Rgb8 = [number, number, number];
type Triple = [number, number, number];
type Expected = {
  /** The chroma where the target's lightness and hue first leave sRGB. */
  ceiling: number;
  /** The target's authored chroma is above its ceiling. */
  outside: boolean;
  /** The authored chroma is within model precision of the ceiling: either membership answer is allowed. */
  atCeiling: boolean;
  /** The target with its chroma lowered to the ceiling. */
  mapped: Oklch;
  /** The landed target, 0..1, unrounded. */
  landed01: Triple;
  /** The landed paper, 0..1, unrounded: what the plate multiplies with. */
  paper01: Triple;
  /** A channel of the landed target is lighter than the paper's; undefined when the model cannot tell. */
  clipped: boolean | undefined;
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

/**
 * Inside sRGB, strictly: 1e-12 is float error only. The two matrix sets
 * disagree by about 1e-10 of a channel's value, which shifts a ceiling far
 * less than CHROMA_TOLERANCE.
 */
const EDGE = 1e-12;
const fits = (col: Oklch) => linear(col).every((x) => x >= -EDGE && x <= 1 + EDGE);

/** No sRGB colour reaches this chroma, so the scan never needs to go higher. */
const SCAN_TOP = 0.6;
const SCAN_STEP = 0.002;
/** The chroma where this lightness and hue first leave sRGB, counting up from grey. */
function firstExit(l: number, h: number): number {
  let c = 0;
  while (c + SCAN_STEP <= SCAN_TOP && fits({ l, c: c + SCAN_STEP, h })) c += SCAN_STEP;
  let lo = c;
  let hi = c + SCAN_STEP;
  for (let i = 0; i < 50; i++) {
    const mid = (lo + hi) / 2;
    if (fits({ l, c: mid, h })) lo = mid;
    else hi = mid;
  }
  return lo;
}

const encode = (x: number) => (x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055);
const unit = (x: number) => Math.min(1, Math.max(0, x));
const toUnit = (col: Oklch) => linear(col).map((x) => unit(encode(unit(x)))) as Triple;
/** The landed colour, 0..1 per channel: chroma lowered to the ceiling, then gamma-encoded. */
const landed01 = (col: Oklch) => toUnit({ ...col, c: Math.min(col.c, firstExit(col.l, col.h)) });

/** How far apart two chromas may be: the model and production place the ceiling within this. */
const CHROMA_TOLERANCE = 1e-6;
/** How far the model's and production's unrounded channels may differ. */
const CHANNEL_NOISE = 1e-5;

function model(plan: History): Expected {
  const { target, paper } = plan;
  const ceiling = firstExit(target.l, target.h);
  const t = landed01(target);
  const p = landed01(paper);
  // The same colour by construction (equal inputs, or greys of one lightness) has equal
  // channels everywhere, so nothing is lighter. Otherwise a channel within noise of the
  // paper's is a tie the model cannot order, unless another channel is clearly lighter.
  const same = target.l === paper.l && ((target.c === 0 && paper.c === 0) || (target.c === paper.c && target.h === paper.h));
  const widest = Math.max(...t.map((x, i) => x - p[i]));
  const tied = t.some((x, i) => Math.abs(x - p[i]) <= CHANNEL_NOISE);
  return {
    ceiling,
    outside: target.c > ceiling,
    atCeiling: Math.abs(target.c - ceiling) <= CHROMA_TOLERANCE,
    mapped: { l: target.l, c: Math.min(target.c, ceiling), h: target.h },
    landed01: t,
    paper01: p,
    clipped: same ? false : widest > CHANNEL_NOISE ? true : tied ? undefined : false,
  };
}

/* --- histories ------------------------------------------------------------ */

/** Evenly spread values on a grid of `steps` between 0 and `top`, taken back exactly. */
const grid = (top: number, steps: number) =>
  fc.integer({ min: 0, max: steps }).map(
    (n) => (n / steps) * top,
    (v) => {
      const n = typeof v === 'number' ? Math.round((v / top) * steps) : NaN;
      if (!(n >= 0 && n <= steps && (n / steps) * top === v)) throw new Error('not on the grid');
      return n;
    },
  );
const colour = fc.record({
  l: fc.oneof({ arbitrary: grid(1, 1e6), weight: 5 }, { arbitrary: fc.double({ min: 0, max: 1, noNaN: true }), weight: 1 }),
  c: fc.oneof(
    { arbitrary: grid(0.4, 4e5), weight: 6 },
    { arbitrary: fc.double({ min: 0, max: 0.5, noNaN: true }), weight: 1 },
    { arbitrary: fc.double({ min: 0.5, noNaN: true }), weight: 1 },
  ),
  h: fc.oneof(
    { arbitrary: grid(359.999, 359999), weight: 5 },
    { arbitrary: fc.double({ min: 0, max: 360, maxExcluded: true, noNaN: true }), weight: 1 },
  ),
});
const arbitrary = fc.record({ target: colour, paper: colour });

const HOUSE_PAPER: Oklch = { l: 0.94, c: 0.018, h: 85 };
const WHITE: Oklch = { l: 1, c: 0, h: 0 };
/** A fraction in 0..1 from any generated number, for varying a constructed history. */
const frac = (x: number) => (Number.isFinite(x) ? x - Math.floor(x) : 0.5);

const STATES = [
  'target in gamut',
  'target out of gamut',
  'target out of gamut high',
  'ink unclipped, target out of gamut',
  'ink clipped',
  'ink unclipped',
  'paper out of gamut',
  'grey target',
  'lightness edge',
  'identical channels',
] as const;
const MEASURED = ['near ceiling'] as const;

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
    // A target where the landed and the per-channel-clipped readings disagree about `clipped`.
    name: 'saturated orange on house paper',
    enters: ['target out of gamut', 'ink unclipped, target out of gamut', 'ink unclipped'],
    build: (): History => ({ target: { l: 0.618, c: 0.3557, h: 43.9 }, paper: HOUSE_PAPER }),
  },
  {
    name: 'out-of-gamut target on white paper',
    enters: ['target out of gamut', 'ink unclipped, target out of gamut', 'ink unclipped'],
    build: (base: History): History => ({
      // Dark enough that the mapped colour meets the gamut at a channel of 0, never at white.
      target: { l: 0.2 + 0.25 * frac(base.target.l), c: 0.35 + 0.1 * frac(base.target.c), h: base.target.h },
      paper: WHITE,
    }),
  },
  {
    name: 'bright saturated cyan',
    enters: ['target out of gamut', 'target out of gamut high'],
    build: (base: History): History => ({
      target: { l: 0.9 + 0.08 * frac(base.target.l), c: 0.2, h: 180 + 20 * frac(base.target.h) },
      paper: base.paper,
    }),
  },
  {
    name: 'out-of-gamut paper',
    enters: ['paper out of gamut'],
    build: (base: History): History => ({
      target: { l: 0.05 + 0.15 * frac(base.target.l), c: 0.02, h: base.target.h },
      paper: { l: 0.92, c: 0.35 + 0.1 * frac(base.paper.c), h: base.paper.h },
    }),
  },
  {
    name: 'just above the ceiling',
    enters: ['target out of gamut'],
    build: (base: History): History => {
      const l = 0.2 + 0.6 * frac(base.target.l);
      return { target: { l, c: firstExit(l, base.target.h) + 1e-5, h: base.target.h }, paper: base.paper };
    },
  },
  {
    name: 'just below the ceiling',
    enters: ['target in gamut'],
    build: (base: History): History => {
      const l = 0.2 + 0.6 * frac(base.target.l);
      return { target: { l, c: firstExit(l, base.target.h) - 1e-5, h: base.target.h }, paper: base.paper };
    },
  },
  {
    name: 'muted mid-tone on house paper',
    enters: ['target in gamut', 'ink unclipped'],
    build: (base: History): History => ({
      target: { l: 0.3 + 0.4 * frac(base.target.l), c: 0.02, h: base.target.h },
      paper: HOUSE_PAPER,
    }),
  },
  {
    name: 'target is its own paper',
    enters: ['ink unclipped', 'identical channels'],
    build: (base: History): History => ({ target: base.paper, paper: base.paper }),
  },
  {
    name: 'greys of one lightness at different hues',
    enters: ['ink unclipped', 'identical channels', 'grey target'],
    build: (base: History): History => ({
      target: { l: frac(base.target.l), c: 0, h: base.target.h },
      paper: { l: frac(base.target.l), c: 0, h: base.paper.h },
    }),
  },
  {
    name: 'white over house paper',
    enters: ['target in gamut', 'ink clipped', 'grey target', 'lightness edge'],
    build: (): History => ({ target: WHITE, paper: HOUSE_PAPER }),
  },
  {
    name: 'near-black target on black paper',
    enters: ['ink clipped'],
    build: (): History => ({ target: { l: 0.05, c: 0, h: 0 }, paper: { l: 0, c: 0, h: 0 } }),
  },
  {
    name: 'black at the generated hue',
    enters: ['lightness edge'],
    build: (base: History): History => ({ target: { l: 0, c: base.target.c, h: base.target.h }, paper: base.paper }),
  },
];

function reached(plan: History, _trace: ReadonlyArray<Observation>, expected: Expected): string[] {
  const states: string[] = [expected.outside ? 'target out of gamut' : 'target in gamut'];
  if (expected.outside && linear(plan.target).some((x) => x > 1)) states.push('target out of gamut high');
  if (expected.clipped === true) states.push('ink clipped');
  if (expected.clipped === false) states.push('ink unclipped');
  if (expected.outside && expected.clipped === false) states.push('ink unclipped, target out of gamut');
  if (plan.paper.c > firstExit(plan.paper.l, plan.paper.h)) states.push('paper out of gamut');
  if (plan.target.c === 0) states.push('grey target');
  if (plan.target.l === 0 || plan.target.l === 1) states.push('lightness edge');
  if (expected.landed01.some((x, i) => x === expected.paper01[i])) states.push('identical channels');
  if (Math.abs(plan.target.c - expected.ceiling) <= 1e-4) states.push('near ceiling');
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

/** How much more chroma than `toGamut`'s answer must already leave sRGB. */
const ABOVE = 2e-7;

function driver(plan: History, observe: (checkpoint: string, value: unknown) => void) {
  attempt(observe, 'toGamut', () => toGamut(plan.target));
  attempt(observe, 'outOfGamut', () => outOfGamut(plan.target));
  // Production held to its own answer: the mapped colour fits, and a little more chroma would not.
  attempt(observe, 'mapped fits', () => !outOfGamut(toGamut(plan.target)));
  attempt(observe, 'mapped plus a little', () => {
    const m = toGamut(plan.target);
    return outOfGamut({ ...m, c: m.c + ABOVE });
  });
  attempt(observe, 'hex', () => hex(plan.target));
  attempt(observe, 'srgb', () => srgb(plan.target));
  attempt(observe, 'srgb paper', () => srgb(plan.paper));
  attempt(observe, 'inkOverPaper', () => inkOverPaper(plan.target, plan.paper));
}

/* --- the check helpers ---------------------------------------------------- */

const seen = (trace: ReadonlyArray<Observation>, checkpoint: string) =>
  trace.find((o) => o.checkpoint === checkpoint)?.value;
const HEX = /^#[0-9a-f]{6}$/;
const rgb8 = (h: string): Rgb8 => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb8;
const toHex = (c: number[]) => '#' + c.map((x) => x.toString(16).padStart(2, '0')).join('');

const histories = { arbitrary, states: STATES, measured: MEASURED, runs: 100, fixedSeeds: [4271], constructed };
const replace = (trace: ReadonlyArray<Observation>, checkpoint: string, value: (old: unknown) => unknown) =>
  trace.map((o) => (o.checkpoint === checkpoint ? { checkpoint, value: value(o.value) } : o));
const NAVY = { constructed: 'dark saturated navy on house paper' } as const;
const MUTED = { constructed: 'muted mid-tone on house paper' } as const;
const OWN_PAPER = { constructed: 'target is its own paper' } as const;
const WHITE_OVER = { constructed: 'white over house paper' } as const;
const BLACK_PAPER = { constructed: 'near-black target on black paper' } as const;
const DOMAIN = 'Lightness outside 0..1 and negative chroma (decision by JP Yepez, GitHub jpyepez, 2026-12-06). Hue is generated in 0..360 only.';
const STRICT = 'Decision by JP Yepez (GitHub jpyepez), 2026-12-06: inside sRGB is strict, every linear channel in 0..1, with no slack.';

/* --- the laws -------------------------------------------------------------- */

oracleProperty({
  id: 'oklch gamut mapping',
  // A cost law: the search's 24 halvings already place the chroma far below an
  // 8-bit step, so more halvings would change no observation, only the work.
  work: { ratio: 1.02 },
  owns: ['src/shell/art/oklch.ts#toGamut', 'src/shell/art/oklch.ts#outOfGamut', 'src/shell/art/oklch.ts#hex', 'src/shell/art/oklch.ts#inkOverPaper', 'src/shell/art/oklch.ts#srgb'],
  law: {
    statement:
      'For every colour with lightness 0..1 and chroma ≥ 0, Infinity included, toGamut keeps lightness and hue and returns the chroma min(authored, ceiling), where the ceiling is the chroma at which the colour first leaves sRGB, counting up from grey; outOfGamut is true exactly when the authored chroma is above the ceiling. The search that finds it stops at 24 halvings.',
    authority: `src/shell/art/oklch.ts, toGamut: "The nearest in-sRGB colour with the SAME lightness and hue, reached by reducing chroma alone"; outOfGamut: "True when the colour falls outside sRGB". ${STRICT}`,
    limits: `${DOMAIN} Within 1e-6 of the ceiling either membership answer is allowed, and chromas are compared to 1e-6: the model's matrices disagree with production's by about 1e-10. Swaps of < and <= at exact float thresholds are not judged.`,
  },
  histories,
  model,
  reached,
  driver,
  check(plan, trace, expected): Verdict {
    const law = 'gamut mapping';
    const got = seen(trace, 'toGamut') as Oklch;
    const sameLh = differs('toGamut', law, { l: got?.l, h: got?.h }, { l: plan.target.l, h: plan.target.h }, 'lightness or hue changed');
    if (sameLh) return sameLh;
    // A chroma that fits comes back as authored, exactly.
    if (!expected.outside && !expected.atCeiling && got.c !== plan.target.c)
      return violation('toGamut', 'an in-gamut chroma was changed', law, { actual: got.c, expected: plan.target.c });
    if (!(Math.abs(got.c - expected.mapped.c) <= CHROMA_TOLERANCE))
      return violation('toGamut', 'chroma is not min(authored, ceiling)', law, { actual: got.c, expected: expected.mapped.c });
    if (!expected.atCeiling) {
      const membership = differs('outOfGamut', law, seen(trace, 'outOfGamut'), expected.outside, 'outOfGamut disagrees with the ceiling');
      if (membership) return membership;
    }
    const fitsNow = differs('mapped fits', law, seen(trace, 'mapped fits'), true, "toGamut's colour is still out of gamut");
    if (fitsNow) return fitsNow;
    if (expected.outside && !expected.atCeiling)
      return differs('mapped plus a little', law, seen(trace, 'mapped plus a little'), true, "toGamut's chroma is short of the ceiling") ?? pass;
    return pass;
  },
  calibrations: [
    { name: 'chroma left too high', law: 'gamut mapping', history: NAVY, corrupt: (t) => replace(t, 'toGamut', (v) => ({ ...(v as Oklch), c: (v as Oklch).c + 0.01 })) },
    { name: 'hue drifted', law: 'gamut mapping', history: NAVY, corrupt: (t) => replace(t, 'toGamut', (v) => ({ ...(v as Oklch), h: (v as Oklch).h + 1 })) },
    { name: 'membership inverted', law: 'gamut mapping', history: MUTED, corrupt: (t) => replace(t, 'outOfGamut', (v) => !v) },
    { name: 'mapped colour still outside', law: 'gamut mapping', history: NAVY, corrupt: (t) => replace(t, 'mapped fits', () => false) },
    { name: 'mapped chroma short of the ceiling', law: 'gamut mapping', history: NAVY, corrupt: (t) => replace(t, 'mapped plus a little', () => false) },
  ],
});

oracleProperty({
  id: 'oklch landed hex',
  owns: ['src/shell/art/oklch.ts#toGamut', 'src/shell/art/oklch.ts#outOfGamut', 'src/shell/art/oklch.ts#hex', 'src/shell/art/oklch.ts#inkOverPaper', 'src/shell/art/oklch.ts#srgb'],
  law: {
    statement:
      'For every colour with lightness 0..1 and chroma ≥ 0, srgb is the gamut-mapped colour in 0..1, and hex is srgb rounded to the nearest 8-bit step.',
    authority: `src/shell/art/oklch.ts, hex: "gamut-MAPPED (chroma reduced, lightness and hue kept) with a per-channel clamp behind it only as a rounding guard". Decision by JP Yepez (GitHub jpyepez), 2026-12-06: srgb lands where hex does. ${STRICT}`,
    limits: `${DOMAIN} srgb is compared to 1e-5 per channel, and each hex channel to half a step plus that noise.`,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const law = 'landed hex';
    const unrounded = seen(trace, 'srgb') as number[];
    if (!(Array.isArray(unrounded) && unrounded.every((x, i) => Math.abs(x - expected.landed01[i]) <= CHANNEL_NOISE)))
      return violation('srgb', 'srgb is not the landed colour', law, { actual: unrounded, expected: expected.landed01 });
    const got = seen(trace, 'hex');
    if (typeof got !== 'string' || !HEX.test(got)) return violation('hex', 'not a #rrggbb string', law, { actual: got, expected: expected.landed01 });
    const nearest = rgb8(got).every((x, i) => Math.abs(x - 255 * expected.landed01[i]) <= 0.5 + 255 * CHANNEL_NOISE);
    if (!nearest) return violation('hex', 'hex is not the landed colour rounded to nearest', law, { actual: rgb8(got), expected: expected.landed01.map((x) => 255 * x) });
    return differs('hex', law, got, toHex(unrounded.map((x) => Math.round(x * 255))), 'hex is not srgb rounded') ?? pass;
  },
  calibrations: [
    { name: 'channel off by one', law: 'landed hex', history: WHITE_OVER, corrupt: (t) => replace(t, 'hex', () => '#fefefe') },
    { name: 'clipped instead of mapped', law: 'landed hex', history: NAVY, corrupt: (t) => replace(t, 'hex', () => '#200087') },
    {
      name: 'srgb clipped instead of mapped',
      law: 'landed hex',
      history: NAVY,
      corrupt: (t, plan) => replace(t, 'srgb', () => toUnit(plan.target)),
    },
  ],
});

oracleProperty({
  id: 'oklch ink lands',
  owns: ['src/shell/art/oklch.ts#toGamut', 'src/shell/art/oklch.ts#outOfGamut', 'src/shell/art/oklch.ts#hex', 'src/shell/art/oklch.ts#inkOverPaper', 'src/shell/art/oklch.ts#srgb'],
  law: {
    statement:
      'For every target and paper with lightness 0..1 and chroma ≥ 0, per channel: over a black paper channel the ink is 0; where the landed target is lighter than the landed paper the ink is full; elsewhere the ink times the landed paper is hex(target), within one 8-bit step.',
    authority:
      'critter-art PRIMITIVES.md, Colour helpers: inkOverPaper gives "the INK you would put on a plate to land on a target colour"; hex "gives the landed colour itself". Decisions by JP Yepez (GitHub jpyepez), 2026-12-06: this holds for out-of-gamut targets, and per channel for clipped targets.',
    limits: `${DOMAIN} A channel within 1e-5 of the paper's may take either rule; the step allows for rounding the ink to 8 bits.`,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const law = 'ink lands';
    const ink = seen(trace, 'inkOverPaper') as { hex?: unknown };
    if (typeof ink?.hex !== 'string' || !HEX.test(ink.hex)) return violation('inkOverPaper', 'ink is not a #rrggbb string', law, { actual: ink, expected: '#rrggbb' });
    // Whether a paper channel is exactly black is below the model's precision, so the
    // rule follows production's landed paper, once that is shown to be the model's.
    const paper = seen(trace, 'srgb paper') as number[];
    if (!(Array.isArray(paper) && paper.every((x, i) => Math.abs(x - expected.paper01[i]) <= CHANNEL_NOISE)))
      return violation('srgb paper', 'the landed paper is not the gamut-mapped paper', law, { actual: paper, expected: expected.paper01 });
    const plate = rgb8(ink.hex);
    for (let i = 0; i < 3; i++) {
      const t = expected.landed01[i];
      const p = paper[i];
      if (p === 0) {
        if (plate[i] !== 0) return violation('inkOverPaper', `channel ${i}: ink over black paper is not 0`, law, { actual: plate, expected: 'ink 0' });
      } else if (t > p + CHANNEL_NOISE) {
        if (plate[i] !== 255) return violation('inkOverPaper', `channel ${i}: a channel lighter than the paper does not get full ink`, law, { actual: plate, expected: 'ink 255' });
      } else if (Math.abs(Math.round(plate[i] * p) - 255 * t) > 1.5) {
        return violation('inkOverPaper', `channel ${i}: ink printed on paper misses the landed target`, law, { actual: plate[i] * p, expected: 255 * t });
      }
    }
    return pass;
  },
  calibrations: [
    { name: 'ink from the unmapped target', law: 'ink lands', history: NAVY, corrupt: (t) => replace(t, 'inkOverPaper', (v) => ({ ...(v as object), hex: '#22009b' })) },
    { name: 'ink channel off by six', law: 'ink lands', history: MUTED, corrupt: (t) => replace(t, 'inkOverPaper', (v) => { const o = v as { hex: string }; return { ...o, hex: toHex(rgb8(o.hex).map((x, i) => (i === 1 ? Math.max(0, x - 6) : x))) }; }) },
    { name: 'clipped channels left without ink', law: 'ink lands', history: WHITE_OVER, corrupt: (t) => replace(t, 'inkOverPaper', (v) => ({ ...(v as object), hex: '#000000' })) },
    { name: 'ink over black paper', law: 'ink lands', history: BLACK_PAPER, corrupt: (t) => replace(t, 'inkOverPaper', (v) => ({ ...(v as object), hex: '#ffffff' })) },
  ],
});

oracleProperty({
  id: 'oklch clipped flag',
  owns: ['src/shell/art/oklch.ts#toGamut', 'src/shell/art/oklch.ts#outOfGamut', 'src/shell/art/oklch.ts#hex', 'src/shell/art/oklch.ts#inkOverPaper', 'src/shell/art/oklch.ts#srgb'],
  law: {
    statement:
      'For every target and paper with lightness 0..1 and chroma ≥ 0, inkOverPaper reports clipped exactly when some channel of the landed target is lighter than the same channel of the landed paper; a colour is not lighter than itself.',
    authority:
      'src/shell/art/oklch.ts, inkOverPaper: "The division clips when any channel of the target is lighter than the paper". Decision by JP Yepez (GitHub jpyepez), 2026-12-06: target and paper are read as their landed colours.',
    limits: `${DOMAIN} When no channel is lighter by more than 1e-5 and one is within 1e-5 of the paper's, either answer is allowed: the model cannot order channels that finely. Equal colours, and greys of one lightness, must answer false.`,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const ink = seen(trace, 'inkOverPaper') as { clipped?: unknown };
    if (expected.clipped === undefined) return typeof ink?.clipped === 'boolean' ? pass : violation('inkOverPaper', 'clipped is not a boolean', 'clipped flag', { actual: ink, expected: 'boolean' });
    return differs('inkOverPaper', 'clipped flag', ink?.clipped, expected.clipped, 'clipped disagrees with the landed channels') ?? pass;
  },
  calibrations: [
    { name: 'flag inverted', law: 'clipped flag', history: MUTED, corrupt: (t) => replace(t, 'inkOverPaper', (v) => ({ ...(v as object), clipped: !(v as { clipped: boolean }).clipped })) },
    { name: 'a colour lighter than itself', law: 'clipped flag', history: OWN_PAPER, corrupt: (t) => replace(t, 'inkOverPaper', (v) => ({ ...(v as object), clipped: true })) },
  ],
});

oracleProperty({
  id: 'oklch no throw',
  owns: ['src/shell/art/oklch.ts#toGamut', 'src/shell/art/oklch.ts#outOfGamut', 'src/shell/art/oklch.ts#hex', 'src/shell/art/oklch.ts#inkOverPaper', 'src/shell/art/oklch.ts#srgb'],
  law: {
    statement: 'For every target and paper with lightness 0..1 and chroma ≥ 0, Infinity included, toGamut, outOfGamut, hex, srgb and inkOverPaper return well-formed data: finite numbers, a boolean, a 0..1 triple, and #rrggbb strings.',
    authority: 'The contract of each function: each returns a value for a valid colour (src/shell/art/oklch.ts).',
    limits: DOMAIN,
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
