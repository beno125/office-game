/**
 * The entry page's opening (HomePage.jsx), like a dark film title, all on one clock (`HOME_SCENE.at`, s):
 *   black → the logo (the menu's icon, the air intake drawn in lines: the page's own, over the canvas), its caps
 *   opening → it's gone and the real air intake is lit in its place, alone → the camera pulls back: the car, facing you,
 *   its edges lit, huge letters barely there in the dark behind it → its headlights flicker on, and the letters with
 *   them: OFFICE GAME → the balls come in out of the dark, round the car, then swim free (as the about page's).
 * Then the page can be scrolled (setScroll: 0 the opening, 1, 2), the camera going round behind the car:
 *   1  from low and close behind it: it's tiny (homeStage.js)
 *   2  yours to drive, the name before it to be knocked down (homeDrive.js)
 * The camera starts with the air intake as wide on screen as the logo (`near.width`), so the one turns into the other.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { HOME_STAGE, createHomeMist, createHomeStage } from "./homeStage.js";
import { createHomeDrive, HOME_DRIVE } from "./homeDrive.js";
import { stripCarRocketLauncher } from "../game/carRocketLauncher.js";

export const HOME_SCENE = {
  carFile: "office-scene-optimized/car-game20.glb",
  carLength: 3.6, // world units
  exposure: 1,
  pixelRatioMax: 2,
  bloom: { strength: 0.38, radius: 0.8, threshold: 0.85 },
  fov: 24,
  // the clock (s)
  at: {
    logo: 0.7, // the logo starts coming in
    wake: 3.4, // its caps turn open
    swap: 4.9, // it gives its place (the clock waits here for the car to load)
    burst: 5.25, // the real one lit, alone in the dark
    pull: 6.3, // back from it: the car
    lamps: 8.5, // its headlights
    balls: 9.5, // the balls
    end: 10.5, // the way into the game
  },
  skip: 6, // skipped: the clock this many × faster
  near: { width: 0.085, tall: 0.19 }, // the air intake's width on screen (share; phones), the logo's too (home.css)
  far: { width: 0.5, tall: 0.8, height: 0.56, y: 0.05, eye: 0.5 }, // the car's width on screen at the end, at most this high; its middle this far up (share); the camera's height
  // the name behind the car: a word either side of it (phones: two lines over it)
  title: {
    font: '800 400px "Wix Madefor Display", system-ui, sans-serif',
    color: 0xe6e1d8,
    z: -2.3,
    width: 0.31, // a word's, at most (share of the screen)
    margin: 0.045, // to the screen's edge
    y: 0.66, // its middle's height (share of the car's)
    tall: { width: 0.84, gap: 0.3, sink: 0.12 }, // phones: between the lines, how much of the lower one the roof hides (× a line's height)
    ghost: 0.035, // how much of it there is before the lamps
    lit: 0.95,
    spread: 0.9, // s for the light to reach its far ends
  },
  pull: 3.4, // s for the camera to pull back
  creep: 0.012, // 1/s: … and on, slowly, toward it
  parallax: { x: 0.35, y: 0.12, ease: 2 },
  // the screens after it: the camera's turn round the car from its front (rad), its distance, height, what it looks at
  // (ahead of the car, up; units), its angle (deg); `tall`: on phones
  shots: {
    ease: 2.6, // 1/s, after the scroll
    tiny: { turn: -2.62, far: 8.6, up: 1.25, look: [6, 3.1], fov: 50, tall: { far: 12.5, up: 1.7, look: [2, 3.7], fov: 60 } },
    wheel: { turn: -Math.PI, far: 14, up: 6.8, look: [4.6, 0.7], fov: 42, tall: { far: 14, up: 8, look: [5, 0.6], fov: 64 } },
    chase: 2.2, // 1/s: round after the car as it turns
  },
  beams: { intensity: 21, angle: 0.5, aim: [0.9, 0.7, 14] }, // its headlights, once seen from behind
  // round the car, in its scale (units)
  balls: {
    count: 460,
    tall: 320, // on phones
    size: [0.022, 0.07],
    big: { share: 0.06, size: [0.075, 0.12] },
    ember: 0.07, // this share glows, red
    // on Mister Spot's screen they turn blue, more of them lit (this share), light running down their school from its head
    blue: {
      share: 0.3,
      colors: [0x0d2bff, 0x1f5bff, 0x3f8cff, 0x3a22ff], // the lit ones'
      steel: 0x1c3f9c, // the others
      glow: 1.15, // the lit ones' own light …
      halo: 0.6, // … and the glow round them, …
      haloSize: 9, // … this many × their size
      run: { speed: 2.6, dim: 0.3 }, // the light's run (rad/s), what's left between
      light: 16, // what they throw on the car, going by
    },
    x: [2.4, 5.6], // their rings' half widths, …
    z: [2.9, 5], // … and depths: clear of the car's corners
    y: [0.15, 3.4],
    yTall: [0.15, 5.4],
    turn: [0.1, 0.3], // rad/s
    come: { sec: 2.8, late: 2.2, far: 2.4, swing: 1.9 }, // coming in: each this long, the last this late, from rings this many × larger, this much further round (rad)
    // then each goes from its ring, as fast as it was, into free flight: schools after wandering leaders, swept by a
    // flowing field, apart from each other, clear of the car (about/aboutBalls.js, for fewer balls)
    free: {
      from: 0.72, // this share of its way in …
      wait: 1.5, // … and up to this long after (s), …
      ease: 2.5, // … the pull into it growing over this (s)
      schools: 3,
      leader: [0.16, 0.34], // rad/s along their wandering ways
      box: { x: 0.8, y: [0.9, 3.3], yTall: [0.9, 5], z: [-3.4, 2.6] }, // their ways: × the screen's half width; units
      spread: 2.7, // a place in a school: within this of its leader (units), …
      core: 0.8, // … this dense (higher: more of them near it), …
      swirl: 0.18, // … turning round it (rad/s)
      flow: { amp: 0.95, freq: 0.75, speed: 0.55 }, // (units, 1/units, 1/s)
      cohesion: 1.1, // 1/s², from at most `reach` units
      reach: 2.4,
      align: 1.3, // 1/s
      jitter: 1.1, // units/s²
      apart: { at: 0.26, push: 7 }, // units, units/s²
      speed: 2.4, // units/s at most
      car: { grow: 1.34, push: 26 }, // kept out of an egg round it (× its half size), units/s²
      mouse: { radius: 1.1, push: 0.02 }, // a fast mouse sweeps them aside (units round it; × its speed, px/s)
      // now and then all of them one school, like fish: a long body after its head, along its way round the car
      fish: {
        every: [6, 9], // s swimming free, …
        for: [9, 12], // … s as one
        ease: 0.9, // 1/s, one into the other
        turn: 0.6, // rad/s round the car
        x: 3.9, // its way's half width (less on phones) …
        z: 3.7, // … and depth, …
        near: 0.55, // … less of it on your side, in the opening
        y: [2.3, 0.34, 0.55], // … its height: this, more toward you (× units ahead: over the car, not before it), up and down
        length: 2.3, // s from its head to its tail
        body: 0.85, // units: its half width, thinner to both ends
        cohesion: 7,
        align: 3,
        apart: 0.12, // units
        speed: 5.5,
      },
      wake: 34, // units/s²: thrown aside as it drives off
    },
    before: 0.3, // passing before the car: this much of their size (it stays clear to see)
  },
  lamps: { color: 0xfff0dc, intensity: 60, start: [[0, 0], [0.05, 0.75], [0.13, 0.04], [0.4, 0.04], [0.45, 1], [0.52, 0.3], [0.66, 0.3], [0.8, 1]] },
  drive: { accel: 30 }, // driving off (units/s²)
};

/** The camera creeps on toward the car for this long (s). */
const CREEP_SEC = 12;

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const mix = (a, b, k) => a + (b - a) * k;
const rand = (r) => r[0] + Math.random() * (r[1] - r[0]);
// (off gently, then fast, then long in settling)
const pullEase = (t) => (t <= 0 ? 0 : outExpo(t) * smooth(clamp01(t / 0.22)));
const outExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -9 * t));

/** Soft light falling off to nothing (no edge). */
function glowTexture(fall = 6) {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (let i = 0; i <= 24; i++) {
    const r = i / 24;
    grad.addColorStop(r, `rgba(255,255,255,${(Math.exp(-fall * r) * (1 - r)).toFixed(4)})`);
  }
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(c);
}

/** A wisp of smoke. */
function smokeTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  for (let i = 0; i < 60; i++) {
    const a = Math.random() * Math.PI * 2;
    const d = Math.pow(Math.random(), 0.8) * 70;
    const r = 24 + Math.random() * 34;
    const x = 128 + Math.cos(a) * d;
    const y = 128 + Math.sin(a) * d * 0.6;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(255,255,255,0.07)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(c);
}

/** What the metal reflects: a black studio with a long light overhead and a thin one either side. */
function studioEnv(renderer) {
  const s = new THREE.Scene();
  const bar = (w, h, x, y, z, v, tint = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(v), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  bar(9, 1.6, 0, 6, 1.5, 9, 0xe4ecff);
  bar(0.5, 7, -7, 1.5, 3, 6, 0xc4d4ff);
  bar(0.5, 7, 7, 1.5, 3, 6, 0xc4d4ff);
  bar(10, 0.6, 0, 2.4, -8, 3, 0xff5a48);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(s, 0.015).texture;
  pmrem.dispose();
  return tex;
}

export function createHomeScene({ canvas, onTime, onFail }) {
  const S = HOME_SCENE;
  const A = S.at;
  const base = import.meta.env.BASE_URL;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, S.pixelRatioMax));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = S.exposure;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  const camera = new THREE.PerspectiveCamera(S.fov, 1, 0.05, 120);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), S.bloom.strength, S.bloom.radius, S.bloom.threshold));
  composer.addPass(new OutputPass());
  const envTex = studioEnv(renderer);

  // ---- light: [light, its brightness when up]
  const rig = new THREE.Group();
  scene.add(rig);
  const spot = (color, pos, at, angle, penumbra = 1) => {
    const l = new THREE.SpotLight(color, 0, 0, angle, penumbra, 1.2);
    l.position.set(...pos);
    l.target.position.set(...at);
    rig.add(l, l.target);
    return l;
  };
  const top = spot(0xdfe8ff, [0, 5.5, 2.4], [0, 1.2, 0.9], 0.24); // on the air intake, from above
  const rimL = spot(0xa9c0ff, [-6, 4.2, -5], [0, 0.8, 0], 0.5); // its edges, from behind
  const rimR = spot(0xa9c0ff, [6, 4.2, -5], [0, 0.8, 0], 0.5);
  const low = spot(0xff3a2a, [0, 0.6, -7], [0, 1, 0], 0.7); // a red glow behind it
  const front = spot(0xffd9b0, [0, 1.4, 9], [0, 0.7, 0], 0.4); // (its headlights' light off the ground, with them)
  // the balls' own, off the car
  const ballL = new THREE.PointLight(0xbfd0ff, 0, 0, 1.4);
  const ballR = new THREE.PointLight(0xff5238, 0, 0, 1.4);
  const ballB = new THREE.PointLight(0x2f66ff, 0, 0, 1.6); // (their blue light, from their midst)
  scene.add(ballL, ballR, ballB);

  // its headlights, on what's ahead of it
  const heads = [-1, 1].map((side) => {
    const l = new THREE.SpotLight(S.lamps.color, 0, 0, S.beams.angle, 0.9, 1.15);
    l.userData.side = side;
    return l;
  });

  // ---- the ground: black and wet, only what's over it to be seen in it, blurring with the distance from it
  // (from the second screen on, its far end lost in the night's mist: no edge to it)
  const mist = createHomeMist();
  const POOL = HOME_STAGE.pool;
  const ground = new Reflector(new THREE.PlaneGeometry(400, 400), {
    textureWidth: 1024,
    textureHeight: 1024,
    clipBias: 0.001,
    shader: {
      name: "HomeWetGround",
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
        void main() {
          vUv = textureMatrix * vec4(position, 1.0);
          vW = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `${mist.glsl}
        uniform vec3 color; uniform vec3 uFoot; uniform vec4 uPool; uniform float uPoolK; uniform vec3 uPoolColor; uniform sampler2D tDiffuse;
        varying vec4 vUv; varying vec3 vW;
        vec2 hash2(vec2 p) {
          vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
          q += dot(q, q.yzx + 33.33);
          return fract((q.xx + q.yz) * q.zy) * 2.0 - 1.0;
        }
        // smooth noise, -1..1 (by gradients: no squares showing in it)
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
          return 1.4 * mix(mix(dot(hash2(i), f), dot(hash2(i + vec2(1, 0)), f - vec2(1, 0)), u.x),
            mix(dot(hash2(i + vec2(0, 1)), f - vec2(0, 1)), dot(hash2(i + vec2(1, 1)), f - vec2(1, 1)), u.x), u.y);
        }
        const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
        // … of this many to a unit, gone where it's too fine for the screen
        float grain(vec2 p, float many, float px) { return noise(p * many) * smoothstep(0.6, 0.2, many * px); }
        void main() {
          vec2 uv = vUv.xy / vUv.w;
          vec2 g = vW.xz;
          float px = max(length(dFdx(g)), length(dFdy(g)));
          // polished, dark stone: broad and faint changes in its polish, a fine grain in the stone
          vec2 g2 = TURN * g;
          float broad = grain(g, 0.17, px) * 0.55 + grain(g2, 0.43, px) * 0.3 + grain(TURN * g2, 1.1, px) * 0.15;
          float fine = grain(g2, 7.0, px) * 0.3 + grain(g, 19.0, px) * 0.35 + grain(g2, 47.0, px) * 0.35;
          float polish = 0.8 + 0.14 * broad + 0.1 * fine;
          // what's over it, drawn out down it, softer where it's less polished
          float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5;
          float soft = 1.0 - 0.35 * broad;
          uv.x += fine * 0.0012;
          vec3 c = vec3(0.0); float sum = 0.0;
          for (int i = -10; i <= 10; i++) for (int j = -1; j <= 1; j++) {
            float y = float(i) + jit;
            float w = exp(-y * y * 0.02);
            c += min(texture2D(tDiffuse, uv + vec2((float(j) + jit) * 0.002, y * 0.0021) * soft).rgb, vec3(3.0)) * w;
            sum += w;
          }
          float seen = mix(smoothstep(26.0, 5.0, length(g)), 1.0, uMistK);
          c = c / sum * color * polish * seen;
          // light falling on the stone itself: the lasers' red, the headlights' pool
          float stone = 0.8 + 0.3 * broad + 0.7 * fine;
          c += vec3(0.55, 0.06, 0.02) * uHit.w * stone * exp(-distance(g, uHit.xz) * 0.28);
          vec2 q = g - uPool.xy;
          q = vec2(q.x * uPool.w - q.y * uPool.z, q.x * uPool.z + q.y * uPool.w) / vec2(${POOL.size.map((v) => (v / 2).toFixed(2)).join(", ")});
          float r = min(length(q), 1.0);
          c += uPoolColor * uPoolK * stone * (1.0 - r) * exp(-2.6 * r);
          c = mix(c, mistAt(vec3(vW.x, 0.0, vW.z)), mistK(vW) * smoothstep(0.0, 0.2, uMistK));
          float foot = max(distance(g, uFoot.xy) - 5.0, 0.0); // (dark round Mister Spot's foot: it stands on it)
          gl_FragColor = vec4(c * (1.0 - 0.85 * uFoot.z * exp(-foot * 0.55)), 1.0);
        }`,
    },
    color: 0x9a9a9a,
  });
  Object.assign(ground.material.uniforms, mist.uniforms); // (shared, not its own copies)
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);

  // ---- smoke behind it
  const smokeTex = smokeTexture();
  const smoke = Array.from({ length: 11 }, (_, i) => {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, color: i % 3 === 0 ? 0x6a2a24 : 0x3b4a66, transparent: true, opacity: 0, depthWrite: false }));
    const front1 = i > 8; // (a couple low in front)
    m.userData = { x: (i / 10 - 0.5) * 13, y: front1 ? 0.1 : 1.3 + (i % 4) * 0.4, v: 0.08 + Math.random() * 0.12, a: front1 ? 0.12 : 0.34, ph: Math.random() * 6 };
    m.position.set(m.userData.x, m.userData.y, front1 ? 2.6 : -2.6 - (i % 3) * 0.8);
    m.scale.set(6.5, 3.2 + (i % 3), 1);
    m.material.rotation = Math.random() * 0.6 - 0.3;
    scene.add(m);
    return m;
  });

  // ---- the car
  const car = new THREE.Group();
  scene.add(car);
  const wheels = [];
  const lampMats = [];
  const tails = [];
  const metal = []; // { m, env }: what reflects, coming up with the light
  const dims = new THREE.Vector3(2.6, 1.9, S.carLength);
  const intake = { c: new THREE.Vector3(0, 1.4, 0.8), w: 0.7, h: 0.3 };
  let lampAt = [0.6, 0.95, 1.8];
  let wheelR = 0.6;
  const glowTex = glowTexture();
  const flares = [-1, 1].map((side) => {
    const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: S.lamps.color, transparent: true, opacity: 0, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    f.userData.side = side;
    car.add(f);
    return f;
  });

  heads.forEach((l) => {
    l.target.position.set(l.userData.side * S.beams.aim[0], S.beams.aim[1], S.beams.aim[2]);
    car.add(l, l.target);
  });
  const stage = createHomeStage({ scene, car, camera, mist, glowTex: glowTexture(2.6), base });
  let shake = 0;
  const driving = createHomeDrive({ scene, envTex, camera, canvas, onHit: (k) => (shake = Math.max(shake, k * 0.09)) });
  const D = driving.car;

  // ---- the name, behind it
  const T = S.title;
  const titleMat = (dir) =>
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { map: { value: null }, uColor: { value: new THREE.Color(T.color) }, uGhost: { value: 0 }, uLit: { value: 0 }, uReach: { value: 0 }, uDir: { value: dir }, uTime: { value: 0 } },
      vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
        uniform sampler2D map; uniform vec3 uColor; uniform float uGhost, uLit, uReach, uDir, uTime; varying vec2 vUv;
        void main() {
          float a = texture2D(map, vUv).r;
          // away from the car: 0 … 1 (0 dir: from the middle out)
          float d = uDir == 0.0 ? abs(vUv.x - 0.5) * 1.6 : (uDir < 0.0 ? 1.0 - vUv.x : vUv.x);
          float here = smoothstep(d - 0.12, d + 0.12, uReach * 1.24 - 0.12);
          float fall = mix(1.0, 0.34, smoothstep(0.0, 1.0, d)) * mix(0.35, 1.0, smoothstep(0.0, 0.9, vUv.y));
          float drift = 0.75 + 0.25 * sin(vUv.x * 5.0 - uTime * 0.5);
          gl_FragColor = vec4(uColor * (uGhost * drift + uLit * here * fall), a);
        }`,
    });
  const words = ["OFFICE", "GAME"].map((word, i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), titleMat(i ? 1 : -1));
    m.visible = false;
    scene.add(m);
    return { word, m, ratio: 0.2 };
  });
  /** The words drawn, both as wide as each other (once their font is there). */
  function drawTitle() {
    const g0 = document.createElement("canvas").getContext("2d");
    g0.font = T.font;
    const wide = g0.measureText("OFFICE").width * 1.04;
    const cap = g0.measureText("H").actualBoundingBoxAscent;
    const pad = 12;
    for (const w of words) {
      const c = document.createElement("canvas");
      c.width = Math.ceil(wide) + pad * 2;
      c.height = Math.ceil(cap) + pad * 2;
      const g = c.getContext("2d");
      g.font = T.font;
      g.fillStyle = "#fff";
      const ws = [...w.word].map((ch) => g.measureText(ch).width);
      const gap = (wide - ws.reduce((a, b) => a + b, 0)) / (ws.length - 1);
      let x = pad;
      [...w.word].forEach((ch, i) => {
        g.fillText(ch, x, pad + cap);
        x += ws[i] + gap;
      });
      const t = new THREE.CanvasTexture(c);
      t.anisotropy = 4;
      w.m.material.uniforms.map.value = t;
      w.ratio = c.height / c.width;
    }
  }
  /** Where the words stand, for the camera's last place (`d` from the car, `eye` its height). */
  function placeTitle(d, eye) {
    const far = (d - T.z) / d; // (further than the car: that much larger for the same place on screen)
    const W = viewW(d - T.z);
    words.forEach((w, i) => {
      if (size.tall) {
        const width = W * T.tall.width;
        const h = width * w.ratio;
        const roof = eye + (dims.y - eye) * far;
        w.m.scale.set(width, h, 1);
        w.m.position.set(0, roof + h * (i ? 0.5 - T.tall.sink : 1.5 - T.tall.sink + T.tall.gap), T.z);
      } else {
        const inner = dims.x * 0.315 * far;
        const width = Math.min(W * T.width, W * (0.5 - T.margin) - inner);
        w.m.scale.set(width, width * w.ratio, 1);
        w.m.position.set((i ? 1 : -1) * (inner + width / 2), eye + (dims.y * T.y - eye) * far, T.z);
      }
      w.m.material.uniforms.uDir.value = size.tall ? 0 : i ? 1 : -1;
    });
  }

  // ---- the balls
  const B = S.balls;
  const N = window.innerWidth < 761 ? B.tall : B.count;
  const LIT = Math.round(N * B.blue.share); // (the last ones; of them the first `embers` red at first, the rest dark)
  const embers = Math.round(N * B.ember);
  const ballGeo = new THREE.SphereGeometry(1, 20, 14);
  const STEEL = new THREE.Color(0x4a4e57);
  const STEEL_BLUE = new THREE.Color(B.blue.steel);
  const steel = new THREE.InstancedMesh(ballGeo, new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.28, metalness: 0.85, envMap: envTex, envMapIntensity: 0.5 }), N - LIT);
  const litMat = new THREE.MeshStandardMaterial({ color: STEEL, roughness: 0.3, metalness: 0.7, envMap: envTex, envMapIntensity: 0.45 });
  // (each one's colour is the light from within it)
  litMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <color_fragment>", "")
      .replace("#include <emissivemap_fragment>", // (fuller in its middle: a ball, not a disc)
        "float into = max(dot(normal, normalize(vViewPosition)), 0.0); totalEmissiveRadiance += vColor.rgb * (0.12 + 0.88 * into * into);");
  };
  const lit = new THREE.InstancedMesh(ballGeo, litMat, LIT);
  const EMBER = new THREE.Color(0xff1c0c);
  const litColors = Array.from({ length: LIT }, (_, i) => {
    lit.setColorAt(i, new THREE.Color(0, 0, 0));
    return new THREE.Color(B.blue.colors[i % B.blue.colors.length]);
  });
  // the glow round each lit one
  const haloPos = new THREE.BufferAttribute(new Float32Array(LIT * 3), 3);
  const haloColor = new THREE.BufferAttribute(new Float32Array(LIT * 3), 3);
  const haloSize = new THREE.BufferAttribute(new Float32Array(LIT), 1);
  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute("position", haloPos);
  haloGeo.setAttribute("aColor", haloColor);
  haloGeo.setAttribute("aSize", haloSize);
  const halos = new THREE.Points(
    haloGeo,
    new THREE.ShaderMaterial({
      uniforms: { uH: { value: 1 } }, // the drawing's height (px)
      vertexShader: /* glsl */ `
        attribute vec3 aColor; attribute float aSize; uniform float uH; varying vec3 vC;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(aSize * projectionMatrix[1][1] * uH / max(-mv.z, 0.1), 420.0);
          vC = aColor;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vC;
        void main() {
          float r = min(length(gl_PointCoord - 0.5) * 2.0, 1.0);
          gl_FragColor = vec4(vC * exp(-5.0 * r) * (1.0 - r), 1.0);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  steel.frustumCulled = lit.frustumCulled = halos.frustumCulled = false;
  steel.visible = lit.visible = halos.visible = false;
  scene.add(steel, lit, halos);
  const _c = new THREE.Color();
  const ballMid = new THREE.Vector3(); // the middle of them all
  let blue = 0; // 0..1
  const FISH = B.free.fish;
  const balls = Array.from({ length: N }, (_, i) => {
    const big = i < N - LIT && Math.random() < B.big.share;
    return {
      r: rand(big ? B.big.size : B.size),
      a: Math.random() * Math.PI * 2,
      w: rand(B.turn),
      x: rand(B.x),
      z: rand(B.z),
      y: Math.random(),
      late: Math.random(),
      ph: Math.random() * 6.28,
      school: i % B.free.schools,
      o: new THREE.Vector3().randomDirection().multiplyScalar(B.free.spread * Math.pow(Math.random(), B.free.core)), // its place in its school
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
      s: new THREE.Vector3(), // its last push from its neighbours
      free: -1, // s in free flight (-1: not yet)
      placed: false,
      ...(() => {
        // its place in the one school: how far behind its head (s), off its middle, thinner to both ends
        const u = Math.pow(Math.random(), 0.85);
        const a = Math.random() * Math.PI * 2;
        const w = FISH.body * Math.sin(Math.PI * Math.pow(u * 0.94 + 0.03, 0.7)) * Math.sqrt(Math.random());
        return { lag: u * FISH.length, fa: a, fw: w };
      })(),
    };
  });
  const leaders = Array.from({ length: B.free.schools }, () => ({
    f: [rand(B.free.leader), rand(B.free.leader), rand(B.free.leader) * 0.8],
    ph: [Math.random() * 6.28, Math.random() * 6.28, Math.random() * 6.28],
    p: new THREE.Vector3(),
    v: new THREE.Vector3(),
  }));
  let ballFrame = 0;
  const _t = new THREE.Vector3();
  const _d = new THREE.Vector3();
  const _w = new THREE.Vector3();
  const _mid = new THREE.Vector3();
  const mouseRay = new THREE.Vector3(0, 0, -1);
  const o = new THREE.Object3D();

  // ---- state
  let disposed = false;
  let raf = 0;
  let started = false;
  let loaded = false;
  let failed = false;
  let warm = 0; // frames drawn with everything in (its shaders built while it's all still black)
  let clockT = 0;
  let skipping = false;
  let drive = null;
  let scroll = 0; // the page's place: 0 .. 2
  let at = 0; // … as the camera has it
  let chase = 0; // the car's heading, as the camera follows it
  let fish = 0; // 0..1: one school
  let fishOn = false;
  let fishLeft = rand(B.free.fish.every) + 3;
  let wheelAngle = 0;
  const steerQ = new THREE.Quaternion();
  const mouse = { x: 0, y: 0, sx: 0, sy: 0, px: 0, py: 0, at: 0, speed: 0 }; // (speed: px/s, dying away)
  const size = { w: 1, h: 1, tall: false };
  const clock = new THREE.Clock();

  new GLTFLoader().load(
    `${base}${S.carFile}`,
    (gltf) => {
      if (disposed) return;
      const model = gltf.scene;
      stripCarRocketLauncher(model);
      const colliders = [];
      model.traverse((q) => /^canon-/.test(q.name) && colliders.push(q));
      colliders.forEach((q) => q.parent?.remove(q));
      const fix = new THREE.Group();
      fix.add(model);
      const boxOf = (q) => new THREE.Box3().setFromObject(q);
      const mid = (q) => boxOf(q).getCenter(new THREE.Vector3());
      const get = (n) => model.getObjectByName(n);
      fix.updateMatrixWorld(true);
      if (get("frontLights") && get("rearLights")) {
        const d = mid(get("frontLights")).sub(mid(get("rearLights")));
        fix.rotation.y = -Math.atan2(d.x, d.z);
        fix.updateMatrixWorld(true);
      }
      fix.scale.setScalar(S.carLength / Math.max(boxOf(fix).getSize(new THREE.Vector3()).z, 1e-6));
      fix.updateMatrixWorld(true);
      const b = boxOf(fix);
      const c = b.getCenter(new THREE.Vector3());
      b.getSize(dims);
      fix.position.set(-c.x, -b.min.y, -c.z);
      fix.updateMatrixWorld(true); // (measured before it joins the car: its own frame)
      if (get("frontLights")) {
        const f = boxOf(get("frontLights"));
        lampAt = [((f.max.x - f.min.x) / 2) * 0.82, (f.min.y + f.max.y) / 2, f.max.z + 0.05];
      }
      heads.forEach((l) => l.position.set(l.userData.side * lampAt[0], lampAt[1], lampAt[2]));
      flares.forEach((f) => f.position.set(f.userData.side * lampAt[0], lampAt[1], lampAt[2]));

      // the air intake: its box
      const ib = new THREE.Box3();
      ["airInBase", "airIn1", "airIn2", "airIn3"].map(get).forEach((q) => q && ib.expandByObject(q));
      if (!ib.isEmpty()) {
        ib.getCenter(intake.c);
        intake.w = ib.max.x - ib.min.x;
        intake.h = ib.max.y - ib.min.y;
        // (its middle up and down is its holes': the neck under it left out)
        if (get("airIn2")) intake.c.y = mid(get("airIn2")).y;
      }
      for (const k of ["Fl", "Fr", "Rl", "Rr"]) {
        const nodes = [`wheel${k}`, `wheelCover${k}`].map(get).filter(Boolean);
        if (!nodes.length || nodes.some((q) => q.parent !== nodes[0].parent)) continue;
        const wb = boxOf(nodes[0]);
        wheelR = (wb.max.y - wb.min.y) / 2;
        const parent = nodes[0].parent;
        const pivot = new THREE.Group();
        pivot.position.copy(parent.worldToLocal(wb.getCenter(new THREE.Vector3())));
        parent.add(pivot);
        for (const q of nodes) {
          q.position.sub(pivot.position);
          pivot.add(q);
        }
        const inv = new THREE.Matrix4().copy(parent.matrixWorld).invert();
        const own = (x, y, z) => new THREE.Vector3(x, y, z).transformDirection(inv).normalize();
        wheels.push({ pivot, axis: own(1, 0, 0), up: own(0, 1, 0), front: k[0] === "F" });
      }
      model.traverse((q) => {
        if (!q.isMesh) return;
        if (/^lightBar/.test(q.name)) q.visible = false; // (the lamp on its roof: off, only a grey dot here)
        const own = (Array.isArray(q.material) ? q.material : [q.material]).map((m) => {
          let n = m.clone();
          let env = 0.12; // (the glass and the tyres: next to nothing)
          if (q.name === "airInBase" || q.name === "egzoz") {
            n = new THREE.MeshStandardMaterial({ color: 0xb4b8bf, metalness: 1, roughness: 0.2 });
            env = 1.1;
          } else if (/^body/.test(q.name)) {
            env = 0.5;
            n.roughness = 0.46;
            n.color?.multiplyScalar(0.5); // (deeper, for the dark)
          } else if (q.name === "windows") {
            n = new THREE.MeshStandardMaterial({ color: 0x020203, roughness: 0.35, metalness: 0 });
          } else if (/^airIn[123]$/.test(q.name)) {
            env = 0.9;
          }
          n.envMap = envTex;
          n.envMapIntensity = 0;
          metal.push({ m: n, env, first: /^airIn/.test(q.name) });
          if (/^(rearLights|mainRearBrakeLights)$/.test(q.name)) {
            n.emissive = new THREE.Color(0xff1420);
            n.emissiveIntensity = 0;
            tails.push(n);
          }
          if (q.name === "frontLights") {
            n.emissive = new THREE.Color(S.lamps.color);
            n.emissiveIntensity = 0;
            lampMats.push({ m: n, k: 5 });
          }
          return n;
        });
        q.material = Array.isArray(q.material) ? own : own[0];
      });
      car.add(fix);
      loaded = true;
    },
    undefined,
    (err) => {
      console.warn("[home] the car didn't load", err);
      failed = true;
      onFail?.();
    },
  );

  const viewW = (d) => 2 * d * Math.tan(THREE.MathUtils.degToRad(S.fov / 2)) * camera.aspect;
  let openW = 5; // the screen's width at the car, in the opening
  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();
  function placeCamera(dt) {
    mouse.sx += (mouse.x - mouse.sx) * damp(S.parallax.ease, dt);
    mouse.sy += (mouse.y - mouse.sy) * damp(S.parallax.ease, dt);
    // close: the air intake across the logo's width, in the middle of the screen
    const nearD = intake.w / ((size.tall ? S.near.tall : S.near.width) * viewW(1));
    const F = S.far;
    const farD = Math.max(dims.x / ((size.tall ? F.tall : F.width) * viewW(1)), (dims.y * camera.aspect) / (F.height * viewW(1)));
    const since = clockT - A.pull;
    const k = pullEase(clamp01(since / S.pull));
    const creep = 1 - S.creep * Math.max(0, Math.min(since - S.pull * 0.5, CREEP_SEC));
    const farZ = farD * creep + S.carLength * 0.4;
    placeTitle(farD * (1 - S.creep * CREEP_SEC) + S.carLength * 0.4, F.eye); // (whole on screen from the nearest it comes)
    openW = viewW(farZ);
    const farH = (farD * viewW(1)) / camera.aspect;
    const lookY = dims.y * 0.5 - F.y * farH;
    _pos.set(0, mix(intake.c.y, F.eye, k), mix(intake.c.z + intake.w * 0.2 + nearD * (1 + 0.1 * (1 - smooth(clamp01(clockT / A.burst)))), farZ, k));
    _look.set(0, mix(intake.c.y, lookY, k), mix(intake.c.z, 0, k));
    // (the mouse only once it's out: the logo and what takes its place stay lined up)
    _pos.x += mouse.sx * S.parallax.x * k;
    _pos.y = Math.max(0.2, _pos.y - mouse.sy * S.parallax.y * k);
    at += (scroll - at) * damp(S.shots.ease, dt);
    if (at < 0.0005) at = scroll === 0 ? 0 : at;
    let fov = S.fov;
    if (at > 0) {
      // round it, from the opening's place to the next ones'
      const C = S.shots;
      const of = (q) => (size.tall ? { ...q, ...q.tall } : q);
      const a = of(C.tiny);
      const b = of(C.wheel);
      const k1 = smooth(clamp01(at));
      const k2 = smooth(clamp01(at - 1));
      chase += Math.atan2(Math.sin(D.heading - chase), Math.cos(D.heading - chase)) * damp(C.chase, dt);
      const go = (from, x, y) => mix(mix(from, x, k1), y, k2);
      const turn = go(Math.atan2(_pos.x, _pos.z), a.turn, b.turn) + chase * k2;
      const far = go(Math.hypot(_pos.x, _pos.z), a.far, b.far);
      const up = go(_pos.y, a.up, b.up) + Math.sin(Math.PI * k1) * 1.5;
      const ahead = go(_look.z, a.look[0], b.look[0]);
      const h = chase * k2;
      _look.set(D.pos.x + Math.sin(h) * ahead, go(_look.y, a.look[1], b.look[1]), D.pos.z + Math.cos(h) * ahead);
      _pos.set(D.pos.x + Math.sin(turn) * far, up, D.pos.z + Math.cos(turn) * far);
      _pos.x += mouse.sx * -0.5 * k1;
      fov = go(S.fov, a.fov, b.fov);
    }
    if (shake > 0.0005) {
      _pos.y += Math.sin(clock.elapsedTime * 58) * shake;
      _pos.x += Math.sin(clock.elapsedTime * 43) * shake * 0.5;
      shake *= Math.exp(-6 * dt);
    }
    if (Math.abs(camera.fov - fov) > 1e-4) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.position.copy(_pos);
    camera.lookAt(_look);
  }

  /** The schools' leaders, each on its own smooth way round the car. */
  function moveLeaders(t, dt) {
    const F = B.free;
    const hw = mix(openW / 2, 5.5, smooth(clamp01(at))) * F.box.x;
    const Y = size.tall ? F.box.yTall : F.box.y;
    const Z = F.box.z;
    for (const L of leaders) {
      _t.set(
        (Math.sin(t * L.f[0] + L.ph[0]) * 0.8 + Math.sin(t * L.f[1] * 2.3 + L.ph[2]) * 0.2) * hw,
        mix(Y[0], Y[1], 0.5 + 0.5 * Math.sin(t * L.f[1] * 1.3 + L.ph[1])),
        mix(Z[0], Z[1], 0.5 + 0.5 * Math.sin(t * L.f[2] + L.ph[2])),
      );
      L.v.copy(_t).sub(L.p).divideScalar(Math.max(dt, 1e-3)).clampLength(0, F.speed);
      L.p.copy(_t);
    }
  }

  /** The one school's way round the car, at `T` (s). */
  function fishWay(T, out) {
    const a = T * FISH.turn + Math.sin(T * 0.23) * 0.7;
    const k = smooth(clamp01(at));
    const x = Math.cos(a) * mix(Math.min(FISH.x, Math.max(openW * 0.42, 2.5)), FISH.x * 1.15, k);
    const deep = Math.sin(a) * (FISH.z + Math.sin(T * 0.31) * 0.5);
    const z = deep > 0 ? deep * mix(FISH.near, 1, k) : deep * mix(1, 0.35, k); // (nearer you it would be off the screen)
    // (over it where it would pass between the car and you: before it in the opening, behind it after)
    const over = mix(z > 0 ? z : -z * 0.7, z * -0.6, k);
    return out.set(x, FISH.y[0] + over * FISH.y[1] + Math.sin(T * 0.8) * FISH.y[2] + k * 0.5, z);
  }
  function chooseFish(dt) {
    const F = FISH;
    if (clockT > A.balls + B.come.late + B.come.sec) fishLeft -= dt;
    if (fishLeft <= 0) {
      fishOn = !fishOn;
      fishLeft = rand(fishOn ? F.for : F.every);
    }
    const on = (fishOn || (at > 0.4 && at < 1.5)) && !drive; // (all through the second screen)
    fish += ((on ? 1 : 0) - fish) * damp(F.ease, dt);
  }

  /** A ball in free flight, `dt` on. */
  function swim(q, i, t, dt) {
    const F = B.free;
    const L = leaders[q.school];
    const k = smooth(clamp01(q.free / F.ease));
    q.free += dt;
    // its place: by its leader, turning round it, swept by the flow
    const c = Math.cos(t * F.swirl);
    const n = Math.sin(t * F.swirl);
    const ox = q.o.x * c - q.o.z * n;
    const oz = q.o.x * n + q.o.z * c;
    const w = F.flow.freq;
    const tf = t * F.flow.speed;
    _t.set(
      ox + (Math.sin(q.o.y * w + tf) + Math.sin(oz * w * 1.3 - tf * 0.7) * 0.6) * F.flow.amp,
      q.o.y * 0.7 + (Math.sin(oz * w + tf * 0.8) + Math.sin(ox * w * 1.2 + tf * 1.1) * 0.6) * F.flow.amp * 0.7,
      oz + (Math.sin(ox * w - tf * 0.9) + Math.sin(q.o.y * w * 1.1 + tf) * 0.6) * F.flow.amp,
    );
    _d.copy(_t).add(L.p).sub(q.p).clampLength(0, F.reach);
    q.v.addScaledVector(_d, F.cohesion * k * (1 - fish) * dt);
    _d.copy(L.v).sub(q.v);
    q.v.addScaledVector(_d, Math.min(F.align * k * (1 - fish) * dt, 1));
    if (fish > 0.01) {
      // one school: after its head along its way, round its middle, its body waving
      const T = t - q.lag;
      fishWay(T, _t);
      fishWay(T + 0.05, _w).sub(_t).multiplyScalar(20); // (the way it goes there)
      _d.set(-_w.z, 0, _w.x).normalize(); // aside
      const turn = q.fa + t * 0.5;
      _t.addScaledVector(_d, Math.cos(turn) * q.fw + Math.sin(t * 3.2 - q.lag * 3) * 0.16 * (0.3 + q.lag / FISH.length));
      _t.y += Math.sin(turn) * q.fw * 0.62;
      _d.copy(_t).sub(q.p).clampLength(0, 2);
      q.v.addScaledVector(_d, FISH.cohesion * k * fish * dt);
      _d.copy(_w).sub(q.v);
      q.v.addScaledVector(_d, Math.min(FISH.align * k * fish * dt, 1));
    }
    _d.set(Math.sin(t * 1.3 + q.ph * 3), Math.sin(t * 1.1 + q.ph * 5), Math.sin(t * 0.9 + q.ph * 7));
    q.v.addScaledVector(_d, F.jitter * k * (1 - 0.6 * fish) * dt);
    // apart from the others (worked out for a third of them each frame)
    if ((i + ballFrame) % 3 === 0) {
      q.s.set(0, 0, 0);
      for (const e of balls) {
        if (e === q) continue;
        const dx = q.p.x - e.p.x;
        const dy = q.p.y - e.p.y;
        const dz = q.p.z - e.p.z;
        const near = mix(F.apart.at, FISH.apart, fish) + q.r + e.r;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > near * near || d2 < 1e-8) continue;
        const d = Math.sqrt(d2);
        const f = (1 - d / near) / d;
        q.s.x += dx * f;
        q.s.y += dy * f;
        q.s.z += dz * f;
      }
    }
    q.v.addScaledVector(q.s, F.apart.push * k * dt);
    // the mouse, sweeping by
    if (mouse.speed > 60) {
      _t.copy(q.p).sub(camera.position);
      _t.addScaledVector(mouseRay, -_t.dot(mouseRay));
      const d = _t.length();
      if (d < F.mouse.radius && d > 1e-4) q.v.addScaledVector(_t, ((1 - d / F.mouse.radius) / d) * mouse.speed * F.mouse.push * dt);
    }
    q.v.clampLength(0, drive ? F.speed * 5 : mix(F.speed, FISH.speed, Math.max(fish, Math.min(Math.abs(D.v) / 5, 1))));
    if (drive) q.v.x += Math.sign(q.p.x || 1) * F.wake * dt * Math.exp(-Math.abs(q.p.x) / 3);
    q.p.addScaledVector(q.v, dt);
    // out of the car's way: round it, never through it (in its own frame: it may be anywhere, turned any way)
    const cs = Math.cos(car.rotation.y);
    const sn = Math.sin(car.rotation.y);
    const rx = q.p.x - car.position.x;
    const rz = q.p.z - car.position.z;
    let lx = rx * cs - rz * sn;
    let lz = rx * sn + rz * cs;
    if (Math.abs(lx) < dims.x && Math.abs(lz) < dims.z) {
      let vx = q.v.x * cs - q.v.z * sn;
      let vz = q.v.x * sn + q.v.z * cs;
      const hx = (dims.x / 2) * F.car.grow;
      const hy = dims.y * 1.18;
      const hz = (dims.z / 2) * F.car.grow;
      const ex = lx / hx;
      const ey = q.p.y / hy;
      const ez = lz / hz;
      const e = Math.hypot(ex, ey, ez);
      if (e < 1.3) {
        _d.set(ex / hx, ey / hy, ez / hz).normalize();
        const push = (1.3 - e) * (F.car.push + Math.abs(D.v) * 14) * dt;
        vx += _d.x * push;
        q.v.y += _d.y * push;
        vz += _d.z * push;
        if (e < 1) {
          // (at its edge: on along it)
          const into = vx * _d.x + q.v.y * _d.y + vz * _d.z;
          if (into < 0) {
            vx -= _d.x * into;
            q.v.y -= _d.y * into;
            vz -= _d.z * into;
          }
          const out = Math.min((1 - e) * 1.5, (3 + Math.abs(D.v)) * dt);
          lx += _d.x * out;
          q.p.y += _d.y * out;
          lz += _d.z * out;
        }
      }
      // (its box itself: never in it, the egg leaves its corners out)
      const m = q.r + 0.05;
      const bx = dims.x / 2 + m - Math.abs(lx);
      const by = dims.y + m - q.p.y;
      const bz = dims.z / 2 + m - Math.abs(lz);
      if (!drive && bx > 0 && by > 0 && bz > 0) {
        // out by the nearest side
        const step = (FISH.speed * 1.5 + Math.abs(D.v) * 1.5) * dt;
        if (by <= bx && by <= bz) {
          q.p.y += Math.min(by, step);
          q.v.y = Math.max(q.v.y, 0);
        } else if (bx <= bz) {
          const sx = Math.sign(lx) || 1;
          lx += sx * Math.min(bx, step);
          if (vx * sx < 0) vx = 0;
        } else {
          const sz = Math.sign(lz) || 1;
          lz += sz * Math.min(bz, step);
          if (vz * sz < 0) vz = 0;
        }
      }
      q.p.x = car.position.x + lx * cs + lz * sn;
      q.p.z = car.position.z - lx * sn + lz * cs;
      q.v.x = vx * cs + vz * sn;
      q.v.z = -vx * sn + vz * cs;
    }
    if (q.p.y < q.r + 0.04) {
      q.p.y = q.r + 0.04;
      q.v.y = Math.abs(q.v.y) * 0.5;
    }
  }

  function moveBalls(t, dt) {
    const T1 = clockT - A.balls;
    const on = T1 > 0 && loaded;
    steel.visible = lit.visible = halos.visible = on || warm < 3;
    if (!on) return;
    const C = B.come;
    const F = B.free;
    const Y = size.tall ? B.yTall : B.y;
    ballFrame++;
    chooseFish(dt);
    blue = smooth(clamp01((at - 0.1) / 0.7)) * (1 - smooth(clamp01((at - 1.2) / 0.6)));
    steel.material.color.copy(STEEL).lerp(STEEL_BLUE, blue);
    litMat.color.copy(steel.material.color);
    halos.material.uniforms.uH.value = renderer.domElement.height / 2;
    _mid.set(0, 0, 0);
    moveLeaders(t, dt);
    mouse.speed *= Math.exp(-6 * dt);
    mouseRay.set(mouse.x, -mouse.y, 0.5).unproject(camera).sub(camera.position).normalize();
    for (let i = 0; i < N; i++) {
      const q = balls[i];
      const k = clamp01((T1 - q.late * C.late) / C.sec);
      if (q.free < 0) {
        // coming in, on its ring
        const come = 1 - Math.pow(1 - k, 3); // fast in, then long in settling
        const out = mix(C.far, 1, come);
        const a = q.a + q.w * T1 - (1 - come) * C.swing;
        _t.set(Math.cos(a) * q.x * out, Math.max(mix(Y[0], Y[1], q.y) + Math.sin(t * 0.5 + q.ph) * 0.12, q.r), Math.sin(a) * q.z * out);
        if (q.placed && dt > 0) q.v.copy(_t).sub(q.p).divideScalar(dt).clampLength(0, F.speed);
        q.p.copy(_t);
        q.placed = true;
        if (T1 > q.late * C.late + F.from * C.sec + ((q.ph * 7.3) % 1) * F.wait || drive) q.free = 0;
      } else swim(q, i, t, dt);
      let scale = smooth(clamp01(k * 4));
      // before the car, as seen: smaller, eased in and out
      if (q.p.z > 0 && at < 0.5) {
        const side = 1 - smooth(clamp01((Math.abs(q.p.x) - dims.x * 0.42) / 0.6));
        const under = 1 - smooth(clamp01((q.p.y - dims.y * 0.85) / 0.5));
        scale *= mix(1, B.before, (1 - at * 2) * side * under * smooth(clamp01(q.p.z / 0.8)));
      }
      o.position.copy(q.p);
      const sz = Math.max(q.r * scale, 1e-5);
      o.scale.setScalar(sz);
      o.updateMatrix();
      _mid.add(q.p);
      const l = i - (N - LIT);
      if (l < 0) {
        steel.setMatrixAt(i, o.matrix);
        continue;
      }
      lit.setMatrixAt(l, o.matrix);
      // its light: red (a few) or none, to blue, running down the school from its head
      const run = Math.pow(0.5 + 0.5 * Math.sin(t * B.blue.run.speed - q.lag * 3.2 + q.ph * 0.12), 4);
      const own = blue * mix(B.blue.run.dim, 1, run);
      const red = l < embers ? 1 - blue : 0;
      _c.copy(litColors[l]).multiplyScalar(own * B.blue.glow);
      _c.r += EMBER.r * red * 0.16;
      _c.g += EMBER.g * red * 0.16;
      _c.b += EMBER.b * red * 0.16;
      lit.setColorAt(l, _c);
      _c.copy(litColors[l]).multiplyScalar(own * B.blue.halo);
      _c.r += EMBER.r * red * 0.12;
      haloColor.setXYZ(l, _c.r, _c.g, _c.b);
      haloPos.setXYZ(l, q.p.x, q.p.y, q.p.z);
      haloSize.setX(l, sz * B.blue.haloSize);
    }
    ballMid.copy(_mid.divideScalar(N));
    haloPos.needsUpdate = haloColor.needsUpdate = haloSize.needsUpdate = true;
    lit.instanceColor.needsUpdate = true;
    steel.instanceMatrix.needsUpdate = lit.instanceMatrix.needsUpdate = true;
  }

  function lampsAt(s) {
    const K = S.lamps.start;
    if (s <= 0) return 0;
    for (let i = 1; i < K.length; i++) if (s < K[i][0]) return mix(K[i - 1][1], K[i][1], (s - K[i - 1][0]) / (K[i][0] - K[i - 1][0]));
    return 1;
  }

  function frame() {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;
    if (started) {
      clockT += dt * (skipping && clockT < A.end ? S.skip : 1);
      if (!loaded || warm < 3) clockT = Math.min(clockT, A.swap - 0.01); // (waiting for the car, the logo alone)
    }

    const since = clockT - A.burst;
    const warming = warm < 3;
    const wheelK = smooth(clamp01((at - 1.45) / 0.45));
    driving.update({ dt, on: at > 1.7 && scroll > 1.6 && !drive, k: wheelK, warm: warming, away: drive });
    placeCamera(dt);
    if (drive) {
      drive.v += S.drive.accel * dt;
      drive.d += drive.v * dt;
    }
    const gone = drive ? drive.d : 0;
    car.position.set(D.pos.x + Math.sin(D.heading) * gone, 0, D.pos.z + Math.cos(D.heading) * gone);
    car.rotation.y = D.heading;
    car.rotation.z = D.steer * (D.v / HOME_DRIVE.max) * HOME_DRIVE.lean;
    // (the lights on it go with it)
    rig.position.set(D.pos.x, 0, D.pos.z);
    moveBalls(t, dt);
    if (loaded && warming) warm++;
    car.visible = since >= 0 || warm < 3;

    // the light: the air intake first, at once; then the car's edges, slowly; then its headlights
    const first = since > 0 ? outExpo(clamp01(since / 0.5)) : 0;
    const edges = smooth(clamp01((clockT - A.pull) / 2));
    const behind = smooth(clamp01(at)); // (seen from there)
    const breathe = 1 + Math.sin(t * 0.7) * 0.06;
    const lamp = lampsAt(clockT - A.lamps) * (drive ? 1.8 : 1);
    top.intensity = 14 * edges; // (the air intake alone by what it reflects: all else still black)
    rimL.intensity = rimR.intensity = 60 * edges * breathe * mix(1, 0.3, behind);
    low.intensity = 5 * edges * breathe * (1 - behind);
    front.intensity = S.lamps.intensity * 0.16 * lamp;
    // the balls' lights go round with them
    const ballK = smooth(clamp01((clockT - A.balls) / 2.5));
    const sweep = t * 0.35;
    ballL.position.set(Math.cos(sweep) * 3.6, 2.7, Math.sin(sweep) * 3.4);
    ballR.position.set(-Math.cos(sweep) * 3.6, 1.1, -Math.sin(sweep) * 3.4);
    ballL.intensity = 9 * ballK * (1 - blue);
    ballR.intensity = 4.5 * ballK * (1 - blue);
    ballB.position.copy(ballMid).setY(Math.max(ballMid.y - 1.3, 0.4)); // (under them: on the car, not burning those round it)
    ballB.intensity = B.blue.light * blue;
    for (const q of metal) q.m.envMapIntensity = q.env * (q.first ? first : edges);
    for (const l of heads) l.intensity = S.beams.intensity * behind * lamp;
    for (const m of tails) m.emissiveIntensity = behind * Math.min(lamp, 1) * (D.braking ? 4 : 1.3);
    shake = Math.max(shake, stage.update({ dt, k: smooth(clamp01((at - 0.35) / 0.5)) * (1 - smooth(clamp01((at - 1.15) / 0.35))), beam: behind * Math.min(lamp, 1), warm: warming, tall: size.tall, wheel: wheelK }));
    const name = 1 - smooth(clamp01(at / 0.4)); // the name behind it, gone as the camera goes round
    for (const l of lampMats) l.m.emissiveIntensity = l.k * lamp;
    const reach = clamp01((clockT - A.lamps) / T.spread);
    for (const w of words) {
      const u = w.m.material.uniforms;
      w.m.visible = ((since > 0 && name > 0.001) || warming) && !!u.map.value;
      u.uGhost.value = name * T.ghost * smooth(clamp01((clockT - A.pull - 0.9) / 1.4));
      u.uLit.value = name * T.lit * Math.min(lamp, 1);
      u.uReach.value = smooth(reach);
      u.uTime.value = t;
    }
    for (const f of flares) {
      f.material.opacity = Math.min(lamp, 1) * 0.38 * smooth(clamp01((_d.copy(camera.position).sub(car.position).normalize().dot(_w.set(Math.sin(D.heading), 0, Math.cos(D.heading))) + 0.15) / 0.6)); // (only from ahead of it)
      f.scale.setScalar(1.5 + 0.9 * Math.min(lamp, 1.8));
      f.visible = lamp > 0.01;
    }
    for (const m of smoke) {
      const u = m.userData;
      m.position.x = u.x + Math.sin(t * u.v + u.ph) * 1.4;
      m.material.opacity = u.a * edges * name * (0.75 + 0.25 * Math.sin(t * 0.3 + u.ph));
    }

    const roll = ((drive ? drive.v : D.v) * dt) / wheelR;
    if (roll !== 0 || D.steer !== 0) {
      wheelAngle += Math.max(-0.9, Math.min(roll, 0.9));
      for (const w of wheels) {
        w.pivot.quaternion.setFromAxisAngle(w.axis, wheelAngle);
        if (w.front) w.pivot.quaternion.premultiply(steerQ.setFromAxisAngle(w.up, -D.steer * 0.42));
      }
    }
    // the engine's shiver, once its lamps are on
    car.position.y = lamp > 0.5 ? Math.sin(t * 46) * 0.0025 : 0;

    onTime?.(clockT);
    composer.render(dt);
  }

  function resize() {
    size.w = Math.max(canvas.clientWidth, 1);
    size.h = Math.max(canvas.clientHeight, 1);
    size.tall = size.w < 761 || size.w < size.h; // (as home.css)
    renderer.setSize(size.w, size.h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(size.w, size.h);
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
  }
  function onPointerMove(ev) {
    const now = performance.now();
    const v = (Math.hypot(ev.clientX - mouse.px, ev.clientY - mouse.py) / Math.max(now - mouse.at, 4)) * 1000;
    if (mouse.at) mouse.speed = Math.max(mouse.speed, Math.min(v, 3000));
    mouse.px = ev.clientX;
    mouse.py = ev.clientY;
    mouse.at = now;
    mouse.x = (ev.clientX / size.w) * 2 - 1;
    mouse.y = (ev.clientY / size.h) * 2 - 1;
  }
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("resize", resize);
  resize();
  frame();

  return {
    /** (once the page's font is there: the name is drawn with it) */
    start() {
      drawTitle();
      started = true;
    },
    /** Where the page is: 0 the opening, 1, 2. */
    setScroll(p) {
      scroll = p;
    },
    /** On to the end, fast. */
    skip() {
      if (!failed) skipping = true;
    },
    driveAway() {
      if (!drive) drive = { v: Math.max(D.v, 0), d: 0 };
    },
    dispose() {
      disposed = true;
      driving.dispose();
      stage.dispose();
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", resize);
      scene.traverse((q) => {
        q.geometry?.dispose?.();
        const mats = Array.isArray(q.material) ? q.material : q.material ? [q.material] : [];
        mats.forEach((m) => {
          (m.map ?? m.uniforms?.map?.value)?.dispose?.();
          m.dispose?.();
        });
      });
      envTex.dispose();
      composer.dispose?.();
      renderer.dispose();
    },
  };
}
