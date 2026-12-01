/**
 * The sea — the scene generator for Seal Trace, seen from above.
 *
 * ONE GENERATOR, READ BY THE TOY AND THE LAB. `buildSea` takes the size of the Toy's
 * root and returns every plate behind the Critters; the lab's frame view calls the very
 * same function, so a scene judged there is the scene the Toy draws.
 *
 * WHERE THE CAMERA IS. Above the water, looking down on an open lead in the sea ice: a
 * shelf of ice along the bottom (where the seal rests), a floe along the top, and on a
 * wide screen more ice either side of the water the child draws in. The seal and the
 * fish alone break that and show their sides (the Pond Leap convention) — they are the
 * Critters.
 *
 * Sorted by shape class, with a SEAL as the unit:
 *
 *   | class            | shape                                        | rival? |
 *   | ice shelf        | cropped by the bottom and both sides          | no     |
 *   | top floe         | cropped by the top edge, >= 2.5 seals wide    | no     |
 *   | side ice         | cropped by a side edge, full height (wide)    | no     |
 *   | deep water       | cropped by the frame, >= 2.5 seals            | no     |
 *   | submerged ledge  | a band hugging an ice edge, cropped with it   | no     |
 *   | crack, ripple    | open, short, under 1/8 seal thick             | no     |
 *   | slush            | under 1/8 seal, part of a counted scatter     | no     |
 *   | a loose ice chunk, a rock | convex, closed, seal- or fish-sized | YES — not drawn |
 *
 * No loose ice: a chunk the size of a fish reads as something to catch, and one the
 * size of the seal as somewhere to swim to. The old placeholder floe (about 1.9 seals,
 * closed) was exactly that, which is why the seal now rests on a shelf.
 *
 * THE STAGE. The child draws in a centred column at most `STAGE_MAX_WIDTH_PX` wide, and
 * the seal and fish are placed in it. The scene is built from the same root size the Toy
 * measures (never `window.inner*`: issue 77 was the seal and its ice measured two ways),
 * so the shelf is always under the seal.
 *
 * FRAME SPACE. Authored in a `0..100` × `0..h` box whose aspect matches the root, so
 * nothing is stretched. Every SIZE is a multiple of `sw`, a seal's width in frame units;
 * only POSITIONS are frame fractions. A phone is all lead, ice top and bottom; a 16:10
 * desktop gets ice either side of the column — more scene sideways, never the same sea
 * enlarged.
 */

import { closedPath, grownContour, quadPts, taperedOutline, type Pt } from '../../shell/art/geometry';
import { line as houseLine } from '../../shell/art/house';
import { jitter, jitteredGrid, stream } from '../../shell/art/rng';
import { FISH_AT, SEAL_HOME, fishPx, sealPx, stageWidth, type FishLayout } from './sea';

/** The box the scene is composed into. `w` is always 100; `h` follows the aspect. */
export type Frame = { w: number; h: number };

/** Scenery contour as a fraction of the CAST's, in rendered size. A rule, not a knob. */
export const SCENERY_CONTOUR_RATIO = 0.5;
/** A mark (crack, ripple, slush) may be at most this thick, in seals. */
export const MARK_MAX = 1 / 8;
/** A closed mass must be at least this wide, in seals, to be scenery and not a rival. */
export const MASS_MIN = 2.5;

/** Every taste decision in the sea, tuned in the lab's frame view. */
export type SeaConfig = {
  /** How far above the seal's resting line the shelf's edge sits, in seals. */
  shelfLift: number;
  /** The shelf edge's jag: how far its corners stray, in seals. */
  shelfJag: number;
  /** Length of one straight run of the shelf edge, in seals. */
  shelfRun: number;
  /** Depth of the shaded rim inside an ice edge, in seals. */
  rimDepth: number;
  /** How far the submerged ledge shows beyond an ice edge, in seals. */
  ledgeReach: number;
  /** How far the top floe reaches down into the frame, in seals. */
  floeReach: number;
  /** Where the top floe starts, as a fraction of the frame width from the left. */
  floeFrom: number;
  /** Open water any ice keeps from a fish, in seals. */
  fishClearance: number;
  /** Water kept between the side ice and the stage column on a wide screen, in seals. */
  sideInset: number;
  /** How far the side ice steps back from the water and in again, 0–1 of its reach. */
  sideSway: number;
  /** How far the deep-water masses reach into the frame, in seals. */
  deepReach: number;
  /** Ripples per square seal of open water. */
  rippleDensity: number;
  /** A ripple's length, in seals. */
  rippleLength: number;
  /** Slush specks along each ice edge, per frame width. */
  slush: number;
  /** Cracks in the shelf. */
  cracks: number;
};

export const SEA_DEFAULTS: SeaConfig = {
  shelfLift: 0.42,
  shelfJag: 0.17,
  shelfRun: 0.9,
  rimDepth: 0.07,
  ledgeReach: 0.22,
  floeReach: 1.05,
  floeFrom: 0.38,
  fishClearance: 0.45,
  sideInset: 0.6,
  sideSway: 0.35,
  deepReach: 2.4,
  rippleDensity: 0.06,
  rippleLength: 0.38,
  slush: 10,
  cracks: 3,
};

/** An ice mass: its fill, its contour, the shaded rim just inside its water edge, and the
 * submerged ledge just outside it. `edge` is the water edge, for the checks. */
export type Ice = { name: string; d: string; ink: string; rim: string; ledge: string; edge: Pt[] };
export type Mark = { d: string };
export type Speck = { x: number; y: number; r: number };
export type SeaArt = {
  frame: Frame;
  /** A seal's width, in frame units: the unit of every size. */
  sw: number;
  stage: { x0: number; x1: number };
  /** Where the seal rests, in frame units. */
  home: Pt;
  /** The fish's centres and half-width, in frame units — where the ice must not go. */
  fish: Pt[];
  fishR: number;
  deep: Array<{ d: string; pts: Pt[] }>;
  ice: Ice[];
  cracks: Mark[];
  ripples: Mark[];
  slush: Speck[];
};

/** The root size, in the units the generator works in. `fishAt` is this play's fish, as
 * fractions of the stage (see `fishLayout`). */
export function seaGeometry(wPx: number, hPx: number, fishAt: FishLayout['at'] = FISH_AT) {
  const k = 100 / wPx;
  const frame: Frame = { w: 100, h: hPx * k };
  const stw = stageWidth(wPx);
  const sw = sealPx(stw) * k;
  const x0 = (100 - stw * k) / 2;
  const x1 = 100 - x0;
  const at = (fx: number, fy: number): Pt => [x0 + fx * (x1 - x0), fy * frame.h];
  return {
    frame,
    sw,
    stage: { x0, x1 },
    home: at(SEAL_HOME.x, SEAL_HOME.y),
    fish: fishAt.map(([x, y]) => at(x, y)),
    fishR: (fishPx(stw) * k) / 2,
  };
}

/** The scenery contour, in frame units, for a seal `sw` wide. */
export const sceneryContour = (sw: number) => (houseLine.contour / 100) * sw * SCENERY_CONTOUR_RATIO;

/**
 * A jagged ice edge as a polyline from `a` to `b`: straight runs about `run` long whose
 * corners stray by up to `jag` across the line, never by a whole run (that would fold).
 */
function iceEdge(a: Pt, b: Pt, run: number, jag: number, rnd: () => number): Pt[] {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(2, Math.round(len / run));
  const nx = -(b[1] - a[1]) / len;
  const ny = (b[0] - a[0]) / len;
  const out: Pt[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const off = i === 0 || i === n ? 0 : jitter(rnd, jag);
    const along = i === 0 || i === n ? 0 : jitter(rnd, run * 0.18);
    out.push([a[0] + (b[0] - a[0]) * t + nx * off + ((b[0] - a[0]) / len) * along, a[1] + (b[1] - a[1]) * t + ny * off + ((b[1] - a[1]) / len) * along]);
  }
  // Chamfer each corner a little: ice that has been knocked about, not cut glass.
  const soft: Pt[] = [out[0]];
  for (let i = 1; i < out.length - 1; i++) {
    const [p, q, r] = [out[i - 1], out[i], out[i + 1]];
    soft.push([q[0] + (p[0] - q[0]) * 0.18, q[1] + (p[1] - q[1]) * 0.18], [q[0] + (r[0] - q[0]) * 0.18, q[1] + (r[1] - q[1]) * 0.18]);
  }
  soft.push(out[out.length - 1]);
  return soft;
}

/** Offset a polyline by `d` along the normal `(-dy, dx)`: into the ice for an edge drawn
 * with the ice on that side (see `iceMass`), out into the water for a negative `d`. */
function offset(pts: Pt[], d: number): Pt[] {
  return pts.map((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] + (-(b[1] - a[1]) / len) * d, p[1] + ((b[0] - a[0]) / len) * d] as Pt;
  });
}

/**
 * An ice mass whose water edge runs `edge`, drawn so the ice lies on its `(-dy, dx)` side
 * (screen y down: left to right for ice below, right to left for ice above, top to
 * bottom for ice on the left), closed round the outside of the frame through `outside`.
 */
function iceMass(name: string, edge: Pt[], outside: Pt[], ink: number, cfg: SeaConfig, sw: number, seed: number): Ice {
  const poly = [...edge, ...outside];
  const ledge = offset(edge, -cfg.ledgeReach * sw);
  const rim = offset(edge, cfg.rimDepth * sw);
  return {
    name,
    d: closedPath(poly),
    ink: grownContour(poly, ink, houseLine.taper, houseLine.wobble, stream(seed, `ice-ink-${name}`)),
    rim: closedPath([...edge, ...[...rim].reverse()]),
    ledge: closedPath([...ledge, ...[...edge].reverse()]),
    edge,
  };
}

export function buildSea(cfg: SeaConfig, wPx: number, hPx: number, seed: number, fishAt: FishLayout['at'] = FISH_AT): SeaArt {
  const g = seaGeometry(wPx, hPx, fishAt);
  const { frame, sw, stage, home, fish, fishR } = g;
  const ink = sceneryContour(sw);
  const out = sw; // how far past the frame an outside corner goes

  // The shelf: along the bottom, its water edge just above the seal's resting line,
  // drawn left to right with the ice below it.
  const lift = cfg.shelfLift * sw;
  const shelfRaw = iceEdge([-out, home[1] - lift + 0.1 * sw], [100 + out, home[1] - lift - 0.05 * sw], cfg.shelfRun * sw, cfg.shelfJag * sw, stream(seed, 'shelf'));
  // On a squat frame the lower fish sit close above the shelf: the edge dips below any
  // fish it would crowd, everywhere except under the seal, which always rests on ice.
  const shelfEdge = shelfRaw.map(([x, y]) => {
    let below = y;
    for (const [fx, fy] of fish) {
      const dx = Math.abs(fx - x);
      const keep = fishR + cfg.fishClearance * sw;
      if (dx < keep) below = Math.max(below, fy + Math.sqrt(keep * keep - dx * dx));
    }
    return [x, Math.abs(x - home[0]) < sw * 0.5 ? Math.min(below, home[1] - 0.25 * sw) : below] as Pt;
  });
  const shelf = iceMass('shelf', shelfEdge, [[100 + out, frame.h + out], [-out, frame.h + out]], ink, cfg, sw, seed);

  // The top floe: cropped by the top edge from `floeFrom` across to the right, reaching
  // down to clear the fish. Drawn right to left with the ice above it.
  const ice: Ice[] = [];
  const clear = (x: number) => {
    let y = cfg.floeReach * sw;
    for (const [fx, fy] of fish) if (Math.abs(fx - x) < fishR + cfg.fishClearance * sw * 1.5) y = Math.min(y, fy - fishR - cfg.fishClearance * sw);
    return Math.max(0.15 * sw, y);
  };
  const fromX = Math.min(100 - MASS_MIN * sw * 1.05, cfg.floeFrom * 100);
  const floeRaw = iceEdge([100 + out, clear(100)], [fromX - 0.4 * sw, -out * 0.5], cfg.shelfRun * sw, cfg.shelfJag * sw, stream(seed, 'floe'));
  const floeEdge = floeRaw.map(([x, y]) => [x, Math.min(y, clear(x))] as Pt);
  ice.push(iceMass('floe', floeEdge, [[fromX - out, -out], [100 + out, -out]], ink, cfg, sw, seed));

  // Side ice, on a screen wide enough to have room beside the stage column.
  const room = stage.x0 - cfg.sideInset * sw;
  if (room > 0.35 * sw) {
    for (const side of [-1, 1] as const) {
      const rnd = stream(seed, `side-${side}`);
      const x = side < 0 ? room : 100 - room;
      const top: Pt = [x, -out];
      const bottom: Pt = [x, frame.h + out];
      // ice on the left: drawn top to bottom; ice on the right: bottom to top
      const straight = side < 0 ? iceEdge(top, bottom, cfg.shelfRun * sw, cfg.shelfJag * sw * 1.4, rnd) : iceEdge(bottom, top, cfg.shelfRun * sw, cfg.shelfJag * sw * 1.4, rnd);
      // Step back from the water and in again down the frame, so the two sides read as
      // the broken edges of a lead, never as the walls of a pool. Only ever back: the
      // sway never brings the ice nearer the column than `room`.
      const phase = rnd() * Math.PI * 2;
      const edge = straight.map(([ex, ey]) => {
        const t = (ey + out) / (frame.h + 2 * out);
        const back = room * cfg.sideSway * (0.5 + 0.5 * Math.sin(t * Math.PI * 2.2 + phase));
        return [side < 0 ? ex - back : ex + back, ey] as Pt;
      });
      const far = side < 0 ? -out : 100 + out;
      const outside: Pt[] = side < 0 ? [[far, frame.h + out], [far, -out]] : [[far, -out], [far, frame.h + out]];
      ice.push(iceMass(side < 0 ? 'left' : 'right', edge, outside, ink, cfg, sw, seed));
    }
  }
  ice.push(shelf);

  // Deep water: two big soft masses, each cropped by a side of the frame.
  const deep = (
    [
      [0, frame.h * 0.42],
      [100, frame.h * 0.62],
    ] as const
  ).map(([cx, cy], i) => {
    const rnd = stream(seed, `deep-${i}`);
    const r = cfg.deepReach * sw;
    const pts: Pt[] = [];
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2;
      const m = 1 + 0.08 * Math.sin(2 * a + rnd() * 6) + 0.05 * Math.sin(3 * a + rnd() * 6);
      pts.push([cx + Math.cos(a) * r * 0.9 * m, cy + Math.sin(a) * r * 1.3 * m]);
    }
    return { d: closedPath(pts), pts };
  });

  // Which side of an ice edge is water: below the floe, above the shelf, between the
  // side ice.
  const edgeY = (edge: Pt[], x: number) => edge.reduce((best, p) => (Math.abs(p[0] - x) < Math.abs(best[0] - x) ? p : best))[1];
  const edgeX = (edge: Pt[], y: number) => edge.reduce((best, p) => (Math.abs(p[1] - y) < Math.abs(best[1] - y) ? p : best))[0];
  const inWater = (x: number, y: number, margin: number) => {
    if (x < 0 || x > 100 || y < 0 || y > frame.h) return false;
    for (const s of ice) {
      if (s.name === 'shelf' && y > edgeY(s.edge, x) - margin - cfg.ledgeReach * sw) return false;
      if (s.name === 'floe' && x > fromX - sw && y < edgeY(s.edge, x) + margin + cfg.ledgeReach * sw) return false;
      if (s.name === 'left' && x < edgeX(s.edge, y) + margin + cfg.ledgeReach * sw) return false;
      if (s.name === 'right' && x > edgeX(s.edge, y) - margin - cfg.ledgeReach * sw) return false;
    }
    return true;
  };
  const nearFish = (x: number, y: number, margin: number) => fish.some(([fx, fy]) => Math.hypot(fx - x, fy - y) < fishR + margin);

  // Ripples: short open arcs on open water, counts following the frame.
  const ripples: Mark[] = [];
  const rr = stream(seed, 'ripples');
  const want = Math.round(((100 * frame.h) / (sw * sw)) * cfg.rippleDensity);
  const cols = Math.max(1, Math.round(Math.sqrt((want * 100) / frame.h)));
  const rows = Math.max(1, Math.round(want / cols));
  for (const [x, y] of jitteredGrid(cols, rows, 100, frame.h, 0.7, rr)) {
    const len = cfg.rippleLength * sw * (0.8 + rr() * 0.4);
    if (!inWater(x, y, len * 0.6) || nearFish(x, y, len * 0.6)) continue;
    const bow = len * 0.18;
    ripples.push({ d: taperedOutline(quadPts([x - len / 2, y], [x, y - bow], [x + len / 2, y + jitter(rr, bow * 0.4)], 10), MARK_MAX * sw * 0.45, 0.5) });
  }

  // Cracks: a few open lines running into the shelf from its edge, kept off the spot
  // where the seal rests.
  const cracks: Mark[] = [];
  const rc = stream(seed, 'cracks');
  for (let i = 0, tries = 0; i < cfg.cracks && tries < cfg.cracks * 12; tries++) {
    const x = rc() * 100;
    if (Math.abs(x - home[0]) < sw * 0.9) continue;
    const y = edgeY(shelfEdge, x) + cfg.rimDepth * sw;
    const len = sw * (0.35 + rc() * 0.45);
    const a: Pt = [x, y];
    const m: Pt = [x + jitter(rc, len * 0.3), y + len * 0.5];
    const b: Pt = [m[0] + jitter(rc, len * 0.35), y + len];
    cracks.push({ d: taperedOutline(quadPts(a, m, b, 8), MARK_MAX * sw * 0.3, 0.2) });
    i++;
  }

  // Slush: a counted scatter of ice crumbs in the water just off each ice edge.
  const slush: Speck[] = [];
  const rs = stream(seed, 'slush');
  for (const s of ice) {
    let placed = 0;
    const per = Math.max(2, Math.round((cfg.slush * (s.name === 'left' || s.name === 'right' ? frame.h : 100)) / 100));
    for (let tries = 0; placed < per && tries < per * 25; tries++) {
      const [ex, ey] = s.edge[Math.floor(rs() * s.edge.length)];
      const push = (cfg.ledgeReach + 0.1 + rs() * 0.7) * sw;
      const dir = s.name === 'shelf' ? [0, -1] : s.name === 'floe' ? [0, 1] : s.name === 'left' ? [1, 0] : [-1, 0];
      const x = ex + dir[0] * push + jitter(rs, 0.3 * sw);
      const y = ey + dir[1] * push + jitter(rs, 0.2 * sw);
      const r = sw * (0.018 + rs() * 0.03);
      if (inWater(x, y, r * 2) && !nearFish(x, y, sw * 0.2)) {
        slush.push({ x, y, r });
        placed++;
      }
    }
  }

  return { ...g, deep, ice, cracks, ripples, slush };
}

/**
 * The shape-class rules, as violations. Empty means the config is legal at this size.
 * Run at every shipped frame by `sea-art.test.ts` and live in the lab.
 */
export function check(art: SeaArt, cfg: SeaConfig): string[] {
  const out: string[] = [];
  const { sw, fish, fishR, frame, home } = art;
  for (const s of art.ice) {
    for (const [x, y] of s.edge) {
      for (const [fx, fy] of fish) {
        if (Math.hypot(fx - x, fy - y) < fishR + cfg.fishClearance * sw * 0.9) {
          out.push(`the ${s.name} ice crowds a fish`);
          break;
        }
      }
    }
    const xs = s.edge.map((p) => p[0]);
    const ys = s.edge.map((p) => p[1]);
    const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    if (span < MASS_MIN * sw) out.push(`the ${s.name} ice is ${(span / sw).toFixed(2)} seals across, under ${MASS_MIN}`);
  }
  const shelf = art.ice.find((s) => s.name === 'shelf');
  if (shelf) {
    const near = shelf.edge.reduce((best, p) => (Math.abs(p[0] - home[0]) < Math.abs(best[0] - home[0]) ? p : best));
    if (near[1] > home[1] - 0.2 * sw) out.push('the seal does not rest on the shelf: its edge is at or below the seal');
  }
  for (const d of art.deep) {
    const xs = d.pts.map((p) => p[0]);
    const ys = d.pts.map((p) => p[1]);
    if (Math.max(...xs) - Math.min(...xs) < MASS_MIN * sw && Math.max(...ys) - Math.min(...ys) < MASS_MIN * sw)
      out.push(`a deep-water mass is under ${MASS_MIN} seals`);
    const cropped = Math.min(...xs) < 0 || Math.max(...xs) > 100 || Math.min(...ys) < 0 || Math.max(...ys) > frame.h;
    if (!cropped) out.push('a deep-water mass stops inside the frame: a sticker');
  }
  for (const s of art.slush) if (s.r * 2 > MARK_MAX * sw) out.push(`a slush speck is ${((s.r * 2) / sw).toFixed(2)} seals, over 1/8`);
  return [...new Set(out)];
}
