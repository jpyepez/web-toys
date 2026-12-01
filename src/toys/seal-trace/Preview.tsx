import { FishFigure, SealFigure } from './SealDrawing';
import { palette } from './palette';

/**
 * Seal Trace's Card preview: the real seal and real fish on the icy sea, with a
 * wake trail curling toward a fish. Decorative: the Card's title and link carry
 * the meaning.
 */
const WAKE: ReadonlyArray<readonly [number, number, number]> = [
  [42, 42, 1.6],
  [48, 38, 1.9],
  [54, 33, 2.2],
  [61, 28, 2.5],
  [68, 23, 2.8],
];

export function Preview() {
  return (
    <svg viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
      <rect x={0} y={0} width={100} height={60} fill={palette.water} />
      <rect x={0} y={38} width={100} height={22} fill={palette.waterDeep} opacity={0.45} />
      <path d="M4,50 C14,44 46,44 56,50 C60,56 50,60 30,60 C12,60 2,56 4,50Z" fill={palette.iceFace} />
      <path d="M4,49 C14,43 46,43 56,49 C58,52 48,53 30,53 C12,53 3,52 4,49Z" fill={palette.ice} />
      {WAKE.map(([x, y, r], i) => (
        <circle key={i} cx={x} cy={y} r={r} fill={palette.paper} />
      ))}
      <g transform="translate(78 4) scale(0.2)">
        <FishFigure index={0} />
      </g>
      <g transform="translate(8 14) scale(0.16)">
        <FishFigure index={2} />
      </g>
      <g transform="translate(20 22) scale(0.3)">
        <SealFigure />
      </g>
    </svg>
  );
}
