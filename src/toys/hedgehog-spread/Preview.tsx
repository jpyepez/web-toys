import { useMemo } from 'react';
import { buildWoods } from './woods-scene';
import { WoodsPlates } from './Backdrop';
import { WOODS, WOODS_SEED } from './woods-config';
import { HedgehogFigure } from './HedgehogDrawing';
import { FOOT_FRACTION } from './anchors';

/**
 * Hedgehog Spread's Card preview: the real woods from the same generator, with
 * one hedgehog still curled and one opened, drawn by the real hedgehog.
 * Decorative: the Card's title and link carry the meaning.
 *
 * The woods are built SQUARE and the Card shows their top `CARD_SHOWN` units:
 * the trunks, the rim and the back of the floor. Built at the Card's own squat
 * aspect, the floor is so shallow that the layout's rule shrinks the hedgehogs
 * to specks.
 */
export const CARD_PX = { w: 300, h: 300 };
/** How much of the square's height the Card shows, in frame units from the top: a 5:3 window. */
export const CARD_SHOWN = 60;
/** Where the two hedgehogs stand: centre x as a share of the width, feet as a share of the room below the rim. */
export const CARD_SPOTS = [
  { x: 0.3, feet: 0.4, progress: 0 },
  { x: 0.7, feet: 1, progress: 1 },
] as const;

/** The Card's woods and its two hedgehogs' boxes, in frame units (y down). */
export function cardScene() {
  const art = buildWoods(WOODS, CARD_PX.w, CARD_PX.h, WOODS_SEED);
  const { hw, rimFloor } = art;
  // the room a hedgehog's feet may take: its whole box below the rim, inside the window
  const feetLo = rimFloor + hw * FOOT_FRACTION;
  const feetHi = CARD_SHOWN - hw * (1 - FOOT_FRACTION) - 1;
  const boxes = CARD_SPOTS.map((s) => {
    const feet = feetLo + (feetHi - feetLo) * s.feet;
    return { ...s, left: s.x * 100 - hw / 2, top: feet - hw * FOOT_FRACTION, size: hw };
  });
  return { art, boxes };
}

export function Preview() {
  const { art, boxes } = useMemo(cardScene, []);
  const { frame } = art;
  return (
    <svg
      viewBox={`0 0 ${frame.w} ${CARD_SHOWN}`}
      // anchored at the bottom: a wider Card trims the trunks, never the feet
      preserveAspectRatio="xMidYMax slice"
      width="100%"
      height="100%"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <WoodsPlates art={art} />
      {boxes.map((b) => (
        <g key={b.x} data-card-hedgehog={b.progress} transform={`translate(${b.left} ${b.top}) scale(${b.size / 100})`}>
          <HedgehogFigure progress={b.progress} />
        </g>
      ))}
    </svg>
  );
}
