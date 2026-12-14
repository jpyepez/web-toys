import { useEffect, useRef, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import type { ToyEntry } from './registry';
import type { Sound } from './sound';
import type { Haptics } from './haptics';
import { Completion } from './Completion';
import { HomeControl } from './HomeControl';

/**
 * Hosts a single Toy through the finite lifecycle the Shell owns (ADR-0001):
 * play → Goal met (`onComplete`) → Completion. The Toy only ever signals
 * `onComplete`; everything after — celebration, end state — lives here.
 *
 * Layered-concurrent: per the ADR-0001 amendment, the Toy stays mounted when
 * `onComplete` fires; the Shell's Completion renders as a sibling overlay
 * above it. The Toy is only torn down when the user picks Play again (fresh
 * remount via the `playId` key) or Home.
 *
 * The Shell's shared `sound`/`haptics` are passed down to the Toy (its tap
 * feedback) and used here for the Completion celebration sound.
 *
 * The always-visible Home control (HomeControl) is rendered here, rather than
 * at the root, because it only applies when a Toy is mounted.
 */
export function ToyHost({
  toy,
  sound,
  haptics,
}: {
  toy: ToyEntry;
  sound: Sound;
  haptics: Haptics;
}) {
  const [phase, setPhase] = useState<'playing' | 'complete'>('playing');
  // Bumped on Play again to force a clean Toy remount — the Toy stays mounted
  // through Completion, so without a key change a replay would reuse its
  // mid-Goal state instead of resetting.
  const [playId, setPlayId] = useState(0);
  const navigate = useNavigate();
  const Toy = toy.component;

  // The play still waiting for its Goal; null once its Goal is met. `onComplete`
  // is a one-shot signal (ADR-0001 amendment), and only the current play's: a
  // Toy from an ended play (before Play again, or after Home) that still holds
  // its `onComplete` must not celebrate a Goal the child has not met. Clearing
  // it at the first call also covers the hold, so repeat calls while the win
  // animation plays schedule the celebration once. ToyHost outlives Play again
  // (only the Toy remounts, via the `playId` key), so Play again sets the next
  // play here by hand.
  const waitingRef = useRef<number | null>(0);
  // False once ToyHost is gone (Home). Set on mount too, for StrictMode's remount.
  const liveRef = useRef(true);
  const winTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    liveRef.current = true;
    return () => {
      liveRef.current = false;
      clearTimeout(winTimerRef.current);
    };
  }, []);

  return (
    <>
      <Toy
        key={playId}
        onComplete={() => {
          if (!liveRef.current || waitingRef.current !== playId) return;
          waitingRef.current = null;
          // Hold the celebration for the Toy's declared win-animation beat so
          // its critter finishes the dance before the dialogue lands; the
          // sound and the overlay arrive together at the end of the hold.
          const celebrate = () => {
            sound.celebrate();
            setPhase('complete');
          };
          const delay = toy.winDelayMs ?? 0;
          if (delay > 0) {
            winTimerRef.current = setTimeout(celebrate, delay);
          } else {
            celebrate();
          }
        }}
        sound={sound}
        haptics={haptics}
      />
      <HomeControl />
      {phase === 'complete' && (
        <Completion
          onPlayAgain={() => {
            waitingRef.current = playId + 1;
            setPlayId(playId + 1);
            setPhase('playing');
          }}
          onHome={() => navigate({ to: '/' })}
        />
      )}
    </>
  );
}
