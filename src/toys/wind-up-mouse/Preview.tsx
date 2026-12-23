import { useMemo } from 'react';
import { FEET_Y, MOUSE_BOX } from './anchors';
import { ShelfPlates } from './Backdrop';
import { MouseFigure } from './MouseDrawing';
import { SHELF, SHELF_SEED } from './shelf-config';
import { buildShelf } from './shelf-scene';

/**
 * Wind-up Mouse's Card preview: the real shelf from the same generator, with the
 * real mouse on it, half wound. Decorative: the Card's title and link carry the
 * meaning.
 *
 * The shelf is built SQUARE and the Card shows a 5:3 window of it, because at the
 * Card's own squat aspect the mouse would fill it from edge to edge.
 */
export const CARD_PX = { w: 620, h: 620 };
/** The window the Card shows, in frame units: its top, and its height (100 x 60 is 5:3). */
export const CARD_WINDOW = { top: 20, h: 60 };

/** The Card's shelf and its mouse's box, in frame units (y down). */
export function cardScene() {
  const art = buildShelf(SHELF, CARD_PX.w, CARD_PX.h, SHELF_SEED);
  const scale = art.mw / MOUSE_BOX.w;
  return { art, scale, left: 50 - art.mw / 2, top: art.feetY - FEET_Y * scale };
}

export function Preview() {
  const { art, scale, left, top } = useMemo(cardScene, []);
  return (
    <svg
      viewBox={`0 ${CARD_WINDOW.top} 100 ${CARD_WINDOW.h}`}
      preserveAspectRatio="xMidYMid slice"
      width="100%"
      height="100%"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <ShelfPlates art={art} />
      <g transform={`translate(${left} ${top}) scale(${scale})`}>
        <MouseFigure windDeg={20} progress={0.4} />
      </g>
    </svg>
  );
}
