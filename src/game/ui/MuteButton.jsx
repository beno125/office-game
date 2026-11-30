import { useEffect, useState } from "react";
import { isSoundMuted, onSoundMutedChange, setSoundMuted } from "../soundMute.js";
import "./ui.css";
import "./muteButton.css";

/**
 * Sound on / off, bottom left: a white outline speaker like the menu icon; muted, its waves fold away and a cross
 * takes their place. Remembered across visits (soundMute.js).
 */
export default function MuteButton() {
  const [muted, setMuted] = useState(isSoundMuted);
  useEffect(() => onSoundMutedChange(setMuted), []);

  return (
    <button
      type="button"
      className={"wx-mute" + (muted ? " is-muted" : "")}
      aria-label={muted ? "Unmute sound" : "Mute sound"}
      aria-pressed={muted}
      onClick={(e) => {
        setSoundMuted(!muted);
        // a mouse / touch press: let go of focus, so Space (the brake) does not toggle it again
        if (e.detail > 0) e.currentTarget.blur();
      }}
    >
      <svg className="wx-mute-icon" viewBox="0 0 24 24" aria-hidden="true">
        <path className="wx-mute-speaker" d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" />
        <path className="wx-mute-wave wx-mute-wave-1" d="M15.2 9.6a3.4 3.4 0 0 1 0 4.8" />
        <path className="wx-mute-wave wx-mute-wave-2" d="M17.6 7.2a6.8 6.8 0 0 1 0 9.6" />
        <path className="wx-mute-cross" d="M15.5 9.5l5 5M20.5 9.5l-5 5" />
      </svg>
    </button>
  );
}
