/**
 * The nursery shelf: the scene generator for Wind-up Mouse, seen from the side.
 *
 * ONE GENERATOR, READ BY THE TOY, THE CARD AND THE LAB. `buildShelf` takes the
 * size of the Toy's root and returns every plate behind the mouse, and the line
 * its wheels stand on.
 *
 * WHERE THE CAMERA IS. At a child's eye level, looking along a wide wooden shelf
 * top at a papered wall. The wood runs from its far edge, just behind the mouse,
 * out past the bottom of the frame, with its boards running toward the viewer.
 * There is no shelf front, bracket or skirting: each is one more stripe across
 * the picture. A window is off to the left: its curtain hangs in from that side
 * and its light falls across the wall.
 *
 * Sorted by shape class, with the MOUSE as the unit. The mouse is huge (a phone is
 * ~1.4 mice wide), so the rival band, 1/8 to 2.5 mice, takes in nearly every prop
 * a toy shelf invites:
 *
 *   | class              | shape                                          | rival? |
 *   | wood               | cropped by the bottom and both sides           | no     |
 *   | cloth              | >= 2.5 mice, cropped by the bottom             | no     |
 *   | curtain            | elongated, cropped by the top and the left     | no     |
 *   | window light       | elongated, cropped by the top and the wood     | no     |
 *   | bunting cord       | open, hangs in from the top edge               | no     |
 *   | flag, paper print  | under 1/8, part of a counted row or scatter    | no     |
 *   | board seam, grain  | open, thin                                     | no     |
 *   | a ball, a block, a teddy, a book, a jar | closed, mouse-sized       | YES — not drawn |
 *
 * FRAME SPACE. Authored in a `0..100` x `0..h` box whose aspect matches the root,
 * so nothing is stretched. Every SIZE is a multiple of `mw`, the mouse's width in
 * frame units; only POSITIONS are frame fractions.
 */

import { closedPath, grownContour, lobedLoop, polygonPath, quadPts, ribbon, taperedOutline, type Pt } from '../../shell/art/geometry';
import { line as houseLine } from '../../shell/art/house';
import { jitter, stream } from '../../shell/art/rng';
import { FEET_SHARE, mouseWidth } from './anchors';

/** The box the scene is composed into. `w` is always 100; `h` follows the aspect. */
export type Frame = { w: number; h: number };

/** The mouse's own contour, in its 200-wide box. */
export const MOUSE_CONTOUR = houseLine.contour * 1.6;
/** Scenery contour as a fraction of the CAST's, in rendered size. A rule, not a knob. */
export const SCENERY_CONTOUR_RATIO = 0.5;
/** A mark (a flag, a paper print) may be at most this big, in mice. */
export const MARK_MAX = 1 / 8;
/** A closed mass must be at least this wide, in mice, to be scenery and not a rival. */
export const MASS_MIN = 2.5;

/** Every taste decision on the shelf, tuned in the lab's frame view. All sizes are in mice. */
export type ShelfConfig = {
  /** How far behind the wheels the wood's far edge is. */
  rimBack: number;
  /** Spacing of the boards at the front of the shelf. */
  boardGap: number;
  /** The curtain's width at the top, where it is tied, and at its hem. */
  curtainTop: number;
  curtainTie: number;
  curtainHem: number;
  /** The width of one pane of window light. */
  lightWidth: number;
  /** Size and spacing of the wallpaper's print. */
  printSize: number;
  printGap: number;
  /** The bunting: one swag's span, how deep it hangs, and a flag's size. */
  swagSpan: number;
  swagSag: number;
  flagSize: number;
  /** The cloth's half-width, and how far it comes up from the bottom. */
  clothR: number;
  clothRise: number;
};

export const SHELF_DEFAULTS: ShelfConfig = {
  rimBack: 0.17,
  boardGap: 0.62,
  curtainTop: 0.42,
  curtainTie: 0.17,
  curtainHem: 0.3,
  lightWidth: 0.4,
  printSize: 0.085,
  printGap: 0.27,
  swagSpan: 1.25,
  swagSag: 0.36,
  flagSize: 0.115,
  clothR: 1.4,
  clothRise: 0.5,
};

export type FlagTone = 'rose' | 'gold' | 'green';
export type Mass = { d: string; pts: Pt[] };
export type ShelfArt = {
  frame: Frame;
  /** The mouse's width in frame units: the unit of every size. */
  mw: number;
  /** The line the wheels stand on, in frame units from the top. */
  feetY: number;
  /** The wood's far edge, left to right. */
  rim: Pt[];
  wood: string;
  woodInk: string;
  seams: string[];
  grain: string[];
  light: Mass[];
  prints: { d: string; size: number }[];
  curtain: Mass & { ink: string; folds: string[]; tie: string };
  cords: { d: string; pts: Pt[] }[];
  flags: { d: string; tone: FlagTone; size: number }[];
  cloth: Mass & { holes: string };
};

/** The scenery contour, in frame units, for a mouse `mw` wide. */
export const sceneryContour = (mw: number) => (MOUSE_CONTOUR / 200) * mw * SCENERY_CONTOUR_RATIO;

/** A small closed leaf from `(x, y)`, `len` long at angle `a`. */
function petal(x: number, y: number, len: number, a: number): string {
  const f = (v: number) => v.toFixed(2);
  const tip: Pt = [x + Math.cos(a) * len, y + Math.sin(a) * len];
  const mid: Pt = [(x + tip[0]) / 2, (y + tip[1]) / 2];
  const nx = -Math.sin(a) * len * 0.42;
  const ny = Math.cos(a) * len * 0.42;
  return `M${f(x)} ${f(y)}Q${f(mid[0] + nx)} ${f(mid[1] + ny)} ${f(tip[0])} ${f(tip[1])}Q${f(mid[0] - nx)} ${f(mid[1] - ny)} ${f(x)} ${f(y)}Z`;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * (3 - 2 * t);

export function buildShelf(cfg: ShelfConfig, wPx: number, hPx: number, seed: number): ShelfArt {
  const k = 100 / wPx;
  const frame: Frame = { w: 100, h: hPx * k };
  const mw = mouseWidth({ w: wPx, h: hPx }) * k;
  const feetY = frame.h * FEET_SHARE;
  const ink = sceneryContour(mw);
  const out = mw * 0.5; // how far past the frame an outside corner goes
  const rimY = feetY - cfg.rimBack * mw;

  // The wood: one mass, its far edge drawn by hand rather than ruled.
  const phase = stream(seed, 'rim')() * Math.PI * 2;
  const rimAt = (x: number) => rimY + Math.sin((x / mw) * 2.1 + phase) * 0.012 * mw + Math.sin((x / mw) * 5.3 + phase) * 0.004 * mw;
  const rimSteps = 40;
  const rim: Pt[] = Array.from({ length: rimSteps + 1 }, (_, i) => {
    const x = mix(-out, 100 + out, i / rimSteps);
    return [x, rimAt(x)];
  });
  const woodPts: Pt[] = [...rim, [100 + out, frame.h + out], [-out, frame.h + out]];

  // Boards run toward the viewer from a point behind the wall, so the seams fan out.
  const vanish: Pt = [50, rimY - 1.5 * mw];
  const front = frame.h + out;
  const along = (xFront: number, t: number): Pt => {
    const y = mix(rimY, front, t);
    const f = (y - vanish[1]) / (front - vanish[1]);
    return [50 + (xFront - 50) * f, y];
  };
  const gap = cfg.boardGap * mw;
  const reach = (100 + 2 * out) * ((front - vanish[1]) / (rimY - vanish[1]));
  const boards = Math.ceil(reach / 2 / gap);
  // a seam starts just in front of the far edge, wherever the hand-drawn edge wanders to
  const near = (0.03 * mw) / (front - rimY);
  const wood = stream(seed, 'boards');
  const seams: string[] = [];
  const grain: string[] = [];
  for (let i = -boards; i <= boards; i++) {
    const xf = 50 + (i + 0.35 + jitter(wood, 0.08)) * gap;
    const pts = Array.from({ length: 9 }, (_, s) => along(xf, mix(near, 1, s / 8)));
    seams.push(polygonPath(ribbon(pts, (t) => mw * mix(0.003, 0.009, t))));
    for (let g = 0; g < 3; g++) {
      const gx = xf + gap * (0.22 + g * 0.26 + jitter(wood, 0.06));
      const t0 = 0.08 + wood() * 0.6;
      const t1 = t0 + 0.12 + wood() * 0.14;
      const bend = jitter(wood, 0.03) * mw;
      const a = along(gx, t0);
      const b = along(gx, t1);
      grain.push(taperedOutline(quadPts(a, [(a[0] + b[0]) / 2 + bend, (a[1] + b[1]) / 2], b, 8), mw * 0.013));
    }
  }

  // Window light: pairs of slanted panes, from off the top to behind the wood.
  const light: Mass[] = [];
  const slant = 0.42;
  const pane = cfg.lightWidth * mw;
  const drop = rimY + 2 * out;
  for (let x0 = 0.32 * mw; x0 < 100; x0 += 2.5 * mw) {
    for (const dx of [0, pane * 1.16]) {
      const l = x0 + dx;
      const pts: Pt[] = [[l + pane, -out], [l + pane + slant * drop, rimY + out], [l + slant * drop, rimY + out], [l, -out]];
      light.push({ d: polygonPath(pts), pts });
    }
  }

  // Wallpaper: a half-drop repeat of three-leaf sprigs, each a little off its grid.
  const pr = stream(seed, 'print');
  const prints: ShelfArt['prints'] = [];
  const pg = cfg.printGap * mw;
  const size = Math.min(cfg.printSize, MARK_MAX) * mw;
  for (let c = 0; c * pg < 100 + pg; c++) {
    for (let r = 0; r * pg < rimY + pg; r++) {
      const x = c * pg + jitter(pr, 0.04) * pg;
      const y = (r + (c % 2) / 2) * pg + jitter(pr, 0.04) * pg;
      const tilt = -Math.PI / 2 + jitter(pr, 0.16);
      prints.push({ d: [-0.85, 0, 0.85].map((a) => petal(x, y + size / 2, size * (a === 0 ? 0.95 : 0.72), tilt + a)).join(''), size });
    }
  }

  // The curtain: in from the left, tied back, its hem behind the shelf.
  const hemY = rimY + 0.3 * mw;
  const tieY = rimY * 0.6;
  const edge = (y: number) =>
    mw *
    (y < tieY
      ? mix(cfg.curtainTop, cfg.curtainTie, ease(Math.max(0, y + out) / (tieY + out)))
      : mix(cfg.curtainTie, cfg.curtainHem, ease((y - tieY) / (hemY - tieY))));
  const edgeSteps = 24;
  const edgePts: Pt[] = Array.from({ length: edgeSteps + 1 }, (_, i) => {
    const y = mix(-out, hemY, i / edgeSteps);
    return [edge(y), y];
  });
  const curtainPts: Pt[] = [...edgePts, [-out, hemY], [-out, -out]];
  const fold = (f: number, y0: number, y1: number, width: number) =>
    taperedOutline(Array.from({ length: 13 }, (_, i): Pt => { const y = mix(y0, y1, i / 12); return [edge(y) * f, y]; }), width * mw, 0.5);
  const tiePts = quadPts([-out, tieY - 0.05 * mw], [edge(tieY) * 0.6, tieY + 0.035 * mw], [edge(tieY) + 0.018 * mw, tieY - 0.02 * mw], 10);

  // Bunting: swags hung from above the frame, counted in from the right.
  const cords: ShelfArt['cords'] = [];
  const flags: ShelfArt['flags'] = [];
  const span = cfg.swagSpan * mw;
  const swags = Math.max(1, Math.round((100 * 0.55) / span));
  const sag = Math.min(cfg.swagSag * mw, rimY * 0.3);
  const pin = -0.05 * mw;
  const fl = stream(seed, 'flags');
  const tones: FlagTone[] = ['rose', 'gold', 'green'];
  const flag = Math.min(cfg.flagSize, MARK_MAX) * mw;
  let n = 0;
  for (let s = 0; s < swags; s++) {
    const x1 = 100 + 0.32 * mw - s * span;
    const pts = quadPts([x1 - span, pin], [x1 - span / 2, pin + sag * 2], [x1, pin], 60);
    cords.push({ d: polygonPath(ribbon(pts, () => 0.006 * mw)), pts });
    let run = flag * 0.4;
    for (let i = 1; i < pts.length; i++) {
      run += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (run < flag * 1.45) continue;
      run = 0;
      const [x, y] = pts[i];
      const lean = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
      const ux = (Math.cos(lean) * flag) / 2;
      const uy = (Math.sin(lean) * flag) / 2;
      const tip = jitter(fl, 0.08) * flag;
      flags.push({ d: polygonPath([[x - ux, y - uy], [x + ux, y + uy], [x + tip, y + flag]]), tone: tones[n++ % tones.length], size: flag });
    }
  }

  // The cloth: a scalloped mass over the front of the shelf, always clear of the wheels.
  const clothX = 78;
  const clothRy = Math.min(cfg.clothRise * mw, (frame.h - feetY) * 0.62);
  const clothRx = Math.max(cfg.clothR, MASS_MIN / 2 + 0.05) * mw;
  const cy = frame.h + 0.03 * mw;
  const cloth = lobedLoop(clothX, cy, clothRx, clothRy + 0.03 * mw, 0.05 * mw, 0.12, stream(seed, 'cloth'), 120);
  const holes = Array.from({ length: 40 }, (_, i) => {
    const a = Math.PI + (Math.PI * (i + 0.5)) / 40;
    const x = clothX + Math.cos(a) * (clothRx - 0.13 * mw);
    const y = cy + Math.sin(a) * (clothRy - 0.1 * mw);
    return petal(x, y, 0.035 * mw, a);
  }).join('');

  return {
    frame,
    mw,
    feetY,
    rim,
    wood: closedPath(woodPts),
    woodInk: grownContour(woodPts, ink, 0, houseLine.wobble, stream(seed, 'wood-ink')),
    seams,
    grain,
    light,
    prints,
    curtain: {
      d: closedPath(curtainPts),
      pts: curtainPts,
      ink: grownContour(curtainPts, ink, 0, houseLine.wobble, stream(seed, 'curtain-ink')),
      folds: [
        fold(0.78, -out, tieY, 0.035),
        fold(0.5, -out, tieY, 0.045),
        fold(0.2, -out, tieY, 0.035),
        fold(0.74, tieY, hemY, 0.03),
        fold(0.42, tieY, hemY, 0.035),
      ],
      tie: polygonPath(ribbon(tiePts, () => 0.022 * mw)),
    },
    cords,
    flags,
    cloth: { ...cloth, holes },
  };
}

/** The shelf's own shape rules. Empty when the scene is legal. */
export function check(art: ShelfArt): string[] {
  const out: string[] = [];
  const { mw, frame, feetY, rim } = art;
  const xs = (m: { pts: Pt[] }) => m.pts.map((p) => p[0]);
  const ys = (m: { pts: Pt[] }) => m.pts.map((p) => p[1]);
  const rimLow = Math.max(...rim.map((p) => p[1]));
  const rimHigh = Math.min(...rim.map((p) => p[1]));
  if (rimLow >= feetY) out.push('the mouse stands behind the shelf’s far edge');
  if (Math.min(...xs(art.curtain)) >= 0 || Math.min(...ys(art.curtain)) >= 0) out.push('the curtain is not cropped by the top and the left');
  if (Math.max(...ys(art.curtain)) <= rimLow) out.push('the curtain stops above the shelf: nothing may abut');
  if (Math.max(...xs(art.curtain)) > 0.5 * mw) out.push('the curtain is a wall');
  for (const p of art.light) if (Math.min(...ys(p)) >= 0 || Math.max(...ys(p)) <= rimHigh) out.push('a pane of light stops inside the wall');
  for (const c of art.cords) if (c.pts[0][1] >= 0 || c.pts[c.pts.length - 1][1] >= 0) out.push('a bunting cord ends inside the frame');
  if (Math.min(...art.cords.flatMap(xs)) < 0) out.push('the bunting spans the frame');
  if (Math.max(...xs(art.cloth)) - Math.min(...xs(art.cloth)) < MASS_MIN * mw) out.push(`the cloth is under ${MASS_MIN} mice across`);
  if (Math.max(...ys(art.cloth)) <= frame.h) out.push('the cloth is not cropped by the bottom');
  if (Math.min(...ys(art.cloth)) <= feetY) out.push('the cloth reaches the wheels');
  for (const m of [...art.flags, ...art.prints]) if (m.size > MARK_MAX * mw + 1e-9) out.push(`a mark is ${(m.size / mw).toFixed(2)} mice, over 1/8`);
  return [...new Set(out)];
}
