/**
 * Where things are on the hedgehog drawing, as shares of its square box. Kept
 * apart from `HedgehogDrawing.tsx` so the pure layout and scene code can read
 * them without React. The drawing is authored against these; the Toy, the
 * layout, the ghost fingers and the Card place things from them.
 */

/** The drawing's box: 100x100. */
export const VB = 100;
/** Where the feet stand, in the box (y from the top). The anchor the layout puts on the ground. */
export const FOOT_Y = 88;
/** The same, as a share of the box from the top. */
export const FOOT_FRACTION = FOOT_Y / VB;
/** The middle of the curled ball, as shares of the box: where the idle demo's ghost presses. */
export const BALL_CENTRE = { x: 0.5, y: 0.62 } as const;
/** Where the Outro's apple sits on the open hedgehog's back, as shares of the box (its middle). */
export const APPLE_AT = { x: 0.44, y: 0.45 } as const;
/** The apple's width, as a share of the box. */
export const APPLE_SIZE = 0.22;
