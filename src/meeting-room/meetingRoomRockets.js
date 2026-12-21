/**
 * The meeting room's rocket launchers, one on every car (the launcher parts of car-game20.glb, by name in
 * game/carRocketLauncher.js; only here: every other scene takes them off the model). The player's is aimed with
 * the mouse (below); each rival's by its own gunner (updateAiLauncher: a car on the table, now and then), and the
 * rival drivers try to get away from rockets
 * coming down near them (threatFor, used by the scene's AI). A rocket loops on its way now and then (loop*).
 * The rivals' aim isn't shown (only the player's own marker).
 *
 *  - Right-click shows the target marker (again: hides it). It follows the mouse on the table's driving surface
 *    only (the tablePlate's top, inside the area the cars drive on), flat on it; while it is on, the launcher's top
 *    and its three rockets turn about rocketCarAxis to face it (base, screws and axis stay fixed to the car).
 *  - Left-click (marker on) fires the next rocket, 1, 2, 3 in turn, one at a time: the next only after this one has
 *    hit. It rises out of the launcher, its engine lights (flame and glow at its rocketFireOut), then it flies a
 *    curve to the target, nose along its way, laying a smoke trail that fades; anything in its way (a car, an
 *    object, the table) and it blows up there.
 *  - The blast: a glowing blue-violet mushroom cloud of puffs big, middling and very small (rising column, rolling
 *    cap, a shockwave ring at its base), gone in a
 *    few seconds; cars are pushed away from it through the scene's physics (a direct hit hard, a near miss by its
 *    distance, none beyond the blast's radius): onBlast() in the scene does that.
 *  - After its blast a rocket grows back into its place in the launcher (what happens once all three are fired is
 *    not decided yet).
 *
 * Lengths are in car lengths (the player's car's own length), so it all reads the same at any car size; times in
 * seconds. Pooled: the rockets are the model's own three, the smoke / fire particles two fixed pools (their caps
 * below), the shockwave rings and flashes a few meshes reused. Drawn in the scene as it is (layer 0: every camera
 * sees them); flames and blast are additive and unaffected by tone mapping, so they glow without a bloom pass
 * (the meeting room has none).
 *
 * createMeetingRoomRockets(deps) → { attachLauncher(carScene), update(dt), isTargeting(), dispose() }
 */
import { CAR_ROCKET_LAUNCHER, findCarRocketLauncherParts } from "../game/carRocketLauncher.js";

/** Tuning. */
export const MR_ROCKETS = {
  // The launcher
  turnSpeedDeg: 300, // the top's fastest turn toward the target (degrees / s)
  turnSmooth: 0.07, // s: how softly it settles onto its aim
  // Launch
  riseHeight: 0.32, // the rocket's rise out of the launcher before its engine lights (car lengths)
  riseTime: 0.34, // s
  igniteTime: 0.24, // s with the engine lit, still hovering, before it flies
  // Flight
  flightSpeed: 7, // top speed (car lengths / s; was 4, before that 3.2: too long on its way)
  launchSpeedShare: 0.25, // its speed as it leaves (share of the top speed) …
  accelTime: 0.3, // … reaching the top speed in this time (s; was 0.45)
  arcShare: 0.24, // the curve's height: this share of the distance to the target …
  arcMin: 0.55, // … at least (car lengths) …
  arcMax: 2.4, // … at most
  maxFlightSec: 12, // s: blows up wherever it is after this long
  loopChance: 0.7, // a rocket's chance of a loop on its way (like in the films) …
  loopRadius: 0.75, // … this big (car lengths; ±20% at random), …
  loopAt: [0.25, 0.55], // … somewhere in this share of its way, …
  loopTiltDeg: 75, // … its plane turned at random up to this far from upright (sideways loops too)
  loopMinPath: 4, // only on a way at least this long (car lengths)
  hitRadius: 0.05, // the rocket's thickness for hits (car lengths)
  armDelay: 0.3, // s of flight before it can hit its own car
  spin: 5, // rad / s about its own axis in flight
  // Trail
  trailSpacing: 0.06, // a smoke puff every this far along its way (car lengths)
  trailLength: 7, // the trail behind a flying rocket at most this long (car lengths), …
  trailFadeSec: 1.8, // … each puff fading out over this time (s)
  trailSize: [0.07, 0.42], // a puff's size as it's laid and as it's gone (car lengths)
  trailColor: 0xd8dce4,
  trailOpacity: 0.5,
  // Flame (in the model's own units at the nozzle: the size of rocketFireOut)
  flameLength: 6, // nozzle radii
  flameColor: 0xff8a2a,
  flameCoreColor: 0xfff1c4,
  // Target marker
  markerSize: 0.85, // its width (car lengths)
  markerColor: 0xff2d55,
  markerLockColor: 0xffd60a, // while a rocket flies to it
  markerLift: 0.004, // over the table (world units: just off it)
  // Blast
  blastRadius: 2.2, // cars nearer than this are pushed (car lengths) …
  blastForce: 4, // … a direct hit at this speed (car lengths / s), …
  blastFalloff: 1.5, // … a near miss by (1 - distance / radius) ^ falloff of it
  blastLift: 0.16, // a direct hit's hop (car lengths high; near misses less)
  blastSpin: 3, // a direct hit's spin (rad / s; near misses less)
  carRecoverSec: 1.1, // s a directly hit car is out of control (near misses less); then it drives on
  blastDurationSec: 3.4, // the cloud's life (s)
  blastHeight: 2.1, // the mushroom's rise (car lengths)
  blastCapRadius: 0.75, // its cap's width (car lengths, the ring's own radius)
  blastColors: [0x2f6bff, 0x4a5cff, 0x6e4dff, 0x9a4dff, 0x3fb4ff], // the cloud's colours (picked at random): glowing blue-violet
  blastSmallShare: 0.4, // the cloud's puffs: this share very small, …
  blastMidShare: 0.3, // … this share middling, the rest big
  blastShrinkFrom: 0.45, // the cloud swells, then from this share of a puff's life shrinks as it fades …
  blastShrinkTo: 0.2, // … to this share of its size at its end
  blastContract: 0.35, // the mushroom's cap and column draw in by this share as the cloud dies away
  // The black scorch a blast leaves on the table where it hit: it stays, then fades away
  scorchRadius: 0.6, // its size (car lengths, its radius)
  scorchOpacity: 0.85, // how dark it starts
  scorchHoldSec: 4, // s it stays fully dark …
  scorchFadeSec: 5, // … then s it fades out over
  scorchMax: 8, // marks at once (the oldest one reused past this)
  scorchShapes: 6, // different marks (each drawn with its own random blotches and streaks), one picked per hit …
  scorchStretch: [0.75, 1.3], // … stretched longer one way by up to this (each way at random) …
  scorchDarkness: [0.75, 1], // … and this share of scorchOpacity dark
  // With it, small cracks in the table round a little dent where it hit (one of crackShapes, turned at random)
  crackShapes: 6,
  crackSize: [0.5, 0.8], // across, as a share of the scorch's
  crackOpacity: 0.9, // fading with the scorch
  // Chips of the table thrown out by a blast on it: small faceted stones in the table's own colour and finish
  chipCount: [26, 38], // per blast (at random in this range; was 18-28)
  chipSize: [0.03, 0.09], // each one's size (car lengths) …
  chipSmallShare: 0.4, // … this share of them small bits instead (the dust and grit of it) …
  chipSmallSize: [0.012, 0.028],
  chipBigShare: 0.12, // … and this share bigger:
  chipBigSize: [0.1, 0.16], // this size (car lengths)
  chipOut: [1.2, 3.4], // its speed outward (car lengths / s), every way round …
  chipFarShare: 0.25, // … this share of them thrown farther:
  chipFarMul: [1.6, 2.6], // that speed × this (at random)
  // Every blast throws some near the camera (and past it), for drama, each its own way
  chipCamCount: [2, 2, 2, 3, 3, 4], // how many (one picked at random; was mostly one: not always seen)
  chipCamSec: [0.45, 0.9], // s each takes to get there
  chipCamMiss: [0.03, 0.14], // it passes this share of the way's length off the lens, any way round (not into it; was
  // 0.05-0.32: from the far play camera, often out of its frame)
  chipCamDelay: [0, 0.22], // s after the blast it's thrown (not all at once)
  chipCamSize: [0.06, 0.15], // its size (car lengths)
  // In a slow-motion hit shot (cineEvery): more of them, bigger, and a few right at the shot's camera, in frame
  chipCineMul: 1.8, // × chipCount
  chipCineBigShare: 0.35, // share of them big (chipBigSize; was chipBigShare)
  chipCineCam: [5, 8], // how many fly at the shot's camera (at random in this range; was 3-5) …
  chipCineCamSec: [0.08, 0.19], // … each getting there in this long (s of game time: ~0.5-1.2 s on screen; was 0.1-0.24 …
  // motion's hold of ~0.3 s of game time; was 0.18-0.34, some came after it, sped up)
  chipCineCamMiss: [0.02, 0.12], // … passing this share of the way off its lens (was 0.04-0.2: closer, still past it)
  chipCineCamDelay: [0, 0.05], // … thrown this long after the blast (s of game time; was 0-0.07: all past the lens before
  // the shot ends: it also waits for them, cineChipsFlying)
  chipCineSpin: 1.6, // their tumble × this (it shows in slow motion)
  chipUp: [1.6, 4.2], // and up
  chipSpin: 14, // its tumble (rad / s, up to)
  chipGravity: 18, // car lengths / s²
  chipBounce: 0.35, // the share of its fall speed it bounces back up with off the table …
  chipFriction: 0.55, // … and of its sliding speed it keeps
  chipLife: [1.2, 2.1], // s each lasts …
  chipShrinkSec: 0.35, // … shrinking away over its last this many s
  chipMax: 180, // at once (was 120)
  // Motion blur on the chips flying near the camera: fading copies of each along its way, as a camera's shutter sees it
  chipBlurNear: 1.8, // within this far of the camera (car lengths) … (full at 60% of it)
  chipBlurSec: 0.05, // … the shutter (s of real time: in slow motion a shorter streak, as it's slower …
  chipBlurMinScale: 0.5, // … but no shorter than at this game speed: a streak that shows in the slow motion too)
  chipBlurMax: 2.2, // … the streak at most this many of its own sizes long
  chipBlurGhosts: 8, // … this many copies along it (overlapping: a smooth smear, not separate stones) …
  chipBlurOpacity: 0.22, // … the nearest this see-through, fainter further back (the oldest reused past this)
  chipShapes: 6, // that many broken-stone shapes, each its own (was one jittered 20-faced ball for all)
  chipCutsPerShape: [4, 7], // flat fracture faces on each
  chipTint: [0.78, 1.04], // each a little lighter or darker (× the table's colour)
  surgePuffs: 180, // the shockwave's ring of smoke (its puffs): a rolling torus along the table, not flat
  surgeSec: 1.1, // s it takes to spread out
  surgeTube: 0.26, // its thickness (car lengths, the torus's tube radius)
  maxGlow: 1600, // the clouds' glowing particles at once (was 1400: the shockwave's ring now)
  // A direct hit may roll the car a little (then it drives on) …
  flipChance: 0.5, // … this share of direct hits …
  flipOverChance: 0.4, // … of those, over onto its roof (else it tips up and falls back on its wheels)
  flipTipDeg: [30, 70], // the tip's height (deg)
  flipTipSec: 0.75, // s up and back down
  flipOverSec: 0.6, // s over onto its roof
  flipStuckSec: [1.5, 2.5], // s on its roof (it can't drive or steer; other cars can push it)
  flipBackSec: 0.55, // s back over onto its wheels …
  flipBackHop: 0.25, // … with a hop this high (car lengths)
  // Blasted off the table: it tumbles as it falls (like the hand's push off the office table)
  tumbleRoll: [7, 10], // rad / s end over end
  tumbleTwist: [0.8, 1.8], // rad / s round its way, either way
  // The camera's shake at every blast (was the cars' collision shake ×0.9: up to 0.03 / 0.45°)
  shakeStrength: [0.6, 1], // each blast's strength (at random in this range)
  shakePos: 0.26, // its sway at full strength (car lengths; was 0.14)
  shakeTiltDeg: 2.2, // its pitch / yaw (deg; was 1.3)
  shakeRollDeg: 3.2, // its roll (deg; was 2.2)
  shakeFreq: 3.4, // how fast it wobbles (was 1.4: ~2.5 wobbles a second, barely one before it died down)
  shakeDecay: 1.25, // how fast it dies down (1/s: ~0.8 s; was 1.5, ~0.7 s)
  shakePunchDecay: 14, // the first jolt's fade (1/s)
  blastLight: 7, // the flying engine's light (×0.3 of this)
  blastFlashLight: 60, // the blast's flash light's peak intensity (was 7: it lights up the room)
  blastFlashRange: 30, // … its reach (car lengths; was 8)
  blastFlashSec: 0.9, // … and how long it fades (s; was 0.45)
  blastFlashLift: 1.2, // … its height over the blast (car lengths; was 0.5): the walls and ceiling lit too
  // The rivals' launchers (their cars fire at the other cars, the player's included)
  aiFireEvery: [6, 11], // s between a rival's shots (at random in this range)
  aiFirstShot: [4, 8], // s into the round before its first
  aiRange: [2.5, 14], // it fires at cars this far away (car lengths)
  aiAimDeg: 10, // … once its launcher points within this of the target
  aiSpread: 0.35, // its aim's scatter round the target car (car lengths)
  aiDodgeChance: 0.75, // a rival's chance of trying to get away from a rocket coming down on it …
  aiReactSec: [0.4, 1.2], // … after this long (s) …
  aiDodgeRadius: 1.4, // … when the rocket's target is this near it (blast radii)
  // The cinematic shot: now and then a hit is filmed in slow motion (the scene's onCinematic)
  cineEvery: [2, 3], // one hit in this many (at random in this range; was 2-4) …
  cineLeadSec: 0.3, // … caught this long (s of game time) before the rocket hits (only a hit on a car)
  // Back in the launcher
  reloadDelaySec: 0.45, // s after its blast
  reloadSec: 0.5, // s growing back into its place
  // Caps
  maxSmoke: 1100, // smoke particles at once (the trails, the launch puffs)
  maxFire: 360, // fire / spark particles at once
};

const MODE_FREE = 0;
const MODE_CAP = 1;
const MODE_STEM = 2;
const MODE_TRAIL = 3;
const MODE_SURGE = 4; // the shockwave's rolling ring of smoke

const POINT_VERT = /* glsl */ `
attribute vec3 color;
attribute float alpha;
attribute float size;
attribute float rot;
uniform float uScale;
varying vec3 vColor;
varying float vAlpha;
varying float vRot;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(size * uScale / max(0.001, -mv.z), 0.0, 640.0);
  vColor = color;
  vAlpha = alpha;
  vRot = rot;
}`;
const POINT_FRAG = /* glsl */ `
uniform sampler2D uMap;
varying vec3 vColor;
varying float vAlpha;
varying float vRot;
void main() {
  vec2 p = gl_PointCoord - 0.5;
  float c = cos(vRot), s = sin(vRot);
  p = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
  float a = texture2D(uMap, p + 0.5).a * vAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vColor, a);
}`;

/** A soft, lumpy puff (white, its shape in alpha). */
/**
 * A scorch mark: a dark burnt centre (off the middle a little), blotchy soot round it and streaks out, soft ragged
 * edges (alpha). Each `seed` gives a different one: how many blotches and streaks, where, how big, how long.
 */
function makeScorchTexture(THREE, seed = 11) {
  const N = 256;
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d");
  seed = (seed * 7919 + 13) % 2147483646 + 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5; i++) rnd(); // (the first values of a close seed are alike)
  const blot = (x, y, r, a) => {
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,255,255,${a})`);
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  const c = N / 2;
  const cx = c + (rnd() - 0.5) * N * 0.08;
  const cy = c + (rnd() - 0.5) * N * 0.08;
  blot(cx, cy, N * (0.22 + rnd() * 0.12), 0.85 + rnd() * 0.15); // the burnt centre
  const lean = rnd() * Math.PI * 2; // the soot heaps more on one side
  const blots = 14 + Math.floor(rnd() * 22);
  for (let i = 0; i < blots; i++) {
    // soot blotches round it
    const a = rnd() < 0.4 ? lean + (rnd() - 0.5) * 1.6 : rnd() * Math.PI * 2;
    const d = N * (0.04 + rnd() * 0.26);
    blot(cx + Math.cos(a) * d, cy + Math.sin(a) * d, N * (0.03 + rnd() * 0.11), 0.25 + rnd() * 0.45);
  }
  g.lineCap = "round";
  const streaks = 6 + Math.floor(rnd() * 16);
  for (let i = 0; i < streaks; i++) {
    // streaks thrown out by the blast
    const a = rnd() * Math.PI * 2;
    const r0 = N * (0.08 + rnd() * 0.08);
    const r1 = N * (0.24 + rnd() * 0.24);
    const gr = g.createLinearGradient(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0, cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    gr.addColorStop(0, `rgba(255,255,255,${0.25 + rnd() * 0.35})`);
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.strokeStyle = gr;
    g.lineWidth = N * (0.008 + rnd() * 0.03);
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    g.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    g.stroke();
  }
  // inside its square: a soft round edge
  g.globalCompositeOperation = "destination-in";
  const edge = g.createRadialGradient(c, c, N * 0.25, c, c, N * 0.5);
  edge.addColorStop(0, "rgba(255,255,255,1)");
  edge.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = edge;
  g.fillRect(0, 0, N, N);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Cracks round a dent: a small dark dent (lit on one side, its shadow on the other, as if pressed in), and jagged
 * cracks out of it, tapering, some branching, each with a faint light edge beside it (its depth). Each `seed` its own.
 */
function makeCrackTexture(THREE, seed = 5) {
  const N = 512; // (was 256: thin lines stay crisp)
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d");
  seed = (seed * 7919 + 29) % 2147483646 + 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 5; i++) rnd();
  const c = N / 2;
  const dentR = N * (0.07 + rnd() * 0.05);
  const lightA = rnd() * Math.PI * 2; // the side the dent's rim catches the light
  // the dent: dark in, its far wall lit, its near wall in shadow
  let gr = g.createRadialGradient(c, c, 0, c, c, dentR * 1.25);
  gr.addColorStop(0, "rgba(8,5,3,0.8)");
  gr.addColorStop(0.7, "rgba(8,5,3,0.45)");
  gr.addColorStop(1, "rgba(8,5,3,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, N, N);
  const lx = c + Math.cos(lightA) * dentR * 0.75;
  const ly = c + Math.sin(lightA) * dentR * 0.75;
  gr = g.createRadialGradient(lx, ly, 0, lx, ly, dentR * 0.7);
  gr.addColorStop(0, "rgba(255,232,196,0.32)");
  gr.addColorStop(1, "rgba(255,232,196,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, N, N);
  const sx = c - Math.cos(lightA) * dentR * 0.6;
  const sy = c - Math.sin(lightA) * dentR * 0.6;
  gr = g.createRadialGradient(sx, sy, 0, sx, sy, dentR * 0.8);
  gr.addColorStop(0, "rgba(0,0,0,0.55)");
  gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, N, N);
  // the cracks: jagged lines out of the dent's edge, thinner as they go, now and then a branch
  g.lineCap = "butt"; // sharp ends and corners (were round)
  g.lineJoin = "miter";
  const ex = Math.cos(lightA) * 0.8; // its light edge, under a pixel toward the light
  const ey = Math.sin(lightA) * 0.8;
  const crack = (x, y, a, len, w, depth) => {
    const pts = [[x, y]];
    let px = x;
    let py = y;
    const steps = 4 + Math.floor(rnd() * 4);
    const seg = len / steps;
    for (let s = 0; s < steps; s++) {
      // straight runs with sharp kinks round its own direction (not a drifting curve): mostly a little off it,
      // now and then a sharp turn
      const ang = a + (rnd() < 0.25 ? (rnd() - 0.5) * 1.3 : (rnd() - 0.5) * 0.45);
      px += Math.cos(ang) * seg * (0.7 + rnd() * 0.6);
      py += Math.sin(ang) * seg * (0.7 + rnd() * 0.6);
      pts.push([px, py]);
      if (depth < 2 && rnd() < 0.18) crack(px, py, a + (rnd() < 0.5 ? -1 : 1) * (0.5 + rnd() * 0.7), len * (0.25 + rnd() * 0.3), w * 0.65, depth + 1);
    }
    for (const [col, ox, oy] of [["rgba(255,232,196,0.12)", ex, ey], ["rgba(6,4,2,0.9)", 0, 0]]) {
      for (let s = 1; s < pts.length; s++) {
        g.strokeStyle = col;
        g.lineWidth = Math.max(0.5, w * (1 - (s / pts.length) * 0.75));
        g.beginPath();
        g.moveTo(pts[s - 1][0] + ox, pts[s - 1][1] + oy);
        g.lineTo(pts[s][0] + ox, pts[s][1] + oy);
        g.stroke();
      }
    }
  };
  const n = 5 + Math.floor(rnd() * 6);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (rnd() - 0.5) * 0.8;
    const r0 = dentR * (0.6 + rnd() * 0.3);
    crack(c + Math.cos(a) * r0, c + Math.sin(a) * r0, a, N * (0.14 + rnd() * 0.24), N * (0.0018 + rnd() * 0.0016), 0); // hairline: ~1-1.7 px of 512 (was 0.003-0.0065 of 256)
  }
  // soft round edge (nothing reaches its square's rim)
  g.globalCompositeOperation = "destination-in";
  const edge = g.createRadialGradient(c, c, N * 0.3, c, c, N * 0.5);
  edge.addColorStop(0, "rgba(255,255,255,1)");
  edge.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = edge;
  g.fillRect(0, 0, N, N);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePuffTexture(THREE) {
  const N = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d");
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) {
    const a = rnd() * Math.PI * 2;
    const d = i === 0 ? 0 : 10 + rnd() * 18;
    const x = N / 2 + Math.cos(a) * d;
    const y = N / 2 + Math.sin(a) * d;
    const r = i === 0 ? 46 : 24 + rnd() * 16;
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, "rgba(255,255,255,0.55)");
    gr.addColorStop(0.6, "rgba(255,255,255,0.22)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, N, N);
  }
  // keep it inside its square: a soft round edge
  g.globalCompositeOperation = "destination-in";
  const edge = g.createRadialGradient(N / 2, N / 2, N * 0.3, N / 2, N / 2, N * 0.5);
  edge.addColorStop(0, "rgba(255,255,255,1)");
  edge.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = edge;
  g.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** A round glow (white, falling off to nothing). */
function makeGlowTexture(THREE) {
  const N = 128;
  const cv = document.createElement("canvas");
  cv.width = cv.height = N;
  const g = cv.getContext("2d");
  const gr = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.25, "rgba(255,255,255,0.55)");
  gr.addColorStop(0.6, "rgba(255,255,255,0.12)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

/** The target reticle: an outer ring broken in four with ticks, an inner ring and a dot (white; tinted). */
function makeReticleTextures(THREE) {
  const N = 512;
  const c = N / 2;
  const mk = (draw) => {
    const cv = document.createElement("canvas");
    cv.width = cv.height = N;
    const g = cv.getContext("2d");
    g.strokeStyle = g.fillStyle = "#fff";
    g.lineCap = "round";
    draw(g);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const outer = mk((g) => {
    g.lineWidth = 26;
    for (let q = 0; q < 4; q++) {
      const a0 = q * (Math.PI / 2) + 0.2;
      g.beginPath();
      g.arc(c, c, 214, a0, a0 + Math.PI / 2 - 0.4);
      g.stroke();
    }
    // ticks pointing in, in the gaps
    for (let q = 0; q < 4; q++) {
      const a = q * (Math.PI / 2);
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      g.beginPath();
      g.moveTo(c + ca * 246, c + sa * 246);
      g.lineTo(c + ca * 170 - sa * 18, c + sa * 170 + ca * 18);
      g.lineTo(c + ca * 170 + sa * 18, c + sa * 170 - ca * 18);
      g.closePath();
      g.fill();
    }
  });
  const inner = mk((g) => {
    g.lineWidth = 12;
    const seg = 12;
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2;
      g.beginPath();
      g.arc(c, c, 118, a0, a0 + (Math.PI * 2) / seg - 0.16);
      g.stroke();
    }
    g.lineWidth = 9;
    for (let q = 0; q < 4; q++) {
      const a = q * (Math.PI / 2) + Math.PI / 4;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * 44, c + Math.sin(a) * 44);
      g.lineTo(c + Math.cos(a) * 88, c + Math.sin(a) * 88);
      g.stroke();
    }
    g.beginPath();
    g.arc(c, c, 16, 0, Math.PI * 2);
    g.fill();
  });
  const glow = mk((g) => {
    const gr = g.createRadialGradient(c, c, 150, c, c, 250);
    gr.addColorStop(0, "rgba(255,255,255,0)");
    gr.addColorStop(0.55, "rgba(255,255,255,0.35)");
    gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr;
    g.fillRect(0, 0, N, N);
  });
  return { outer, inner, glow };
}

/** A pool of camera-facing particles (one draw), each simulated on the CPU; swap-removed, so the live ones are packed. */
const PUFF_FLOOR_RADIUS = 0.38; // the share of a puff's size (its sprite's visible radius) kept above its floor

function createParticlePool(THREE, { max, additive, map, renderOrder, name }) {
  const pos = new Float32Array(max * 3);
  const col = new Float32Array(max * 3);
  const alp = new Float32Array(max);
  const siz = new Float32Array(max);
  const rot = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  const attr = (arr, n) => new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", attr(pos, 3));
  geo.setAttribute("color", attr(col, 3));
  geo.setAttribute("alpha", attr(alp, 1));
  geo.setAttribute("size", attr(siz, 1));
  geo.setAttribute("rot", attr(rot, 1));
  geo.setDrawRange(0, 0);
  const uniforms = { uMap: { value: map }, uScale: { value: 600 } };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: POINT_VERT,
    fragmentShader: POINT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  const points = new THREE.Points(geo, material);
  points.name = name;
  points.frustumCulled = false;
  points.renderOrder = renderOrder;
  // simulation
  const vel = new Float32Array(max * 3);
  const age = new Float32Array(max);
  const life = new Float32Array(max);
  const s0 = new Float32Array(max);
  const s1 = new Float32Array(max);
  const a0 = new Float32Array(max);
  const rs = new Float32Array(max);
  const drag = new Float32Array(max);
  const buoy = new Float32Array(max);
  const hot = new Float32Array(max * 3);
  const base = new Float32Array(max * 3);
  const hotK = new Float32Array(max);
  const fadePow = new Float32Array(max);
  const mode = new Uint8Array(max);
  const pa = new Float32Array(max);
  const pb = new Float32Array(max);
  const pc = new Float32Array(max);
  const shrK = new Float32Array(max); // from this share of its life the puff shrinks …
  const shrTo = new Float32Array(max).fill(1); // … to this share of its size (1: never)
  const flo = new Float32Array(max).fill(NaN); // a floor the puff's sprite stays above (NaN: none)
  const owner = new Array(max).fill(null);
  let n = 0;
  const F1 = [alp, siz, rot, age, life, s0, s1, a0, rs, drag, buoy, hotK, fadePow, mode, pa, pb, pc, flo, shrK, shrTo];
  const F3 = [pos, col, vel, hot, base];
  function kill(i) {
    const j = --n;
    if (i === j) {
      owner[j] = null;
      return;
    }
    for (const a of F1) a[i] = a[j];
    for (const a of F3) {
      a[i * 3] = a[j * 3];
      a[i * 3 + 1] = a[j * 3 + 1];
      a[i * 3 + 2] = a[j * 3 + 2];
    }
    owner[i] = owner[j];
    owner[j] = null;
  }
  /** One particle (o: { x, y, z, vx, vy, vz, life, size0, size1, alpha, hot: Color, base: Color, hotK, fade, drag, buoy, mode, a, b, c, owner }). */
  function spawn(o) {
    if (n >= max) return -1;
    const i = n++;
    pos[i * 3] = o.x;
    pos[i * 3 + 1] = o.y;
    pos[i * 3 + 2] = o.z;
    vel[i * 3] = o.vx || 0;
    vel[i * 3 + 1] = o.vy || 0;
    vel[i * 3 + 2] = o.vz || 0;
    age[i] = 0;
    life[i] = Math.max(0.02, o.life);
    s0[i] = o.size0;
    s1[i] = o.size1 == null ? o.size0 : o.size1;
    a0[i] = o.alpha == null ? 1 : o.alpha;
    rot[i] = Math.random() * Math.PI * 2;
    rs[i] = (Math.random() - 0.5) * (o.spin == null ? 1.2 : o.spin);
    drag[i] = o.drag || 0;
    buoy[i] = o.buoy || 0;
    hot[i * 3] = o.hot.r;
    hot[i * 3 + 1] = o.hot.g;
    hot[i * 3 + 2] = o.hot.b;
    const b = o.base || o.hot;
    base[i * 3] = b.r;
    base[i * 3 + 1] = b.g;
    base[i * 3 + 2] = b.b;
    hotK[i] = o.hotK == null ? 0.2 : o.hotK;
    fadePow[i] = o.fade == null ? 1.4 : o.fade;
    mode[i] = o.mode || MODE_FREE;
    pa[i] = o.a || 0;
    pb[i] = o.b || 0;
    pc[i] = o.c || 0;
    flo[i] = o.floor == null ? NaN : o.floor;
    shrK[i] = o.shrinkFrom == null ? 1 : o.shrinkFrom;
    shrTo[i] = o.shrinkTo == null ? 1 : o.shrinkTo;
    owner[i] = o.owner || null;
    alp[i] = 0;
    siz[i] = s0[i];
    col[i * 3] = hot[i * 3];
    col[i * 3 + 1] = hot[i * 3 + 1];
    col[i * 3 + 2] = hot[i * 3 + 2];
    return i;
  }
  function update(dt) {
    let i = 0;
    while (i < n) {
      age[i] += dt;
      if (age[i] >= life[i]) {
        kill(i);
        continue;
      }
      const k = age[i] / life[i];
      const i3 = i * 3;
      const m = mode[i];
      const O = owner[i];
      let cut = 1;
      if (m === MODE_SURGE) {
        // a torus along the table, spreading out with the shockwave and rolling outward as it goes
        const B = O;
        const q = Math.min(1, B.age / B.surgeSec);
        const R = B.surgeR * (0.08 + 0.92 * (1 - Math.pow(1 - q, 3)));
        const tube = B.surgeTube * (0.5 + 0.5 * q);
        const ph = pb[i] + B.age * 3.2;
        const th = pa[i];
        const rr = R + Math.cos(ph) * tube * pc[i];
        pos[i3] = B.x + Math.cos(th) * rr;
        pos[i3 + 1] = B.y + tube * (1 + Math.sin(ph) * pc[i]);
        pos[i3 + 2] = B.z + Math.sin(th) * rr;
      } else if (m === MODE_CAP || m === MODE_STEM) {
        const B = O;
        const t = B.age;
        const H = B.height * (1 - Math.exp(-t / 0.6));
        const qd = Math.min(1, Math.max(0, (t / B.life - B.shrinkFrom) / (1 - B.shrinkFrom)));
        const draw = 1 - B.contract * qd * qd * (3 - 2 * qd); // as it dies away the cloud draws in
        if (m === MODE_CAP) {
          const R = B.capR * (0.3 + 0.7 * (1 - Math.exp(-t / 0.55))) * draw;
          const r = B.capr * (0.45 + 0.55 * (1 - Math.exp(-t / 0.5))) * draw;
          const th = pa[i] + t * 0.18;
          const ph = pb[i] - t * 2.1; // the cap rolls: up in the middle, out over the top, down its outside
          const rr = R + r * Math.cos(ph) * pc[i];
          pos[i3] = B.x + Math.cos(th) * rr;
          pos[i3 + 1] = B.y + H + r * Math.sin(ph) * pc[i] * 0.85;
          pos[i3 + 2] = B.z + Math.sin(th) * rr;
        } else {
          const sUp = Math.min(1, pa[i] + t * 0.28);
          const th = pb[i] + t * 0.9;
          const rr = B.stemR * (0.55 + 0.45 * sUp) * pc[i] * draw;
          pos[i3] = B.x + Math.cos(th) * rr;
          pos[i3 + 1] = B.y + H * sUp * 0.92;
          pos[i3 + 2] = B.z + Math.sin(th) * rr;
        }
      } else {
        const d = Math.exp(-drag[i] * dt);
        vel[i3] *= d;
        vel[i3 + 1] = vel[i3 + 1] * d + buoy[i] * dt;
        vel[i3 + 2] *= d;
        pos[i3] += vel[i3] * dt;
        pos[i3 + 1] += vel[i3 + 1] * dt;
        pos[i3 + 2] += vel[i3 + 2] * dt;
        if (m === MODE_TRAIL && O && O.flying) {
          // a flying rocket keeps its trail at most trailLength long: puffs farther back go
          const behind = (O.pathDist - pa[i]) / Math.max(1e-6, O.trailLen);
          if (behind >= 1) {
            kill(i);
            continue;
          }
          cut = behind > 0.6 ? 1 - (behind - 0.6) / 0.4 : 1;
        }
      }
      const ks = k < hotK[i] ? k / Math.max(1e-6, hotK[i]) : 1;
      const e = ks * ks * (3 - 2 * ks);
      const dim = 1 - 0.35 * k;
      col[i3] = (hot[i3] + (base[i3] - hot[i3]) * e) * dim;
      col[i3 + 1] = (hot[i3 + 1] + (base[i3 + 1] - hot[i3 + 1]) * e) * dim;
      col[i3 + 2] = (hot[i3 + 2] + (base[i3 + 2] - hot[i3 + 2]) * e) * dim;
      const fin = Math.min(1, age[i] / 0.06);
      alp[i] = a0[i] * fin * Math.pow(1 - k, fadePow[i]) * cut;
      const g = 1 - (1 - k) * (1 - k);
      siz[i] = s0[i] + (s1[i] - s0[i]) * g;
      if (k > shrK[i]) {
        const q = (k - shrK[i]) / Math.max(1e-6, 1 - shrK[i]);
        siz[i] *= 1 + (shrTo[i] - 1) * q * q * (3 - 2 * q);
      }
      // kept above its floor (the table): the sprite's visible radius stays out of it
      if (flo[i] === flo[i]) pos[i3 + 1] = Math.max(pos[i3 + 1], flo[i] + siz[i] * PUFF_FLOOR_RADIUS);
      rot[i] += rs[i] * dt;
      i++;
    }
    geo.setDrawRange(0, n);
    if (n > 0) {
      for (const name of ["position", "color", "alpha", "size", "rot"]) {
        const a = geo.attributes[name];
        a.clearUpdateRanges?.();
        a.addUpdateRange?.(0, n * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
  return {
    points,
    uniforms,
    spawn,
    update,
    count: () => n,
    dispose() {
      geo.dispose();
      material.dispose();
    },
  };
}

const FLAME_VERT = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
// A flame along the cone: hot at the nozzle (v = 1 at the base), fading down its length, flickering.
const FLAME_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform vec3 uCore;
uniform float uTime;
uniform float uPower;
varying vec2 vUv;
void main() {
  float along = 1.0 - vUv.y; // 0 at the nozzle, 1 at the tip
  float flick = 0.82 + 0.18 * sin(uTime * 61.0 + vUv.x * 37.7) * sin(uTime * 23.0 - along * 9.0);
  float body = pow(max(0.0, 1.0 - along), 1.6) * flick;
  vec3 c = mix(uColor, uCore, pow(max(0.0, 1.0 - along * 1.6), 2.0));
  float a = body * uPower;
  if (a < 0.003) discard;
  gl_FragColor = vec4(c * a, a);
}`;

const RING_FRAG = /* glsl */ `
uniform vec3 uColor;
uniform float uFade;
uniform float uWidth;
varying vec2 vUv;
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float band = smoothstep(1.0 - uWidth, 1.0 - uWidth * 0.35, d) * (1.0 - smoothstep(1.0 - uWidth * 0.35, 1.0, d));
  float a = band * uFade;
  if (a < 0.003) discard;
  gl_FragColor = vec4(uColor * a, a);
}`;

export function createMeetingRoomRockets(deps) {
  const {
    THREE,
    scene,
    canvas,
    getCamera,
    settings = MR_ROCKETS,
    applyEnvironment = () => {},
    isActive, // the launcher can be used now (the round on, the player in it)
    getCarLength, // the player's car's length (world units)
    getTable, // { mesh, y, cx, cz, hx, hz }: the table's driving surface
    getObstacles, // meshes a rocket can hit
    hitCars, // (a, b, radius, ignoreCtx) → { t, point, ctx } | null: the nearest car on the segment a → b
    getRivals, // (ctx) → [{ ctx, x, z }]: the other cars still on the table (targets for that car's launcher)
    canFire, // (ctx) → that car can fire now (the round on, it on the table, driving)
    onBlast, // (point, radius, directCtx) → push the cars (the scene's physics)
    onLaunch = () => {}, // () → a rocket leaves the launcher and starts its flight: its sound (returns its stop())
    canCinematic = () => false, // a slow-motion shot can start now
    onCinematic = () => {}, // ({ point, dir, rocket, ctx }) → a rocket about to hit (ctx: the car): the shot begins
    onCinematicImpact = () => {}, // (point, directCtx) → that rocket's blast (directCtx null: it missed the car)
    getShotCamera = () => null, // the slow-motion shot's camera position (a Vector3) while it films, else null
    getTimeScale = () => 1, // the game's speed (share of real time: the slow motion's)
    shapePath = null, // (p0, p1, p2, p3, len) → may move the way's middle points (p1, p2) as it starts its flight
  } = deps;
  const S = settings;

  // ---- shared resources
  const puffTex = makePuffTexture(THREE);
  const glowTex = makeGlowTexture(THREE);
  const reticleTex = makeReticleTextures(THREE);
  const smoke = createParticlePool(THREE, { max: S.maxSmoke, additive: false, map: puffTex, renderOrder: 8, name: "rocketSmoke" });
  const fire = createParticlePool(THREE, { max: S.maxFire, additive: true, map: glowTex, renderOrder: 9, name: "rocketFire" });
  // the blasts' clouds: glowing (additive) puffs
  const glow = createParticlePool(THREE, { max: S.maxGlow, additive: true, map: puffTex, renderOrder: 8.5, name: "rocketBlastGlow" });
  scene.add(smoke.points);
  scene.add(fire.points);
  scene.add(glow.points);
  // One light for the flying rocket's engine and the blasts' flash (made once, so no material ever recompiles for it).
  const fxLight = new THREE.PointLight(0xff8a3a, 0, 1, 2);
  fxLight.name = "rocketFxLight";
  scene.add(fxLight);
  const blastColors = S.blastColors.map((c) => new THREE.Color(c));
  const cHotFire = new THREE.Color(1, 0.92, 0.62);
  const cFireOrange = new THREE.Color(1, 0.42, 0.08);
  const cTrailHot = new THREE.Color(1, 0.72, 0.38);
  const cTrail = new THREE.Color(S.trailColor);
  const cSpark = new THREE.Color(1, 0.85, 0.45);
  const cWhite = new THREE.Color(1, 1, 1);
  const cHotCloud = new THREE.Color(0.85, 0.9, 1); // the cloud's first flash: blue-white
  const cFireViolet = new THREE.Color(0.55, 0.32, 1);

  // Shockwave rings and flashes (a few, reused).
  const ringGeo = new THREE.PlaneGeometry(1, 1);
  ringGeo.rotateX(-Math.PI / 2);
  const rings = [];
  const flashes = [];
  for (let i = 0; i < 3; i++) {
    const m = new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color() }, uFade: { value: 0 }, uWidth: { value: 0.3 } },
      vertexShader: FLAME_VERT,
      fragmentShader: RING_FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, m);
    ring.name = "rocketShockwave";
    ring.visible = false;
    ring.renderOrder = 7;
    ring.frustumCulled = false;
    scene.add(ring);
    rings.push({ mesh: ring, t: -1, life: 0.6, maxR: 1 });
    const fm = new THREE.SpriteMaterial({
      map: glowTex,
      color: 0xd8dcff,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    });
    const fl = new THREE.Sprite(fm);
    fl.name = "rocketFlash";
    fl.visible = false;
    fl.renderOrder = 10;
    scene.add(fl);
    flashes.push({ sprite: fl, t: -1, life: 0.3, size: 1 });
  }

  // The scorch marks on the table (a few, made once and reused, so no material compiles mid-game). Cut at the
  // table's edges (in their shader: the table's top in world x / z), not hanging past them in the air.
  const scorchTexs = [];
  for (let i = 0; i < S.scorchShapes; i++) scorchTexs.push(makeScorchTexture(THREE, 11 + i * 97));
  const scorchClip = { value: new THREE.Vector4(-1e9, -1e9, 1e9, 1e9) }; // min x, min z, max x, max z
  const crackTexs = [];
  for (let i = 0; i < S.crackShapes; i++) crackTexs.push(makeCrackTexture(THREE, 7 + i * 131));
  /** Cut at the table's edges (scorchClip) in its shader. */
  function clipToTable(m, key) {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uScorchClip = scorchClip;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vScorchXZ;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvScorchXZ = (modelMatrix * vec4(transformed, 1.0)).xz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec4 uScorchClip;\nvarying vec2 vScorchXZ;")
        .replace(
          "void main() {",
          "void main() {\n  if (any(lessThan(vScorchXZ, uScorchClip.xy)) || any(greaterThan(vScorchXZ, uScorchClip.zw))) discard;",
        );
    };
    m.customProgramCacheKey = () => key;
  }
  const scorches = [];
  for (let i = 0; i < S.scorchMax; i++) {
    const m = new THREE.MeshBasicMaterial({
      map: scorchTexs[i % scorchTexs.length],
      color: 0x050403,
      side: THREE.DoubleSide, // (seen either way when mirrored: a negative scale)
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uScorchClip = scorchClip;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec2 vScorchXZ;")
        .replace("#include <project_vertex>", "#include <project_vertex>\nvScorchXZ = (modelMatrix * vec4(transformed, 1.0)).xz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec4 uScorchClip;\nvarying vec2 vScorchXZ;")
        .replace(
          "void main() {",
          "void main() {\n  if (any(lessThan(vScorchXZ, uScorchClip.xy)) || any(greaterThan(vScorchXZ, uScorchClip.zw))) discard;",
        );
    };
    m.customProgramCacheKey = () => "rocketScorch";
    const mesh = new THREE.Mesh(ringGeo, m);
    mesh.name = "rocketScorch";
    mesh.visible = false;
    mesh.renderOrder = 2;
    scene.add(mesh);
    const cm = new THREE.MeshBasicMaterial({
      map: crackTexs[i % crackTexs.length],
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3, // over the scorch
      polygonOffsetUnits: -3,
    });
    clipToTable(cm, "rocketCrack");
    const crack = new THREE.Mesh(ringGeo, cm);
    crack.name = "rocketCrack";
    crack.visible = false;
    crack.renderOrder = 3;
    scene.add(crack);
    scorches.push({ mesh, crack, t: -1, born: 0, dark: S.scorchOpacity });
  }
  let scorchBorn = 0;
  /** A scorch mark on the table at (x, z), its top at y. */
  function spawnScorch(x, y, z, len, table) {
    let sc = scorches.find((s) => s.t < 0);
    if (!sc) sc = scorches.reduce((a, b) => (a.born < b.born ? a : b)); // all in use: the oldest
    sc.t = 0;
    sc.born = ++scorchBorn;
    scorchClip.value.set(table.cx - table.hx, table.cz - table.hz, table.cx + table.hx, table.cz + table.hz);
    const d = S.scorchRadius * len * 2 * (0.8 + Math.random() * 0.4);
    const st = S.scorchStretch[0] + Math.random() * (S.scorchStretch[1] - S.scorchStretch[0]);
    const flip = Math.random() < 0.5 ? -1 : 1; // mirrored half the time
    sc.mesh.position.set(x, y + len * 0.003, z);
    sc.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
    sc.mesh.scale.set(d * st * flip, 1, d / st);
    sc.mesh.material.map = scorchTexs[(Math.random() * scorchTexs.length) | 0]; // (same kind of texture: no recompile)
    sc.dark = S.scorchOpacity * (S.scorchDarkness[0] + Math.random() * (S.scorchDarkness[1] - S.scorchDarkness[0]));
    sc.mesh.material.opacity = sc.dark;
    sc.mesh.visible = true;
    // its cracks round the dent: their own shape and turn, a share of its size
    const cd = (S.scorchRadius * len * 2) * (S.crackSize[0] + Math.random() * (S.crackSize[1] - S.crackSize[0]));
    sc.crack.position.set(x, y + len * 0.004, z);
    sc.crack.rotation.set(0, Math.random() * Math.PI * 2, 0);
    sc.crack.scale.set(cd, 1, cd);
    sc.crack.material.map = crackTexs[(Math.random() * crackTexs.length) | 0];
    sc.crack.material.opacity = S.crackOpacity;
    sc.crack.visible = true;
  }

  // The table's chips: one instanced mesh of faceted stones (a jittered icosahedron, made once); their material
  // follows the table's own each frame (its colour, texture, sheen and glow, which change with the light), so they
  // are its very colour.
  // Their shapes: chipShapes broken stones, each its own (so they don't all look alike): a rough lumpy ball
  // (finely faceted), split by chipCutsPerShape flat fracture faces at random angles (the clean planes of a broken
  // piece, sharp edged), then stretched and flattened its own way. Each its own instanced mesh, sharing the material.
  function makeChipGeo(seed) {
    const g = new THREE.IcosahedronGeometry(0.5, 2);
    const pos = g.attributes.position;
    let s = (seed * 7919 + 13) % 2147483646 + 1;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const lobes = [];
    for (let k = 0; k < 3; k++) lobes.push([new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0.15 + rnd() * 0.25]);
    const cuts = [];
    const nCuts = S.chipCutsPerShape[0] + Math.floor(rnd() * (S.chipCutsPerShape[1] - S.chipCutsPerShape[0] + 1));
    for (let k = 0; k < nCuts; k++) cuts.push([new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0.16 + rnd() * 0.22]);
    const stretch = new THREE.Vector3(1 + rnd() * 0.6, 0.45 + rnd() * 0.4, 0.75 + rnd() * 0.4);
    const done = new Map(); // a corner shared by several faces moves the same way (no gaps)
    const v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      const key = `${pos.getX(i).toFixed(4)},${pos.getY(i).toFixed(4)},${pos.getZ(i).toFixed(4)}`;
      if (!done.has(key)) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize();
        let r = 0.5;
        for (const [d, a] of lobes) r += 0.5 * a * Math.max(0, v.dot(d)) ** 2; // lumpy, not round
        r *= 0.96 + rnd() * 0.08; // rough
        v.multiplyScalar(r);
        for (const [n, o] of cuts) {
          const dd = v.dot(n);
          if (dd > o) v.addScaledVector(n, o - dd); // onto the fracture plane: a flat broken face
        }
        v.multiply(stretch);
        done.set(key, v.clone());
      }
      const q = done.get(key);
      pos.setXYZ(i, q.x, q.y, q.z);
    }
    g.computeVertexNormals();
    g.computeBoundingSphere();
    return g;
  }
  const chipMat = new THREE.MeshStandardMaterial({ color: 0xcc5300, roughness: 0.9, metalness: 0, flatShading: true });
  const chipMeshes = [];
  const chipPerMesh = Math.ceil(S.chipMax / S.chipShapes);
  for (let k = 0; k < S.chipShapes; k++) {
    const m = new THREE.InstancedMesh(makeChipGeo(17 + k * 61), chipMat, chipPerMesh);
    m.name = "rocketTableChips";
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.frustumCulled = false;
    m.castShadow = false;
    m.receiveShadow = false;
    m.visible = false;
    scene.add(m);
    chipMeshes.push(m);
  }
  /** Chip i's place: its shape's mesh (i % chipShapes), its slot there. */
  const setChipMatrix = (i, m) => chipMeshes[i % S.chipShapes].setMatrixAt((i / S.chipShapes) | 0, m);
  // its motion-blur copies: per copy (nearest first) one see-through mesh per shape, the same slots
  const blurMats = [];
  const blurMeshes = []; // [copy][shape]
  for (let g = 0; g < S.chipBlurGhosts; g++) {
    const bm = new THREE.MeshStandardMaterial();
    blurMats.push(bm);
    const row = [];
    for (let k = 0; k < S.chipShapes; k++) {
      const m = new THREE.InstancedMesh(chipMeshes[k].geometry, bm, chipPerMesh);
      m.name = "rocketTableChipsBlur";
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = 4;
      for (let s = 0; s < chipPerMesh; s++) m.setMatrixAt(s, new THREE.Matrix4().makeScale(0, 0, 0));
      scene.add(m);
      row.push(m);
    }
    blurMeshes.push(row);
  }
  const setBlurMatrix = (g, i, m) => blurMeshes[g][i % S.chipShapes].setMatrixAt((i / S.chipShapes) | 0, m);
  /** The blur copies look like the chips (the table's look), see-through. */
  function matchBlurToChips() {
    for (let g = 0; g < blurMats.length; g++) {
      const bm = blurMats[g];
      const relink = bm.map !== chipMat.map || bm.envMap !== chipMat.envMap;
      bm.copy(chipMat);
      bm.transparent = true;
      bm.depthWrite = false;
      bm.opacity = S.chipBlurOpacity * (1 - g / S.chipBlurGhosts);
      if (relink) bm.needsUpdate = true;
    }
  }
  const _blurCam = new THREE.Vector3();
  const _blurDir = new THREE.Vector3();
  const _blurP = new THREE.Vector3();
  let blurOn = false;
  function clearBlur(i, c) {
    for (let g = 0; g < S.chipBlurGhosts; g++) setBlurMatrix(g, i, _zeroM);
    c.blur = false;
  }
  const _chipTint = new THREE.Color();
  const setChipsVisible = (on) => {
    for (const m of chipMeshes) m.visible = on;
  };
  const chips = [];
  for (let i = 0; i < S.chipMax; i++) {
    chips.push({ t: -1, life: 1, born: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: new THREE.Vector3(), size: 0, floorY: 0, delay: 0, blur: false, shotT: -1 });
  }
  const _chipM = new THREE.Matrix4();
  const _chipQ = new THREE.Quaternion();
  const _chipS = new THREE.Vector3();
  const _chipAxis = new THREE.Vector3();
  const _chipAim = new THREE.Vector3();
  const _chipWay = new THREE.Vector3();
  const _chipSide = new THREE.Vector3();
  const _chipUpV = new THREE.Vector3();
  const _zeroM = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < S.chipMax; i++) {
    setChipMatrix(i, _zeroM);
    chipMeshes[i % S.chipShapes].setColorAt((i / S.chipShapes) | 0, _chipTint.setRGB(1, 1, 1));
  }
  let chipBorn = 0;
  let chipsAlive = 0;
  let chipTable = null; // the table's box, for their bounce (off its top only, not past its edges)
  const randIn = (r) => r[0] + Math.random() * (r[1] - r[0]);
  /** The chips of the table thrown out at (x, z), its top at y. */
  function spawnChips(x, y, z, len, table, filmed = false) {
    chipTable = table;
    // filmed in slow motion: more, bigger, and some right at the shot's camera (in its frame), not the play camera
    const shotCam = filmed ? getShotCamera() : null;
    const cine = !!shotCam;
    const n = Math.round(randIn(S.chipCount) * (cine ? S.chipCineMul : 1));
    const cam = getCamera();
    const camN = cine
      ? Math.round(randIn(S.chipCineCam))
      : cam
        ? S.chipCamCount[(Math.random() * S.chipCamCount.length) | 0]
        : 0; // the last camN fly near the camera
    for (let k = 0; k < n; k++) {
      let c = chips.find((ch) => ch.t < 0);
      if (!c) c = chips.reduce((a, b) => (a.born < b.born ? a : b));
      c.t = 0;
      c.delay = 0;
      c.shotT = -1;
      c.born = ++chipBorn;
      c.life = randIn(S.chipLife);
      const pick = Math.random();
      const bigShare = cine ? S.chipCineBigShare : S.chipBigShare;
      c.size = randIn(pick < bigShare ? S.chipBigSize : pick < bigShare + S.chipSmallShare ? S.chipSmallSize : S.chipSize) * len;
      c.s.set(c.size * (0.7 + Math.random() * 0.6), c.size * (0.5 + Math.random() * 0.5), c.size * (0.7 + Math.random() * 0.6));
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * len * 0.15;
      c.p.set(x + Math.cos(a) * r, y + c.size * 0.5, z + Math.sin(a) * r);
      const out = randIn(S.chipOut) * len * (Math.random() < S.chipFarShare ? randIn(S.chipFarMul) : 1);
      c.v.set(Math.cos(a) * out, randIn(S.chipUp) * len, Math.sin(a) * out);
      if (k >= n - camN) {
        // on a fall that reaches a point off the lens (any way round, by a random share of the way) in its own time
        c.size = randIn(S.chipCamSize) * len;
        c.s.set(c.size * (0.7 + Math.random() * 0.6), c.size * (0.5 + Math.random() * 0.5), c.size * (0.7 + Math.random() * 0.6));
        if (cine) _chipAim.copy(shotCam);
        else cam.getWorldPosition(_chipAim);
        const way = _chipWay.subVectors(_chipAim, c.p);
        const dist = way.length();
        way.normalize();
        const side = _chipSide.set(-way.z, 0, way.x);
        if (side.lengthSq() < 1e-8) side.set(1, 0, 0);
        side.normalize();
        const up = _chipUpV.crossVectors(side, way).normalize();
        const ang = Math.random() * Math.PI * 2;
        const off = dist * randIn(cine ? S.chipCineCamMiss : S.chipCamMiss);
        _chipAim.addScaledVector(side, Math.cos(ang) * off).addScaledVector(up, Math.sin(ang) * off);
        const T = randIn(cine ? S.chipCineCamSec : S.chipCamSec);
        const g = S.chipGravity * len;
        c.v.subVectors(_chipAim, c.p).multiplyScalar(1 / T);
        c.v.y += 0.5 * g * T;
        c.delay = randIn(cine ? S.chipCineCamDelay : S.chipCamDelay);
        c.shotT = cine ? T : -1; // (a slow-motion shot's: it waits till it's past)
        c.life = Math.max(c.life, c.delay + T + 0.4);
        c.w.multiplyScalar(0.8 + Math.random());
      }
      c.q.setFromEuler(new THREE.Euler(Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3));
      c.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(Math.random() * S.chipSpin * (cine ? S.chipCineSpin : 1));
      c.floorY = y;
      // a little lighter or darker each (not all one flat colour)
      const ci = chips.indexOf(c);
      const tint = S.chipTint[0] + Math.random() * (S.chipTint[1] - S.chipTint[0]);
      chipMeshes[ci % S.chipShapes].setColorAt((ci / S.chipShapes) | 0, _chipTint.setRGB(tint, tint * (0.97 + Math.random() * 0.03), tint * (0.94 + Math.random() * 0.06)));
    }
    for (const m of chipMeshes) if (m.instanceColor) m.instanceColor.needsUpdate = true;
    setChipsVisible(true);
  }
  /** The chips' material: the table's own look, as it is now. */
  function matchChipsToTable() {
    const table = getTable();
    const src = table && table.mesh && table.mesh.material;
    if (!src || Array.isArray(src)) return;
    if (src.color) chipMat.color.copy(src.color);
    if (src.emissive) chipMat.emissive.copy(src.emissive);
    if (src.emissiveIntensity !== undefined) chipMat.emissiveIntensity = src.emissiveIntensity;
    if (src.roughness !== undefined) chipMat.roughness = src.roughness;
    if (src.metalness !== undefined) chipMat.metalness = src.metalness;
    if (src.envMapIntensity !== undefined) chipMat.envMapIntensity = src.envMapIntensity;
    if (chipMat.envMap !== (src.envMap || null)) {
      chipMat.envMap = src.envMap || null;
      chipMat.needsUpdate = true;
    }
    if (chipMat.map !== (src.map || null)) {
      chipMat.map = src.map || null;
      chipMat.needsUpdate = true;
    }
  }
  function updateChips(dt) {
    if (!chipsAlive && !chipMeshes[0].visible) return;
    matchChipsToTable();
    // the camera the chips are seen from (the slow-motion shot's while it films), for their motion blur
    const shot = getShotCamera();
    const camNow = getCamera();
    const haveCam = !!(shot || camNow);
    if (shot) _blurCam.copy(shot);
    else if (camNow) camNow.getWorldPosition(_blurCam);
    const blurLen = Math.max(1e-4, getCarLength() || 0);
    const shutter = S.chipBlurSec * Math.max(S.chipBlurMinScale, getTimeScale());
    let anyBlur = false;
    const g = S.chipGravity * Math.max(1e-4, getCarLength() || 0);
    chipsAlive = 0;
    for (let i = 0; i < chips.length; i++) {
      const c = chips[i];
      if (c.t < 0) continue;
      c.t += dt;
      if (c.t >= c.life) {
        c.t = -1;
        setChipMatrix(i, _zeroM);
        if (c.blur) clearBlur(i, c);
        continue;
      }
      chipsAlive++;
      if (c.delay > 0) {
        // not thrown yet (a camera chip's own moment)
        c.delay -= dt;
        c.t -= dt;
        setChipMatrix(i, _zeroM);
        continue;
      }
      c.v.y -= g * dt;
      c.p.addScaledVector(c.v, dt);
      const T = chipTable;
      const overTable = T && Math.abs(c.p.x - T.cx) < T.hx && Math.abs(c.p.z - T.cz) < T.hz;
      const rest = c.floorY + c.size * 0.3;
      if (overTable && c.p.y < rest && c.v.y < 0) {
        c.p.y = rest;
        c.v.y = -c.v.y * S.chipBounce;
        c.v.x *= S.chipFriction;
        c.v.z *= S.chipFriction;
        c.w.multiplyScalar(S.chipFriction);
      }
      const wl = c.w.length();
      if (wl > 1e-5) {
        _chipQ.setFromAxisAngle(_chipAxis.copy(c.w).multiplyScalar(1 / wl), wl * dt);
        c.q.premultiply(_chipQ);
      }
      const left = c.life - c.t;
      const k = left < S.chipShrinkSec ? left / S.chipShrinkSec : 1;
      _chipS.copy(c.s).multiplyScalar(k);
      _chipM.compose(c.p, c.q, _chipS);
      setChipMatrix(i, _chipM);
      // its motion blur: near the camera, fading copies back along its way (a shutter's streak)
      let streak = 0;
      if (haveCam) {
        const near = S.chipBlurNear * blurLen;
        const d = c.p.distanceTo(_blurCam);
        const w = THREE.MathUtils.clamp((near - d) / (near * 0.4), 0, 1);
        if (w > 0) {
          const sp = c.v.length();
          streak = Math.min(sp * shutter, S.chipBlurMax * c.size) * w;
          if (streak < c.size * 0.3) streak = 0;
          else _blurDir.copy(c.v).multiplyScalar(1 / sp);
        }
      }
      if (streak > 0) {
        anyBlur = true;
        c.blur = true;
        for (let g = 0; g < S.chipBlurGhosts; g++) {
          _blurP.copy(c.p).addScaledVector(_blurDir, (-streak * (g + 1)) / S.chipBlurGhosts);
          _chipM.compose(_blurP, c.q, _chipS);
          setBlurMatrix(g, i, _chipM);
        }
      } else if (c.blur) clearBlur(i, c);
    }
    for (const m of chipMeshes) m.instanceMatrix.needsUpdate = true;
    if (!chipsAlive) setChipsVisible(false);
    if (anyBlur || blurOn) {
      if (anyBlur) matchBlurToChips();
      for (const row of blurMeshes)
        for (const m of row) {
          m.instanceMatrix.needsUpdate = true;
          m.visible = anyBlur;
        }
      blurOn = anyBlur;
    }
  }

  // ---- the target marker
  const marker = new THREE.Group();
  marker.name = "rocketTargetMarker";
  marker.visible = false;
  const markerGeo = new THREE.PlaneGeometry(1, 1);
  markerGeo.rotateX(-Math.PI / 2);
  const mkMarkerMat = (map, opacity, additive) =>
    new THREE.MeshBasicMaterial({
      map,
      color: S.markerColor,
      transparent: true,
      opacity,
      depthWrite: false,
      toneMapped: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -4,
    });
  const markerGlow = new THREE.Mesh(markerGeo, mkMarkerMat(reticleTex.glow, 0.9, true));
  const markerOuter = new THREE.Mesh(markerGeo, mkMarkerMat(reticleTex.outer, 1, false));
  const markerInner = new THREE.Mesh(markerGeo, mkMarkerMat(reticleTex.inner, 0.95, false));
  const markerPulse = new THREE.Mesh(markerGeo, mkMarkerMat(reticleTex.glow, 0, true));
  markerGlow.scale.setScalar(1.25);
  markerInner.position.y = 0.0004;
  markerOuter.position.y = 0.0002;
  [markerGlow, markerOuter, markerInner, markerPulse].forEach((m, i) => {
    m.renderOrder = 4 + i * 0.01;
    m.frustumCulled = false;
    marker.add(m);
  });
  scene.add(marker);
  const markerState = {
    on: false, // toggled by right-click
    shown: 0, // 0..1: its pop in / out
    valid: false, // it has a place on the table
    pos: new THREE.Vector3(),
    spin: 0,
    pulse: 0,
    lock: 0,
  };
  const cMarker = new THREE.Color(S.markerColor);
  const cLock = new THREE.Color(S.markerLockColor);

  // ---- input
  const mouse = { ndc: new THREE.Vector2(), has: false, down: [null, null, null] };
  const raycaster = new THREE.Raycaster();
  function updateMouse(e) {
    const r = canvas.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return;
    mouse.ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    mouse.has = true;
  }
  const onPointerMove = (e) => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    updateMouse(e);
  };
  const onPointerDown = (e) => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    updateMouse(e);
    if (e.button === 0 || e.button === 2) mouse.down[e.button] = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  const CLICK_MOVE_PX = 6;
  const CLICK_MAX_MS = 450;
  const onPointerUp = (e) => {
    if (e.pointerType && e.pointerType !== "mouse") return;
    const d = mouse.down[e.button];
    mouse.down[e.button] = null;
    if (!d || !isActive()) return;
    const moved = Math.hypot(e.clientX - d.x, e.clientY - d.y);
    if (moved > CLICK_MOVE_PX) return; // a drag (the camera), not a click
    if (e.button === 2) markerState.on = !markerState.on;
    else if (e.button === 0 && performance.now() - d.t <= CLICK_MAX_MS && markerState.on && markerState.valid) {
      const P = launchers.find((l) => l.player);
      if (P) fire_(P, markerState.pos);
    }
  };
  const onContextMenu = (e) => {
    if (isActive()) e.preventDefault();
  };
  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("contextmenu", onContextMenu);

  // ---- the launcher (on the player's car)
  /** One per car: { ctx, player, model, pivot, yaw, rockets, next, modelLen, busy, ai }. */
  const launchers = [];
  const _v1 = new THREE.Vector3();
  const _v2 = new THREE.Vector3();
  const _v3 = new THREE.Vector3();
  const _m1 = new THREE.Matrix4();
  const _box = new THREE.Box3();
  const _qTurn = new THREE.Quaternion();
  const _axisZ = new THREE.Vector3(0, 0, 1);
  const _up = new THREE.Vector3(0, 1, 0);

  function metal(color, metalness, roughness, extra = {}) {
    const m = new THREE.MeshPhysicalMaterial({ color, metalness, roughness, envMapIntensity: 1, ...extra });
    applyEnvironment(m);
    return m;
  }

  function makeFlame(nozzleRadius) {
    const g = new THREE.Group();
    g.name = "rocketFlame";
    const mk = (color, core, r, len, power) => {
      const geo = new THREE.ConeGeometry(r, len, 18, 1, true);
      geo.translate(0, -len / 2, 0); // base at the nozzle (y = 0), the tip down -y
      geo.rotateX(Math.PI / 2); // … along -z (out of the nozzle, behind the rocket); +y: the base
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uColor: { value: new THREE.Color(color) },
          uCore: { value: new THREE.Color(core) },
          uTime: { value: 0 },
          uPower: { value: power },
        },
        vertexShader: FLAME_VERT,
        fragmentShader: FLAME_FRAG,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 9;
      mesh.userData.skipBounds = true;
      mesh.userData.basePower = power;
      return mesh;
    };
    const len = nozzleRadius * S.flameLength;
    const outer = mk(S.flameColor, 0xffc070, nozzleRadius * 1.25, len, 0.75);
    const core = mk(0xffb060, S.flameCoreColor, nozzleRadius * 0.7, len * 0.55, 1.2);
    g.add(outer, core);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: S.flameColor,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    glow.scale.setScalar(nozzleRadius * 7);
    glow.position.z = -nozzleRadius * 0.6;
    glow.renderOrder = 9;
    glow.userData.skipBounds = true;
    g.add(glow);
    g.userData.parts = { outer, core, glow, len, r: nozzleRadius };
    g.visible = false;
    return g;
  }

  function setFlame(rk, power, time) {
    const f = rk.flame;
    f.visible = power > 0.002;
    if (!f.visible) return;
    const p = f.userData.parts;
    const flick = 0.85 + 0.15 * Math.sin(time * 47 + rk.index) * Math.sin(time * 19.3);
    for (const m of [p.outer, p.core]) {
      m.material.uniforms.uTime.value = time;
      m.material.uniforms.uPower.value = m.userData.basePower * power;
      m.scale.set(1, 1, 0.4 + 0.6 * power * flick);
    }
    p.glow.material.opacity = Math.min(1, power) * (0.75 + 0.25 * flick);
    p.glow.scale.setScalar(p.r * 7 * (0.6 + 0.4 * power) * flick);
    rk.nozzleMat.emissiveIntensity = 1.6 * power;
  }

  /**
   * Sets the launcher up on the player's car model (before the car is placed and measured): its materials, the
   * turning group (top + rockets) about rocketCarAxis, each rocket a unit; none of it counts in the car's bounds.
   */
  function attachLauncher(model, ctx, isPlayer) {
    const parts = findCarRocketLauncherParts(model);
    const C = CAR_ROCKET_LAUNCHER;
    const missing = [
      ...C.staticParts,
      C.top,
      ...C.rockets.flatMap((r) => [r.body, r.wings, r.nozzle]),
    ].filter((n) => !parts[n]);
    if (missing.length) {
      console.warn("[MeetingRoom] rocket launcher parts missing in the car model:", missing);
      return false;
    }
    model.updateMatrixWorld(true);
    // The model's length (no launcher): lengths in car lengths → model units.
    _box.makeEmpty();
    model.traverse((o) => {
      if (!o.isMesh || parts[o.name] || /^canon-|physic|collider/i.test(o.name)) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      _box.union(new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld));
    });
    const modelLen = Math.max(1e-3, _box.max.z - _box.min.z);

    // Materials
    const blackMatte = metal(0x1b1c1f, 0.75, 0.62);
    const blackDarker = metal(0x07080a, 0.8, 0.5);
    const silver = metal(0xd9dde2, 1.0, 0.16, { envMapIntensity: 1.6, clearcoat: 0.4, clearcoatRoughness: 0.12 });
    const whiteMatte = metal(0xe9eaec, 0.35, 0.58);
    const redMatte = metal(0xc8141e, 0.4, 0.55);
    const setMat = (o, m) => {
      o.traverse((n) => {
        if (n.isMesh) n.material = m;
      });
    };
    setMat(parts.rocketCarBase, blackMatte);
    setMat(parts.rocketCarTop, blackMatte);
    setMat(parts.rocketCarAxis, silver);
    setMat(parts.rocketCarScrews, blackDarker);

    // The turning group, on the axis (turning about its up).
    const axisBox = new THREE.Box3().setFromObject(parts.rocketCarAxis);
    const axisCenter = axisBox.getCenter(new THREE.Vector3());
    const pivot = new THREE.Group();
    pivot.name = "rocketLauncherTurret";
    pivot.position.copy(model.worldToLocal(axisCenter.clone()));
    model.add(pivot);
    pivot.updateMatrixWorld(true);
    pivot.attach(parts.rocketCarTop);

    const rockets = C.rockets.map((names, index) => {
      const body = parts[names.body];
      const wings = parts[names.wings];
      const nozzle = parts[names.nozzle];
      setMat(body, whiteMatte);
      setMat(wings, redMatte);
      // A jet nozzle: dark heat-tinted metal, bronze / blue tones (its own copy: it glows while the engine burns).
      const nozzleMat = metal(0x3a3430, 0.95, 0.32, {
        sheen: 1,
        sheenColor: new THREE.Color(0x3c5a9a),
        sheenRoughness: 0.4,
        iridescence: 0.55,
        iridescenceIOR: 1.6,
        iridescenceThicknessRange: [260, 520],
        emissive: new THREE.Color(0xff5a1a),
        emissiveIntensity: 0,
        envMapIntensity: 1.3,
      });
      setMat(nozzle, nozzleMat);
      const bc = new THREE.Box3().setFromObject(body).getCenter(new THREE.Vector3());
      const nc = new THREE.Box3().setFromObject(nozzle).getCenter(new THREE.Vector3());
      // Its frame: +z its nose (nozzle → body), +y up-ish.
      const fwd = _v1.copy(bc).sub(nc).normalize().clone();
      const right = _v2.crossVectors(_up, fwd).normalize().clone();
      const upv = _v3.crossVectors(fwd, right).normalize().clone();
      const g = new THREE.Group();
      g.name = "rocket" + (index + 1);
      _m1.makeBasis(right, upv, fwd);
      g.quaternion.setFromRotationMatrix(_m1);
      g.position.copy(bc);
      model.add(g);
      g.updateMatrixWorld(true);
      g.attach(body);
      g.attach(wings);
      g.attach(nozzle);
      pivot.attach(g);
      // The flame at the nozzle's back: the nozzle's box in the rocket's own frame (its nose +z).
      g.updateMatrixWorld(true);
      const nb = new THREE.Box3();
      _m1.copy(g.matrixWorld).invert();
      nozzle.traverse((n) => {
        if (!n.isMesh) return;
        if (!n.geometry.boundingBox) n.geometry.computeBoundingBox();
        nb.union(new THREE.Box3().copy(n.geometry.boundingBox).applyMatrix4(new THREE.Matrix4().multiplyMatrices(_m1, n.matrixWorld)));
      });
      const nbSize = nb.getSize(new THREE.Vector3());
      const nozzleR = Math.max(1e-3, Math.max(nbSize.x, nbSize.y) * 0.5);
      const back = nb.getCenter(new THREE.Vector3());
      back.z = nb.min.z;
      const flame = makeFlame(nozzleR);
      flame.position.copy(back);
      g.add(flame);
      const tail = new THREE.Object3D(); // where the smoke comes out
      tail.position.copy(back);
      tail.position.z -= nozzleR * 1.2;
      g.add(tail);
      return {
        index,
        L: null,
        group: g,
        flame,
        tail,
        nozzleMat,
        restPos: g.position.clone(),
        restQuat: g.quaternion.clone(),
        state: "ready", // ready | rise | ignite | fly | gone | reload
        t: 0,
        // flight
        p0: new THREE.Vector3(),
        p1: new THREE.Vector3(),
        p2: new THREE.Vector3(),
        p3: new THREE.Vector3(),
        lut: new Float32Array(33),
        len: 1,
        dist: 0,
        speed: 0,
        prev: new THREE.Vector3(),
        flying: false,
        pathDist: 0,
        trailLen: 1,
        nextPuff: 0,
      };
    });
    // None of it in the car's bounds (its collider, its size, its shadow).
    for (const name in parts) parts[name].traverse((n) => (n.userData.skipBounds = true));
    const L = { ctx, player: !!isPlayer, model, pivot, yaw: 0, rockets, next: 0, modelLen, busy: null, ai: null };
    for (const rk of rockets) rk.L = L;
    if (!isPlayer) L.ai = { cool: rand(S.aiFirstShot), target: null, aim: new THREE.Vector3(), aimOn: false };
    launchers.push(L);
    return true;
  }

  const rand = (r) => r[0] + Math.random() * (r[1] - r[0]);
  // the cinematic shot: hits since the last one, and the hit that gets the next
  const cine = { since: 0, every: Math.round(rand(S.cineEvery)) };
  const _cA = new THREE.Vector3();
  const _cB = new THREE.Vector3();
  const _cD = new THREE.Vector3();
  /** A flying rocket about to hit a car (within cineLeadSec): that hit is filmed. */
  function checkCinematic(rk, L, len) {
    if (rk.cine || cine.since + 1 < cine.every || !canCinematic()) return;
    const total = rk.len + (rk.loop ? rk.loop.len : 0);
    const ahead = Math.min(total, rk.dist + Math.max(rk.speed, S.flightSpeed * len * 0.5) * S.cineLeadSec);
    wayAt(rk, ahead, _cB, _cD);
    _cA.copy(rk.group.position);
    const seg = _cA.distanceTo(_cB);
    if (seg < 1e-6) return;
    const radius = S.hitRadius * len;
    const carHit = hitCars(_cA, _cB, radius, rk.t < S.armDelay ? L.ctx : null);
    if (!carHit) return;
    // something else in the way first (the table, the room): not a hit on the car
    const obs = getObstacles();
    if (obs && obs.length) {
      raycaster.set(_cA, _cD.copy(_cB).sub(_cA).normalize());
      raycaster.near = 0;
      raycaster.far = seg + radius;
      const r = raycaster.intersectObjects(obs, false);
      raycaster.far = Infinity;
      if (r.length && r[0].distance / seg < carHit.t) return;
    }
    const hit = { point: carHit.point.clone() };
    rk.cine = true;
    onCinematic({ point: hit.point, dir: _cB.clone().sub(_cA).normalize(), rocket: rk.group, ctx: carHit.ctx });
  }

  // ---- the curve
  function bez(rk, u, out) {
    const a = 1 - u;
    const b0 = a * a * a;
    const b1 = 3 * a * a * u;
    const b2 = 3 * a * u * u;
    const b3 = u * u * u;
    return out
      .copy(rk.p0)
      .multiplyScalar(b0)
      .addScaledVector(rk.p1, b1)
      .addScaledVector(rk.p2, b2)
      .addScaledVector(rk.p3, b3);
  }
  function bezTangent(rk, u, out) {
    const a = 1 - u;
    out.copy(rk.p1).sub(rk.p0).multiplyScalar(3 * a * a);
    out.addScaledVector(_v3.copy(rk.p2).sub(rk.p1), 6 * a * u);
    out.addScaledVector(_v3.copy(rk.p3).sub(rk.p2), 3 * u * u);
    return out;
  }
  function buildLut(rk) {
    const N = 32;
    let acc = 0;
    bez(rk, 0, _v1);
    rk.lut[0] = 0;
    for (let i = 1; i <= N; i++) {
      bez(rk, i / N, _v2);
      acc += _v2.distanceTo(_v1);
      rk.lut[i] = acc;
      _v1.copy(_v2);
    }
    rk.len = Math.max(1e-4, acc);
  }
  function uAt(rk, s) {
    const N = 32;
    if (s <= 0) return 0;
    if (s >= rk.len) return 1;
    let lo = 0;
    let hi = N;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (rk.lut[mid] < s) lo = mid;
      else hi = mid;
    }
    const a = rk.lut[lo];
    const b = rk.lut[hi];
    return (lo + (b > a ? (s - a) / (b - a) : 0)) / N;
  }

  // ---- firing
  /** L's next rocket at `target` (a point on the table); false if it can't fire now. */
  function fire_(L, target) {
    if (!L || L.busy) return false;
    const rk = L.rockets[L.next];
    if (rk.state !== "ready") return false;
    L.busy = rk;
    L.next = (L.next + 1) % L.rockets.length;
    rk.state = "rise";
    rk.t = 0;
    rk.sinceFire = 0;
    rk.target = target.clone();
    rk.reacts = new Map(); // the rival cars' minds about getting away from it
    // a little cold-gas puff as it leaves its rail
    const len = getCarLength();
    rk.group.updateMatrixWorld(true);
    rk.tail.getWorldPosition(_v1);
    for (let i = 0; i < 6; i++) {
      smoke.spawn({
        x: _v1.x,
        y: _v1.y,
        z: _v1.z,
        vx: (Math.random() - 0.5) * len * 0.6,
        vy: Math.random() * len * 0.3,
        vz: (Math.random() - 0.5) * len * 0.6,
        drag: 3,
        buoy: len * 0.1,
        life: 0.7 + Math.random() * 0.4,
        size0: len * 0.06,
        size1: len * 0.22,
        alpha: 0.35,
        hot: cWhite,
        base: cTrail,
      });
    }
    return true;
  }

  function beginFlight(rk, len) {
    // out of the launcher, into the world (same place, size and turn)
    scene.attach(rk.group);
    rk.group.updateMatrixWorld(true);
    rk.p0.copy(rk.group.position);
    const fwd = _v1.set(0, 0, 1).applyQuaternion(rk.group.quaternion).normalize();
    const T = rk.target;
    const D = Math.hypot(T.x - rk.p0.x, T.z - rk.p0.z);
    const h = THREE.MathUtils.clamp(D * S.arcShare, S.arcMin * len, S.arcMax * len);
    rk.p1.copy(rk.p0).addScaledVector(fwd, Math.max(0.5 * len, D * 0.3));
    rk.p1.y = Math.max(rk.p1.y, rk.p0.y + h * 0.6);
    // come down onto the target from above, a little from the launch side
    const back = _v2.set(rk.p0.x - T.x, 0, rk.p0.z - T.z);
    if (back.lengthSq() > 1e-8) back.normalize();
    rk.p2.copy(T).addScaledVector(back, D * 0.18);
    rk.p2.y = Math.max(T.y, rk.p0.y) + h;
    rk.p3.copy(T);
    if (shapePath) shapePath(rk.p0, rk.p1, rk.p2, rk.p3, len);
    buildLut(rk);
    rk.dist = 0;
    rk.state = "fly";
    rk.t = 0;
    rk.flying = true;
    try {
      rk.stopLaunchSound = onLaunch(); // its sound with its flight (not as its motor lights on the rail)
    } catch (e) {
      console.warn("[MeetingRoom] rocket launch:", e);
    }
    rk.pathDist = 0;
    rk.trailLen = S.trailLength * len;
    rk.nextPuff = 0;
    rk.prev.copy(rk.p0);
    rk.spinAngle = 0;
    // its frame along the way (carried turn by turn, so a loop never flips it)
    rk.baseQuat = (rk.baseQuat || new THREE.Quaternion()).copy(rk.group.quaternion);
    rk.fwd = (rk.fwd || new THREE.Vector3()).set(0, 0, 1).applyQuaternion(rk.baseQuat).normalize();
    // a loop on the way, now and then (where, how big and which way: at random)
    rk.loop = null;
    if (Math.random() < S.loopChance && rk.len > S.loopMinPath * len) {
      const at = rk.len * rand(S.loopAt);
      const R = S.loopRadius * len * (0.8 + Math.random() * 0.4);
      const u = uAt(rk, at);
      const base = bez(rk, u, new THREE.Vector3());
      const T = bezTangent(rk, u, new THREE.Vector3()).normalize();
      // its plane: the way and an "up" turned about the way by a random tilt
      const W = new THREE.Vector3(0, 1, 0).addScaledVector(T, -T.y);
      if (W.lengthSq() < 1e-6) W.set(1, 0, 0);
      W.normalize();
      const tilt = THREE.MathUtils.degToRad(S.loopTiltDeg) * (Math.random() * 2 - 1);
      W.applyAxisAngle(T, tilt);
      rk.loop = { at, R, base, T, W, len: 2 * Math.PI * R };
    }
  }

  /** The way at path distance s (with its loop): position and direction. */
  function wayAt(rk, s, outPos, outDir) {
    const lp = rk.loop;
    if (lp && s > lp.at) {
      if (s < lp.at + lp.len) {
        const th = (s - lp.at) / lp.R;
        outPos.copy(lp.base).addScaledVector(lp.T, Math.sin(th) * lp.R).addScaledVector(lp.W, (1 - Math.cos(th)) * lp.R);
        outDir.copy(lp.T).multiplyScalar(Math.cos(th)).addScaledVector(lp.W, Math.sin(th));
        return 0.5;
      }
      s -= lp.len;
    }
    const u = uAt(rk, s);
    bez(rk, u, outPos);
    bezTangent(rk, u, outDir);
    return u;
  }

  function explode(rk, point, directCtx, len) {
    if (typeof rk.stopLaunchSound === "function") rk.stopLaunchSound(); // the launch sound ends at the hit
    rk.stopLaunchSound = null;
    rk.flying = false;
    rk.state = "gone";
    rk.t = 0;
    rk.group.visible = false;
    setFlame(rk, 0, 0);
    if (rk.L.busy === rk) rk.L.busy = null;
    spawnBlast(point, len, rk.cine && !!directCtx); // (filmed in slow motion: its chips for the shot)
    if (rk.cine) {
      rk.cine = false;
      cine.since = 0;
      cine.every = Math.round(rand(S.cineEvery));
      onCinematicImpact(point, directCtx);
    } else cine.since++;
    try {
      onBlast(point, S.blastRadius * len, directCtx);
    } catch (e) {
      console.warn("[MeetingRoom] rocket blast:", e);
    }
  }

  function reloadRocket(rk) {
    // back in its place in the launcher (in the turning group), grown in
    rk.L.pivot.add(rk.group);
    rk.group.position.copy(rk.restPos);
    rk.group.quaternion.copy(rk.restQuat);
    rk.group.scale.setScalar(1e-3);
    rk.group.visible = true;
    rk.nozzleMat.emissiveIntensity = 0;
    rk.state = "reload";
    rk.t = 0;
  }

  // ---- the blast
  const blasts = [];
  function spawnBlast(p, len, filmed = false) {
    const table = getTable();
    const onTable = table && p.y - table.y < len * 0.5;
    const gy = onTable ? table.y : p.y;
    const floor = onTable ? table.y : undefined; // the cloud's puffs stay above the table, not sunk in it
    const B = {
      x: p.x,
      y: gy,
      z: p.z,
      age: 0,
      life: S.blastDurationSec,
      height: S.blastHeight * len,
      capR: S.blastCapRadius * len,
      capr: S.blastCapRadius * len * 0.55,
      stemR: S.blastCapRadius * len * 0.32,
      shrinkFrom: S.blastShrinkFrom,
      contract: S.blastContract,
      surgeR: S.blastRadius * len * 1.1,
      surgeSec: S.surgeSec,
      surgeTube: S.surgeTube * len,
    };
    blasts.push(B);
    const overTable = table && Math.abs(p.x - table.cx) < table.hx && Math.abs(p.z - table.cz) < table.hz;
    if (onTable && overTable) {
      spawnScorch(p.x, table.y, p.z, len, table); // the black mark it leaves there
      spawnChips(p.x, table.y, p.z, len, table, filmed); // and chips of the table thrown out
    } else if (overTable) spawnChips(p.x, table.y, p.z, len, table, filmed); // (a hit on a car's top: chips from the table under it too; was in the shot only)
    const pick = () => blastColors[(Math.random() * blastColors.length) | 0];
    const life = S.blastDurationSec;
    // a puff's size share (very small, middling or big) and its glow (small ones brighter: sparkles in the cloud)
    const sizeK = () => {
      const r = Math.random();
      if (r < S.blastSmallShare) return 0.05 + Math.random() * 0.12;
      if (r < S.blastSmallShare + S.blastMidShare) return 0.3 + Math.random() * 0.35;
      return 0.8 + Math.random() * 0.45;
    };
    const glowAlpha = (k) => (k < 0.2 ? 0.95 : k < 0.7 ? 0.55 : 0.38);
    const _bright = new THREE.Color();
    const baseFor = (k) => (k < 0.2 ? _bright.copy(pick()).lerp(cWhite, 0.35).clone() : pick());
    // the cap: a rolling ring
    for (let i = 0; i < 190; i++) {
      const k = sizeK();
      glow.spawn({
        x: p.x,
        y: gy,
        z: p.z,
        mode: MODE_CAP,
        owner: B,
        a: Math.random() * Math.PI * 2,
        b: Math.random() * Math.PI * 2,
        c: Math.sqrt(Math.random()) * (k < 0.2 ? 1.25 : 1),
        life: life * (0.65 + Math.random() * 0.35),
        size0: len * 0.32 * k,
        size1: len * (0.75 + Math.random() * 0.35) * k,
        alpha: glowAlpha(k),
        hot: cHotCloud,
        floor,
        shrinkFrom: S.blastShrinkFrom,
        shrinkTo: S.blastShrinkTo,
        base: baseFor(k),
        hotK: 0.16,
        fade: 1.6,
      });
    }
    // the column
    for (let i = 0; i < 80; i++) {
      const k = sizeK();
      glow.spawn({
        x: p.x,
        y: gy,
        z: p.z,
        mode: MODE_STEM,
        owner: B,
        a: Math.random(),
        b: Math.random() * Math.PI * 2,
        c: Math.sqrt(Math.random()) * (k < 0.2 ? 1.4 : 1),
        life: life * (0.55 + Math.random() * 0.35),
        size0: len * 0.22 * k,
        size1: len * (0.45 + Math.random() * 0.2) * k,
        alpha: glowAlpha(k),
        hot: cHotCloud,
        floor,
        shrinkFrom: S.blastShrinkFrom,
        shrinkTo: S.blastShrinkTo,
        base: baseFor(k),
        hotK: 0.2,
        fade: 1.5,
      });
    }
    // dust rolling out along the table at its base
    for (let i = 0; i < 70; i++) {
      const a = (i / 70) * Math.PI * 2 + Math.random() * 0.2;
      const k = sizeK();
      const sp = len * (2.6 + Math.random() * 1.6) * (k < 0.2 ? 1.3 : 1);
      glow.spawn({
        x: p.x + Math.cos(a) * len * 0.1,
        y: gy + len * 0.05,
        z: p.z + Math.sin(a) * len * 0.1,
        vx: Math.cos(a) * sp,
        vy: len * (0.05 + Math.random() * 0.2),
        vz: Math.sin(a) * sp,
        drag: 2.8,
        buoy: len * 0.06,
        life: 1.2 + Math.random() * 0.9,
        size0: len * 0.18 * k,
        size1: len * (0.5 + Math.random() * 0.25) * k,
        alpha: glowAlpha(k) * 0.85,
        hot: cHotCloud,
        floor,
        shrinkFrom: S.blastShrinkFrom,
        shrinkTo: S.blastShrinkTo,
        base: baseFor(k),
        hotK: 0.12,
      });
    }
    // the shockwave's ring of smoke: a rolling torus with volume (the flat ring under it the glow on the table)
    for (let i = 0; i < S.surgePuffs; i++) {
      const k = sizeK();
      glow.spawn({
        x: p.x,
        y: gy,
        z: p.z,
        mode: MODE_SURGE,
        owner: B,
        a: (i / S.surgePuffs) * Math.PI * 2 + Math.random() * 0.15,
        b: Math.random() * Math.PI * 2,
        c: Math.sqrt(Math.random()),
        life: S.surgeSec * (1.1 + Math.random() * 0.7),
        size0: len * 0.2 * k,
        size1: len * (0.7 + Math.random() * 0.3) * k,
        alpha: glowAlpha(k) * 0.8,
        hot: cHotCloud,
        base: baseFor(k),
        hotK: 0.15,
        floor,
        shrinkFrom: S.blastShrinkFrom,
        shrinkTo: S.blastShrinkTo,
      });
    }
    // the fireball
    for (let i = 0; i < 42; i++) {
      _v1.set(Math.random() - 0.5, Math.random() * 0.8 + 0.1, Math.random() - 0.5).normalize();
      const sp = len * (1 + Math.random() * 2.4);
      fire.spawn({
        x: p.x,
        y: gy + len * 0.08,
        z: p.z,
        vx: _v1.x * sp,
        vy: _v1.y * sp,
        vz: _v1.z * sp,
        drag: 3.4,
        buoy: len * 0.8,
        life: 0.35 + Math.random() * 0.45,
        size0: len * 0.42,
        size1: len * (0.8 + Math.random() * 0.4),
        alpha: 0.9,
        hot: cHotCloud,
        floor,
        shrinkFrom: S.blastShrinkFrom,
        shrinkTo: S.blastShrinkTo,
        base: cFireViolet,
        hotK: 0.4,
        fade: 1.2,
      });
    }
    // sparks
    for (let i = 0; i < 26; i++) {
      _v1.set(Math.random() - 0.5, Math.random() * 0.9 + 0.2, Math.random() - 0.5).normalize();
      const sp = len * (3 + Math.random() * 3);
      fire.spawn({
        x: p.x,
        y: gy + len * 0.08,
        z: p.z,
        vx: _v1.x * sp,
        vy: _v1.y * sp,
        vz: _v1.z * sp,
        drag: 1.2,
        buoy: -len * 9,
        life: 0.5 + Math.random() * 0.5,
        size0: len * 0.07,
        size1: len * 0.03,
        alpha: 1,
        hot: cSpark,
        floor,
        shrinkFrom: S.blastShrinkFrom,
        shrinkTo: S.blastShrinkTo,
        base: pick(),
        hotK: 0.5,
        fade: 1,
        spin: 0,
      });
    }
    // shockwave ring
    const ring = rings.find((r) => r.t < 0) || rings[0];
    ring.t = 0;
    ring.life = 0.6;
    ring.maxR = S.blastRadius * len * 1.1;
    ring.mesh.position.set(p.x, gy + 0.002, p.z);
    ring.mesh.material.uniforms.uColor.value.copy(pick()).lerp(cWhite, 0.15);
    ring.mesh.visible = true;
    // flash
    const fl = flashes.find((f) => f.t < 0) || flashes[0];
    fl.t = 0;
    fl.size = len * 2.2;
    fl.sprite.position.set(p.x, gy + len * 0.3, p.z);
    fl.sprite.visible = true;
    lightFlash.t = 0;
    lightFlash.pos.set(p.x, gy + len * S.blastFlashLift, p.z);
    lightFlash.range = len * S.blastFlashRange;
  }
  const lightFlash = { t: -1, pos: new THREE.Vector3(), range: 1 };

  // ---- per frame
  let time = 0;
  function updateMarker(dt, len) {
    const active = isActive();
    if (!active) markerState.on = false;
    const table = getTable();
    const cam = getCamera();
    if (markerState.on && mouse.has && table && table.mesh && cam) {
      raycaster.setFromCamera(mouse.ndc, cam);
      const hits = raycaster.intersectObject(table.mesh, true);
      for (const h of hits) {
        // the table's top only (where the cars drive), within the area they drive on
        if (Math.abs(h.point.y - table.y) > len * 0.05) continue;
        if (Math.abs(h.point.x - table.cx) > table.hx || Math.abs(h.point.z - table.cz) > table.hz) continue;
        markerState.pos.set(h.point.x, table.y, h.point.z);
        markerState.valid = true;
        break;
      }
    }
    const want = markerState.on && markerState.valid ? 1 : 0;
    markerState.shown += (want - markerState.shown) * Math.min(1, dt * 14);
    if (want === 0 && markerState.shown < 0.02) markerState.shown = 0;
    marker.visible = markerState.shown > 0;
    if (!marker.visible) return;
    const P = launchers.find((l) => l.player);
    const locked = P && P.busy && P.busy.state !== "rise" ? 1 : 0;
    markerState.lock += (locked - markerState.lock) * Math.min(1, dt * 8);
    markerState.spin += dt * (0.9 + markerState.lock * 2.2);
    markerState.pulse = (markerState.pulse + dt * (1.1 + markerState.lock * 1.6)) % 1;
    const size = S.markerSize * len * (1.5 - 0.5 * markerState.shown);
    marker.position.set(markerState.pos.x, markerState.pos.y + S.markerLift, markerState.pos.z);
    marker.scale.setScalar(size);
    markerOuter.rotation.y = markerState.spin * 0.6;
    markerInner.rotation.y = -markerState.spin;
    const tint = markerOuter.material.color.copy(cMarker).lerp(cLock, markerState.lock);
    markerInner.material.color.copy(tint);
    markerGlow.material.color.copy(tint);
    markerPulse.material.color.copy(tint);
    const breathe = 0.9 + 0.1 * Math.sin(time * 6);
    markerOuter.material.opacity = markerState.shown;
    markerInner.material.opacity = 0.95 * markerState.shown * breathe;
    markerGlow.material.opacity = 0.75 * markerState.shown * breathe;
    markerPulse.scale.setScalar(0.4 + markerState.pulse * 1.1);
    markerPulse.material.opacity = 0.7 * (1 - markerState.pulse) * markerState.shown;
  }

  /** The launcher's turn toward its aim (the marker, or its AI's target); back to straight ahead with none. Returns the turn left (rad). */
  function updateLauncherAim(L, dt) {
    let target = 0;
    const on = L.player ? markerState.on && markerState.valid : L.ai.aimOn;
    if (on) {
      const parent = L.pivot.parent;
      parent.updateWorldMatrix(true, false);
      _v1.copy(L.player ? markerState.pos : L.ai.aim);
      parent.worldToLocal(_v1);
      const dx = _v1.x - L.pivot.position.x;
      const dz = _v1.z - L.pivot.position.z;
      if (dx * dx + dz * dz > 1e-8) target = Math.atan2(dx, dz);
    }
    let d = target - L.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const k = 1 - Math.exp(-dt / Math.max(1e-3, S.turnSmooth));
    const maxStep = THREE.MathUtils.degToRad(S.turnSpeedDeg) * dt;
    L.yaw += THREE.MathUtils.clamp(d * k, -maxStep, maxStep);
    L.pivot.rotation.set(0, L.yaw, 0);
    return Math.abs(Math.atan2(Math.sin(target - L.yaw), Math.cos(target - L.yaw)));
  }

  /** A rival's gunner: picks a car, turns the launcher on it, fires now and then (scattered round it). */
  function updateAiLauncher(L, dt, len) {
    const A = L.ai;
    const able = canFire(L.ctx);
    if (!able) {
      A.aimOn = false;
      A.target = null;
      if (A.cool < 1.5) A.cool = rand(S.aiFirstShot); // (a round's start, or back on the table: not at once)
      updateLauncherAim(L, dt);
      return;
    }
    A.cool -= dt;
    const rivals = getRivals(L.ctx) || [];
    const me = L.ctx.car.position;
    if (A.target && !rivals.some((r) => r.ctx === A.target)) A.target = null;
    if (!A.target && rivals.length && A.cool < 1.5) {
      // the nearest in range, mostly; now and then any
      const inRange = rivals.filter((r) => {
        const d = Math.hypot(r.x - me.x, r.z - me.z) / len;
        return d >= S.aiRange[0] && d <= S.aiRange[1];
      });
      const pool = inRange.length ? inRange : rivals;
      A.target = (Math.random() < 0.6 ? pool.reduce((a, b) => (Math.hypot(a.x - me.x, a.z - me.z) <= Math.hypot(b.x - me.x, b.z - me.z) ? a : b)) : pool[(Math.random() * pool.length) | 0]).ctx;
    }
    const tr = A.target && rivals.find((r) => r.ctx === A.target);
    A.aimOn = !!tr && A.cool < 1.5; // the launcher turns onto it shortly before the shot
    if (tr) A.aim.set(tr.x, me.y, tr.z);
    const off = updateLauncherAim(L, dt);
    if (!tr || A.cool > 0 || L.busy) return;
    const d = Math.hypot(tr.x - me.x, tr.z - me.z) / len;
    if (d < S.aiRange[0] || d > S.aiRange[1]) {
      A.target = null;
      return;
    }
    if (off > THREE.MathUtils.degToRad(S.aiAimDeg)) return;
    const table = getTable();
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * S.aiSpread * len;
    let x = tr.x + Math.cos(a) * r;
    let z = tr.z + Math.sin(a) * r;
    if (table) {
      x = THREE.MathUtils.clamp(x, table.cx - table.hx * 0.97, table.cx + table.hx * 0.97);
      z = THREE.MathUtils.clamp(z, table.cz - table.hz * 0.97, table.cz + table.hz * 0.97);
    }
    _v2.set(x, table ? table.y : me.y, z);
    if (fire_(L, _v2)) {
      A.cool = rand(S.aiFireEvery);
      A.target = null;
    }
  }

  /**
   * For a rival car's driver: where a rocket fired by another car is coming down near it (once it has made up its
   * mind to get away: by chance, after a moment), or null.
   */
  function threatFor(ctx, x, z) {
    const len = Math.max(1e-4, getCarLength() || 0);
    const near = S.aiDodgeRadius * S.blastRadius * len;
    let best = null;
    let bestD = Infinity;
    for (const L of launchers) {
      if (L.ctx === ctx) continue;
      for (const rk of L.rockets) {
        if (rk.state !== "rise" && rk.state !== "ignite" && rk.state !== "fly") continue;
        const d = Math.hypot(rk.target.x - x, rk.target.z - z);
        if (d > near) continue;
        let m = rk.reacts.get(ctx);
        if (!m) {
          m = { go: Math.random() < S.aiDodgeChance, at: rand(S.aiReactSec) };
          rk.reacts.set(ctx, m);
        }
        if (!m.go || rk.sinceFire < m.at) continue;
        if (d < bestD) {
          bestD = d;
          best = rk.target;
        }
      }
    }
    return best;
  }

  function updateRockets(dt, len) {
    let lightOn = 0;
    for (const L of launchers) for (const rk of L.rockets) {
      rk.t += dt;
      rk.sinceFire = (rk.sinceFire || 0) + dt;
      if (rk.state === "rise") {
        const u = Math.min(1, rk.t / S.riseTime);
        const e = u * u * (3 - 2 * u);
        // up out of its rail (the launcher's up, in model units)
        rk.group.position.copy(rk.restPos);
        rk.group.position.y += S.riseHeight * L.modelLen * e;
        if (u >= 1) {
          rk.state = "ignite";
          rk.t = 0;
        }
      } else if (rk.state === "ignite") {
        const u = Math.min(1, rk.t / S.igniteTime);
        rk.group.position.copy(rk.restPos);
        rk.group.position.y += S.riseHeight * L.modelLen + Math.sin(time * 60) * L.modelLen * 0.002;
        setFlame(rk, 0.25 + 0.75 * u, time);
        lightOn = Math.max(lightOn, 0.6 * u);
        rk.group.updateMatrixWorld(true);
        rk.tail.getWorldPosition(_v1);
        if (Math.random() < 0.6) {
          smoke.spawn({
            x: _v1.x,
            y: _v1.y,
            z: _v1.z,
            vx: (Math.random() - 0.5) * len * 0.5,
            vy: len * 0.1,
            vz: (Math.random() - 0.5) * len * 0.5,
            drag: 2.5,
            buoy: len * 0.15,
            life: 0.9,
            size0: len * 0.08,
            size1: len * 0.3,
            alpha: S.trailOpacity * 0.7,
            hot: cTrailHot,
            base: cTrail,
            hotK: 0.1,
          });
        }
        if (u >= 1) beginFlight(rk, len);
      } else if (rk.state === "fly") {
        const accel = Math.min(1, rk.t / Math.max(1e-3, S.accelTime));
        const share = S.launchSpeedShare + (1 - S.launchSpeedShare) * accel * accel * (3 - 2 * accel);
        rk.speed = S.flightSpeed * len * share;
        rk.dist += rk.speed * dt;
        rk.prev.copy(rk.group.position);
        const u = wayAt(rk, rk.dist, rk.group.position, _v2);
        if (_v2.lengthSq() < 1e-10) _v2.copy(rk.group.position).sub(rk.prev);
        _v2.normalize();
        // nose along the way: its frame turned from the last direction to this one
        _qTurn.setFromUnitVectors(rk.fwd, _v2);
        rk.baseQuat.premultiply(_qTurn);
        rk.fwd.copy(_v2);
        rk.spinAngle += S.spin * dt;
        rk.group.quaternion.copy(rk.baseQuat).multiply(_qTurn.setFromAxisAngle(_axisZ, rk.spinAngle));
        rk.group.updateMatrixWorld(true);
        setFlame(rk, 1, time);
        lightOn = 1;
        checkCinematic(rk, L, len);
        // hits along this frame's way
        const segLen = rk.group.position.distanceTo(rk.prev);
        let hit = null;
        if (segLen > 1e-6) {
          const radius = S.hitRadius * len;
          const carHit = hitCars(rk.prev, rk.group.position, radius, rk.t < S.armDelay ? L.ctx : null);
          if (carHit) hit = { t: carHit.t, point: carHit.point, ctx: carHit.ctx };
          const obs = getObstacles();
          if (obs && obs.length) {
            _v1.copy(rk.group.position).sub(rk.prev).normalize();
            raycaster.set(rk.prev, _v1);
            raycaster.near = 0;
            raycaster.far = segLen + radius;
            const r = raycaster.intersectObjects(obs, false);
            if (r.length) {
              const t = Math.min(1, r[0].distance / segLen);
              if (!hit || t < hit.t) hit = { t, point: r[0].point.clone(), ctx: null };
            }
            raycaster.far = Infinity;
          }
        }
        // smoke along the way
        const travelled = rk.pathDist + segLen;
        while (rk.nextPuff <= travelled) {
          const f = segLen > 1e-6 ? (rk.nextPuff - rk.pathDist) / segLen : 1;
          rk.tail.getWorldPosition(_v1);
          _v1.addScaledVector(_v3.copy(rk.prev).sub(rk.group.position), 1 - Math.min(1, Math.max(0, f)));
          smoke.spawn({
            x: _v1.x,
            y: _v1.y,
            z: _v1.z,
            vx: (Math.random() - 0.5) * len * 0.12,
            vy: (Math.random() - 0.3) * len * 0.12,
            vz: (Math.random() - 0.5) * len * 0.12,
            drag: 1.4,
            buoy: len * 0.12,
            life: S.trailFadeSec * (0.8 + Math.random() * 0.4),
            size0: S.trailSize[0] * len,
            size1: S.trailSize[1] * len * (0.8 + Math.random() * 0.4),
            alpha: S.trailOpacity,
            hot: cTrailHot,
            base: cTrail,
            hotK: 0.06,
            fade: 1.2,
            mode: MODE_TRAIL,
            owner: rk,
            a: rk.nextPuff,
          });
          // a few embers just behind the nozzle
          if (Math.random() < 0.5) {
            fire.spawn({
              x: _v1.x,
              y: _v1.y,
              z: _v1.z,
              vx: (Math.random() - 0.5) * len * 0.3,
              vy: (Math.random() - 0.5) * len * 0.3,
              vz: (Math.random() - 0.5) * len * 0.3,
              drag: 4,
              life: 0.12 + Math.random() * 0.12,
              size0: len * 0.1,
              size1: len * 0.04,
              alpha: 0.8,
              hot: cHotFire,
              base: cFireOrange,
              hotK: 0.5,
              fade: 1,
            });
          }
          rk.nextPuff += S.trailSpacing * len;
        }
        rk.pathDist = travelled;
        fxLight.position.copy(rk.group.position);
        if (hit) {
          _v1.copy(rk.prev).lerp(rk.group.position, hit.t);
          explode(rk, hit.point || _v1, hit.ctx, len);
        } else if (u >= 1 || rk.t > S.maxFlightSec) {
          explode(rk, rk.group.position.clone(), null, len);
        }
      } else if (rk.state === "gone") {
        if (rk.t >= S.reloadDelaySec) reloadRocket(rk);
      } else if (rk.state === "reload") {
        const u = Math.min(1, rk.t / Math.max(1e-3, S.reloadSec));
        const e = 1 - Math.pow(1 - u, 3);
        rk.group.scale.setScalar(Math.max(1e-3, e * (1 + 0.12 * Math.sin(u * Math.PI))));
        if (u >= 1) {
          rk.group.scale.setScalar(1);
          rk.state = "ready";
        }
      }
    }
    // the one light: the flying engine's glow, or a blast's flash
    let li = lightOn * S.blastLight * 0.3;
    let range = len * 4;
    if (lightFlash.t >= 0) {
      lightFlash.t += dt;
      const k = lightFlash.t / S.blastFlashSec;
      if (k >= 1) lightFlash.t = -1;
      else {
        const fl = S.blastFlashLight * (1 - k) * (1 - k);
        if (fl > li) {
          li = fl;
          range = lightFlash.range;
          fxLight.position.copy(lightFlash.pos);
        }
      }
    }
    fxLight.intensity = li;
    fxLight.distance = range;
  }

  function updateBlasts(dt) {
    for (const sc of scorches) {
      if (sc.t < 0) continue;
      sc.t += dt;
      const k = (sc.t - S.scorchHoldSec) / S.scorchFadeSec;
      if (k >= 1) {
        sc.t = -1;
        sc.mesh.visible = false;
        sc.crack.visible = false;
        continue;
      }
      const fade = k <= 0 ? 1 : 1 - k * k * (3 - 2 * k);
      sc.mesh.material.opacity = sc.dark * fade;
      sc.crack.material.opacity = S.crackOpacity * fade;
    }
    for (let i = blasts.length - 1; i >= 0; i--) {
      const B = blasts[i];
      B.age += dt;
      if (B.age > B.life + 0.5) blasts.splice(i, 1);
    }
    for (const r of rings) {
      if (r.t < 0) continue;
      r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) {
        r.t = -1;
        r.mesh.visible = false;
        continue;
      }
      const e = 1 - Math.pow(1 - k, 3);
      const d = r.maxR * 2 * (0.08 + 0.92 * e);
      r.mesh.scale.set(d, 1, d);
      r.mesh.material.uniforms.uFade.value = (1 - k) * (1 - k) * 0.9;
      r.mesh.material.uniforms.uWidth.value = 0.35 - 0.2 * k;
    }
    for (const f of flashes) {
      if (f.t < 0) continue;
      f.t += dt;
      const k = f.t / f.life;
      if (k >= 1) {
        f.t = -1;
        f.sprite.visible = false;
        continue;
      }
      f.sprite.scale.setScalar(f.size * (0.6 + 0.6 * k));
      f.sprite.material.opacity = 0.85 * (1 - k) * (1 - k);
    }
  }

  function update(dt) {
    time += dt;
    const len = Math.max(1e-4, getCarLength() || 0);
    updateMarker(dt, len);
    for (const L of launchers) {
      if (L.player) updateLauncherAim(L, dt);
      else updateAiLauncher(L, dt, len);
    }
    updateRockets(dt, len);
    updateBlasts(dt);
    updateChips(dt);
    smoke.update(dt);
    fire.update(dt);
    glow.update(dt);
    const cam = getCamera();
    if (cam && cam.isPerspectiveCamera) {
      const s = canvas.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) * 0.5));
      smoke.uniforms.uScale.value = s;
      fire.uniforms.uScale.value = s;
      glow.uniforms.uScale.value = s;
    }
  }

  return {
    attachLauncher,
    update,
    isTargeting: () => markerState.on,
    /** A slow-motion shot's chips still on their way to its camera (not yet past it). */
    cineChipsFlying: () => chips.some((c) => c.t >= 0 && c.shotT > 0 && (c.delay > 0 || c.t < c.shotT + 0.02)),
    threatFor,
    /** Where each rocket in flight is now (world; read only: the about page's letters get out of its way). */
    flyingPositions: () => launchers.flatMap((L) => L.rockets.filter((rk) => rk.state === "fly").map((rk) => rk.group.position)),
    settings: S,
    dispose() {
      canvas.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("contextmenu", onContextMenu);
      smoke.dispose();
      fire.dispose();
      glow.dispose();
    },
  };
}
