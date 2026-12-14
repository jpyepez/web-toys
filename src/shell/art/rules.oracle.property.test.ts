// @vitest-environment node
/**
 * This oracle owns the house colour and line checks: `paletteViolations` and
 * `lineViolations` return one message for each house rule a Toy's palette or
 * scenery breaks, and nothing for a palette that keeps them all. It owns those
 * two functions in `src/shell/art/rules.ts`, and the checks they call.
 *
 * ```ts
 * paletteViolations({ corridor: [{ l: 0.85, c: 0.04, h: 200 }] })    // → []: in the band, 0.35 clear of the cast
 * paletteViolations({ corridor: [{ l: 0.8 - 1e-9, c: 0.04, h: 200 }] }) // → the band and the cast, the colour printed below 0.8
 * paletteViolations({ corridor: [{ l: NaN, c: 0.04, h: 200 }] })     // → the colour is unreadable, and nothing else
 * paletteViolations({ corridor: [] })                                // → the corridor is empty
 * lineViolations(2.6, { tree: 1.3 }, 0.5)                             // → []: a line may reach the ratio, not pass it
 * ```
 *
 * Why is 0.799999999 a failure that is hard to see? Every Toy's palette test
 * asserts `paletteViolations(source)` is empty, and the message is all a
 * person sees when it is not. A colour a hair below the band printed as
 * `l 0.800` reads as legal, and the colour nobody can read at all (NaN, from a
 * bad computation) passed every rule, because every comparison with NaN is
 * false.
 *
 * Three parts decide the answer. The table holds the limits from the critter
 * art skill: the corridor band, the cast's and the ink's clearance, the object
 * floor, the scene's chroma cap and the paper. The colour rules read one
 * colour against the table; the list rules read the corridor as a whole (its
 * spread, and whether it is empty). The message names the rule and the colour,
 * with numbers that show the break.
 *
 * Corridor: for every corridor, the check reports each readable colour outside
 * L 0.80–0.93 or within 0.30 of the cast's lightness (0.50), a corridor whose
 * readable colours span more than 0.15 of lightness, and an empty corridor.
 * Objects: each readable object below L 0.54, or within 0.30 of the ink's
 * lightness (0.24). Scene: each readable colour in either list with chroma over
 * 0.8 × the cast's 0.135, or lighter than the paper (0.94). Source: the colour
 * table in `.claude/skills/critter-art/SKILL.md` (lines 49–72) and `house.ts`.
 * Unreadable: a colour whose lightness, chroma or hue is not a finite number is
 * reported as unreadable, in its own list, and judged by no other rule. Lines:
 * for every positive contour width, `lineViolations` reports each line whose
 * width is over ratio × contour (ratio 1 by default), and each width below zero
 * or not a number as not a width; a line exactly at the ratio passes. Messages: each message
 * names one rule the colour or line breaks, in that rule's words, and prints
 * the deciding number so that it reads on the broken side of the limit; there
 * are no extra or duplicate messages. Decisions by JP Yepez (GitHub jpyepez),
 * 2026-12-13: an unreadable colour and an empty corridor are reported, a line
 * may reach the ratio, and a message never prints a break as legal. Decisions
 * by JP Yepez (GitHub jpyepez), 2026-12-14: every number is read as a decimal
 * to twelve places, the way the table writes its limits, so 0.93 − 0.78 is a
 * spread of exactly 0.15, 0.8 × 0.135 is exactly 0.108, float noise is no
 * break and a value 1e-9 past a limit is past it; and a line width below zero
 * is reported as not a width, like one that is not a number.
 *
 * The model reads numbers the same way. It predicts the
 * set of breaks: rule, list and colour, or rule and line. The driver calls
 * `paletteViolations` with and without objects, and `lineViolations` with and
 * without a ratio. The check matches each message to one predicted break by its
 * rule's words and its printed colour, then reads the deciding number back off
 * the message. Order is free. The histories put lightness and chroma on each
 * limit, 1e-4, 1e-9 and 1e-15 either side (float noise, as a computed width
 * carries), on a 0.0001 grid, and at NaN and ±Infinity, and line widths the
 * same way around the ratios the Toys use and around zero.
 *
 * Limits. Negative chroma is not generated: nothing says what it means. A
 * contour width of zero, below zero or not a number is outside the lines law.
 * The spread limit (0.15) is wider than the band (0.13), so a corridor over it
 * also breaks the band. The checks see only the colours a Toy lists in
 * `source`. `BANNED_SOURCE` is held by `src/toys/house-rules.test.ts`.
 */
import fc from 'fast-check';
import { oracleProperty, pass, violation, type Observation, type Verdict } from '@tanstack/oracles';
import type { Oklch } from './oklch';
import { lineViolations, paletteViolations } from './rules';

type History = {
  corridor: Oklch[];
  /** `null` leaves `objects` out of the source, as most early Toys did. */
  objects: Oklch[] | null;
  contour: number;
  /** Each scenery line's width, as a multiple of the contour. */
  lines: number[];
  /** `null` calls `lineViolations` without a ratio, so its default applies. */
  ratio: number | null;
};

type Kind =
  | 'corridor band'
  | 'corridor cast'
  | 'corridor spread'
  | 'corridor empty'
  | 'object floor'
  | 'object ink'
  | 'scene chroma'
  | 'scene paper'
  | 'unreadable'
  | 'line'
  | 'line width';
type Break = { kind: Kind; list?: 'corridor' | 'object'; colour?: Oklch; name?: string };
type Expected = { palette: Break[]; lines: Break[] };

/* --- the table: the limits as the critter-art skill writes them ------------ */

/** A number read as a decimal to twelve places, the way the table writes it. */
const dec = (x: number) => Math.round(x * 1e12);
const BAND = { lo: dec(0.8), hi: dec(0.93) };
const MAX_SPREAD = dec(0.15);
const CLEARANCE = dec(0.3);
const CAST_L = dec(0.5);
const INK_L = dec(0.24);
const OBJECT_FLOOR = dec(0.54);
/** 0.8 × the cast's chroma, 0.135. */
const SCENE_CHROMA = dec(0.108);
const PAPER_L = dec(0.94);
/** `SCENERY_LINE_RATIO`: a scenery line may reach the contour, by default. */
const DEFAULT_RATIO = 1;

/* --- the model: the table applied to each colour and list ----------------- */

const readable = (c: Oklch) => Number.isFinite(c.l) && Number.isFinite(c.c) && Number.isFinite(c.h);
const within = (a: number, b: number) => Math.abs(a - b) < CLEARANCE;
const lineName = (i: number) => `line ${i}`;

function model(plan: History): Expected {
  const palette: Break[] = [];
  const objects = plan.objects ?? [];
  if (plan.corridor.length === 0) palette.push({ kind: 'corridor empty' });
  for (const [list, colours] of [['corridor', plan.corridor], ['object', objects]] as const)
    for (const colour of colours) if (!readable(colour)) palette.push({ kind: 'unreadable', list, colour });
  const corridor = plan.corridor.filter(readable);
  const things = objects.filter(readable);
  for (const colour of corridor) {
    const l = dec(colour.l);
    if (l < BAND.lo || l > BAND.hi) palette.push({ kind: 'corridor band', colour });
    if (within(l, CAST_L)) palette.push({ kind: 'corridor cast', colour });
  }
  if (corridor.length > 0) {
    const ls = corridor.map((c) => dec(c.l));
    if (Math.max(...ls) - Math.min(...ls) > MAX_SPREAD) palette.push({ kind: 'corridor spread' });
  }
  for (const colour of things) {
    if (dec(colour.l) < OBJECT_FLOOR) palette.push({ kind: 'object floor', colour });
    if (within(dec(colour.l), INK_L)) palette.push({ kind: 'object ink', colour });
  }
  for (const colour of [...corridor, ...things]) {
    if (dec(colour.c) > SCENE_CHROMA) palette.push({ kind: 'scene chroma', colour });
    if (dec(colour.l) > PAPER_L) palette.push({ kind: 'scene paper', colour });
  }
  const ratio = dec(plan.ratio ?? DEFAULT_RATIO);
  const lines = plan.lines.flatMap((f, i): Break[] => {
    if (Number.isNaN(f) || dec(f) < 0) return [{ kind: 'line width', name: lineName(i) }];
    return dec(f) > ratio ? [{ kind: 'line', name: lineName(i) }] : [];
  });
  return { palette, lines };
}

/* --- reading a message back ------------------------------------------------ */

/** Each rule's words. A message names its rule with them, whatever else it says. */
const WORDS: ReadonlyArray<readonly [Kind, RegExp]> = [
  ['line width', /^line "[^"]*" is \S+ × the cast['’]s, not a width$/],
  ['line', /^line "[^"]*" is \S+ × the cast['’]s, over /],
  ['unreadable', /^(corridor|object) \{.*\} is not a finite colour/],
  ['corridor empty', /^corridor is empty/],
  ['corridor spread', /^corridor spans /],
  ['corridor band', /^corridor \{.*\} is outside L /],
  ['corridor cast', /^corridor \{.*\} is within .* of the cast$/],
  ['object floor', /^object \{.*\} is below L /],
  ['object ink', /^object \{.*\} is within .* of the ink$/],
  ['scene chroma', /^scene \{.*\} has chroma over /],
  ['scene paper', /^scene \{.*\} is lighter than the paper/],
];
const kindOf = (message: string) => WORDS.find(([, words]) => words.test(message))?.[0];

/** Does a printed number stand for this value, to the places it prints? */
function prints(token: string, value: number): boolean {
  if (Number.isNaN(value)) return token === 'NaN';
  if (!Number.isFinite(value)) return Number(token) === value;
  const plain = /^-?\d+(?:\.(\d+))?$/.exec(token);
  if (!plain) return Number(token) === value;
  return Math.abs(Number(token) - value) <= 0.5 * 10 ** -(plain[1]?.length ?? 0) + 1e-15;
}
const printedColour = (message: string) => /\{l (\S+), c (\S+), h (\S+)\}/.exec(message);
const printedLine = (message: string) => /^line "([^"]*)" is (\S+) ×/.exec(message);
const printedSpread = (message: string) => /^corridor spans (\S+) /.exec(message);

/** Does this message report this break: the same rule, list and colour, or the same line? */
function reports(message: string, b: Break): boolean {
  if (kindOf(message) !== b.kind) return false;
  if (b.kind === 'line' || b.kind === 'line width') return printedLine(message)?.[1] === b.name;
  if (b.list && !message.startsWith(`${b.list} `)) return false;
  if (!b.colour) return true;
  const m = printedColour(message);
  return !!m && prints(m[1], b.colour.l) && prints(m[2], b.colour.c) && prints(m[3], b.colour.h);
}

/** One message per break: a maximum matching, so equal colours pair off one each. */
function pair(messages: readonly string[], breaks: readonly Break[]) {
  const owner = new Array<number>(breaks.length).fill(-1);
  const tryMessage = (m: number, seen: boolean[]): boolean => {
    for (let b = 0; b < breaks.length; b++) {
      if (seen[b] || !reports(messages[m], breaks[b])) continue;
      seen[b] = true;
      if (owner[b] < 0 || tryMessage(owner[b], seen)) {
        owner[b] = m;
        return true;
      }
    }
    return false;
  };
  const extra = messages.filter((_, m) => !tryMessage(m, []));
  const missing = breaks.filter((_, b) => owner[b] < 0);
  const pairs = owner.flatMap((m, b) => (m < 0 ? [] : [{ message: messages[m], break: breaks[b] }]));
  return { extra, missing, pairs };
}

/** The deciding number, read off the message, is on the broken side of its limit. */
function showsTheBreak(message: string, b: Break, ratio: number): boolean {
  const colour = printedColour(message);
  const l = colour ? dec(Number(colour[1])) : NaN;
  switch (b.kind) {
    case 'corridor band':
      return l < BAND.lo || l > BAND.hi;
    case 'corridor cast':
      return within(l, CAST_L);
    case 'object floor':
      return l < OBJECT_FLOOR;
    case 'object ink':
      return within(l, INK_L);
    case 'scene chroma':
      return !!colour && dec(Number(colour[2])) > SCENE_CHROMA;
    case 'scene paper':
      return l > PAPER_L;
    case 'corridor spread': {
      const s = printedSpread(message);
      return !!s && dec(Number(s[1])) > MAX_SPREAD;
    }
    case 'line': {
      const w = printedLine(message)?.[2];
      return w !== undefined && dec(Number(w)) > dec(ratio);
    }
    case 'line width': {
      const w = printedLine(message)?.[2];
      return w === 'NaN' || (w !== undefined && dec(Number(w)) < 0);
    }
    case 'unreadable':
    case 'corridor empty':
      return true;
  }
}

/* --- histories ------------------------------------------------------------- */

/** n / 10^places for n in 0..max: every value a decimal, taken back exactly. */
const decimals = (max: number, places: number) =>
  fc.integer({ min: 0, max }).map(
    (n) => n / 10 ** places,
    (v) => {
      const n = typeof v === 'number' ? Math.round(v * 10 ** places) : NaN;
      if (!(n >= 0 && n <= max && n / 10 ** places === v)) throw new Error('not on the grid');
      return n;
    },
  );
/** A step, a hair, and float noise that twelve places cannot see (the 0.5000000000000001 a computed width lands on). */
const OFFSETS = [0, 1e-15, -1e-15, 1e-9, -1e-9, 1e-4, -1e-4];
/** A limit, or noise, a hair or a step either side of it. */
const nearLimit = (limits: readonly number[]) =>
  fc.tuple(fc.constantFrom(...limits), fc.constantFrom(...OFFSETS)).map(
    ([limit, offset]) => limit + offset,
    (v) => {
      for (const limit of limits) for (const offset of OFFSETS) if (limit + offset === v) return [limit, offset];
      throw new Error('not near a limit');
    },
  );
const unreadable = fc.constantFrom(NaN, Infinity, -Infinity);
const number = (limits: readonly number[], grid: fc.Arbitrary<number>) =>
  fc.oneof({ arbitrary: nearLimit(limits), weight: 4 }, { arbitrary: grid, weight: 4 }, { arbitrary: unreadable, weight: 1 });

/** Every lightness the table names, and the edges of the clearances (0.5 ± 0.3, 0.24 ± 0.3). */
const L_LIMITS = [-0.06, 0.2, 0.24, 0.5, 0.54, 0.65, 0.78, 0.8, 0.93, 0.94, 0.95];
const C_LIMITS = [0, 0.108, 0.135];
const colour = fc.record({
  l: number(L_LIMITS, decimals(10_000, 4)),
  c: number(C_LIMITS, decimals(3_000, 4)),
  h: fc.oneof({ arbitrary: decimals(3_600, 1), weight: 12 }, { arbitrary: unreadable, weight: 1 }),
});
/** The ratios Toys pass: half the contour, the feature ratio, soup-pot's 0.75, and the default. */
const RATIOS = [0.5, 0.62, 0.75, 1];
const arbitrary = fc.record({
  corridor: fc.array(colour, { maxLength: 5 }),
  objects: fc.option(fc.array(colour, { maxLength: 4 }), { nil: null }),
  contour: fc.integer({ min: 50, max: 500 }).map(
    (n) => n / 100,
    (v) => {
      const n = typeof v === 'number' ? Math.round(v * 100) : NaN;
      if (!(n >= 50 && n <= 500 && n / 100 === v)) throw new Error('not a contour');
      return n;
    },
  ),
  lines: fc.array(number([0, ...RATIOS], decimals(2_000, 3)), { maxLength: 4 }),
  ratio: fc.option(fc.constantFrom(...RATIOS), { nil: null }),
});

const STATES = [
  'a clean palette',
  'a colour on a limit',
  'a colour a hair past a limit',
  'a colour within float noise of a limit',
  'an unreadable colour',
  'an empty corridor',
  'no objects listed',
  'a spread of exactly 0.15',
  'a spread a hair over 0.15',
  'a line on the ratio',
  'a line a hair over the ratio',
  'a line within float noise of the ratio',
  'a line that is not a number',
  'a line below zero',
  'the default ratio',
] as const;

const ON = [BAND.lo, BAND.hi, OBJECT_FLOOR, PAPER_L, dec(0.2)];
const HAIR = 1_000; // 1e-9, in twelfths of a decimal place

function reached(plan: History): string[] {
  const states: string[] = [];
  const all = [...plan.corridor, ...(plan.objects ?? [])];
  const fine = all.filter(readable);
  if (plan.corridor.length > 0 && model(plan).palette.length === 0) states.push('a clean palette');
  if (fine.some((c) => ON.includes(dec(c.l)) || dec(c.c) === SCENE_CHROMA)) states.push('a colour on a limit');
  if (fine.some((c) => ON.some((x) => Math.abs(dec(c.l) - x) === HAIR) || Math.abs(dec(c.c) - SCENE_CHROMA) === HAIR))
    states.push('a colour a hair past a limit');
  if (fine.some((c) => [...ON, SCENE_CHROMA].some((x) => (dec(c.l) === x && c.l !== x / 1e12) || (dec(c.c) === x && c.c !== x / 1e12))))
    states.push('a colour within float noise of a limit');
  if (all.some((c) => !readable(c))) states.push('an unreadable colour');
  if (plan.corridor.length === 0) states.push('an empty corridor');
  if (plan.objects === null) states.push('no objects listed');
  const ls = plan.corridor.filter(readable).map((c) => dec(c.l));
  const spread = ls.length ? Math.max(...ls) - Math.min(...ls) : 0;
  if (spread === MAX_SPREAD) states.push('a spread of exactly 0.15');
  if (spread - MAX_SPREAD === HAIR) states.push('a spread a hair over 0.15');
  const ratio = dec(plan.ratio ?? DEFAULT_RATIO);
  if (plan.lines.some((f) => dec(f) === ratio)) states.push('a line on the ratio');
  if (plan.lines.some((f) => dec(f) - ratio === HAIR)) states.push('a line a hair over the ratio');
  if (plan.lines.some((f) => dec(f) === ratio && f !== (plan.ratio ?? DEFAULT_RATIO))) states.push('a line within float noise of the ratio');
  if (plan.lines.some((f) => Number.isNaN(f))) states.push('a line that is not a number');
  if (plan.lines.some((f) => dec(f) < 0)) states.push('a line below zero');
  if (plan.ratio === null && plan.lines.length > 0) states.push('the default ratio');
  return states;
}

const at = (l: number, c = 0.05, h = 200): Oklch => ({ l, c, h });
const constructed = [
  {
    name: 'a palette on every limit',
    enters: ['a clean palette', 'a colour on a limit'],
    build: (base: History): History => ({ ...base, corridor: [at(0.8, 0.108), at(0.93, 0, 180)], objects: [at(0.54, 0.05, 90), at(0.94, 0.1, 30)] }),
  },
  {
    name: 'a corridor colour a hair below the band',
    enters: ['a colour a hair past a limit', 'no objects listed'],
    build: (base: History): History => ({ ...base, corridor: [at(0.8 - 1e-9)], objects: null }),
  },
  {
    name: 'an object a hair below the floor',
    enters: ['a colour a hair past a limit'],
    build: (base: History): History => ({ ...base, corridor: [at(0.85)], objects: [at(0.54 - 1e-9, 0.05, 90)] }),
  },
  {
    name: 'a chroma a hair over the scene cap',
    enters: ['a colour a hair past a limit'],
    build: (base: History): History => ({ ...base, corridor: [at(0.85, 0.108 + 1e-9)], objects: [] }),
  },
  {
    name: 'an object a hair lighter than the paper',
    enters: ['a colour a hair past a limit'],
    build: (base: History): History => ({ ...base, corridor: [at(0.85)], objects: [at(0.94 + 1e-9, 0.05, 90)] }),
  },
  {
    name: 'a spread of exactly 0.15',
    enters: ['a spread of exactly 0.15'],
    build: (base: History): History => ({ ...base, corridor: [at(0.78), at(0.93)], objects: [] }),
  },
  {
    name: 'a spread a hair over 0.15',
    enters: ['a spread a hair over 0.15'],
    build: (base: History): History => ({ ...base, corridor: [at(0.8), at(0.95 + 1e-9)], objects: [] }),
  },
  {
    name: 'an unreadable colour in each list',
    enters: ['an unreadable colour'],
    build: (base: History): History => ({ ...base, corridor: [at(NaN), at(0.85, Infinity)], objects: [at(0.6, 0.05, NaN)] }),
  },
  {
    name: 'an empty corridor',
    enters: ['an empty corridor'],
    build: (base: History): History => ({ ...base, corridor: [], objects: [] }),
  },
  {
    name: 'a line on the ratio',
    enters: ['a line on the ratio'],
    build: (base: History): History => ({ ...base, contour: 2.6, lines: [0.5], ratio: 0.5 }),
  },
  {
    name: 'a line a hair over the ratio',
    enters: ['a line a hair over the ratio'],
    build: (base: History): History => ({ ...base, contour: 2.6, lines: [0.5 + 1e-9], ratio: 0.5 }),
  },
  {
    name: 'a line a float noise over the ratio',
    enters: ['a line within float noise of the ratio'],
    build: (base: History): History => ({ ...base, contour: 2.6, lines: [0.5 + 1e-15], ratio: 0.5 }),
  },
  {
    name: 'colours a float noise off their limits',
    enters: ['a colour within float noise of a limit'],
    build: (base: History): History => ({ ...base, corridor: [at(0.8 - 1e-15), at(0.93 + 1e-15, 0.108 + 1e-15)], objects: [at(0.54 - 1e-15, 0.05, 90), at(0.94 + 1e-15, 0.05, 30)] }),
  },
  {
    name: 'a line that is not a number',
    enters: ['a line that is not a number'],
    build: (base: History): History => ({ ...base, contour: 2.6, lines: [NaN], ratio: 0.75 }),
  },
  {
    name: 'a line below zero',
    enters: ['a line below zero'],
    build: (base: History): History => ({ ...base, contour: 2.6, lines: [-1e-9, -Infinity, 0], ratio: 0.5 }),
  },
  {
    name: 'a line as thick as the contour, by default',
    enters: ['the default ratio', 'a line on the ratio'],
    build: (base: History): History => ({ ...base, contour: 2.6, lines: [1, 0.62], ratio: null }),
  },
];

/* --- the driver: the public calls, recorded as data ------------------------ */

function attempt(observe: (checkpoint: string, value: unknown) => void, checkpoint: string, call: () => unknown) {
  try {
    observe(checkpoint, call());
  } catch (error) {
    observe(checkpoint, { threw: String(error) });
  }
}

function driver(plan: History, observe: (checkpoint: string, value: unknown) => void) {
  attempt(observe, 'palette', () =>
    paletteViolations(plan.objects === null ? { corridor: plan.corridor } : { corridor: plan.corridor, objects: plan.objects }),
  );
  const lines = Object.fromEntries(plan.lines.map((f, i) => [lineName(i), plan.contour * f]));
  attempt(observe, 'lines', () =>
    plan.ratio === null ? lineViolations(plan.contour, lines) : lineViolations(plan.contour, lines, plan.ratio),
  );
}

/* --- the check -------------------------------------------------------------- */

const seen = (trace: ReadonlyArray<Observation>, checkpoint: string) => trace.find((o) => o.checkpoint === checkpoint)?.value;
const replace = (trace: ReadonlyArray<Observation>, checkpoint: string, value: (old: string[]) => unknown) =>
  trace.map((o) => (o.checkpoint === checkpoint ? { checkpoint, value: value(o.value as string[]) } : o));
const isMessages = (v: unknown): v is string[] => Array.isArray(v) && v.every((m) => typeof m === 'string');

/** A law over some of the rules: each break of those rules is reported once, and nothing else of them. */
function holds(law: string, checkpoint: 'palette' | 'lines', kinds: readonly Kind[], trace: ReadonlyArray<Observation>, breaks: Break[]): Verdict {
  const got = seen(trace, checkpoint);
  if (!isMessages(got)) return violation(checkpoint, 'the check did not return its messages', law, { actual: got, expected: 'string[]' });
  const mine = got.filter((m) => kinds.includes(kindOf(m) as Kind));
  const { extra, missing } = pair(mine, breaks.filter((b) => kinds.includes(b.kind)));
  if (missing.length) return violation(checkpoint, 'a broken rule is not reported', law, { actual: got, expected: missing });
  if (extra.length) return violation(checkpoint, 'a rule is reported that the palette keeps', law, { actual: extra, expected: 'nothing' });
  return pass;
}

const histories = { arbitrary, states: STATES, runs: 200, fixedSeeds: [4271], constructed };
const TABLE = '.claude/skills/critter-art/SKILL.md, the colour table (lines 49–72), with the values in src/shell/art/house.ts';
const DECIMALS = 'Decision by JP Yepez (GitHub jpyepez), 2026-12-14: numbers are read as decimals to twelve places, as the table writes its limits.';
const READ_AS_DECIMALS = 'Negative chroma is not generated: nothing says what it means.';
const drop = (words: RegExp) => (messages: string[]) => messages.filter((m) => !words.test(m));

/* --- the laws ---------------------------------------------------------------- */

oracleProperty({
  id: 'palette corridor',
  owns: ['src/shell/art/rules.ts#paletteViolations', 'src/shell/art/rules.ts#lineViolations'],
  law: {
    statement:
      'For every corridor, paletteViolations reports each readable colour outside L 0.80–0.93 or within 0.30 of the cast’s lightness, a corridor whose readable colours span more than 0.15 of lightness, and an empty corridor; and no other corridor rule.',
    authority: `${TABLE}: "L 0.80–0.93, and the whole corridor spans ≤ 0.15 of lightness"; "Cast ↔ corridor ΔL ≥ 0.30". Decision by JP Yepez (GitHub jpyepez), 2026-12-13: an empty corridor is reported. ${DECIMALS}`,
    limits: `${READ_AS_DECIMALS} The spread limit is wider than the band, so a corridor over it also breaks the band.`,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    return holds('palette corridor', 'palette', ['corridor band', 'corridor cast', 'corridor spread', 'corridor empty'], trace, expected.palette);
  },
  calibrations: [
    { name: 'band break dropped', law: 'palette corridor', history: { constructed: 'a corridor colour a hair below the band' }, corrupt: (t) => replace(t, 'palette', drop(/outside L/)) },
    { name: 'spread passed', law: 'palette corridor', history: { constructed: 'a spread a hair over 0.15' }, corrupt: (t) => replace(t, 'palette', drop(/spans/)) },
    { name: 'empty corridor passed', law: 'palette corridor', history: { constructed: 'an empty corridor' }, corrupt: (t) => replace(t, 'palette', drop(/is empty/)) },
    { name: 'exact spread reported', law: 'palette corridor', history: { constructed: 'a spread of exactly 0.15' }, corrupt: (t) => replace(t, 'palette', (m) => [...m, 'corridor spans 0.15000000000000002 of lightness, over 0.15']) },
  ],
});

oracleProperty({
  id: 'palette objects',
  owns: ['src/shell/art/rules.ts#paletteViolations', 'src/shell/art/rules.ts#lineViolations'],
  law: {
    statement: 'For every list of objects, paletteViolations reports each readable object below L 0.54, or within 0.30 of the ink’s lightness; and no other object rule.',
    authority: `${TABLE}: "L ≥ 0.54, so the INK clears it by 0.30"; "Ink ↔ object ΔL ≥ 0.30". ${DECIMALS}`,
    limits: READ_AS_DECIMALS,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    return holds('palette objects', 'palette', ['object floor', 'object ink'], trace, expected.palette);
  },
  calibrations: [
    { name: 'floor break dropped', law: 'palette objects', history: { constructed: 'an object a hair below the floor' }, corrupt: (t) => replace(t, 'palette', drop(/below L/)) },
  ],
});

oracleProperty({
  id: 'palette scene',
  owns: ['src/shell/art/rules.ts#paletteViolations', 'src/shell/art/rules.ts#lineViolations'],
  law: {
    statement: 'For every readable colour in the corridor or the objects, paletteViolations reports it if its chroma is over 0.8 × the cast’s 0.135, or it is lighter than the paper; and no other scene rule.',
    authority: `${TABLE}: "Scene chroma ≤ 0.8 × cast chroma"; "Paper: the lightest surface in the app". ${DECIMALS}`,
    limits: READ_AS_DECIMALS,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    return holds('palette scene', 'palette', ['scene chroma', 'scene paper'], trace, expected.palette);
  },
  calibrations: [
    { name: 'paper break dropped', law: 'palette scene', history: { constructed: 'an object a hair lighter than the paper' }, corrupt: (t) => replace(t, 'palette', drop(/lighter than the paper/)) },
    { name: 'chroma on the cap reported', law: 'palette scene', history: { constructed: 'a palette on every limit' }, corrupt: (t) => replace(t, 'palette', (m) => [...m, 'scene {l 0.800, c 0.108, h 200} has chroma over 0.8 × the cast’s']) },
  ],
});

oracleProperty({
  id: 'palette unreadable',
  owns: ['src/shell/art/rules.ts#paletteViolations', 'src/shell/art/rules.ts#lineViolations'],
  law: {
    statement: 'For every colour whose lightness, chroma or hue is not a finite number, paletteViolations reports it as unreadable in its own list, and judges it by no other rule.',
    authority: `Decision by JP Yepez (GitHub jpyepez), 2026-12-13: a colour the rules cannot read is reported, not passed. The table’s limits are numbers, and NaN is on neither side of one. ${DECIMALS}`,
    limits: READ_AS_DECIMALS,
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    const law = 'palette unreadable';
    const verdict = holds(law, 'palette', ['unreadable'], trace, expected.palette);
    if (verdict !== pass) return verdict;
    // Judged by no other rule: no message of another rule names an unreadable colour.
    const judged = (seen(trace, 'palette') as string[]).filter((m) => {
      const c = printedColour(m);
      return kindOf(m) !== 'unreadable' && !!c && [c[1], c[2], c[3]].some((x) => !Number.isFinite(Number(x)));
    });
    return judged.length ? violation('palette', 'an unreadable colour is judged by another rule', law, { actual: judged, expected: 'nothing' }) : pass;
  },
  calibrations: [
    { name: 'unreadable colours passed', law: 'palette unreadable', history: { constructed: 'an unreadable colour in each list' }, corrupt: (t) => replace(t, 'palette', () => []) },
    { name: 'unreadable chroma judged', law: 'palette unreadable', history: { constructed: 'an unreadable colour in each list' }, corrupt: (t) => replace(t, 'palette', (m) => [...m, 'scene {l 0.850, c Infinity, h 200} has chroma over 0.8 × the cast’s']) },
  ],
});

oracleProperty({
  id: 'scenery lines',
  owns: ['src/shell/art/rules.ts#paletteViolations', 'src/shell/art/rules.ts#lineViolations'],
  law: {
    statement:
      'For every positive contour width and every scenery line, lineViolations reports the line exactly when its width is over ratio × contour (ratio 1 by default), and reports a width below zero or not a number as not a width; a line on the ratio passes.',
    authority: `src/shell/art/rules.ts, SCENERY_LINE_RATIO: "Scenery lines may reach at most this fraction of the cast’s contour". Decision by JP Yepez (GitHub jpyepez), 2026-12-13: a line on the ratio passes. Decision by JP Yepez (GitHub jpyepez), 2026-12-14: a width below zero is reported as not a width, like one that is not a number. ${DECIMALS}`,
    limits: 'A contour width of zero, below zero or not a number is not generated. Widths are read as multiples of the contour.',
  },
  histories,
  model,
  reached,
  driver,
  check(_plan, trace, expected): Verdict {
    return holds('scenery lines', 'lines', ['line', 'line width'], trace, expected.lines);
  },
  calibrations: [
    { name: 'line on the ratio reported', law: 'scenery lines', history: { constructed: 'a line on the ratio' }, corrupt: (t) => replace(t, 'lines', () => ['line "line 0" is 0.50 × the cast’s, over 0.5']) },
    { name: 'line over the ratio passed', law: 'scenery lines', history: { constructed: 'a line a hair over the ratio' }, corrupt: (t) => replace(t, 'lines', () => []) },
    { name: 'line below zero passed', law: 'scenery lines', history: { constructed: 'a line below zero' }, corrupt: (t) => replace(t, 'lines', () => []) },
  ],
});

oracleProperty({
  id: 'violation messages',
  owns: ['src/shell/art/rules.ts#paletteViolations', 'src/shell/art/rules.ts#lineViolations'],
  law: {
    statement:
      'For every palette and every set of scenery lines, each message names one rule that a colour, the corridor or a line breaks, in that rule’s words, and prints the deciding number so that it reads on the broken side of the limit; no message is extra or repeated.',
    authority: `src/shell/art/rules.ts: "a failure names every broken colour or line at once". Decision by JP Yepez (GitHub jpyepez), 2026-12-13: a message never prints a break as legal. ${DECIMALS}`,
    limits: `${READ_AS_DECIMALS} The rest of a message's wording, and the order of the messages, are free.`,
  },
  histories,
  model,
  reached,
  driver,
  check(plan, trace, expected): Verdict {
    const law = 'violation messages';
    for (const checkpoint of ['palette', 'lines'] as const) {
      const got = seen(trace, checkpoint);
      if (!isMessages(got)) return violation(checkpoint, 'the check did not return its messages', law, { actual: got, expected: 'string[]' });
      const nameless = got.filter((m) => kindOf(m) === undefined);
      if (nameless.length) return violation(checkpoint, 'a message names no rule in its words', law, { actual: nameless, expected: 'a rule' });
      const { extra, pairs } = pair(got, expected[checkpoint]);
      if (extra.length) return violation(checkpoint, 'a message names no break, or repeats one', law, { actual: extra, expected: expected[checkpoint] });
      const legal = pairs.filter((p) => !showsTheBreak(p.message, p.break, plan.ratio ?? DEFAULT_RATIO));
      if (legal.length) return violation(checkpoint, 'a message prints a break as legal', law, { actual: legal.map((p) => p.message), expected: 'the number past its limit' });
    }
    return pass;
  },
  calibrations: [
    {
      name: 'rounded onto the band',
      law: 'violation messages',
      history: { constructed: 'a corridor colour a hair below the band' },
      corrupt: (t) => replace(t, 'palette', (m) => m.map((s) => s.replace(/\{l [^,]+,/, '{l 0.800,'))),
    },
    { name: 'a message with no rule', law: 'violation messages', history: { constructed: 'a palette on every limit' }, corrupt: (t) => replace(t, 'palette', (m) => [...m, 'something is off']) },
    { name: 'a repeated message', law: 'violation messages', history: { constructed: 'an object a hair below the floor' }, corrupt: (t) => replace(t, 'palette', (m) => [...m, ...m]) },
  ],
});
