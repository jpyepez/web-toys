/**
 * Where the tin mouse's parts sit in its own box, in one place: the drawing, the
 * key's hit area, the ghost fingers, the shelf and the Card all read these, so a
 * part that moves in the drawing moves everywhere.
 */

/** The mouse's box. It faces right. */
export const MOUSE_BOX = { w: 200, h: 150 };
/** Where the wheels touch the shelf, in box units from the top. */
export const FEET_Y = 142;
/** The middle of the key: what a Twist turns around. */
export const KEY_AT = { x: 88, y: 57 };
/** The key's two loops: how far each one's middle is from the key's middle, and its radius. */
export const KEY_LOBE_OFFSET = 27;
export const KEY_LOBE_R = 20;
/** The way the key points at rest (degrees), so one loop stands up off the mouse's back. */
export const KEY_REST_DEG = -68;
/** The furthest the drawn key reaches from its middle, contour included. */
export const KEY_REACH = KEY_LOBE_OFFSET + KEY_LOBE_R + 4;
/** Room (box units) around the drawn key that still counts as on it. */
const KEY_SLACK = 10;
/** The key's round hit area, as a share of the mouse's width: the drawn key at any angle, with room to spare. */
export const KEY_HIT = ((KEY_REACH + KEY_SLACK) * 2) / MOUSE_BOX.w;
/** The middle of the spiral tail spring. */
export const SPRING_AT = { x: 18, y: 36 };

/** Where the wheels stand, as a share of the stage's height from the top. */
export const FEET_SHARE = 0.72;

/**
 * The mouse's rendered width in px, and the scene's unit: big enough to take two
 * fingers on its key, and capped by the height so it fits a landscape phone.
 */
export function mouseWidth({ w, h }: { w: number; h: number }): number {
  return Math.min(380, Math.max(200, Math.min(w * 0.7, h * 0.78)));
}
