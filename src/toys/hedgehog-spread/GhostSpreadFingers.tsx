import { motion } from 'motion/react';
import { DEMO_SPREAD_MS, DEMO_SPREADS, DEMO_TIMES } from './demo';
import { palette } from './palette';
import { BALL_CENTRE } from './anchors';

/** The ghost presses on the middle of the curled ball. */
const AT = { left: `${BALL_CENTRE.x * 100}%`, top: `${BALL_CENTRE.y * 100}%` };
/** The fingertips start this share of the hedgehog's width either side of its middle, and spread to `TO`. */
const FROM = 0.1;
const TO = 0.42;

/**
 * The idle Spread demo's ghost: two soft fingertips that press on a curled
 * hedgehog, spread apart along a gentle diagonal and lift off. Placed inside
 * the hedgehog's box, so it moves with it. Purely visual: it never touches the
 * real Spread state.
 */
export function GhostSpreadFingers({ width }: { width: number }) {
  return (
    <div
      data-ghost-spread-fingers=""
      aria-hidden="true"
      style={{ position: 'absolute', ...AT, width: 0, height: 0, pointerEvents: 'none', zIndex: 3 }}
    >
      {([-1, 1] as const).map((side) => (
        <motion.div
          key={side}
          style={{
            position: 'absolute',
            width: 'clamp(30px, 8vw, 46px)',
            aspectRatio: '1',
            translate: '-50% -50%',
            borderRadius: '50%',
            background: palette.paper,
            boxShadow: `0 0 0 3px ${palette.contour}33, 0 4px 12px ${palette.contour}26`,
          }}
          initial={{ x: side * FROM * width, y: 0, opacity: 0, scale: 1 }}
          animate={{
            x: [FROM, FROM, TO, TO, TO].map((d) => side * d * width),
            y: [0, 0, -side * 0.12 * width, -side * 0.12 * width, -side * 0.12 * width],
            // presses in, holds through the spread, lifts off
            scale: [1, 0.85, 0.85, 1, 1],
            opacity: [0, 0.8, 0.8, 0.3, 0],
          }}
          transition={{
            duration: DEMO_SPREAD_MS / 1000,
            times: DEMO_TIMES,
            ease: 'easeInOut',
            repeat: DEMO_SPREADS - 1,
          }}
        />
      ))}
    </div>
  );
}
