import { palette } from './palette';

/**
 * The tin mouse, drawn from filled SVG primitives in a 200 × 140 box, facing
 * right. The contour is a slightly bigger ink shape behind each form, never a
 * stroke. Placeholder art: the final drawing is a later ticket.
 */
export const MOUSE_BOX = { w: 200, h: 140 };
/** The key's middle in the box, and the radius of the lobes either side of it. */
export const KEY_AT = { x: 96, y: 50 };
export const KEY_LOBE = 15;
/** The tail spring's middle in the box. */
const SPRING_AT = { x: 26, y: 98 };
const RING = 2.6;

type Props = {
  /** How far the key and the tail spring are turned, in degrees. */
  windDeg?: number;
  /** Winding progress, 0 to 1: the cheeks puff out as it goes up. */
  progress?: number;
  /** The key and spring turn with a slow ease (the spin-down in the Outro) rather than with the fingers. */
  easeTurn?: boolean;
};

const turn = (deg: number, at: { x: number; y: number }, ease: boolean): React.CSSProperties => ({
  transform: `rotate(${deg}deg)`,
  transformOrigin: `${at.x}px ${at.y}px`,
  transition: ease ? 'transform 1400ms cubic-bezier(0.2, 0.7, 0.3, 1)' : undefined,
});

/** The mouse as a group of shapes, so a Card preview can place it in its own scene. */
export function MouseFigure({ windDeg = 0, progress = 0, easeTurn = false }: Props) {
  const cheekR = 6 + 5 * Math.min(1, Math.max(0, progress));
  const { tin, tinShade, contour, key, keyShaft, ear, cheek, eye, eyeShine } = palette;
  return (
    <g data-mouse-figure="">
      {/* tail spring: a coil that turns with the key */}
      <g data-part="spring" style={turn(windDeg, SPRING_AT, easeTurn)}>
        <circle cx={SPRING_AT.x} cy={SPRING_AT.y} r={13 + RING} fill={contour} />
        <circle cx={SPRING_AT.x} cy={SPRING_AT.y} r={13} fill={tin} />
        <circle cx={SPRING_AT.x} cy={SPRING_AT.y} r={8} fill={contour} />
        <circle cx={SPRING_AT.x} cy={SPRING_AT.y} r={5.5} fill={tinShade} />
        <rect x={SPRING_AT.x - 1.5} y={SPRING_AT.y - 13} width={3} height={9} rx={1.5} fill={contour} />
      </g>
      {/* little wheels */}
      {[78, 132].map((x) => (
        <g key={x}>
          <circle cx={x} cy={122} r={11 + RING} fill={contour} />
          <circle cx={x} cy={122} r={11} fill={tinShade} />
          <circle cx={x} cy={122} r={3.5} fill={contour} />
        </g>
      ))}
      {/* body and head */}
      <ellipse cx={104} cy={90} rx={64 + RING} ry={36 + RING} fill={contour} />
      <ellipse cx={156} cy={92} rx={28 + RING} ry={23 + RING} fill={contour} />
      <ellipse cx={104} cy={90} rx={64} ry={36} fill={tin} />
      <ellipse cx={156} cy={92} rx={28} ry={23} fill={tin} />
      <ellipse cx={104} cy={108} rx={52} ry={12} fill={tinShade} />
      {/* ear */}
      <circle cx={146} cy={66} r={15 + RING} fill={contour} />
      <circle cx={146} cy={66} r={15} fill={tin} />
      <circle cx={146} cy={67} r={9} fill={ear} />
      {/* face */}
      <circle cx={182} cy={96} r={5} fill={contour} />
      <circle cx={167} cy={87} r={4.2} fill={eye} />
      <circle cx={168.2} cy={85.8} r={1.4} fill={eyeShine} />
      <circle data-part="cheek" cx={168} cy={102} r={cheekR} fill={cheek} />
      {/* the key on the back */}
      <rect x={KEY_AT.x - 3} y={KEY_AT.y} width={6} height={22} rx={2} fill={contour} />
      <rect x={KEY_AT.x - 1.5} y={KEY_AT.y} width={3} height={22} rx={1.5} fill={keyShaft} />
      <g data-part="key" style={turn(windDeg, KEY_AT, easeTurn)}>
        {[-1, 1].map((side) => (
          <g key={side}>
            <circle cx={KEY_AT.x + side * 19} cy={KEY_AT.y} r={KEY_LOBE + RING} fill={contour} />
            <circle cx={KEY_AT.x + side * 19} cy={KEY_AT.y} r={KEY_LOBE} fill={key} />
          </g>
        ))}
        <circle cx={KEY_AT.x} cy={KEY_AT.y} r={9 + RING} fill={contour} />
        <circle cx={KEY_AT.x} cy={KEY_AT.y} r={9} fill={key} />
        {/* a notch on one lobe, so a turn can be seen */}
        <circle cx={KEY_AT.x + 22} cy={KEY_AT.y} r={4} fill={contour} />
      </g>
    </g>
  );
}

export function MouseDrawing(props: Props) {
  return (
    <svg
      viewBox={`0 0 ${MOUSE_BOX.w} ${MOUSE_BOX.h}`}
      width="100%"
      height="100%"
      aria-hidden="true"
      style={{ display: 'block', overflow: 'visible', pointerEvents: 'none' }}
    >
      <MouseFigure {...props} />
    </svg>
  );
}
