/**
 * The shelf's frame view: the Wind-up Mouse scene at a real viewport aspect, with
 * the mouse where the Toy stands it and its key turned as far as the view knob says.
 *
 * Like the woods view it imports the Toy's palette, plates and figure verbatim:
 * what is left to tune here is COMPOSITION. Judge it at BOTH aspects: a phone is
 * ~1.4 mice wide with a deep shelf, a 16:10 frame ~3.8 with a shallow one.
 */

import { useMemo } from 'react';
import { FEET_Y, MOUSE_BOX } from '../toys/wind-up-mouse/anchors';
import { ShelfPlates } from '../toys/wind-up-mouse/Backdrop';
import { MouseFigure } from '../toys/wind-up-mouse/MouseDrawing';
import { palette } from '../toys/wind-up-mouse/palette';
import { buildShelf, check } from '../toys/wind-up-mouse/shelf-scene';
import { GOAL_TURNS } from '../toys/wind-up-mouse/twist';
import { ASPECTS, frameBox, type Config } from './config';

export function ShelfFrameView({ config }: { config: Config }) {
  const px = ASPECTS[config.mode.aspect];
  const cfg = config.scenery.shelf;
  const { turns } = config.scenery.shelfView;
  const art = useMemo(() => buildShelf(cfg, px.w, px.h, config.seed), [cfg, px.w, px.h, config.seed]);
  const violations = useMemo(() => check(art), [art]);
  const scale = art.mw / MOUSE_BOX.w;

  return (
    <div className="frameView" style={{ ...frameBox(px), background: palette.wall }}>
      <svg
        viewBox={`0 0 ${art.frame.w} ${art.frame.h}`}
        preserveAspectRatio="none"
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}
        aria-hidden="true"
      >
        <ShelfPlates art={art} />
        {config.mode.showCritter && (
          <g transform={`translate(${50 - art.mw / 2} ${art.feetY - FEET_Y * scale}) scale(${scale})`}>
            <MouseFigure windDeg={turns * 360} progress={turns / GOAL_TURNS} />
          </g>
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
        {px.label} · {px.w}x{px.h} · mouse {art.mw.toFixed(1)}u · {(100 / art.mw).toFixed(1)} wide
        {violations.length > 0 && ` · ⚠ ${violations.join('; ')}`}
      </span>
    </div>
  );
}
