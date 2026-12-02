/**
 * A rainbow plastic coil spring toy on the office desk (on dockingStationPhysic, beside the duck).
 *
 * At rest it stands as one compact stack of rings. When the car hits it, it flips over the way such a
 * spring does: its top end lifts and arcs over in the direction the car was going, lands a little further
 * on, and part of the rings run over to it, so it ends as two stacks joined by an arch of stretched rings,
 * which then wobbles and settles. Hit again, it "walks": the rings gather onto the stack ahead (the arch's
 * far end comes up and over), then the stack flips forward again in the car's new direction.
 *
 * The motion is an animated shape, not a free physics simulation (a loose chain of rings can't stand up as
 * a stack, and the arch's look depends on it): the spring is two stacks (rings pressed together, flat) and
 * an arch between their tops (a smooth curve, its rings spread evenly along it, each one square to the
 * curve). A flip moves the free end along an arc, then shares the rings between the stacks; the wobble is
 * a damped spring on the arch's height and side sway. The landing spot takes the surface's height there
 * (the dock, the desk); a spot blocked by something tall (the duck) brings it in closer, or the spring only
 * wobbles. It doesn't push the car back (a toy this light wouldn't).
 *
 * Drawn as one InstancedMesh (one torus per ring, a rainbow colour per ring): one draw call, no lights,
 * nothing rebuilt; idle (no car near, no motion) it does nothing a frame.
 */

/** Tuning (world units; the car is ~2.2 wide, ~2 tall). */
export const OFFICE_SLINKY = {
  /** Where it stands: the dock's free top beside the duck (x / z; y from the surface there). */
  position: [12.35, -11.5],
  rings: 36,
  radius: 0.62, // a ring's radius (to its tube's centre)
  tube: 0.017, // a ring's tube radius
  pitch: 0.03, // rings pressed together in a stack (one above the next)
  /** Ring segments (around the ring, around the tube). */
  segments: [40, 6],
  /** Its colours along the coil (cycled smoothly, `cycles` times end to end). */
  colors: ["#ec3048", "#f5762a", "#f8cf36", "#9fd33b", "#35c99a", "#5cd3d2", "#f0507a"],
  cycles: 2,
  roughness: 0.32,
  /** A flip: how far the end lands (stack to stack, × the ring's diameter), and its shape. */
  step: 1.55,
  archShare: 0.34, // the share of the rings in the arch once landed (the rest split between the stacks)
  tipSec: 0.5, // the end lifting, arcing over and landing
  settleSec: 0.45, // the rings running over to the new stack
  /** The arch's height above the stacks' tops (× the step), at rest. */
  archHeight: 0.55,
  /** The wobble after landing: start (share of the arch's height), frequency (Hz), fade (1 / s). */
  wobble: { amount: 0.22, sway: 0.12, freq: 2.6, fade: 2.2 },
  /** A hit: the car within this of a stack (beyond the ring's radius) at at least this speed (units / s). */
  hitReach: 1.0,
  hitMinSpeed: 1.2,
  /** Faster hits flip faster (up to this × at the car's top speed). */
  hitSpeedUp: 1.6,
  cooldownSec: 0.25,
  /** The landing spot counts as blocked if its surface is this much above the stack's (the duck). */
  blockRise: 0.35,
  /** The landing is sampled at the centre and at this many points around the ring (× radius), so no ring sits in the duck or over an edge. */
  footSamples: 8,
  footReach: 1.05,
  /** Samples further apart in height than this mean the landing straddles an edge: try a shorter one. */
  footSpread: 0.12,
  /** Free height a landing needs above the stack's height (so it fits under the screens but not under the duck). */
  headroom: 0.15,
  /** When no landing fits within step × diameter, reach up to this × diameter (e.g. off the dock's edge onto the table). */
  maxStep: 2.3,
};

const _ease = (t) => t * t * (3 - 2 * t);

/**
 * @param {object} o
 * @param {typeof import("three")} o.THREE
 * @param {import("three").Scene} o.scene
 * @param {(x: number, z: number, maxY?: number) => number | null} o.surfaceY  the highest upward surface under (x, z) at or below maxY
 * @param {(x: number, z: number, y: number) => number} o.clearanceAt  the free height above the surface y at (x, z)
 */
export function createOfficeSlinky({ THREE, scene, surfaceY, clearanceAt }) {
  const C = OFFICE_SLINKY;
  const N = C.rings;
  const D = C.radius * 2;

  // ---- the rings ----
  const geo = new THREE.TorusGeometry(C.radius, C.tube, C.segments[1], C.segments[0]); // in its XY plane, axis +z
  const mat = new THREE.MeshStandardMaterial({ roughness: C.roughness, metalness: 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.name = "officeSlinky";
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false; // it moves about (its bounds would go stale)
  const pal = C.colors.map((c) => new THREE.Color(c));
  const col = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const t = ((i / (N - 1)) * C.cycles * pal.length) % pal.length;
    const k = Math.floor(t);
    col.copy(pal[k]).lerp(pal[(k + 1) % pal.length], t - k);
    mesh.setColorAt(i, col);
  }
  mesh.instanceColor.needsUpdate = true;
  scene.add(mesh);

  // ---- state ----
  const up = new THREE.Vector3(0, 1, 0);
  const at = (x, z) => {
    const y = surfaceY(x, z);
    return new THREE.Vector3(x, y == null ? 0 : y, z);
  };
  const S = {
    a: at(C.position[0], C.position[1]), // the stack the rings start on (its base)
    b: null, // the other stack's base (once landed)
    mode: "stack", // "stack" | "flip" | "gather" | "arch"
    t: 0, // the move's time (0..1 over tip + settle)
    speed: 1,
    wobT: 99, // since the last landing (the wobble)
    wobAmp: 0,
    cool: 0,
    dirty: true,
    next: null, // after a gather: the flip to do
    swapped: false, // the stacks' roles swapped (a walk): rings counted from the other end
  };

  /** The shape at move time t (0..1: tip, then settle), from stack base A toward landing base L. */
  const _E = new THREE.Vector3();
  const _endDir = new THREE.Vector3();
  function shapeAt(t, A, L, out) {
    const tipShare = C.tipSec / (C.tipSec + C.settleSec);
    const nArchEnd = Math.round(N * C.archShare);
    const nSide = (N - nArchEnd) / 2;
    const flat = new THREE.Vector3(L.x - A.x, 0, L.z - A.z);
    const len = flat.length() || 1;
    flat.divideScalar(len);
    if (t < tipShare) {
      // The free end: from the top of the full stack, up and over, down onto the landing spot.
      const u = t / tipShare;
      const ue = u * u * (3 - 2 * u) * 0.35 + u * u * 0.65; // slow lift, quicker fall (gravity)
      const top = A.y + N * C.pitch;
      const nArch = Math.min(nArchEnd, nArchEnd * Math.pow(u, 0.6));
      out.nA = N - nArch;
      out.nB = 0;
      _E.set(A.x + (L.x - A.x) * ue, 0, A.z + (L.z - A.z) * ue);
      _E.y = top + (L.y - top) * ue + Math.sin(Math.PI * ue) * len * 0.75;
      // The end ring turns over as it goes (its tangent from up to down, through the flip's direction).
      const ang = Math.PI * Math.min(1, ue * 1.05);
      _endDir.copy(up).multiplyScalar(Math.cos(ang)).addScaledVector(flat, Math.sin(ang));
      out.end.copy(_E);
      out.endDir.copy(_endDir); // the coil's direction arriving at the free end
    } else {
      // Landed: the rings run over to the new stack.
      const v = _ease((t - tipShare) / (1 - tipShare));
      out.nB = nSide * v;
      out.nA = N - nArchEnd - out.nB;
      out.end.copy(L);
      out.endDir.set(0, -1, 0);
    }
    out.len = len;
    return out;
  }

  // ---- placing the rings along the shape ----
  const _m = new THREE.Matrix4();
  const _q = new THREE.Quaternion();
  const _p = new THREE.Vector3();
  const _s = new THREE.Vector3(1, 1, 1);
  const _z = new THREE.Vector3(0, 0, 1);
  const _tan = new THREE.Vector3();
  const curve = new THREE.CubicBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3());
  const _cfg = { nA: N, nB: 0, end: new THREE.Vector3(), endDir: new THREE.Vector3(), len: 1 };
  function setRing(i, pos, tangent) {
    _q.setFromUnitVectors(_z, tangent);
    _m.compose(pos, _q, _s);
    // After a walk the stacks swap roles: the rings keep their places along the coil (and their colours).
    mesh.setMatrixAt(S.swapped ? N - 1 - i : i, _m);
  }
  /** A: the first stack's base; B: the second's (landed) or null; cfg: ring counts and the free end. */
  function layout(A, cfg, wob, swayDir) {
    const nA = Math.max(0, cfg.nA);
    const nB = Math.max(0, cfg.nB);
    const iA = Math.round(nA);
    const iB = Math.round(nB);
    const nArch = N - iA - iB;
    let i = 0;
    for (; i < iA; i++) setRing(i, _p.set(A.x, A.y + (i + 0.5) * C.pitch, A.z), up);
    if (nArch > 0) {
      const topA = new THREE.Vector3(A.x, A.y + iA * C.pitch, A.z);
      const endP = cfg.end.clone();
      const endTan = cfg.endDir; // the coil's direction arriving at the end
      if (cfg.landed) endP.y += iB * C.pitch;
      const h = Math.max(D * 0.4, cfg.len * C.archHeight) * (1 + wob);
      curve.v0.copy(topA);
      curve.v1.copy(topA).addScaledVector(up, h);
      curve.v2.copy(endP).addScaledVector(endTan, -h);
      curve.v3.copy(endP);
      if (swayDir) {
        curve.v1.addScaledVector(swayDir, cfg.sway);
        curve.v2.addScaledVector(swayDir, cfg.sway);
      }
      for (let k = 0; k < nArch; k++, i++) {
        const u = (k + 0.5) / nArch;
        curve.getPointAt(u, _p);
        curve.getTangentAt(u, _tan);
        setRing(i, _p, _tan);
      }
    }
    if (cfg.landed) {
      // The second stack, its rings in order from the top down (the arch's end comes in at its top).
      const B = cfg.end;
      for (let k = 0; k < iB; k++, i++) setRing(i, _p.set(B.x, B.y + (iB - k - 0.5) * C.pitch, B.z), up);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  // ---- moves ----
  // The highest surface under the whole ring, or null when part of it has nothing under it or it straddles an edge.
  function footprintY(x, z, maxY) {
    const r = C.radius * C.footReach;
    const need = N * C.pitch + C.headroom;
    let lo = Infinity;
    let hi = -Infinity;
    for (let i = -1; i < C.footSamples; i++) {
      const ang = (i / C.footSamples) * Math.PI * 2;
      const sx = i < 0 ? x : x + Math.cos(ang) * r;
      const sz = i < 0 ? z : z + Math.sin(ang) * r;
      const y = surfaceY(sx, sz, maxY);
      if (y == null || clearanceAt(sx, sz, y) < need) return null;
      lo = Math.min(lo, y);
      hi = Math.max(hi, y);
    }
    return hi - lo > C.footSpread ? null : hi;
  }
  function landingFor(base, dir) {
    const ks = [];
    for (let k = C.step; k >= 1.1; k -= 0.15) ks.push(k);
    for (let k = C.step + 0.15; k <= C.maxStep; k += 0.15) ks.push(k);
    for (const k of ks) {
      const x = base.x + dir.x * D * k;
      const z = base.z + dir.z * D * k;
      const y = footprintY(x, z, base.y + C.blockRise);
      if (y == null) continue;
      if (y - base.y > C.blockRise) continue;
      return new THREE.Vector3(x, y, z);
    }
    return null;
  }
  function startFlip(dir, speed) {
    const L = landingFor(S.a, dir);
    if (!L) {
      S.wobT = 0;
      S.wobAmp = 0.5; // blocked: only a shake
      S.mode = "stack";
      return;
    }
    S.b = L;
    S.mode = "flip";
    S.t = 0;
    S.speed = speed;
  }
  function onHit(dir, carSpeed, maxSpeed) {
    const speed = 1 + (C.hitSpeedUp - 1) * Math.min(1, carSpeed / Math.max(0.01, maxSpeed));
    if (S.mode === "stack") startFlip(dir, speed);
    else if (S.mode === "arch") {
      // Walk: gather onto the stack further along the car's way, then flip on from there.
      const da = S.a.x * dir.x + S.a.z * dir.z;
      const db = S.b.x * dir.x + S.b.z * dir.z;
      if (db < da) {
        // The rings are already shared; swap which stack is "A" so the gather runs onto the front one.
        const t = S.a;
        S.a = S.b;
        S.b = t;
        S.swapped = !S.swapped;
      }
      S.mode = "gather";
      S.t = 1;
      S.speed = speed;
      S.next = { dir: dir.clone(), speed };
    }
  }

  // ---- per frame ----
  const _carPrev = new THREE.Vector3();
  let _hasPrev = false;
  const _dir = new THREE.Vector3();
  const _sway = new THREE.Vector3();
  function update(dt, car, carMaxSpeed) {
    if (!(dt > 0)) return;
    if (S.cool > 0) S.cool -= dt;
    // The car: its speed from its own movement.
    let carSpeed = 0;
    if (car) {
      if (_hasPrev) {
        _dir.set(car.position.x - _carPrev.x, 0, car.position.z - _carPrev.z);
        carSpeed = _dir.length() / dt;
      }
      _carPrev.copy(car.position);
      _hasPrev = true;
    }
    // A hit (idle or resting arch): the car close enough, fast enough, at the spring's height.
    if (car && S.cool <= 0 && (S.mode === "stack" || S.mode === "arch") && carSpeed > C.hitMinSpeed) {
      const reach = C.radius + C.hitReach;
      const near = (B) =>
        B &&
        Math.hypot(car.position.x - B.x, car.position.z - B.z) < reach &&
        car.position.y - B.y < 1.6 &&
        car.position.y - B.y > -0.8;
      if (near(S.a) || (S.mode === "arch" && near(S.b))) {
        onHit(_dir.normalize(), carSpeed, carMaxSpeed);
        S.cool = C.cooldownSec;
      }
    }
    const busy = S.mode === "flip" || S.mode === "gather" || S.wobT < 4;
    if (!busy && !S.dirty) return;
    S.dirty = false;
    const total = C.tipSec + C.settleSec;
    if (S.mode === "flip") {
      S.t = Math.min(1, S.t + (dt * S.speed) / total);
      if (S.t >= 1) {
        S.mode = "arch";
        S.wobT = 0;
        S.wobAmp = 1;
      }
    } else if (S.mode === "gather") {
      S.t = Math.max(0, S.t - (dt * S.speed * 1.3) / total);
      if (S.t <= 0) {
        S.mode = "stack";
        S.b = null;
        const nx = S.next;
        S.next = null;
        if (nx) startFlip(nx.dir, nx.speed);
      }
    }
    S.wobT += dt;
    const W = C.wobble;
    const fade = Math.exp(-W.fade * S.wobT) * S.wobAmp;
    const osc = Math.sin(S.wobT * W.freq * Math.PI * 2);
    if (S.mode === "stack") {
      _cfg.nA = N;
      _cfg.nB = 0;
      _cfg.landed = false;
      // A blocked hit: the stack only shakes (its top rings sway a little).
      layout(S.a, _cfg, 0, null);
      if (fade > 0.01) {
        for (let i = 0; i < N; i++) {
          const k = (i / N) ** 2 * fade * 0.08 * osc;
          _p.set(S.a.x + k, S.a.y + (i + 0.5) * C.pitch, S.a.z);
          setRing(i, _p, up);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
      return;
    }
    shapeAt(S.t, S.a, S.b, _cfg);
    const tipShare = C.tipSec / total;
    _cfg.landed = S.t >= tipShare;
    // The wobble (resting arch): its height bounces, its top sways sideways.
    const wob = S.mode === "arch" ? fade * W.amount * osc : 0;
    _sway.set(-(S.b.z - S.a.z), 0, S.b.x - S.a.x).normalize();
    _cfg.sway = S.mode === "arch" ? fade * W.sway * D * Math.sin(S.wobT * W.freq * Math.PI * 1.3 + 0.7) : 0;
    layout(S.a, _cfg, wob, _sway);
  }

  update(1 / 60, null, 1); // first layout

  function dispose() {
    mesh.removeFromParent();
    geo.dispose();
    mat.dispose();
  }
  return { mesh, update, dispose, state: S };
}
