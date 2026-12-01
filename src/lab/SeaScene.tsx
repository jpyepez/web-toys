/**
 * The sea's frame view — the Seal Trace scene at a real viewport aspect, with the fish
 * where the Toy puts them, the seal resting on its shelf, and a second seal mid-swim
 * (mirrored and tilted, as the Toy turns it) to judge the figure at a heading.
 *
 * Like the pond view it imports the Toy's palette, plates and figures verbatim: they
 * are already derived and asserted, so what is left to tune here is COMPOSITION. Judge
 * it at BOTH aspects — a phone is an open lead with ice top and bottom, a 16:10 frame
 * has ice either side of the column the child draws in, and those differ in kind.
 */

import { useMemo } from 'react';
import { buildSea, check } from '../toys/seal-trace/sea-scene';
import { SeaPlates } from '../toys/seal-trace/SeaBackdrop';
import { FishFigure, SEAL_FOOT_FRACTION, SealFigure } from '../toys/seal-trace/SealDrawing';
import { palette } from '../toys/seal-trace/palette';
import { ASPECTS, frameBox, type Config } from './config';

export function SeaFrameView({ config }: { config: Config }) {
  const px = ASPECTS[config.mode.aspect];
  const cfg = config.scenery.sea;
  const art = useMemo(() => buildSea(cfg, px.w, px.h, config.seed), [cfg, px.w, px.h, config.seed]);
  const violations = useMemo(() => check(art, cfg), [art, cfg]);
  const { sw, home } = art;
  const fw = art.fishR * 2;
  // a seal mid-swim between the two lower fish, heading up and to the left
  const [ax, ay] = art.fish[2];
  const [bx, by] = art.fish[3];
  const swim = [(ax + bx) / 2, (ay + by) / 2 + sw * 0.15];

  return (
    <div className="frameView" style={{ ...frameBox(px), background: palette.water }}>
      <svg
        viewBox={`0 0 ${art.frame.w} ${art.frame.h}`}
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        aria-hidden="true"
      >
        <SeaPlates art={art} />
        {art.fish.map(([x, y], i) => (
          <g key={i} transform={`translate(${x - fw / 2} ${y - fw / 2}) scale(${fw / 100})`}>
            <FishFigure index={i} />
          </g>
        ))}
        {config.mode.showCritter && (
          <>
            <g data-lab-seal="" transform={`translate(${home[0] - sw / 2} ${home[1] - sw * SEAL_FOOT_FRACTION}) scale(${sw / 100})`}>
              <SealFigure />
            </g>
            <g transform={`translate(${swim[0]} ${swim[1]}) scale(${-sw / 100} ${sw / 100}) rotate(-28) translate(-50 -84)`}>
              <SealFigure />
            </g>
          </>
        )}
      </svg>

      {config.mode.silhouetteTest && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backdropFilter: 'grayscale(1) blur(3px) contrast(1.4)',
            pointerEvents: 'none',
          }}
        />
      )}

      <span className="frameTag">
        {px.label} · {px.w}x{px.h} · seal {sw.toFixed(1)}u · {(art.frame.w / sw).toFixed(1)} wide
        {violations.length > 0 && ` · ⚠ ${violations.join('; ')}`}
      </span>
    </div>
  );
}
