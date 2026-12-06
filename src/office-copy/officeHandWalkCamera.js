/**
 * The hand's walk, filmed: while the hand chases the car (its walk out and back), the camera moves in close to
 * a low side shot of it, the hand and the car in frame together (the car pushed along in front of it), tracking
 * them as they go; then the hand alone as it walks back to its place (not the car falling off the table);
 * when the walk ends it holds a moment and eases back to the game's own camera.
 * If the push takes the car over the table's edge, its fall is filmed: from over the edge, looking down past
 * the hand at the car tumbling down; then the hand going back.
 * It opens from in front of the car (looking back at the car and the hand behind it), swinging round them to
 * the side shot.
 *
 * The shot looks across the walk (side on), from the side away from the game's camera (was: its side), framing the hand and the
 * car between them (further out when they are far apart), a little ahead of the hand.
 *
 * Per frame, like the intro and the mouse drag: apply(camera, dt, state) before the render, restore(camera)
 * after it, so the game's own camera logic is untouched.
 *   state: { active, hand (Vector3 | null), car (Vector3 | null), fall (Vector3 | null: the car falling off), walkDir (±1 along z), tableY }
 */

/** Tuning (world units of the office scene). */
export const OFFICE_HAND_WALK_CAMERA = {
  easeIn: 1.3, // s: from the game's camera into the shot, gently (was 0.55, a jump)
  easeOut: 0.8, // s: back to the game's camera after the walk
  hold: 0.7, // s: the shot held after the walk ends (the hand back in its place), before easing back (was 0.25)
  distance: [5.6, 10], // from the framed point: nearest / furthest
  spanScale: 0.75, // + this × the hand-to-car distance (both in frame)
  height: 1.9, // the camera over the table (low: side on)
  lookHeight: 0.75, // the framed point over the table
  lead: 0.9, // the framed point this far ahead of the middle, the way the hand walks
  maxCarSpan: 7, // the car further than this from the hand: frame the hand alone
  follow: 0.12, // s: the shot's smoothing (its tracking, no jitter)
  orbitFrom: 1.25, // rad: the shot opens this far round from the side towards the car's front (~72°)
  orbitTime: 2.6, // s (real time): its swing round to the side shot
  fallLook: 0.6, // the car falling off: the framed point this far from the hand to the car
  fallSpanScale: 0.7, // + this × the hand-to-car distance (both in frame)
  fallMaxDistance: 16,
  fallHeight: 2.6, // the camera over the table, looking down over the edge
};

export function createOfficeHandWalkCamera({ THREE, settings = OFFICE_HAND_WALK_CAMERA }) {
  const S = settings;
  let w = 0; // 0: the game's camera, 1: the shot
  let holdT = 0;
  let side = 1; // the shot's side (±x), picked as a walk starts
  let front = 1; // the car's front (±z: the way the hand walks out), picked as a walk starts
  let orbitT = 0; // s since the walk started (the swing round from the front)
  let wasActive = false;
  const shotPos = new THREE.Vector3();
  const shotLook = new THREE.Vector3();
  let haveShot = false;
  const saved = { has: false, pos: new THREE.Vector3(), quat: new THREE.Quaternion() };
  const _look = new THREE.Vector3();
  const _pos = new THREE.Vector3();
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _up = new THREE.Vector3(0, 1, 0);

  const easeSoft = (x) => x * x * x * (x * (x * 6 - 15) + 10); // smootherstep: no jolt at either end

  function apply(camera, dt, st) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    const active = !!(st && st.active && st.hand);
    if (active && !wasActive) {
      // a walk starts: film it from the other side of it than the game's camera
      side = camera.position.x >= st.hand.x ? -1 : 1;
      front = st.walkDir || 1;
      orbitT = 0;
      if (w < 0.01) haveShot = false;
    }
    wasActive = active;
    orbitT += dt;
    if (active) {
      holdT = S.hold;
      w = Math.min(1, w + dt / S.easeIn);
    } else if (holdT > 0) {
      holdT -= dt;
    } else {
      w = Math.max(0, w - dt / S.easeOut);
    }
    if (w <= 0) {
      haveShot = false;
      return;
    }
    if (st && st.hand) {
      // the framed point: between the hand and the car (when it's near), a little ahead of the hand
      const hand = st.hand;
      const car = st.car;
      const withCar = car && Math.hypot(car.x - hand.x, car.z - hand.z) < S.maxCarSpan;
      _look.copy(hand);
      let span = 0;
      const fall = st.fall;
      if (withCar) {
        _look.lerp(car, 0.5);
        span = Math.hypot(car.x - hand.x, car.z - hand.z);
      }
      let d;
      let camY = st.tableY + S.height;
      if (fall) {
        // the fall: the hand at the edge and the car below it, the camera over the table looking down at them
        _look.y = st.tableY + S.lookHeight;
        _look.lerp(fall, S.fallLook);
        span = hand.distanceTo(fall);
        d = Math.min(S.fallMaxDistance, S.distance[0] + span * S.fallSpanScale);
        camY = st.tableY + S.fallHeight;
      } else {
        _look.z += (st.walkDir || 1) * S.lead * (withCar ? 0.3 : 1);
        _look.y = st.tableY + S.lookHeight;
        d = Math.min(S.distance[1], Math.max(S.distance[0], S.distance[0] + span * S.spanScale));
      }
      // from the car's front round to the side (θ: 0 = side on)
      const th = S.orbitFrom * (1 - easeSoft(Math.min(1, orbitT / Math.max(1e-3, S.orbitTime))));
      _pos.set(_look.x + side * d * Math.cos(th), camY, _look.z + front * d * Math.sin(th));
      if (!haveShot) {
        shotPos.copy(_pos);
        shotLook.copy(_look);
        haveShot = true;
      } else {
        const k = 1 - Math.exp(-dt / Math.max(1e-3, S.follow));
        shotPos.lerp(_pos, k);
        shotLook.lerp(_look, k);
      }
    }
    if (!haveShot) return;
    saved.pos.copy(camera.position);
    saved.quat.copy(camera.quaternion);
    saved.has = true;
    const e = easeSoft(w);
    _m.lookAt(shotPos, shotLook, _up);
    _q.setFromRotationMatrix(_m);
    camera.position.lerp(shotPos, e);
    camera.quaternion.slerp(_q, e);
    camera.updateMatrixWorld(true);
  }
  function restore(camera) {
    if (!saved.has) return;
    camera.position.copy(saved.pos);
    camera.quaternion.copy(saved.quat);
    camera.updateMatrixWorld(true);
    saved.has = false;
  }
  /** Straight back to the game's camera (a respawn, a scene reset). */
  function reset() {
    w = 0;
    holdT = 0;
    haveShot = false;
    wasActive = false;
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
