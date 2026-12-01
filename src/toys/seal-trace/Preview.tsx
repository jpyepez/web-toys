import { useMemo } from 'react';
import { buildSea } from './sea-scene';
import { SeaPlates } from './SeaBackdrop';
import { SEA, SEA_SEED } from './sea-config';
import { FishFigure, SEAL_FOOT_FRACTION, SealFigure } from './SealDrawing';
import { palette } from './palette';

/**
 * Seal Trace's Card preview: the real sea from the same generator, with the real seal on
 * its shelf and the real fish, and a wake curling up from the seal toward a fish.
 * Decorative: the Card's title and link carry the meaning.
 *
 * The sea is built SQUARE and the Card shows its lower part: the seal on its shelf and
 * the two lower fish. Built at the Card's own squat aspect, the fish sit so close above
 * the shelf that its edge has to dip round them, which reads as a row of peaks.
 */
const CARD_PX = { w: 500, h: 500 };
/**
 * The Card is a picture, never played, so its ice may come closer to the fish than the
 * Toy's does: at the Toy's clearance the shelf dips into a V under the lower right fish.
 */
const CARD_SEA = { ...SEA, fishClearance: 0.15 };

export function Preview() {
  const art = useMemo(() => buildSea(CARD_SEA, CARD_PX.w, CARD_PX.h, SEA_SEED), []);
  const { sw, home, frame } = art;
  const fw = art.fishR * 2;
  // The line the seal is about to swim: from just in front of its nose up to the fish
  // it is facing.
  const [tx, ty] = art.fish[3];
  const from: [number, number] = [home[0] + sw * 0.45, home[1] - sw * 0.55];
  const wake = Array.from({ length: 6 }, (_, i) => {
    const t = (i + 1) / 7;
    const x = from[0] + (tx - fw * 0.6 - from[0]) * t;
    const y = from[1] + (ty - from[1]) * t - Math.sin(t * Math.PI) * sw * 0.25;
    return { x, y, r: sw * (0.035 + 0.025 * (1 - t)) };
  });
  return (
    <svg
      viewBox={`0 ${frame.h - 60} ${frame.w} 60`}
      preserveAspectRatio="xMidYMax slice"
      width="100%"
      height="100%"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      <SeaPlates art={art} />
      {wake.map((d, i) => (
        <circle key={i} cx={d.x} cy={d.y} r={d.r} fill={palette.paper} />
      ))}
      {art.fish.map(([x, y], i) => (
        <g key={i} transform={`translate(${x - fw / 2} ${y - fw / 2}) scale(${fw / 100})`}>
          <FishFigure index={i} />
        </g>
      ))}
      <g transform={`translate(${home[0] - sw / 2} ${home[1] - sw * SEAL_FOOT_FRACTION}) scale(${sw / 100})`}>
        <SealFigure />
      </g>
    </svg>
  );
}
