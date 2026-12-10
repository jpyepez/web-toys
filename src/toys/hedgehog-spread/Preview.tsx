import { HedgehogFigure } from './HedgehogDrawing';
import { palette } from './palette';

/**
 * Hedgehog Spread's Card preview: a miniature autumn ground with one hedgehog
 * still curled and one opened, drawn by the real hedgehog. Decorative: the
 * Card's title and link carry the meaning.
 */
export function Preview() {
  return (
    <svg viewBox="0 0 100 60" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
      <rect width={100} height={60} fill={palette.air} />
      <path d="M0 22 Q25 16 50 21 T100 19 L100 60 L0 60 Z" fill={palette.ground} />
      <path d="M0 46 Q40 40 100 47 L100 60 L0 60 Z" fill={palette.litter} />
      <path d="M12 30 q2-2 4 0 q-2 2-4 0 Z M82 46 q2-2 4 0 q-2 2-4 0 Z M52 52 q2-2 4 0 q-2 2-4 0 Z" fill={palette.leafOrange} />
      <path d="M70 28 q2-2 4 0 q-2 2-4 0 Z M30 54 q2-2 4 0 q-2 2-4 0 Z" fill={palette.leafRed} />
      <g transform="translate(4 8) scale(0.4)">
        <HedgehogFigure progress={0} />
      </g>
      <g transform="translate(52 3) scale(0.46)">
        <HedgehogFigure progress={1} />
      </g>
    </svg>
  );
}
