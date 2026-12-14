/**
 * The house art rules as checks. Each returns the violations it finds, so a
 * test reads `expect(check(...)).toEqual([])` and a failure names every broken
 * colour or line at once. The reasons behind each number live in `house.ts`
 * and the `critter-art` skill; this file only applies them.
 *
 * `src/toys/house-rules.test.ts` runs these against every Toy, so a new Toy is
 * covered the moment its `palette.ts` exports a `source`.
 */

import { cast as houseCast, paper as housePaper, ink as houseInk } from './house';
import type { Oklch } from './oklch';

/** The shape every Toy's `palette.ts` exports as `source`. */
export type PaletteSource = {
  /** Regions the cast is dragged across. Held to the CAST. */
  corridor: readonly Oklch[];
  /** Things landed on or passed. Held to the INK. */
  objects?: readonly Oklch[];
};

/**
 * The corridor's lightness band and its widest allowed spread. The ceiling sits
 * just under the paper (0.94): every shipped field and sky tops out at 0.925–0.93.
 */
export const CORRIDOR = { minL: 0.8, maxL: 0.93, maxSpread: 0.15 } as const;
/** Objects must stay at or above this lightness. */
export const OBJECT_MIN_L = 0.54;
/** Scene chroma may reach at most this fraction of the cast's. */
export const SCENE_CHROMA_RATIO = 0.8;
/** Scenery lines may reach at most this fraction of the cast's contour. */
export const SCENERY_LINE_RATIO = 1;

/**
 * A number read as a decimal to twelve places, the way the house writes its
 * limits: 0.93 − 0.78 is a spread of exactly 0.15, a computed 0.7999999999999999
 * is 0.8, and a value 1e-9 past a limit is past it. Every rule compares this way.
 */
const dec = (x: number) => Math.round(x * 1e12);
/** Is `a` at least `gap` from `b`, read as decimals? A computed 0.7999999999999999 is 0.8. */
const clears = (a: number, b: number, gap: number) => Math.abs(dec(a) - dec(b)) >= dec(gap);

/** Three places, unless that would round the value onto a limit it breaks: then every digit. */
const num = (x: number) => {
  const short = x.toFixed(3);
  return Number(short) === x ? short : String(x);
};
const fmt = (c: Oklch) => `{l ${num(c.l)}, c ${num(c.c)}, h ${c.h.toFixed(0)}}`;

/** A colour the rules can read. Every comparison with NaN is false, so one that is not would pass them all. */
const readable = (c: Oklch) => Number.isFinite(c.l) && Number.isFinite(c.c) && Number.isFinite(c.h);
const unreadable = (list: string, colours: readonly Oklch[]) =>
  colours.filter((c) => !readable(c)).map((c) => `${list} ${fmt(c)} is not a finite colour`);

/** The corridor clears the cast, sits in the light band, and spans it narrowly. An empty one checks nothing, so it is reported. */
function corridorViolations(corridor: readonly Oklch[]): string[] {
  if (corridor.length === 0) return ['corridor is empty'];
  const out = unreadable('corridor', corridor);
  const fine = corridor.filter(readable);
  for (const c of fine) {
    if (!clears(c.l, houseCast.lightness, houseCast.minBackdropDeltaL)) out.push(`corridor ${fmt(c)} is within ${houseCast.minBackdropDeltaL} of the cast`);
    if (dec(c.l) < dec(CORRIDOR.minL) || dec(c.l) > dec(CORRIDOR.maxL)) out.push(`corridor ${fmt(c)} is outside L ${CORRIDOR.minL}–${CORRIDOR.maxL}`);
  }
  if (fine.length > 0) {
    const ls = fine.map((c) => dec(c.l));
    const spread = Math.max(...ls) - Math.min(...ls);
    if (spread > dec(CORRIDOR.maxSpread)) out.push(`corridor spans ${num(spread / 1e12)} of lightness, over ${CORRIDOR.maxSpread}`);
  }
  return out;
}

/** Every object is light enough for the ink contour to clear it. */
function objectViolations(objects: readonly Oklch[]): string[] {
  const out = unreadable('object', objects);
  for (const o of objects.filter(readable)) {
    if (dec(o.l) < dec(OBJECT_MIN_L)) out.push(`object ${fmt(o)} is below L ${OBJECT_MIN_L}`);
    if (!clears(o.l, houseInk.l, houseCast.minInkDeltaL)) out.push(`object ${fmt(o)} is within ${houseCast.minInkDeltaL} of the ink`);
  }
  return out;
}

/** No scene colour bids for attention against the cast, or outshines the paper. Unreadable colours are left to the lists that hold them. */
function sceneViolations(scene: readonly Oklch[]): string[] {
  const out: string[] = [];
  for (const c of scene.filter(readable)) {
    if (dec(c.c) > dec(houseCast.chroma * SCENE_CHROMA_RATIO)) out.push(`scene ${fmt(c)} has chroma over ${SCENE_CHROMA_RATIO} × the cast's`);
    if (dec(c.l) > dec(housePaper.l)) out.push(`scene ${fmt(c)} is lighter than the paper`);
  }
  return out;
}

/** All of a palette's colour rules at once. */
export function paletteViolations(source: PaletteSource): string[] {
  const objects = source.objects ?? [];
  return [...corridorViolations(source.corridor), ...objectViolations(objects), ...sceneViolations([...source.corridor, ...objects])];
}

/**
 * Scenery lines may reach, but not pass, `ratio` × the cast's contour: the
 * contour belongs to the figure. `lines` maps each scenery line's name to its
 * width, in the same units as `cast`. A width below zero or not a number is
 * not a width, and is reported as such.
 */
export function lineViolations(cast: number, lines: Record<string, number>, ratio = SCENERY_LINE_RATIO): string[] {
  const limit = dec(ratio);
  return Object.entries(lines).flatMap(([name, w]) => {
    const f = dec(w / cast);
    if (!(f >= 0)) return [`line "${name}" is ${num(w / cast)} × the cast's, not a width`];
    return f > limit ? [`line "${name}" is ${num(w / cast)} × the cast's, over ${ratio}`] : [];
  });
}

/**
 * Patterns banned in Toy source, with the reason each one breaks the style.
 * Checked as text by `src/toys/house-rules.test.ts`. `<ellipse>` is not here:
 * it is right for a soft contact shadow and wrong for a form, and only a
 * reviewer can tell which (see the skill's PRIMITIVES.md).
 */
export const BANNED_SOURCE = [
  { pattern: /\bstroke(Width)?=|\bstroke-width=/, why: 'a uniform stroke is a different line language from the filled contour' },
  { pattern: /\bhsl\(/, why: "author colours in OKLCH; hsl()'s L is not a lightness" },
  { pattern: /Math\.random\(/, why: 'draw randomness from a seeded stream() so a saved config reproduces its picture' },
] as const;
