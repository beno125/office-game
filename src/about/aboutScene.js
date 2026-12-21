/**
 * The about page's 3D scene: the game's car (car-game20.glb) on a dark stage, the camera and the look following the
 * page's scroll (ABOUT_SECTIONS' shots, blended between sections and eased), with a few things of its own: drag to
 * spin the car, the mouse tilts the view, the wheels turn with the scroll, a blueprint / exploded view, the meeting
 * room's rocket launcher, revving, and driving off.
 */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { CAR_ROCKET_LAUNCHER_PARTS } from "../game/carRocketLauncher.js";

export const ABOUT_SCENE = {
  carFile: "office-scene-optimized/car-game20.glb",
  carLength: 4, // the car scaled to this long (world units)
  fov: 34,
  targetHeight: 0.3, // the camera aims this high up the car (× carLength)
  ease: 2.6, // 1/s: how fast the scene follows the scroll
  background: 0x05060a,
  backgroundTint: 0.07, // the accent's share in the background
  exposure: 0.9,
  bloom: { strength: 0.55, radius: 0.5, threshold: 0.92 },
  envIntensity: 0.4, // the room reflections on the car's materials (the game's car is lit for darker rooms)
  pixelRatioMax: 2,
  sideShift: 2.7, // world units across the screen at side ±1
  portraitLift: 0.75, // in portrait the car sits higher (text below it)
  parallax: { az: 7, el: 3.5, ease: 3 }, // degrees at the screen's edges
  drag: { perPx: 0.009, friction: 3.2, idleSway: 0.06 }, // rad per px, 1/s, rad
  wheelSpin: { speed: 9, scroll: 0.0035, max: 30 }, // rad/s at speed 1, rad per px/s of scroll, cap
  flow: 6, // floor / dust streaming speed at speed 1 (units/s)
  wireEdgeAngle: 28, // degrees: the blueprint's edges (between faces at least this sharp)
  wireDarken: 0.88, // how dark the car goes in blueprint
  explodeDist: 0.75, // world units the parts move out at explode 1
  rim: { intensity: 30, distance: 14 },
  lightGlow: { front: 0xfff1d6, rear: 0xff2034, bar: 0xffffff, exhaust: 0xff7a2a, intensity: 3.2 },
  rev: { rise: 0.25, fall: 0.6, shake: 0.018, pitch: 0.035, exhaust: 5 }, // s, s, units, rad, extra glow
  drive: { accel: 26, sec: 1.15 }, // units/s², s before it's done
  dust: { count: 420, box: [22, 7, 22], size: 1.6 }, // size in px (not by distance: one near the camera filled the screen)
};

const WHEELS = [
  ["wheelFl", "wheelCoverFl"],
  ["wheelFr", "wheelCoverFr"],
  ["wheelRl", "wheelCoverRl"],
  ["wheelRr", "wheelCoverRr"],
];
const LIGHT_PARTS = {
  frontLights: "front",
  lightBar1: "bar",
  rearLights: "rear",
  mainRearBrakeLights: "rear",
  egzozLightLeft: "exhaust",
  egzozLightRight: "exhaust",
};
/** The model's physics colliders (hidden in the game too). */
const COLLIDER_NAME = /^canon-/;
const SHOT_KEYS = ["az", "el", "dist", "side", "lights", "speed", "wire", "explode", "rocket"];

const smooth = (t) => t * t * (3 - 2 * t);
const damp = (k, dt) => 1 - Math.exp(-k * dt);

function makeFloorMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uAccent: { value: new THREE.Color() },
      uFlow: { value: 0 },
    },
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

function makeDust() {
  const D = ABOUT_SCENE.dust;
  const pos = new Float32Array(D.count * 3);
  for (let i = 0; i < D.count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * D.box[0];
    pos[i * 3 + 1] = Math.random() * D.box[1];
    pos[i * 3 + 2] = (Math.random() - 0.5) * D.box[2];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size: D.size * Math.min(window.devicePixelRatio || 1, ABOUT_SCENE.pixelRatioMax),
    sizeAttenuation: false,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return new THREE.Points(geo, mat);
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

export function createAboutScene({ canvas, sections, onReady }) {
  const S = ABOUT_SCENE;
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

  const camera = new THREE.PerspectiveCamera(S.fov, 1, 0.1, 200);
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
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);
  const shadowTex = makeContactShadowTexture();
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(S.carLength * 0.75, S.carLength * 1.15),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.004;
  scene.add(shadow);
  const dust = makeDust();
  scene.add(dust);

  // the car: carRoot (spun, shaken, driven) > fix (the model turned to face +Z, scaled, centred) > the model
  const carRoot = new THREE.Group();
  scene.add(carRoot);
  let car = null; // { wheels, lightMats, solidMats, wireMat, parts, rocketPivot }

  const target = {}; // the scroll's blended shot
  const cur = {}; // eased toward it
  for (const k of SHOT_KEYS) target[k] = cur[k] = sections[0].shot[k];
  const targetAccent = new THREE.Color(sections[0].shot.accent);
  const curAccent = targetAccent.clone();
  const shotAccents = sections.map((s) => new THREE.Color(s.shot.accent));
  let accentOverride = null; // THREE.Color while a stack card is hovered
  let progress = 0;
  let scrollVel = 0;
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const spin = { yaw: 0, vel: 0, dragging: false, lastX: 0 };
  let revHeld = false;
  let rev = 0;
  let wheelAngle = 0;
  let flow = 0;
  let drive = null; // { t, v, z, done }
  let width = 1;
  let height = 1;
  let disposed = false;
  let raf = 0;
  const clock = new THREE.Clock();

  new GLTFLoader().load(`${import.meta.env.BASE_URL}${S.carFile}`, (gltf) => {
    if (disposed) return;
    const model = gltf.scene;
    const fix = new THREE.Group();
    fix.add(model);
    carRoot.add(fix);

    // the physics colliders (canon-body, canon-fl ..: the game hides them) out of the model
    const colliders = [];
    model.traverse((o) => {
      if (COLLIDER_NAME.test(o.name)) colliders.push(o);
    });
    colliders.forEach((o) => o.parent?.remove(o));

    const rocketNames = new Set(CAR_ROCKET_LAUNCHER_PARTS);
    const rocketNodes = [];
    model.traverse((o) => {
      if (rocketNames.has(o.name)) rocketNodes.push(o);
    });
    const rocketScales = rocketNodes.map((o) => o.scale.clone());
    rocketNodes.forEach((o) => o.scale.setScalar(1e-4)); // out of the measuring

    // face +Z (front lights ahead of the rear ones), then scale and stand it on the floor at the centre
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
    fix.updateMatrixWorld(true);
    rocketNodes.forEach((o, i) => o.scale.copy(rocketScales[i]));
    fix.updateMatrixWorld(true);

    // the wheels (with their covers) each under a pivot at its centre, turning about the car's sideways axis
    const wheels = [];
    for (const names of WHEELS) {
      const nodes = names.map((n) => model.getObjectByName(n)).filter(Boolean);
      if (!nodes.length || nodes.some((n) => n.parent !== nodes[0].parent)) continue;
      const center = new THREE.Box3().setFromObject(nodes[0]).getCenter(new THREE.Vector3());
      const pivot = pivotAround(nodes, center);
      const axis = new THREE.Vector3(1, 0, 0)
        .transformDirection(new THREE.Matrix4().copy(pivot.parent.matrixWorld).invert())
        .normalize();
      wheels.push({ pivot, axis });
    }

    // the rocket launcher under one pivot at its base, scaled in and out
    let rocketPivot = null;
    if (rocketNodes.length && rocketNodes.every((n) => n.parent === rocketNodes[0].parent)) {
      const rb = new THREE.Box3();
      rocketNodes.forEach((n) => rb.expandByObject(n));
      const base = rb.getCenter(new THREE.Vector3());
      base.y = rb.min.y;
      rocketPivot = pivotAround(rocketNodes, base);
      rocketPivot.scale.setScalar(1e-4);
    } else rocketNodes.forEach((n) => (n.visible = false));

    // materials: the lights (own copies, glowing), the rest (darkened in blueprint); the blueprint's edges
    const wireMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
    const lightMats = [];
    const solidMats = new Map();
    model.traverse((o) => {
      if (!o.isMesh) return;
      let lightKind = null;
      for (let p = o; p && p !== model; p = p.parent) if (LIGHT_PARTS[p.name]) lightKind = LIGHT_PARTS[p.name];
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const own = mats.map((m) => {
        if (lightKind) {
          const lm = m.clone();
          lm.envMapIntensity = S.envIntensity;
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

    // the exploded view: each part out from the car's centre (wheels sideways, the rest out and up)
    let partsParent = model;
    while (partsParent.children.length === 1 && partsParent.children[0].children.length) partsParent = partsParent.children[0];
    fix.updateMatrixWorld(true);
    const carCenter = new THREE.Box3().setFromObject(fix).getCenter(new THREE.Vector3());
    const parts = partsParent.children.map((p) => {
      const pc = new THREE.Box3().setFromObject(p).getCenter(new THREE.Vector3());
      const dir = pc.clone().sub(carCenter);
      dir.y = dir.y * 0.6 + 0.35;
      if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
      dir.normalize().multiplyScalar(S.explodeDist);
      const a = partsParent.worldToLocal(pc.clone());
      const b = partsParent.worldToLocal(pc.clone().add(dir));
      return { node: p, base: p.position.clone(), offset: b.sub(a) };
    });

    car = { wheels, lightMats, solidMats, wireMat, parts, rocketPivot, exhaust: lightMats.filter((l) => l.kind === "exhaust") };
    onReady?.();
  });

  function resize() {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    bloom.resolution.set(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  /** The blended shot at scroll position `p` (section index + the way to the next). */
  function blendShot(p) {
    const i = Math.max(0, Math.min(sections.length - 1, Math.floor(p)));
    const j = Math.min(sections.length - 1, i + 1);
    const t = smooth(Math.min(Math.max(p - i, 0), 1));
    const a = sections[i].shot;
    const b = sections[j].shot;
    for (const k of SHOT_KEYS) target[k] = a[k] + (b[k] - a[k]) * t;
    targetAccent.copy(shotAccents[i]).lerp(shotAccents[j], t);
  }

  const camPos = new THREE.Vector3();
  const camTarget = new THREE.Vector3();
  const right = new THREE.Vector3();
  const tmpColor = new THREE.Color();

  function frame() {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(clock.getDelta(), 0.05);
    const time = clock.elapsedTime;

    blendShot(progress);
    const e = damp(S.ease, dt);
    for (const k of SHOT_KEYS) cur[k] += (target[k] - cur[k]) * e;
    curAccent.lerp(accentOverride || targetAccent, e);
    scrollVel *= Math.exp(-4 * dt);

    // the scene's colour
    rimL.color.copy(curAccent);
    rimR.color.copy(curAccent);
    floorMat.uniforms.uAccent.value.copy(curAccent);
    dust.material.color.copy(curAccent);
    scene.background.copy(bgBase).lerp(curAccent, S.backgroundTint);

    // floor and dust streaming by, the wheels turning
    const driving = drive ? drive.v : 0;
    const speed = cur.speed * S.flow + driving * 0.5;
    flow += speed * dt;
    floorMat.uniforms.uFlow.value = flow;
    const dp = dust.geometry.attributes.position;
    const half = S.dust.box[2] / 2;
    for (let i = 0; i < dp.count; i++) {
      let z = dp.getZ(i) - (speed + 0.15) * dt;
      if (z < -half) z += S.dust.box[2];
      dp.setZ(i, z);
      dp.setY(i, dp.getY(i) + Math.sin(time * 0.6 + i) * 0.0015);
    }
    dp.needsUpdate = true;

    // mouse tilt, drag spin (with inertia) and an idle sway
    mouse.sx += (mouse.x - mouse.sx) * damp(S.parallax.ease, dt);
    mouse.sy += (mouse.y - mouse.sy) * damp(S.parallax.ease, dt);
    if (!spin.dragging) {
      spin.yaw += spin.vel * dt;
      spin.vel *= Math.exp(-S.drag.friction * dt);
      spin.yaw *= Math.exp(-0.35 * dt); // drifts back to the shot
    }

    // revving
    rev += ((revHeld ? 1 : 0) - rev) * damp(1 / (revHeld ? S.rev.rise : S.rev.fall), dt);

    if (car) {
      const spinRate = Math.min(cur.speed * S.wheelSpin.speed + Math.abs(scrollVel) * S.wheelSpin.scroll + driving * 3 + rev * 6, S.wheelSpin.max);
      wheelAngle += spinRate * dt;
      for (const w of car.wheels) w.pivot.quaternion.setFromAxisAngle(w.axis, wheelAngle);

      const lights = Math.max(cur.lights, drive ? 1 : 0);
      for (const l of car.lightMats) {
        l.mat.emissiveIntensity = S.lightGlow.intensity * lights + (l.kind === "exhaust" ? rev * S.rev.exhaust : 0);
      }
      const dark = cur.wire * S.wireDarken;
      for (const [m, base] of car.solidMats) {
        if (base.color) m.color.copy(base.color).lerp(tmpColor.set(0x05070c), dark);
        m.envMapIntensity = base.env * (1 - dark * 0.8);
      }
      car.wireMat.opacity = cur.wire * 0.9;
      car.wireMat.color.copy(curAccent).lerp(tmpColor.set(0xffffff), 0.25);
      for (const p of car.parts) p.node.position.copy(p.base).addScaledVector(p.offset, smooth(Math.min(Math.max(cur.explode, 0), 1)));
      if (car.rocketPivot) car.rocketPivot.scale.setScalar(Math.max(1e-4, smooth(Math.min(Math.max(cur.rocket, 0), 1))));
    }

    carRoot.rotation.y = spin.yaw + Math.sin(time * 0.35) * S.drag.idleSway;
    carRoot.rotation.x = -rev * S.rev.pitch;
    carRoot.position.x = (Math.sin(time * 61) + Math.sin(time * 37)) * 0.5 * rev * S.rev.shake;
    carRoot.position.y = Math.abs(Math.sin(time * 53)) * rev * S.rev.shake;
    if (drive) {
      drive.t += dt;
      drive.v += S.drive.accel * dt;
      drive.z += drive.v * dt;
      if (drive.t >= S.drive.sec && !drive.done) {
        drive.done = true;
        drive.cb?.();
      }
    }
    carRoot.position.z = drive ? drive.z : 0;
    shadow.position.set(carRoot.position.x, 0.004, carRoot.position.z);
    shadow.rotation.z = carRoot.rotation.y;

    // the camera: around the car's centre, pushed back in portrait, the car moved to its side of the screen
    const portrait = camera.aspect < 1;
    const distScale = portrait ? 1 + (1 - camera.aspect) * 1.25 : 1;
    const az = THREE.MathUtils.degToRad(cur.az + mouse.sx * S.parallax.az);
    const el = THREE.MathUtils.degToRad(Math.max(1, cur.el - mouse.sy * S.parallax.el));
    const dist = cur.dist * S.carLength * distScale;
    camTarget.set(0, S.carLength * S.targetHeight, 0);
    camPos.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).multiplyScalar(dist).add(camTarget);
    right.set(Math.cos(az), 0, -Math.sin(az));
    const side = portrait ? 0 : cur.side;
    camTarget.addScaledVector(right, -side * S.sideShift);
    camPos.addScaledVector(right, -side * S.sideShift);
    if (portrait) {
      camTarget.y -= S.portraitLift;
      camPos.y -= S.portraitLift;
    }
    camera.position.copy(camPos);
    camera.lookAt(camTarget);

    composer.render();
  }

  function onPointerMove(ev) {
    mouse.x = (ev.clientX / window.innerWidth) * 2 - 1;
    mouse.y = (ev.clientY / window.innerHeight) * 2 - 1;
    if (spin.dragging) {
      const dx = ev.clientX - spin.lastX;
      spin.lastX = ev.clientX;
      spin.yaw += dx * S.drag.perPx;
      spin.vel = dx * S.drag.perPx * 60;
    }
  }
  function onPointerUp() {
    spin.dragging = false;
  }
  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
  window.addEventListener("resize", resize);
  resize();
  frame();

  return {
    /** Scroll position as a section index plus the way to the next; `vel` in px/s. */
    setScroll(p, vel = 0) {
      progress = p;
      scrollVel = vel;
    },
    /** The worlds section's world: its colour and (the meeting room) the rocket launcher. */
    setWorld(sectionIndex, world) {
      const shot = sections[sectionIndex].shot;
      shot.accent = world.accent;
      shot.rocket = world.rocket ? 1 : 0;
      shotAccents[sectionIndex].set(world.accent);
    },
    /** A colour held over the scroll's (a hovered stack card), or null. */
    setAccentOverride(hex) {
      accentOverride = hex == null ? null : new THREE.Color(hex);
    },
    /** Start spinning the car by dragging from screen x `x` (a mouse press). */
    startDrag(x) {
      spin.dragging = true;
      spin.lastX = x;
      spin.vel = 0;
    },
    setRev(held) {
      revHeld = held;
    },
    /** The car drives off ahead; `cb` once it's gone. */
    driveAway(cb) {
      if (!drive) drive = { t: 0, v: 0, z: 0, done: false, cb };
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("resize", resize);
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
