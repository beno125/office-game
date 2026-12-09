/**
 * The hand's walk, filmed: while the hand chases the car (its walk out and back), the camera moves in close to
 * a low side shot of it, the hand and the car in frame together (the car pushed along in front of it), tracking
 * them as they go; then the hand alone as it walks back to its place (not the car falling off the table);
 * when the walk ends it holds a moment and eases back to the game's own camera.
 * If the push takes the car over the table's edge, its fall is filmed: from over the edge, looking down past
 * the hand at the car tumbling down; then the hand going back.
 * Its way in is a dramatic one: a slow start sweeping into a fast move (quartic), to a point high over the shot
 * and further out, then craning down and pushing in on the hand and the car, tilted a little and levelling.
 * As the hand walks back the shot starts turning round it toward the game's own camera (part of the way, a little
 * higher), so the way back to the game's view begins as a turn.
 * It opens from in front of the car (looking back at the car and the hand behind it), swinging round them to
 * the side shot.
 *
 * The shot looks across the walk (side on), always from the same side of it (`side`: -x; was +x, the wrong side; before that the
 * side of the game's camera as the walk starts, which flipped with where the car came from), framing the hand and the car between them (further out when they are far apart), a little ahead of the hand.
 *
 * Per frame, like the intro and the mouse drag: apply(camera, dt, state) before the render, restore(camera)
 * after it, so the game's own camera logic is untouched.
 *   state: { active, hand (Vector3 | null), car (Vector3 | null), fall (Vector3 | null: the car falling off), walkDir (±1 along z), tableY }
 */

/** Tuning (world units of the office scene). */
export const OFFICE_HAND_WALK_CAMERA = {
  easeIn: 1.15, // s: from the game's camera into the shot: a slow start, a sweep, a soft landing (was 1.6; the walk now waits for it)
  approachTime: 3, // s (real): the move in on the shot after it (crane down, push in, level)
  approachPush: 0.7, // it starts this much further out (× the shot's distance) …
  approachCrane: 3.2, // … this much higher (units) …
  approachRoll: 0.14, // … and tilted this much (rad), levelling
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
  returnTurn: 0.6, // the hand walking back: the shot turns this share of the way round toward the game's camera …
  returnRise: 0.3, // … rising this share of the way to its height …
  returnTime: 2.4, // … over this long (s, real time)
  side: -1, // the shot's side of the walk (±x): -x (always; was +x, from the table's middle: the wrong side; before that picked from the game's camera)
  minHeight: 0.8, // the shot (and its way in / out) never lower than this over the table (the game's camera may be
  // down by the car on the floor after its fall)
  fallIn: 0.4, // s: into the fall's framing
  fallOut: 0.8, // s: from it back to the hand's (a glide, not a cut)
};

export function createOfficeHandWalkCamera({ THREE, settings = OFFICE_HAND_WALK_CAMERA }) {
  const S = settings;
  let w = 0; // 0: the game's camera, 1: the shot
  let holdT = 0;
  let side = S.side; // the shot's side (±x)
  let front = 1; // the car's front (±z: the way the hand walks out), picked as a walk starts
  let orbitT = 0; // s since the walk started (the swing round from the front)
  let wasActive = false;
  let fallW = 0; // 0: the hand's framing, 1: the fall's
  let returnT = 0; // s (real) the hand has walked back (the turn toward the game's camera)
  const lastFall = new THREE.Vector3();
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
  const easeDrama = (x) => (x < 0.5 ? 8 * x * x * x * x : 1 - 8 * Math.pow(1 - x, 4)); // quartic in-out: hangs, then sweeps
  const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3);
  let approach = 0; // 1: the move in starts, 0: on the shot
  const _away = new THREE.Vector3();
  const _fwd = new THREE.Vector3();
  const _qr = new THREE.Quaternion();
  const _final = new THREE.Vector3();

  let tableY = null; // the table's top (the shot's floor)
  function apply(camera, dt, st) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    if (st && Number.isFinite(st.tableY)) tableY = st.tableY;
    const active = !!(st && st.active && st.hand);
    if (active && !wasActive) {
      side = S.side; // a walk starts: always from the same side
      front = st.walkDir || 1;
      orbitT = 0;
      returnT = 0;
      if (w < 0.01) haveShot = false;
      approach = w < 0.01 ? 1 : 0; // the move in only from the game's camera (not a walk again mid-shot)
    }
    wasActive = active;
    orbitT += dt;
    if (approach > 0) approach = 1 - easeOutCubic(Math.min(1, orbitT / Math.max(1e-3, S.approachTime)));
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
      _look.z += (st.walkDir || 1) * S.lead * (withCar ? 0.3 : 1);
      _look.y = st.tableY + S.lookHeight;
      let d = Math.min(S.distance[1], Math.max(S.distance[0], S.distance[0] + span * S.spanScale));
      let camY = st.tableY + S.height;
      if (fall) lastFall.copy(fall);
      fallW = fall ? Math.min(1, fallW + dt / S.fallIn) : Math.max(0, fallW - dt / S.fallOut);
      if (fallW > 0) {
        // the fall: the hand at the edge and the car below it, the camera over the table looking down at them
        // (blended with the hand's framing: in, and back out to it)
        const fw = easeSoft(fallW);
        const fx = hand.x + (lastFall.x - hand.x) * S.fallLook;
        const fy = st.tableY + S.lookHeight + (lastFall.y - st.tableY - S.lookHeight) * S.fallLook;
        const fz = hand.z + (lastFall.z - hand.z) * S.fallLook;
        const fd = Math.min(S.fallMaxDistance, S.distance[0] + hand.distanceTo(lastFall) * S.fallSpanScale);
        _look.set(_look.x + (fx - _look.x) * fw, _look.y + (fy - _look.y) * fw, _look.z + (fz - _look.z) * fw);
        d += (fd - d) * fw;
        camY += (S.fallHeight - S.height) * fw;
      }
      // from the car's front round to the side (θ: 0 = side on)
      const th = S.orbitFrom * (1 - easeSoft(Math.min(1, orbitT / Math.max(1e-3, S.orbitTime))));
      _pos.set(_look.x + side * d * Math.cos(th), camY, _look.z + front * d * Math.sin(th));
      // walking back (its fall's shot over): turning round the hand toward the game's camera (this frame's, as it is
      // before the shot takes it), part of the way
      if (st.walkDir === -1 && !fall && fallW < 0.5) returnT += dt;
      if (returnT > 0) {
        const f = easeSoft(Math.min(1, returnT / Math.max(1e-3, S.returnTime)));
        const a0 = Math.atan2(_pos.z - _look.z, _pos.x - _look.x);
        let da = Math.atan2(camera.position.z - _look.z, camera.position.x - _look.x) - a0;
        da = Math.atan2(Math.sin(da), Math.cos(da)); // the short way round
        const a = a0 + da * S.returnTurn * f;
        const rad = Math.hypot(_pos.x - _look.x, _pos.z - _look.z);
        const toY = Math.max(camera.position.y, st.tableY + S.height); // its height, not below the shot's
        _pos.set(_look.x + Math.cos(a) * rad, _pos.y + (toY - _pos.y) * S.returnRise * f, _look.z + Math.sin(a) * rad);
      }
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
    const e = active || holdT > 0 ? easeDrama(w) : easeSoft(w); // in: dramatic; back out: gentle
    // the move in: from further out and higher, craning down and pushing in on the shot
    _final.copy(shotPos);
    if (approach > 0) {
      _away.subVectors(shotPos, shotLook);
      _final.addScaledVector(_away, S.approachPush * approach);
      _final.y += S.approachCrane * approach;
    }
    _m.lookAt(_final, shotLook, _up);
    _q.setFromRotationMatrix(_m);
    if (approach > 0) {
      _fwd.set(0, 0, -1).applyQuaternion(_q);
      _q.premultiply(_qr.setFromAxisAngle(_fwd, S.approachRoll * approach * side)); // tilted, levelling
    }
    camera.position.lerp(_final, e);
    camera.quaternion.slerp(_q, e);
    if (tableY !== null) camera.position.y = Math.max(camera.position.y, tableY + S.minHeight * e); // never under the table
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
    approach = 0;
    fallW = 0;
    returnT = 0;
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
