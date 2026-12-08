/**
 * The office's chase camera, as the kitchen's (kitchenSceneModule.js, KITCHEN_CHASE_CAM): "2" on, "1" back to the
 * game's camera. Behind the car, along its direction of travel, a little above it, tilted down. Sizes are in the
 * car's own length, so it frames the same whatever the car's scale. It follows with damping (position and heading
 * separately, exponential) and keeps a clear line to the car: a ray from the car to where it wants to be; on a hit
 * it closes in quickly in front of it, and eases back out once clear.
 *
 * Per frame, like the free camera ("3"): apply(camera, dt) before the render, restore(camera) after it, so the game's
 * own camera logic is untouched. Only once the intro is over, and not while another shot has the camera (the hand's
 * walk, the free camera): then the game's camera shows, and the chase camera picks up again after.
 */

/** Tuning: the kitchen's chase camera (KITCHEN_CHASE_CAM), in the car's length. */
export const OFFICE_CHASE_CAM = {
  onKey: "Digit2", // also the numpad's 2
  offKey: "Digit1", // also the numpad's 1
  distance: 2.35, // behind the car (× its length)
  height: 0.85, // above the car's base (× its length)
  tiltDeg: 11, // looking down by this much
  fovDeg: 56, // vertical field of view
  lookAhead: 0.15, // aim height above the car's base for the clear-line check (× its length)
  posDamping: 40, // position follow (per second: higher = tighter)
  yawDamping: 12, // heading follow (per second)
  heightDamping: 6, // height follow (per second; softens bumps)
  driftFollow: 0.5, // how much of a drift's slide angle it follows (0 = the car's nose)
  clearance: 0.25, // kept in front of anything between it and the car
  closeIn: 14, // per second, closing in on a blocker (quick)
  easeOut: 2.5, // per second, easing back out once clear
  minShare: 0.15, // never closer than this share of the full distance
};

/**
 *   getCar()        the car's Object3D (or null)
 *   getCarLength()  its body's length, nose to tail (world units; its box also holds its lights' glow)
 *   getAngle()      the car's heading (rad; forward = (sin, cos))
 *   getDrift()      the drift's slide angle (rad)
 *   getRoot()       what the clear-line ray tests (the office model)
 *   canEnter()      "2" works now (the intro over, the office shown)
 *   isSuspended()   another shot has the camera this frame (the game's camera shows)
 */
export function createOfficeChaseCamera({ THREE, getCar, getCarLength, getAngle, getDrift, getRoot, canEnter, isSuspended, settings = OFFICE_CHASE_CAM }) {
  const C = settings;
  const st = {
    active: false,
    fresh: true, // the next frame starts where it wants to be (no follow from afar)
    yaw: 0,
    pos: new THREE.Vector3(),
    y: 0,
    dist: 1, // the clear-line distance factor (1 = full distance)
    carLen: 1,
  };
  const saved = { has: false, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 50 };
  const ray = new THREE.Raycaster();
  const from = new THREE.Vector3();
  const to = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const target = new THREE.Vector3();
  const euler = new THREE.Euler(0, 0, 0, "YXZ");

  const heading = () => getAngle() + (getDrift() || 0) * C.driftFollow;
  /** Where it wants to be for heading `yaw` (full distance × f). */
  function desired(car, yaw, f, out) {
    const L = st.carLen;
    return out.set(car.position.x - Math.sin(yaw) * C.distance * L * f, car.position.y + C.height * L * f, car.position.z - Math.cos(yaw) * C.distance * L * f);
  }
  /** Share of the full distance with a clear line from the car (1 = clear). */
  function clearShare(car, yaw) {
    const root = getRoot();
    from.copy(car.position);
    from.y += C.lookAhead * st.carLen;
    desired(car, yaw, 1, to);
    dir.subVectors(to, from);
    const full = dir.length();
    if (full < 1e-6 || !root) return 1;
    dir.divideScalar(full);
    ray.set(from, dir);
    ray.far = full + C.clearance * st.carLen;
    let hits = [];
    try {
      hits = ray.intersectObject(root, true);
    } catch (e) {
      hits = [];
    }
    for (const h of hits) {
      if (!h.object.isMesh || !h.object.visible) continue;
      let own = false;
      for (let x = h.object; x; x = x.parent) if (x === car) own = true;
      if (own) continue;
      return Math.max(C.minShare, (h.distance - C.clearance * st.carLen) / full);
    }
    return 1;
  }

  function setActive(on) {
    st.active = on;
    st.fresh = true;
  }
  function isTyping(e) {
    const t = e.target;
    return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""));
  }
  function onKeyDown(e) {
    if (isTyping(e) || e.repeat) return;
    if (e.code === C.onKey || e.code === "Numpad2") {
      if (!canEnter() || !getCar()) return;
      e.preventDefault();
      if (!st.active) setActive(true);
    } else if (e.code === C.offKey || e.code === "Numpad1") {
      if (!st.active) return;
      e.preventDefault();
      setActive(false);
    }
  }
  window.addEventListener("keydown", onKeyDown, true);

  /** Puts the camera at the chase pose for this frame's render (see restore). */
  function apply(camera, dt) {
    saved.has = false;
    const car = getCar();
    if (!st.active || !car) return;
    if (!canEnter()) {
      setActive(false); // the office left / restarted: back to the game's camera
      return;
    }
    if (isSuspended()) {
      st.fresh = true; // after the other shot: straight back behind the car
      return;
    }
    const k = (rate) => 1 - Math.exp(-rate * Math.min(dt, 0.1));
    if (st.fresh) {
      st.fresh = false;
      st.carLen = Math.max(1e-3, getCarLength());
      st.yaw = heading();
      st.dist = clearShare(car, st.yaw);
      desired(car, st.yaw, st.dist, target);
      st.pos.copy(target);
      st.y = target.y;
    } else {
      // Heading: toward the car's direction of travel, the short way round.
      let dy = heading() - st.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      st.yaw += dy * k(C.yawDamping);
      // A clear line: close in fast on a blocker, ease back out slowly.
      const clear = clearShare(car, st.yaw);
      st.dist += (clear - st.dist) * k(clear < st.dist ? C.closeIn : C.easeOut);
      desired(car, st.yaw, st.dist, target);
      st.pos.x += (target.x - st.pos.x) * k(C.posDamping);
      st.pos.z += (target.z - st.pos.z) * k(C.posDamping);
      st.y += (target.y - st.y) * k(C.heightDamping);
      // Never further out than the clear line allows (the damping must not carry it into what it just avoided).
      from.copy(car.position);
      from.y += C.lookAhead * st.carLen;
      const maxD = Math.hypot(C.distance * st.carLen * Math.max(st.dist, clear) * 1.02, C.height * st.carLen) + 0.01 * st.carLen;
      dir.set(st.pos.x - from.x, st.y - from.y, st.pos.z - from.z);
      const d = dir.length();
      if (d > maxD && clear < 1) {
        dir.multiplyScalar(maxD / d);
        st.pos.set(from.x + dir.x, 0, from.z + dir.z);
        st.y = from.y + dir.y;
      }
    }
    saved.pos.copy(camera.position);
    saved.quat.copy(camera.quaternion);
    saved.fov = camera.fov;
    saved.has = true;
    camera.position.set(st.pos.x, st.y, st.pos.z);
    // Facing the car's way (the camera looks down its -z: yaw + π), tilted down.
    euler.set(-THREE.MathUtils.degToRad(C.tiltDeg), st.yaw + Math.PI, 0);
    camera.quaternion.setFromEuler(euler);
    if (camera.fov !== C.fovDeg) {
      camera.fov = C.fovDeg;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
  /** The game's camera back as it was. */
  function restore(camera) {
    if (!saved.has) return;
    saved.has = false;
    camera.position.copy(saved.pos);
    camera.quaternion.copy(saved.quat);
    if (camera.fov !== saved.fov) {
      camera.fov = saved.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
  }
  function dispose() {
    window.removeEventListener("keydown", onKeyDown, true);
  }

  return {
    get active() {
      return st.active;
    },
    apply,
    restore,
    dispose,
  };
}
