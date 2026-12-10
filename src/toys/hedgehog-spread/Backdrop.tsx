import { useMemo } from 'react';
import { leafLitter } from './scene';
import { palette } from './palette';

/**
 * The autumn scene: bottom-anchored layers (ADR-0005). The air and the trunks
 * are a square slice layer; the ground is a bottom band whose height is the
 * CSS length `--hh-ground`, set on the Toy's root so the hedgehogs' feet can
 * share it; the leaf litter is a square slice layer anchored at the bottom.
 * Fills only, no stroke. A placeholder for a later art ticket.
 */

const TRUNKS: ReadonlyArray<readonly [number, number]> = [
  [8, 9],
  [46, 6],
  [86, 10],
];

export function LeafLitterLayer() {
  const leaves = useMemo(() => leafLitter(), []);
  const fill = { orange: palette.leafOrange, red: palette.leafRed, gold: palette.leafGold };
  return (
    <svg
      data-layer="litter"
      viewBox="0 0 100 100"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      {leaves.map((l, i) => (
        <path key={i} d={l.d} fill={fill[l.tone]} />
      ))}
    </svg>
  );
}

export function Backdrop() {
  return (
    <div data-hedgehog-backdrop="" aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <svg
        data-layer="air"
        viewBox="0 0 100 100"
        preserveAspectRatio="xMidYMid slice"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
      >
        <rect x={-2} y={-2} width={104} height={104} fill={palette.air} />
        {TRUNKS.map(([x, w]) => (
          <path key={x} d={`M${x} -2 L${x + w} -2 L${x + w * 0.9} 70 L${x + w * 0.1} 70 Z`} fill={palette.trunk} />
        ))}
      </svg>
      <svg
        data-layer="ground"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, width: '100%', height: 'var(--hh-ground)' }}
      >
        <path d="M0 8 Q25 0 50 6 T100 4 L100 100 L0 100 Z" fill={palette.ground} />
        <path d="M0 55 Q30 45 60 58 T100 50 L100 100 L0 100 Z" fill={palette.groundDeep} />
        <path d="M0 82 Q40 74 100 84 L100 100 L0 100 Z" fill={palette.litter} />
      </svg>
      <LeafLitterLayer />
    </div>
  );
}
