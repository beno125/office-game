/**
 * The duck watching the car jump: now and then, inside the ramp jump's slow motion, the camera zooms in on the
 * duck (a close 3/4 shot of its face, the way it looks at the car, off-centre with room on the car's side), the
 * duck's eyes following the car through the air; then back to the jump's own shot before the landing.
 * Its way in is a zoom: a slow start sweeping in (quartic), on a crane arc (rising over the desk on the way, so it
 * flies over what's between), tilted a little and levelling, the lens narrowing; on the shot a slow push in; its
 * way out a soft glide back to the jump's camera, the lens opening.
 *
 * Per frame, like the hand's walk shot: apply(camera, dt, state) before the render, restore(camera) after it, so
 * the game's own camera logic is untouched.
 *   state: { active, head (Vector3: between the duck's eyes), face (Vector3: the way it faces, flat), car (Vector3), tableY }
 */

/** Tuning (world units of the office scene; s are real time). */
export const OFFICE_DUCK_SHOT = {
  easeIn: 0.95, // s: the zoom in on the duck
  easeOut: 1.05, // s: back to the jump's camera
  distance: 5.4, // from the duck's head, as the shot starts …
  push: 0.18, // … pushing in this share of it …
  pushTime: 3, // … over this long
  height: 0.45, // the camera over the duck's eyes (looking a little down at it)
  lookDrop: 0.4, // the framed point this far under its eyes (its head and beak in frame)
  facing: 0.75, // the shot's side: this much of the duck's front …
  toCar: 0.65, // … and this much of the way to the car (a 3/4 shot of its face, turned toward the car)
  room: 0.7, // the framed point this far from the head toward the car's side (the duck off-centre)
  fov: 30, // the lens on the shot (degrees; the game's is wider): the zoom
  arc: 2.2, // the way in rises this much over the straight line, at its middle
  roll: 0.09, // rad: tilted on the way in, levelling
  minHeight: 0.5, // never lower than this over the table
};

export function createOfficeDuckShot({ THREE, settings = OFFICE_DUCK_SHOT }) {
  const S = settings;
  let w = 0; // 0: the game's camera, 1: the shot
  let wasActive = false;
  let shotT = 0; // s on the shot (its push in)
  let side = 1; // the roll's way
  let tableY = null;
  let goingIn = false;
  const head = new THREE.Vector3();
  const dir = new THREE.Vector3(); // from the head to the camera (flat), fixed as the shot starts
  const roomDir = new THREE.Vector3(); // toward the car's side, across the shot
  const saved = { has: false, pos: new THREE.Vector3(), quat: new THREE.Quaternion(), fov: 0 };
  const _pos = new THREE.Vector3();
  const _look = new THREE.Vector3();
  const _toCar = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _qr = new THREE.Quaternion();
  const _fwd = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);

  const easeSoft = (x) => x * x * x * (x * (x * 6 - 15) + 10); // smootherstep: no jolt at either end
  const easeDrama = (x) => (x < 0.5 ? 8 * x * x * x * x : 1 - 8 * Math.pow(1 - x, 4)); // quartic in-out: hangs, then sweeps

  function apply(camera, dt, st) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    if (st && Number.isFinite(st.tableY)) tableY = st.tableY;
    const active = !!(st && st.active && st.head && st.car);
    if (active && !wasActive && w < 0.01) {
      // the shot starts: its side between the duck's front and the car, fixed for the shot
      _toCar.set(st.car.x - st.head.x, 0, st.car.z - st.head.z);
      if (_toCar.lengthSq() < 1e-6) _toCar.set(0, 0, 1);
      _toCar.normalize();
      dir.set(st.face ? st.face.x : 0, 0, st.face ? st.face.z : 1);
      if (dir.lengthSq() < 1e-6) dir.copy(_toCar);
      dir.normalize().multiplyScalar(S.facing).addScaledVector(_toCar, S.toCar);
      if (dir.lengthSq() < 1e-6) dir.copy(_toCar);
      dir.normalize();
      // across the shot, toward the car's side
      roomDir.set(-dir.z, 0, dir.x);
      if (roomDir.dot(_toCar) < 0) roomDir.negate();
      side = Math.sign(roomDir.x * dir.z - roomDir.z * dir.x) || 1;
      shotT = 0;
    }
    wasActive = active;
    if (active) {
      goingIn = true;
      w = Math.min(1, w + dt / S.easeIn);
      shotT += dt;
    } else {
      goingIn = false;
      w = Math.max(0, w - dt / S.easeOut);
    }
    if (w <= 0) return;
    if (st && st.head) head.copy(st.head);
    // the shot: in front of the duck's face (3/4, turned to the car), pushing slowly in
    const push = easeSoft(Math.min(1, shotT / Math.max(1e-3, S.pushTime)));
    const d = S.distance * (1 - S.push * push);
    _pos.copy(head).addScaledVector(dir, d);
    _pos.y = head.y + S.height;
    _look.copy(head).addScaledVector(roomDir, S.room);
    _look.y -= S.lookDrop;

    saved.pos.copy(camera.position);
    saved.quat.copy(camera.quaternion);
    saved.fov = camera.fov;
    saved.has = true;
    const e = goingIn ? easeDrama(w) : easeSoft(w);
    _m.lookAt(_pos, _look, _up);
    _q.setFromRotationMatrix(_m);
    const arc = Math.sin(Math.PI * e); // 0 at both ends
    if (goingIn) {
      _fwd.set(0, 0, -1).applyQuaternion(_q);
      _q.premultiply(_qr.setFromAxisAngle(_fwd, S.roll * arc * side)); // tilted, levelling
    }
    camera.position.lerp(_pos, e);
    camera.position.y += S.arc * arc; // a crane arc over the desk
    camera.quaternion.slerp(_q, e);
    if (tableY !== null) camera.position.y = Math.max(camera.position.y, tableY + S.minHeight);
    camera.fov = saved.fov + (S.fov - saved.fov) * e;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
  }
  function restore(camera) {
    if (!saved.has) return;
    camera.position.copy(saved.pos);
    camera.quaternion.copy(saved.quat);
    camera.fov = saved.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    saved.has = false;
  }
  /** Straight back to the game's camera (a respawn, a scene reset). */
  function reset() {
    w = 0;
    wasActive = false;
    goingIn = false;
    shotT = 0;
  }
  return {
    apply,
    restore,
    reset,
    get weight() {
      return w;
    },
  };
}
