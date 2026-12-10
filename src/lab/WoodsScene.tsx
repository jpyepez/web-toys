/**
 * The woods' frame view: the Hedgehog Spread scene at a real viewport aspect,
 * with four hedgehogs where the Toy's layout puts them (one play's layout,
 * seeded from the lab seed), at four uncurl stages and both facings, to judge
 * the figure on its floor.
 *
 * Like the sea view it imports the Toy's palette, plates and figure verbatim:
 * they are already derived and asserted, so what is left to tune here is
 * COMPOSITION. Judge it at BOTH aspects: a phone is a deep floor with two
 * trunks, a 16:10 frame a shallow floor with a row of them.
 */

import { useMemo } from 'react';
import { buildWoods, check } from '../toys/hedgehog-spread/woods-scene';
import { WoodsPlates } from '../toys/hedgehog-spread/Backdrop';
import { HedgehogFigure } from '../toys/hedgehog-spread/HedgehogDrawing';
import { FOOT_FRACTION } from '../toys/hedgehog-spread/anchors';
import { drawLayout, placeHedgehogs } from '../toys/hedgehog-spread/layout';
import { palette } from '../toys/hedgehog-spread/palette';
import { mulberry32 } from '../shell/art/rng';
import { ASPECTS, frameBox, type Config } from './config';

const STAGES = [0, 0.15, 0.4, 1];

export function WoodsFrameView({ config }: { config: Config }) {
  const px = ASPECTS[config.mode.aspect];
  const cfg = config.scenery.woods;
  const art = useMemo(() => buildWoods(cfg, px.w, px.h, config.seed), [cfg, px.w, px.h, config.seed]);
  const violations = useMemo(() => check(art), [art]);
  const layout = useMemo(() => placeHedgehogs(drawLayout(mulberry32(config.seed)), px), [px, config.seed]);
  const k = 100 / px.w;
  const hw = layout.width * k;

  return (
    <div className="frameView" style={{ ...frameBox(px), background: palette.air }}>
      <svg
        viewBox={`0 0 ${art.frame.w} ${art.frame.h}`}
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        aria-hidden="true"
      >
        <WoodsPlates art={art} />
        {config.mode.showCritter &&
          layout.spots.map((s, i) => {
            const x = s.x * k;
            const feet = art.frame.h - s.feet * k;
            const flip = s.facing === 'left' ? -1 : 1;
            return (
              <g key={i} transform={`translate(${x} ${feet}) scale(${(flip * hw) / 100} ${hw / 100}) translate(-50 ${-FOOT_FRACTION * 100})`}>
                <HedgehogFigure progress={STAGES[i]} />
              </g>
            );
          })}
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
        {px.label} · {px.w}x{px.h} · hedgehog {hw.toFixed(1)}u · {(100 / hw).toFixed(1)} wide
        {violations.length > 0 && ` · ⚠ ${violations.join('; ')}`}
      </span>
    </div>
  );
}
