import { useEffect, useRef, useState } from "react";
import { ABOUT_SECTIONS, ABOUT_WORLDS, ABOUT_STACK, ABOUT_STATS } from "./aboutContent.js";
import { createAboutScene } from "./aboutScene.js";
import { createAboutEngine } from "./aboutEngine.js";
import { SCENE_ROUTES } from "../game/sceneRoutes.js";
import "./about.css";

/** A section's text fades in this close to its place (in screen heights). */
const ABOUT_REVEAL_RANGE = 0.55;
/** The car's drive-off before the game opens (the page fades out with it), ms. */
const ABOUT_LEAVE_FADE_MS = 900;

const hex = (n) => `#${n.toString(16).padStart(6, "0")}`;
const WORLDS_INDEX = ABOUT_SECTIONS.findIndex((s) => s.id === "worlds");

function pagePath(path) {
  const base = String(import.meta.env.BASE_URL || "/").replace(/\/$/, "");
  return `${base}${path}`;
}

export default function AboutPage() {
  const canvasRef = useRef(null);
  const scrollRef = useRef(null);
  const sectionRefs = useRef([]);
  const sceneRef = useRef(null);
  const engineRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [active, setActive] = useState(0);
  const [world, setWorld] = useState(0);
  const [revving, setRevving] = useState(false);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const sections = ABOUT_SECTIONS.map((s) => ({ ...s, shot: { ...s.shot } }));
    const scene = createAboutScene({ canvas: canvasRef.current, sections, onReady: () => setReady(true) });
    sceneRef.current = scene;
    engineRef.current = createAboutEngine();
    const scroller = scrollRef.current;
    let holds = [];
    let lastTop = scroller.scrollTop;
    let lastT = performance.now();
    let lastActive = -1;
    let lastWorld = -1;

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
      });

      const a = Math.round(p);
      if (a !== lastActive) {
        lastActive = a;
        setActive(a);
      }
      const wh = holds[WORLDS_INDEX];
      if (wh) {
        const f = (center - wh.start) / Math.max(wh.end - wh.start, 1);
        const w = Math.max(0, Math.min(ABOUT_WORLDS.length - 1, Math.floor(f * ABOUT_WORLDS.length)));
        if (w !== lastWorld) {
          lastWorld = w;
          setWorld(w);
          scene.setWorld(WORLDS_INDEX, ABOUT_WORLDS[w]);
        }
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
      engineRef.current?.dispose();
    };
  }, []);

  const accent = hex(
    ABOUT_SECTIONS[active]?.id === "worlds" ? ABOUT_WORLDS[world].accent : ABOUT_SECTIONS[active]?.shot.accent ?? 0x8b5cff,
  );

  const scrollToSection = (i) => {
    const el = sectionRefs.current[i];
    scrollRef.current?.scrollTo({ top: el.offsetTop, behavior: "smooth" });
  };

  const onPointerDown = (e) => {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    if (e.target.closest("a, button, .about-card")) return;
    sceneRef.current?.startDrag(e.clientX);
  };

  const revStart = () => {
    setRevving(true);
    sceneRef.current?.setRev(true);
    engineRef.current?.press();
  };
  const revEnd = () => {
    setRevving(false);
    sceneRef.current?.setRev(false);
    engineRef.current?.release();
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
        style={{ height: `${(s.pin || 1) * 100}vh` }}
      >
        <div className="about-sticky">
          <div className="about-panel">{children}</div>
        </div>
      </section>
    );
  };

  return (
    <div
      className={`about-root${ready ? " is-ready" : ""}${leaving ? " is-leaving" : ""}`}
      style={{ "--accent": accent }}
    >
      <canvas ref={canvasRef} className="about-canvas" />
      <div className="about-vignette" />

      <header className="about-topbar">
        <a className="about-wordmark" href={pagePath(SCENE_ROUTES.game)}>
          OFFICE<span>GAME</span>
        </a>
        <button type="button" className="about-topbar-play" onClick={() => play()}>
          Play the game <span aria-hidden>→</span>
        </button>
      </header>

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

      <div className="about-scroll" ref={scrollRef} onPointerDown={onPointerDown}>
        {panel(
          "intro",
          <>
            <span className="about-kicker">About the project</span>
            <h1 className="about-title">
              Office
              <br />
              Game
            </h1>
            <p className="about-lead">
              A tiny monster truck loose in three real rooms. Built for the browser, from the first polygon to the last
              sound.
            </p>
            <div className="about-hint">
              <span className="about-mouse" aria-hidden />
              Scroll to explore · drag to spin the car
            </div>
          </>,
        )}

        {panel(
          "idea",
          <>
            <span className="about-kicker">01 — The idea</span>
            <h2>What if your desk was a race track?</h2>
            <p>
              Office Game is a 3D driving game that runs in a browser tab. You drive a small monster truck through
              everyday spaces seen at toy scale: notebooks become ramps, a keyboard becomes a road and a coffee cup is
              an obstacle.
            </p>
            <p>Every room has its own cinematic intro, its own music and its own surprises.</p>
          </>,
        )}

        {panel(
          "worlds",
          <>
            <span className="about-kicker">02 — Three worlds</span>
            <div className="about-world-count">
              <strong>{String(world + 1).padStart(2, "0")}</strong> / {String(ABOUT_WORLDS.length).padStart(2, "0")}
            </div>
            <h2 key={world} className="about-swap">
              {ABOUT_WORLDS[world].name}
            </h2>
            <p key={`t${world}`} className="about-swap">
              {ABOUT_WORLDS[world].text}
            </p>
            <ol className="about-world-list">
              {ABOUT_WORLDS.map((w, i) => (
                <li key={w.name} className={i === world ? "is-active" : ""} style={{ "--c": hex(w.accent) }}>
                  {w.name}
                </li>
              ))}
            </ol>
          </>,
        )}

        {panel(
          "blender",
          <>
            <span className="about-kicker">03 — Modeled in Blender</span>
            <h2>Built polygon by polygon</h2>
            <p>
              The car and the rooms were modeled, textured and baked in Blender, then exported as compressed glTF so
              whole rooms stream into the browser in seconds. This is the game's own car, taken apart.
            </p>
            <ul className="about-chips">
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
            <h2>Real time, every frame</h2>
            <p>
              Everything is drawn live with three.js on WebGL: physically based materials and reflections, bloom on
              every light, custom shaders for flames, sparks and portals, and cannon-es physics under the car, the
              ramps and the falling props.
            </p>
            <ul className="about-chips">
              <li>WebGL</li>
              <li>PBR</li>
              <li>Bloom</li>
              <li>Shaders</li>
              <li>Physics</li>
            </ul>
          </>,
        )}

        {panel(
          "sound",
          <>
            <span className="about-kicker">05 — Sound</span>
            <h2>An engine you can hear</h2>
            <p>
              The engine is mixed live with the Web Audio API from recorded layers (idle, revs, gear shifts, tyre
              squeal), and each room's music is timed to the beat of its intro and countdown.
            </p>
            <button
              type="button"
              className={`about-rev${revving ? " is-on" : ""}`}
              onPointerDown={revStart}
              onPointerUp={revEnd}
              onPointerLeave={() => revving && revEnd()}
              onPointerCancel={revEnd}
              onKeyDown={(e) => (e.key === " " || e.key === "Enter") && !e.repeat && revStart()}
              onKeyUp={(e) => (e.key === " " || e.key === "Enter") && revEnd()}
            >
              <span className="about-rev-meter" />
              Hold to rev
            </button>
            <small className="about-note">Sound plays only while you hold it.</small>
          </>,
        )}

        {panel(
          "stack",
          <>
            <span className="about-kicker">06 — The stack</span>
            <h2>Tools of the trade</h2>
            <div className="about-cards">
              {ABOUT_STACK.map((t) => (
                <div
                  key={t.name}
                  className="about-card"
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
          "claude",
          <>
            <span className="about-kicker">07 — Made with Claude Code</span>
            <h2>Built in conversation</h2>
            <p>
              The game was written with Claude Code as a pair programmer: describe a feature, try it in the browser,
              refine it. Cameras, physics, cinematic intros, the sound engine, and this page.
            </p>
            <dl className="about-stats">
              {ABOUT_STATS.map((s) => (
                <div key={s.label}>
                  <dt>{s.value}</dt>
                  <dd>{s.label}</dd>
                </div>
              ))}
            </dl>
          </>,
        )}

        {panel(
          "play",
          <>
            <span className="about-kicker">Your turn</span>
            <h2 className="about-title about-title-sm">Ready to drive?</h2>
            <button type="button" className="about-play" onClick={() => play()}>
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
