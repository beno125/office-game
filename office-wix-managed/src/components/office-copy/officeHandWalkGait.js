/**
 * The hand's walk, on its fingers: a procedural gait for its skeleton (5 fingers of 3 bones each, their roots
 * on the hand's `handWalk` node), used only while the hand walks (in place of its ArmatureAction loop).
 *
 * Each finger steps in a cycle: planted, it pulls (the front fingers: reached out ahead, then drawn in, curling,
 * dragging the hand on) or pushes back (the side ones, thumb and little finger: swept from ahead to behind);
 * then it lifts, tucks and swings forward to plant again. The fingers are out of step with each other (a
 * crawl: diagonal pairs together, the middle one between), and the palm bobs with the steps.
 *
 * The pace follows the hand's own speed (its node's movement), so a slow motion slows the steps too and the
 * walk back runs the steps the other way; the steps shrink as the hand slows to a stop (the turn round and
 * the end), so it lands in its rest pose without a jump.
 *
 * createOfficeHandWalkGait({ THREE, part, skinnedMesh }) → { update(dt, walking), reset() } or null.
 * Make it with the bones at rest. update after the animation mixer (the bones are set from their rest pose,
 * whatever the mixer left).
 */

/** Tuning (radians unless noted; the hand is ~1 unit across, its fingers ~1 long). */
export const OFFICE_HAND_WALK_GAIT = {
  enabled: true,
  stride: 1.25, // units the hand travels per step cycle (sets the pace)
  maxRate: 5, // cycles / s at most (was 8: a flicker on the walk back)
  fullSpeed: 4, // units / s: the steps at full size from this speed (smaller below it)
  stance: 0.6, // share of a cycle a finger is planted
  front: { reach: 0.34, pull: 0.3, curl: [0.08, 0.62], lift: 0.55, tuck: 0.5 },
  side: { sweep: 0.42, press: 0.06, curl: 0.22, lift: 0.5, tuck: 0.35 },
  joints: [0.55, 0.9], // a finger's curl shared to its 2nd and 3rd bones
  bob: 0.055, // units: the palm's rise and fall with the steps
  blendIn: 0.12, // s
  smooth: 0.08, // s: the speed's smoothing
  // each finger's place in the cycle (diagonal pairs together, the middle between), by root bone name
  offsets: { Bone006: 0, Bone009: 0.04, Bone003: 0.5, Bone012: 0.54, Bone: 0.26 },
};

export function createOfficeHandWalkGait({ THREE, part, skinnedMesh, settings = OFFICE_HAND_WALK_GAIT }) {
  const S = settings;
  if (!S.enabled || !part || !skinnedMesh?.skeleton) return null;
  const bones = skinnedMesh.skeleton.bones;
  const roots = bones.filter((b) => !b.parent || !b.parent.isBone);
  if (!roots.length) return null;

  // Rest pose (the bones as they are now: the caller puts them at rest first; was skeleton.pose(), which moved the
  // hand aside), and each finger's axes in its bones' own frames.
  part.updateMatrixWorld(true);
  const partInvQ = part.getWorldQuaternion(new THREE.Quaternion()).invert();
  const up = new THREE.Vector3(0, 1, 0);
  const _wq = new THREE.Quaternion();
  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const fingers = [];
  for (const root of roots) {
    const chain = [root];
    for (let b = root; ; ) {
      const next = b.children.find((c) => c.isBone);
      if (!next) break;
      chain.push(next);
      b = next;
    }
    if (chain.length < 2) continue;
    // its direction (root to tip) in the hand's space, flat
    const tip = chain[chain.length - 1];
    part.worldToLocal(root.getWorldPosition(_a));
    part.worldToLocal(tip.getWorldPosition(_b));
    const dir = _b.clone().sub(_a);
    dir.y = 0;
    if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1);
    dir.normalize();
    const isSide = Math.abs(dir.x) > Math.abs(dir.z) * 1.1 || dir.z < -0.2; // pointing out sideways / back
    // lift axis: a + rotation about it raises the tip (in the hand's space)
    const lift = new THREE.Vector3().crossVectors(dir, up).normalize();
    const bonesInfo = chain.map((bone) => {
      bone.getWorldQuaternion(_wq);
      const inHand = partInvQ.clone().multiply(_wq); // the bone's rest rotation in the hand's space
      const toLocal = inHand.clone().invert();
      return {
        bone,
        restQ: bone.quaternion.clone(),
        restP: bone.position.clone(),
        liftLocal: lift.clone().applyQuaternion(toLocal).normalize(),
        upLocal: up.clone().applyQuaternion(toLocal).normalize(),
      };
    });
    // the root's parent space (the hand's node): its up for the palm's bob
    const parentUp = up.clone();
    if (root.parent && root.parent !== part) {
      root.parent.getWorldQuaternion(_wq);
      parentUp.applyQuaternion(partInvQ.clone().multiply(_wq).invert());
    }
    const s = root.parent ? root.parent.getWorldScale(new THREE.Vector3()) : new THREE.Vector3(1, 1, 1);
    fingers.push({
      side: isSide,
      sweepSign: Math.sign(dir.x) || 1, // + about up sweeps this side finger's tip backward
      offset: S.offsets[root.name] ?? fingers.length * 0.2,
      bones: bonesInfo,
      bobAxis: parentUp.divideScalar(Math.abs(s.y) || 1),
    });
  }
  if (!fingers.length) return null;

  let cycle = 0;
  let weight = 0;
  let speed = 0; // smoothed, signed (along the hand's z)
  let lastZ = null;
  const _q = new THREE.Quaternion();
  const _q2 = new THREE.Quaternion();
  const smooth = (x) => x * x * (3 - 2 * x);
  const lerp = (a, b, t) => a + (b - a) * t;

  function setBone(bi, liftAngle, yawAngle) {
    _q.setFromAxisAngle(bi.liftLocal, liftAngle);
    if (yawAngle) _q.multiply(_q2.setFromAxisAngle(bi.upLocal, yawAngle));
    bi.bone.quaternion.copy(bi.restQ).multiply(_q);
  }
  function rest() {
    for (const f of fingers) {
      for (const bi of f.bones) {
        bi.bone.quaternion.copy(bi.restQ);
        bi.bone.position.copy(bi.restP);
      }
    }
  }

  function update(dt, walking) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    const z = part.position.z;
    if (!walking) {
      if (weight > 0) {
        weight = 0;
        rest();
      }
      lastZ = null;
      speed = 0;
      return;
    }
    if (dt <= 0) return;
    const v = lastZ === null ? 0 : (z - lastZ) / dt;
    lastZ = z;
    speed += (v - speed) * (1 - Math.exp(-dt / Math.max(1e-3, S.smooth)));
    weight = Math.min(1, weight + dt / S.blendIn);
    const rate = Math.max(-S.maxRate, Math.min(S.maxRate, speed / S.stride));
    cycle += rate * dt;
    // the steps' size: full when walking briskly, shrinking as it slows (turn round, end)
    const amp = weight * smooth(Math.min(1, Math.abs(speed) / S.fullSpeed));
    const F = S.front;
    const D = S.side;
    const st = S.stance;
    let bob = 0;
    for (const f of fingers) {
      let phase = (cycle + f.offset) % 1;
      if (phase < 0) phase += 1;
      let pitch;
      let curl;
      let yaw = 0;
      if (phase < st) {
        // planted: pull (front) / push back (side)
        const s = phase / st;
        if (f.side) {
          yaw = lerp(-D.sweep, D.sweep, s) * f.sweepSign; // its tip from ahead to behind
          pitch = -D.press;
          curl = D.curl;
        } else {
          pitch = lerp(F.reach, -F.pull, s);
          curl = lerp(F.curl[0], F.curl[1], s);
        }
      } else {
        // in the air: lift, tuck, swing forward
        const u = (phase - st) / (1 - st);
        const e = smooth(u);
        const arc = Math.sin(Math.PI * u);
        if (f.side) {
          yaw = lerp(D.sweep, -D.sweep, e) * f.sweepSign; // back ahead
          pitch = D.lift * arc;
          curl = D.curl + D.tuck * arc;
        } else {
          pitch = lerp(-F.pull, F.reach, e) + F.lift * arc;
          curl = lerp(F.curl[1], F.curl[0], e) + F.tuck * arc;
        }
        bob += arc; // a finger off the table: the palm dips a little
      }
      const b = f.bones;
      setBone(b[0], pitch * amp, yaw * amp);
      for (let j = 1; j < b.length; j++) setBone(b[j], -curl * (S.joints[j - 1] ?? 1) * amp, 0);
    }
    // the palm rises as the planted fingers pull (most in the air: lowest)
    const air = bob / fingers.length; // 0..~0.4
    const lift = S.bob * amp * (0.5 - air * 1.6);
    for (const f of fingers) {
      const r = f.bones[0];
      r.bone.position.copy(r.restP).addScaledVector(f.bobAxis, lift);
    }
  }
  function reset() {
    weight = 0;
    cycle = 0;
    speed = 0;
    lastZ = null;
    rest();
  }
  return { update, reset, fingers };
}
