import { useId, useMemo } from 'react';
import { blob, closedPath, contourRing, grownContour, quadPts, taperedOutline, type Pt } from '../../shell/art/geometry';
import { disorder, line as houseLine } from '../../shell/art/house';
import { jitter, stream } from '../../shell/art/rng';
import { palette } from './palette';

/**
 * Seal Trace's Critters in the house style: a seal and a fish, each seen side-on in a
 * 100x100 box, on a sea the camera looks down on (the Pond Leap convention: the scene
 * is seen from above, a Critter shows its side and its face). Code-drawn SVG
 * (ADR-0002, primitives only); their looks are a PURE FUNCTION of props, and
 * `SealTrace` owns everything that moves them.
 *
 *  - **One contour, a filled ring of varying width**, heavier underneath. The seal's
 *    silhouette is one outline (body, neck and head together), grown outward because
 *    the neck is concave; the flippers are grown separately and sit behind it.
 *  - **Subdivided, not stacked.** The belly, chest and underside shade are clipped to
 *    the body, so they end on its own contour.
 *  - **Light comes from above, never from one side.** The seal is mirrored when it swims
 *    left and tilted up to 75° along its heading, so a side-lit shade would flip with
 *    it. The only shade is on the UNDERSIDE, which mirroring leaves where it is.
 *  - **Read by outline.** Fill them solid black and the seal is still a seal (a raised
 *    head with a snout, a long body, a forked tail) and the fish a fish.
 *
 * The seal's belly rests at y 84 (`SEAL_FOOT_FRACTION`): the anchor `SealTrace` puts on
 * the ice and turns the seal about.
 */

export const SEAL_FOOT_FRACTION = 0.84;
const SEED = 9137;
const C: number = houseLine.contour;
const FEATURE = C * houseLine.featureRatio;

/**
 * The seal's outline, clockwise from the root of the tail: a long body lying on its
 * belly with the head raised at the right. Hand-placed points, jittered a little from a
 * seeded stream (the hand, never `Math.random`), smoothed by `closedPath`.
 */
const SEAL_OUTLINE: Pt[] = [
  [17, 63],
  [25, 56.5],
  [35, 51],
  [47, 47.5],
  [57, 45.5],
  [64, 43],
  [67.5, 36],
  [72.5, 29.5],
  [80.5, 26],
  [88.5, 27.5],
  [94, 32.5],
  [97.5, 38.5],
  [95.5, 43.5],
  [90.5, 47],
  [85, 50],
  [81.5, 56],
  [80, 64.5],
  [76, 74.5],
  [68, 81.5],
  [56, 84.5],
  [42, 84.5],
  [30, 82],
  [22, 77],
  [16.5, 71],
  [14.5, 66.5],
];

function sealGeometry() {
  const rnd = stream(SEED, 'seal');
  const outline = SEAL_OUTLINE.map(([x, y]) => [x + jitter(rnd, 0.35), y + jitter(rnd, 0.35)] as Pt);
  const grow = (pts: Pt[], name: string, width: number = C) =>
    grownContour(pts, width, houseLine.taper, houseLine.wobble, stream(SEED, `seal-${name}`));

  // A flipper: a broad paddle, round at the root and fanning out to a soft tip, along
  // `angle` from `root`. A lozenge built from points, never an <ellipse>.
  const paddleAt = (root: Pt, angle: number, len: number, width: number, name: string) => {
    const r = stream(SEED, `seal-${name}`);
    const pts: Pt[] = [];
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      const u = (Math.cos(a) + 1) / 2; // 0 at the root, 1 at the tip
      const half = width * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 1.25))) * Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7;
      const along = u * len;
      pts.push([
        root[0] + Math.cos(angle) * along - Math.sin(angle) * half + jitter(r, 0.25),
        root[1] + Math.sin(angle) * along + Math.cos(angle) * half + jitter(r, 0.25),
      ]);
    }
    return pts;
  };
  // The rear flippers: two fans from the root of the tail, not a matched pair.
  const flippers: Pt[][] = [paddleAt([20, 65], Math.PI * 1.13, 19, 5.2, 'flipper-0'), paddleAt([19, 70], Math.PI * 0.86, 18, 5, 'flipper-1')];
  // The front flipper: a paddle on the near side, swept back and down, over the body.
  const paddle = paddleAt([63, 66], Math.PI * 0.68, 19, 5, 'paddle');

  // The underside: the outline minus a copy nudged up toward the light leaves a
  // crescent along the belly, which mirroring leaves underneath.
  const lifted = outline.map(([x, y]) => [x, y - 5] as Pt);

  // A few spots on the back, a counted handful, each well under 1/8 of the seal.
  const spots = (
    [
      [31, 61, 2.2],
      [40, 55.5, 2.6],
      [49.5, 52, 2.1],
      [58, 50.5, 2.4],
      [45, 61, 1.8],
      [69, 47, 1.7],
    ] as const
  ).map(([x, y, r]) => blob(x, y, r, r * 0.8, 0.06, rnd, 10).d);

  return {
    body: closedPath(outline),
    bodyInk: grow(outline, 'body'),
    underside: `${closedPath(outline)} ${closedPath(lifted)}`,
    chest: blob(83, 54, 6.5, 9, disorder.blobAmp, rnd, 16).d,
    belly: blob(58, 84, 26, 6.5, disorder.blobAmp, rnd, 18).d,
    flippers: flippers.map((f, i) => ({ d: closedPath(f), ink: grow(f, `flipper-${i}`) })),
    paddle: { d: closedPath(paddle), ink: grow(paddle, 'paddle', C * 0.8) },
    spots,
    muzzle: blob(90.5, 41, 6.2, 4.6, 0.04, rnd, 14),
    nose: blob(96, 37.5, 2.5, 1.9, 0.05, rnd, 10).d,
    cheek: blob(84, 44.5, 3.4, 2.2, 0.05, rnd, 12).d,
    mouth: taperedOutline(quadPts([87.5, 46], [90.5, 48.2], [93.5, 45.6], 8), FEATURE, 0.5),
    whiskers: [
      [
        [92, 41],
        [97.5, 38.5],
        [103, 37.5],
      ],
      [
        [92.5, 42.5],
        [98, 42.5],
        [103.5, 43.5],
      ],
      [
        [92, 44],
        [97, 46.5],
        [101.5, 49.5],
      ],
    ].map(([a, b, c]) => taperedOutline(quadPts(a as Pt, b as Pt, c as Pt, 8), houseLine.detail * 0.8, 0.3)),
  };
}

export function SealFigure() {
  const g = useMemo(sealGeometry, []);
  const uid = useId().replace(/:/g, '');
  return (
    <g data-seal-figure="">
      <defs>
        <clipPath id={`seal-body-${uid}`}>
          <path d={g.body} />
        </clipPath>
      </defs>

      {/* behind the body: the rear flippers */}
      {g.flippers.map((f, i) => (
        <g key={i} data-seal-part="flipper">
          <path d={f.ink} fill={palette.contour} />
          <path d={f.d} fill={palette.sealBody} />
        </g>
      ))}

      <path d={g.bodyInk} fill={palette.contour} />
      <path data-seal-part="body" d={g.body} fill={palette.sealBody} />
      <g clipPath={`url(#seal-body-${uid})`}>
        {g.spots.map((d, i) => (
          <path key={i} d={d} fill={palette.sealShade} />
        ))}
        <path data-seal-part="chest" d={g.chest} fill={palette.sealBelly} />
        <path data-seal-part="belly" d={g.belly} fill={palette.sealBelly} />
        <path d={g.underside} fill={palette.sealShade} fillRule="evenodd" opacity={0.55} />
      </g>

      {/* the near front flipper, over the body */}
      <g data-seal-part="paddle">
        <path d={g.paddle.ink} fill={palette.contour} />
        <path d={g.paddle.d} fill={palette.sealBody} />
      </g>

      {/* the face */}
      <path d={g.cheek} fill={palette.sealCheek} opacity={0.8} />
      <path data-seal-part="muzzle" d={g.muzzle.d} fill={palette.sealBelly} />
      {g.whiskers.map((d, i) => (
        <path key={i} data-seal-part="whisker" d={d} fill={palette.contour} />
      ))}
      <path data-seal-part="nose" d={g.nose} fill={palette.sealEye} />
      <path data-seal-part="mouth" d={g.mouth} fill={palette.sealEye} />
      <g data-seal-part="eye">
        <circle cx={81.5} cy={36} r={4.6} fill={palette.sealEye} />
        <circle cx={83.2} cy={34.4} r={1.6} fill={palette.sealEyeShine} />
        <circle cx={80} cy={38} r={0.7} fill={palette.sealEyeShine} />
      </g>
    </g>
  );
}

/**
 * A fish's outline, facing left: a plump body coming to a soft point at the nose and
 * narrowing to the root of the tail.
 */
function fishGeometry() {
  const rnd = stream(SEED, 'fish');
  const body: Pt[] = [];
  for (let k = 0; k < 32; k++) {
    const a = (k / 32) * Math.PI * 2;
    const x = Math.cos(a);
    // fuller toward the head (left), pinched toward the tail (right)
    const ry = 18 * (1 - 0.32 * Math.max(0, x)) * (1 - 0.1 * Math.max(0, -x) ** 3);
    body.push([46 + x * 31 + jitter(rnd, 0.3), 50 + Math.sin(a) * ry + jitter(rnd, 0.3)]);
  }
  const tail: Pt[] = [
    [72, 48],
    [86, 35],
    [93, 34],
    [87.5, 50],
    [93, 66],
    [86, 65],
    [72, 52],
  ];
  const dorsal: Pt[] = [
    [38, 36],
    [46, 25.5],
    [56, 27],
    [60, 37],
  ];
  const lifted = body.map(([x, y]) => [x, y - 4.5] as Pt);
  const fin: Pt[] = [
    [42, 56],
    [49, 60.5],
    [53, 66],
    [46, 64],
  ];
  const grow = (pts: Pt[], name: string, width: number = C) =>
    grownContour(pts, width, houseLine.taper, houseLine.wobble, stream(SEED, `fish-${name}`));
  return {
    body: closedPath(body),
    bodyInk: contourRing(body, C, houseLine.taper, houseLine.wobble, stream(SEED, 'fish-body')),
    tail: { d: closedPath(tail), ink: grow(tail, 'tail') },
    dorsal: { d: closedPath(dorsal), ink: grow(dorsal, 'dorsal') },
    fin: { d: closedPath(fin), ink: grow(fin, 'fin', C * 0.75) },
    belly: blob(44, 62, 22, 7, 0.04, rnd, 16).d,
    underside: `${closedPath(body)} ${closedPath(lifted)}`,
    gill: taperedOutline(quadPts([32, 40], [36.5, 50], [32, 60], 10), FEATURE, 0.5),
    mouth: taperedOutline(quadPts([15.5, 52], [18.5, 54.5], [22, 53], 6), FEATURE * 0.9, 0.5),
  };
}

export function FishFigure({ index = 0 }: { index?: number }) {
  const g = useMemo(fishGeometry, []);
  const uid = useId().replace(/:/g, '');
  const body = palette.fish[index % palette.fish.length];
  const shadeFill = palette.fishShade[index % palette.fishShade.length];
  return (
    <g data-fish-figure="">
      <defs>
        <clipPath id={`fish-body-${uid}`}>
          <path d={g.body} />
        </clipPath>
      </defs>
      <path d={g.tail.ink} fill={palette.contour} />
      <path d={g.tail.d} fill={shadeFill} />
      <path d={g.dorsal.ink} fill={palette.contour} />
      <path d={g.dorsal.d} fill={shadeFill} />
      <path d={g.bodyInk} fill={palette.contour} fillRule="evenodd" />
      <path data-fish-part="body" d={g.body} fill={body} />
      <g clipPath={`url(#fish-body-${uid})`}>
        <path d={g.belly} fill={palette.fishBelly} />
        <path d={g.underside} fill={shadeFill} fillRule="evenodd" opacity={0.5} />
      </g>
      <path d={g.gill} fill={palette.contour} />
      <path d={g.fin.ink} fill={palette.contour} />
      <path d={g.fin.d} fill={shadeFill} />
      <path d={g.mouth} fill={palette.contour} />
      <circle cx={25} cy={45.5} r={4.4} fill={palette.sealEye} />
      <circle cx={26.4} cy={44} r={1.5} fill={palette.sealEyeShine} />
    </g>
  );
}

/** The seal as a standalone SVG, for the Toy. */
export function SealDrawing() {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
      <SealFigure />
    </svg>
  );
}

/** A fish as a standalone SVG, for the Toy. */
export function FishDrawing({ index }: { index: number }) {
  return (
    <svg viewBox="0 0 100 100" width="100%" height="100%" aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
      <FishFigure index={index} />
    </svg>
  );
}
