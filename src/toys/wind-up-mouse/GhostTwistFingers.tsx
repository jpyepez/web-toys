import { motion } from 'motion/react';
import { DEMO_TIMES, DEMO_TURN_DEG, DEMO_TWISTS, DEMO_TWIST_MS } from './demo';
import { KEY_REST_DEG } from './anchors';
import { palette } from './palette';

/** A fingertip's width, as a share of `reach`: wider than the hole in the key's loop, or it reads as part of the key. */
const FINGERTIP = 1.15;

/**
 * The idle Twist demo's ghost: two soft fingertips that press the key, turn
 * around each other a quarter turn and lift off. Placed at the key's middle, so
 * it moves with the mouse, one fingertip on each loop of the key (`reach` px from
 * its middle), starting from the way the key points at rest. Purely visual: it never touches the real Twist state.
 */
export function GhostTwistFingers({ reach }: { reach: number }) {
  return (
    <motion.div
      data-ghost-twist-fingers=""
      aria-hidden="true"
      style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, pointerEvents: 'none', zIndex: 3 }}
      initial={{ rotate: KEY_REST_DEG }}
      animate={{ rotate: [0, 0, DEMO_TURN_DEG, DEMO_TURN_DEG, DEMO_TURN_DEG].map((d) => KEY_REST_DEG + d) }}
      transition={{ duration: DEMO_TWIST_MS / 1000, times: DEMO_TIMES, ease: 'easeInOut', repeat: DEMO_TWISTS - 1 }}
    >
      {([-1, 1] as const).map((side) => (
        <motion.div
          key={side}
          style={{
            position: 'absolute',
            left: side * reach,
            width: reach * FINGERTIP,
            aspectRatio: '1',
            translate: '-50% -50%',
            borderRadius: '50%',
            background: palette.paper,
            boxShadow: `0 0 0 3px ${palette.contour}33, 0 4px 12px ${palette.contour}26`,
          }}
          initial={{ opacity: 0, scale: 1 }}
          animate={{ scale: [1, 0.85, 0.85, 1, 1], opacity: [0, 0.88, 0.88, 0.3, 0] }}
          transition={{ duration: DEMO_TWIST_MS / 1000, times: DEMO_TIMES, ease: 'easeInOut', repeat: DEMO_TWISTS - 1 }}
        />
      ))}
    </motion.div>
  );
}
