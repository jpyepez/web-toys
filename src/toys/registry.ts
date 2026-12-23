import type { ToyEntry } from '../shell/registry';
import { CountingSheep, TIMING_DISMISS_MS as SHEEP_EXIT_MS } from './counting-sheep/CountingSheep';
import { palette } from './counting-sheep/palette';
import { Preview as CountingSheepPreview } from './counting-sheep/Preview';
import { PufferFish, TIMING_DISMISS_MS as FISH_EXIT_MS } from './puffer-fish/PufferFish';
import { palette as oceanPalette } from './puffer-fish/palette';
import { Preview as PufferFishPreview } from './puffer-fish/Preview';
import { MuddyPuddle, TIMING_DISMISS_MS as PUDDLE_EXIT_MS } from './muddy-puddle/MuddyPuddle';
import { palette as barnyardPalette } from './muddy-puddle/palette';
import { Preview as MuddyPuddlePreview } from './muddy-puddle/Preview';
import { Balloons } from './balloons/Balloons';
import { palette as skyPalette } from './balloons/palette';
import { Preview as BalloonsPreview } from './balloons/Preview';
import { FLOAT_AWAY_MS } from './balloons/HoldableBalloon';
import { Nestlings } from './nestlings/Nestlings';
import { palette as duskPalette } from './nestlings/palette';
import { Preview as NestlingsPreview } from './nestlings/Preview';
import { SETTLE_MS } from './nestlings/DuskBackdrop';
import { PenguinSlide, OUTRO_MS as PENGUIN_OUTRO_MS } from './penguin-slide/PenguinSlide';
import { palette as icePalette } from './penguin-slide/palette';
import { Preview as PenguinSlidePreview } from './penguin-slide/Preview';
import { SoupPot, OUTRO_MS as SOUP_OUTRO_MS } from './soup-pot/SoupPot';
import { palette as kitchenPalette } from './soup-pot/palette';
import { Preview as SoupPotPreview } from './soup-pot/Preview';
import { SealTrace, OUTRO_MS as SEAL_OUTRO_MS } from './seal-trace/SealTrace';
import { palette as sealPalette } from './seal-trace/palette';
import { Preview as SealTracePreview } from './seal-trace/Preview';
import { PondLeap, OUTRO_MS as POND_OUTRO_MS } from './pond-leap/PondLeap';
import { palette as pondPalette } from './pond-leap/palette';
import { Preview as PondLeapPreview } from './pond-leap/Preview';
import { HedgehogSpread, OUTRO_MS as HEDGEHOG_OUTRO_MS } from './hedgehog-spread/HedgehogSpread';
import { palette as hedgehogPalette } from './hedgehog-spread/palette';
import { Preview as HedgehogSpreadPreview } from './hedgehog-spread/Preview';
import { WindUpMouse, OUTRO_MS as MOUSE_OUTRO_MS } from './wind-up-mouse/WindUpMouse';
import { palette as shelfPalette } from './wind-up-mouse/palette';
import { Preview as WindUpMousePreview } from './wind-up-mouse/Preview';

/**
 * The registered Toys. Adding a Toy is adding an entry here — the Shell renders
 * a Card per entry and routes to it; nothing else changes. An entry also
 * declares its `tint` (the Card's solid surface colour, a concrete CSS color
 * string the Toy supplies from its own world — ADR-0004) and its `preview`
 * (the tiny SVG preview-scene the Card hosts above the title) — both
 * registry-driven so a future Toy declares its atmosphere here, not in the
 * Shell. Counting Sheep's tint sources `palette.sky` from the Toy's own
 * meadow-local palette (`./counting-sheep/palette`) — the Card carries no
 * dependency on a shared palette grab-bag (ADR-0004, completed in slice #04).
 * It moved off `sheepWool` when the fleece came down to the house cast
 * lightness: a tint is the Card's SURFACE, and a surface at the Critter's own
 * lightness is a dark card rather than an atmosphere. Every Toy now tints from
 * the field its own scene sits in.
 */
export const registry: ToyEntry[] = [
  {
    id: 'counting-sheep',
    title: 'Counting Sheep',
    component: CountingSheep,
    tint: palette.sky,
    preview: CountingSheepPreview,
    // Hold the Completion until the last Sheep finishes its dismiss exit —
    // `onComplete` fires on the 5th tap, at the START of that exit.
    winDelayMs: SHEEP_EXIT_MS,
  },
  // Puffer Fish — the second Toy. Its `tint` is a concrete ocean-palette color
  // string (`oceanPalette.water`) the Toy supplies from its own world, not a
  // key into a shared palette (ADR-0004 / slice #03). The `preview` is the
  // fish's own miniature underwater scene, drawn from inside the Toy so the
  // Card art coheres with the live scene. The exact ocean tone is
  // on-device-tunable per the slice DoD; the contract is that both come from
  // the fish's own world (its local palette + preview), adding nothing shared.
  {
    id: 'puffer-fish',
    title: 'Puffer Fish',
    component: PufferFish,
    tint: oceanPalette.water,
    preview: PufferFishPreview,
    // Hold the Completion until the last Fish finishes its puff-then-float exit.
    winDelayMs: FISH_EXIT_MS,
  },
  // Muddy Puddle — the third Toy, a clearly different *activity* (wipe-clean)
  // from the two tap toys. Like the fish, its `tint` is a concrete color string
  // the Toy supplies from its own world — the barnyard `palette.sky`, the open
  // sky the live scene sits in (ADR-0004 / the tint→color-string contract), not
  // a key into a shared palette. The `preview` is its own miniature barnyard
  // vignette — a muddy critter mid-wipe — drawn from inside the Toy so the Card
  // art coheres with the live scene. Additive only: nothing else in the Shell
  // changes, per the registry contract.
  {
    id: 'muddy-puddle',
    title: 'Muddy Puddle',
    component: MuddyPuddle,
    tint: barnyardPalette.sky,
    preview: MuddyPuddlePreview,
    // Hold the Completion until the last critter finishes its clean-snap exit.
    winDelayMs: PUDDLE_EXIT_MS,
  },
  // Up & Away — the fourth Toy (slug `balloons`), and the first to break the
  // sequential conveyor: a free-order bunch the child fills and floats. A
  // clearly different *activity* (hold-to-inflate) from the tap toys and the
  // wipe toy. Display title chosen at slice #08 (HITL); the slug stays
  // `balloons`. Like the others its `tint` is a concrete color string the Toy
  // supplies from its OWN world — the sky `palette.sky`, the tall open sky the
  // live scene rises into (ADR-0004 / the tint→color-string contract) — and its
  // `preview` is its own miniature sky vignette (a happy balloon floating up),
  // drawn from inside the Toy so the Card art coheres with the live scene.
  // Additive only: nothing else in the Shell changes.
  {
    id: 'balloons',
    title: 'Up & Away',
    component: Balloons,
    tint: skyPalette.sky,
    preview: BalloonsPreview,
    // Hold the Completion until the last balloon has floated up and off-screen
    // (`FLOAT_AWAY_MS`) — `onComplete` fires on the final detach, at the START
    // of that rise, so without this the dialogue lands on a balloon mid-flight.
    winDelayMs: FLOAT_AWAY_MS,
  },
  // Tuck-In — the fifth Toy (slug `nestlings`), a dusk bedtime scene: the child
  // carries fledglings home to the nest one by one until the whole cast is
  // asleep. A free-order activity like Balloons (no sequential conveyor), but a
  // distinct *gesture* — drag-to-carry, settle-to-rest. Display title chosen at
  // slice #08 (HITL: "Tuck-In"); the slug stays `nestlings`. Like the others its
  // `tint` is a concrete color string the Toy supplies from its OWN world — the
  // dusk `palette.sky`, the representative dusk-sky tone the live scene sits in
  // (ADR-0004 / the tint→color-string contract) — and its `preview` is its own
  // miniature dusk vignette (a songbird nestled asleep), drawn from inside the
  // Toy so the Card art coheres with the live scene. Additive only: nothing else
  // in the Shell changes.
  {
    id: 'nestlings',
    title: 'Tuck-In',
    component: Nestlings,
    tint: duskPalette.sky,
    preview: NestlingsPreview,
    // Hold the Completion until the last bird finishes settling into the nest —
    // `onComplete` fires at the START of that settle, so without this the
    // dialogue would land on a mid-settle frame (the analog of Balloons'
    // `FLOAT_AWAY_MS`).
    winDelayMs: SETTLE_MS,
  },
  // Penguin Slide — the sixth Toy, and the first built on a speed gesture: the
  // child Swipes each penguin off an ice floe into the sea. Its `tint` is the
  // open water its scene sits in, from its own palette (ADR-0004), and its
  // `preview` is the real floe and the real penguins, mid-play.
  {
    id: 'penguin-slide',
    title: 'Penguin Slide',
    component: PenguinSlide,
    tint: icePalette.water,
    preview: PenguinSlidePreview,
    // Hold the Completion until the row has gathered and made its first
    // splash — `onComplete` fires on the last landing, at the START of the Outro.
    winDelayMs: PENGUIN_OUTRO_MS,
  },
  // Soup Pot — the Stir (issue 36). Its tint is the counter the pot sits on,
  // the field its scene lives in, like every other Toy's.
  {
    id: 'soup-pot',
    title: 'Soup Pot',
    component: SoupPot,
    tint: kitchenPalette.counter,
    preview: SoupPotPreview,
    // Hold the Completion until the blorp has burst — `onComplete` fires the
    // moment the Goal is reached, at the START of the Outro.
    winDelayMs: SOUP_OUTRO_MS,
  },
  // Pond Leap — the Pull (issue 62). Its tint is the pond water its scene sits
  // in, like every other Toy's.
  {
    id: 'pond-leap',
    title: 'Pond Leap',
    component: PondLeap,
    tint: pondPalette.water,
    preview: PondLeapPreview,
    // Hold the Completion until the frog has done its hop — `onComplete` fires
    // on the final landing, at the START of the Outro.
    winDelayMs: POND_OUTRO_MS,
  },
  // Seal Trace — the Trace (issue 75). Its tint is the icy sea its scene sits
  // in, like every other Toy's.
  {
    id: 'seal-trace',
    title: 'Seal Trace',
    component: SealTrace,
    tint: sealPalette.water,
    preview: SealTracePreview,
    // Hold the Completion until the seal has done its flip on the floe —
    // `onComplete` fires when the last swim ends, at the START of the Outro.
    winDelayMs: SEAL_OUTRO_MS,
  },
  // Hedgehog Spread — the Spread (issue 92). Its tint is the leaf-litter ground
  // its scene sits on, like every other Toy's.
  {
    id: 'hedgehog-spread',
    title: 'Hedgehog Spread',
    component: HedgehogSpread,
    tint: hedgehogPalette.ground,
    preview: HedgehogSpreadPreview,
    // Hold the Completion until the hedgehogs have trundled into their line —
    // `onComplete` fires when the last one opens, at the START of the Outro.
    winDelayMs: HEDGEHOG_OUTRO_MS,
  },
  // Wind-up Mouse — the Twist (issue 108). A Draft Toy: a Card only in a
  // Preview Deployment until its art is done. Its tint is the wall its scene
  // sits against, like every other Toy's.
  {
    id: 'wind-up-mouse',
    title: 'Wind-up Mouse',
    component: WindUpMouse,
    tint: shelfPalette.wall,
    preview: WindUpMousePreview,
    draft: true,
    // Hold the Completion until the mouse has scampered back to the middle —
    // `onComplete` fires at the Goal, at the START of the Outro.
    winDelayMs: MOUSE_OUTRO_MS,
  },
];
