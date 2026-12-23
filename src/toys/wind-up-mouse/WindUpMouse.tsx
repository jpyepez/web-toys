import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import type { ToyProps } from '../../shell/registry';
import { Backdrop, SHELF_TOP } from './Backdrop';
import { DEMO_DURATION_MS, DEMO_TWISTS, DEMO_TWIST_MS, DEMO_TIMES, DEMO_TURN_DEG, IDLE_DEMO_DELAY_MS } from './demo';
import { GhostTwistFingers } from './GhostTwistFingers';
import { KEY_AT, KEY_LOBE, MOUSE_BOX, MouseDrawing } from './MouseDrawing';
import { palette } from './palette';
import { brightTick, ratchet, zip } from './sounds';
import { GOAL_TURNS, initial, move, press, progressOf, release, type Point, type TwistState } from './twist';

/**
 * Time from the Goal to the mouse being back in the middle: the Shell's
 * `winDelayMs` for this Toy, so the Completion arrives once it has scampered.
 */
export const OUTRO_MS = 2600;
/** The mouse's width: big enough to take two fingers on its key. */
const MOUSE_WIDTH = 'clamp(220px, 70vw, 380px)';
/** Used for the key's middle where layout gives none (jsdom). */
const FALLBACK_CENTRE: Point = { x: 150, y: 300 };
/** The most the mouse shivers (px) when fully wound. */
const SHIVER_PX = 3;
/** The key's hit area, as a share of the mouse's width: both lobes, with room for two fingers. */
const KEY_HIT = ((19 + KEY_LOBE) * 2) / MOUSE_BOX.w + 0.1;

type Phase = 'playing' | 'outro';

export function WindUpMouse({ onComplete, sound, haptics }: ToyProps) {
  const [phase, setPhase] = useState<Phase>('playing');
  const [twist, setTwist] = useState<TwistState>(initial);
  const current = useRef<TwistState>(initial);
  const done = useRef(false);
  const keyEl = useRef<HTMLDivElement>(null);

  const centre = (): Point => {
    const r = keyEl.current?.getBoundingClientRect();
    return r && r.width > 0 ? { x: r.left + r.width / 2, y: r.top + r.height / 2 } : FALLBACK_CENTRE;
  };

  /** Take the next state; announce each quarter turn and full turn it has just passed, and the Goal. */
  const apply = (next: TwistState) => {
    const prev = current.current;
    if (next === prev || done.current) return;
    const capped = next.turns >= GOAL_TURNS ? { ...next, turns: GOAL_TURNS } : next;
    current.current = capped;
    setTwist(capped);
    const quarters = (t: number) => Math.floor(t * 4 + 1e-9);
    const fulls = (t: number) => Math.floor(t + 1e-9);
    const goal = capped.turns >= GOAL_TURNS;
    for (let q = quarters(prev.turns) + 1; q <= quarters(capped.turns); q++) {
      if (q % 4 !== 0 && !goal) sound?.play(ratchet(q / 4 / GOAL_TURNS));
    }
    if (fulls(capped.turns) > fulls(prev.turns)) {
      if (!goal) brightTick.forEach((v) => sound?.play(v));
      haptics?.tick();
    }
    if (goal) {
      done.current = true;
      zip.forEach((v) => sound?.play(v));
      setPhase('outro');
      onComplete();
    }
  };

  // Idle ghost-finger demo: after a quiet spell with no finger down, two ghost
  // fingertips press the key and turn it a quarter turn, twice, then rest.
  const fingers = useRef(new Set<number>());
  const [spell, setSpell] = useState(0);
  const shownFor = useRef(-1);
  const [demoActive, setDemoActive] = useState(false);
  const [demoTurned, setDemoTurned] = useState(false);
  useEffect(() => {
    if (phase !== 'playing' || shownFor.current === spell) return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    timers.push(
      setTimeout(() => {
        if (fingers.current.size > 0) return;
        shownFor.current = spell;
        setDemoActive(true);
        for (let k = 0; k < DEMO_TWISTS; k++) {
          timers.push(setTimeout(() => setDemoTurned(true), (k + DEMO_TIMES[1]) * DEMO_TWIST_MS));
          timers.push(setTimeout(() => setDemoTurned(false), (k + DEMO_TIMES[3]) * DEMO_TWIST_MS));
        }
        timers.push(setTimeout(() => setDemoActive(false), DEMO_DURATION_MS));
      }, IDLE_DEMO_DELAY_MS),
    );
    return () => {
      timers.forEach(clearTimeout);
      setDemoActive(false);
      setDemoTurned(false);
    };
  }, [phase, spell]);
  const fingerChange = (e: React.PointerEvent, add: boolean) => {
    if (add) fingers.current.add(e.pointerId);
    else if (!fingers.current.delete(e.pointerId)) return;
    setSpell((n) => n + 1);
  };

  const contact = (e: React.PointerEvent) => ({ id: e.pointerId, x: e.clientX, y: e.clientY });
  const down = (e: React.PointerEvent) => {
    if (phase !== 'playing') return;
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId);
    } catch {
      // A pointer that is already gone can't be captured; it just won't add progress.
    }
    apply(press(current.current, contact(e), centre()));
  };
  const moved = (e: React.PointerEvent) => apply(move(current.current, contact(e), centre()));
  /** A lifted, cancelled or lost pointer stops adding progress and keeps what is done. */
  const lift = (e: React.PointerEvent) => apply(release(current.current, e.pointerId, centre()));

  const outro = phase === 'outro';
  const progress = progressOf(twist);
  const wound = outro ? 'wound' : twist.turns > 0 ? 'winding' : 'idle';
  const keyDeg = twist.turns * 360 + (outro ? 540 : 0) + (demoActive && demoTurned ? DEMO_TURN_DEG : 0);
  const shiver = outro ? 0 : progress * SHIVER_PX;

  return (
    <main
      data-toy-state={phase}
      data-phase={phase}
      data-wind={wound}
      data-demo-active={demoActive}
      onPointerDownCapture={(e) => fingerChange(e, true)}
      onPointerUpCapture={(e) => fingerChange(e, false)}
      onPointerCancelCapture={(e) => fingerChange(e, false)}
      style={{
        position: 'fixed',
        inset: 0,
        overflow: 'hidden',
        background: palette.wall,
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      <Backdrop />
      <motion.div
        data-mouse=""
        data-progress={progress.toFixed(3)}
        data-turns={twist.turns.toFixed(3)}
        data-fingers={twist.pointers.length}
        data-scampering={outro || undefined}
        initial={false}
        animate={
          outro
            ? { x: ['0vw', '42vw', '-42vw', '0vw'] }
            : shiver > 0
              ? { x: [0, shiver, -shiver, 0] }
              : { x: 0 }
        }
        transition={
          outro
            ? { duration: OUTRO_MS / 1000, ease: 'easeInOut' }
            : { duration: 0.14, repeat: shiver > 0 ? Infinity : 0 }
        }
        style={{
          position: 'absolute',
          left: '50%',
          bottom: `${(1 - SHELF_TOP) * 100 - 3}%`,
          width: MOUSE_WIDTH,
          aspectRatio: `${MOUSE_BOX.w} / ${MOUSE_BOX.h}`,
          marginLeft: `calc(${MOUSE_WIDTH} / -2)`,
        }}
      >
        <MouseDrawing windDeg={keyDeg} progress={progress} easeTurn={outro || demoActive} />
        <div
          ref={keyEl}
          data-key=""
          onPointerDown={down}
          onPointerMove={moved}
          onPointerUp={lift}
          onPointerCancel={lift}
          onLostPointerCapture={lift}
          style={{
            position: 'absolute',
            left: `${(KEY_AT.x / MOUSE_BOX.w) * 100}%`,
            top: `${(KEY_AT.y / MOUSE_BOX.h) * 100}%`,
            width: `${KEY_HIT * 100}%`,
            aspectRatio: '1',
            translate: '-50% -50%',
            borderRadius: '50%',
            touchAction: 'none',
            cursor: outro ? 'default' : 'grab',
            pointerEvents: outro ? 'none' : 'auto',
          }}
        >
          {demoActive && <GhostTwistFingers />}
        </div>
      </motion.div>
    </main>
  );
}
