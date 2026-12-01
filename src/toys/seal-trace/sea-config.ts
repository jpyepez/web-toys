/**
 * The harvested sea config — the deliverable the lab exists to produce.
 *
 * To change the scene, open the lab (`bun run dev`, then `/lab.html`), pick the `sea`
 * background, tune it in the frame view at BOTH aspects, hit Save, and copy the
 * `scenery.sea` block out of `src/lab/saved/*.json` back here. The generator lives in
 * `sea-scene.ts` and is shared by the lab and the Toy, so only these numbers move
 * between them.
 */

import { SEA_DEFAULTS, type SeaConfig } from './sea-scene';

export const SEA: SeaConfig = { ...SEA_DEFAULTS };

/** The scene seed. Fixed, so the sea is the one that was judged, every load. */
export const SEA_SEED = 9137;
