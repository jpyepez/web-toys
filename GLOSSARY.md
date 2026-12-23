# Glossary

Shared domain glossary for **web-toys** — a small phone-first website that hosts a
collection of tiny, finite interactive experiences ("toys") to entertain young children (around 3–4).

## Language

**Toy**:
A single, self-contained mini-experience launched from a card on the home screen. Finite
and goal-driven: it has a clear beginning, a small **Goal**, and a satisfying **Completion**.
Tuned to last roughly 15–30 seconds. Each Toy is independent — its own component, assets,
and logic — so toys can differ wildly without affecting each other.
_Avoid_: game, level, activity, app

**Goal**:
The small finite objective inside a Toy whose achievement ends the experience (e.g. "tap
all 5 sheep"). Sized so reaching it naturally takes ~15–30s. The duration is a *consequence*
of the Goal, not a clock.
_Avoid_: objective, mission, score

**Completion**:
The satisfying end moment when a Toy's Goal is achieved — a celebration beat (animation,
sound) followed by an end state offering replay / back-to-home. It is never a failure or a
timeout cutoff: "we've achieved what we've achieved here."
_Avoid_: game over, win/lose, timeout, end screen (as a fail state)

**Card**:
The visual tile on the home screen representing one Toy. Tapping a Card launches its Toy.

**Shell**:
The thin shared frame around all toys. Owns the home screen + Cards, entry/exit
transitions, the Completion celebration, and the replay / back-to-home chrome, plus shared
utilities (confetti, sound, haptics). The Shell enforces the finite lifecycle (see
[[0001-finite-success-only-toy-lifecycle]]); individual toys never reimplement it.
_Avoid_: framework, wrapper, container

**onComplete (toy contract)**:
The single hook a Toy exposes to the Shell. A Toy renders its own world and calls
`onComplete()` when its Goal is met; the Shell takes over from there. This is the entire
contract between Shell and Toy.

**Critter**:
A character in a Toy (fish, sheep, piglet, or a faced balloon, etc.) the child interacts with — an
animal or an anthropomorphised object — drawn from code
SVG primitives — never an image. The interaction is interaction-agnostic: it may be a tap
(Counting Sheep, Puffer Fish), a sustained **Wipe** (Muddy Puddle), a sustained **Hold**
(Balloons), a **Drag** (Nestlings), a **Swipe** (Penguin Slide), a **Stir**, a **Pull**, a **Trace**, a **Spread**, a **Twist**, or some future gesture. Engaging the Critter is the core interaction; the
specific gesture is per-Toy.

**Wipe**:
The core gesture of the Muddy Puddle Toy: a sustained finger drag across a muddy **Critter**
that removes the mud it passes over. One cleaning stroke is "a Wipe"; the verb is "to Wipe".
Distinct from a tap — it is continuous and accumulative (mud removed by earlier strokes stays
removed when the finger lifts), so it is the first non-tap core interaction in the collection.
_Avoid_: scrub, wash, swipe (reserve "swipe" for a fast directional flick, which this is not)

**Hold**:
The core gesture of the Balloon Toy: a sustained, stationary finger-press that fills a
**Critter** over time (a balloon swelling 0→100%). Distinct from a **Wipe** (sustained but
*moving*, accumulating coverage) and from a tap (discrete) — a Hold accumulates *fill* by
duration, in place. It is **self-capping**: fill stops at full and the balloon auto-releases,
so holding past full does nothing and there is no over-inflate or pop. The fill is
**asymmetric** — it rises quickly while held and, on an early finger-lift, leaks back down
slowly (a soft "pfffft"), so lifting is forgiving rather than a reset. The second non-tap core
interaction in the collection.
_Avoid_: long-press, press-and-hold, charge; reserve "inflate" for the balloon-specific
effect, not the gesture name.

**Drag**:
The core gesture of the drag-to-place Toy: a sustained finger-press that *attaches* a
**Critter** to the finger and *transports* it across the scene to a target, completing on
release within a forgiving snap-radius of that target. Distinct from a **Wipe** (sustained
and moving, but accumulating coverage with no destination) and from a **Hold** (sustained
but stationary, accumulating fill by duration) — a Drag is about *carrying and positioning*,
not accumulating. Forgiving and never-fail: an early finger-lift mid-carry neither resets
nor penalizes — the Critter simply rests wherever it is left and can be picked up again, so
every Drag makes visible progress toward the Goal and nothing is ever undone. The third
non-tap core interaction in the collection.
_Avoid_: swipe, fling, throw (those are velocity gestures); reserve "drop" for the release
event, not the gesture name.

**Swipe**:
The core gesture of the penguin Toy: a quick directional stroke across a **Critter** that
*launches* it on the finger's release, sending it off the way it was stroked. Distinct from a
**Drag** (the Critter never stays on the finger and there is no target to reach) and from a
**Wipe** (the stroke moves the Critter rather than accumulating coverage on it). Speed shapes
the launch, never gates it: any real stroke counts, a faster one just sends the Critter
quicker and further, so no stroke is ever "too slow". Every direction is a good direction;
there is no aiming. A tap is not a Swipe. The fourth non-tap core interaction in the
collection.
_Avoid_: flick, fling, throw (as gesture names); reserve "launch" for what the Critter does
in response, not the gesture.

**Stir**:
The core gesture of the Soup Pot Toy: a sustained finger moving in circles around the pot,
building up *turns* that cook the soup. Distinct from a **Wipe** (continuous and moving, but
accumulating coverage of a surface) and from a **Swipe** (one quick stroke, resolved on
release) — a Stir accumulates *rotation*. It can't be done wrong: either direction counts,
changing direction mid-circle still counts, a messy or wobbly circle still counts, and a
back-and-forth wiggle around the pot is a Stir too. Progress only ever goes up: lifting the
finger keeps every turn already made, and nothing cools or drains back. The fifth non-tap
core interaction in the collection.
_Avoid_: spin, whisk, swirl (as gesture names); reserve "turn" for the unit a Stir builds
up, not the gesture.

**Pull**:
The core gesture of the Pond Leap Toy: press a **Critter**, pull it back like a slingshot, and
let go, and it springs off to the next place it can land. The Critter stretches straight back
from where it is going, whichever way the finger moves, so the pull loads the spring but never
aims it. Distinct from a **Swipe** (the Critter goes the way the finger went, launched by speed;
a Pull is released from tension) and from a **Drag** (nothing is carried to a target; the
Critter leaps on release). It can't be done wrong: any real Pull, in any direction and of any
length, sends the Critter exactly one step on, and a longer Pull only stretches it more. A tap
or a tiny Pull doesn't leap, and the Critter waits to be pulled again. Progress only goes
forward: a lifted, cancelled or lost pointer before release cancels the Pull and leaves the
Critter where it is. The sixth non-tap core interaction in the collection.
_Avoid_: sling, fling, flick (as gesture names); reserve "leap" for what the Critter does in
response, not the gesture.

**Trace**:
The core gesture of the Seal Trace Toy: the finger draws a line across the scene, and when it
lets go, a **Critter** follows that line on its own, gathering what lies along it. The finger
draws the route and never carries the Critter, and the whole path matters, not just its
direction or speed. Distinct from a **Drag** (nothing is attached to the finger) and from a
**Swipe** (a Swipe is one quick stroke that launches; a Trace is a route followed afterwards).
It can't be done wrong: the line is smoothed and capped in length, any real Trace of any shape
moves the Critter, and the Critter always follows the line it was given, never turning off it
on its own. A line that passes near nothing is just a swim: nothing is lost, tries are
unlimited, and the Critter waits to be traced again. A tap or a tiny Trace does nothing, and the Critter
waits to be traced again. A new Trace is ignored while the Critter is still following the last
one, and nothing gathered is ever undone. The seventh non-tap core interaction in the collection.
_Avoid_: draw, scribble, path (as gesture names); reserve "swim" for what the seal does in
response, not the gesture.

**Spread**:
The core gesture of the Hedgehog Spread Toy: two fingers pressed on a **Critter** and moved
apart, which slowly uncurls it. It is the collection's first two-finger gesture. Progress is how
far the two fingers have grown apart, in widths of the Critter, and it only ever goes up: moving
the fingers together, lifting them or losing a pointer keeps every bit of uncurling already
done. Any pair of fingers counts, in any direction, and a third finger is ignored. There is a
one-finger fallback: one finger held on the Critter uncurls it about 2.5 times slower, so a child
who uses one finger still gets there. Distinct from a **Pull** (one finger, released from
tension) and a **Hold** (stationary and one finger, filling by duration). The eighth non-tap
core interaction in the collection.
_Avoid_: pinch, zoom, stretch (as gesture names); reserve "uncurl" for what the Critter does in
response, not the gesture.

**Twist**:
The core gesture of the Wind-up Mouse Toy: two fingers pressed on the key on a **Critter**'s back
and turned around each other, like turning a key or a jar lid, which winds it up. Progress is
how far the line between the two fingers has turned, in full turns, and it only ever goes up.
Distinct from a **Spread** (how far apart the fingers are doesn't matter, only their angle) and
from a **Stir** (the fingers turn around each other on the key, not one finger circling a pot).
It can't be done wrong: either direction counts, a wobbly or partial turn still counts, and
turning back, lifting the fingers or losing a pointer keeps every bit of winding already done,
so the key never unwinds. A third finger is ignored. There is a one-finger fallback: one finger
held on the key and moved around it winds about 2.5 times slower, so a child who uses one
finger still gets there. The ninth non-tap core interaction in the collection.
_Avoid_: rotate, crank, wind (as a gesture name); reserve "turn" for the unit a Twist builds up.

**Outro**:
A Toy's choreographed end-beat after its Goal is met — the Toy keeps rendering its
world during the Shell's celebration overlay (confetti, sound) and plays a brief
Toy-specific animation (e.g. Sheep lining up and jumping). Optional — a Toy that
doesn't react to goal-met just renders its final frame underneath the overlay.
See the ADR-0001 amendment for the layered-concurrent rule.
_Avoid_: end animation, finale, outro animation (redundant)

**Home theme**:
The parent-chosen look of the home screen: Light, Dark, or System (follows the device),
set from the theme pill on Home. It colours Home and the device status bar while Home
shows, and nothing inside a **Toy**: every Toy, and the Completion, look the same in every theme.
_Avoid_: dark mode, app theme (both suggest it reaches the Toys)

**Draft Toy**:
A Toy that is in the collection but not yet live: it has a **Card** only in a **Preview
Deployment**, marked as a draft, and in production it has no Card and can't be opened.
A new Toy starts as a Draft Toy so the owner can play it before it ships; the ticket that
makes it live removes the draft mark.
_Avoid_: hidden Toy, beta, WIP

**Preview Deployment**:
The temporary build of the site made for one pull request, where Draft Toys are playable.
Production is the live site the child uses.
_Avoid_: bare "Preview" for this; "preview" alone stays the small scene drawn on a **Card**

**Code-generated assets**:
Project-wide stance that all visuals are code-drawn SVG and all sound is synthesized at
runtime (Web Audio / Tone.js) — there are no binary assets. See
[[0002-no-binary-assets-everything-code-generated]].

## Relationships

- The **home screen** shows one **Card** per **Toy**
- A **Toy** contains exactly one **Goal**
- Achieving a **Goal** triggers the Toy's **Outro** and the Shell's **Completion**
  overlay simultaneously; the Toy stays mounted through both
- **Completion** is always a success state — there is no failure path
- In production the home screen shows a **Card** for every **Toy** except a **Draft Toy**;
  a **Preview Deployment** shows them all
- The **Shell** wraps every **Toy**; a Toy signals the Shell only via **onComplete**
- A **Toy** is always exitable mid-play via an always-visible Home control — no gate, no
  confirmation; abandoning is non-destructive (re-entry is free)

## Example dialogue

> **Dev:** "What happens when the 15–30s is up but the kid hasn't finished?"
> **Parent:** "There's no 'up'. It ends when they've tapped all the sheep — that's the Goal.
> We size the Goal so that takes about half a minute. The timer never cuts them off."

## Flagged ambiguities

- "end screen" was used loosely — clarified that **Completion** is a *success* celebration,
  not a fail/timeout state. The word "timeout" is retired for this concept.
- **Critter** originally read "a *tappable* character… tapping is the core interaction" —
  broadened during the Muddy Puddle grill to be interaction-agnostic, since that Toy's core
  interaction is a **Wipe**, not a tap. The Critter is the character; the gesture is per-Toy.
- "Preview" meant two things: the small scene on a **Card** and Vercel's per-PR build. The
  build is a **Preview Deployment**; bare "preview" keeps the Card meaning.
