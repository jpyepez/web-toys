import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { ToyProps } from '../../shell/registry';
import type { Sound } from '../../shell/sound';
import type { Haptics } from '../../shell/haptics';
import { Backdrop } from './Backdrop';
import { Apple, HedgehogDrawing } from './HedgehogDrawing';
import { palette } from './palette';
import { snuffle } from './sounds';
import { hold, initial, move, press, release, stageOf, type SpreadState } from './spread';

/** The Goal: uncurl this many hedgehogs. */
export const GOAL = 4;
/**
 * Time from the last hedgehog opening to the line being formed: the Shell's
 * `winDelayMs` for this Toy, so the Completion arrives once the hedgehogs have
 * trundled into their line with an apple each.
 */
export const OUTRO_MS = 1800;
/** How often one finger held on a hedgehog adds its slow progress (ms). */
export const TICK_MS = 50;
/** Used for a hedgehog's width where layout gives none (jsdom). */
const FALLBACK_WIDTH_PX = 120;
const TRUNDLE_MS = 1400;

type Phase = 'playing' | 'outro';

/** Where each hedgehog lies curled: a left (%) and a bottom (a fraction of the ground band). */
const SPOTS = [
  { left: 28, rise: 0.08 },
  { left: 72, rise: 0.24 },
  { left: 30, rise: 0.46 },
  { left: 70, rise: 0.62 },
] as const;
/** Where they stand in the Outro: one line along the ground. */
const lineSpot = (i: number) => ({ left: 17 + i * 20, rise: 0.2 });

export function HedgehogSpread({ onComplete, sound, haptics }: ToyProps) {
  const [phase, setPhase] = useState<Phase>('playing');
  const opened = useRef(0);

  const onOpen = () => {
    opened.current += 1;
    if (opened.current === GOAL) {
      setPhase('outro');
      onComplete();
    }
  };

  return (
    <main
      data-toy-state={phase}
      data-phase={phase}
      style={
        {
          '--hh-ground': '72dvh',
          '--hh-w': 'clamp(110px, 34vw, 170px)',
          position: 'fixed',
          inset: 0,
          overflow: 'hidden',
          background: palette.air,
          touchAction: 'none',
          userSelect: 'none',
        } as React.CSSProperties
      }
    >
      <Backdrop />
      {SPOTS.map((spot, i) => (
        <Hedgehog key={i} index={i} spot={phase === 'outro' ? lineSpot(i) : spot} outro={phase === 'outro'} onOpen={onOpen} sound={sound} haptics={haptics} />
      ))}
    </main>
  );
}

type HedgehogProps = {
  index: number;
  spot: { left: number; rise: number };
  outro: boolean;
  onOpen: () => void;
  sound?: Sound;
  haptics?: Haptics;
};

function Hedgehog({ index, spot, outro, onOpen, sound, haptics }: HedgehogProps) {
  const [spread, setSpread] = useState<SpreadState>(initial);
  const current = useRef<SpreadState>(initial);
  const el = useRef<HTMLDivElement>(null);

  /** Take the next state; announce a stage the hedgehog has just reached. */
  const apply = (next: SpreadState) => {
    const prev = current.current;
    if (next === prev) return;
    current.current = next;
    setSpread(next);
    const was = stageOf(prev.progress);
    const now = stageOf(next.progress);
    if (was === now) return;
    if (now === 'nose' || now === 'feet') haptics?.tick();
    if (now === 'open') {
      snuffle.forEach((voice) => sound?.play(voice));
      onOpen();
    }
  };

  // One finger held: the same progress, about 2.5x slower than a Spread.
  const holding = spread.pointers.length === 1 && spread.progress < 1;
  useEffect(() => {
    if (!holding) return;
    const id = setInterval(() => apply(hold(current.current, TICK_MS)), TICK_MS);
    return () => clearInterval(id);
    // `apply` reads only refs and stable props.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [holding]);

  const contact = (e: React.PointerEvent) => ({ id: e.pointerId, x: e.clientX, y: e.clientY });
  const width = () => el.current?.getBoundingClientRect().width || FALLBACK_WIDTH_PX;

  const down = (e: React.PointerEvent) => {
    if (stageOf(current.current.progress) === 'open') return;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // A pointer that is already gone can't be captured; it just won't add progress.
    }
    apply(press(current.current, contact(e)));
  };
  const moved = (e: React.PointerEvent) => apply(move(current.current, contact(e), width()));
  /** A lifted, cancelled or lost pointer stops adding progress and keeps what is done. */
  const lift = (e: React.PointerEvent) => apply(release(current.current, e.pointerId));

  const stage = stageOf(spread.progress);
  const open = stage === 'open';
  return (
    <div
      ref={el}
      data-hedgehog={index}
      data-hedgehog-stage={stage}
      data-progress={spread.progress.toFixed(3)}
      data-fingers={spread.pointers.length}
      data-line-slot={outro ? index : undefined}
      onPointerDown={down}
      onPointerMove={moved}
      onPointerUp={lift}
      onPointerCancel={lift}
      onLostPointerCapture={lift}
      style={{
        position: 'absolute',
        left: `${spot.left}%`,
        bottom: `calc(var(--hh-ground) * ${spot.rise})`,
        width: 'var(--hh-w)',
        aspectRatio: '1 / 1',
        marginLeft: 'calc(var(--hh-w) / -2)',
        // the feet stand at 88% of the box
        marginBottom: 'calc(var(--hh-w) * -0.12)',
        transition: `left ${TRUNDLE_MS}ms ease-in-out, bottom ${TRUNDLE_MS}ms ease-in-out`,
        touchAction: 'none',
        cursor: open ? 'default' : 'pointer',
        pointerEvents: outro ? 'none' : 'auto',
      }}
    >
      <motion.div
        key={open ? 'open' : 'closed'}
        initial={false}
        animate={outro ? { y: [0, -5, 0] } : open ? { scale: [1, 1.14, 1], y: [0, -10, 0] } : { scale: 1, y: 0 }}
        transition={
          outro
            ? { duration: 0.5, repeat: Infinity, repeatDelay: 0.3, delay: index * 0.12 }
            : { duration: 0.45, ease: 'easeOut' }
        }
        style={{ width: '100%', height: '100%', transformOrigin: '50% 88%', pointerEvents: 'none' }}
      >
        <HedgehogDrawing progress={spread.progress} />
      </motion.div>
      {outro && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: TRUNDLE_MS / 1000, duration: 0.3, type: 'spring' }}
          style={{ position: 'absolute', left: '30%', top: '38%', width: '24%', height: '24%', pointerEvents: 'none' }}
        >
          <Apple />
        </motion.div>
      )}
    </div>
  );
}
