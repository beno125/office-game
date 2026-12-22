/**
 * The about page's 3D scene: the game's car (car-game20.glb) driving on a track of light (aboutTrack.js, a shader:
 * no road, just its glow) in the dark; now and then a swarm of shaded balls (aboutBalls.js). The camera stays put; the car sits
 * on a plane `planeDist` in front of it beside the page's text, the track running through it at each section's
 * angle and flowing under it as it drives (blended between sections as you scroll). What waits on the track (the
 * rooms' ducks, musa, cup pyramid: aboutProps.js) the car runs into and throws aside; the rooms' characters dropped
 * on the text land on it. In the section with `rockets` the car fires the meeting room's rockets
 * (meetingRoomRockets.js) at the heading: each hit throws the letters, the characters and the balls out, with a
 * shockwave, a flash, sparks of light, a bloom kick and the camera shaken.
 * Also: the car's orange roof light bar, its blueprint / exploded view, and driving off down the track at the end.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { CAR_ROCKET_LAUNCHER, CAR_ROCKET_LAUNCHER_PARTS } from "../game/carRocketLauncher.js";
import { createMeetingRoomRockets, MR_ROCKETS } from "../meeting-room/meetingRoomRockets.js";
import { createAboutTrack, ABOUT_TRACK, trackBump } from "./aboutTrack.js";
import { CAR_SUSPENSION } from "../game/carSuspension.js";
import { createAboutEnv } from "./aboutEnv.js";
import { createAboutBalls } from "./aboutBalls.js";
import { createAboutExhaust } from "./aboutExhaust.js";
import { createAboutHand } from "./aboutHand.js";
import { createAboutSpot } from "./aboutSpot.js";
import { createAboutProps } from "./aboutProps.js";

export const ABOUT_SCENE = {
  carFile: "office-scene-optimized/car-game20.glb",
  carLength: 3.6, // the car scaled to this long (world units) at scale 1
  fov: 38,
  planeDist: 14, // the text's plane: this far in front of the camera
  narrowWidth: 6.4, // the car smaller on screens narrower than this (the plane's half width, world units)
  portraitAspect: 0.8, // narrower than this (width / height): the phone layout, …
  portraitCar: { xShare: 0.3, y: 0.3 }, // … the car up here (its x × this; y a share of the half height)
  ease: 2.8, // 1/s: the scene following the scroll
  travelPerSection: 12, // the car drives this far along the track per section scrolled (on top of its speed)
  background: 0x040406,
  fog: 0.012,
  exposure: 0.95,
  bloom: { strength: 0.5, radius: 0.8, threshold: 0.85 }, // (was 0.6, 0.55: the lights' glow tight round them, looking stuck on; now wider, fading out, and a little weaker on the elements)
  envIntensity: 0.28, // the room reflections on the car (was 0.4: their grey washed its colours out)
  // its chrome, as in the game's levels (officeSceneModule.js: the exhausts' and the air intake's base): its exhausts
  // (egzoz) and its air intake's base (airInBase), polished metal reflecting the room (were its paint's dull grey)
  chrome: {
    // (toned down from the levels' own: under the page's bloom they burnt out white)
    egzoz: { color: 0xa9adb2, metalness: 1, roughness: 0.22, envMapIntensity: 0.45 }, // (was 0xcccccc, 0.05, 1.5)
    airInBase: { color: 0xa9adb2, metalness: 0.9, roughness: 0.26, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 0.55 }, // (was 0xc8ccd0, 0.14, clear coat 1 / 0.06, 4, a grey glow 0.08)
  },
  carColor: { sat: 1.4, light: 0.9 }, // its paint richer (the tone mapping fades it): its saturation ×, its lightness ×
  pixelRatioMax: 2,
  parallax: { tilt: 0.02, ease: 3 }, // rad the track turns with the mouse
  // the aerodynamics test (a section's `wind`): the balls the wind over the car (aboutBalls.js `wind`)
  wind: {
    first: 2.2, // s into the section
    in: 1.6, // s for the balls to turn into the wind, …
    hold: 6, // … blowing, …
    out: 1.8, // … and back to their wandering
    every: [9, 14], // s till the next
    yaw: -66, // the car from its side, a little from ahead and above: the wind by its sides seen too, …
    tilt: 15,
    zoom: 1.2, // … nearer
    outline: { step: 0.06, across: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.55, 0.6, 0.65, 0.7, 0.8, 0.9], ahead: 2.4, behind: 4, widen: 10, nose: 0.35, tail: 1.3, smooth: 40 }, // the car's outline: sampled every `step` units, over these shares of its half width; (see carOutline)
  },
  // over the bumps: the car's wheels on the track (its pose from its axles' heights), its body on springs over them
  // (the game's: CAR_SUSPENSION freq / damping), swinging from how the ground under it moves
  ride: { gain: 1, maxHeave: 0.24, maxPitch: 0.13, smooth: 0.04 }, // × the ground's accelerations, at most (units, rad), its smoothing (s)
  wheelSpin: { travel: 1.6, max: 30 }, // the wheels: rad per unit driven; cap (rad/s)
  wireEdgeAngle: 28,
  wireDarken: 0.97, // (was 0.88) the body near black under the wire, …
  wire: { edges: 1, mesh: 0.42, glow: 1.9 }, // … its outline edges and every polygon's own edges (opacity), glowing (× colour: the bloom picks it up)
  explodeDist: 0.7,
  lightGlow: { front: 0xfff1d6, rear: 0xff2034, roof: 0xff7a14, exhaust: 0xff7a2a, intensity: 2.3, roofIntensity: 3.4 }, // (were 3.2 / 5: blown out to flat white; now their colour shows through the glow)
  roofBar: { perSide: 2, spacing: 1.6 }, // the game's roof light bar: the model's one + this many each side, × its size apart
  // the car into the cup pyramid: a slow-motion shot, the track swung round so the car comes at you, closer
  crash: { slow: 0.28, in: 0.18, hold: 2.8, out: 0.9, yaw: -4, tilt: 9, zoom: 1.25 }, // (hold was 1.1: in the slow motion the cups were turned away from before they got to the screen)
  // just before the hit: the camera swung round from the section's own angle onto the crash's, as the car's nose
  // comes from `from` to `to` units of the pyramid (its yaw overshooting by `over` deg, rolling `roll` deg on the way)
  swing: { from: 6.5, to: 1, over: 14, roll: 7 },
  // the hand's tries at the car (aboutHand.js grabs): the car swerving out of its way (units across, its frame;
  // turning into it, rad), how fast (1/s); the shot jolting with each: rolling (deg), pushing in (×), shaking
  chase: { dodge: 1.3, lean: 0.25, ease: 9, roll: 6, zoom: 0.08, shake: 0.35 },
  done: { spotBursts: 1, rockets: 3 }, // a section's action played out (the page waits for it): Mister Spot's bursts of lasers, rockets blown up
  spotAfter: 32, // Mister Spot comes in once musa and the ducks are this far from the car (left behind)
  spotFx: { landShake: 0.5, landBloom: 0.9, fireShake: 0.18, fireBloom: 0.5 }, // Mister Spot's landing / first shot: the camera's shake, the bloom's kick
  frame: { x: 0.05, y: 0.06, pad: 1.12 }, // the car kept this far in from the screen's edges (shares of its half-width / -height), its box padded this much (its roof bar, the springs' swing)
  drive: { accel: 60, sec: 1.0 }, // driving off down the track: units/s², s before it's done
  // the last section: as the hand gets this close behind it (centre to centre, the track's frame), the car bolts: full
  // throttle for `go` s, then eases back to its place (a spring: `back` Hz, critically damped) as the hand falls behind
  escape: { reach: 4.6, accel: 46, go: 0.55, back: 0.32, rest: 1.2, squat: 0.016, lift: 0.004 }, // squat / lift: rad, units per unit/s² (its body rearing back on its springs)
  // the rockets at the heading
  // their ways: out of the launcher, through the heading (its letters dodge), down into the track
  rocketFocus: { at: [0.22, -0.05], pick: 3, lead: 0.15 }, // where the hits come down: the candidates nearest this point on screen (NDC: by the car, in the middle), one of the nearest `pick` at random (were the upper half of the frame's); the balls drawn there from its launch till it hits (+ `lead` s)
  rocketPaths: { maxLen: 13, lenTries: 10, through: [0.3, 0.75], roadZ: [16, 26], roadX: 0.6, tries: 12, nearer: 0.5, inFrame: 0.8, swing: 2.6, across: 1.25, high: 1.8 }, // (through was 0.5–0.66) (swing: its launch leg turned off by up to this, car lengths, each its own way; across / high: where it crosses the heading, its width and height × these: all much more random) // (tries: points tried, the later half this much nearer; kept within this share of the frame from its middle) // through the heading this far along its way, into the track's upper part on screen this far from the car (was 2.5–6 → 6–11, either way: from the low camera its blast filled the screen) (its frame's units), within this share of its width
  rockets: { fireEvery: [0.7, 2], // (was 1–1.5: more random)
     firstShot: [0.2, 0.4], onAt: 0.6, aimShare: 0.35, dodge: { px: 120, strength: 170 }, aimDeg: 12, colors: [0xff4fd8, 0xb54dff, 0x7a4dff, 0xff7ae0, 0x9a4dff] },
  hit: {
    textRadius: 300, // px: letters and words thrown out within this …
    textStrength: 1500, // … this hard (px/s at the centre)
    propsRadius: 5.5, // characters thrown within this (world units) …
    propsStrength: 10,
    ballsRadius: 20, // balls thrown within this (was 7 → 14 → 18 → 24) … (the rockets' blasts only)
    ballsStrength: 14, // … this hard out from it (was 4 → 9 → 12 → 20) …
    ballsToward: 10, // (was 11 → 17: they hid the hit) … and at the screen, flying past you (units/s at its centre; was none)
    ballsLoose: 2.2, // (was 1.7) // s they stay scattered (the page's balls loose 3): gathered again for the next one
    ballsOnScreen: true, // blown out from where it is on screen, at their depth (not deep in the scene, out of their reach)
    rings: [], // shockwaves: { size: final radius (world units), sec, width (share) } (none: was two pink rings, 7.5 / 4.5)
    flash: { size: 5, sec: 0.4 }, // the white flash at the hit (was 11: from the low camera it whited the screen out)
    sparks: { count: 70, speed: [7, 24], life: [0.35, 0.85], gravity: 14, length: 0.05 }, // streaks of light
    bloomKick: 0.9, // added to the bloom's strength, dying away … (was 1.6)
    bloomDecay: 3.5, // … (1/s)
    shake: 0.32, // the camera's jolt (world units) …
    shakeDecay: 4.5, // … (1/s)
    screenFlash: 0.2, // the page's white flash (opacity; was 0.35)
  },
};

const LIGHT_PARTS = {
  frontLights: "front",
  lightBar1: "roof",
  rearLights: "rear",
  mainRearBrakeLights: "rear",
  egzozLightLeft: "exhaust",
  egzozLightRight: "exhaust",
};
const WHEELS = [
  ["wheelFl", "wheelCoverFl"],
  ["wheelFr", "wheelCoverFr"],
  ["wheelRl", "wheelCoverRl"],
  ["wheelRr", "wheelCoverRr"],
];
const COLLIDER_NAME = /^canon-/;
const LOOK_KEYS = ["lights", "wire", "explode"];
const CAR_KEYS = ["x", "y", "scale"];
const TRACK_KEYS = ["yaw", "tilt", "speed", "width", "bend", "hill", "bumps", "l0", "l1", "l2"];
const trackOf = (s) => ({ ...s.track, l0: s.track.look[0], l1: s.track.look[1], l2: s.track.look[2] });

const smooth = (t) => t * t * (3 - 2 * t);
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const rand = (r) => r[0] + Math.random() * (r[1] - r[0]);

function pivotAround(nodes, centerWorld) {
  const parent = nodes[0].parent;
  parent.updateMatrixWorld(true);
  const pivot = new THREE.Group();
  pivot.position.copy(parent.worldToLocal(centerWorld.clone()));
  parent.add(pivot);
  for (const n of nodes) {
    n.position.sub(pivot.position);
    pivot.add(n);
  }
  pivot.updateMatrixWorld(true);
  return pivot;
}

function buildRoofBar(model, fixScale, R) {
  const body = model.getObjectByName("lightBarBody1");
  const light = model.getObjectByName("lightBar1");
  if (!body || !light || body.parent !== light.parent) return;
  const parent = body.parent;
  const box = new THREE.Box3().setFromObject(body).expandByObject(light);
  const size = box.getSize(new THREE.Vector3());
  const group = pivotAround([body, light], box.getCenter(new THREE.Vector3()));
  const spacing = (Math.max(size.x, size.z) / fixScale) * R.spacing;
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 1; i <= R.perSide; i++) {
      const c = group.clone(true);
      c.position.x += side * i * spacing;
      parent.add(c);
    }
  }
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.2, "rgba(255,255,255,0.6)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createAboutScene({ canvas, sections, text, getSectionEls, onReady }) {
  const S = ABOUT_SCENE;
  const H = S.hit;
  const base = import.meta.env.BASE_URL;
  const D = S.planeDist;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, S.pixelRatioMax));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = S.exposure;

  const scene = new THREE.Scene();
  const bg = new THREE.Color(S.background);
  scene.background = bg.clone();
  scene.fog = new THREE.FogExp2(S.background, S.fog);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(S.fov, 1, 0.1, 400);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), S.bloom.strength, S.bloom.radius, S.bloom.threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  scene.add(new THREE.HemisphereLight(0xc8d0ff, 0x08080c, 0.55));
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(4, 7, 6);
  scene.add(key);
  const accentL = new THREE.PointLight(0xffffff, 45, 34, 1.6);
  const accentR = accentL.clone();
  accentL.position.set(-7, 2, -9);
  accentR.position.set(7, -1, -10);
  scene.add(accentL, accentR);

  // the view of the text's plane (from the camera at rest)
  const view = {
    D,
    halfW: 1,
    halfH: 1,
    W: 1,
    H: 1,
    toPlane: (px, py) => ({ x: (px / view.W) * 2 * view.halfW - view.halfW, y: view.halfH - (py / view.H) * 2 * view.halfH }),
    toScreen: (v) => {
      const k = D / Math.max(-v.z, 0.1);
      return { x: ((v.x * k) / view.halfW + 1) * 0.5 * view.W, y: (1 - (v.y * k) / view.halfH) * 0.5 * view.H };
    },
  };

  const loader = new GLTFLoader();
  const track = createAboutTrack(THREE);
  const balls = createAboutBalls(THREE, scene);
  const props = createAboutProps({ THREE, scene, loader, base, text });
  props.setView(view);

  // ---- the car on its track: `rig` the track's frame (the car at its origin facing +Z, the surface y = 0)
  const rig = new THREE.Group();
  rig.position.set(0, 0, -D);
  scene.add(rig);
  rig.add(track.ribbon, props.roadGroup);
  const carRoot = new THREE.Group();
  rig.add(carRoot);
  const env = createAboutEnv(THREE);
  rig.add(env.group);
  const hand = createAboutHand({ THREE, rig, loader, base });
  const chaseIndex = sections.findIndex((s) => s.chase);
  const spotIndex = sections.findIndex((s) => s.spot);
  const windIndex = sections.findIndex((s) => s.wind); // the car's aerodynamics test
  const wind = { left: S.wind.first, on: false, k: 0, done: false, outline: null };
  const ballsIndex = sections.findIndex((s) => s.balls); // the section with the balls there all along
  /** Where the balls keep to: the side away from the section's text (phones: above it). */
  let ballsFocus = null; // where the balls rush to (a rocket's landing, at their depth), till it hits
  let ballsFocusT = -1; // s since the hit (-1: none)
  const ballsKeep = () => {
    const sec = sections[Math.min(sections.length - 1, Math.max(0, Math.round(progress)))];
    if (!sec) return null;
    if (sec.balls === false) return { x: 0, y: 0, off: true };
    if (sec.balls) return { x: 0, y: 0, band: sec.balls }; // (its own place for them)
    if (sec.rockets && camera.aspect >= S.portraitAspect) return { x: 1, y: -0.35, at: ballsFocus }; // (round where the rockets come down)
    if (camera.aspect < S.portraitAspect) return { x: 0, y: 1 };
    if (sec.align === "left") return { x: 1, y: 0 };
    if (sec.align === "right") return { x: -1, y: 0 };
    return { x: 0, y: sec.chase ? 0.6 : -1 }; // (centred text: the last one's above it, else below it, by the track)
  };
  let crash = null; // { t } the pyramid shot
  props.onCrash(() => {
    if (!crash) crash = { t: 0 };
  });
  const camLocal = new THREE.Vector3();
  const _rigInv = new THREE.Matrix4();
  let car = null;
  let exhaust = null; // fire out of its exhausts now and then (aboutExhaust.js)
  const carCtx = { car: carRoot };
  const carDims = new THREE.Vector3(1, 1, S.carLength);
  const _fc = new THREE.Vector3();
  /** The car's box on screen (NDC): its min / max, and its depth. */
  function carOnScreen(out) {
    rig.updateMatrixWorld();
    const pad = S.frame.pad;
    const hx = (carDims.x / 2) * pad;
    const hz = (carDims.z / 2) * pad;
    const y1 = carDims.y * pad;
    out.x0 = out.y0 = Infinity;
    out.x1 = out.y1 = -Infinity;
    out.depth = 0;
    for (let i = 0; i < 8; i++) {
      _fc.set(i & 1 ? hx : -hx, i & 2 ? y1 : -0.05, i & 4 ? hz : -hz).applyMatrix4(carRoot.matrixWorld);
      out.depth += -_fc.z / 8;
      _fc.project(camera);
      out.x0 = Math.min(out.x0, _fc.x);
      out.x1 = Math.max(out.x1, _fc.x);
      out.y0 = Math.min(out.y0, _fc.y);
      out.y1 = Math.max(out.y1, _fc.y);
    }
    return out;
  }
  const _fb = {};
  /** Never touching the screen's edges: smaller if it can't fit, then moved in (the track with it). */
  function keepInFrame() {
    const lx = 1 - S.frame.x;
    const ly = 1 - S.frame.y;
    let b = carOnScreen(_fb);
    const k = Math.min(1, (2 * lx) / Math.max(b.x1 - b.x0, 1e-6), (2 * ly) / Math.max(b.y1 - b.y0, 1e-6));
    if (k < 1) {
      rig.scale.multiplyScalar(k);
      b = carOnScreen(_fb);
    }
    const dx = b.x1 > lx ? lx - b.x1 : b.x0 < -lx ? -lx - b.x0 : 0;
    const dy = b.y1 > ly ? ly - b.y1 : b.y0 < -ly ? -ly - b.y0 : 0;
    if (dx || dy) {
      const depthK = b.depth / D;
      rig.position.x += dx * view.halfW * depthK;
      rig.position.y += dy * view.halfH * depthK;
      rig.updateMatrixWorld();
    }
  }

  // ---- the blend
  const rocketsIndex = sections.findIndex((s) => s.rockets);
  const pyramidIndex = sections.findIndex((s) => (s.road || []).includes("pyramid"));
  let rocketHits = 0; // rockets blown up on the track since its section came on
  const tracks = sections.map(trackOf);
  const target = { look: {}, car: {}, track: {} };
  const cur = { look: {}, car: {}, track: {} };
  for (const k of LOOK_KEYS) target.look[k] = cur.look[k] = sections[0].look[k];
  for (const k of CAR_KEYS) target.car[k] = cur.car[k] = sections[0].car[k];
  for (const k of TRACK_KEYS) target.track[k] = cur.track[k] = tracks[0][k];
  const accents = sections.map((s) => new THREE.Color(s.look.accent));
  const accents2 = sections.map((s) => new THREE.Color(s.look.accent2 ?? s.look.accent));
  const targetAccent = accents[0].clone();
  const curAccent = targetAccent.clone();
  const targetAccent2 = accents2[0].clone();
  const curAccent2 = targetAccent2.clone();
  const trackLook = new THREE.Vector3();
  let progress = 0;
  let scrollVel = 0;
  let travelEased = 0;
  let distance = 0; // how far the car has driven along its track
  let wheelAngle = 0;
  const ride = { init: false, e: 0, ev: 0, q: 0, qv: 0 }; // the body on its springs (over the bumps)
  const esc = { z: 0, v: 0, a: 0, go: 0, rest: 0 }; // the car bolting from the hand: where along the track, its speed, its push, s of throttle left, s before it can bolt again
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, px: -1, py: -1, has: false, lastPush: 0, lastX: 0, lastY: 0, lastT: 0 };
  let drive = null;
  let disposed = false;
  let raf = 0;
  const clock = new THREE.Clock();
  let shake = 0;
  let chaseDodge = 0; // the car out of the hand's way (its frame, across)
  let grabK = 0; // the hand's try at it now (0..1), its way out (±1)
  let grabSide = 1;
  let bloomKick = 0;
  let screenFlash = 0;

  // ---- the rockets: the car's launcher firing at the heading
  let rocketAim = null; // { x } the next shot's spot on the heading
  const aimCtx = {};
  const rocketsOn = () => rocketsIndex >= 0 && sectionV[rocketsIndex] > S.rockets.onAt && !drive && car && car.launcherOn;
  const newAim = () => {
    const line = props.headingLine(rocketsIndex);
    // at the heading's far side: the rocket flies along it, through its letters, first
    rocketAim = line ? { x: line.left + 0.2 + Math.random() * Math.max((line.right - line.left) * S.rockets.aimShare, 0.1) } : null;
  };
  const _ph = new THREE.Vector3();
  const _pr = new THREE.Vector3();
  const rockets = createMeetingRoomRockets({
    THREE,
    scene,
    canvas,
    getCamera: () => camera,
    settings: {
      ...MR_ROCKETS,
      aiFireEvery: S.rockets.fireEvery,
      aiFirstShot: S.rockets.firstShot,
      aiRange: [0.2, 30],
      aiSpread: 0.15,
      aiAimDeg: S.rockets.aimDeg,
      blastColors: S.rockets.colors,
      // no stones thrown out by the hits
      chipCount: [0, 0],
      chipCamCount: [0],
      chipCineCam: [0, 0],
      chipCineMul: 0,
      // nor scorch marks (the table's edge-on here)
      scorchOpacity: 0,
      crackOpacity: 0,
      blastFlashLight: 50, // (was 140: it lit the balls round the hit white, whiting the screen out)
      blastFlashSec: 1.1,
      loopChance: 0.3, // (was 0.55 → 0.3 → 0.15; back to 0.3: more of them looping, now they're quick)
      loopRadius: 0.6, // (the game's 0.75; was 0.85: out of the frame)
      arcMax: 1.3, // its climb out of the launcher at most (car lengths; the game's 2.4: out of the frame)
      flightSpeed: 11, // quick: each lands in the section it was fired in (was 4.6, longer in the air than the game's 7)
    },
    shapePath: (p0, p1, p2, p3) => {
      // through the heading (its letters getting out of the way), then down into the track, where it blows up
      const RP = S.rocketPaths;
      const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
      const line = props.headingLine(rocketsIndex);
      if (!line) return;
      const mid = (line.left + line.right) / 2;
      _ph.set(mid + (Math.random() - 0.5) * (line.right - line.left) * RP.across, line.y + (Math.random() - 0.5) * line.hy * RP.high, -D);
      rig.updateMatrixWorld();
      // the track, well away from the car
      // tries: on the track as drawn (its bend and hill past the straight), ahead or behind
      // of those well inside the frame (the track can run off its side), else the nearest tried
      const fit = [];
      for (let k = 0; k < RP.tries; k++) {
        const z = rnd(RP.roadZ) * (k < RP.tries / 2 ? 1 : RP.nearer);
        const x = (Math.random() - 0.5) * cur.track.width * RP.roadX;
        const far = Math.max(z - ABOUT_TRACK.straight, 0);
        const bx = (cur.track.bend || 0) * far * far * 0.006;
        const hy = (cur.track.hill || 0) * far * far * 0.003;
        for (const sd of [1, -1]) {
          const w = rig.localToWorld(_pr.set(x + bx * sd, hy, z * sd)).clone();
          const n = w.clone().project(camera);
          if (n.z > 1 || Math.abs(n.x) > RP.inFrame || Math.abs(n.y) > RP.inFrame) continue;
          fit.push({ w, x: n.x, y: n.y });
        }
      }
      // one of those nearest the hits' focus, at random
      const RF = S.rocketFocus;
      fit.sort((a, b) => Math.hypot(a.x - RF.at[0], a.y - RF.at[1]) - Math.hypot(b.x - RF.at[0], b.y - RF.at[1]));
      const fallback = rig.localToWorld(_pr.set(0, 0, RP.roadZ[0] * RP.nearer)).clone();
      const pickOne = () => (fit.length ? fit[Math.floor(Math.random() * Math.min(RF.pick, fit.length))].w : fallback);
      // random ways, but none a long way round (a far-flung middle point: seconds in the air): up to `tries` drawn,
      // the first within `maxLen` car lengths kept, else the shortest
      const carLen = S.carLength * cur.car.scale * carScaleMul();
      const L = carLen * RP.swing;
      const p1Base = p1.clone();
      const best = { len: Infinity, p1: new THREE.Vector3(), p2: new THREE.Vector3(), p3: new THREE.Vector3() };
      const _b = new THREE.Vector3();
      const _bp = new THREE.Vector3();
      for (let tryN = 0; tryN < RP.lenTries; tryN++) {
        p3.copy(pickOne());
        // its launch leg turned off its line, each its own way
        p1.copy(p1Base);
        p1.x += (Math.random() * 2 - 1) * L;
        p1.y += Math.random() * L * 0.8;
        p1.z += (Math.random() * 2 - 1) * L;
        // the way (p0 → p1 its launch leg, kept) passing exactly through the heading at u: p2 from B(u) = heading
        const u = rnd(RP.through);
        const a0 = (1 - u) ** 3;
        const a1 = 3 * (1 - u) ** 2 * u;
        const a2 = 3 * (1 - u) * u * u;
        const a3 = u ** 3;
        p2.copy(_ph).addScaledVector(p0, -a0).addScaledVector(p1, -a1).addScaledVector(p3, -a3).multiplyScalar(1 / a2);
        // its length (sampled)
        let len = 0;
        _bp.copy(p0);
        for (let k = 1; k <= 16; k++) {
          const t = k / 16;
          const m = 1 - t;
          _b.copy(p0).multiplyScalar(m * m * m).addScaledVector(p1, 3 * m * m * t).addScaledVector(p2, 3 * m * t * t).addScaledVector(p3, t * t * t);
          len += _b.distanceTo(_bp);
          _bp.copy(_b);
        }
        if (len < best.len) {
          best.len = len;
          best.p1.copy(p1);
          best.p2.copy(p2);
          best.p3.copy(p3);
        }
        if (len <= RP.maxLen * carLen) break;
      }
      p1.copy(best.p1);
      p2.copy(best.p2);
      p3.copy(best.p3);
      // the balls rush there (at their depth, on its line from the camera) as it flies
      ballsFocus = p3.clone().multiplyScalar(D / Math.max(-p3.z, 1e-3));
      ballsFocusT = -1;
    },
    isActive: () => false,
    getCarLength: () => S.carLength * cur.car.scale * carScaleMul(),
    getTable: () => ({ mesh: null, y: rig.position.y, cx: 0, cz: -D, hx: 60, hz: 60 }),
    getObstacles: () => [], // through the text (its letters dodge it), to blow up on the track
    hitCars: () => null,
    getRivals: () => {
      if (!rocketsOn()) return [];
      if (!rocketAim) newAim();
      return rocketAim ? [{ ctx: aimCtx, x: rocketAim.x, z: -D }] : [];
    },
    canFire: () => rocketsOn(),

    onBlast: (point) => hitFx(point),
  });

  // ---- the hit's own effects
  const glowTex = glowTexture();
  // Mister Spot: landing with a thump, firing with a kick
  const spot = createAboutSpot({
    THREE,
    rig,
    loader,
    base,
    glowTex,
    onLand: () => {
      shake = Math.max(shake, S.spotFx.landShake);
      bloomKick = Math.max(bloomKick, S.spotFx.landBloom);
    },
    onFire: () => {
      shake = Math.max(shake, S.spotFx.fireShake);
      bloomKick = Math.max(bloomKick, S.spotFx.fireBloom);
    },
  });
  const fxGroup = new THREE.Group();
  scene.add(fxGroup);
  const ringPool = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 96), m);
    ring.visible = false;
    fxGroup.add(ring);
    ringPool.push({ mesh: ring, t: -1, spec: H.rings[0] });
  }
  const flashMat = new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  const flash = new THREE.Sprite(flashMat);
  flash.visible = false;
  fxGroup.add(flash);
  let flashT = -1;
  const SP = H.sparks;
  const sparkMax = SP.count * 4;
  const sparkPos = new Float32Array(sparkMax * 6);
  const sparkCol = new Float32Array(sparkMax * 6);
  const sparks = Array.from({ length: sparkMax }, () => ({ t: -1 }));
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  sparkGeo.setAttribute("color", new THREE.BufferAttribute(sparkCol, 3));
  const sparkLines = new THREE.LineSegments(sparkGeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }));
  sparkLines.frustumCulled = false;
  fxGroup.add(sparkLines);

  function hitFx(point) {
    rocketHits++;
    if (ballsFocus) ballsFocusT = 0; // (let go just after it: the blast throws them out)
    const p = point.clone();
    for (const spec of H.rings) {
      const r = ringPool.find((x) => x.t < 0) || ringPool[0];
      r.t = 0;
      r.spec = spec;
      r.mesh.position.copy(p);
      r.mesh.visible = true;
      r.mesh.geometry.dispose();
      r.mesh.geometry = new THREE.RingGeometry(1 - spec.width, 1, 96);
    }
    flash.position.copy(p);
    flash.visible = true;
    flashT = 0;
    let n = 0;
    for (const s of sparks) {
      if (n >= SP.count) break;
      if (s.t >= 0) continue;
      const a = Math.random() * Math.PI * 2;
      const v = rand(SP.speed);
      s.t = 0;
      s.life = rand(SP.life);
      s.x = p.x;
      s.y = p.y;
      s.z = p.z;
      s.vx = Math.cos(a) * v;
      s.vy = Math.sin(a) * v + 3;
      s.vz = (Math.random() - 0.5) * v * 0.3;
      n++;
    }
    bloomKick = H.bloomKick;
    shake = H.shake;
    screenFlash = H.screenFlash;
    const sc = view.toScreen(p);
    text.impulse(sc.x, sc.y, H.textRadius, H.textStrength);
    props.blast(p, H.propsRadius, H.propsStrength);
    // (at the hit's place on screen, at the balls' depth: the camera's at the origin)
    const bp = H.ballsOnScreen ? p.clone().multiplyScalar(D / Math.max(-p.z, 1e-3)) : p;
    balls.blast(bp, H.ballsRadius, H.ballsStrength, H.ballsToward, H.ballsLoose);
    newAim();
  }

  function updateFx(dt) {
    for (const r of ringPool) {
      if (r.t < 0) continue;
      r.t += dt;
      const k = r.t / r.spec.sec;
      if (k >= 1) {
        r.t = -1;
        r.mesh.visible = false;
        continue;
      }
      const e = 1 - Math.pow(1 - k, 3);
      r.mesh.scale.setScalar(0.2 + e * r.spec.size);
      r.mesh.material.opacity = (1 - k) * 1.4;
      r.mesh.material.color.copy(curAccent).lerp(new THREE.Color(0xffffff), 0.5);
    }
    if (flashT >= 0) {
      flashT += dt;
      const k = flashT / H.flash.sec;
      if (k >= 1) {
        flashT = -1;
        flash.visible = false;
      } else {
        flash.scale.setScalar(H.flash.size * (0.4 + Math.min(k * 6, 1) * 0.6));
        flashMat.opacity = Math.pow(1 - k, 2) * 1.6;
      }
    }
    const white = new THREE.Color(1.6, 1.6, 1.6);
    const tint = new THREE.Color();
    for (let i = 0; i < sparkMax; i++) {
      const s = sparks[i];
      if (s.t < 0) {
        sparkPos.fill(0, i * 6, i * 6 + 6);
        continue;
      }
      s.t += dt;
      if (s.t >= s.life) {
        s.t = -1;
        sparkPos.fill(0, i * 6, i * 6 + 6);
        continue;
      }
      s.vy -= SP.gravity * dt;
      s.vx *= Math.exp(-2.2 * dt);
      s.vy *= Math.exp(-1.2 * dt);
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      const L = SP.length;
      sparkPos.set([s.x, s.y, s.z, s.x - s.vx * L, s.y - s.vy * L, s.z - s.vz * L], i * 6);
      const f = 1 - s.t / s.life;
      tint.copy(white).lerp(curAccent, 1 - f).multiplyScalar(f * 1.5);
      sparkCol.set([tint.r, tint.g, tint.b, tint.r * 0.2, tint.g * 0.2, tint.b * 0.2], i * 6);
    }
    sparkGeo.attributes.position.needsUpdate = true;
    sparkGeo.attributes.color.needsUpdate = true;
  }

  /**
   * The car's outline from the side, for the wind to follow: how high its body is at `z` (its own frame; the rig at
   * rest), widened a touch and smoothed (rising ahead of its nose, falling away slowly behind it).
   */
  function carOutline(root, skip) {
    const O = S.wind.outline;
    const meshes = [];
    root.traverse((o) => {
      if (!o.isMesh) return;
      for (let q = o; q; q = q.parent) if (skip.includes(q)) return;
      meshes.push(o);
    });
    const ray = new THREE.Raycaster();
    const down = new THREE.Vector3(0, -1, 0);
    const from = new THREE.Vector3();
    const z0 = -carDims.z / 2 - O.behind;
    const n = Math.ceil((carDims.z + O.behind + O.ahead) / O.step) + 1;
    const raw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const z = z0 + i * O.step;
      if (Math.abs(z) > carDims.z / 2) continue;
      for (const x of O.across) {
        ray.set(from.set(x * carDims.x * 0.5, carDims.y * 3, z), down);
        const hit = ray.intersectObjects(meshes, false)[0];
        if (hit) raw[i] = Math.max(raw[i], hit.point.y);
      }
    }
    let h = raw.map((_, i) => {
      let m = 0;
      for (let j = Math.max(0, i - O.widen); j <= Math.min(n - 1, i + O.widen); j++) m = Math.max(m, raw[j]);
      return m;
    });
    for (let i = n - 2; i >= 0; i--) h[i] = Math.max(h[i], h[i + 1] * Math.exp(-O.step / O.tail)); // (falling away behind)
    for (let i = 1; i < n; i++) h[i] = Math.max(h[i], h[i - 1] * Math.exp(-O.step / O.nose)); // (rising ahead)
    for (let k = 0; k < O.smooth; k++) h = h.map((v, i) => (h[Math.max(0, i - 1)] + 2 * v + h[Math.min(n - 1, i + 1)]) / 4);
    return (z) => {
      const f = (z - z0) / O.step;
      if (f <= 0) return h[0] * Math.exp((f * O.step) / O.tail);
      if (f >= n - 1) return 0;
      const i = Math.floor(f);
      return h[i] + (h[i + 1] - h[i]) * (f - i);
    };
  }

  // ---- the car model
  loader.load(`${base}${S.carFile}`, (gltf) => {
    if (disposed) return;
    const model = gltf.scene;
    const fix = new THREE.Group();
    fix.add(model);
    // measured in the car's own frame: the rig at rest while it's built
    const rest = { p: rig.position.clone(), q: rig.quaternion.clone(), s: rig.scale.clone() };
    rig.position.set(0, 0, 0);
    rig.quaternion.identity();
    rig.scale.setScalar(1);
    rig.updateMatrixWorld(true);
    carRoot.add(fix);
    const colliders = [];
    model.traverse((o) => {
      if (COLLIDER_NAME.test(o.name)) colliders.push(o);
    });
    colliders.forEach((o) => o.parent?.remove(o));

    const launcherNames = new Set(CAR_ROCKET_LAUNCHER_PARTS);
    const launcherNodes = [];
    model.traverse((o) => {
      if (launcherNames.has(o.name)) launcherNodes.push(o);
    });
    const launcherScales = launcherNodes.map((o) => o.scale.clone());
    launcherNodes.forEach((o) => o.scale.setScalar(1e-4));
    model.updateMatrixWorld(true);
    const front = model.getObjectByName("frontLights");
    const rear = model.getObjectByName("rearLights");
    if (front && rear) {
      const d = new THREE.Box3().setFromObject(front).getCenter(new THREE.Vector3()).sub(new THREE.Box3().setFromObject(rear).getCenter(new THREE.Vector3()));
      fix.rotation.y = -Math.atan2(d.x, d.z);
    }
    fix.updateMatrixWorld(true);
    let box = new THREE.Box3().setFromObject(fix);
    const size = box.getSize(new THREE.Vector3());
    fix.scale.setScalar(S.carLength / Math.max(size.z, 1e-6));
    fix.updateMatrixWorld(true);
    box = new THREE.Box3().setFromObject(fix);
    const c = box.getCenter(new THREE.Vector3());
    fix.position.set(-c.x, -box.min.y, -c.z);
    box.getSize(carDims);
    launcherNodes.forEach((o, i) => o.scale.copy(launcherScales[i]));
    fix.updateMatrixWorld(true);

    buildRoofBar(model, fix.scale.x, S.roofBar);
    fix.updateMatrixWorld(true);

    const wheels = [];
    for (const names of WHEELS) {
      const nodes = names.map((n) => model.getObjectByName(n)).filter(Boolean);
      if (!nodes.length || nodes.some((n) => n.parent !== nodes[0].parent)) continue;
      const center = new THREE.Box3().setFromObject(nodes[0]).getCenter(new THREE.Vector3());
      const pivot = pivotAround(nodes, center);
      const axis = new THREE.Vector3(1, 0, 0).transformDirection(new THREE.Matrix4().copy(pivot.parent.matrixWorld).invert()).normalize();
      wheels.push({ pivot, axis });
    }

    const polyLines = [];
    const wireMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const meshWireMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending });
    const lightMats = [];
    const solidMats = new Map();
    model.traverse((o) => {
      if (!o.isMesh || launcherNames.has(o.name)) return;
      const lightKind = LIGHT_PARTS[o.name] || null;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const chrome = S.chrome[o.name];
      const own = mats.map((m) => {
        if (chrome) {
          const cm = chrome.clearcoat ? new THREE.MeshPhysicalMaterial(chrome) : new THREE.MeshStandardMaterial(chrome);
          solidMats.set(cm, { color: cm.color.clone(), env: chrome.envMapIntensity });
          return cm;
        }
        if (lightKind) {
          const lm = m.clone();
          lm.envMapIntensity = S.envIntensity;
          lm.color = new THREE.Color(lightKind === "roof" ? S.lightGlow.roof : m.color);
          lm.emissive = new THREE.Color(S.lightGlow[lightKind]);
          lm.emissiveIntensity = 0;
          lightMats.push({ mat: lm, kind: lightKind });
          return lm;
        }
        if (!solidMats.has(m)) {
          m.envMapIntensity = S.envIntensity;
          if (m.color) {
            const hsl = m.color.getHSL({});
            m.color.setHSL(hsl.h, Math.min(1, hsl.s * S.carColor.sat), hsl.l * S.carColor.light);
          }
          solidMats.set(m, { color: m.color ? m.color.clone() : null, env: S.envIntensity });
        }
        return m;
      });
      o.material = Array.isArray(o.material) ? own : own[0];
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, S.wireEdgeAngle), wireMat);
      edges.raycast = () => {};
      o.add(edges);
      // every polygon's edges (built polygon by polygon), shown only with the wire look
      const polys = new THREE.LineSegments(new THREE.WireframeGeometry(o.geometry), meshWireMat);
      polys.raycast = () => {};
      polys.visible = false;
      o.add(polys);
      polyLines.push(polys);
    });

    let launcher = null;
    // the launcher fitted with the model unscaled and unmoved (its rockets' frames are worked out in world terms:
    // fitted on the scaled model their pivots land off their bodies, and they fly askew), then put back
    const fixPos = fix.position.clone();
    const fixScale = fix.scale.clone();
    fix.position.set(0, 0, 0);
    fix.scale.setScalar(1);
    fix.updateMatrixWorld(true);
    const fitted = rockets.attachLauncher(model, carCtx, false);
    fix.position.copy(fixPos);
    fix.scale.copy(fixScale);
    fix.updateMatrixWorld(true);
    if (fitted) {
      launcher = [...CAR_ROCKET_LAUNCHER.staticParts.map((n) => model.getObjectByName(n)), model.getObjectByName("rocketLauncherTurret")].filter(Boolean);
    } else launcherNodes.forEach((n) => (n.visible = false));

    let partsParent = model;
    while (partsParent.children.length === 1 && partsParent.children[0].children.length) partsParent = partsParent.children[0];
    fix.updateMatrixWorld(true);
    const carCenter = new THREE.Box3().setFromObject(fix).getCenter(new THREE.Vector3());
    const parts = partsParent.children
      .filter((p) => !launcher || !launcher.includes(p))
      .map((p) => {
        const pc = new THREE.Box3().setFromObject(p).getCenter(new THREE.Vector3());
        const dir = pc.clone().sub(carCenter);
        dir.y = dir.y * 0.6 + 0.35;
        if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
        dir.normalize().multiplyScalar(S.explodeDist);
        const a = partsParent.worldToLocal(pc.clone());
        const b = partsParent.worldToLocal(pc.clone().add(dir));
        return { node: p, base: p.position.clone(), offset: b.sub(a) };
      });

    wind.outline = carOutline(fix, launcher || launcherNodes);

    rig.position.copy(rest.p);
    rig.quaternion.copy(rest.q);
    rig.scale.copy(rest.s);
    // the body on its springs: all but the wheels under one group, turned / lifted about the axles' middle
    const axles = wheels.map((w) => carRoot.worldToLocal(w.pivot.getWorldPosition(new THREE.Vector3())));
    const zs = axles.map((a) => a.z);
    const axleF = Math.max(...zs);
    const axleR = Math.min(...zs);
    const axleY = axles.reduce((a, b) => a + b.y, 0) / Math.max(axles.length, 1);
    let sprung = null;
    {
      const pivots = new Set(wheels.map((w) => w.pivot));
      const holdsWheel = (o) => {
        let found = false;
        o.traverse((c) => {
          if (pivots.has(c)) found = true;
        });
        return found;
      };
      const body = partsParent.children.filter((c) => !holdsWheel(c));
      if (body.length && axles.length) {
        partsParent.updateMatrixWorld(true);
        const toLocal = new THREE.Matrix4().copy(partsParent.matrixWorld).invert().multiply(carRoot.matrixWorld);
        const centre = new THREE.Vector3(0, axleY, (axleF + axleR) / 2).applyMatrix4(toLocal);
        const outer = new THREE.Group();
        outer.position.copy(centre);
        const inner = new THREE.Group();
        inner.position.copy(centre).negate();
        outer.add(inner);
        partsParent.add(outer);
        for (const c of body) inner.add(c); // (outer ∘ inner: no change at rest)
        const axis = new THREE.Vector3(1, 0, 0).transformDirection(toLocal).normalize();
        const up = new THREE.Vector3(0, 1, 0).transformDirection(toLocal).normalize();
        const unit = new THREE.Vector3(0, 1, 0).applyMatrix4(toLocal).sub(new THREE.Vector3().applyMatrix4(toLocal)).length(); // local units per carRoot unit
        sprung = { outer, centre, axis, up, unit };
      }
    }
    car = { wheels, lightMats, solidMats, wireMat, meshWireMat, polyLines, parts, launcher, launcherOn: false, axleF, axleR, sprung };
    exhaust = createAboutExhaust(THREE, model);
    onReady?.();
  });

  function carScaleMul() {
    return Math.min(1, Math.max(0.45, view.halfW / S.narrowWidth));
  }

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloom.resolution.set(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    view.W = width;
    view.H = height;
    view.halfH = D * Math.tan(THREE.MathUtils.degToRad(S.fov / 2));
    view.halfW = view.halfH * camera.aspect;
  }

  function blend(p) {
    const i = Math.max(0, Math.min(sections.length - 1, Math.floor(p)));
    const j = Math.min(sections.length - 1, i + 1);
    const t = smooth(clamp01(p - i));
    const a = sections[i];
    const b = sections[j];
    for (const k of LOOK_KEYS) target.look[k] = a.look[k] + (b.look[k] - a.look[k]) * t;
    for (const k of CAR_KEYS) target.car[k] = a.car[k] + (b.car[k] - a.car[k]) * t;
    for (const k of TRACK_KEYS) target.track[k] = tracks[i][k] + (tracks[j][k] - tracks[i][k]) * t;
    targetAccent.copy(accents[i]).lerp(accents[j], t);
    targetAccent2.copy(accents2[i]).lerp(accents2[j], t);
  }

  const sectionV = sections.map(() => 0);
  const sectionIndexOf = (el) => (getSectionEls() || []).indexOf(el);
  const tmpColor = new THREE.Color();
  const carHalf = new THREE.Vector3();
  const _m = new THREE.Vector3();

  function frame() {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;
    const els = getSectionEls() || [];
    for (let i = 0; i < sections.length; i++) sectionV[i] = parseFloat(els[i]?.style.getPropertyValue("--v") || "0");

    blend(progress);
    // the pyramid shot: its slow motion (sdt: the car, the things on the track) and its weight k
    let crashK = 0;
    if (crash) {
      const C = S.crash;
      crash.t += dt;
      const t = crash.t;
      crashK = t < C.in ? smooth(t / C.in) : t < C.in + C.hold ? 1 : smooth(clamp01(1 - (t - C.in - C.hold) / C.out));
      if (t > C.in + C.hold + C.out) crash = null;
    }
    const sdt = dt * (1 - (1 - S.crash.slow) * crashK);
    const e = damp(S.ease, dt);
    for (const g of ["look", "car", "track"]) for (const k in target[g]) cur[g][k] += (target[g][k] - cur[g][k]) * e;
    curAccent.lerp(targetAccent, e);
    curAccent2.lerp(targetAccent2, e);
    scrollVel *= Math.exp(-4 * dt);

    // driving: its speed, and on with the scroll (either way)
    const lastEased = travelEased;
    travelEased += (progress * S.travelPerSection - travelEased) * damp(2, dt);
    const dDist = Math.max(cur.track.speed, 0) * sdt + Math.abs(travelEased - lastEased) + (drive ? drive.v * dt * 0.3 : 0);
    distance += dDist;

    // the aerodynamics test, now and then: the track flat, the car from its side, the balls the wind over it
    {
      const W = S.wind;
      const v = windIndex >= 0 ? sectionV[windIndex] : 0;
      if (v < 0.4 || drive) {
        wind.on = false;
        wind.left = W.first;
        if (v < 0.2) wind.done = false; // (afresh each time it comes on)
      } else if (v > 0.8 && wind.outline && (wind.left -= dt) <= 0) {
        if (wind.on) wind.done = true;
        wind.on = !wind.on;
        wind.left = wind.on ? W.in + W.hold : W.out + rand(W.every);
      }
      wind.k = clamp01(wind.k + (wind.on ? dt / W.in : -dt / W.out));
    }
    const windK = smooth(wind.k);
    const bumpsNow = (cur.track.bumps || 0) * (1 - windK);

    // the swarm
    mouse.sx += (mouse.x - mouse.sx) * damp(S.parallax.ease, dt);
    mouse.sy += (mouse.y - mouse.sy) * damp(S.parallax.ease, dt);
    accentL.color.copy(curAccent);
    accentR.color.copy(curAccent2);
    scene.background.copy(bg).lerp(curAccent, 0.03);
    scene.fog.color.copy(scene.background);

    // where the car sits: the section's, or level with the heading it fires at
    const mul = carScaleMul();
    const scale = cur.car.scale * mul;
    let cx = cur.car.x * view.halfW;
    let cy = cur.car.y * view.halfH;
    const portrait = camera.aspect < S.portraitAspect;
    if (portrait) {
      // the text fills the lower half here: the car above it, nearer the middle
      cx *= S.portraitCar.xShare;
      cy = S.portraitCar.y * view.halfH;
    }
    if (!portrait && rocketsIndex >= 0 && sectionV[rocketsIndex] > 0.4) {
      const line = props.headingLine(rocketsIndex);
      if (line) {
        const k = smooth(clamp01((sectionV[rocketsIndex] - 0.4) / 0.4));
        // (its height its own: low, room above it for the rockets; it only keeps clear of the heading's side)
        const minX = line.right + carDims.z * scale * 0.8;
        if (cx < minX) cx += (minX - cx) * k;
      }
    }
    const pe = damp(5, dt);
    rig.position.x += (cx - rig.position.x) * pe;
    rig.position.y += (cy - rig.position.y) * pe;
    // the swing onto the crash's angle, just before it
    let swingK = 0;
    if (!crash) {
      const g = props.hitGap();
      if (g !== null) swingK = smooth(clamp01((S.swing.from - g) / (S.swing.from - S.swing.to)));
    }
    // (through the hit it stays on the crash's angle, then eases back with it)
    const ck = crash ? (crash.t < S.crash.in ? 1 : smooth(crashK)) : swingK;
    const swingArc = Math.sin(Math.PI * Math.min(swingK, 1)) * (crash ? 0 : 1); // its overshoot and roll, mid-swing
    rig.rotation.set(
      THREE.MathUtils.degToRad(cur.track.tilt + (S.crash.tilt - cur.track.tilt) * ck + (S.wind.tilt - cur.track.tilt) * windK) + mouse.sy * S.parallax.tilt,
      THREE.MathUtils.degToRad(cur.track.yaw + (S.crash.yaw - cur.track.yaw) * ck - Math.sign(cur.track.yaw - S.crash.yaw) * S.swing.over * swingArc + (S.wind.yaw - cur.track.yaw) * windK) + mouse.sx * S.parallax.tilt,
      THREE.MathUtils.degToRad(S.swing.roll * swingArc + S.chase.roll * grabK * grabSide),
    );
    rig.scale.setScalar(scale * (1 + (S.crash.zoom - 1) * ck) * (1 + S.chase.zoom * grabK) * (1 + (S.wind.zoom - 1) * windK));
    trackLook.set(cur.track.l0, cur.track.l1, cur.track.l2);
    track.setTrack({ width: cur.track.width, bend: cur.track.bend, hill: cur.track.hill, bumps: bumpsNow, look: trackLook, distance, alpha: 1, time }, curAccent, curAccent2);
    if (drive) {
      drive.t += dt;
      drive.v += S.drive.accel * dt;
      carRoot.position.z += (drive.v * dt) / Math.max(scale, 0.1);
      if (drive.t >= S.drive.sec && !drive.done) {
        drive.done = true;
        drive.cb?.();
      }
    }
    rig.updateMatrixWorld();
    env.update({
      sections,
      progress: travelEased / S.travelPerSection,
      distance,
      track: { width: cur.track.width, bend: cur.track.bend, hill: cur.track.hill, straight: ABOUT_TRACK.straight },
      accent: curAccent,
      accent2: curAccent2,
      rigMatrix: rig.matrixWorld,
      time,
    });
    if (ballsFocusT >= 0 && (ballsFocusT += dt) > S.rocketFocus.lead) {
      ballsFocus = null;
      ballsFocusT = -1;
    }
    balls.update({ dt, t: time, accent: curAccent, accent2: curAccent2, view, rigMatrix: rig.matrixWorld, trackWidth: cur.track.width, avoid: { distance, bumps: bumpsNow, carY: carRoot.position.y + carDims.y * 0.5 }, keep: ballsKeep(), wind: wind.k > 0 ? { k: wind.k, outline: wind.outline, car: carDims, y: carRoot.position.y } : null, stay: (rocketsIndex >= 0 && (sectionV[rocketsIndex] || 0) > 0.6) || (ballsIndex >= 0 && (sectionV[ballsIndex] || 0) > 0.3) });
    if (rocketsIndex >= 0 && (sectionV[rocketsIndex] || 0) < 0.2) rocketHits = 0; // (counted afresh each time it comes on)
    hand.update(dt, time, chaseIndex >= 0 && sectionV[chaseIndex] > 0.5 && !drive ? 1 : 0, camera);
    // Mister Spot firing at the car, which steps aside from its beams
    // (in its section once musa and the ducks have gone by and left the scene)
    spot.update(dt, time, spotIndex >= 0 && !drive && props.besidePassed(spotIndex, S.spotAfter) ? sectionV[spotIndex] || 0 : 0, { distance, bumps: bumpsNow, width: cur.track.width, carX: carRoot.position.x, place: typeof sections[spotIndex]?.spot === "object" ? sections[spotIndex].spot : null, farSide: Math.sin(THREE.MathUtils.degToRad(cur.track.yaw)) >= 0 ? 1 : -1, bend: cur.track.bend, hill: cur.track.hill, straight: ABOUT_TRACK.straight });
    // the hand's try at the car: it swerves out of its way, the shot jolting
    {
      const g = hand.grab();
      if (g.k > 0.85 && grabK <= 0.85) shake = Math.max(shake, S.chase.shake);
      grabK = g.k;
      grabSide = g.side;
      const lastDodge = chaseDodge;
      chaseDodge += (g.side * S.chase.dodge * Math.min(1, g.k * 1.6) - chaseDodge) * (1 - Math.exp(-S.chase.ease * dt));
      const dv = (chaseDodge - lastDodge) / Math.max(dt, 1e-3);
      if (!drive) {
        carRoot.position.x = spot.dodge + chaseDodge;
        carRoot.rotation.y = spot.lean + Math.max(-1, Math.min(1, dv / 6)) * S.chase.lean;
      }
    }
    // bolting from the hand as it reaches the car
    {
      const E = S.escape;
      const hz = hand.z();
      esc.rest = Math.max(0, esc.rest - dt);
      if (hz !== null && !drive && hand.final() && esc.go <= 0 && esc.rest <= 0 && esc.z - hz < E.reach) {
        esc.go = E.go;
        exhaust?.burst(); // (fire as it bolts)
        hand.outrun();
        esc.rest = E.go + E.rest;
      }
      const w = Math.PI * 2 * E.back;
      const throttle = esc.go > 0 ? E.accel : 0;
      esc.go = Math.max(0, esc.go - dt);
      const h = Math.min(dt, 1 / 30);
      esc.a = throttle - w * w * esc.z - 2 * w * esc.v;
      esc.v += esc.a * h;
      esc.z += esc.v * h;
      if (!drive) carRoot.position.z = esc.z;
    }
    carHalf.set(carDims.x / 2, carDims.y / 2, carDims.z / 2).multiplyScalar(0.92);

    if (car) {
      // over the bumps: its pose from the ground under its axles, its body swinging on its springs
      const bumps = bumpsNow;
      const dCar = distance + carRoot.position.z;
      const hF = trackBump(dCar + car.axleF, bumps);
      const hR = trackBump(dCar + car.axleR, bumps);
      const gy = (hF + hR) / 2;
      const gp = -Math.atan2(hF - hR, Math.max(car.axleF - car.axleR, 1e-3));
      carRoot.position.y = gy;
      carRoot.rotation.x = gp;
      const Rd = S.ride;
      const rh = Math.max(Math.min(dt, 1 / 30), 1e-3);
      if (!ride.init) Object.assign(ride, { init: true, y: gy, p: gp, vy: 0, vp: 0, ay: 0, ap: 0 });
      const vy = (gy - ride.y) / rh;
      const vp = (gp - ride.p) / rh;
      const rk = 1 - Math.exp(-rh / Rd.smooth);
      ride.ay += ((vy - ride.vy) / rh - ride.ay) * rk;
      ride.ap += ((vp - ride.vp) / rh - ride.ap) * rk;
      Object.assign(ride, { y: gy, p: gp, vy, vp });
      const rw = Math.PI * 2 * CAR_SUSPENSION.freq;
      const rz = CAR_SUSPENSION.damping;
      ride.ev += (-rw * rw * ride.e - 2 * rz * rw * ride.ev - ride.ay * Rd.gain) * rh;
      ride.qv += (-rw * rw * ride.q - 2 * rz * rw * ride.qv - ride.ap * Rd.gain) * rh;
      // its push from bolting: the body rearing back (its nose up, its tail down), lifting a touch
      const pushK = Math.pow(rk, 0.5);
      ride.push = (ride.push || 0) + (esc.a - (ride.push || 0)) * pushK;
      const pq = -ride.push * S.escape.squat;
      const pushE = Math.max(0, ride.push) * S.escape.lift;
      ride.e = Math.max(-Rd.maxHeave, Math.min(Rd.maxHeave, ride.e + ride.ev * rh));
      ride.q = Math.max(-Rd.maxPitch, Math.min(Rd.maxPitch, ride.q + ride.qv * rh));
      const sp = car.sprung;
      if (sp) {
        sp.outer.position.copy(sp.centre).addScaledVector(sp.up, (ride.e + pushE) * sp.unit);
        sp.outer.quaternion.setFromAxisAngle(sp.axis, ride.q + Math.max(-Rd.maxPitch * 1.6, Math.min(Rd.maxPitch * 1.6, pq)));
      }
      wheelAngle += Math.min(dDist * S.wheelSpin.travel + (drive ? drive.v * dt : 0) + Math.max(0, esc.v) * dt, S.wheelSpin.max * dt);
      for (const w of car.wheels) w.pivot.quaternion.setFromAxisAngle(w.axis, wheelAngle);
      const lights = Math.max(cur.look.lights, drive ? 1 : 0);
      // fire out of the exhausts now and then (not in the wireframe look)
      exhaust?.update(dt, !drive && cur.look.wire < 0.3, (view.H * renderer.getPixelRatio()) / (2 * Math.tan(THREE.MathUtils.degToRad(S.fov / 2))), S.carLength * cur.car.scale * carScaleMul());
      for (const l of car.lightMats) l.mat.emissiveIntensity = (l.kind === "roof" ? S.lightGlow.roofIntensity : S.lightGlow.intensity) * lights;
      const dark = cur.look.wire * S.wireDarken;
      for (const [m, b] of car.solidMats) {
        if (b.color) m.color.copy(b.color).lerp(tmpColor.set(0x05070c), dark);
        m.envMapIntensity = b.env * (1 - dark * 0.8);
      }
      const W = S.wire;
      car.wireMat.opacity = Math.min(1, cur.look.wire * W.edges);
      car.wireMat.color.copy(curAccent).lerp(tmpColor.set(0xffffff), 0.35).multiplyScalar(1 + (W.glow - 1) * cur.look.wire);
      car.meshWireMat.opacity = cur.look.wire * W.mesh;
      car.meshWireMat.color.copy(curAccent).multiplyScalar(W.glow);
      const showPolys = cur.look.wire > 0.01;
      if (car.polyLines[0] && car.polyLines[0].visible !== showPolys) for (const l of car.polyLines) l.visible = showPolys;
      const ex = smooth(clamp01(cur.look.explode));
      for (const p of car.parts) p.node.position.copy(p.base).addScaledVector(p.offset, ex);
      car.launcherOn = rocketsIndex >= 0 && sectionV[rocketsIndex] > 0.5;
      if (car.launcher) for (const n of car.launcher) n.visible = car.launcherOn;
    }

    if (car && !drive) keepInFrame();

    // the camera in the track's frame (the cups thrown at you), and its far side (the ducks and musa face you from there)
    _rigInv.copy(rig.matrixWorld).invert();
    camLocal.copy(camera.position).applyMatrix4(_rigInv);
    const farSide = Math.sin(THREE.MathUtils.degToRad(cur.track.yaw)) >= 0 ? 1 : -1;
    props.update(sdt, time, { sections, sectionV, sectionIndexOf, distance, car: { half: carHalf, width: cur.track.width, bend: cur.track.bend, hill: cur.track.hill, straight: ABOUT_TRACK.straight, farSide, cam: camLocal, pending: Math.abs(progress * S.travelPerSection - travelEased) } });
    rockets.update(dt);
    // the letters getting out of a flying rocket's way
    for (const rp of rockets.flyingPositions()) {
      const sp = view.toScreen(rp);
      text.impulse(sp.x, sp.y, S.rockets.dodge.px, S.rockets.dodge.strength * dt * 60);
    }
    updateFx(dt);
    text.tick(dt);

    // the hit's kick: bloom, shake, the page's flash
    bloomKick *= Math.exp(-H.bloomDecay * dt);
    bloom.strength = S.bloom.strength + bloomKick;
    shake *= Math.exp(-H.shakeDecay * dt);
    camera.position.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, 0);
    camera.rotation.set(0, 0, (Math.random() - 0.5) * shake * 0.06);
    if (screenFlash > 0.004 || screenFlash < 0) {
      screenFlash = Math.max(screenFlash * Math.exp(-7 * dt), 0);
      canvas.parentElement?.style.setProperty("--flash", screenFlash.toFixed(3));
    }

    composer.render();
  }

  function onPointerMove(ev) {
    mouse.x = (ev.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (ev.clientY / window.innerHeight) * 2 - 1;
    const p = view.toPlane(ev.clientX, ev.clientY);
    props.setMouse(_m.set(p.x, p.y, -D));
    balls.setMouse(_m.set(p.x, p.y, -D));
    // a quick sweep over the text shakes its letters
    const now = performance.now();
    const dtm = Math.max(now - mouse.lastT, 1);
    const speed = (Math.hypot(ev.clientX - mouse.lastX, ev.clientY - mouse.lastY) / dtm) * 1000;
    mouse.lastX = ev.clientX;
    mouse.lastY = ev.clientY;
    mouse.lastT = now;
    if (speed > 700 && now - mouse.lastPush > 60) {
      mouse.lastPush = now;
      text.impulse(ev.clientX, ev.clientY, 46, Math.min(speed, 4000) * 0.12);
    }
  }
  function onPointerLeave() {
    props.setMouse(null);
    balls.setMouse(null);
  }
  window.addEventListener("pointermove", onPointerMove);
  document.addEventListener("pointerleave", onPointerLeave);
  window.addEventListener("resize", resize);
  resize();
  frame();

  return {
    setScroll(p, vel = 0) {
      progress = p;
      scrollVel = vel;
    },
    /**
     * Whether section `i`'s action is still to play out (the page waits in it, scrolling on): Mister Spot's lasers
     * (`S.done.spotBursts` bursts), the crash into the cups and its shot, `S.done.rockets` rockets blown up; the hand
     * chase's tries; the aerodynamics test.
     */
    busy(i) {
      if (i === spotIndex) return spot.fired < S.done.spotBursts;
      if (i === pyramidIndex) return !props.crashedIn(i) || !!crash;
      if (i === rocketsIndex) return rocketHits < S.done.rockets;
      if (i === windIndex) return !wind.done;
      return false;
    },
    driveAway(cb) {
      if (!drive) drive = { t: 0, v: 0, done: false, cb };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("resize", resize);
      rockets.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => m.dispose?.());
      });
      glowTex.dispose();
      envTex.dispose();
      pmrem.dispose();
      composer.dispose?.();
      renderer.dispose();
    },
  };
}
