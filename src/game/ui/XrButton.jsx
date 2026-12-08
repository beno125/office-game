/**
 * "Enter VR" (bottom right): only in a Meta Quest's browser, once the level is shown (gameXR.js). Anywhere else it
 * isn't there at all.
 */
import { useEffect, useState } from "react";
import { enterXr, isXrAvailable, isXrPresenting, subscribeXr } from "../xr/gameXR.js";
import "./ui.css";
import "./xrButton.css";

export default function XrButton() {
  const [, setTick] = useState(0);
  useEffect(() => subscribeXr(() => setTick((n) => n + 1)), []);
  // the level registers after it loads: look again for a short while
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  if (!isXrAvailable() || isXrPresenting()) return null;
  return (
    <button
      type="button"
      className="wx-btn wx-btn-secondary wx-btn-sm wx-xr-btn"
      onClick={(e) => {
        e.currentTarget.blur();
        enterXr();
      }}
    >
      Enter VR
    </button>
  );
}
