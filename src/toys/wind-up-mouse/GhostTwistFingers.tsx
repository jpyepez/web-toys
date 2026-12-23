import { motion } from 'motion/react';
import { DEMO_TIMES, DEMO_TURN_DEG, DEMO_TWISTS, DEMO_TWIST_MS } from './demo';
import { palette } from './palette';

/** The fingertips sit this far (px) either side of the key's middle. */
const REACH = 24;

/**
 * The idle Twist demo's ghost: two soft fingertips that press the key, turn
 * around each other a quarter turn and lift off. Placed at the key's middle, so
 * it moves with the mouse. Purely visual: it never touches the real Twist state.
 */
export function GhostTwistFingers() {
  return (
    <motion.div
      data-ghost-twist-fingers=""
      aria-hidden="true"
      style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, pointerEvents: 'none', zIndex: 3 }}
      initial={{ rotate: 0 }}
      animate={{ rotate: [0, 0, DEMO_TURN_DEG, DEMO_TURN_DEG, DEMO_TURN_DEG] }}
      transition={{ duration: DEMO_TWIST_MS / 1000, times: DEMO_TIMES, ease: 'easeInOut', repeat: DEMO_TWISTS - 1 }}
    >
      {([-1, 1] as const).map((side) => (
        <motion.div
          key={side}
          style={{
            position: 'absolute',
            left: side * REACH,
            width: 'clamp(26px, 7vw, 40px)',
            aspectRatio: '1',
            translate: '-50% -50%',
            borderRadius: '50%',
            background: palette.paper,
            boxShadow: `0 0 0 3px ${palette.contour}33, 0 4px 12px ${palette.contour}26`,
          }}
          initial={{ opacity: 0, scale: 1 }}
          animate={{ scale: [1, 0.85, 0.85, 1, 1], opacity: [0, 0.8, 0.8, 0.3, 0] }}
          transition={{ duration: DEMO_TWIST_MS / 1000, times: DEMO_TIMES, ease: 'easeInOut', repeat: DEMO_TWISTS - 1 }}
        />
      ))}
    </motion.div>
  );
}
