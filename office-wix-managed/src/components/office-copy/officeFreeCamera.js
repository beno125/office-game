/**
 * A free camera for screenshots in the office: press "3" to move the camera freely with the mouse, "3" again to
 * go back to the game's own camera (as it was). The car stays driven by the keyboard as always (arrows / WASD).
 *
 * The mouse, as in a regular 3D viewer (orbiting a point in front of the camera):
 *   Drag (left button): orbit round that point
 *   Drag with the right / middle button, or Shift + left: pan (slide the camera and the point sideways / up / down)
 *   Wheel: zoom (nearer to / further from the point)
 * It starts orbiting the point the game's camera looks at (the car).
 *
 * Per frame, like the intro and the mouse drag: apply(camera) before the render, restore(camera) after it,
 * so the game's own camera logic is untouched.
 */

/** Tuning (world units of the office scene). */
export const OFFICE_FREE_CAMERA = {
  toggleKey: "Digit3", // also the numpad's 3
  rotateSensitivity: 0.005, // rad per pixel dragged
  zoomSensitivity: 0.0015, // the distance × e^(this × wheel delta)
  minDistance: 0.3,
  maxDistance: 120,
  maxPitch: Math.PI / 2 - 0.01, // never straight over / under the point (no flip)
};

export function createOfficeFreeCamera({ THREE, element, isAvailable, getPivot, settings = OFFICE_FREE_CAMERA }) {
  const S = settings;
  const st = {
    active: false,
    needsInit: false,
    target: new THREE.Vector3(), // the point orbited
    dist: 5,
    yaw: 0, // the camera's own look direction (YXZ)
    pitch: 0,
    panX: 0, // pixels dragged since the last frame (applied in apply, which knows the view)
    panY: 0,
  };
  const saved = { has: false, pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const _euler = new THREE.Euler(0, 0, 0, "YXZ");
  const _q = new THREE.Quaternion();
  const _fwd = new THREE.Vector3();
  const _right = new THREE.Vector3();
  const _up = new THREE.Vector3();
  const _pivot = new THREE.Vector3();
  let dragId = null;
  let dragPan = false; // this drag pans (else it orbits)
  let lastX = 0;
  let lastY = 0;

  function setActive(on) {
    st.active = on;
    st.panX = st.panY = 0;
    dragId = null;
    if (on) st.needsInit = true; // starts where the camera is this frame
  }
  function isTyping(e) {
    const t = e.target;
    return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName || ""));
  }
  function onKeyDown(e) {
    if (isTyping(e) || (e.code !== S.toggleKey && e.code !== "Numpad3")) return;
    if (!st.active && !isAvailable()) return;
    e.preventDefault();
    if (!e.repeat) setActive(!st.active);
  }
  function onBlur() {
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
    lastX = e.clientX;
    lastY = e.clientY;
    if (dragPan) {
      st.panX += dx;
      st.panY += dy;
    } else {
      st.yaw -= dx * S.rotateSensitivity;
      st.pitch -= dy * S.rotateSensitivity;
      st.pitch = Math.max(-S.maxPitch, Math.min(S.maxPitch, st.pitch));
    }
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
    st.dist = Math.max(S.minDistance, Math.min(S.maxDistance, st.dist * Math.exp(e.deltaY * S.zoomSensitivity)));
  }

  // Capture: ahead of the camera drag's pointer handling.
  window.addEventListener("keydown", onKeyDown, true);
  window.addEventListener("blur", onBlur);
  element.addEventListener("pointerdown", onPointerDown, true);
  element.addEventListener("pointermove", onPointerMove, true);
  element.addEventListener("pointerup", onPointerUp, true);
  element.addEventListener("pointercancel", onPointerUp, true);
  element.addEventListener("wheel", onWheel, { capture: true, passive: false });
  element.addEventListener("contextmenu", onContextMenu, true);

  /** Puts the camera at the free pose for this frame's render (see restore). */
  function apply(camera) {
    if (!st.active) return;
    if (!isAvailable()) {
      setActive(false); // left the office: back to the game's camera
      return;
    }
    if (st.needsInit) {
      // Keep the view exactly as it is; orbit a point straight ahead, as far as the car (the game's target).
      st.needsInit = false;
      camera.updateMatrixWorld(true);
      _euler.setFromQuaternion(camera.quaternion, "YXZ");
      st.yaw = _euler.y;
      st.pitch = Math.max(-S.maxPitch, Math.min(S.maxPitch, _euler.x));
      const pivot = getPivot ? getPivot(_pivot) : null;
      const d = pivot ? camera.position.distanceTo(pivot) : 5;
      st.dist = Math.max(S.minDistance, Math.min(S.maxDistance, d || 5));
      _fwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
      st.target.copy(camera.position).addScaledVector(_fwd, st.dist);
    }
    saved.pos.copy(camera.position);
    saved.quat.copy(camera.quaternion);
    saved.has = true;
    _euler.set(st.pitch, st.yaw, 0, "YXZ");
    _q.setFromEuler(_euler);
    if (st.panX || st.panY) {
      // The scene follows the mouse: as far per pixel as the view spans at the point's distance.
      const h = Math.max(1, element.clientHeight || 1);
      const k = (2 * st.dist * Math.tan(((camera.fov || 50) * Math.PI) / 360)) / h;
      _right.set(1, 0, 0).applyQuaternion(_q);
      _up.set(0, 1, 0).applyQuaternion(_q);
      st.target.addScaledVector(_right, -st.panX * k).addScaledVector(_up, st.panY * k);
      st.panX = st.panY = 0;
    }
    _fwd.set(0, 0, -1).applyQuaternion(_q);
    camera.quaternion.copy(_q);
    camera.position.copy(st.target).addScaledVector(_fwd, -st.dist);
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
