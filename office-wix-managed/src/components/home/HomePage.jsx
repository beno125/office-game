import { useEffect, useRef, useState } from "react";
import { createHomeScene, HOME_SCENE } from "./homeScene.js";
import { loadWixFonts } from "../game/ui/fonts.js";
import "./home.css";

/**
 * The entry page (game/GamePage.jsx START_PAGE): a dark opening (homeScene.js), the logo (the menu's icon) giving its place
 * to the car's air intake, the name lit behind it, then the way into the game. The game's rooms are a surprise: nothing here names or shows them (and
 * nothing links to the about page, which does). A click, a key or a scroll takes it on to its end. From there two short
 * screens to scroll to: the car turns out tiny, then it's yours to drive.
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
  const [screen, setScreen] = useState(0); // the one on screen
  const scrollRef = useRef(null);
  const screenRefs = useRef([]);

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
          if (failed || (last === "failed" && t < A.swap)) return;
          go(t >= A.end ? "end" : t >= A.swap ? "swap" : t >= A.wake ? "awake" : t >= A.logo ? "logo" : "dark");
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
      // (the car still on its way: the way in meanwhile, and the opening goes on if it comes)
      if (last !== "end" && last !== "swap") go("failed");
    }, HOME_READY_MAX_MS);

    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) scene.skip();
    const skip = (ev) => {
      if (ev.type === "keydown" && (ev.key === "Tab" || ev.metaKey || ev.ctrlKey || ev.altKey)) return;
      scene.skip();
    };
    const kinds = ["pointerdown", "keydown", "wheel", "touchmove"];
    kinds.forEach((k) => window.addEventListener(k, skip, { passive: true }));
    // the page's place: a whole number in the middle of each screen
    const scroller = scrollRef.current;
    const onScroll = () => {
      const vh = scroller.clientHeight;
      const mid = scroller.scrollTop + vh / 2;
      const mids = screenRefs.current.map((el) => [el.offsetTop + vh / 2, el.offsetTop + el.offsetHeight - vh / 2]);
      let p = 0;
      mids.forEach(([a], i) => {
        if (mid >= a - 1) p = i;
        else if (i > 0 && mid > mids[i - 1][1]) p = i - 1 + (mid - mids[i - 1][1]) / Math.max(a - mids[i - 1][1], 1);
      });
      scene.setScroll(p);
      setScreen(Math.round(p));
    };
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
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
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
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
      <div ref={scrollRef} className="home-scroll" tabIndex={-1}>
        <section ref={(el) => (screenRefs.current[0] = el)} className="home-screen" />
        <section ref={(el) => (screenRefs.current[1] = el)} className={`home-screen is-tiny${screen === 1 ? " is-on" : ""}`}>
          <div className="home-text">
            <h2>
              You’re very small.
              <br />
              Everything else isn’t.
            </h2>
          </div>
        </section>
        <section ref={(el) => (screenRefs.current[2] = el)} className={`home-screen is-wheel${screen === 2 ? " is-on" : ""}`}>
          <div className="home-text">
            <h2>Take the wheel.</h2>
            <p className="home-keys">
              <kbd>←</kbd>
              <kbd>↑</kbd>
              <kbd>↓</kbd>
              <kbd>→</kbd>
              <span>drive</span>
              <kbd className="home-space">Space</kbd>
              <span>brake</span>
            </p>
            <p className="home-drag">Drag from the car to drive</p>
          </div>
        </section>
      </div>
      <div className="home-grain" aria-hidden />
      <button type="button" className="home-go" onClick={play} disabled={!open} tabIndex={open ? 0 : -1}>
        <span>Go drive</span>
      </button>
      <div className={`home-more${screen > 0 ? " is-off" : ""}`} aria-hidden />
      <div className="home-fade" aria-hidden />
    </main>
  );
}
