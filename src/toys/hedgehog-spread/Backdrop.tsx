import { memo, useMemo } from 'react';
import { buildWoods, type WoodsArt } from './woods-scene';
import { WOODS, WOODS_SEED } from './woods-config';
import { palette } from './palette';

const LEAF_FILL = { orange: palette.leafOrange, red: palette.leafRed, gold: palette.leafGold } as const;

/**
 * The woods' static plates, shared by the live backdrop, the Card preview and the
 * lab's frame view, so they can never be three drawings of one place.
 *
 * Paint order IS depth order: the air, the trunks (contour, fill, the shaded foot,
 * bark), then the floor in front of them with its contour along the far rim, the
 * deep patches and the drift on the floor, then the fallen leaves. Light comes from
 * above. Every fill is a palette token and every line a filled path; there is no
 * `stroke`.
 */
export const WoodsPlates = memo(function WoodsPlates({ art }: { art: WoodsArt }) {
  const { frame } = art;
  return (
    <>
      <rect data-woods-layer="air" x={-2} y={-2} width={frame.w + 4} height={frame.h + 4} fill={palette.air} />
      {art.trunks.map((t, i) => (
        <g key={i} data-woods-layer="trunk">
          <path d={t.ink} fill={palette.contour} />
          <path d={t.d} fill={palette.trunk} />
          <path d={t.shade} fill={palette.trunkShade} />
          {t.bark.map((b, j) => (
            <path key={j} d={b} fill={palette.trunkShade} />
          ))}
        </g>
      ))}
      <g data-woods-layer="floor">
        <path d={art.floorInk} fill={palette.contour} />
        <path d={art.floor} fill={palette.ground} />
      </g>
      <g data-woods-layer="deep">
        {art.deep.map((p, i) => (
          <path key={i} d={p.d} fill={palette.groundDeep} />
        ))}
      </g>
      <g data-woods-layer="drift">
        {art.drift.map((p, i) => (
          <path key={i} d={p.d} fill={palette.litter} />
        ))}
      </g>
      <g data-woods-layer="leaves">
        {art.leaves.map((l, i) => (
          <path key={i} d={l.d} fill={LEAF_FILL[l.tone]} />
        ))}
      </g>
    </>
  );
});

/**
 * The live scene behind the hedgehogs — absolute, full-bleed, never a hit target.
 * Sized from the Toy root's MEASURED size (`w`, `h` in px), the same measurement
 * the hedgehogs are placed from (ADR-0005), so the floor is always under them.
 */
export function Backdrop({ w, h }: { w: number; h: number }) {
  const art = useMemo(() => buildWoods(WOODS, Math.max(1, w), Math.max(1, h), WOODS_SEED), [w, h]);
  return (
    <svg
      data-hedgehog-backdrop=""
      viewBox={`0 0 ${art.frame.w} ${art.frame.h}`}
      // The viewBox aspect IS the root's aspect, so `none` distorts nothing.
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <WoodsPlates art={art} />
    </svg>
  );
}
