import { useEffect, useRef, useState } from "react";
import { HOME_SECTIONS } from "./homeContent.js";
import { createAboutScene } from "../about/aboutScene.js";
import { createAboutText } from "../about/aboutText.js";
import { SCENE_ROUTES } from "../game/sceneRoutes.js";
import { loadWixFonts } from "../game/ui/fonts.js";
import "../about/about.css";
import "./home.css";

/**
 * The entry page, trial version (game/GamePage.jsx START_PAGE): a copy of the about page (../about/AboutPage.jsx) with
 * its own sections (homeContent.js), the way into the game on its first screen. The scene, the text's physics and the
 * base styles are the about page's own (../about).
 */

/** The page is shown at the latest after this long, the car or not (ms): the way into the game is never held up. */
const HOME_READY_MAX_MS = 12000;
/** A section's text comes in this close to its place (in screen heights). */
const ABOUT_REVEAL_RANGE = 0.55;
/** A section's height in screen heights (its text held still and sharp for all but the first and last half screen). */
const ABOUT_PIN = 2.2;
// how fast the page may move on (what's shown chasing the scroll): screens / s at most, eased in (1/s); more than
// `far` sections behind, `catchUp` screens / s more for each section beyond
const ABOUT_PACE = { speed: 1.5, ease: 6, far: 1.5, catchUp: 2.5 };
/** Scrolling on down past a section, the page waits in it until it has been shown this long (its `hold`, s), so
 * its action plays through (musa and the ducks, Mister Spot, the cups, the rockets); `near` (share of the screen):
 * shown within this of its middle counts as being in it. */
const ABOUT_DWELL = { near: 0.6, max: 22 }; // (max: s at most it waits for a section's action to play out, aboutScene busy())
/** The car's drive-off before the game opens (the page fades out with it), ms. */
const ABOUT_LEAVE_FADE_MS = 900;

const hex = (n) => `#${n.toString(16).padStart(6, "0")}`;

function pagePath(path) {
  const base = String(import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return `${base}${path}`;
}

/**
 *   onStartPlay  into the office, on this same page (as from the classic start screen)
 *   onFail       no 3D here (no WebGL): the classic start screen instead
 */
export default function HomePage({ onStartPlay, onFail }) {
  const rootRef = useRef(null);
  const canvasRef = useRef(null);
  const scrollRef = useRef(null);
  const sectionRefs = useRef([]);
  const sceneRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(0);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const text = createAboutText(rootRef.current);
    loadWixFonts(); // the entry page's fonts
    let scene;
    try {
      scene = createAboutScene({
        canvas: canvasRef.current,
        sections: HOME_SECTIONS,
        text,
        getSectionEls: () => sectionRefs.current,
        onReady: () => setReady(true),
      });
    } catch (err) {
      console.warn("[home] no 3D, the classic start screen instead", err);
      onFail?.();
      return undefined;
    }
    const readyTimer = setTimeout(() => setReady(true), HOME_READY_MAX_MS);
    // back here from a level by the browser's Back (the page kept as it was left, faded out): afresh
    const onPageShow = (ev) => {
      if (ev.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onPageShow);
    sceneRef.current = scene;
    const scroller = scrollRef.current;
    let holds = [];
    let lastTop = scroller.scrollTop;
    let lastT = performance.now();
    let lastActive = -1;

    const measure = () => {
      const vh = scroller.clientHeight;
      holds = sectionRefs.current.map((el) => {
        const start = el.offsetTop + vh / 2;
        return { start, end: Math.max(start, el.offsetTop + el.offsetHeight - vh / 2) };
      });
    };

    // The page moves on at a pace of its own: what's shown (text and scene alike) follows the scroll, but no faster
    // than ABOUT_PACE, so a fast scroll still plays each section through instead of all of it at once.
    let shown = null; // the screen's middle as shown (px down the page)
    let raf = 0;
    let lastFrame = 0;
    const arrived = HOME_SECTIONS.map(() => -1); // when each was reached (ms), -1: not since it was left
    const released = HOME_SECTIONS.map(() => false); // its wait over (it doesn't hold the page again till it's left)
    /** Where the page may go to now: no further down than a section it is still to give its time to. */
    const allowed = (target, now) => {
      const vh = scroller.clientHeight;
      for (let i = 0; i < holds.length; i++) {
        const h = holds[i];
        if (!h) continue;
        const mid = (h.start + h.end) / 2;
        const inIt = shown >= h.start - vh * ABOUT_DWELL.near && shown <= h.end + vh * ABOUT_DWELL.near;
        if (inIt) {
          if (arrived[i] < 0) arrived[i] = now;
        } else if (Math.abs(shown - mid) > (h.end - h.start) / 2 + vh * 1.5) {
          arrived[i] = -1; // well away: watched again next time
          released[i] = false;
        }
        const hold = (HOME_SECTIONS[i].hold || 0) * 1000;
        // its time, and its action played out (Mister Spot's lasers, the crash, the rockets: the scene says), within max
        const since = now - arrived[i];
        const busy = since < ABOUT_DWELL.max * 1000 && scene.busy(i);
        if (inIt && !released[i] && (hold || busy) && target > mid) {
          if (since < hold || busy) return { to: Math.min(target, mid), waiting: true };
          released[i] = true; // (a new pyramid or burst of it coming on as the page moves on doesn't pull it back)
        }
      }
      return { to: target, waiting: false };
    };
    const tick = (now) => {
      raf = 0;
      const vh = scroller.clientHeight;
      const dt = Math.min(Math.max((now - (lastFrame || now)) / 1000, 0), 0.1);
      lastFrame = now;
      if (shown == null) shown = scroller.scrollTop + vh / 2;
      const gate = allowed(scroller.scrollTop + vh / 2, now);
      const target = gate.to;
      const gap = target - shown;
      const section = vh * ABOUT_PIN;
      // its top speed: ABOUT_PACE screens / s, faster when far behind (a jump by the dots, Home / End)
      const max = vh * (ABOUT_PACE.speed + Math.max(0, Math.abs(gap) / section - ABOUT_PACE.far) * ABOUT_PACE.catchUp);
      const step = gap * (1 - Math.exp(-ABOUT_PACE.ease * dt));
      shown += Math.sign(step) * Math.min(Math.abs(step), max * dt);
      if (Math.abs(target - shown) < 0.5) shown = target;
      update(shown);
      if (shown !== target || gate.waiting) raf = requestAnimationFrame(tick);
      else lastFrame = 0;
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    const update = (center = scroller.scrollTop + scroller.clientHeight / 2) => {
      const vh = scroller.clientHeight;
      const top = center - vh / 2;
      const now = performance.now();
      const vel = ((top - lastTop) / Math.max(now - lastT, 1)) * 1000;
      lastTop = top;
      lastT = now;

      let p = 0;
      for (let i = 0; i < holds.length; i++) {
        const h = holds[i];
        if (center < h.start) {
          const prev = holds[i - 1];
          p = prev ? i - 1 + (center - prev.end) / Math.max(h.start - prev.end, 1) : 0;
          break;
        }
        p = i;
        if (center <= h.end) break;
      }
      scene.setScroll(p, vel);

      holds.forEach((h, i) => {
        const d = center < h.start ? h.start - center : center > h.end ? center - h.end : 0;
        const v = 1 - Math.min(d / (vh * ABOUT_REVEAL_RANGE), 1);
        sectionRefs.current[i].style.setProperty("--v", v.toFixed(3));
        // which way it slides: in from below-ish, out the other way
        sectionRefs.current[i].style.setProperty("--dir", center < h.start ? "1" : "-1");
      });

      const a = Math.round(p);
      if (a !== lastActive) {
        lastActive = a;
        setActive(a);
      }
      const total = scroller.scrollHeight - vh;
      // (the progress bar: as shown)
      scroller.parentElement.style.setProperty("--progress", total > 0 ? (top / total).toFixed(4) : "0");
    };

    const onResize = () => {
      measure();
      shown = scroller.scrollTop + scroller.clientHeight / 2;
      update();
    };
    measure();
    update();
    shown = scroller.scrollTop + scroller.clientHeight / 2; // (from where it opens: its first scroll paced too)
    scroller.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(readyTimer);
      window.removeEventListener("pageshow", onPageShow);
      cancelAnimationFrame(raf);
      scroller.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      scene.dispose();
    };
  }, []);

  const accent = hex(HOME_SECTIONS[active]?.look.accent ?? 0x8b5cff);

  const scrollToSection = (i) => {
    const el = sectionRefs.current[i];
    scrollRef.current?.scrollTo({ top: el.offsetTop, behavior: "smooth" });
  };

  const play = (path = SCENE_ROUTES.office) => {
    if (leaving) return;
    setLeaving(true);
    const go = () => {
      if (path !== SCENE_ROUTES.office || !onStartPlay) {
        window.location.assign(pagePath(path));
        return;
      }
      // the office opens on this same page: this scene's graphics memory let go first (the office needs it)
      const gl = canvasRef.current?.getContext("webgl2");
      onStartPlay();
      setTimeout(() => gl?.getExtension("WEBGL_lose_context")?.loseContext(), 0);
    };
    if (sceneRef.current) {
      sceneRef.current.driveAway(() => {});
      setTimeout(go, ABOUT_LEAVE_FADE_MS);
    } else go();
  };

  const ref = (i) => (el) => (sectionRefs.current[i] = el);
  const sec = (id) => HOME_SECTIONS.findIndex((s) => s.id === id);
  const panel = (id, children) => {
    const i = sec(id);
    const s = HOME_SECTIONS[i];
    return (
      <section
        key={id}
        ref={ref(i)}
        className={`about-section about-s-${id}`}
        data-align={s.align}
        data-enter={s.enter || "slide"}
        style={{ height: `${(s.pin || ABOUT_PIN) * 100}vh` }}
      >
        <div className="about-sticky">
          <div className="about-panel">{children}</div>
        </div>
      </section>
    );
  };

  return (
    <div
      ref={rootRef}
      className={`about-root${ready ? " is-ready" : ""}${leaving ? " is-leaving" : ""}`}
      style={{ "--accent": accent }}
    >
      <canvas ref={canvasRef} className="about-canvas" />
      <div className="about-vignette" />
      <div className="about-flash" aria-hidden />

      <header className="about-topbar">
        <button type="button" className="about-wordmark home-wordmark" onClick={() => scrollToSection(0)}>
          OFFICE<span>GAME</span>
        </button>
        <button type="button" className="about-topbar-play" onClick={() => play()}>
          Play the game <span aria-hidden>→</span>
        </button>
      </header>

      <div className="about-hud" aria-hidden>
        <span className="about-hud-count">
          {String(active + 1).padStart(2, "0")} / {String(HOME_SECTIONS.length).padStart(2, "0")}
        </span>
        <span className="about-hud-ruler" />
        <span className="about-hud-label">{HOME_SECTIONS[active]?.nav}</span>
      </div>

      <nav className="about-dots" aria-label="Sections">
        {HOME_SECTIONS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={i === active ? "is-active" : ""}
            onClick={() => scrollToSection(i)}
            aria-label={s.nav}
          >
            <span>{s.nav}</span>
          </button>
        ))}
      </nav>
      <div className="about-progress">
        <span />
      </div>

      <div className="about-scroll" ref={scrollRef}>
        {panel(
          "intro",
          <>
            <span className="about-kicker">A desk-sized driving game</span>
            <h1 className="about-title" data-letters data-phys>
              Office
              <br />
              Game
            </h1>
            <p className="about-lead" data-words data-phys>
              A tiny monster truck loose in three real rooms. Built for the browser, from the first polygon to the last
              sound.
            </p>
            <div className="home-start">
              <button type="button" className="about-play" onClick={() => play()}>
                Go drive
              </button>
              <div className="about-worlds-links">
                or jump into
                <button type="button" onClick={() => play(SCENE_ROUTES.kitchen)}>The Kitchen</button>
                <button type="button" onClick={() => play(SCENE_ROUTES.meetingRoom)}>The Meeting Room</button>
              </div>
            </div>
            <div className="about-hint">
              <span className="about-mouse" aria-hidden />
              Scroll to explore
            </div>
          </>,
        )}

        {panel(
          "idea",
          <>
            <span className="about-kicker">01 — The idea</span>
            <h2 data-letters data-phys>What if your desk was a race track?</h2>
            <p data-words data-phys>
              Office Game is a 3D driving game that runs in a browser tab. You drive a small monster truck through
              everyday spaces seen at toy scale: notebooks become ramps, a keyboard becomes a road and a coffee cup is
              an obstacle.
            </p>
          </>,
        )}

        {panel(
          "worlds",
          <>
            <span className="about-kicker">02 — The rooms</span>
            <h2 data-letters data-phys>Three rooms, one tiny truck</h2>
            <p data-words data-phys>
              An office desk at night, a kitchen countertop and a meeting room gone dark. Each one is played at toy
              scale, with its own cinematic intro, its own music and its own surprises.
            </p>
          </>,
        )}

        {panel(
          "blender",
          <>
            <span className="about-kicker">03 — Modeled in Blender</span>
            <h2 data-letters data-phys>Built polygon by polygon</h2>
            <p data-words data-phys>
              The car and the rooms were modeled, textured and baked in Blender, then exported as compressed glTF so
              whole rooms stream into the browser in seconds. This is the game's own car, taken apart.
            </p>
            <ul className="about-chips" data-phys>
              <li>Modeling</li>
              <li>UV & textures</li>
              <li>Baked lighting</li>
              <li>glTF · Draco</li>
            </ul>
          </>,
        )}

        {panel(
          "three",
          <>
            <span className="about-kicker">04 — Rendered with three.js</span>
            <h2 data-letters data-phys>Real time, every frame</h2>
            <p data-words data-phys>
              Everything is drawn live with three.js on WebGL: physically based materials and reflections, bloom on
              every light, custom shaders for flames, sparks and portals, and cannon-es physics under the car, the
              ramps and the falling props.
            </p>
            <ul className="about-chips" data-phys>
              <li>WebGL</li>
              <li>PBR</li>
              <li>Bloom</li>
              <li>Shaders</li>
              <li>Physics</li>
            </ul>
          </>,
        )}

        {panel(
          "stack",
          <>
            <span className="about-kicker">05 — The stack</span>
            <h2 data-letters data-phys>Tools of the trade</h2>
            <p data-words data-phys>
              The game is built with three.js, React and Claude. The modeling was done in Blender, and the site runs on
              Wix Headless.
            </p>
          </>,
        )}

        {panel(
          "play",
          <>
            <span className="about-kicker">Your turn</span>
            <h2 className="about-title about-title-sm" data-letters data-phys>
              Ready to drive?
            </h2>
            <button type="button" className="about-play" data-phys onClick={() => play()}>
              Start the engine
            </button>
            <div className="about-worlds-links">
              or jump into
              <button type="button" onClick={() => play(SCENE_ROUTES.office)}>The Office</button>
              <button type="button" onClick={() => play(SCENE_ROUTES.kitchen)}>The Kitchen</button>
              <button type="button" onClick={() => play(SCENE_ROUTES.meetingRoom)}>The Meeting Room</button>
            </div>
          </>,
        )}
      </div>

      <div className="about-loading" aria-hidden={ready}>
        <span>Warming up the engine</span>
        <i />
      </div>
      <div className="about-fade" />
    </div>
  );
}
