import { memo, useId } from 'react';
import { blob, closedPath, contourRing, grownContour, quadPts, taperedOutline, type Pt } from '../../shell/art/geometry';
import { disorder, line as houseLine } from '../../shell/art/house';
import { stream } from '../../shell/art/rng';
import { FEET_Y, KEY_AT, KEY_LOBE_OFFSET, KEY_LOBE_R, KEY_REST_DEG, MOUSE_BOX, SPRING_AT } from './anchors';
import { palette } from './palette';
import { MOUSE_CONTOUR } from './shelf-scene';

/**
 * Wind-up Mouse's Critter in the house style: a tin mouse on wheels, side-on and
 * facing right in a 200 x 150 box. Code-drawn SVG (ADR-0002, primitives only).
 *
 *  - **The key is the thing to grab.** Two big looped lobes in red, on a pale
 *    painted saddle, so it is the strongest contrast in the picture at every angle.
 *    At rest one loop stands up off the back, which is what makes the outline read
 *    as a wind-up mouse.
 *  - **The turn reads with fingers on it.** The lobes are under the fingers, so a
 *    pale pip beside the hub shows the angle between them, and the tail is a spiral
 *    spring that turns with the key, well clear of the hand.
 *  - **Drawn once, moved by transform.** Every path is built a single time from
 *    seeded streams; winding only rotates the key and spring and scales the cheek,
 *    so nothing shimmers under a moving finger.
 *  - **Light from above, never from one side.** The mouse is mirrored on one leg of
 *    its scamper, so the only shade is on its underside.
 *
 * Structural parts keep `data-part` (key, spring, cheek) so tests address them
 * without coupling to which primitive draws each one.
 */

const SEED = 7717;
const C: number = MOUSE_CONTOUR;
const FEATURE = C * houseLine.featureRatio;
const AMP = disorder.blobAmp;

/** The body: one egg of tin, blunt behind and drawn out to the nose. Clockwise from the nose. */
const BODY: Pt[] = [
  [189, 91], [184, 103], [167, 114], [141, 122], [106, 126], [73, 125], [48, 117], [35, 99],
  [33, 77], [44, 55], [64, 41], [91, 35], [119, 38], [142, 49], [161, 66], [178, 81],
];
const WHEELS = [{ x: 74, r: 14 }, { x: 142, r: 13.2 }];
/** Where the cheek puffs from. */
const PUFF = { x: 163, y: 99 };

const ring = (pts: readonly Pt[], name: string, width = C) =>
  contourRing(pts, width, houseLine.taper, houseLine.wobble, stream(SEED, `ink-${name}`));

const drawn = (() => {
  const rnd = stream(SEED, 'mouse');
  const form = (name: string, x: number, y: number, rx: number, ry = rx, width = C) => {
    const b = blob(x, y, rx, ry, AMP, rnd, 24);
    return { d: b.d, ink: ring(b.pts, name, width) };
  };

  // The spiral tail spring: two and a bit turns, wound out from its middle.
  const spiral: Pt[] = Array.from({ length: 60 }, (_, i) => {
    const t = i / 59;
    const a = t * Math.PI * 4.4;
    const r = 1 + 13.5 * t;
    return [SPRING_AT.x + Math.cos(a) * r, SPRING_AT.y + Math.sin(a) * r];
  });
  const tail = quadPts([46, 106], [4, 100], [SPRING_AT.x, SPRING_AT.y], 14);

  // The key, laid along its rest direction. Each lobe is a loop: an outline with a hole in it.
  const rest = (KEY_REST_DEG * Math.PI) / 180;
  const at = (along: number, across: number): Pt => [
    KEY_AT.x + Math.cos(rest) * along - Math.sin(rest) * across,
    KEY_AT.y + Math.sin(rest) * along + Math.cos(rest) * across,
  ];
  const lobes = [-1, 1].map((side) => {
    const [x, y] = at(side * KEY_LOBE_OFFSET, 0);
    const [hx, hy] = at(side * (KEY_LOBE_OFFSET + 2), 0);
    const outer = blob(x, y, KEY_LOBE_R, KEY_LOBE_R, AMP, rnd, 24);
    const hole = blob(hx, hy, 8.5, 8.5, AMP, rnd, 16);
    const lip = blob(hx, hy, 6.6, 6.6, AMP, rnd, 16);
    return {
      d: `${outer.d} ${hole.d}`,
      ink: `${grownContour(outer.pts, C / 2, houseLine.taper, houseLine.wobble, stream(SEED, `ink-lobe-${side}`))} ${lip.d}`,
    };
  });
  const hub = blob(KEY_AT.x, KEY_AT.y, 11, 11, AMP, rnd, 18);
  const [px, py] = at(0, -14);

  const lift = (pts: readonly Pt[], dy: number) => pts.map(([x, y]) => [x, y - dy] as Pt);
  const saddle = blob(KEY_AT.x, 74, 43, 29, AMP, rnd, 30);

  return {
    shadow: blob(108, FEET_Y + 1, 80, 5, 0.04, rnd, 24).d,
    spiral: taperedOutline(spiral, 3.6, 0.6),
    spiralInk: taperedOutline(spiral, 6.2, 0.6),
    tail: taperedOutline(tail, 6, 0.2),
    tailInk: taperedOutline(tail, 6 + C, 0.2),
    body: closedPath(BODY),
    bodyInk: ring(BODY, 'body'),
    underside: `${closedPath(BODY)} ${closedPath(lift(BODY, 9))}`,
    saddle: saddle.d,
    saddleInk: ring(saddle.pts, 'saddle', FEATURE),
    puff: form('puff', PUFF.x, PUFF.y, 12, 12, C * 0.6),
    farEar: form('far-ear', 168, 40, 17, 18),
    ear: form('ear', 142, 39, 23, 24),
    earInner: blob(143.5, 41.5, 14, 15, AMP, rnd, 18).d,
    nose: form('nose', 189, 90, 6, 5.4, C * 0.8),
    wheels: WHEELS.map((w, i) => ({
      ...form(`wheel-${i}`, w.x, FEET_Y - w.r - C / 2, w.r),
      hub: blob(w.x, FEET_Y - w.r - C / 2, w.r * 0.42, w.r * 0.42, AMP, rnd, 14).d,
    })),
    mouth: taperedOutline(quadPts([165, 102], [172, 109], [179, 101], 8), FEATURE * 1.1, 0.5),
    whiskers: [
      taperedOutline(quadPts([187, 98], [193, 102], [199, 102], 8), FEATURE * 0.8, 0.3),
      taperedOutline(quadPts([184, 103], [189, 109], [195, 111], 8), FEATURE * 0.8, 0.3),
    ],
    lobes,
    hub: { d: hub.d, ink: grownContour(hub.pts, C / 2, houseLine.taper, houseLine.wobble, stream(SEED, 'ink-hub')) },
    pip: form('pip', px, py, 4.6, 4.6, FEATURE),
  };
})();

type Props = {
  /** How far the key and the tail spring are turned, in degrees. */
  windDeg?: number;
  /** Winding progress, 0 to 1: the cheeks puff out as it goes up. */
  progress?: number;
  /** The key and spring turn with a slow ease (the spin-down in the Outro) rather than with the fingers. */
  easeTurn?: boolean;
};

const turn = (deg: number, at: { x: number; y: number }, ease: boolean): React.CSSProperties => ({
  transform: `rotate(${deg}deg)`,
  transformOrigin: `${at.x}px ${at.y}px`,
  transition: ease ? 'transform 1400ms cubic-bezier(0.2, 0.7, 0.3, 1)' : undefined,
});

/** The parts that never change while winding: everything under the key but the cheek. */
const Tin = memo(function Tin({ clip }: { clip: string }) {
  const { tin, tinShade, contour, ear, saddle } = palette;
  return (
    <>
      <path d={drawn.farEar.ink} fill={contour} fillRule="evenodd" />
      <path d={drawn.farEar.d} fill={tinShade} />
      <path d={drawn.bodyInk} fill={contour} fillRule="evenodd" />
      <path data-part="body" d={drawn.body} fill={tin} />
      <g clipPath={`url(#${clip})`}>
        <path d={drawn.underside} fill={tinShade} fillRule="evenodd" />
        <path data-part="saddle" d={drawn.saddle} fill={saddle} />
        <path d={drawn.saddleInk} fill={contour} fillRule="evenodd" />
      </g>
      <path d={drawn.ear.ink} fill={contour} fillRule="evenodd" />
      <path data-part="ear" d={drawn.ear.d} fill={tin} />
      <path d={drawn.earInner} fill={ear} />
      {drawn.wheels.map((w, i) => (
        <g key={i} data-part="wheel">
          <path d={w.ink} fill={contour} fillRule="evenodd" />
          <path d={w.d} fill={tinShade} />
          <path d={w.hub} fill={saddle} />
        </g>
      ))}
    </>
  );
});

/** The mouse as a group of shapes, so the Card and the lab can place it in their own frames. */
export function MouseFigure({ windDeg = 0, progress = 0, easeTurn = false }: Props) {
  const clip = useId().replace(/:/g, '');
  const p = Math.min(1, Math.max(0, progress));
  const { tin, contour, key, cheek, eye, eyeShine, paper, ear, woodShade } = palette;
  const puff = `translate(${PUFF.x} ${PUFF.y}) scale(${1 + 0.7 * p}) translate(${-PUFF.x} ${-PUFF.y})`;
  return (
    <g data-mouse-figure="">
      <defs>
        <clipPath id={clip}>
          <path d={drawn.body} />
        </clipPath>
      </defs>
      <path data-part="shadow" d={drawn.shadow} fill={woodShade} />
      <path d={drawn.tailInk} fill={contour} />
      <path d={drawn.tail} fill={tin} />
      <g data-part="spring" style={turn(windDeg, SPRING_AT, easeTurn)}>
        <path d={drawn.spiralInk} fill={contour} />
        <path d={drawn.spiral} fill={ear} />
      </g>

      {/* the cheek's bulge: its contour goes behind the body and its fill in front, so the two are one outline */}
      <path d={drawn.puff.ink} fill={contour} fillRule="evenodd" transform={puff} />
      <Tin clip={clip} />
      <path d={drawn.puff.d} fill={tin} transform={puff} />

      {/* face */}
      <circle data-part="cheek" cx={PUFF.x - 11} cy={PUFF.y - 4} r={6 + 5 * p} fill={cheek} />
      <path d={drawn.mouth} fill={contour} />
      {drawn.whiskers.map((d, i) => (
        <path key={i} d={d} fill={contour} />
      ))}
      <path d={drawn.nose.ink} fill={contour} fillRule="evenodd" />
      <path d={drawn.nose.d} fill={ear} />
      <circle data-part="eye" cx={163} cy={80} r={5.2 + 0.8 * p} fill={eye} />
      <circle cx={164.8} cy={77.8} r={1.8} fill={eyeShine} />

      {/* the key, in front of everything */}
      <g data-part="key" style={turn(windDeg, KEY_AT, easeTurn)}>
        {drawn.lobes.map((l, i) => (
          <path key={i} d={l.ink} fill={contour} fillRule="evenodd" />
        ))}
        <path d={drawn.hub.ink} fill={contour} />
        {drawn.lobes.map((l, i) => (
          <path key={i} data-part="lobe" d={l.d} fill={key} fillRule="evenodd" />
        ))}
        <path d={drawn.hub.d} fill={key} />
        <path d={drawn.pip.ink} fill={contour} fillRule="evenodd" />
        <path data-part="pip" d={drawn.pip.d} fill={paper} />
      </g>
    </g>
  );
}

/** The mouse in its own SVG, for the live Toy. */
export function MouseDrawing(props: Props) {
  return (
    <svg
      viewBox={`0 0 ${MOUSE_BOX.w} ${MOUSE_BOX.h}`}
      width="100%"
      height="100%"
      aria-hidden="true"
      style={{ display: 'block', overflow: 'visible', pointerEvents: 'none' }}
    >
      <MouseFigure {...props} />
    </svg>
  );
}
