/**
 * The Outro's scamper, as numbers: right along the shelf, about face, left past the
 * middle, about face again, and home. The mouse always runs nose first.
 */

/** Where the mouse is (vw from the middle) at each of `SCAMPER_TIMES`. */
export const SCAMPER_X = [0, 42, -42, 0] as const;
/** When it gets there, as shares of the Outro. */
export const SCAMPER_TIMES = [0, 0.26, 0.72, 1] as const;
/** How long it takes to turn round, as a share of the Outro. */
const ABOUT_FACE = 0.05;
/** Which way it faces: 1 right (as drawn), -1 left. */
export const FACING = [1, 1, -1, -1, 1, 1] as const;
export const FACING_TIMES = [
  0,
  SCAMPER_TIMES[1] - ABOUT_FACE / 2,
  SCAMPER_TIMES[1] + ABOUT_FACE / 2,
  SCAMPER_TIMES[2] - ABOUT_FACE / 2,
  SCAMPER_TIMES[2] + ABOUT_FACE / 2,
  1,
] as const;
