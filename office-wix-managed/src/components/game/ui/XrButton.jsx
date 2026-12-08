/**
 * "Enter VR" (top centre): only in a headset's browser (a Meta Quest's; or with "?vr" in the address), gameXR.js.
 * Anywhere else it isn't there at all. Until VR can start it says why (loading / not supported).
 */
import { useEffect, useState } from "react";
import { enterXr, getXrStatus, isXrPresenting, subscribeXr } from "../xr/gameXR.js";
import "./ui.css";
import "./xrButton.css";

const LABELS = { ready: "Enter VR", loading: "VR: loading…", unsupported: "VR not available here" };

/** Re-renders on VR changes, and every second (the level registers once it has loaded). */
export function useXrStatus() {
  const [, setTick] = useState(0);
  useEffect(() => subscribeXr(() => setTick((n) => n + 1)), []);
  useEffect(() => {
    const id = window.setInterval(() => setTick((n) => n + 1), 1000);
    return () => window.clearInterval(id);
  }, []);
  return getXrStatus();
}

export function XrEnterButton({ className = "", onBeforeEnter = null }) {
  const status = useXrStatus();
  if (status === "off" || isXrPresenting()) return null;
  return (
    <button
      type="button"
      className={"wx-btn wx-btn-primary wx-btn-sm " + className}
      disabled={status !== "ready"}
      onClick={(e) => {
        e.currentTarget.blur();
        onBeforeEnter?.(); // e.g. the Controls panel closes (and the level runs again) first
        enterXr();
      }}
    >
      {LABELS[status]}
    </button>
  );
}

export default function XrButton() {
  return <XrEnterButton className="wx-xr-btn" />;
}
