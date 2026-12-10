/**
 * The Spread, as pure rules: two fingers on a hedgehog moved apart uncurl it.
 * No DOM and no clock in here, so the component only feeds in what the
 * pointers did.
 *
 * It can't be done wrong: any pair of pointers counts, in any direction, and
 * progress only ever goes up. Moving the fingers together, lifting them or
 * losing them keeps every bit of uncurling already done.
 */

/** A pointer on a hedgehog, in DOM px. */
export type Contact = { id: number; x: number; y: number };

export type SpreadState = {
  /** 0 (curled) to 1 (open). Never goes down. */
  progress: number;
  /** The first two pointers down on the hedgehog; any further one is ignored. */
  pointers: readonly Contact[];
  /** The widest the current pair has been apart; only a wider spread adds progress. */
  reach: number;
};

export type Stage = 'curled' | 'nose' | 'feet' | 'open';

/** Growing the distance by this many hedgehog widths opens a hedgehog. */
export const FULL_SPREAD_WIDTHS = 1;
/** One finger held on a hedgehog opens it in this long (ms): about 2.5x slower than a calm Spread. */
export const ONE_FINGER_OPEN_MS = 6000;
/** The progress where the feet come out. Below it, past zero, is the nose. */
export const FEET_AT = 0.3;

export const initial: SpreadState = { progress: 0, pointers: [], reach: 0 };

const gap = (a: Contact, b: Contact) => Math.hypot(a.x - b.x, a.y - b.y);
const cap = (p: number) => Math.min(1, Math.max(0, p));

/** The stage a hedgehog shows at this progress. */
export function stageOf(progress: number): Stage {
  if (progress >= 1) return 'open';
  if (progress >= FEET_AT) return 'feet';
  return progress > 0 ? 'nose' : 'curled';
}

/** A pointer lands. The third and later ones are ignored; the second forms the pair. */
export function press(s: SpreadState, c: Contact): SpreadState {
  if (s.pointers.length >= 2 || s.pointers.some((p) => p.id === c.id)) return s;
  const pointers = [...s.pointers, c];
  return { ...s, pointers, reach: pointers.length === 2 ? gap(pointers[0], pointers[1]) : 0 };
}

/**
 * A pointer moves. With two down, the pair growing wider than it has been adds
 * progress, in hedgehog widths; narrowing adds nothing and takes nothing.
 */
export function move(s: SpreadState, c: Contact, width: number): SpreadState {
  if (!s.pointers.some((p) => p.id === c.id)) return s;
  const pointers = s.pointers.map((p) => (p.id === c.id ? c : p));
  if (pointers.length < 2) return { ...s, pointers };
  const d = gap(pointers[0], pointers[1]);
  const growth = Math.max(0, d - s.reach);
  return {
    progress: cap(s.progress + growth / (Math.max(1, width) * FULL_SPREAD_WIDTHS)),
    pointers,
    reach: Math.max(s.reach, d),
  };
}

/** A pointer lifts, is cancelled or is lost. Progress is kept. */
export function release(s: SpreadState, id: number): SpreadState {
  if (!s.pointers.some((p) => p.id === id)) return s;
  return { ...s, pointers: s.pointers.filter((p) => p.id !== id), reach: 0 };
}

/** Time passes (ms): a single finger held on the hedgehog uncurls it slowly. */
export function hold(s: SpreadState, ms: number): SpreadState {
  if (s.pointers.length !== 1) return s;
  return { ...s, progress: cap(s.progress + ms / ONE_FINGER_OPEN_MS) };
}
