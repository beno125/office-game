/**
 * The car's suspension, seen: the body (and all on it: windows, lights, cage, light bars) moves on springs over the
 * wheels, which stay as they are. It dives under braking, squats as it pulls away, leans out of a turn, sinks on a
 * landing (and rises in the air), each a damped spring that swings back a little and settles. The coil springs
 * between the axles and the body stretch and squash with it. Only the look: physics, collisions and the car's
 * own pose are untouched.
 *
 * Everything comes from how the car itself moves (its root's world position, frame to frame), so it works the same
 * for the player's car and the rivals', in every scene: accelerations are taken in car lengths per s², so a small
 * car and a big one swing alike.
 *
 * createCarSuspension({ THREE, root }) once the model is in (root: the car's top object, the one the game moves);
 * returns { update(dt), reset(), dispose() } or null (no wheels found, or CAR_SUSPENSION.enabled is false).
 */

/** Tuning. `enabled: false` turns it all off (the model left exactly as loaded). */
export const CAR_SUSPENSION = {
  enabled: true,
  freq: 1.9, // Hz: how fast the body swings
  damping: 0.32, // of critical (1: no swing back; lower: more bounce)
  pitchGain: 0.011, // rad per (car lengths / s²) along the car: dive / squat
  rollGain: 0.0075, // rad per (car lengths / s²) across it: the lean out of a turn (was 0.0055)
  heaveGain: 0.006, // car lengths per (car lengths / s²) up: sinking on a landing, rising in the air
  maxPitch: 0.075, // rad (~4.3°)
  maxRoll: 0.11, // rad (~6.3°; was 0.085, ~4.9°)
  maxHeave: 0.035, // car lengths (each way)
  smooth: 0.05, // s: the accelerations' smoothing (the frame-to-frame noise out)
  jumpAt: 1.5, // car lengths moved in a frame: a respawn / teleport (starts over, no jolt)
};

const UNSPRUNG = [/^wheel(fl|fr|rl|rr)$/i, /^fork/i, /mainaxis$/i, /suspensionbase$/i, /^canon-/i];
const SPRING = /^suspension(front|rear)$/i;
const SPRUNG_NAME = "carSprungBody";

export function createCarSuspension({ THREE, root, settings = CAR_SUSPENSION }) {
  const S = settings;
  if (!S.enabled || !root) return null;
  const wheels = ["wheelFL", "wheelFR", "wheelRL", "wheelRR"].map((n) => root.getObjectByName(n));
  if (wheels.some((w) => !w) || !wheels[0].parent) return null;
  const model = wheels[0].parent; // the model's own node: body parts and wheels side by side under it

  // The parts' bounds in the model's space (their own matrices).
  const _box = new THREE.Box3();
  const boundsOf = (o) => {
    _box.makeEmpty();
    o.updateMatrix();
    const m = o.matrix;
    if (o.geometry) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      _box.copy(o.geometry.boundingBox).applyMatrix4(m);
    }
    return _box.clone();
  };
  const wheelBoxes = wheels.map(boundsOf);
  const wc = wheelBoxes.map((b) => b.getCenter(new THREE.Vector3()));
  const frontZ = (wc[0].z + wc[1].z) / 2;
  const rearZ = (wc[2].z + wc[3].z) / 2;
  const lengthLocal = Math.max(1e-3, Math.abs(frontZ - rearZ)); // the wheelbase: the car's length here

  // The sprung group: an outer one at the pivot (moved), an inner one taking the pivot back off (holding the parts).
  let outer = model.getObjectByName(SPRUNG_NAME); // a clone of a car already set up has it
  let inner = outer ? outer.children[0] : null;
  const springs = [];
  if (!outer) {
    let bodyBox = null;
    const sprung = [];
    for (const o of [...model.children]) {
      if (UNSPRUNG.some((re) => re.test(o.name || ""))) continue;
      if (SPRING.test(o.name || "")) {
        springs.push(o);
        continue;
      }
      if (o.isPoints) continue; // hidden helpers
      sprung.push(o);
      if (/^body$/i.test(o.name || "")) bodyBox = boundsOf(o);
    }
    const wheelY = wc.reduce((s, c) => s + c.y, 0) / 4;
    const bodyY = bodyBox ? bodyBox.getCenter(new THREE.Vector3()).y : wheelY + lengthLocal * 0.3;
    const pivot = new THREE.Vector3((wc[0].x + wc[1].x + wc[2].x + wc[3].x) / 4, (wheelY + bodyY) / 2, (frontZ + rearZ) / 2);
    outer = new THREE.Group();
    outer.name = SPRUNG_NAME;
    outer.position.copy(pivot);
    outer.userData.pivot = pivot.clone();
    inner = new THREE.Group();
    inner.position.copy(pivot).negate();
    outer.add(inner);
    model.add(outer);
    for (const o of sprung) inner.add(o); // the same transforms: outer · inner is nothing at rest
    // Each coil spring hung from a pivot at its bottom (on the axle), stretched up to the body.
    for (const o of springs) {
      const b = boundsOf(o);
      const bottom = new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2);
      const g = new THREE.Group();
      g.name = `${o.name}Pivot`;
      g.position.copy(bottom);
      g.userData.springLen = Math.max(1e-3, b.max.y - b.min.y);
      model.add(g);
      g.attach(o);
    }
  }
  const pivot = outer.userData.pivot;
  const springPivots = model.children.filter((o) => o.userData && o.userData.springLen);

  // State: pitch (about the model's x), roll (about its z), heave (up, car lengths); each with its speed.
  const st = { p: 0, pv: 0, r: 0, rv: 0, h: 0, hv: 0 };
  const prevPos = new THREE.Vector3();
  const prevVel = new THREE.Vector3();
  const acc = new THREE.Vector3(); // smoothed, world, car lengths / s²
  let have = 0; // 0: no position yet, 1: a position, 2: a velocity too
  const _pos = new THREE.Vector3();
  const _vel = new THREE.Vector3();
  const _a = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _scale = new THREE.Vector3();

  function spring(x, v, target, w, z, dt) {
    const a = w * w * (target - x) - 2 * z * w * v;
    v += a * dt;
    return [x + v * dt, v];
  }

  function update(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.05);
    root.updateMatrixWorld();
    model.matrixWorld.decompose(_pos, _q, _scale);
    const lenWorld = lengthLocal * Math.abs(_scale.z || 1);
    _pos.setFromMatrixPosition(root.matrixWorld);
    if (have > 0 && _pos.distanceTo(prevPos) > S.jumpAt * lenWorld) have = 0; // teleported: start over
    if (have === 0) {
      prevPos.copy(_pos);
      have = 1;
      return;
    }
    _vel.copy(_pos).sub(prevPos).divideScalar(dt * lenWorld);
    prevPos.copy(_pos);
    if (have === 1) {
      prevVel.copy(_vel);
      have = 2;
      return;
    }
    _a.copy(_vel).sub(prevVel).divideScalar(dt);
    prevVel.copy(_vel);
    acc.lerp(_a, 1 - Math.exp(-dt / Math.max(1e-3, S.smooth)));
    // into the model's own axes (x across, y up, z along)
    _a.copy(acc).applyQuaternion(_q.invert());
    const w = 2 * Math.PI * S.freq;
    const z = S.damping;
    // the end the car speeds toward rises (a squat pulling away, a dive braking); the side it turns toward rises
    // (leaning out); a push up sinks it
    // (each eased toward its limit, not stopped at it)
    [st.p, st.pv] = spring(st.p, st.pv, soft(-S.pitchGain * _a.z, S.maxPitch), w, z, dt);
    [st.r, st.rv] = spring(st.r, st.rv, soft(S.rollGain * _a.x, S.maxRoll), w, z, dt);
    [st.h, st.hv] = spring(st.h, st.hv, -S.heaveGain * _a.y, w, z, dt);
    clamp("p", "pv", S.maxPitch);
    clamp("r", "rv", S.maxRoll);
    clamp("h", "hv", S.maxHeave);
    apply();
  }
  function soft(x, max) {
    return max * Math.tanh(x / max);
  }
  function clamp(k, kv, max) {
    if (st[k] > max) {
      st[k] = max;
      if (st[kv] > 0) st[kv] = 0;
    } else if (st[k] < -max) {
      st[k] = -max;
      if (st[kv] < 0) st[kv] = 0;
    }
  }
  function apply() {
    const lift = st.h * lengthLocal;
    outer.position.set(pivot.x, pivot.y + lift, pivot.z);
    outer.rotation.set(st.p, 0, st.r);
    // Each spring: from its bottom to the body above it, which rose (or sank) by the heave and the tilts there.
    for (const g of springPivots) {
      const L = g.userData.springLen;
      const dy = lift - st.p * (g.position.z - pivot.z) + st.r * (g.position.x - pivot.x);
      g.scale.y = Math.max(0.2, (L + dy) / L);
    }
  }
  /** Back to rest at once (a respawn, a scene reset). */
  function reset() {
    st.p = st.pv = st.r = st.rv = st.h = st.hv = 0;
    acc.set(0, 0, 0);
    have = 0;
    apply();
  }
  function dispose() {
    reset();
  }
  return { update, reset, dispose, state: st };
}
