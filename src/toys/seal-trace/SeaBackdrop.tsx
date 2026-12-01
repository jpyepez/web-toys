import { palette } from './palette';

/**
 * Placeholder sea: flat icy water with a few soft glints. Decorative, behind
 * everything. The real scene comes with the art ticket.
 */
const GLINTS: ReadonlyArray<readonly [number, number, number]> = [
  [12, 14, 9],
  [70, 20, 7],
  [38, 46, 8],
  [84, 52, 10],
  [18, 78, 7],
  [66, 90, 8],
];

export function SeaBackdrop() {
  return (
    <div data-sea-backdrop="" aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>
      <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '45%', background: palette.waterDeep, opacity: 0.45 }} />
      {GLINTS.map(([x, y, w], i) => (
        <div
          key={i}
          style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, width: `${w}%`, height: 5, borderRadius: 3, background: palette.waterLight }}
        />
      ))}
    </div>
  );
}
