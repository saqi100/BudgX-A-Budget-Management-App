import { useSyncExternalStore } from 'react';
import type { CSSProperties } from 'react';

const STORAGE_KEY = 'budgex.backgroundMotion';
const CHANGE_EVENT = 'budgex-background-motion';

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function readIsOn() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Whether the slow background drift is on for this device (on by default). */
export function useBackgroundMotion() {
  const isOn = useSyncExternalStore(subscribe, readIsOn, () => true);

  function setIsOn(value: boolean) {
    try {
      window.localStorage.setItem(STORAGE_KEY, value ? 'on' : 'off');
    } catch {
      // Storage can be unavailable (private mode); the switch then only
      // lasts for this page load.
    }
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  return [isOn, setIsOn] as const;
}

// Where each light starts and how it moves. Fixed numbers, spread out by
// stepping through the width and the timings in uneven strides.
const LIGHTS = Array.from({ length: 30 }, (_, i) => {
  const seconds = 14 + ((i * 5) % 13);
  return {
    '--x': `${(i * 37 + 4) % 100}%`,
    '--size': `${3 + ((i * 7) % 5)}px`,
    '--sway': `${(i % 2 ? 1 : -1) * (18 + ((i * 11) % 30))}px`,
    '--time': `${seconds}s`,
    // Negative, so the screen is already full of lights when it opens.
    '--delay': `-${(((i * 61) % 100) / 100) * seconds}s`,
  } as CSSProperties;
});

/**
 * The moving background: a slow colored glow at the top and small lights
 * that float up the whole screen. `launch` makes the glow stronger for the
 * opening screens. The lights go away and the glow holds still when motion is
 * switched off here or on the device (style/modern.css).
 */
export function AmbientBackground({ variant }: { variant?: 'launch' }) {
  const [isOn] = useBackgroundMotion();
  const classes = ['fx-ambient'];
  if (variant === 'launch') classes.push('fx-ambient-launch');
  if (!isOn) classes.push('fx-ambient-still');
  return (
    <div aria-hidden className={classes.join(' ')}>
      <span />
      <span />
      <span />
      {isOn && LIGHTS.map((light, i) => <i key={i} style={light} />)}
    </div>
  );
}
