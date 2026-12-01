import { memo, useMemo } from 'react';
import { buildSea, type SeaArt } from './sea-scene';
import { SEA, SEA_SEED } from './sea-config';
import { palette } from './palette';
import { FISH_AT, type FishLayout } from './sea';

/**
 * The sea's static plates, shared by the live backdrop, the Card preview and the lab's
 * frame view, so they can never be three drawings of one place.
 *
 * Paint order IS depth order: open water, the deep-water masses under it, ripples and
 * slush on the surface, then each ice mass with the ledge running on under the water in
 * front of it, its contour, its fill and the shaded rim at its edge, then the cracks.
 * Light comes from above. Every fill is a palette token and every line a filled path;
 * there is no `stroke`.
 */
export const SeaPlates = memo(function SeaPlates({ art }: { art: SeaArt }) {
  const { frame } = art;
  return (
    <>
      <rect data-sea-layer="water" x={-2} y={-2} width={frame.w + 4} height={frame.h + 4} fill={palette.water} />
      <g data-sea-layer="deep">
        {art.deep.map((d, i) => (
          <path key={i} d={d.d} fill={palette.waterDeep} />
        ))}
      </g>
      <g data-sea-layer="ripples">
        {art.ripples.map((r, i) => (
          <path key={i} d={r.d} fill={palette.ledge} />
        ))}
      </g>
      <g data-sea-layer="slush">
        {art.slush.map((s, i) => (
          <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={palette.ice} />
        ))}
      </g>
      {art.ice.map((s) => (
        <g key={s.name} data-sea-layer="ice" data-ice={s.name}>
          <path d={s.ledge} fill={palette.ledge} />
          <path d={s.ink} fill={palette.contour} />
          <path d={s.d} fill={palette.ice} />
          <path d={s.rim} fill={palette.iceShade} />
        </g>
      ))}
      <g data-sea-layer="cracks">
        {art.cracks.map((c, i) => (
          <path key={i} d={c.d} fill={palette.iceShade} />
        ))}
      </g>
    </>
  );
});

/**
 * The live scene behind the Critters — absolute, full-bleed, never a hit target. Sized
 * from the Toy root's MEASURED size (`w`, `h` in px), the same measurement the seal is
 * placed from, so the shelf is always under it; built round this play's fish
 * (`fishAt`), so the ice keeps clear of wherever they were dealt.
 */
export function SeaBackdrop({ w, h, fishAt = FISH_AT }: { w: number; h: number; fishAt?: FishLayout['at'] }) {
  const art = useMemo(() => buildSea(SEA, Math.max(1, w), Math.max(1, h), SEA_SEED, fishAt), [w, h, fishAt]);
  return (
    <svg
      data-sea-backdrop=""
      viewBox={`0 0 ${art.frame.w} ${art.frame.h}`}
      // The viewBox aspect IS the root's aspect, so `none` distorts nothing.
      preserveAspectRatio="none"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none' }}
    >
      <SeaPlates art={art} />
    </svg>
  );
}
