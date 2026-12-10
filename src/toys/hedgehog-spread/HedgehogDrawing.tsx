import { useId } from 'react';
import { blob, closedPath, grownContour, quadPts, taperedOutline, type Pt } from '../../shell/art/geometry';
import { line as houseLine } from '../../shell/art/house';
import { jitter, stream } from '../../shell/art/rng';
import { FEET_AT, stageOf } from './spread';
import { palette } from './palette';
import { FOOT_Y, VB } from './anchors';

/**
 * Hedgehog Spread's Critter in the house style: a hedgehog seen side-on in a
 * 100x100 box, facing right, drawn as ONE PURE FUNCTION of its uncurl progress
 * (0 curled, 1 open). Code-drawn SVG (ADR-0002, primitives only); `HedgehogSpread`
 * owns the progress and passes it in.
 *
 *  - **A ball, then a hedgehog.** Curled, it is a round ball of spines resting on
 *    the ground, spiny all the way round. As it opens the ball settles into a
 *    spiny dome over a soft underside, the snout comes out at the front, then the
 *    feet, then the eye opens and it smiles. The spines are what make the ball a
 *    hedgehog and not a stone, so the ball keeps them everywhere but where it
 *    touches the ground.
 *  - **Fixed point counts, re-seeded every call.** The drawing is redrawn on every
 *    pointer move while a child spreads it. Each sample keeps its index and its
 *    jitter for every progress value, so the outline morphs and never shimmers.
 *  - **One contour, a filled ring of varying width**, grown outward because the
 *    spiny outline is sharp and concave (`grownContour`, never `contourRing`).
 *  - **Light from above, never from one side.** Some hedgehogs are mirrored to face
 *    left, so a side-lit shade would flip with them. The only shade is on the
 *    UNDERSIDE of the spines, which mirroring leaves where it is.
 *  - **Inside the box.** Every part stays inside 0..100 at every progress (asserted
 *    in `hedgehog-drawing.test.tsx`): the layout keeps the boxes apart and on the
 *    ground, and a snout poking past its box would quietly break that.
 *
 * Structural parts keep `data-part` (nose, feet, eye, face) so tests address them
 * without coupling to which primitive draws each one.
 */

export { APPLE_AT, APPLE_SIZE, BALL_CENTRE, FOOT_FRACTION, FOOT_Y, VB } from './anchors';

const SEED = 6113;
const C: number = houseLine.contour;
const FEATURE = C * houseLine.featureRatio;
/** Samples round the spine outline: an even number, alternating spine root and spine tip. */
const N = 64;
/** How far a spine tip stands out from the body, in box units. */
const SPINE = 5.2;
/** The number of short bristle marks drawn inside the spines. */
const BRISTLES = 9;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Ease in and out, so the morph starts and settles gently. */
const ease = (t: number) => t * t * (3 - 2 * t);

/**
 * The body's shape at this progress: an ellipse with separate top and bottom
 * radii. Curled it is a circle sitting on the feet line; open it is a dome, tall
 * on top and nearly flat underneath, set a little back so the snout has room.
 */
function bodyAt(t: number) {
  const rx = mix(26, 34, t);
  const top = mix(26, 27, t);
  const bottom = mix(26, 7, t);
  const cx = mix(50, 45, t);
  const cy = FOOT_Y - bottom - mix(0, 3, t);
  return { rx, top, bottom, cx, cy };
}

/** How spiny the outline is at angle `a` (0 = right, π/2 = down): none where it meets the ground, and none underneath once open. */
function spineWeight(a: number, t: number): number {
  const down = Math.sin(a); // 1 at the bottom, -1 at the top
  const ball = 1 - clamp01((down - 0.82) / 0.14); // the ball: spiny but for its contact patch
  const dome = 1 - clamp01((down + 0.05) / 0.25); // the dome: spiny on top only
  return mix(ball, dome, t);
}

function geometry(progress: number) {
  const t = ease(clamp01(progress));
  const rnd = stream(SEED, 'hedgehog');
  const b = bodyAt(t);
  const at = (a: number, k: number): Pt => [b.cx + Math.cos(a) * b.rx * k, b.cy + Math.sin(a) * (Math.sin(a) > 0 ? b.bottom : b.top) * k];

  // The spine outline: N samples by increasing angle (the winding `grownContour`
  // grows outward from), alternating a root on the body and a tip standing out
  // along the normal. Each sample's jitter is drawn in index order, every call.
  const spines: Pt[] = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const [x, y] = at(a, 1);
    const tipJ = jitter(rnd, 0.9);
    const rootJ = jitter(rnd, 0.35);
    // the outward normal of the ellipse at this angle
    const nx = Math.cos(a) / b.rx;
    const ny = Math.sin(a) / (Math.sin(a) > 0 ? b.bottom : b.top);
    const nl = Math.hypot(nx, ny) || 1;
    // spines sweep back, toward the tail (left), as a hedgehog's lie
    const sweep = -0.45;
    const lift = i % 2 === 1 ? (SPINE + tipJ) * spineWeight(a, t) : rootJ;
    const dx = nx / nl + sweep * (ny / nl) * (i % 2);
    const dy = ny / nl - sweep * (nx / nl) * (i % 2);
    const dl = Math.hypot(dx, dy) || 1;
    spines.push([x + (dx / dl) * lift, y + (dy / dl) * lift]);
  }

  // The snout: a soft cone coming out from under the front of the spines. Its size
  // follows the progress up to the feet stage; at zero it is tucked inside.
  const grow = clamp01(progress / 0.65);
  const headR = mix(5.5, 14, ease(grow));
  const hx = b.cx + b.rx * mix(0.72, 0.8, ease(grow));
  const hy = b.cy + mix(b.bottom * 0.62, -3, ease(grow));
  const tip: Pt = [hx + headR * mix(1.2, 1.55, ease(grow)), hy + headR * 0.32];
  const head: Pt[] = [];
  for (let k = 0; k < 20; k++) {
    const a = (k / 20) * Math.PI * 2;
    // a teardrop: round at the back, drawn out to the nose at the front
    const pull = Math.max(0, Math.cos(a)) ** 2;
    const x = hx + Math.cos(a) * headR + pull * (tip[0] - hx - headR);
    const y = hy + Math.sin(a) * headR * (1 - 0.35 * pull) + pull * (tip[1] - hy) * 0.9;
    head.push([x + jitter(rnd, 0.2), y + jitter(rnd, 0.2)]);
  }
  const ear = blob(hx - headR * 0.25, hy - headR * 0.82, headR * 0.3, headR * 0.26, 0.04, rnd, 10);

  // The feet: two short paws under the body, growing out after the nose.
  const footGrow = clamp01((progress - FEET_AT) / 0.35);
  const feet = [-1, 1].map((side) => {
    const fx = b.cx + side * b.rx * 0.42 + 4;
    return blob(fx, FOOT_Y - 2.4 * footGrow, 4.8 * mix(0.5, 1, footGrow), 3 * mix(0.5, 1, footGrow), 0.05, rnd, 12);
  });

  // Bristles: short marks inside the spines, laid along them, swept back. Placed on
  // the body in its own shape, so they ride the morph.
  const bristles = Array.from({ length: BRISTLES }, (_, k) => {
    const a = Math.PI * (1.08 + (0.84 * (k + 0.5)) / BRISTLES) + jitter(rnd, 0.06);
    const [x0, y0] = at(a, 0.58 + 0.1 * (k % 3));
    const [x1, y1] = at(a - 0.16, 0.86);
    return taperedOutline(quadPts([x0, y0], [(x0 + x1) / 2 - 1, (y0 + y1) / 2], [x1, y1], 6), houseLine.detail * 1.3, 0.35);
  });

  const grown = (pts: Pt[], name: string, width = C) => grownContour(pts, width, houseLine.taper, houseLine.wobble, stream(SEED, `ink-${name}`));
  return {
    t,
    b,
    spines: closedPath(spines),
    // a little under the cast contour: grown out at every spine tip, a full one reads as a second set of spines
    spinesInk: grown(spines, 'spines', C * 0.8),
    // the underside: the spines minus a smooth body-shaped cutter lifted toward the
    // light and grown past the spine tips, which leaves a crescent along the bottom
    // (clipped to the spines, so it ends on their own outline)
    underside: `${closedPath(spines)} ${closedPath(
      Array.from({ length: 40 }, (_, k): Pt => {
        const a = (k / 40) * Math.PI * 2;
        const lift = mix(7, 4, t);
        const r = Math.sin(a) > 0 ? b.bottom : b.top;
        return [b.cx + Math.cos(a) * (b.rx + SPINE + 2), b.cy - lift + Math.sin(a) * (r + (Math.sin(a) > 0 ? 0 : SPINE + 2))];
      }),
    )}`,
    head: closedPath(head),
    headInk: grown(head, 'head', C * 0.9),
    ear: ear.d,
    earInk: grownContour(ear.pts, FEATURE, houseLine.taper, houseLine.wobble, stream(SEED, 'ink-ear')),
    headR,
    hx,
    hy,
    tip,
    feet: feet.map((f, i) => ({ d: f.d, ink: grown(f.pts, `foot-${i}`, C * 0.8) })),
    footGrow,
    bristles,
  };
}

export function HedgehogFigure({ progress }: { progress: number }) {
  const clip = useId();
  const stage = stageOf(progress);
  const g = geometry(progress);
  const open = stage === 'open';
  const nose = stage !== 'curled';
  const feet = stage === 'feet' || open;
  // the eye sits on the snout, a little behind and above the nose
  const eye: Pt = [g.hx + g.headR * 0.35, g.hy - g.headR * 0.28];
  return (
    <g data-hedgehog-figure="" data-stage={stage}>
      <defs>
        <clipPath id={clip}>
          <path d={g.spines} />
        </clipPath>
      </defs>
      {feet && (
        <g data-part="feet">
          {g.feet.map((f, i) => (
            <g key={i}>
              <path d={f.ink} fill={palette.contour} />
              <path d={f.d} fill={palette.snout} />
            </g>
          ))}
        </g>
      )}
      <path data-part="spines-ink" d={g.spinesInk} fill={palette.contour} />
      <path d={g.spines} fill={palette.spines} />
      <g clipPath={`url(#${clip})`}>
        {/* the soft underside the spines lie over, then the shade under the spines */}
        <path d={g.underside} fill={palette.spinesShade} fillRule="evenodd" />
        {g.bristles.map((d, i) => (
          <path key={i} d={d} fill={palette.spineTip} />
        ))}
      </g>
      {nose && (
        <g data-part="nose">
          <path d={g.headInk} fill={palette.contour} />
          <path d={g.earInk} fill={palette.contour} />
          <path d={g.ear} fill={palette.snout} />
          <path d={g.head} fill={palette.snout} />
          <path d={blob(g.tip[0] - 0.6, g.tip[1] - 0.4, 1.4 + 1.4 * g.t, 1.2 + 1.1 * g.t, 0.05, stream(SEED, 'nose'), 10).d} fill={palette.contour} />
        </g>
      )}
      {feet && (
        <circle data-part="eye" cx={eye[0]} cy={eye[1]} r={1.6 + 0.9 * g.t} fill={palette.eye} />
      )}
      {open && (
        <g data-part="face">
          <circle cx={eye[0] - 0.6} cy={eye[1] - 0.7} r={0.8} fill={palette.eyeShine} />
          <path d={taperedOutline(quadPts([g.hx + g.headR * 0.45, g.hy + g.headR * 0.42], [g.hx + g.headR * 0.85, g.hy + g.headR * 0.72], [g.hx + g.headR * 1.2, g.hy + g.headR * 0.45], 8), FEATURE, 0.5)} fill={palette.contour} />
          <circle cx={g.hx + g.headR * 0.35} cy={g.hy + g.headR * 0.22} r={g.headR * 0.22} fill={palette.cheek} />
        </g>
      )}
    </g>
  );
}

/** The hedgehog in its own square SVG, for the live Toy. */
export function HedgehogDrawing({ progress }: { progress: number }) {
  return (
    <svg viewBox={`0 0 ${VB} ${VB}`} width="100%" height="100%" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
      <HedgehogFigure progress={progress} />
    </svg>
  );
}

/** The apple stuck on a hedgehog's spines, in the Outro: a round fruit with a stem and a leaf. A 24x24 figure. */
export function Apple() {
  const rnd = stream(SEED, 'apple');
  const fruit = blob(12, 13.5, 8.6, 8, 0.04, rnd, 18);
  const leaf = taperedOutline(quadPts([12.6, 5.6], [16, 2.4], [19.6, 3.6], 8), 3.4, 0.5);
  return (
    <svg data-apple="" viewBox="0 0 24 24" aria-hidden="true" style={{ display: 'block', overflow: 'visible', width: '100%', height: '100%' }}>
      <path d={taperedOutline(quadPts([11.8, 7], [11.6, 4], [12.8, 1.8], 6), 2, 0.4)} fill={palette.stem} />
      <path d={leaf} fill={palette.appleLeaf} />
      <path d={grownContour(fruit.pts, 1.1, houseLine.taper, houseLine.wobble, stream(SEED, 'apple-ink'))} fill={palette.contour} />
      <path d={fruit.d} fill={palette.apple} />
      <path d={blob(14.5, 16.5, 5, 4, 0.05, rnd, 12).d} fill={palette.appleShade} />
      <path d={blob(8.8, 10.2, 1.8, 1.4, 0.05, rnd, 10).d} fill={palette.paper} />
    </svg>
  );
}
