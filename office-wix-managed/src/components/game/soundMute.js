/**
 * The game's sound on / off, shared by the mute button (ui/MuteButton.jsx) and the sound modules
 * (carEngineSound.js). Remembered in this browser across visits when storage is available.
 */

const MUTE_STORAGE_KEY = "office-game-muted";

let muted = false;
try {
  muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
} catch {
  // storage blocked (private mode, say): start with sound on
}
const listeners = new Set();

export function isSoundMuted() {
  return muted;
}

export function setSoundMuted(on) {
  const next = Boolean(on);
  if (next === muted) return;
  muted = next;
  try {
    window.localStorage.setItem(MUTE_STORAGE_KEY, muted ? "1" : "0");
  } catch {
    // not remembered, still applied
  }
  listeners.forEach((fn) => fn(muted));
}

/** Calls `fn(muted)` on every change; returns the unsubscribe. */
export function onSoundMutedChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
