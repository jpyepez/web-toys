import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { ToyProps } from '../../shell/registry';
import { FishDrawing, SealDrawing, SEAL_FOOT_FRACTION } from './SealDrawing';
import { SeaBackdrop } from './SeaBackdrop';
import { FISH_AT, FISH_COUNT, SEAL_HOME, STAGE_MAX_WIDTH_PX, fishLayout, fishPx as fishWidth, sealPx } from './sea';
import { DEMO_DURATION_MS, DEMO_TIMES, DEMO_TRACES, DEMO_TRACE_MS, IDLE_DEMO_DELAY_MS } from './demo';
import { palette } from './palette';
import { chime, flipArpeggio, splash } from './sounds';
import { HOP_MS, netHeadingDeg, resample, routeFacings, routeHeadings, strokesFor, strokeTime } from './swim';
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
// Where things are lives in `sea.ts`, shared with the scene generator and the lab.
export { FISH_AT, FISH_COUNT, SEAL_HOME, STAGE_MAX_WIDTH_PX };
/** The wake trail keeps about one dot per this many px. */
const WAKE_STEP_PX = 16;
const MAX_RAW_POINTS = 600;

type SealState = 'resting' | 'tracing' | 'swimming';
type Swim = { route: Pt[]; times: number[]; facings: number[]; headings: number[]; ms: number; strokes: number };
type Beat = { id: number; kind: 'dive' | 'gulp' | 'hop' };
type Splash = { id: number; at: Pt };
type Phase = 'playing' | 'outro';

export function SealTrace({ onComplete, sound, haptics }: ToyProps) {
  const rootRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const stage = useStageSize(stageRef);
  // The sea is built from the root's measured size, the same way the stage is measured,
  // so the ice shelf is always under the seal (issue 77).
  const root = useStageSize(rootRef, Infinity);
  const px = (f: { x: number; y: number }): Pt => ({ x: f.x * stage.w, y: f.y * stage.h });
  // This play's fish: dealt once per mount, so "Play again" (a fresh mount) deals anew.
  const [layout] = useState(() => fishLayout());
  const fishPx = (i: number) => px({ x: layout.at[i][0], y: layout.at[i][1] });

  const [caught, setCaught] = useState<boolean[]>(() => Array(FISH_COUNT).fill(false));
  const [state, setState] = useState<SealState>('resting');
  const [phase, setPhase] = useState<Phase>('playing');
  const [trail, setTrail] = useState<Pt[]>([]);
  /** Where the seal rests after a swim, as a fraction of the stage (so it follows the stage's size); null until it has swum (then it is home). */
  const [sealAt, setSealAt] = useState<Pt | null>(null);
  const reduced = useReducedMotion() ?? false;
  const [heading, setHeading] = useState(0);
  const [beat, setBeat] = useState<Beat>({ id: 0, kind: 'gulp' });
  const [splashes, setSplashes] = useState<Splash[]>([]);
  const beatId = useRef(0);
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

  const doBeat = (kind: Beat['kind']) => {
    if (!reduced) setBeat({ id: ++beatId.current, kind });
  };
  const doSplash = (at: Pt) => {
    if (reduced) return;
    const id = ++beatId.current;
    setSplashes((s) => [...s, { id, at }]);
    timers.current.push(setTimeout(() => setSplashes((s) => s.filter((x) => x.id !== id)), 700));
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
    doBeat('gulp');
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
    const start = rest;
    const fish: Fish[] = FISH_AT.map((_, i) => ({ id: i, ...fishPx(i), caught: caughtRef.current[i] }));
    const { route, catches } = planSwim(start, path, fish);
    const finishing = caughtRef.current.filter(Boolean).length + catches.length >= FISH_COUNT;
    // The last swim carries on home to the floe, where the seal flips.
    if (finishing) route.push(px(SEAL_HOME));
    const ms = swimMs(route);
    const dir = route[route.length - 1].x - route[0].x;
    const netFace = Math.abs(dir) > 1 ? (dir < 0 ? -1 : 1) : facing;
    // Dense keyframes, timed as strokes and glides (steady with reduced motion), each with
    // the way the seal faces there and its heading: it turns round wherever the route does,
    // so it never swims tail-first (e.g. out right to a line that then runs left).
    const dense = resample(route);
    const facings = routeFacings(dense, facing);
    const strokes = strokesFor(ms);
    const share = routeTimes(dense);
    const times = reduced ? share : share.map((f) => strokeTime(f, strokes));
    // It rests facing the way it arrived.
    setFacing(facings[facings.length - 1]);
    setHeading(Math.round(netHeadingDeg(route, netFace)));
    setTrail(path);
    setSwim({ route: dense, times, facings, headings: routeHeadings(dense, facings), ms, strokes });
    put('swimming');
    const leaving = Math.hypot(start.x - px(SEAL_HOME).x, start.y - px(SEAL_HOME).y) < 8;
    if (leaving) {
      doSplash(start);
      doBeat('dive');
      sound?.play(splash);
    }
    const already = caughtRef.current.filter(Boolean).length;
    const lengthTotal = route.reduce((s, p, i) => (i ? s + Math.hypot(p.x - route[i - 1].x, p.y - route[i - 1].y) : 0), 0) || 1;
    catches.forEach((c, n) => {
      timers.current.push(setTimeout(() => catchFish(c.id, already + n), (reduced ? c.s / lengthTotal : strokeTime(c.s / lengthTotal, strokes)) * ms));
    });
    const end = route[route.length - 1];
    // The last swim ends with a hop onto the floe before the flip.
    const hop = finishing && !reduced ? HOP_MS : 0;
    if (hop) timers.current.push(setTimeout(() => doBeat('hop'), ms));
    timers.current.push(
      setTimeout(() => {
        setSealAt({ x: end.x / stage.w, y: end.y / stage.h });
        setSwim(null);
        setTrail([]);
        put('resting');
        if (finishing && !completed.current) {
          completed.current = true;
          setPhase('outro');
          // The flip's own arpeggio; the fanfare is the Shell's, at Completion.
          flipArpeggio.forEach((v) => sound?.play(v));
          onComplete();
        }
      }, ms + hop),
    );
  };

  const unit = sealPx(stage.w);
  const fishW = fishWidth(stage.w);
  const rest = px(sealAt ?? SEAL_HOME);
  const demoTo = (() => {
    const i = caught.findIndex((c) => !c);
    return i < 0 ? rest : fishPx(i);
  })();
  const demoFrom = { x: rest.x + 24, y: rest.y - unit * 0.3 };
  const wake = wakeDots(trail);

  return (
    <main
      ref={rootRef}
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
      <SeaBackdrop w={root.w} h={root.h} fishAt={layout.at} />
      <div
        data-sea-stage=""
        ref={stageRef}
        style={{ position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, maxWidth: STAGE_MAX_WIDTH_PX, margin: '0 auto', touchAction: 'none' }}
      >
        {/* The seal's resting spot on the ice shelf: the shelf itself is drawn by the sea's
            plates, under this exact point at any size (see `sea-scene.ts`). */}
        <div data-floe="" aria-hidden="true" style={{ position: 'absolute', left: `${SEAL_HOME.x * 100}%`, top: `${SEAL_HOME.y * 100}%`, width: 0, height: 0 }} />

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
              data-fish-facing={layout.facing[i]}
              style={{ position: 'absolute', left: at.x, top: at.y, width: fishW, aspectRatio: '1', translate: '-50% -50%', pointerEvents: 'none' }}
            >
              <motion.div
                animate={isCaught ? { scale: [1, 1.25, 0], opacity: [1, 1, 0], y: -24 } : { y: [0, -6, 0], rotate: [0, 4, -4, 0] }}
                transition={isCaught ? { duration: 0.4 } : { duration: 2.2 + i * 0.3, repeat: Infinity, ease: 'easeInOut' }}
                style={{ width: '100%', height: '100%' }}
              >
                {/* The mirror sits on a plain element inside the bobbing one: an inline
                    `transform` on an element Motion animates gets overwritten. */}
                <div style={{ width: '100%', height: '100%', transform: layout.facing[i] === 1 ? 'scaleX(-1)' : undefined }}>
                  <FishDrawing index={layout.colour[i]} />
                </div>
              </motion.div>
            </div>
          );
        })}

        {splashes.map((sp) => (
          <motion.div
            key={sp.id}
            data-splash=""
            aria-hidden="true"
            initial={{ scale: 0.3, opacity: 0.9 }}
            animate={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 0.6, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              left: sp.at.x,
              top: sp.at.y,
              width: unit * 0.9,
              aspectRatio: '1',
              translate: '-50% -50%',
              borderRadius: '50%',
              border: `4px solid ${palette.paper}`,
              pointerEvents: 'none',
              zIndex: 1,
            }}
          />
        ))}

        <motion.div
          data-seal=""
          data-seal-state={state}
          data-seal-at={`${Math.round(rest.x)},${Math.round(rest.y)}`}
          data-heading={heading}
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
          {/* The left/right mirror is Motion's own `scaleX`, on an element of its own outside
              the heading. An inline `transform` on an element Motion animates is overwritten
              (the seal snapped back to face right after a swim left), and a heading applied
              outside the mirror tilts a left-facing seal the wrong way. */}
          <motion.div
            data-seal-facing={facing}
            initial={false}
            animate={{ scaleX: swim ? swim.facings : facing }}
            transition={swim ? { duration: swim.ms / 1000, times: swim.times, ease: 'linear' } : { duration: 0.2 }}
            style={{ width: '100%', height: '100%', transformOrigin: '50% 84%' }}
          >
            <motion.div
              data-seal-heading=""
              initial={false}
              animate={{ rotate: swim ? swim.headings : 0 }}
              transition={swim ? { duration: swim.ms / 1000, times: swim.times, ease: 'linear' } : { duration: 0.2 }}
              style={{ width: '100%', height: '100%', transformOrigin: '50% 84%' }}
            >
              <motion.div
                key={`beat-${beat.id}`}
                data-seal-beat={beat.id ? beat.kind : ''}
                animate={
                  beat.id === 0
                    ? undefined
                    : beat.kind === 'dive'
                      ? { y: [-22, 6, 0], scale: [1.05, 0.95, 1] }
                      : beat.kind === 'hop'
                        ? { y: [0, -34, 0], scale: [1, 1.08, 1] }
                        : { y: [0, -9, 0], scale: [1, 1.18, 0.92, 1] }
                }
                transition={{ duration: beat.kind === 'hop' ? HOP_MS / 1000 : 0.35, ease: 'easeOut' }}
                style={{ width: '100%', height: '100%', transformOrigin: '50% 84%' }}
              >
                <motion.div
                  key={wiggle}
                  animate={
                    phase === 'outro'
                      ? { rotate: [0, 360], y: [0, -40, 0] }
                      : state === 'swimming'
                        ? reduced
                          ? { y: 0 }
                          : { y: [0, -4, 0], rotate: [-5, 5, -5] }
                        : wiggle
                          ? { rotate: [0, -6, 6, -3, 0] }
                          : { y: 0 }
                  }
                  transition={
                    phase === 'outro'
                      ? { duration: OUTRO_MS / 2000, ease: 'easeInOut', repeat: Infinity, repeatDelay: 0.8 }
                      : state === 'swimming'
                        ? { duration: swim ? swim.ms / swim.strokes / 1000 : 0.5, repeat: Infinity, ease: 'easeInOut' }
                        : { duration: 0.4 }
                  }
                  style={{ width: '100%', height: '100%' }}
                >
                  <SealDrawing />
                </motion.div>
              </motion.div>
            </motion.div>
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

/**
 * The stage's size in px, kept current by a ResizeObserver (so iOS toolbars settling or the
 * Shell's entrance transition can't leave the seal on a stale size). It reads layout size,
 * which a transform doesn't change. Before layout, and in jsdom without a ResizeObserver, the
 * viewport (capped).
 */
function useStageSize(ref: RefObject<HTMLElement | null>, cap: number = STAGE_MAX_WIDTH_PX) {
  const fallback = () => ({ w: Math.min(window.innerWidth, cap), h: window.innerHeight });
  const [size, setSize] = useState(fallback);
  useLayoutEffect(() => {
    const el = ref.current;
    const set = (w: number, h: number) => {
      const next = w > 0 && h > 0 ? { w, h } : fallback();
      setSize((prev) => (prev.w === next.w && prev.h === next.h ? prev : next));
    };
    const measure = () => set(el?.offsetWidth ?? 0, el?.offsetHeight ?? 0);
    measure();
    window.addEventListener('resize', measure);
    let observer: ResizeObserver | undefined;
    if (el && typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver((entries) => {
        const box = entries[entries.length - 1]?.contentRect;
        if (box) set(box.width, box.height);
      });
      observer.observe(el);
    }
    return () => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
    };
  }, [ref]);
  return size;
}
