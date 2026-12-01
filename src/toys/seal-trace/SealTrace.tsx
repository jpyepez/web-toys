import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { motion } from 'motion/react';
import type { ToyProps } from '../../shell/registry';
import { FishDrawing, SealDrawing, SEAL_FOOT_FRACTION } from './SealDrawing';
import { SeaBackdrop } from './SeaBackdrop';
import { DEMO_DURATION_MS, DEMO_TIMES, DEMO_TRACES, DEMO_TRACE_MS, IDLE_DEMO_DELAY_MS } from './demo';
import { palette } from './palette';
import { chime, flipArpeggio, splash } from './sounds';
import {
  isTrace,
  planSwim,
  routeTimes,
  smoothPath,
  swimMs,
  type Fish,
  type Pt,
} from './trace';

/** The flip on the floe, and so how long the Completion is held (the `winDelayMs`). */
export const OUTRO_MS = 1200;
export const STAGE_MAX_WIDTH_PX = 520;
export const FISH_COUNT = 4;
/** Where the seal rests: the floe, as a fraction of the stage. */
export const SEAL_HOME = { x: 0.5, y: 0.86 };
/** The fish, as fractions of the stage. */
export const FISH_AT: ReadonlyArray<readonly [number, number]> = [
  [0.22, 0.28],
  [0.76, 0.36],
  [0.28, 0.58],
  [0.74, 0.66],
];
/** The wake trail keeps about one dot per this many px. */
const WAKE_STEP_PX = 16;
const MAX_RAW_POINTS = 600;

type SealState = 'resting' | 'tracing' | 'swimming';
type Swim = { route: Pt[]; times: number[]; ms: number };
type Phase = 'playing' | 'outro';

export function SealTrace({ onComplete, sound, haptics }: ToyProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const stage = useStageSize(stageRef);
  const px = (f: { x: number; y: number }): Pt => ({ x: f.x * stage.w, y: f.y * stage.h });
  const fishPx = (i: number) => px({ x: FISH_AT[i][0], y: FISH_AT[i][1] });

  const [caught, setCaught] = useState<boolean[]>(() => Array(FISH_COUNT).fill(false));
  const [state, setState] = useState<SealState>('resting');
  const [phase, setPhase] = useState<Phase>('playing');
  const [trail, setTrail] = useState<Pt[]>([]);
  /** Where the seal rests after a swim, in px; null until it has swum (then it is home). */
  const [sealAt, setSealAt] = useState<Pt | null>(null);
  const [swim, setSwim] = useState<Swim | null>(null);
  const [facing, setFacing] = useState(1);
  const [wiggle, setWiggle] = useState(0);
  const [demoActive, setDemoActive] = useState(false);
  const [demoRound, setDemoRound] = useState(0);

  const raw = useRef<Pt[]>([]);
  const gripId = useRef<number | null>(null);
  const caughtRef = useRef<boolean[]>(Array(FISH_COUNT).fill(false));
  const stateRef = useRef<SealState>('resting');
  const completed = useRef(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const caughtCount = caught.filter(Boolean).length;
  const demoShownAt = useRef(-1);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  // Idle ghost-finger demo: when the seal waits, a ghost finger draws a line to a
  // fish, once per fish caught. Any touch or the Outro cancels it; it moves nothing.
  useEffect(() => {
    const waiting = phase === 'playing' && state === 'resting';
    if (!waiting || demoShownAt.current === caughtCount) return;
    let hide: ReturnType<typeof setTimeout> | undefined;
    const show = setTimeout(() => {
      demoShownAt.current = caughtCount;
      setDemoRound(caughtCount);
      setDemoActive(true);
      hide = setTimeout(() => setDemoActive(false), DEMO_DURATION_MS);
    }, IDLE_DEMO_DELAY_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(hide);
      setDemoActive(false);
    };
  }, [state, caughtCount, phase]);

  const put = (s: SealState) => {
    stateRef.current = s;
    setState(s);
  };

  const local = (e: React.PointerEvent): Pt => {
    const r = stageRef.current?.getBoundingClientRect();
    return { x: e.clientX - (r?.left ?? 0), y: e.clientY - (r?.top ?? 0) };
  };

  const down = (e: React.PointerEvent) => {
    if (gripId.current !== null || stateRef.current !== 'resting' || phase !== 'playing') return;
    setDemoActive(false);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    gripId.current = e.pointerId;
    raw.current = [local(e)];
    setTrail([raw.current[0]]);
    put('tracing');
  };

  const move = (e: React.PointerEvent) => {
    if (gripId.current === null || raw.current.length >= MAX_RAW_POINTS) return;
    raw.current.push(local(e));
    setTrail(smoothPath(raw.current));
  };

  const cancel = () => {
    if (gripId.current === null) return;
    gripId.current = null;
    raw.current = [];
    setTrail([]);
    put('resting');
  };

  const catchFish = (id: number, nth: number) => {
    caughtRef.current = caughtRef.current.map((c, i) => c || i === id);
    setCaught(caughtRef.current);
    sound?.play(splash);
    sound?.play(chime(nth));
    haptics?.tick();
  };

  const up = (e: React.PointerEvent) => {
    if (gripId.current === null) return;
    raw.current.push(local(e));
    const path = smoothPath(raw.current);
    const countable = isTrace(raw.current);
    gripId.current = null;
    raw.current = [];
    if (!countable) {
      // A tap or a tiny Trace: a little wiggle, and the seal waits to be traced again.
      setTrail([]);
      setWiggle((w) => w + 1);
      put('resting');
      return;
    }
    const start = sealAt ?? px(SEAL_HOME);
    const fish: Fish[] = FISH_AT.map((_, i) => ({ id: i, ...fishPx(i), caught: caughtRef.current[i] }));
    const { route, catches } = planSwim(start, path, fish);
    const finishing = caughtRef.current.filter(Boolean).length + catches.length >= FISH_COUNT;
    // The last swim carries on home to the floe, where the seal flips.
    if (finishing) route.push(px(SEAL_HOME));
    const ms = swimMs(route);
    const times = routeTimes(route);
    const dir = route[route.length - 1].x - route[0].x;
    if (Math.abs(dir) > 1) setFacing(dir < 0 ? -1 : 1);
    setTrail(path);
    setSwim({ route, times, ms });
    put('swimming');
    const already = caughtRef.current.filter(Boolean).length;
    const lengthTotal = route.reduce((s, p, i) => (i ? s + Math.hypot(p.x - route[i - 1].x, p.y - route[i - 1].y) : 0), 0) || 1;
    catches.forEach((c, n) => {
      timers.current.push(setTimeout(() => catchFish(c.id, already + n), (c.s / lengthTotal) * ms));
    });
    const end = route[route.length - 1];
    timers.current.push(
      setTimeout(() => {
        setSealAt(end);
        setSwim(null);
        setTrail([]);
        put('resting');
        if (finishing && !completed.current) {
          completed.current = true;
          setPhase('outro');
          sound?.celebrate();
          flipArpeggio.forEach((v) => sound?.play(v));
          onComplete();
        }
      }, ms),
    );
  };

  const unit = Math.min(130, Math.max(84, stage.w * 0.26));
  const fishW = Math.min(76, Math.max(54, stage.w * 0.15));
  const rest = sealAt ?? px(SEAL_HOME);
  const demoTo = (() => {
    const i = caught.findIndex((c) => !c);
    return i < 0 ? rest : fishPx(i);
  })();
  const demoFrom = { x: rest.x + 24, y: rest.y - unit * 0.3 };
  const wake = wakeDots(trail);

  return (
    <main
      data-toy-state={phase}
      data-phase={phase}
      data-demo-active={demoActive}
      data-seal-state={state}
      data-fish-caught={caughtCount}
      style={{ position: 'fixed', inset: 0, overflow: 'hidden', background: palette.water, touchAction: 'none' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={cancel}
      onLostPointerCapture={cancel}
    >
      <SeaBackdrop />
      <div
        data-sea-stage=""
        ref={stageRef}
        style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, maxWidth: STAGE_MAX_WIDTH_PX, margin: '0 auto', touchAction: 'none' }}
      >
        <div data-floe="" style={{ position: 'absolute', left: `${SEAL_HOME.x * 100}%`, top: `${SEAL_HOME.y * 100}%`, width: 0, height: 0 }}>
          <svg viewBox="0 0 100 40" width={unit * 1.9} height={unit * 0.76} aria-hidden="true" style={{ position: 'absolute', left: -unit * 0.95, top: -unit * 0.3 }}>
            <path d="M6,8 C20,0 80,0 94,8 C100,16 92,34 80,38 C60,42 40,42 20,38 C8,34 0,16 6,8Z" fill={palette.iceFace} />
            <path d="M6,6 C20,-2 80,-2 94,6 C99,13 94,22 86,24 C60,29 40,29 14,24 C4,22 1,13 6,6Z" fill={palette.ice} />
          </svg>
        </div>

        <div data-wake="" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
          {wake.map((p, i) => (
            <div
              key={i}
              data-wake-dot=""
              style={{
                position: 'absolute',
                left: p.x,
                top: p.y,
                width: 8 + (i / Math.max(1, wake.length)) * 10,
                aspectRatio: '1',
                translate: '-50% -50%',
                borderRadius: '50%',
                background: palette.paper,
                opacity: 0.55 + (i / Math.max(1, wake.length)) * 0.4,
              }}
            />
          ))}
        </div>

        {FISH_AT.map((_, i) => {
          const at = fishPx(i);
          const isCaught = caught[i];
          return (
            <div
              key={i}
              data-fish={i}
              data-fish-caught={isCaught}
              style={{ position: 'absolute', left: at.x, top: at.y, width: fishW, aspectRatio: '1', translate: '-50% -50%', pointerEvents: 'none' }}
            >
              <motion.div
                animate={isCaught ? { scale: [1, 1.25, 0], opacity: [1, 1, 0], y: -24 } : { y: [0, -6, 0], rotate: [0, 4, -4, 0] }}
                transition={isCaught ? { duration: 0.4 } : { duration: 2.2 + i * 0.3, repeat: Infinity, ease: 'easeInOut' }}
                style={{ width: '100%', height: '100%' }}
              >
                <FishDrawing index={i} />
              </motion.div>
            </div>
          );
        })}

        <motion.div
          data-seal=""
          data-seal-state={state}
          initial={false}
          animate={swim ? { x: swim.route.map((p) => p.x), y: swim.route.map((p) => p.y) } : { x: rest.x, y: rest.y }}
          transition={swim ? { duration: swim.ms / 1000, times: swim.times, ease: 'linear' } : { duration: 0 }}
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: unit,
            aspectRatio: '1',
            marginLeft: -unit / 2,
            marginTop: -unit * SEAL_FOOT_FRACTION,
            pointerEvents: 'none',
            zIndex: 2,
          }}
        >
          <motion.div
            key={wiggle}
            animate={
              phase === 'outro'
                ? { rotate: [0, 360], y: [0, -40, 0] }
                : state === 'swimming'
                  ? { y: [0, -4, 0] }
                  : wiggle
                    ? { rotate: [0, -6, 6, -3, 0] }
                    : { y: 0 }
            }
            transition={
              phase === 'outro'
                ? { duration: OUTRO_MS / 2000, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.8 }
                : state === 'swimming'
                  ? { duration: 0.5, repeat: Infinity }
                  : { duration: 0.4 }
            }
            style={{ width: '100%', height: '100%', transform: `scaleX(${facing})` }}
          >
            <SealDrawing />
          </motion.div>
        </motion.div>

        {demoActive && (
          <div key={demoRound} data-ghost-trace-finger="" aria-hidden="true" style={{ position: 'absolute', left: 0, top: 0, pointerEvents: 'none', zIndex: 3 }}>
            <motion.div
              style={{
                position: 'absolute',
                width: 'clamp(30px, 8vw, 46px)',
                aspectRatio: '1',
                translate: '-50% -50%',
                borderRadius: '50%',
                background: palette.paper,
                boxShadow: `0 0 0 3px ${palette.contour}33, 0 4px 12px ${palette.contour}26`,
              }}
              initial={{ x: demoFrom.x, y: demoFrom.y, opacity: 0, scale: 1 }}
              animate={{
                x: [demoFrom.x, demoFrom.x, demoTo.x, demoTo.x, demoTo.x],
                y: [demoFrom.y, demoFrom.y, demoTo.y, demoTo.y, demoTo.y],
                scale: [1, 0.85, 0.85, 1, 1],
                opacity: [0, 0.8, 0.8, 0.3, 0],
              }}
              transition={{ duration: DEMO_TRACE_MS / 1000, times: DEMO_TIMES, ease: 'easeInOut', repeat: DEMO_TRACES - 1 }}
            />
          </div>
        )}
      </div>
    </main>
  );
}

/** About one dot per WAKE_STEP_PX along the drawn line, always ending on its last point. */
function wakeDots(trail: Pt[]): Pt[] {
  if (trail.length === 0) return [];
  const out: Pt[] = [trail[0]];
  let acc = 0;
  for (let i = 1; i < trail.length; i++) {
    acc += Math.hypot(trail[i].x - trail[i - 1].x, trail[i].y - trail[i - 1].y);
    if (acc >= WAKE_STEP_PX) {
      out.push(trail[i]);
      acc = 0;
    }
  }
  if (out[out.length - 1] !== trail[trail.length - 1]) out.push(trail[trail.length - 1]);
  return out;
}

/** The stage's size in px; before layout (and in jsdom, which has none) the viewport, capped. */
function useStageSize(ref: RefObject<HTMLDivElement | null>) {
  const fallback = () => ({ w: Math.min(window.innerWidth, STAGE_MAX_WIDTH_PX), h: window.innerHeight });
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
