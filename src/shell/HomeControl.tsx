import { useNavigate } from '@tanstack/react-router';
import { ChromeIconSvg, ChromePill } from './ChromePill';

/**
 * The always-visible Home control shown while a Toy is mounted: a chrome pill
 * in the top-left corner that goes back to the launcher. ToyHost renders it
 * (rather than the root) because it only applies when a Toy is mounted; on the
 * launcher there's nowhere to "go home" from. Its surface comes from the shared
 * ChromePill so it's visually identical to the mute toggle in the opposite
 * corner; this component owns only the house icon and the navigation.
 */
export function HomeControl() {
  const navigate = useNavigate();
  return (
    <ChromePill corner="top-left" ariaLabel="Home" onClick={() => navigate({ to: '/' })}>
      <HomeIcon />
    </ChromePill>
  );
}

/**
 * Code-drawn house glyph — pitched roof over a square body. ADR-0002 spirit:
 * no binary icon asset. The 2px stroke matches the speaker icons so the two
 * corner pills read as one chrome family.
 */
function HomeIcon() {
  return (
    <ChromeIconSvg>
      <path d="M3 11l9-8 9 8" />
      <path d="M5 10v10h14V10" />
    </ChromeIconSvg>
  );
}
