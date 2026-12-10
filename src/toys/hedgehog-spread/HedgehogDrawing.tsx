import { FEET_AT, stageOf } from './spread';
import { palette } from './palette';

/**
 * The hedgehog, drawn in a 100x100 box and facing right, as one function of
 * its uncurl progress: a tight prickly ball, then a nose, then feet, then the
 * whole hedgehog. Every shape is a fill (the ink contour is the same shape,
 * a touch bigger, drawn underneath) so there is no `stroke`.
 */

export const VB = 100;
/** Where the hedgehog's feet stand, as a fraction of its box from the top. */
export const FOOT_Y = 88;
const SPIKES = 17;
const CONTOUR = 1.05;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** The spiny mound: a dome with a ring of spikes along its top edge, one path. */
function moundPath(rx: number, ry: number, spike: number): string {
  const pts: string[] = [];
  for (let i = 0; i < SPIKES; i++) {
    const a0 = Math.PI + (Math.PI * i) / SPIKES;
    const a1 = Math.PI + (Math.PI * (i + 1)) / SPIKES;
    const am = (a0 + a1) / 2;
    const p = (a: number, k: number) => `${(50 + Math.cos(a) * rx * k).toFixed(2)} ${(FOOT_Y + Math.sin(a) * ry * k).toFixed(2)}`;
    pts.push(`L${p(a0, 1)} L${p(am, 1 + spike)}`);
    if (i === SPIKES - 1) pts.push(`L${p(a1, 1)}`);
  }
  return `M${50 - rx} ${FOOT_Y} ${pts.join(' ')} L${50 + rx} ${FOOT_Y} Z`;
}

export function HedgehogFigure({ progress }: { progress: number }) {
  const stage = stageOf(progress);
  const rx = 28 + 9 * progress;
  const ry = 30 - 3 * progress;
  const spike = 0.2 - 0.06 * progress;
  const mound = moundPath(rx, ry, spike);
  const headGrow = clamp01(progress / 0.65);
  const headR = 2 + 9 * headGrow;
  const headX = 50 + rx - 6 + 6 * headGrow;
  const headY = FOOT_Y - 9 - 2 * headGrow;
  const footGrow = 0.4 + 0.6 * clamp01((progress - FEET_AT) / 0.35);
  const open = stage === 'open';
  return (
    <g data-hedgehog-figure="" data-stage={stage}>
      {(stage === 'feet' || open) && (
        <g data-part="feet">
          {[-1, 1].map((side) => {
            const x = 50 + side * 13;
            return (
              <g key={side}>
                <circle cx={x} cy={FOOT_Y + 1} r={5.4 * footGrow * CONTOUR} fill={palette.contour} />
                <circle cx={x} cy={FOOT_Y + 1} r={5.4 * footGrow} fill={palette.belly} />
              </g>
            );
          })}
        </g>
      )}
      <g transform={`translate(50 ${FOOT_Y}) scale(${CONTOUR}) translate(-50 ${-FOOT_Y})`}>
        <path d={mound} fill={palette.contour} />
      </g>
      <path d={mound} fill={palette.spinesShade} />
      <path
        d={moundPath(rx * 0.86, ry * 0.86, 0)}
        fill={palette.spines}
        transform={`translate(0 ${-1})`}
      />
      {stage !== 'curled' && (
        <g data-part="nose">
          <circle cx={headX} cy={headY} r={headR * CONTOUR + 0.8} fill={palette.contour} />
          <circle cx={headX} cy={headY} r={headR} fill={palette.belly} />
          <circle cx={headX + headR * 0.85} cy={headY + headR * 0.1} r={1.2 + 1.6 * headGrow} fill={palette.eye} />
        </g>
      )}
      {(stage === 'feet' || open) && <circle data-part="eye" cx={headX - headR * 0.1} cy={headY - headR * 0.25} r={1.7} fill={palette.eye} />}
      {open && (
        <g data-part="face">
          <circle cx={headX - headR * 0.1 + 0.6} cy={headY - headR * 0.25 - 0.6} r={0.6} fill={palette.eyeShine} />
          <path
            d={`M${headX - 1} ${headY + headR * 0.45} Q${headX + 2.5} ${headY + headR * 0.9} ${headX + 5.5} ${headY + headR * 0.4} Q${headX + 2.5} ${headY + headR * 0.65} ${headX - 1} ${headY + headR * 0.45} Z`}
            fill={palette.eye}
          />
          <circle cx={headX - headR * 0.75} cy={headY - headR * 0.85} r={3.2} fill={palette.spinesShade} />
        </g>
      )}
    </g>
  );
}

/** The hedgehog in its own square SVG, for the live Toy. */
export function HedgehogDrawing({ progress }: { progress: number }) {
  return (
    <svg viewBox={`0 0 ${VB} ${VB}`} width="100%" height="100%" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
      <HedgehogFigure progress={progress} />
    </svg>
  );
}

/** The apple stuck on a hedgehog's spines, in the Outro. A 100x100 figure. */
export function Apple() {
  return (
    <svg
      data-apple=""
      viewBox="0 0 24 24"
      aria-hidden="true"
      style={{ display: 'block', overflow: 'visible', width: '100%', height: '100%' }}
    >
      <path d="M11.2 7 L13 7 L14.4 1.8 L12.8 1.8 Z" fill={palette.stem} />
      <circle cx="12" cy="14" r="9.6" fill={palette.contour} />
      <circle cx="12" cy="14" r="8.5" fill={palette.apple} />
      <circle cx="14.6" cy="16.2" r="5.6" fill={palette.appleShade} />
      <circle cx="9" cy="11.5" r="2" fill={palette.paper} />
    </svg>
  );
}
