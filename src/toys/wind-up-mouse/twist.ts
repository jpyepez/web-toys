/**
 * The Twist, as pure rules: two fingers on the key turned around each other
 * wind it up. No DOM and no clock in here, so the component only feeds in what
 * the pointers did.
 *
 * It can't be done wrong: either direction counts, a wobbly or partial turn
 * counts, and winding only ever goes up. Lifting the fingers, losing a pointer
 * or turning back keeps every bit already done. Only the angle of the line
 * between the two fingers counts, never how far apart they are, so a Twist is
 * not a Spread.
 */

/** A pointer on the key, in DOM px. */
export type Contact = { id: number; x: number; y: number };
export type Point = { x: number; y: number };

export type TwistState = {
  /** Full turns wound so far. Never goes down. */
  turns: number;
  /** The first two pointers down on the key; any further one is ignored. */
  pointers: readonly Contact[];
  /** The angle (rad) the winding has been counted up to, for the pair or the single finger. */
  angle: number | null;
};

/** The Goal: this many full turns of the key. */
export const GOAL_TURNS = 3;
/** One finger moved around the key winds this many times slower than a pair. */
export const ONE_FINGER_SLOWDOWN = 2.5;
/** A turn smaller than this (rad) since the last counted angle is a wobble, not a turn. */
export const DEAD_ZONE = 0.05;

export const initial: TwistState = { turns: 0, pointers: [], angle: null };

const TAU = Math.PI * 2;
/** An angle brought into (-π, π]. */
const wrap = (a: number) => a - TAU * Math.round(a / TAU);

const pairAngle = (a: Contact, b: Contact) => Math.atan2(b.y - a.y, b.x - a.x);
const aroundAngle = (c: Contact, centre: Point) => Math.atan2(c.y - centre.y, c.x - centre.x);

/** Where the winding is measured from for these pointers: the pair's line, or the lone finger around the key. */
function angleOf(pointers: readonly Contact[], centre: Point): number | null {
  if (pointers.length === 2) return pairAngle(pointers[0], pointers[1]);
  if (pointers.length === 1) return aroundAngle(pointers[0], centre);
  return null;
}

/** Progress toward the Goal, 0 to 1. */
export const progressOf = (s: TwistState) => Math.min(1, s.turns / GOAL_TURNS);

/** A pointer lands. The third and later ones are ignored. Counting starts from where the fingers are. */
export function press(s: TwistState, c: Contact, centre: Point): TwistState {
  if (s.pointers.length >= 2 || s.pointers.some((p) => p.id === c.id)) return s;
  const pointers = [...s.pointers, c];
  return { ...s, pointers, angle: angleOf(pointers, centre) };
}

/** A pointer moves: the turn since the last counted angle, in either direction, winds the key. */
export function move(s: TwistState, c: Contact, centre: Point): TwistState {
  const i = s.pointers.findIndex((p) => p.id === c.id);
  if (i < 0) return s;
  const pointers = s.pointers.map((p, k) => (k === i ? c : p));
  const now = angleOf(pointers, centre);
  if (now === null || s.angle === null) return { ...s, pointers };
  const delta = Math.abs(wrap(now - s.angle));
  if (delta < DEAD_ZONE) return { ...s, pointers };
  const turned = delta / TAU / (pointers.length === 1 ? ONE_FINGER_SLOWDOWN : 1);
  return { turns: s.turns + turned, pointers, angle: now };
}

/** A lifted, cancelled or lost pointer. The winding is kept; counting restarts from the remaining finger. */
export function release(s: TwistState, id: number, centre: Point): TwistState {
  if (!s.pointers.some((p) => p.id === id)) return s;
  const pointers = s.pointers.filter((p) => p.id !== id);
  return { ...s, pointers, angle: angleOf(pointers, centre) };
}
