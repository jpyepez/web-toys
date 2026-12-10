/**
 * The harvested woods config — the deliverable the lab exists to produce.
 *
 * To change the scene, open the lab (`bun run dev -- --port 5180 --strictPort`, then
 * `/lab.html`), pick the `woods` background, tune it in the frame view at BOTH aspects,
 * hit Save, and copy the `scenery.woods` block out of `src/lab/saved/*.json` back here.
 * The generator lives in `woods-scene.ts` and is shared by the lab, the Card and the
 * Toy, so only these numbers move between them.
 */

import { WOODS_DEFAULTS, type WoodsConfig } from './woods-scene';

export const WOODS: WoodsConfig = { ...WOODS_DEFAULTS };

/** The scene seed. Fixed, so the woods are the ones that were judged, every load. */
export const WOODS_SEED = 4271;
