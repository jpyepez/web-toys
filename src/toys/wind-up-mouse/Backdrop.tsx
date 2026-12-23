import { memo, useMemo } from 'react';
import { buildShelf, type ShelfArt } from './shelf-scene';
import { SHELF, SHELF_SEED } from './shelf-config';
import { palette } from './palette';

const FLAG_FILL = { rose: palette.flagRose, gold: palette.flagGold, green: palette.flagGreen } as const;

/**
 * The shelf's static plates, shared by the live backdrop, the Card preview and the
 * lab's frame view. Paint order IS depth order: the wall, the light on it, its
 * print, the bunting, the curtain, then the wood in front of them all and the cloth
 * on the wood. Every fill is a palette token and every line a filled path.
 */
export const ShelfPlates = memo(function ShelfPlates({ art }: { art: ShelfArt }) {
  const { frame, curtain, cloth } = art;
  return (
    <>
      <rect data-shelf-layer="wall" x={-2} y={-2} width={frame.w + 4} height={frame.h + 4} fill={palette.wall} />
      <path data-shelf-layer="light" d={art.light.map((l) => l.d).join('')} fill={palette.wallLight} />
      <path data-shelf-layer="print" d={art.prints.map((p) => p.d).join('')} fill={palette.wallPrint} />
      <g data-shelf-layer="bunting">
        {art.flags.map((f, i) => (
          <path key={i} d={f.d} fill={FLAG_FILL[f.tone]} />
        ))}
        {art.cords.map((c, i) => (
          <path key={i} d={c.d} fill={palette.rope} />
        ))}
      </g>
      <g data-shelf-layer="curtain">
        <path d={curtain.ink} fill={palette.contour} />
        <path d={curtain.d} fill={palette.curtain} />
        <path d={curtain.folds.join('')} fill={palette.curtainShade} />
        <path d={curtain.tie} fill={palette.flagRose} />
      </g>
      <g data-shelf-layer="wood">
        <path d={art.woodInk} fill={palette.contour} />
        <path d={art.wood} fill={palette.wood} />
        <path d={art.seams.join('') + art.grain.join('')} fill={palette.woodGrain} />
      </g>
      <g data-shelf-layer="cloth">
        <path d={cloth.d} fill={palette.cloth} />
        <path d={cloth.holes} fill={palette.woodGrain} />
      </g>
    </>
  );
});

/**
 * The live scene behind the mouse: absolute, full-bleed, never a hit target. Sized
 * from the Toy root's MEASURED size (`w`, `h` in px), the same measurement the
 * mouse is placed from (ADR-0005), so the shelf is always under its wheels.
 */
export function Backdrop({ w, h }: { w: number; h: number }) {
  const art = useMemo(() => buildShelf(SHELF, Math.max(1, w), Math.max(1, h), SHELF_SEED), [w, h]);
  return (
    <svg
      data-backdrop=""
      viewBox={`0 0 ${art.frame.w} ${art.frame.h}`}
      // The viewBox aspect IS the root's aspect, so `none` distorts nothing.
      preserveAspectRatio="none"
      width="100%"
      height="100%"
      aria-hidden="true"
      style={{ position: 'absolute', inset: 0, display: 'block', touchAction: 'none', pointerEvents: 'none' }}
    >
      <ShelfPlates art={art} />
    </svg>
  );
}
