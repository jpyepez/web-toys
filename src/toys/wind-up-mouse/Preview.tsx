import { MouseFigure, MOUSE_BOX } from './MouseDrawing';
import { palette } from './palette';

/**
 * Wind-up Mouse's Card preview: the real tin mouse, key half-turned, on a
 * cropped bit of shelf. Decorative: the Card's title and link carry the meaning.
 */
export function Preview() {
  return (
    <svg viewBox="0 0 300 180" preserveAspectRatio="xMidYMid slice" width="100%" height="100%" aria-hidden="true" style={{ display: 'block' }}>
      <rect x={-10} y={-10} width={320} height={200} fill={palette.wall} />
      {[20, 120, 220].map((x) => (
        <rect key={x} x={x} y={-10} width={36} height={200} fill={palette.wallStripe} />
      ))}
      <rect x={-10} y={140} width={320} height={50} fill={palette.shelf} />
      <rect x={-10} y={166} width={320} height={30} fill={palette.shelfEdge} />
      <g transform={`translate(${150 - MOUSE_BOX.w * 0.45} ${146 - MOUSE_BOX.h * 0.9}) scale(0.9)`}>
        <MouseFigure windDeg={45} progress={0.4} />
      </g>
    </svg>
  );
}
