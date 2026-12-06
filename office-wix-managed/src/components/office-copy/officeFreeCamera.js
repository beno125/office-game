/**
 * A free camera for screenshots in the office: press "3" to fly the camera anywhere, "3" again to go back to
 * the game's own camera (as it was).
 *
 * While it is on, the car is not driven (its keys go to the camera) and the mouse drag looks around instead
 * of orbiting the car:
 *   W A S D / arrows: fly forward, left, back, right (where the camera looks)
 *   E / Space: up, Q / C: down
 *   Shift: faster, Alt: slower; the mouse wheel sets the speed
 *   Drag (left mouse button): look around
 *   Drag with the right / middle button, or Shift + left: pan (slide the camera sideways and up / down)
 *
 * Per frame, like the intro and the mouse drag: apply(camera, dt) before the render, restore(camera) after it,
 * so the game's own camera logic is untouched.
 */

/** Tuning (world units of the office scene). */
export const OFFICE_FREE_CAMERA = {
  toggleKey: "Digit3", // also the numpad's 3
  speed: 4, // units / s
  fast: 4, // × with Shift
  slow: 0.25, // × with Alt
  wheelStep: 1.15, // the wheel changes the speed by this factor a notch
  minSpeed: 0.2,
  maxSpeed: 60,
  lookSensitivity: 0.0035, // rad per pixel dragged
  panSensitivity: 0.0012, // pan per pixel dragged, × the speed (units / s): the wheel's speed sets the pan's too
  maxPitch: Math.PI / 2 - 0.01, // never straight up / down (no flip)
  smooth: 0.08, // s: the movement eases in and out over this
};

const MOVE_KEYS = {
  KeyW: "f", ArrowUp: "f",
  KeyS: "b", ArrowDown: "b",
  KeyA: "l", ArrowLeft: "l",
  KeyD: "r", ArrowRight: "r",
  KeyE: "u", Space: "u",
  KeyQ: "d", KeyC: "d",
};

export function createOfficeFreeCamera({ THREE, element, isAvailable, onActivate, settings = OFFICE_FREE_CAMERA }) {
  const S = settings;
  const st = {
    active: false,
    needsInit: false,
    pos: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    speed: S.speed,
    vel: new THREE.Vector3(),
  };
  const held = { f: false, b: false, l: false, r: false, u: false, d: false, shift: false, alt: false };
  const saved = { has: false, pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const _euler = new THREE.Euler(0, 0, 0, "YXZ");
  const _want = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  let dragId = null;
  let dragPan = false; // this drag pans (else it looks)
  let lastX = 0;
  let lastY = 0;

  function releaseKeys() {
    for (const k in held) held[k] = false;
  }
  function setActive(on) {
    st.active = on;
    releaseKeys();
    st.vel.set(0, 0, 0);
    dragId = null;
    if (on) {
      st.needsInit = true; // starts where the camera is this frame
      if (onActivate) onActivate();
    }
  }
  function isTyping(e) {
    const t = e.target;
    return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""));
  }

  function onKeyDown(e) {
    if (isTyping(e)) return;
    if (e.code === S.toggleKey || e.code === "Numpad3") {
      if (!st.active && !isAvailable()) return;
      e.preventDefault();
      if (!e.repeat) setActive(!st.active);
      return;
    }
    if (!st.active) return;
    if (e.key === "Shift") held.shift = true;
    if (e.key === "Alt") held.alt = true;
    const m = MOVE_KEYS[e.code];
    if (m) {
      e.preventDefault();
      held[m] = true;
    }
  }
  function onKeyUp(e) {
    if (e.key === "Shift") held.shift = false;
    if (e.key === "Alt") held.alt = false;
    const m = MOVE_KEYS[e.code];
    if (m) held[m] = false;
  }
  function onBlur() {
    releaseKeys();
    dragId = null;
  }
  function onPointerDown(e) {
    if (!st.active || (e.button !== 0 && e.button !== 1 && e.button !== 2)) return;
    dragId = e.pointerId;
    dragPan = e.button !== 0 || e.shiftKey;
    lastX = e.clientX;
    lastY = e.clientY;
    element.setPointerCapture?.(e.pointerId);
    e.preventDefault();
    e.stopImmediatePropagation();
  }
  function onPointerMove(e) {
    if (!st.active || e.pointerId !== dragId) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (dragPan) {
      // The scene follows the mouse: the camera slides the other way, in its own view plane.
      _euler.set(st.pitch, st.yaw, 0, "YXZ");
      _q.setFromEuler(_euler);
      _right.set(1, 0, 0).applyQuaternion(_q);
      _up.set(0, 1, 0).applyQuaternion(_q);
      const k = S.panSensitivity * st.speed;
      st.pos.addScaledVector(_right, -dx * k).addScaledVector(_up, dy * k);
    } else {
      st.yaw -= dx * S.lookSensitivity;
      st.pitch -= dy * S.lookSensitivity;
      st.pitch = Math.max(-S.maxPitch, Math.min(S.maxPitch, st.pitch));
    }
    lastX = e.clientX;
    lastY = e.clientY;
    e.stopImmediatePropagation();
  }
  function onPointerUp(e) {
    if (e.pointerId === dragId) dragId = null;
  }
  function onContextMenu(e) {
    if (st.active) e.preventDefault(); // the right button pans
  }
  function onWheel(e) {
    if (!st.active) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const k = e.deltaY > 0 ? 1 / S.wheelStep : S.wheelStep;
    st.speed = Math.max(S.minSpeed, Math.min(S.maxSpeed, st.speed * k));
  }

  // Capture: ahead of the car's keys and the camera drag's pointer handling.
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("keyup", onKeyUp, true);
  window.addEventListener("blur", onBlur);
  element.addEventListener("pointerdown", onPointerDown, true);
  element.addEventListener("pointermove", onPointerMove, true);
  element.addEventListener("pointerup", onPointerUp, true);
  element.addEventListener("pointercancel", onPointerUp, true);
  element.addEventListener("wheel", onWheel, { capture: true, passive: false });
  element.addEventListener("contextmenu", onContextMenu, true);

  /** Puts the camera at the free pose for this frame's render (see restore). */
  function apply(camera, dt) {
    if (!st.active) return;
    if (!isAvailable()) {
      setActive(false); // left the office: back to the game's camera
      return;
    }
    if (st.needsInit) {
      st.needsInit = false;
      camera.updateMatrixWorld(true);
      st.pos.copy(camera.position);
      _euler.setFromQuaternion(camera.quaternion, "YXZ");
      st.yaw = _euler.y;
      st.pitch = Math.max(-S.maxPitch, Math.min(S.maxPitch, _euler.x));
    }
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    _euler.set(st.pitch, st.yaw, 0, "YXZ");
    saved.pos.copy(camera.position);
    saved.quat.copy(camera.quaternion);
    saved.has = true;
    camera.quaternion.setFromEuler(_euler);
    _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
    _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
    _want.set(0, 0, 0)
      .addScaledVector(_fwd, (held.f ? 1 : 0) - (held.b ? 1 : 0))
      .addScaledVector(_right, (held.r ? 1 : 0) - (held.l ? 1 : 0));
    _want.y += (held.u ? 1 : 0) - (held.d ? 1 : 0);
    if (_want.lengthSq() > 1) _want.normalize();
    const speed = st.speed * (held.shift ? S.fast : 1) * (held.alt ? S.slow : 1);
    _want.multiplyScalar(speed);
    st.vel.lerp(_want, 1 - Math.exp(-dt / Math.max(1e-3, S.smooth)));
    st.pos.addScaledVector(st.vel, dt);
    camera.position.copy(st.pos);
    camera.updateMatrixWorld(true);
  }
  function restore(camera) {
    if (!saved.has) return;
    camera.position.copy(saved.pos);
    camera.quaternion.copy(saved.quat);
    camera.updateMatrixWorld(true);
    saved.has = false;
  }
  function dispose() {
    window.removeEventListener("keydown", onKeyDown, true);
    window.removeEventListener("keyup", onKeyUp, true);
    window.removeEventListener("blur", onBlur);
    element.removeEventListener("pointerdown", onPointerDown, true);
    element.removeEventListener("pointermove", onPointerMove, true);
    element.removeEventListener("pointerup", onPointerUp, true);
    element.removeEventListener("pointercancel", onPointerUp, true);
    element.removeEventListener("wheel", onWheel, { capture: true });
    element.removeEventListener("contextmenu", onContextMenu, true);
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
