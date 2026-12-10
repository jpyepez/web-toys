import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { motion } from 'motion/react';
import type { ToyProps } from '../../shell/registry';
import type { Sound } from '../../shell/sound';
import type { Haptics } from '../../shell/haptics';
import { Backdrop } from './Backdrop';
import { GhostSpreadFingers } from './GhostSpreadFingers';
import { Apple, HedgehogDrawing } from './HedgehogDrawing';
import { APPLE_AT, APPLE_SIZE, FOOT_FRACTION } from './anchors';
import { DEMO_DURATION_MS, DEMO_SPREAD_MS, DEMO_SPREADS, IDLE_DEMO_DELAY_MS, PEEK_FROM, PEEK_PROGRESS, PEEK_TO } from './demo';
import { BELOW_FEET, drawLayout, HEDGEHOGS, placeHedgehogs, type Facing, type StageSize } from './layout';
import { palette } from './palette';
import { snuffle } from './sounds';
import { hold, initial, move, press, release, stageOf, type SpreadState } from './spread';

/** The Goal: uncurl every hedgehog. */
export const GOAL = HEDGEHOGS;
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
const FEET_ORIGIN = `50% ${FOOT_FRACTION * 100}%`;
const TRUNDLE_MS = 1400;
/** In the Outro line each hedgehog gets a quarter of the stage, shrunk to fit it with this share to spare. */
const LINE_FILL = 0.92;
/** The Outro line's feet, as a share of the ground band up from the bottom. */
const LINE_FEET = 0.2;

type Phase = 'playing' | 'outro';
type Place = { x: number; feet: number; facing: Facing; scale: number };

export function HedgehogSpread({ onComplete, sound, haptics }: ToyProps) {
  const [phase, setPhase] = useState<Phase>('playing');
  const [opened, setOpened] = useState<readonly number[]>([]);
  const openedRef = useRef<number[]>([]);
  const stageRef = useRef<HTMLElement>(null);
  const stage = useStageSize(stageRef);
  // One play's random choices; a resize re-places the same hedgehogs.
  const [draw] = useState(() => drawLayout());
  const layout = placeHedgehogs(draw, stage);

  const onOpen = (i: number) => {
    if (openedRef.current.includes(i)) return;
    openedRef.current = [...openedRef.current, i];
    setOpened(openedRef.current);
    if (openedRef.current.length === GOAL) {
      setPhase('outro');
      onComplete();
    }
  };

  // Idle ghost-finger demo: after a quiet spell with no finger down, two ghost
  // fingertips show a Spread on a curled hedgehog, once per quiet spell.
  const fingers = useRef(new Set<number>());
  const [spell, setSpell] = useState(0);
  const shownFor = useRef(-1);
  const [demoActive, setDemoActive] = useState(false);
  const [peek, setPeek] = useState(false);
  useEffect(() => {
    if (phase !== 'playing' || shownFor.current === spell) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(
      setTimeout(() => {
        if (fingers.current.size > 0) return;
        shownFor.current = spell;
        setDemoActive(true);
        for (let k = 0; k < DEMO_SPREADS; k++) {
          timers.push(setTimeout(() => setPeek(true), (k + PEEK_FROM) * DEMO_SPREAD_MS));
          timers.push(setTimeout(() => setPeek(false), (k + PEEK_TO) * DEMO_SPREAD_MS));
        }
        timers.push(setTimeout(() => setDemoActive(false), DEMO_DURATION_MS));
      }, IDLE_DEMO_DELAY_MS),
    );
    return () => {
      timers.forEach(clearTimeout);
      setDemoActive(false);
      setPeek(false);
    };
  }, [phase, spell]);
  const fingerDown = (e: React.PointerEvent) => {
    fingers.current.add(e.pointerId);
    setSpell((n) => n + 1);
  };
  const fingerUp = (e: React.PointerEvent) => {
    if (!fingers.current.delete(e.pointerId)) return;
    setSpell((n) => n + 1);
  };
  const demoTarget = demoActive ? Array.from({ length: GOAL }, (_, i) => i).find((i) => !opened.includes(i)) : undefined;

  const outro = phase === 'outro';
  const lineScale = Math.min(1, (LINE_FILL * stage.w) / GOAL / Math.max(1, layout.width));
  const place = (i: number): Place =>
    outro
      ? { x: ((i + 0.5) / GOAL) * stage.w, feet: layout.ground * LINE_FEET, facing: 'right', scale: lineScale }
      : { ...layout.spots[i], scale: 1 };

  return (
    <main
      ref={stageRef}
      data-toy-state={phase}
      data-phase={phase}
      data-demo-active={demoActive}
      onPointerDownCapture={fingerDown}
      onPointerUpCapture={fingerUp}
      onPointerCancelCapture={fingerUp}
      style={
        {
          '--hh-ground': `${layout.ground}px`,
          '--hh-w': `${layout.width}px`,
          position: 'fixed',
          inset: 0,
          overflow: 'hidden',
          background: palette.air,
          touchAction: 'none',
          userSelect: 'none',
        } as React.CSSProperties
      }
    >
      <Backdrop w={stage.w} h={stage.h} />
      {Array.from({ length: GOAL }, (_, i) => (
        <Hedgehog
          key={i}
          index={i}
          place={place(i)}
          width={layout.width}
          outro={outro}
          demo={demoTarget === i}
          peek={demoTarget === i && peek}
          onOpen={onOpen}
          sound={sound}
          haptics={haptics}
        />
      ))}
    </main>
  );
}

/**
 * The stage's size in px. Before layout (and in jsdom, which has none) it
 * falls back to the viewport.
 */
function useStageSize(ref: RefObject<HTMLElement | null>): StageSize {
  const fallback = () => ({ w: window.innerWidth, h: window.innerHeight });
  const [size, setSize] = useState(fallback);
  useLayoutEffect(() => {
    const measure = () => {
      const r = ref.current?.getBoundingClientRect();
      setSize(r && r.width > 0 && r.height > 0 ? { w: r.width, h: r.height } : fallback());
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [ref]);
  return size;
}

type HedgehogProps = {
  index: number;
  place: Place;
  width: number;
  outro: boolean;
  /** The idle demo is showing on this hedgehog. */
  demo: boolean;
  /** The demo has it peek its nose out; real progress is untouched. */
  peek: boolean;
  onOpen: (index: number) => void;
  sound?: Sound;
  haptics?: Haptics;
};

function Hedgehog({ index, place, width: boxWidth, outro, demo, peek, onOpen, sound, haptics }: HedgehogProps) {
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
      onOpen(index);
    }
  };

  // One finger held: the same progress, about 2.5x slower than a Spread.
  const holding = spread.pointers.length === 1 && spread.progress < 1;
  useEffect(() => {
    if (!holding) return;
    const id = setInterval(() => apply(hold(current.current, TICK_MS)), TICK_MS);
    return () => clearInterval(id);
    // `apply` reads only refs and stable props.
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
  const shown = peek ? Math.max(spread.progress, PEEK_PROGRESS) : spread.progress;
  return (
    <div
      ref={el}
      data-hedgehog={index}
      data-hedgehog-stage={stage}
      data-progress={spread.progress.toFixed(3)}
      data-fingers={spread.pointers.length}
      data-facing={place.facing}
      data-demo-peek={peek || undefined}
      data-line-slot={outro ? index : undefined}
      onPointerDown={down}
      onPointerMove={moved}
      onPointerUp={lift}
      onPointerCancel={lift}
      onLostPointerCapture={lift}
      style={{
        position: 'absolute',
        left: place.x,
        bottom: place.feet,
        width: 'var(--hh-w)',
        aspectRatio: '1 / 1',
        marginLeft: 'calc(var(--hh-w) / -2)',
        // the drawing's feet, not its box's bottom edge, stand on `feet`
        marginBottom: `calc(var(--hh-w) * ${-BELOW_FEET})`,
        // a plain transform, not Motion's: it shrinks the hedgehog into the Outro line
        transform: `scale(${place.scale})`,
        transformOrigin: FEET_ORIGIN,
        transition: ['left', 'bottom', 'transform'].map((p) => `${p} ${TRUNDLE_MS}ms ease-in-out`).join(', '),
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
        style={{ position: 'relative', width: '100%', height: '100%', transformOrigin: FEET_ORIGIN, pointerEvents: 'none' }}
      >
        {/* mirrored on a plain wrapper: Motion owns the transform above */}
        <div style={{ width: '100%', height: '100%', transform: place.facing === 'left' ? 'scaleX(-1)' : undefined }}>
          <HedgehogDrawing progress={shown} />
        </div>
        {/* on the back, inside the bounce, so it rides along */}
        {outro && (
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ delay: TRUNDLE_MS / 1000, duration: 0.3, type: 'spring' }}
            style={{
              position: 'absolute',
              left: `${(APPLE_AT.x - APPLE_SIZE / 2) * 100}%`,
              top: `${(APPLE_AT.y - APPLE_SIZE / 2) * 100}%`,
              width: `${APPLE_SIZE * 100}%`,
              height: `${APPLE_SIZE * 100}%`,
              pointerEvents: 'none',
            }}
          >
            <Apple />
          </motion.div>
        )}
      </motion.div>
      {demo && <GhostSpreadFingers width={boxWidth} />}
    </div>
  );
}
