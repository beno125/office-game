import { useEffect, useRef, useState } from "react";
import { ABOUT_SECTIONS, ABOUT_STACK } from "./aboutContent.js";
import { createAboutScene } from "./aboutScene.js";
import { createAboutText } from "./aboutText.js";
import { SCENE_ROUTES } from "../game/sceneRoutes.js";
import { loadWixFonts } from "../game/ui/fonts.js";
import "./about.css";

/** A section's text comes in this close to its place (in screen heights). */
const ABOUT_REVEAL_RANGE = 0.55;
/** A section's height in screen heights (its text held still and sharp for all but the first and last half screen). */
const ABOUT_PIN = 2.2;
/** The car's drive-off before the game opens (the page fades out with it), ms. */
const ABOUT_LEAVE_FADE_MS = 900;

/** The crosses over the screen: a 5 × 4 grid (% of the screen). */

const hex = (n) => `#${n.toString(16).padStart(6, "0")}`;

function pagePath(path) {
  const base = String(import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return `${base}${path}`;
}

export default function AboutPage() {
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
    const scene = createAboutScene({
      canvas: canvasRef.current,
      sections: ABOUT_SECTIONS,
      text,
      getSectionEls: () => sectionRefs.current,
      onReady: () => setReady(true),
    });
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

    const update = () => {
      const vh = scroller.clientHeight;
      const top = scroller.scrollTop;
      const center = top + vh / 2;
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
      scroller.parentElement.style.setProperty("--progress", total > 0 ? (top / total).toFixed(4) : "0");
    };

    const onResize = () => {
      measure();
      update();
    };
    measure();
    update();
    scroller.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      scroller.removeEventListener("scroll", update);
      window.removeEventListener("resize", onResize);
      scene.dispose();
    };
  }, []);

  const accent = hex(ABOUT_SECTIONS[active]?.look.accent ?? 0x8b5cff);

  const scrollToSection = (i) => {
    const el = sectionRefs.current[i];
    scrollRef.current?.scrollTo({ top: el.offsetTop, behavior: "smooth" });
  };

  const play = (path = SCENE_ROUTES.office) => {
    if (leaving) return;
    setLeaving(true);
    const go = () => window.location.assign(pagePath(path));
    if (sceneRef.current) {
      sceneRef.current.driveAway(() => {});
      setTimeout(go, ABOUT_LEAVE_FADE_MS);
    } else go();
  };

  const ref = (i) => (el) => (sectionRefs.current[i] = el);
  const sec = (id) => ABOUT_SECTIONS.findIndex((s) => s.id === id);
  const panel = (id, children) => {
    const i = sec(id);
    const s = ABOUT_SECTIONS[i];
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
        <a className="about-wordmark" href={pagePath(SCENE_ROUTES.game)}>
          OFFICE<span>GAME</span>
        </a>
        <button type="button" className="about-topbar-play" onClick={() => play()}>
          Play the game <span aria-hidden>→</span>
        </button>
      </header>

      <div className="about-hud" aria-hidden>
        <span className="about-hud-count">
          {String(active + 1).padStart(2, "0")} / {String(ABOUT_SECTIONS.length).padStart(2, "0")}
        </span>
        <span className="about-hud-ruler" />
        <span className="about-hud-label">{ABOUT_SECTIONS[active]?.nav}</span>
      </div>

      <nav className="about-dots" aria-label="Sections">
        {ABOUT_SECTIONS.map((s, i) => (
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
            <span className="about-kicker">About the project</span>
            <h1 className="about-title" data-letters data-phys>
              Office
              <br />
              Game
            </h1>
            <p className="about-lead" data-words data-phys>
              A tiny monster truck loose in three real rooms. Built for the browser, from the first polygon to the last
              sound.
            </p>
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
            <div className="about-cards">
              {ABOUT_STACK.map((t) => (
                <div
                  key={t.name}
                  className="about-card"
                  data-phys
                  style={{ "--c": hex(t.accent) }}
                  onPointerEnter={() => sceneRef.current?.setAccentOverride(t.accent)}
                  onPointerLeave={() => sceneRef.current?.setAccentOverride(null)}
                >
                  <strong>{t.name}</strong>
                  <span>{t.role}</span>
                </div>
              ))}
            </div>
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
