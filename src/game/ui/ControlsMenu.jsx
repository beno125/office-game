/**
 * "Controls" (bottom left, next to the mute button; "Skip intro" moves right of it): a button on every level that
 * opens a panel like the game menu's (a side panel on desktop, a centred one on touch devices; the level paused
 * while it's open) with what the level is about and its controls, the keys and the mouse drawn as thin white
 * outlines like the office's arrow keys guide (ControlsGuide.jsx), the key that does the level's main thing in its
 * violet → pink neon.
 *
 *   level    its route (SCENE_ROUTES.*): which controls and text
 *   onPause  (paused) => void — stop / restart the level's loop (the game menu's)
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { SCENE_ROUTES } from "../sceneRoutes.js";
import { RACE_LAPS } from "../../kitchen/kitchenRace.js";
import { isTouchDevice } from "../touch/touchDrive.js";
import { isQuestBrowser } from "../xr/gameXR.js";
import { XrEnterButton } from "./XrButton.jsx";
import "./ui.css";
import "./gameMenu.css";
import "./controlsMenu.css";

/** The panel's close animation (ms, as the game menu's: gameMenu.css), centred (touch) / side panel (desktop). */
const CLOSE_MS = 180;
const SIDE_CLOSE_MS = 280;
const SIDE_PANEL_MEDIA = "(hover: hover) and (pointer: fine)";
/** Class on <body> while the level is paused (the HUD's CSS animations hold too: gameMenu.css). */
const PAUSED_BODY_CLASS = "wx-game-paused";

/** The outline drawings (SVG units): line width, key size, gap and corner radius, as the arrow keys guide. */
const LINE = 1.5;
const K = 30;
const GAP = 5;
const R = 6;
/** The drawings' size on screen: × their SVG units (the lines stay 1.5px). */
const DRAW_SCALE = 1.4;
const NEON_FROM = "#9b4dff";
const NEON_TO = "#ff2fb3";

/** In VR (a Meta Quest only, gameXR.js): the controllers, as rows of text. */
const XR_ROWS = [
  ["Either stick", "Drive that way: push where you want to go (toward the car's back: reverse)"],
  ["A", "Brake"],
  ["B", "Switch view: the room · behind the car"],
  ["Y", "Back to the game camera's place"],
  ["X", "Frame-rate meter on / off"],
];

/** Each level: its name, what it's about, and its controls (rows: a drawing and what it does). */
const LEVELS = {
  [SCENE_ROUTES.office]: {
    name: "Office",
    about:
      "Explore the office desk and knock things around. Park on the wireless charger to open the drawer, then drive off the desk into its glowing portal to reach the next level.",
    keys: [
      { draw: "arrows", text: "Drive", sub: "or W A S D" },
      { draw: "space", text: "Brake" },
      { draw: "keys", labels: ["1", "2"], text: "Game camera · chase camera" },
    ],
    touch: ["Drag from the car to drive", "Drag behind it to reverse", "Tap the car to brake"],
  },
  [SCENE_ROUTES.kitchen]: {
    name: "Kitchen",
    about: `Race around the kitchen table against the other cars. First to finish ${RACE_LAPS} laps wins!`,
    keys: [
      { draw: "arrows", text: "Drive", sub: "or W A S D" },
      { draw: "space", text: "Brake" },
      { draw: "key", label: "R", text: "Restart the race" },
      { draw: "keys", labels: ["1", "2"], text: "Car camera · chase camera" },
    ],
    touch: ["Drag from the car to drive", "Drag behind it to reverse", "Tap the car to brake"],
  },
  [SCENE_ROUTES.meetingRoom]: {
    name: "Meeting Room Madness",
    about:
      "Push your rivals off the table. Last car standing wins! Every car carries a rocket launcher: mark a target on the table and fire. Watch out, the rivals fire back.",
    keys: [
      { draw: "arrows", text: "Drive", sub: "or W A S D" },
      { draw: "space", text: "Brake" },
      { draw: "mouse", button: "right", text: "Mark a target on the table", sub: "click again to clear it" },
      { draw: "mouse", button: "left", text: "Fire a rocket" },
      { draw: "key", label: "1", text: "Car camera" },
    ],
    touch: ["Drag from the car to drive", "Drag behind it to reverse", "Tap the car to brake"],
  },
};

function NeonDefs({ id }) {
  return (
    <defs>
      <linearGradient id={`${id}-neon`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor={NEON_FROM} />
        <stop offset="1" stopColor={NEON_TO} />
      </linearGradient>
    </defs>
  );
}

const stroke = { fill: "none", strokeWidth: LINE, strokeLinecap: "round", strokeLinejoin: "round", vectorEffect: "non-scaling-stroke" };

function Key({ x, y, w = K, h = K, label, neon }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={R} ry={R} stroke={neon || "#fff"} {...stroke} />
      {label ? (
        <text x={x + w / 2} y={y + h / 2} className="wx-cmenu-keytext" textAnchor="middle" dominantBaseline="central">
          {label}
        </text>
      ) : null}
    </g>
  );
}

/** Minimal outline arrow (shaft + head) in a key, pointing `dir`. */
function Arrow({ x, y, dir }) {
  const cx = x + K / 2;
  const cy = y + K / 2;
  const L = 6;
  const H = 4;
  const a = ({ up: 0, right: 90, down: 180, left: 270 }[dir] * Math.PI) / 180;
  const c = Math.cos(a);
  const s = Math.sin(a);
  const tr = (px, py) => `${(cx + px * c - py * s).toFixed(2)} ${(cy + px * s + py * c).toFixed(2)}`;
  const d = [
    [0, L, 0, -L],
    [-H, -L + H, 0, -L],
    [H, -L + H, 0, -L],
  ]
    .map(([x1, y1, x2, y2]) => `M ${tr(x1, y1)} L ${tr(x2, y2)}`)
    .join(" ");
  return <path d={d} stroke="#fff" {...stroke} />;
}

function ArrowsDrawing() {
  const W = 3 * K + 2 * GAP + 2;
  const H = 2 * K + GAP + 2;
  const keys = { up: [1 + K + GAP, 1], left: [1, 1 + K + GAP], down: [1 + K + GAP, 1 + K + GAP], right: [1 + 2 * (K + GAP), 1 + K + GAP] };
  return (
    <svg className="wx-cmenu-svg" viewBox={`0 0 ${W} ${H}`} style={{ width: W * DRAW_SCALE }} aria-hidden="true">
      {Object.entries(keys).map(([dir, [x, y]]) => (
        <g key={dir}>
          <Key x={x} y={y} />
          <Arrow x={x} y={y} dir={dir} />
        </g>
      ))}
    </svg>
  );
}

function SpaceDrawing() {
  const w = 3 * K + 2 * GAP;
  return (
    <svg className="wx-cmenu-svg" viewBox={`0 0 ${w + 2} ${K + 2}`} style={{ width: (w + 2) * DRAW_SCALE }} aria-hidden="true">
      <Key x={1} y={1} w={w} label="Space" />
    </svg>
  );
}

function KeysDrawing({ labels, id, neon }) {
  const W = labels.length * K + (labels.length - 1) * GAP + 2;
  return (
    <svg className="wx-cmenu-svg" viewBox={`0 0 ${W} ${K + 2}`} style={{ width: W * DRAW_SCALE }} aria-hidden="true">
      {neon ? <NeonDefs id={id} /> : null}
      {labels.map((l, i) => (
        <Key key={l} x={1 + i * (K + GAP)} y={1} label={l} neon={neon ? `url(#${id}-neon)` : null} />
      ))}
    </svg>
  );
}

/** An outline mouse: its body, the two buttons' split, the wheel; the button that does it in the neon. */
function MouseDrawing({ button, id }) {
  const W = 40;
  const H = 58;
  const x0 = 4;
  const y0 = 2;
  const w = 32;
  const h = 52;
  const r = 16;
  const mid = x0 + w / 2;
  const split = y0 + 22;
  // the pressed button's outline: from the middle of its top round to the split line
  const left = `M ${mid} ${y0} L ${mid} ${split} L ${x0} ${split} L ${x0} ${y0 + r} A ${r} ${r} 0 0 1 ${mid} ${y0}`;
  const right = `M ${mid} ${y0} A ${r} ${r} 0 0 1 ${x0 + w} ${y0 + r} L ${x0 + w} ${split} L ${mid} ${split} Z`;
  return (
    <svg className="wx-cmenu-svg" viewBox={`0 0 ${W} ${H}`} style={{ width: W * DRAW_SCALE }} aria-hidden="true">
      <NeonDefs id={id} />
      <rect x={x0} y={y0} width={w} height={h} rx={r} ry={r} stroke="#fff" {...stroke} />
      <path d={`M ${x0} ${split} L ${x0 + w} ${split} M ${mid} ${y0} L ${mid} ${split}`} stroke="#fff" {...stroke} />
      <rect x={mid - 2.5} y={y0 + 8} width={5} height={9} rx={2.5} ry={2.5} stroke="#fff" {...stroke} />
      <path d={button === "left" ? left : right} stroke={`url(#${id}-neon)`} className="wx-cmenu-neon" {...stroke} />
    </svg>
  );
}

function Drawing({ row, i }) {
  const id = `wx-cmenu-${i}`;
  if (row.draw === "arrows") return <ArrowsDrawing />;
  if (row.draw === "space") return <SpaceDrawing />;
  if (row.draw === "mouse") return <MouseDrawing button={row.button} id={id} />;
  if (row.draw === "keys") return <KeysDrawing labels={row.labels} id={id} />;
  return <KeysDrawing labels={[row.label]} id={id} />;
}

/** Enter / Space activate (the levels catch Space on the page first). */
function activateOnKey(e, fn) {
  if (e.key === "Enter" || e.code === "Space") {
    e.preventDefault();
    if (!e.repeat) fn();
  }
}

export default function ControlsMenu({ level, onPause }) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const [touch] = useState(isTouchDevice);
  const [quest] = useState(isQuestBrowser);
  const buttonRef = useRef(null);
  const panelRef = useRef(null);
  const onPauseRef = useRef(onPause);
  onPauseRef.current = onPause;
  const info = LEVELS[level];

  const openPanel = useCallback(() => {
    setClosing(false);
    setOpen(true);
    document.body.classList.add(PAUSED_BODY_CLASS);
    onPauseRef.current?.(true);
  }, []);
  const closePanel = useCallback(() => {
    setClosing(true);
    const side = typeof window.matchMedia === "function" && window.matchMedia(SIDE_PANEL_MEDIA).matches;
    window.setTimeout(() => {
      setOpen(false);
      setClosing(false);
    }, side ? SIDE_CLOSE_MS : CLOSE_MS);
    document.body.classList.remove(PAUSED_BODY_CLASS);
    onPauseRef.current?.(false);
    buttonRef.current?.blur();
  }, []);
  useEffect(() => () => document.body.classList.remove(PAUSED_BODY_CLASS), []);

  // Focus into the panel (its close button) when it opens.
  useEffect(() => {
    if (open && !closing) panelRef.current?.querySelector("button")?.focus({ preventScroll: true });
  }, [open, closing]);

  if (!info) return null;
  const shown = open && !closing;
  const toggle = () => (shown ? closePanel() : openPanel());

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="wx-btn wx-btn-secondary wx-btn-sm wx-controls-btn"
        aria-expanded={shown}
        aria-controls="wx-controls-menu"
        onClick={(e) => {
          toggle();
          // a mouse / touch press: let go of focus, so Space (the brake) does not press it again
          if (e.detail > 0) e.currentTarget.blur();
        }}
        onKeyDown={(e) => activateOnKey(e, toggle)}
      >
        Controls
      </button>
      {open && (
        <div
          className={"wx-menu-modal wx-cmenu-modal" + (closing ? " is-closing" : "")}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              closePanel();
            }
          }}
        >
          <div className="wx-menu-backdrop" onPointerDown={() => closePanel()} aria-hidden="true" />
          <div id="wx-controls-menu" ref={panelRef} className="wx-panel wx-menu-panel wx-cmenu-panel" role="dialog" aria-modal="true" aria-label="Controls">
            <div className="wx-cmenu-head">
              <h2 className="wx-title wx-title-h2 wx-menu-title">Controls</h2>
              <button type="button" className="wx-cmenu-close" aria-label="Close" onClick={closePanel} onKeyDown={(e) => activateOnKey(e, closePanel)}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>
            <section className="wx-cmenu-group" aria-label="About the level">
              <p className="wx-label">{info.name}</p>
              <p className="wx-text wx-cmenu-about">{info.about}</p>
            </section>
            <hr className="wx-divider" />
            <section className="wx-cmenu-group" aria-label={touch ? "Touch controls" : "Keys"}>
              <p className="wx-label">{touch ? "Touch" : "Keys"}</p>
              {touch ? (
                <ul className="wx-cmenu-list">
                  {info.touch.map((t) => (
                    <li key={t} className="wx-cmenu-row wx-cmenu-row-text">
                      <span className="wx-cmenu-text">{t}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <ul className="wx-cmenu-list">
                  {info.keys.map((row, i) => (
                    <li key={i} className="wx-cmenu-row">
                      <span className="wx-cmenu-draw">
                        <Drawing row={row} i={i} />
                      </span>
                      <span className="wx-cmenu-what">
                        <span className="wx-cmenu-text">{row.text}</span>
                        {row.sub ? <span className="wx-cmenu-sub">{row.sub}</span> : null}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
            {quest ? (
              <>
                <hr className="wx-divider" />
                <section className="wx-cmenu-group" aria-label="VR controls">
                  <p className="wx-label">VR · Meta Quest</p>
                  <XrEnterButton className="wx-cmenu-xr-enter" onBeforeEnter={closePanel} />
                  <ul className="wx-cmenu-list wx-cmenu-list-text">
                    {XR_ROWS.map(([what, does]) => (
                      <li key={what} className="wx-cmenu-row wx-cmenu-row-xr">
                        <span className="wx-cmenu-text">{what}</span>
                        <span className="wx-cmenu-sub">{does}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              </>
            ) : null}
          </div>
        </div>
      )}
    </>
  );
}
