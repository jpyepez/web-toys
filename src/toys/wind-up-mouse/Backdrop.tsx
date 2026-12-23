import { palette } from './palette';

/**
 * The shelf scene: a warm wall with wide stripes, and a wood shelf board whose
 * front edge is cropped by the frame on both sides. Placeholder art: the final
 * scene is a later ticket. Shapes here are all cropped masses or thin lines.
 */
export const SHELF_TOP = 0.7;
/** The scene is drawn in a 100-wide box that the Toy stretches to the stage. */
export function Backdrop() {
  const { wall, wallStripe, shelf, shelfGrain, shelfEdge, shelfEdgeShade, bracket } = palette;
  return (
    <svg
      data-backdrop=""
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, display: 'block', touchAction: 'none', pointerEvents: 'none' }}
    >
      <rect x={-10} y={-10} width={120} height={120} fill={wall} />
      {[8, 38, 68, 98].map((x) => (
        <rect key={x} x={x} y={-10} width={12} height={120} fill={wallStripe} />
      ))}
      <rect x={-10} y={SHELF_TOP * 100} width={120} height={22} fill={shelf} />
      {[76, 82, 88].map((y, i) => (
        <rect key={y} x={-10 + i * 14} y={y} width={60} height={0.6} rx={0.3} fill={shelfGrain} />
      ))}
      <rect x={-10} y={SHELF_TOP * 100 + 13} width={120} height={10} fill={shelfEdgeShade} />
      <rect x={-10} y={SHELF_TOP * 100 + 12} width={120} height={9} fill={shelfEdge} />
      <path d="M 8 100 L 8 88 L 20 100 Z" fill={bracket} />
      <path d="M 80 100 L 80 88 L 92 100 Z" fill={bracket} />
    </svg>
  );
}
