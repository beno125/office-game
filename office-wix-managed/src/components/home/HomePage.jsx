import { useEffect, useRef, useState } from "react";
import { createHomeScene, HOME_SCENE } from "./homeScene.js";
import { loadWixFonts } from "../game/ui/fonts.js";
import "./home.css";

/**
 * The entry page (game/GamePage.jsx START_PAGE): a dark opening (homeScene.js), the logo (the menu's icon) giving its place
 * to the car's air intake, the name lit behind it, then the way into the game. The game's rooms are a surprise: nothing here names or shows them (and
 * nothing links to the about page, which does). A click, a key or a scroll takes it on to its end.
 */

/** The logo waits for its font at most this long (ms). */
const HOME_FONT_WAIT_MS = 900;
/** The way into the game is there at the latest after this long, whatever has loaded (ms). */
const HOME_READY_MAX_MS = 14000;
/** The car's drive-off before the game opens (the page fades out with it), ms. */
const HOME_LEAVE_FADE_MS = 900;

/** onStartPlay: into the game, on this same page. onFail: no 3D here (no WebGL): the classic start screen instead. */
export default function HomePage({ onStartPlay, onFail }) {
  const canvasRef = useRef(null);
  const sceneRef = useRef(null);
  const [stage, setStage] = useState("dark"); // dark | logo | awake | swap | end | failed
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    loadWixFonts();
    const A = HOME_SCENE.at;
    let last = "dark";
    let failed = false;
    const go = (s) => {
      if (s !== last) setStage((last = s));
    };
    let scene;
    try {
      scene = createHomeScene({
        canvas: canvasRef.current,
        onTime: (t) => {
          if (!failed) go(t >= A.end ? "end" : t >= A.swap ? "swap" : t >= A.balls + 0.6 ? "awake" : t >= A.logo ? "logo" : "dark");
        },
        // no car: the logo stays, with the way in
        onFail: () => {
          failed = true;
          go("failed");
        },
      });
    } catch (err) {
      console.warn("[home] no 3D, the classic start screen instead", err);
      onFail?.();
      return undefined;
    }
    sceneRef.current = scene;
    let alive = true;
    const font = document.fonts?.load?.('800 40px "Wix Madefor Display"') ?? Promise.resolve();
    Promise.race([font, new Promise((r) => setTimeout(r, HOME_FONT_WAIT_MS))])
      .catch(() => {})
      .then(() => alive && scene.start());
    const late = setTimeout(() => {
      if (last !== "end" && last !== "swap") {
        failed = true;
        go("failed");
      }
    }, HOME_READY_MAX_MS);

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) scene.skip();
    const skip = (ev) => {
      if (ev.type === "keydown" && (ev.key === "Tab" || ev.metaKey || ev.ctrlKey || ev.altKey)) return;
      scene.skip();
    };
    const kinds = ["pointerdown", "keydown", "wheel", "touchmove"];
    kinds.forEach((k) => window.addEventListener(k, skip, { passive: true }));
    // back here from the game by the browser's Back (the page kept as it was left, faded out): afresh
    const onPageShow = (ev) => {
      if (ev.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    return () => {
      alive = false;
      clearTimeout(late);
      kinds.forEach((k) => window.removeEventListener(k, skip));
      window.removeEventListener("pageshow", onPageShow);
      scene.dispose();
    };
  }, []);

  const play = () => {
    if (leaving) return;
    setLeaving(true);
    sceneRef.current?.driveAway();
    setTimeout(() => {
      // the game opens on this same page: this scene's graphics memory let go first (the game needs it)
      const gl = canvasRef.current?.getContext("webgl2");
      onStartPlay?.();
      setTimeout(() => gl?.getExtension("WEBGL_lose_context")?.loseContext(), 0);
    }, HOME_LEAVE_FADE_MS);
  };

  const open = stage === "end" || stage === "failed";
  return (
    <main className={`home is-${stage}${leaving ? " is-leaving" : ""}`}>
      <canvas ref={canvasRef} className="home-canvas" aria-hidden />
      <div className="home-vignette" aria-hidden />
      <h1 className="home-logo" aria-label="Office Game">
        {/* the menu's icon (game/ui/GameMenu.jsx AirIntakeIcon): the car's air intake in lines */}
        <svg viewBox="0 0 44 24" aria-hidden>
          <rect x="1" y="1" width="42" height="22" rx="11" ry="11" className="home-line" style={{ "--len": 110 }} />
          {[10, 22, 34].map((cx, i) => (
            <g key={cx} style={{ "--i": i }}>
              <circle cx={cx} cy="12" r="5.2" className="home-line" style={{ "--len": 33 }} />
              <circle className="home-cap" cx={cx} cy="12" r="3.3" />
            </g>
          ))}
        </svg>
        <span className="home-name">Office Game</span>
      </h1>
      <div className="home-grain" aria-hidden />
      <button type="button" className="home-go" onClick={play} disabled={!open} tabIndex={open ? 0 : -1}>
        <span>Go drive</span>
      </button>
      <div className="home-fade" aria-hidden />
    </main>
  );
}
