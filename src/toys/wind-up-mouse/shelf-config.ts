/**
 * The harvested shelf config: the deliverable the lab exists to produce.
 *
 * To change the scene, open the lab (`bun run dev -- --port 5180 --strictPort`, then
 * `/lab.html`), pick the `shelf` background, tune it in the frame view at BOTH
 * aspects, hit Save, and copy the `scenery.shelf` block out of `src/lab/saved/*.json`
 * back here. The generator (`shelf-scene.ts`) is shared by the lab, the Card and the
 * Toy, so only these numbers move between them.
 */

import { SHELF_DEFAULTS, type ShelfConfig } from './shelf-scene';

export const SHELF: ShelfConfig = { ...SHELF_DEFAULTS };

/** The scene seed. Fixed, so the shelf is the one that was judged, every load. */
export const SHELF_SEED = 4271;
