/**
 * The about page's 3D scene: the game's car (car-game20.glb) at the centre, the camera, the look and the set round
 * it following the page's scroll (ABOUT_SECTIONS' shots and stages, blended between sections and eased): each
 * section its own track and particles (aboutStages.js), the worlds section its worlds' props (aboutWorldProps.js:
 * the office's hand, duck and musa, the kitchen's cup pyramid the car drives through) and, in the meeting room, the
 * car firing its rockets at targets ahead with the game's own flight and blasts (meetingRoomRockets.js). Also the
 * mouse tilting the view, the wheels turning, a blueprint / exploded view, the roof's orange light bar, and driving
 * off at the end.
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
import { createAboutStages } from "./aboutStages.js";
import { createAboutWorldProps } from "./aboutWorldProps.js";

export const ABOUT_SCENE = {
  carFile: "office-scene-optimized/car-game20.glb",
  carLength: 4, // the car scaled to this long (world units)
  fov: 34,
  targetHeight: 0.3, // the camera aims this high up the car (× carLength)
  ease: 2.6, // 1/s: how fast the scene follows the scroll
  stageReach: 0.7, // a section's set is on within this much scroll of it (sections)
  worldEase: 3, // 1/s: the worlds' sets swapping
  follow: 0.7, // the camera follows the car this much along its runs (the kitchen's)
  background: 0x05060a,
  backgroundTint: 0.07, // the accent's share in the background
  exposure: 0.9,
  bloom: { strength: 0.55, radius: 0.5, threshold: 0.92 },
  envIntensity: 0.4, // the room reflections on the car's materials
  pixelRatioMax: 2,
  sideShift: 2.7, // world units across the screen at side ±1
  portraitLift: 0.75, // in portrait the car sits higher (text below it)
  parallax: { az: 7, el: 3.5, ease: 3 }, // degrees at the screen's edges
  idleSway: 0.06, // rad: the car turning a little to and fro
  wheelSpin: { speed: 9, scroll: 0.0035, max: 30 }, // rad/s at speed 1, rad per px/s of scroll, cap
  flow: 6, // the track streaming by at speed 1 (units/s)
  wireEdgeAngle: 28, // degrees: the blueprint's edges (between faces at least this sharp)
  wireDarken: 0.88, // how dark the car goes in blueprint
  explodeDist: 0.75, // world units the parts move out at explode 1
  rim: { intensity: 30, distance: 14 },
  lightGlow: { front: 0xfff1d6, rear: 0xff2034, roof: 0xff7a14, exhaust: 0xff7a2a, intensity: 3.2, roofIntensity: 5 },
  roofBar: { perSide: 2, spacing: 1.6 }, // the game's roof light bar: the model's one + this many each side, × its size apart
  drive: { accel: 26, sec: 1.15 }, // units/s², s before it's done
  rockets: { fireEvery: [1.6, 2.6], firstShot: [0.5, 0.9], range: [1.5, 8] }, // s, s, car lengths
  shake: { blast: 0.18, decay: 5 }, // camera shake per blast (units), 1/s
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
/** The model's physics colliders (hidden in the game too). */
const COLLIDER_NAME = /^canon-/;
const SHOT_KEYS = ["az", "el", "dist", "side", "lights", "speed", "wire", "explode", "rocket", "dust", "sparks", "streaks"];
const WORLD_SETS = ["office", "kitchen", "meeting"];

const smooth = (t) => t * t * (3 - 2 * t);
const damp = (k, dt) => 1 - Math.exp(-k * dt);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

function makeFloorMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uAccent: { value: new THREE.Color() }, uFlow: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vXZ;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vXZ = w.xz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uAccent;
      uniform float uFlow;
      varying vec2 vXZ;
      float grid(vec2 p, float cell, float width) {
        vec2 g = abs(fract(p / cell - 0.5) - 0.5) / fwidth(p / cell);
        return 1.0 - min(min(g.x, g.y) / width, 1.0);
      }
      void main() {
        float r = length(vXZ);
        vec2 p = vXZ + vec2(0.0, uFlow);
        float lines = grid(p, 1.0, 1.0) * 0.55 + grid(p, 5.0, 1.4) * 0.45;
        float fade = smoothstep(13.0, 1.5, r);
        float glow = exp(-r * r / 9.0);
        vec3 col = uAccent * (lines * 0.38 * fade + glow * 0.22);
        float a = clamp(lines * 0.6 * fade + glow * 0.55, 0.0, 1.0);
        gl_FragColor = vec4(col, a);
      }`,
  });
}

function makeContactShadowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, "rgba(0,0,0,0.85)");
  grad.addColorStop(0.55, "rgba(0,0,0,0.45)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Put `nodes` (siblings) under a new group at `centerWorld`, without moving them; returns the group. */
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

/** The game's roof light bar: the model's light (with its body) and copies each side along the car's width. */
function buildRoofBar(model, fixScale, R) {
  const body = model.getObjectByName("lightBarBody1");
  const light = model.getObjectByName("lightBar1");
  if (!body || !light || body.parent !== light.parent) return;
  const parent = body.parent;
  const box = new THREE.Box3().setFromObject(body).expandByObject(light);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const group = pivotAround([body, light], center);
  const spacing = (Math.max(size.x, size.z) / fixScale) * R.spacing;
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 1; i <= R.perSide; i++) {
      const c = group.clone(true);
      c.position.x += side * i * spacing;
      parent.add(c);
    }
  }
}

export function createAboutScene({ canvas, sections, worlds, onReady }) {
  const S = ABOUT_SCENE;
  const base = import.meta.env.BASE_URL;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, S.pixelRatioMax));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = S.exposure;

  const scene = new THREE.Scene();
  const bgBase = new THREE.Color(S.background);
  scene.background = bgBase.clone();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(S.fov, 1, 0.1, 300);
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), S.bloom.strength, S.bloom.radius, S.bloom.threshold);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  scene.add(new THREE.HemisphereLight(0xbfd4ff, 0x0a0710, 0.35));
  const key = new THREE.DirectionalLight(0xffffff, 1.1);
  key.position.set(3, 7, 5);
  scene.add(key);
  const rimL = new THREE.PointLight(0xffffff, S.rim.intensity, S.rim.distance, 2);
  const rimR = rimL.clone();
  rimL.position.set(-4.5, 2.6, -3.5);
  rimR.position.set(4.5, 2.2, -3);
  scene.add(rimL, rimR);

  const floorMat = makeFloorMaterial();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const shadowTex = makeContactShadowTexture();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(S.carLength * 0.75, S.carLength * 1.15),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.01;
  scene.add(shadow);

  const loader = new GLTFLoader();
  const stages = createAboutStages(THREE, scene);
  const worldProps = createAboutWorldProps({ THREE, scene, loader, renderer, base });

  // the car: carRoot (driven) > fix (the model turned to face +Z, scaled, centred) > the model
  const carRoot = new THREE.Group();
  scene.add(carRoot);
  let car = null; // { wheels, lightMats, solidMats, wireMat, parts, launcher }
  const carCtx = { car: carRoot }; // the rockets module's handle on our car

  // the scroll's blended shot, eased; the worlds section's shot follows the world on screen
  const shots = sections.map((s) => ({ ...s.shot }));
  const worldsIndex = sections.findIndex((s) => s.stage === "worlds");
  let world = 0;
  const worldBlend = WORLD_SETS.map((_, i) => (i === 0 ? 1 : 0));
  const target = {};
  const cur = {};
  for (const k of SHOT_KEYS) target[k] = cur[k] = shots[0][k];
  const targetAccent = new THREE.Color(shots[0].accent);
  const curAccent = targetAccent.clone();
  const shotAccents = shots.map((s) => new THREE.Color(s.accent));
  let accentOverride = null;
  let progress = 0;
  let scrollVel = 0;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  let wheelAngle = 0;
  let flow = 0;
  let shake = 0;
  let drive = null; // { t, v, z, done, cb }
  let disposed = false;
  let raf = 0;
  const clock = new THREE.Clock();

  function applyWorld(i) {
    world = i;
    if (worldsIndex < 0) return;
    Object.assign(shots[worldsIndex], worlds[i].shot);
    shots[worldsIndex].accent = worlds[i].accent;
    shotAccents[worldsIndex].set(worlds[i].accent);
  }
  applyWorld(0);

  // the meeting room's rockets, fired by our car (as a rival's gunner would) at the targets ahead
  const R = S.rockets;
  const meetingOn = () => worldsIndex >= 0 && Math.abs(progress - worldsIndex) < 0.25 && world === 2 && cur.rocket > 0.8;
  const targetCtxs = [{}, {}, {}];
  const rockets = createMeetingRoomRockets({
    THREE,
    scene,
    canvas,
    getCamera: () => camera,
    settings: { ...MR_ROCKETS, aiFireEvery: R.fireEvery, aiFirstShot: R.firstShot, aiRange: R.range },
    isActive: () => false, // no aiming with the mouse here
    getCarLength: () => S.carLength,
    getTable: () => ({ mesh: floor, y: 0, cx: carRoot.position.x, cz: carRoot.position.z + 10, hx: 30, hz: 30 }),
    getObstacles: () => [],
    hitCars: () => null,
    getRivals: () => worldProps.targets().map((p, i) => ({ ctx: targetCtxs[i], x: p.x, z: p.z })),
    canFire: () => meetingOn(),
    onBlast: () => {
      shake = Math.min(shake + S.shake.blast, S.shake.blast * 2);
    },
  });

  loader.load(`${base}${S.carFile}`, (gltf) => {
    if (disposed) return;
    const model = gltf.scene;
    const fix = new THREE.Group();
    fix.add(model);
    carRoot.add(fix);

    const colliders = [];
    model.traverse((o) => {
      if (COLLIDER_NAME.test(o.name)) colliders.push(o);
    });
    colliders.forEach((o) => o.parent?.remove(o));

    // measure without the launcher: face +Z, scale, stand on the floor at the centre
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
      const d = new THREE.Box3().setFromObject(front).getCenter(new THREE.Vector3())
        .sub(new THREE.Box3().setFromObject(rear).getCenter(new THREE.Vector3()));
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
    launcherNodes.forEach((o, i) => o.scale.copy(launcherScales[i]));
    fix.updateMatrixWorld(true);

    buildRoofBar(model, fix.scale.x, S.roofBar);
    fix.updateMatrixWorld(true);

    // the wheels (with their covers) each under a pivot at its centre, turning about the car's sideways axis
    const wheels = [];
    for (const names of WHEELS) {
      const nodes = names.map((n) => model.getObjectByName(n)).filter(Boolean);
      if (!nodes.length || nodes.some((n) => n.parent !== nodes[0].parent)) continue;
      const center = new THREE.Box3().setFromObject(nodes[0]).getCenter(new THREE.Vector3());
      const pivot = pivotAround(nodes, center);
      const axis = new THREE.Vector3(1, 0, 0).transformDirection(new THREE.Matrix4().copy(pivot.parent.matrixWorld).invert()).normalize();
      wheels.push({ pivot, axis });
    }

    // materials: the lights (own copies, glowing), the rest (darkened in blueprint); the blueprint's edges
    const wireMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const lightMats = [];
    const solidMats = new Map();
    model.traverse((o) => {
      if (!o.isMesh || launcherNames.has(o.name)) return;
      const lightKind = LIGHT_PARTS[o.name] || null;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const own = mats.map((m) => {
        if (lightKind) {
          const lm = m.clone();
          lm.envMapIntensity = S.envIntensity;
          lm.color = new THREE.Color(lightKind === "roof" ? S.lightGlow.roof : m.color);
          lm.emissive = new THREE.Color(S.lightGlow[lightKind]);
          lm.emissiveIntensity = 0;
          lightMats.push({ mat: lm, kind: lightKind });
          return lm;
        }
        if (!solidMats.has(m)) solidMats.set(m, { color: m.color ? m.color.clone() : null, env: S.envIntensity });
        return m;
      });
      o.material = Array.isArray(o.material) ? own : own[0];
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, S.wireEdgeAngle), wireMat);
      edges.raycast = () => {};
      o.add(edges);
    });

    // the launcher: the meeting room's own (its materials, turret and rockets)
    let launcher = null;
    if (rockets.attachLauncher(model, carCtx, false)) {
      launcher = [...CAR_ROCKET_LAUNCHER.staticParts.map((n) => model.getObjectByName(n)), model.getObjectByName("rocketLauncherTurret")].filter(Boolean);
    } else launcherNodes.forEach((n) => (n.visible = false));

    // the exploded view: each part out from the car's centre (wheels sideways, the rest out and up)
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

    car = { wheels, lightMats, solidMats, wireMat, parts, launcher };
    onReady?.();
  });

  function resize() {
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloom.resolution.set(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  /** The blended shot at scroll position `p` (section index + the way to the next). */
  function blendShot(p) {
    const i = Math.max(0, Math.min(shots.length - 1, Math.floor(p)));
    const j = Math.min(shots.length - 1, i + 1);
    const t = smooth(clamp01(p - i));
    for (const k of SHOT_KEYS) target[k] = shots[i][k] + (shots[j][k] - shots[i][k]) * t;
    targetAccent.copy(shotAccents[i]).lerp(shotAccents[j], t);
  }

  /** Each stage's weight: 1 at its section, down to 0 `stageReach` away. */
  const stageWeights = {};
  function weighStages(p) {
    for (const k of Object.keys(stageWeights)) stageWeights[k] = 0;
    sections.forEach((s, i) => {
      const w = smooth(clamp01(1 - Math.abs(p - i) / S.stageReach));
      stageWeights[s.stage] = Math.max(stageWeights[s.stage] || 0, w);
    });
  }

  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const right = new THREE.Vector3();
  const tmpColor = new THREE.Color();
  const worldWeights = {};

  function frame() {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    blendShot(progress);
    weighStages(progress);
    const e = damp(S.ease, dt);
    for (const k of SHOT_KEYS) cur[k] += (target[k] - cur[k]) * e;
    curAccent.lerp(accentOverride || targetAccent, e);
    scrollVel *= Math.exp(-4 * dt);
    shake *= Math.exp(-S.shake.decay * dt);

    rimL.color.copy(curAccent);
    rimR.color.copy(curAccent);
    floorMat.uniforms.uAccent.value.copy(curAccent);
    scene.background.copy(bgBase).lerp(curAccent, S.backgroundTint);

    const driving = drive ? drive.v : 0;
    const speed = cur.speed * S.flow + driving * 0.5;
    flow += speed * dt;
    floorMat.uniforms.uFlow.value = flow;

    // the sets
    stages.update(stageWeights, { dust: cur.dust, sparks: cur.sparks, streaks: cur.streaks, speed: cur.speed }, curAccent, dt, time, flow);
    const ws = stageWeights.worlds || 0;
    WORLD_SETS.forEach((name, i) => {
      worldBlend[i] += ((i === world ? 1 : 0) - worldBlend[i]) * damp(S.worldEase, dt);
      worldWeights[name] = ws * smooth(worldBlend[i]);
    });
    worldProps.update(worldWeights, dt, time, curAccent);
    rockets.update(dt);

    mouse.sx += (mouse.x - mouse.sx) * damp(S.parallax.ease, dt);
    mouse.sy += (mouse.y - mouse.sy) * damp(S.parallax.ease, dt);

    if (car) {
      const run = worldProps.carDriving() ? 14 : 0;
      const spinRate = Math.min(cur.speed * S.wheelSpin.speed + Math.abs(scrollVel) * S.wheelSpin.scroll + driving * 3 + run, S.wheelSpin.max);
      wheelAngle += spinRate * dt;
      for (const w of car.wheels) w.pivot.quaternion.setFromAxisAngle(w.axis, wheelAngle);
      const lights = Math.max(cur.lights, drive ? 1 : 0);
      for (const l of car.lightMats) {
        l.mat.emissiveIntensity = (l.kind === "roof" ? S.lightGlow.roofIntensity : S.lightGlow.intensity) * lights;
      }
      const dark = cur.wire * S.wireDarken;
      for (const [m, b] of car.solidMats) {
        if (b.color) m.color.copy(b.color).lerp(tmpColor.set(0x05070c), dark);
        m.envMapIntensity = b.env * (1 - dark * 0.8);
      }
      car.wireMat.opacity = cur.wire * 0.9;
      car.wireMat.color.copy(curAccent).lerp(tmpColor.set(0xffffff), 0.25);
      const ex = smooth(clamp01(cur.explode));
      for (const p of car.parts) p.node.position.copy(p.base).addScaledVector(p.offset, ex);
      if (car.launcher) {
        const on = cur.rocket > 0.5 || meetingOn();
        for (const n of car.launcher) n.visible = on;
      }
    }

    const sway = worldProps.carDriving() ? 0 : Math.sin(time * 0.35) * S.idleSway;
    carRoot.rotation.y = sway;
    if (drive) {
      drive.t += dt;
      drive.v += S.drive.accel * dt;
      drive.z += drive.v * dt;
      if (drive.t >= S.drive.sec && !drive.done) {
        drive.done = true;
        drive.cb?.();
      }
    }
    carRoot.position.z = worldProps.carZ() + (drive ? drive.z : 0);
    shadow.position.set(carRoot.position.x, 0.01, carRoot.position.z);
    shadow.rotation.z = carRoot.rotation.y;

    // the camera: round the car, pushed back in portrait, the car moved to its side of the screen
    const portrait = camera.aspect < 1;
    const distScale = portrait ? 1 + (1 - camera.aspect) * 1.25 : 1;
    const az = THREE.MathUtils.degToRad(cur.az + mouse.sx * S.parallax.az);
    const el = THREE.MathUtils.degToRad(Math.max(1, cur.el - mouse.sy * S.parallax.el));
    const dist = cur.dist * S.carLength * distScale;
    const followZ = worldProps.carZ() * S.follow;
    camTarget.set(0, S.carLength * S.targetHeight, followZ);
    camPos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(camTarget);
    right.set(Math.cos(az), 0, -Math.sin(az));
    const side = portrait ? 0 : cur.side;
    camTarget.addScaledVector(right, -side * S.sideShift);
    camPos.addScaledVector(right, -side * S.sideShift);
    if (portrait) {
      camTarget.y -= S.portraitLift;
      camPos.y -= S.portraitLift;
    }
    if (shake > 1e-3) {
      camPos.x += (Math.random() - 0.5) * shake;
      camPos.y += (Math.random() - 0.5) * shake;
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    composer.render();
  }

  function onPointerMove(ev) {
    mouse.x = (ev.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (ev.clientY / window.innerHeight) * 2 - 1;
  }
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("resize", resize);
  resize();
  frame();

  return {
    /** Scroll position as a section index plus the way to the next; `vel` in px/s. */
    setScroll(p, vel = 0) {
      progress = p;
      scrollVel = vel;
    },
    /** The worlds section's world on screen (ABOUT_WORLDS index). */
    setWorld(i) {
      applyWorld(i);
    },
    /** A colour held over the scroll's (a hovered stack card), or null. */
    setAccentOverride(hex) {
      accentOverride = hex == null ? null : new THREE.Color(hex);
    },
    /** The car drives off ahead; `cb` once it's gone. */
    driveAway(cb) {
      if (!drive) drive = { t: 0, v: 0, z: 0, done: false, cb };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("resize", resize);
      rockets.dispose();
      scene.traverse((o) => {
        o.geometry?.dispose?.();
        const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        mats.forEach((m) => m.dispose?.());
      });
      shadowTex.dispose();
      envTex.dispose();
      pmrem.dispose();
      composer.dispose?.();
      renderer.dispose();
    },
  };
}
