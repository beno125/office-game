import * as THREE from "three";
import * as CANNON from "cannon-es";

/**
 * The entry page's third screen (homeScene.js): the car driven right on the page (the arrows / W A S D, Space to brake;
 * on touch: a drag from the car, as in the game), and the name standing before it in big solid letters, to be knocked
 * down. They stand up again a while after. Only here: none of the game's own driving is touched.
 */
export const HOME_DRIVE = {
  accel: 15, // units/s²
  brake: 30,
  drag: 0.9, // 1/s, rolling free
  max: 13, // units/s
  reverse: 6,
  turn: 2.3, // rad/s, at full lock …
  turnFrom: 5, // … from this speed (units/s), less below it
  steerEase: 7, // 1/s
  lean: 0.05, // rad into a turn at full speed
  range: 21, // units from the middle: held back beyond it
  hit: 0.94, // its speed × this at each letter hit
  back: 4, // 1/s: home again as the screen's left
  touch: { near: 95, full: 85, dead: 14 }, // px: a touch this near the car drives it, at full from this far; nearer than `dead`: brakes
  // the name: OFFICE on top of GAME, as wide as each other
  wall: { z: 9, height: 1.75, gap: 0.13, depth: 0.42, color: 0xe6e1d8, stroke: 0.23, again: 9, clear: 5.5, rise: 0.7 }, // letters' height (units), the rest × it; `again`: s after the first hit, once the car's this far off
  gravity: 16,
};

const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const smooth = (t) => t * t * (3 - 2 * t);
const damp = (k, dt) => 1 - Math.exp(-k * dt);

/** A letter's shapes, 1 high, and its width: bold and geometric (as the page's font). */
function letterShapes(ch, s) {
  const poly = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  const rect = (x, y, w, h) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]);
  const arc = (from, to) => {
    const p = new THREE.Shape();
    const a = THREE.MathUtils.degToRad(from);
    const b = THREE.MathUtils.degToRad(to);
    p.absarc(0.5, 0.5, 0.5, a, b, false);
    p.absarc(0.5, 0.5, 0.5 - s, b, a, true);
    p.closePath();
    return p;
  };
  switch (ch) {
    case "O": {
      const p = new THREE.Shape();
      p.absarc(0.5, 0.5, 0.5, 0, Math.PI * 2, false);
      const hole = new THREE.Path();
      hole.absarc(0.5, 0.5, 0.5 - s, 0, Math.PI * 2, true);
      p.holes.push(hole);
      return { w: 1, shapes: [p] };
    }
    case "C":
      return { w: 0.93, shapes: [arc(44, 316)] };
    case "G":
      return { w: 1, shapes: [arc(44, 360), rect(0.54, 0.36, 0.45, 0.2)] };
    case "I":
      return { w: s, shapes: [rect(0, 0, s, 1)] };
    case "F":
      return { w: 0.68, shapes: [poly([[0, 0], [s, 0], [s, 0.36], [0.62, 0.36], [0.62, 0.56], [s, 0.56], [s, 0.8], [0.68, 0.8], [0.68, 1], [0, 1]])] };
    case "E":
      return { w: 0.7, shapes: [poly([[0, 0], [0.7, 0], [0.7, 0.2], [s, 0.2], [s, 0.405], [0.64, 0.405], [0.64, 0.595], [s, 0.595], [s, 0.8], [0.7, 0.8], [0.7, 1], [0, 1]])] };
    case "A": {
      const p = poly([[0, 0], [0.25, 0], [0.32, 0.19], [0.74, 0.19], [0.81, 0], [1.06, 0], [0.65, 1], [0.41, 1]]);
      p.holes.push(new THREE.Path([[0.395, 0.38], [0.53, 0.73], [0.665, 0.38]].map(([x, y]) => new THREE.Vector2(x, y))));
      return { w: 1.06, shapes: [p] };
    }
    default: // M
      return { w: 1.18, shapes: [poly([[0, 0], [s, 0], [s, 0.62], [0.52, 0.16], [0.66, 0.16], [1.18 - s, 0.62], [1.18 - s, 0], [1.18, 0], [1.18, 1], [0.97, 1], [0.59, 0.43], [0.21, 1], [0, 1]])] };
  }
}

export function createHomeDrive({ scene, envTex, camera, canvas, onHit }) {
  const D = HOME_DRIVE;
  const W = D.wall;
  const pos = new THREE.Vector3();
  const car = { pos, heading: 0, v: 0, steer: 0, braking: false, used: false };
  let active = false;

  // ---- the letters
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -D.gravity, 0) });
  world.allowSleep = true;
  world.defaultContactMaterial.friction = 0.35;
  world.defaultContactMaterial.restitution = 0.18;
  const floor = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane() });
  floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(floor);
  const mat = new THREE.MeshStandardMaterial({ color: W.color, roughness: 0.55, metalness: 0, envMap: envTex, envMapIntensity: 0 });
  const matColor = new THREE.Color(W.color);
  const letters = [];
  const widthOf = (word) => [...word].reduce((a, ch) => a + letterShapes(ch, W.stroke).w, 0) + W.gap * (word.length - 1);
  const wide = widthOf("OFFICE") * W.height;
  let base = 0;
  for (const word of ["GAME", "OFFICE"]) {
    const h = wide / widthOf(word);
    let x = 0;
    for (const ch of word) {
      const { w, shapes } = letterShapes(ch, W.stroke);
      const depth = W.depth * W.height;
      const geo = new THREE.ExtrudeGeometry(shapes, { depth: depth / h, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 2, curveSegments: 28 });
      geo.translate(-w / 2, -0.5, -depth / h / 2);
      geo.scale(h, h, h);
      geo.rotateY(Math.PI); // (read from behind the car)
      const mesh = new THREE.Mesh(geo, mat);
      mesh.visible = false;
      scene.add(mesh);
      const body = new CANNON.Body({ mass: 0.6 + w * 0.5, shape: new CANNON.Box(new CANNON.Vec3((w * h) / 2, h / 2, depth / 2)), linearDamping: 0.12, angularDamping: 0.2 });
      body.sleepSpeedLimit = 0.25;
      body.sleepTimeLimit = 0.6;
      world.addBody(body);
      letters.push({ mesh, body, home: new CANNON.Vec3(wide / 2 - (x + w / 2) * h, base + h / 2, W.z) });
      x += w + W.gap;
    }
    base += h + 0.005;
  }
  const bumper = new CANNON.Body({ type: CANNON.Body.KINEMATIC, shape: new CANNON.Box(new CANNON.Vec3(1.4, 0.95, 1.8)) });
  bumper.allowSleep = false;
  world.addBody(bumper);
  let hitT = -1; // s since the first one was hit (-1: all standing)
  let up = 0; // 0..1 there
  bumper.addEventListener("collide", (ev) => {
    if (ev.body === floor || !active) return;
    if (hitT < 0) {
      hitT = 0;
      letters.forEach((l) => l.body.wakeUp());
    }
    const v = Math.abs(car.v);
    if (v > 2) {
      ev.body.velocity.y += v * 0.12 * Math.random();
      onHit?.(clamp01(v / D.max));
    }
    car.v *= D.hit;
  });
  function stand() {
    hitT = -1;
    for (const { body, home } of letters) {
      body.position.copy(home);
      body.previousPosition.copy(home);
      body.interpolatedPosition.copy(home);
      body.quaternion.set(0, 0, 0, 1);
      body.interpolatedQuaternion.set(0, 0, 0, 1);
      body.velocity.setZero();
      body.angularVelocity.setZero();
      body.force.setZero();
      body.torque.setZero();
      body.sleep();
    }
  }
  stand();

  // ---- the driver
  const keys = new Set();
  const KEYS = { ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", Space: "brake" };
  function onKey(ev) {
    const k = KEYS[ev.code];
    if (!k || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (ev.type === "keyup") {
      keys.delete(k);
      return;
    }
    if (!active) return;
    ev.preventDefault(); // (not scrolling the page, nor pressing its button)
    keys.add(k);
    car.used = true;
  }
  const finger = { id: null, x: 0, y: 0 };
  const _s = new THREE.Vector3();
  function carOnScreen() {
    _s.set(pos.x, 0.9, pos.z).project(camera);
    return [((_s.x + 1) / 2) * canvas.clientWidth, ((1 - _s.y) / 2) * canvas.clientHeight];
  }
  function onTouch(ev) {
    if (ev.type === "touchstart") {
      if (!active || finger.id !== null || ev.target.closest?.("button, a")) return;
      const f = ev.changedTouches[0];
      const [x, y] = carOnScreen();
      if (Math.hypot(f.clientX - x, f.clientY - y) > D.touch.near) return; // (elsewhere: the page's scroll)
      finger.id = f.identifier;
      finger.x = f.clientX;
      finger.y = f.clientY;
      car.used = true;
      ev.preventDefault();
      return;
    }
    const f = [...ev.changedTouches].find((q) => q.identifier === finger.id);
    if (!f) return;
    if (ev.type === "touchmove") {
      finger.x = f.clientX;
      finger.y = f.clientY;
      ev.preventDefault();
    } else finger.id = null;
  }
  const letGo = () => {
    keys.clear();
    finger.id = null;
  };
  const touches = ["touchstart", "touchmove", "touchend", "touchcancel"];
  window.addEventListener("keydown", onKey);
  window.addEventListener("keyup", onKey);
  window.addEventListener("blur", letGo);
  touches.forEach((k) => window.addEventListener(k, onTouch, { passive: false }));

  /** What's asked of it: gas (-1..1), wheel (-1 left .. 1 right), brake. */
  function asked() {
    if (finger.id !== null) {
      const [x, y] = carOnScreen();
      const dx = finger.x - x;
      const dy = y - finger.y;
      const len = Math.hypot(dx, dy);
      if (len < D.touch.dead) return { gas: 0, wheel: 0, brake: true };
      const gas = clamp01(len / D.touch.full);
      if (dy < -Math.abs(dx) * 0.6) return { gas: -gas, wheel: Math.max(-1, Math.min(1, dx / 60)), brake: false };
      return { gas, wheel: Math.max(-1, Math.min(1, Math.atan2(dx, Math.max(dy, 1)) / 0.8)), brake: false };
    }
    const h = (k) => (keys.has(k) ? 1 : 0);
    return { gas: h("up") - h("down"), wheel: h("right") - h("left"), brake: keys.has("brake") };
  }

  return {
    car,
    /** `on`: this screen's there to be driven on; `k`: how much of it is in (0..1); `away`: driving off into the game, { v, d } (speed, units gone). */
    update({ dt, on, k, warm, away }) {
      if (active && !on) letGo();
      active = on || (!!away && k > 0.5); // (off through the letters)
      const q = on ? asked() : { gas: 0, wheel: 0, brake: false };
      if (on) {
        const wrong = q.gas * car.v < 0; // (the other way first stops it)
        car.braking = q.brake || wrong;
        if (q.brake || wrong) car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), D.brake * dt);
        if (!q.brake) car.v += q.gas * D.accel * dt * (wrong ? 0.4 : 1);
        if (!q.gas) car.v *= Math.exp(-D.drag * dt);
        car.v = Math.max(-D.reverse, Math.min(D.max, car.v));
        car.steer += (q.wheel - car.steer) * damp(D.steerEase, dt);
        car.heading -= car.steer * D.turn * dt * Math.max(-1, Math.min(1, car.v / D.turnFrom));
        pos.x += Math.sin(car.heading) * car.v * dt;
        pos.z += Math.cos(car.heading) * car.v * dt;
        const far = Math.hypot(pos.x, pos.z);
        if (far > D.range) {
          pos.multiplyScalar(D.range / far);
          car.v *= Math.exp(-4 * dt);
        }
      } else if (!away && (pos.lengthSq() > 1e-6 || car.heading !== 0 || car.v !== 0)) {
        // home again, by the shorter way round
        const e = damp(D.back, dt);
        car.heading = Math.atan2(Math.sin(car.heading), Math.cos(car.heading)) * (1 - e);
        pos.multiplyScalar(1 - e);
        car.v = 0;
        car.steer *= 1 - e;
        car.braking = false;
        if (pos.lengthSq() < 1e-5 && Math.abs(car.heading) < 1e-3) {
          pos.set(0, 0, 0);
          car.heading = 0;
        }
      }

      // the letters: in with the screen; down a while, then away and up again
      if (hitT >= 0) hitT += dt;
      const clear = Math.abs(pos.x) > wide / 2 + 2 || Math.abs(pos.z - W.z) > W.clear;
      const leaving = hitT >= 0 && ((hitT > W.again && (clear || up < 1)) || k < 0.02);
      up = leaving ? Math.max(0, up - dt / W.rise) : Math.min(1, up + dt / W.rise);
      if (leaving && up === 0) stand();
      const there = smooth(up) * k;
      mat.color.copy(matColor).multiplyScalar(there);
      mat.envMapIntensity = 0.12 * there;
      const show = there > 0.004 || warm;
      if (active) {
        const gone = away ? away.d : 0;
        const v = away ? away.v : car.v;
        bumper.position.set(pos.x + Math.sin(car.heading) * gone, 1, pos.z + Math.cos(car.heading) * gone);
        bumper.quaternion.setFromEuler(0, car.heading, 0);
        bumper.velocity.set(Math.sin(car.heading) * v, 0, Math.cos(car.heading) * v);
      } else {
        bumper.position.set(0, -50, 0);
        bumper.velocity.setZero();
      }
      if (hitT >= 0 || (on && car.used) || away) world.step(1 / 90, dt, 6);
      for (const l of letters) {
        l.mesh.visible = show;
        if (!show) continue;
        const asleep = l.body.sleepState === CANNON.Body.SLEEPING;
        l.mesh.position.copy(asleep ? l.body.position : l.body.interpolatedPosition);
        l.mesh.quaternion.copy(asleep ? l.body.quaternion : l.body.interpolatedQuaternion);
        l.mesh.scale.setScalar(0.6 + 0.4 * smooth(up));
      }
    },
    /** 0..1: letters lying about (for a check). */
    get fallen() {
      return letters.filter((l) => l.body.position.y < l.home.y - 0.3).length / letters.length;
    },
    dispose() {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKey);
      window.removeEventListener("blur", letGo);
      touches.forEach((k) => window.removeEventListener(k, onTouch));
    },
  };
}
