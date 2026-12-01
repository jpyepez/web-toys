import { useMemo } from 'react';
import { blob, closedPath, polygonPath, type Pt } from '../../shell/art/geometry';
import { disorder } from '../../shell/art/house';
import { stream } from '../../shell/art/rng';
import { palette } from './palette';

/**
 * Seal Trace's Critters, placeholder art: a seal seen from the side and a small
 * fish, each in a 100x100 box. A filled ink shape one step larger sits behind
 * each form, so the contour is a fill and never a stroke. The critter lab pass
 * comes later.
 */

export const SEAL_FOOT_FRACTION = 0.84;
const SEED = 9137;
const CONTOUR = 2.4;

function sealGeometry() {
  const rnd = stream(SEED, 'seal');
  const body = blob(44, 66, 34, 19, disorder.blobAmp, rnd, 20);
  const head = blob(72, 50, 15, 13.5, disorder.blobAmp, rnd, 16);
  const belly = blob(48, 74, 24, 9, disorder.blobAmp, rnd, 16);
  const flipper = blob(40, 80, 12, 5, 0.05, rnd, 12);
  const grown = (cx: number, cy: number, rx: number, ry: number) => blob(cx, cy, rx + CONTOUR, ry + CONTOUR, 0, stream(SEED, 'x'), 20).d;
  const tail: Pt[] = [
    [14, 66],
    [1, 56],
    [4, 70],
    [0, 82],
    [15, 76],
  ];
  return {
    body,
    head,
    belly,
    flipper,
    tail: polygonPath(tail),
    bodyInk: grown(44, 66, 34, 19),
    headInk: grown(72, 50, 15, 13.5),
    snout: blob(83, 55, 6, 4.5, 0.04, rnd, 12).d,
  };
}

export function SealFigure() {
  const g = useMemo(sealGeometry, []);
  return (
    <g data-seal-figure="">
      <path d={g.tail} fill={palette.sealShade} />
      <path d={g.bodyInk} fill={palette.contour} />
      <path d={g.headInk} fill={palette.contour} />
      <path d={g.body.d} fill={palette.sealBody} />
      <path d={g.belly.d} fill={palette.sealBelly} />
      <path d={g.flipper.d} fill={palette.sealShade} />
      <path d={g.head.d} fill={palette.sealBody} />
      <path d={g.snout} fill={palette.sealBelly} />
      <circle cx={86} cy={52.5} r={2} fill={palette.contour} />
      <circle cx={75} cy={46} r={3} fill={palette.sealEye} />
      <circle cx={76} cy={45} r={1} fill={palette.sealEyeShine} />
      <circle cx={70} cy={55} r={3} fill={palette.sealCheek} />
    </g>
  );
}

function fishGeometry() {
  const rnd = stream(SEED, 'fish');
  const body = blob(44, 50, 30, 17, disorder.blobAmp, rnd, 18);
  const tail: Pt[] = [
    [70, 50],
    [92, 33],
    [88, 50],
    [92, 67],
  ];
  const tailInk: Pt[] = tail.map(([x, y]) => [x + (x > 80 ? 3 : 0), y + (y < 50 ? -2.5 : y > 50 ? 2.5 : 0)] as Pt);
  return {
    body,
    bodyInk: blob(44, 50, 30 + CONTOUR, 17 + CONTOUR, 0, stream(SEED, 'y'), 18).d,
    tail: polygonPath(tail),
    tailInk: polygonPath(tailInk),
    belly: blob(42, 58, 20, 6, 0.04, rnd, 14).d,
    fin: closedPath([
      [38, 36],
      [48, 24],
      [54, 36],
    ]),
  };
}

export function FishFigure({ index = 0 }: { index?: number }) {
  const g = useMemo(fishGeometry, []);
  const body = palette.fish[index % palette.fish.length];
  return (
    <g data-fish-figure="">
      <path d={g.tailInk} fill={palette.contour} />
      <path d={g.bodyInk} fill={palette.contour} />
      <path d={g.tail} fill={body} />
      <path d={g.fin} fill={body} />
      <path d={g.body.d} fill={body} />
      <path d={g.belly} fill={palette.fishBelly} />
      <circle cx={26} cy={46} r={3.4} fill={palette.sealEye} />
      <circle cx={27} cy={45} r={1.1} fill={palette.sealEyeShine} />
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
