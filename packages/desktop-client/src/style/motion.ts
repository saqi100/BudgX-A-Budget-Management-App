import { Globals } from 'react-spring';

const KEY = 'budgx.animations';
/** How long a sheet or a message takes to leave (see modern.css). */
const EXIT_MS = 200;

/** Whether the app's entrance animations are on (they are by default). */
export function isMotionEnabled() {
  return localStorage.getItem(KEY) !== 'off';
}

export function setMotionEnabled(isOn: boolean) {
  localStorage.setItem(KEY, isOn ? 'on' : 'off');
  applyMotionPref();
}

/** True when nothing should move: switched off here or on the device. */
export function isStill() {
  return (
    !isMotionEnabled() ||
    Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  );
}

/** Runs `action` once a leaving sheet or message has gone. */
export function afterExit(action: () => void) {
  if (isStill()) action();
  else setTimeout(action, EXIT_MS);
}

/** Turns every animation off with a class on <html> (see modern.css). */
export function applyMotionPref() {
  document.documentElement.classList.toggle('fx-off', !isMotionEnabled());
  Globals.assign({ skipAnimation: isStill() });
}

// Apply the saved choice as soon as the app loads.
applyMotionPref();
