/**
 * The entry page's opening (HomePage.jsx), like a dark film title, all on one clock (`HOME_SCENE.at`, s):
 *   black → the logo (the menu's icon, the air intake drawn in lines: the page's own, over the canvas) → balls come in out of the dark, circle it and settle into
 *   the shape of the car's air intake, just where the logo is → the logo dissolves, the balls burst away and the real
 *   air intake is there in its place → the camera pulls back: the car, facing you, its edges lit, huge letters
 *   barely there in the dark behind it → its headlights flicker on, and the letters with them: OFFICE GAME.
 * The camera starts with the air intake as wide on screen as the logo (`near.width`), so the one turns into the other.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Reflector } from "three/addons/objects/Reflector.js";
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
    balls: 2.7, // the first balls (the clock waits here for the car to load)
    form: 5.4, // they settle into the air intake's shape, …
    formed: 6.7, // … all there
    swap: 6.75, // the logo dissolves
    burst: 7.1, // the balls thrown off, the real one lit, alone in the dark
    pull: 8.1, // back from it: the car
    lamps: 10.3, // its headlights
    end: 11.2, // the way into the game
  },
  skip: 6, // skipped: the clock this many × faster
  near: { width: 0.36, tall: 0.66 }, // the air intake's width on screen (share; phones), the logo's too (home.css)
  far: { width: 0.5, tall: 0.88, height: 0.56, y: 0.05, eye: 0.5 }, // the car's width on screen at the end, at most this high; its middle this far up (share); the camera's height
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
  balls: {
    count: 1500,
    tall: 900, // on phones
    size: [0.008, 0.024],
    big: { share: 0.05, size: [0.035, 0.07] }, // a few larger, out in the dark
    ember: 0.05, // this share glows
    turn: [0.5, 1.15], // rad/s round the logo
    from: [2.6, 6], // they come from this far out (× the air intake's width)
    round: [0.75, 1.7], // … to circle it at this
    burst: [2.5, 9], // units/s
    drag: 1.7,
  },
  lamps: { color: 0xfff0dc, intensity: 60, start: [[0, 0], [0.05, 0.75], [0.13, 0.04], [0.4, 0.04], [0.45, 1], [0.52, 0.3], [0.66, 0.3], [0.8, 1]] },
  drive: { accel: 30 }, // driving off (units/s²)
};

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
  const spot = (color, pos, at, angle, penumbra = 1) => {
    const l = new THREE.SpotLight(color, 0, 0, angle, penumbra, 1.2);
    l.position.set(...pos);
    l.target.position.set(...at);
    scene.add(l, l.target);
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
  scene.add(ballL, ballR);

  // ---- the ground: black and wet, only what's over it to be seen in it, blurring with the distance from it
  const ground = new Reflector(new THREE.PlaneGeometry(60, 60), {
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
      fragmentShader: /* glsl */ `
        uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vW;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec2 uv = vUv.xy / vUv.w;
          float wet = 0.45 + 0.55 * smoothstep(0.3, 0.7, noise(vW.xz * 0.9) * 0.65 + noise(vW.xz * 3.1) * 0.35);
          uv.x += (noise(vW.xz * vec2(7.0, 2.0)) - 0.5) * 0.006;
          vec3 c = vec3(0.0); float sum = 0.0;
          for (int i = -10; i <= 10; i++) for (int j = -1; j <= 1; j++) {
            float w = exp(-float(i * i) * 0.02);
            c += min(texture2D(tDiffuse, uv + vec2(float(j) * 0.0022, float(i) * 0.0021)).rgb, vec3(3.0)) * w;
            sum += w;
          }
          gl_FragColor = vec4(c / sum * color * wet * smoothstep(26.0, 5.0, length(vW.xz)), 1.0);
        }`,
    },
    color: 0x9a9a9a,
  });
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
  const embers = Math.round(N * B.ember);
  const ballGeo = new THREE.SphereGeometry(1, 14, 10);
  const steel = new THREE.InstancedMesh(ballGeo, new THREE.MeshStandardMaterial({ color: 0x4a4e57, roughness: 0.28, metalness: 0.85, envMap: envTex, envMapIntensity: 0.5 }), N - embers);
  const ember = new THREE.InstancedMesh(ballGeo, new THREE.MeshStandardMaterial({ color: 0x3a0705, emissive: 0xff1c0c, emissiveIntensity: 0.09, roughness: 0.3, metalness: 0.6, envMap: envTex, envMapIntensity: 0.4 }), embers);
  steel.frustumCulled = ember.frustumCulled = false;
  steel.visible = ember.visible = false;
  scene.add(steel, ember);
  const balls = Array.from({ length: N }, (_, i) => {
    const big = i < N - embers && Math.random() < B.big.share;
    return {
      r: rand(big ? B.big.size : B.size),
      big,
      a: Math.random() * Math.PI * 2,
      w: rand(B.turn),
      out: rand(B.from),
      ring: rand(B.round),
      z: (Math.random() - 0.5) * 2.4,
      flat: 0.42 + Math.random() * 0.3, // its circle seen at a slant
      late: Math.random(), // how late it comes in …
      set: Math.random(), // … and settles
      ph: Math.random() * 6.28,
      t: new THREE.Vector3(), // its place on the air intake
      p: new THREE.Vector3(),
      v: new THREE.Vector3(),
    };
  });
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
  let burst = false;
  let drive = null;
  let wheelAngle = 0;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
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
      flares.forEach((f) => f.position.set(f.userData.side * lampAt[0], lampAt[1], lampAt[2]));

      // the air intake: its box, and places on what's seen of it from ahead, for the balls
      const parts = ["airInBase", "airIn1", "airIn2", "airIn3"].map(get).filter(Boolean);
      const meshes = [];
      parts.forEach((q) => q.traverse((m) => m.isMesh && meshes.push(m)));
      if (meshes.length) {
        const ib = new THREE.Box3();
        meshes.forEach((m) => ib.expandByObject(m));
        ib.getCenter(intake.c);
        // (its middle up and down is its holes': the neck under it left out)
        if (get("airIn2")) intake.c.y = mid(get("airIn2")).y;
        intake.w = ib.max.x - ib.min.x;
        intake.h = ib.max.y - ib.min.y;
        const samplers = meshes.map((m) => new MeshSurfaceSampler(m).build());
        const n = new THREE.Vector3();
        const nm = new THREE.Matrix3();
        balls.forEach((q, i) => {
          // (the holes' rings and the body alike)
          const k = i % meshes.length;
          nm.getNormalMatrix(meshes[k].matrixWorld);
          for (let tries = 0; tries < 24; tries++) {
            samplers[k].sample(q.t, n);
            n.applyMatrix3(nm);
            if (n.z > 0.15 * n.length()) break;
          }
          q.t.applyMatrix4(meshes[k].matrixWorld);
          if (q.big) q.t.set(Math.cos(q.a) * intake.w * 1.5, intake.c.y + Math.sin(q.a) * intake.w * 0.8, intake.c.z - 1.2); // (the large ones stay out round it)
        });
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
        wheels.push({ pivot, axis: new THREE.Vector3(1, 0, 0).transformDirection(new THREE.Matrix4().copy(parent.matrixWorld).invert()).normalize() });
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
    const creep = 1 - S.creep * Math.max(0, Math.min(since - S.pull * 0.5, 12));
    const farZ = farD * creep + S.carLength * 0.4;
    placeTitle(farD + S.carLength * 0.4, F.eye);
    const farH = (farD * viewW(1)) / camera.aspect;
    const lookY = dims.y * 0.5 - F.y * farH;
    _pos.set(0, mix(intake.c.y, F.eye, k), mix(intake.c.z + intake.w * 0.2 + nearD * (1 + 0.1 * (1 - smooth(clamp01(clockT / A.burst)))), farZ, k));
    _look.set(0, mix(intake.c.y, lookY, k), mix(intake.c.z, 0, k));
    // (the mouse only once it's out: the logo and what takes its place stay lined up)
    _pos.x += mouse.sx * S.parallax.x * k;
    _pos.y = Math.max(0.2, _pos.y - mouse.sy * S.parallax.y * k);
    camera.position.copy(_pos);
    camera.lookAt(_look);
  }

  function moveBalls(t, dt) {
    const on = clockT > A.balls && loaded;
    steel.visible = ember.visible = on || warm < 3;
    if (!on) return;
    const w = intake.w;
    if (clockT >= A.burst && !burst) {
      burst = true;
      for (const q of balls) {
        // out from the middle, clear of what's behind them, past you or into the dark
        const a = Math.atan2(q.p.y - intake.c.y, q.p.x - intake.c.x) + (Math.random() - 0.5) * 0.9;
        const s = rand(B.burst);
        q.v.set(Math.cos(a) * s, Math.sin(a) * s * 0.75 + 0.5, (Math.random() - 0.35) * s * 0.8);
      }
    }
    for (let i = 0; i < N; i++) {
      const q = balls[i];
      let scale = 1;
      if (!burst) {
        // in from the dark, round the logo, then onto their places
        const come = smooth(clamp01((clockT - A.balls - q.late * 1.1) / 2.2));
        const set = smooth(clamp01((clockT - A.form - q.set * (A.formed - A.form) * 0.55) / ((A.formed - A.form) * 0.45)));
        const r = mix(q.out, q.ring, come) * w;
        const a = q.a + q.w * (clockT - A.balls) * 1.1;
        const sway = Math.sin(t * 0.9 + q.ph) * 0.06 * w;
        q.p.set(intake.c.x + Math.cos(a) * r, intake.c.y + Math.sin(a) * r * q.flat + sway, intake.c.z + q.z * w * 0.9 + Math.sin(a) * r * 0.45);
        q.p.lerp(q.t, q.big ? set * 0.35 : set);
        scale = come * (q.big ? 1 : mix(1, 0.55, set));
      } else {
        const f = Math.exp(-B.drag * dt);
        q.v.multiplyScalar(f);
        q.p.addScaledVector(q.v, dt);
        // then hanging in the air, drifting, going out one by one
        q.p.y += Math.sin(t * 0.5 + q.ph) * 0.02 * dt;
        if (q.p.y < q.r) q.p.y = q.r;
        scale = 1 - smooth(clamp01((clockT - A.burst - 0.7 - q.late * 2.4) / 1.4)) * (q.big || i >= N - embers ? 0.35 : 1);
        // (none left hanging before the car)
        if (Math.abs(q.p.x) < dims.x * 0.6) scale *= 1 - smooth(clamp01((clockT - A.burst - 0.25) / 0.5));
      }
      o.position.copy(q.p);
      o.scale.setScalar(Math.max(q.r * scale, 1e-5));
      o.updateMatrix();
      if (i < N - embers) steel.setMatrixAt(i, o.matrix);
      else ember.setMatrixAt(i - (N - embers), o.matrix);
    }
    steel.instanceMatrix.needsUpdate = ember.instanceMatrix.needsUpdate = true;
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
      if (!loaded || warm < 3) clockT = Math.min(clockT, A.balls); // (waiting for the car, the logo alone)
    }

    const since = clockT - A.burst;
    placeCamera(dt);
    moveBalls(t, dt);
    if (loaded && warm < 3) warm++;
    car.visible = since >= 0 || warm < 3;

    // the light: the air intake first, at once; then the car's edges, slowly; then its headlights
    const first = since > 0 ? outExpo(clamp01(since / 0.5)) : 0;
    const edges = smooth(clamp01((clockT - A.pull) / 2));
    const breathe = 1 + Math.sin(t * 0.7) * 0.06;
    const lamp = lampsAt(clockT - A.lamps) * (drive ? 1.8 : 1);
    top.intensity = 14 * edges; // (the air intake alone by what it reflects: all else still black)
    rimL.intensity = rimR.intensity = 60 * edges * breathe;
    low.intensity = 5 * edges * breathe;
    front.intensity = S.lamps.intensity * 0.16 * lamp;
    const ballK = smooth(clamp01((clockT - A.balls) / 1.4)) * (1 - smooth(clamp01((since + 0.35) / 0.35)));
    const sweep = clockT * 0.8;
    ballL.position.set(intake.c.x + Math.cos(sweep) * 1.6, intake.c.y + 1.1, intake.c.z + 1.3);
    ballR.position.set(intake.c.x - Math.cos(sweep) * 1.8, intake.c.y - 0.6, intake.c.z - 0.9);
    ballL.intensity = 3.4 * ballK;
    ballR.intensity = 3 * ballK;
    // (the balls' light not on the ground, and none of it on the car)
    for (const q of metal) q.m.envMapIntensity = q.env * (q.first ? first : edges);
    for (const l of lampMats) l.m.emissiveIntensity = l.k * lamp;
    const reach = clamp01((clockT - A.lamps) / T.spread);
    for (const w of words) {
      const u = w.m.material.uniforms;
      w.m.visible = (since > 0 || warm < 3) && !!u.map.value;
      u.uGhost.value = T.ghost * smooth(clamp01((clockT - A.pull - 0.9) / 1.4));
      u.uLit.value = T.lit * Math.min(lamp, 1);
      u.uReach.value = smooth(reach);
      u.uTime.value = t;
    }
    for (const f of flares) {
      f.material.opacity = Math.min(lamp, 1) * 0.38;
      f.scale.setScalar(1.5 + 0.9 * Math.min(lamp, 1.8));
      f.visible = lamp > 0.01;
    }
    for (const m of smoke) {
      const u = m.userData;
      m.position.x = u.x + Math.sin(t * u.v + u.ph) * 1.4;
      m.material.opacity = u.a * edges * (0.75 + 0.25 * Math.sin(t * 0.3 + u.ph));
    }

    if (drive) {
      drive.v += S.drive.accel * dt;
      car.position.z += drive.v * dt;
      wheelAngle += Math.min((drive.v * dt) / wheelR, 0.9);
      for (const w of wheels) w.pivot.quaternion.setFromAxisAngle(w.axis, wheelAngle);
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
    /** On to the end, fast. */
    skip() {
      if (!failed) skipping = true;
    },
    driveAway() {
      if (!drive) drive = { v: 0 };
    },
    dispose() {
      disposed = true;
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
