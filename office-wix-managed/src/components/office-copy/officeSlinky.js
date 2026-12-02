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
 * wobbles. Its stacks block the car (round colliders, in officeSceneModule.js); touching one is a hit.
 *
 * How hard the car hits decides the move: a soft hit only tips the top over part of the way and it falls
 * back; a hard one flips it over, further the harder. The first flip always goes the same way (`firstDir`:
 * onto the desk, not off its back edge) and completes (all the rings run over, it stands as one stack again
 * there); from then on it goes the way the car drives, and a flip completes only if the hit was hard enough
 * (`completeAt`), else it stays an arch.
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
  segments: [40, 8], // (was [40, 6]: a rounder tube for the grooves' shading)
  /** Its colours along the coil (cycled smoothly, `cycles` times end to end). */
  colors: ["#ec3048", "#f5762a", "#f8cf36", "#9fd33b", "#35c99a", "#5cd3d2", "#f0507a"],
  cycles: 2,
  roughness: 0.32,
  /** Self-light in each ring's own colour (× its colour): bright plastic even on the dim desk, the colours unchanged. */
  selfLit: 0.35,
  /**
   * Depth on the stack (it looked flat standing: rings pressed together, evenly lit): each ring darker where it
   * touches the next (the tube's top and bottom), so the gaps between the rings read as grooves; and darker
   * toward its outline (where the surface turns away from the view), so the coil's shape stands out; and its
   * inner side (facing the coil's middle) in shadow, so the inside of the stack looks deep.
   */
  groove: 0.6, // darkening where a ring meets the next (0: none)
  groovePow: 1.6, // how narrow the grooves are (higher: narrower)
  outline: 0.5, // darkening toward the outline (0: none)
  outlinePow: 2.2, // how close to the edge it starts (higher: only the very edge)
  inner: 0.8, // darkening on each ring's inner side (facing the coil's middle): the inside in shadow (0: none)
  /** A flip: how far the end lands (stack to stack, × the ring's diameter), and its shape. */
  step: 1.55,
  archShare: 0.34, // the share of the rings in the arch once landed (the rest split between the stacks)
  tipSec: 0.5, // the end lifting, arcing over and landing
  settleSec: 0.45, // the rings running over to the new stack
  /** The arch's height above the stacks' tops (× the step), at rest. */
  archHeight: 0.55,
  /** The wobble after landing: start (share of the arch's height), frequency (Hz), fade (1 / s). */
  wobble: { amount: 0.22, sway: 0.12, freq: 2.6, fade: 2.2 },
  /** A hit: the car touching a stack at at least this speed (units / s). */
  hitMinSpeed: 0.6,
  /** The stacks' colliders: the rings' outer radius (ring + tube) plus this (0: exactly the drawn rings; was 0.04). */
  blockPad: 0,
  /** The first move goes this way (x / z): diagonally off the dock's front toward the desk's front and the duck's
   * side (the gumball machine's way), whatever the car's direction. */
  firstDir: [1, 1],
  /** If the car stands on that landing: turned this much (degrees, in this order) away from it; if all those are
   * on the car too, it lands on the first way anyway (its collider then pushes the car aside). */
  firstTurns: [12, -12, 24, -24],
  /** A hit at this share of the car's top speed or more flips it over; a softer one only tips it (and it falls back). */
  fullFlipAt: 0.2,
  /** A tip: how far over it gets (share of the flip's arc) from the softest hit to one just short of a flip. */
  tipReach: [0.22, 0.72],
  /** A flip: how far it lands (× the ring's diameter) from a just-hard-enough hit to one at top speed. */
  stepByHit: [1.3, 2.0],
  /** From the second flip: a hit this hard (share of top speed) or more completes it; softer ones leave an arch. (The first always completes.) */
  completeAt: 0.45,
  /** The first move: this many flips in a row (each completing), the same way, so it gets further onto the desk. */
  firstFlips: 2,
  /** Completing: the rest of the rings run over through the arch, then its tail lifts and goes over (seconds; the run's share). */
  completeSec: 0.75,
  completeRunShare: 0.4,
  /** A walk: stacks closer than this (× diameter) along the car's way count as side by side; it walks from the one hit. */
  sideHitShare: 0.5,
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
  /** Its moves keep out of other things' physics bodies: the flying end and the arch checked at these points along their
   * way, as balls of this × the ring's radius (the landing stack: its whole cylinder). */
  pathSamples: 7,
  pathBall: 0.6,
  /** The arch checked this much higher than at rest (its wobble). */
  pathArchLift: 1.25,
  /** The flying end's height over its way (× the flip's length), the highest that is clear (lower under a screen). */
  arcs: [0.75, 0.55, 0.4],
  /** A landing keeps this clear of the car's footprint. */
  carGap: 0.1,
};

const _ease = (t) => t * t * (3 - 2 * t);

/**
 * @param {object} o
 * @param {typeof import("three")} o.THREE
 * @param {import("three").Scene} o.scene
 * @param {(x: number, z: number, maxY?: number) => number | null} o.surfaceY  the highest upward surface under (x, z) at or below maxY
 * @param {(x: number, z: number, y: number) => number} o.clearanceAt  the free height above the surface y at (x, z)
 * @param {(x: number, z: number, y0: number, y1: number, r: number, support: number) => boolean} [o.blockedAt]  another
 *   physical thing (its physics body) within r of (x, z) between heights y0 and y1 (things whose top is at most `support`,
 *   what it stands on, don't count)
 */
export function createOfficeSlinky({ THREE, scene, surfaceY, clearanceAt, blockedAt = () => false }) {
  const C = OFFICE_SLINKY;
  const N = C.rings;
  const D = C.radius * 2;

  // ---- the rings ----
  const geo = new THREE.TorusGeometry(C.radius, C.tube, C.segments[1], C.segments[0]); // in its XY plane, axis +z
  const mat = new THREE.MeshStandardMaterial({ roughness: C.roughness, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    // the ring's own normal (before the instance's turn): its z is along the ring's axis, toward the next ring
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRingN;\nvarying vec2 vRingP;")
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nvRingN = normal;\nvRingP = position.xy;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vRingN;\nvarying vec2 vRingP;")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
      #ifdef USE_COLOR
        totalEmissiveRadiance += vColor.rgb * ${C.selfLit.toFixed(3)};
      #endif`,
      )
      .replace(
        "#include <opaque_fragment>",
        `{
        float ringZ = abs(normalize(vRingN).z);
        float grooveShade = 1.0 - ${C.groove.toFixed(3)} * pow(ringZ, ${C.groovePow.toFixed(3)});
        float facing = abs(dot(normalize(normal), normalize(vViewPosition)));
        float outlineShade = 1.0 - ${C.outline.toFixed(3)} * pow(1.0 - facing, ${C.outlinePow.toFixed(3)});
        vec3 rn = normalize(vRingN);
        float outward = dot(rn.xy, normalize(vRingP)); // 1 facing out of the coil, -1 facing its middle
        float innerShade = 1.0 - ${C.inner.toFixed(3)} * smoothstep(0.1, -0.8, outward);
        outgoingLight *= grooveShade * outlineShade * innerShade;
      }
      #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => "officeSlinkySelfLitDepth";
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
    mode: "stack", // "stack" | "tip" | "flip" | "complete" | "gather" | "arch"
    t: 0, // the move's time (0..1 over tip + settle)
    speed: 1,
    wobT: 99, // since the last landing (the wobble)
    wobAmp: 0,
    cool: 0,
    dirty: true,
    next: null, // after a gather: the flip to do
    swapped: false, // the stacks' roles swapped (a walk): rings counted from the other end
    tipTo: 0, // a tip: the move time it reaches before falling back
    tipBack: false,
    flipped: false, // a full flip has happened (then it goes the car's way)
    complete: false, // this flip goes on to complete (one stack at the landing)
    chain: 0, // the first move: { left, dir, speed, prefer } for the flips still to go, else 0
    c: 0, // completing: 0..1
    arc: 0.75, // this flip's flying-end height (× its length)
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
      _E.y = top + (L.y - top) * ue + Math.sin(Math.PI * ue) * len * S.arc;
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

  /** Completing at c (0..1), from A to the landed B: the rings run over, then the tail goes up and over onto B. */
  const _start = new THREE.Vector3();
  const _startDir = new THREE.Vector3();
  function completeShape(c, A, B, out) {
    const nArchEnd = Math.round(N * C.archShare);
    const nSide = (N - nArchEnd) / 2;
    const flat = new THREE.Vector3(B.x - A.x, 0, B.z - A.z);
    const len = flat.length() || 1;
    flat.divideScalar(len);
    out.len = len;
    out.end.copy(B);
    out.endDir.set(0, -1, 0);
    out.landed = true;
    const run = C.completeRunShare;
    if (c < run) {
      // A empties into B through the arch.
      const v = _ease(c / run);
      out.nA = nSide * (1 - v);
      out.nB = N - nArchEnd - out.nA;
      out.start = null;
      return out;
    }
    // The tail: up off A's base, over, down onto B's top (the arch's rings going into B as it shortens).
    const u = (c - run) / (1 - run);
    const ue = u * u * (3 - 2 * u) * 0.35 + u * u * 0.65; // slow lift, quicker fall
    const nArch = nArchEnd * (1 - ue);
    out.nA = 0;
    out.nB = N - nArch;
    const topB = B.y + out.nB * C.pitch;
    _start.set(A.x + (B.x - A.x) * ue, A.y + (topB - A.y) * ue + Math.sin(Math.PI * ue) * len * S.arc * 0.8, A.z + (B.z - A.z) * ue);
    const ang = Math.PI * Math.min(1, ue);
    _startDir.copy(up).multiplyScalar(Math.cos(ang)).addScaledVector(flat, Math.sin(ang));
    out.start = _start;
    out.startDir = _startDir;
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
  const _archPts = new Float32Array(N * 3); // the arch's ring centres (last layout)
  const _archTan = new Float32Array(N * 3); // each one's axis (the coil's direction there; the ring is square to it)
  let _archN = 0;
  const _cfg = { nA: N, nB: 0, end: new THREE.Vector3(), endDir: new THREE.Vector3(), len: 1, start: null, startDir: null };
  function setRing(i, pos, tangent) {
    _q.setFromUnitVectors(_z, tangent);
    _m.compose(pos, _q, _s);
    // After a walk the stacks swap roles: the rings keep their places along the coil (and their colours).
    mesh.setMatrixAt(S.swapped ? N - 1 - i : i, _m);
  }
  /** A: the first stack's base; B: the second's (landed) or null; cfg: ring counts and the free end. */
  function layout(A, cfg, wob, swayDir) {
    _archN = 0;
    const nA = Math.max(0, cfg.nA);
    const nB = Math.max(0, cfg.nB);
    const iA = Math.round(nA);
    const iB = Math.round(nB);
    const nArch = N - iA - iB;
    let i = 0;
    for (; i < iA; i++) setRing(i, _p.set(A.x, A.y + (i + 0.5) * C.pitch, A.z), up);
    if (nArch > 0) {
      // The arch leaves A's top going up (completing: its tail, wherever it has got to, in its own direction).
      const topA = cfg.start ? cfg.start.clone() : new THREE.Vector3(A.x, A.y + iA * C.pitch, A.z);
      const startTan = cfg.start ? cfg.startDir : up;
      const endP = cfg.end.clone();
      const endTan = cfg.endDir; // the coil's direction arriving at the end
      if (cfg.landed) endP.y += iB * C.pitch;
      let h = Math.max(D * 0.4, cfg.len * C.archHeight) * (1 + wob);
      if (cfg.start) h = Math.min(h, topA.distanceTo(endP) * 0.6); // a short arch (the tail near the end): no loop
      curve.v0.copy(topA);
      curve.v1.copy(topA).addScaledVector(startTan, h);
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
        _archPts[_archN * 3] = _p.x;
        _archPts[_archN * 3 + 1] = _p.y;
        _archPts[_archN * 3 + 2] = _p.z;
        _archTan[_archN * 3] = _tan.x;
        _archTan[_archN * 3 + 1] = _tan.y;
        _archTan[_archN * 3 + 2] = _tan.z;
        _archN++;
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
  const _avoid = { x: 0, z: 0, sa: 0, ca: 1, hl: -1, hw: -1 }; // the car's footprint (no landing on it)
  function onCar(x, z) {
    if (_avoid.hl < 0) return false;
    const dx = x - _avoid.x;
    const dz = z - _avoid.z;
    const f = dx * _avoid.sa + dz * _avoid.ca; // along the car
    const sd = dx * _avoid.ca - dz * _avoid.sa; // across it
    const ef = f - Math.max(-_avoid.hl, Math.min(_avoid.hl, f));
    const es = sd - Math.max(-_avoid.hw, Math.min(_avoid.hw, sd));
    return Math.hypot(ef, es) < C.radius + C.carGap;
  }
  function footprintY(x, z, maxY) {
    if (onCar(x, z)) return null;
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
  // The flying end of a flip from base toward L, at ue (0..1 of its way): as in shapeAt.
  function flyEnd(base, L, ue, out, arc = S.arc) {
    const top = base.y + N * C.pitch;
    const len = Math.hypot(L.x - base.x, L.z - base.z);
    return out.set(base.x + (L.x - base.x) * ue, top + (L.y - top) * ue + Math.sin(Math.PI * ue) * len * arc, base.z + (L.z - base.z) * ue);
  }
  const _pp = new THREE.Vector3();
  const _b0 = new THREE.Vector3();
  const _b1 = new THREE.Vector3();
  const _b2 = new THREE.Vector3();
  const _b3 = new THREE.Vector3();
  const _bz = new THREE.CubicBezierCurve3(_b0, _b1, _b2, _b3);
  function ballBlocked(p, r, support) {
    return blockedAt(p.x, p.z, p.y - r, p.y + r, r, support);
  }
  // A flip from base to L keeps out of everything else: its flying end (the highest of `arcs` that is clear: under a
  // screen it flies lower), the arch it rests as, the stack it lands as. Returns that arc, or 0 when blocked.
  function pathClear(base, L) {
    const support = Math.max(base.y, L.y) + 0.05; // what it stands on (the dock, the desk)
    const r = C.radius * C.pathBall;
    let arc = 0;
    for (const a of C.arcs) {
      let ok = true;
      for (let k = 1; k <= C.pathSamples && ok; k++) if (ballBlocked(flyEnd(base, L, k / (C.pathSamples + 1), _pp, a), r, support)) ok = false;
      if (ok) {
        arc = a;
        break;
      }
    }
    if (!arc) return 0;
    const nSide = (N * (1 - C.archShare)) / 2;
    const len = Math.hypot(L.x - base.x, L.z - base.z);
    const h = Math.max(D * 0.4, len * C.archHeight) * C.pathArchLift;
    _b0.set(base.x, base.y + nSide * C.pitch, base.z);
    _b3.set(L.x, L.y + nSide * C.pitch, L.z);
    _b1.copy(_b0).addScaledVector(up, h);
    _b2.copy(_b3).addScaledVector(up, h);
    for (let k = 1; k <= C.pathSamples; k++) if (ballBlocked(_bz.getPoint(k / (C.pathSamples + 1), _pp), r, support)) return 0;
    return blockedAt(L.x, L.z, L.y + 0.05, L.y + N * C.pitch, C.radius + C.tube, support) ? 0 : arc;
  }
  function landingFor(base, dir, prefer) {
    const ks = [];
    for (let k = prefer; k >= 1.1; k -= 0.15) ks.push(k);
    for (let k = prefer + 0.15; k < C.maxStep; k += 0.15) ks.push(k);
    ks.push(C.maxStep);
    for (const k of ks) {
      const x = base.x + dir.x * D * k;
      const z = base.z + dir.z * D * k;
      const y = footprintY(x, z, base.y + C.blockRise);
      if (y == null) continue;
      if (y - base.y > C.blockRise) continue;
      const L = new THREE.Vector3(x, y, z);
      L.arc = pathClear(base, L);
      if (!L.arc) continue;
      return L;
    }
    return null;
  }
  function startFlip(dirs, speed, prefer, complete) {
    let L = null;
    let way = null;
    for (const d of dirs) if ((L = landingFor(S.a, d, prefer))) {
      way = d;
      break;
    }
    if (!L && (!S.flipped || S.chain)) {
      // The first move (both its flips): on its own way even with the car there.
      const hl = _avoid.hl;
      _avoid.hl = -1;
      L = landingFor(S.a, dirs[0], prefer);
      _avoid.hl = hl;
      way = dirs[0];
    }
    if (!L) {
      S.wobT = 0;
      S.wobAmp = 0.5; // blocked: only a shake
      S.mode = "stack";
      S.chain = 0;
      return;
    }
    if (!S.flipped) S.chain = { left: C.firstFlips - 1, dir: way, speed, prefer }; // the first move: more flips the same way
    S.b = L;
    S.arc = L.arc || C.arcs[0];
    S.mode = "flip";
    S.t = 0;
    S.speed = speed;
    S.complete = complete || !S.flipped || !!S.chain; // the first move's flips always complete
    S.flipped = true;
  }
  // A soft hit: the top goes part of the way over (toward where a flip would land), then falls back.
  function startTip(dirs, speed, reach) {
    let L = null;
    for (const d of dirs) if ((L = landingFor(S.a, d, C.stepByHit[0]))) break;
    const dir = dirs[0];
    S.b = L || new THREE.Vector3(S.a.x + dir.x * D * C.step, S.a.y, S.a.z + dir.z * D * C.step);
    S.arc = (L && L.arc) || C.arcs[0];
    // It leans only as far as it is clear (its top end, along the flip's way).
    const r = C.radius * C.pathBall;
    const support = S.a.y + 0.05;
    for (let k = 1; k <= C.pathSamples; k++) {
      const ue = (k / C.pathSamples) * reach;
      if (ballBlocked(flyEnd(S.a, S.b, ue, _pp), r, support)) {
        reach = Math.max(0.05, ue - reach / C.pathSamples);
        break;
      }
    }
    S.mode = "tip";
    S.t = 0;
    S.tipTo = reach * (C.tipSec / (C.tipSec + C.settleSec));
    S.tipBack = false;
    S.speed = speed;
  }
  const _first = new THREE.Vector3(C.firstDir[0], 0, C.firstDir[1]).normalize();
  const _firsts = [_first, ...C.firstTurns.map((deg) => _first.clone().applyAxisAngle(up, (deg * Math.PI) / 180))];
  function onHit(dir, carSpeed, maxSpeed, which) {
    const hard = Math.min(1, carSpeed / Math.max(0.01, maxSpeed)); // 0..1: the car's speed, of its top speed
    const speed = 1 + (C.hitSpeedUp - 1) * hard;
    const full = hard >= C.fullFlipAt;
    const over = full ? (hard - C.fullFlipAt) / Math.max(0.01, 1 - C.fullFlipAt) : hard / C.fullFlipAt; // 0..1 within its range
    if (S.mode === "stack") {
      const way = S.flipped ? [dir] : _firsts;
      if (full) startFlip(way, speed, C.stepByHit[0] + (C.stepByHit[1] - C.stepByHit[0]) * over, hard >= C.completeAt);
      else startTip(way, speed, C.tipReach[0] + (C.tipReach[1] - C.tipReach[0]) * over);
    } else if (S.mode === "arch" && !full) {
      // Too soft to walk it: the arch only bounces.
      S.wobT = 0;
      S.wobAmp = 0.4 + 0.6 * over;
    } else if (S.mode === "arch") {
      // Walk: gather onto the stack further along the car's way (hit from the side: the one it hit), then flip on from there.
      const da = S.a.x * dir.x + S.a.z * dir.z;
      const db = S.b.x * dir.x + S.b.z * dir.z;
      const ontoB = Math.abs(db - da) < D * C.sideHitShare ? which === 1 : db > da;
      if (ontoB) {
        // The rings are already shared; swap which stack is "A" so the gather runs onto the front one.
        const t = S.a;
        S.a = S.b;
        S.b = t;
        S.swapped = !S.swapped;
      }
      S.mode = "gather";
      S.t = 1;
      S.speed = speed;
      S.next = { dir: dir.clone(), speed, prefer: C.stepByHit[0] + (C.stepByHit[1] - C.stepByHit[0]) * over, complete: hard >= C.completeAt };
    }
  }

  // ---- hits (from the car's collision with a stack) ----
  const _dir = new THREE.Vector3();
  /**
   * The car touched stack `which` (0: a, 1: b; from blockers(); -1: the arch), driving along (dx, dz) at carSpeed (units / s);
   * car: its footprint (centre x / z, heading angle, half length hl, half width hw), kept clear of the landing.
   */
  function hit(dx, dz, carSpeed, carMaxSpeed, which = 0, car = null) {
    if (S.cool > 0 || carSpeed < C.hitMinSpeed || !(S.mode === "stack" || S.mode === "arch")) return;
    if (which < 0) {
      // The arch hit: counts as a hit on the stack nearer the car.
      which = car && S.b && Math.hypot(car.x - S.b.x, car.z - S.b.z) < Math.hypot(car.x - S.a.x, car.z - S.a.z) ? 1 : 0;
    }
    if (car) {
      _avoid.x = car.x;
      _avoid.z = car.z;
      _avoid.sa = Math.sin(car.angle);
      _avoid.ca = Math.cos(car.angle);
      _avoid.hl = car.hl;
      _avoid.hw = car.hw;
    } else _avoid.hl = -1;
    _dir.set(dx, 0, dz);
    if (_dir.lengthSq() < 1e-6) return;
    onHit(_dir.normalize(), carSpeed, carMaxSpeed, which);
    S.cool = C.cooldownSec;
  }
  /**
   * The arch's rings now: their centres and axes (x y z each), count, and their outer radius (ring + tube): the car
   * stops at them and they take its hits; their physics bodies are made from them.
   */
  const _arch = { pts: _archPts, tan: _archTan, count: 0, r: C.radius + C.tube, tube: C.tube };
  function archRings() {
    _arch.count = S.mode === "stack" ? 0 : _archN;
    return _arch;
  }
  /** The stacks' colliders now: centre, base y, top y, radius, which stack. */
  const _blockers = [
    { x: 0, z: 0, y: 0, top: 0, r: 0, which: 0 },
    { x: 0, z: 0, y: 0, top: 0, r: 0, which: 1 },
  ];
  const _blockOut = [];
  function blockers() {
    _blockOut.length = 0;
    const r = C.radius + C.tube + C.blockPad;
    const minTop = 5 * C.pitch; // a stack with only a few rings still blocks like a low ring
    const put = (k, B, n) => {
      const o = _blockers[k];
      o.x = B.x;
      o.z = B.z;
      o.y = B.y;
      o.top = B.y + Math.max(minTop, n * C.pitch);
      o.r = r;
      _blockOut.push(o);
    };
    if (S.mode !== "complete" || _cfg.nA >= 1) put(0, S.a, S.mode === "stack" || S.mode === "tip" ? N : Math.max(0, _cfg.nA));
    if (S.b && (S.mode === "arch" || S.mode === "gather" || S.mode === "complete" || (S.mode === "flip" && _cfg.landed))) put(1, S.b, Math.max(0, _cfg.nB));
    return _blockOut;
  }

  // ---- per frame ----
  const _sway = new THREE.Vector3();
  function update(dt) {
    if (!(dt > 0)) return;
    if (S.cool > 0) S.cool -= dt;
    const busy = S.mode === "flip" || S.mode === "complete" || S.mode === "gather" || S.mode === "tip" || S.wobT < 4;
    if (!busy && !S.dirty) return;
    S.dirty = false;
    const total = C.tipSec + C.settleSec;
    if (S.mode === "flip") {
      S.t = Math.min(1, S.t + (dt * S.speed) / total);
      if (S.t >= 1) {
        if (S.complete) {
          S.mode = "complete";
          S.c = 0;
        } else {
          S.mode = "arch";
          S.wobT = 0;
          S.wobAmp = 1;
        }
      }
    } else if (S.mode === "complete") {
      S.c = Math.min(1, S.c + (dt * S.speed) / C.completeSec);
      if (S.c >= 1) {
        // One stack at the landing: it becomes stack A (its rings counted from the other end now).
        S.a = S.b;
        S.b = null;
        S.swapped = !S.swapped;
        S.mode = "stack";
        S.wobT = 0;
        S.wobAmp = 0.5; // it settles with a shake
        const ch = S.chain;
        if (ch && ch.left > 0) {
          ch.left--;
          startFlip([ch.dir], ch.speed, ch.prefer, true); // on over, the same way
        }
        if (S.chain && S.chain.left <= 0 && S.mode !== "flip") S.chain = 0;
      }
    } else if (S.mode === "tip") {
      if (!S.tipBack) {
        S.t = Math.min(S.tipTo, S.t + (dt * S.speed) / total);
        if (S.t >= S.tipTo) S.tipBack = true;
      } else {
        S.t = Math.max(0, S.t - (dt * 1.4) / total); // falls back (a little quicker: gravity)
        if (S.t <= 0) {
          S.mode = "stack";
          S.b = null;
          S.wobT = 0;
          S.wobAmp = 0.6; // it lands back with a shake
        }
      }
    } else if (S.mode === "gather") {
      S.t = Math.max(0, S.t - (dt * S.speed * 1.3) / total);
      if (S.t <= 0) {
        S.mode = "stack";
        S.b = null;
        const nx = S.next;
        S.next = null;
        if (nx) startFlip([nx.dir], nx.speed, nx.prefer, nx.complete);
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
    if (S.mode === "complete") {
      completeShape(S.c, S.a, S.b, _cfg);
      layout(S.a, _cfg, 0, null);
      return;
    }
    _cfg.start = null;
    shapeAt(S.t, S.a, S.b, _cfg);
    const tipShare = C.tipSec / total;
    _cfg.landed = S.t >= tipShare;
    // The wobble (resting arch): its height bounces, its top sways sideways.
    const wob = S.mode === "arch" ? fade * W.amount * osc : 0; // (a tip: no wobble while it moves)
    _sway.set(-(S.b.z - S.a.z), 0, S.b.x - S.a.x).normalize();
    _cfg.sway = S.mode === "arch" ? fade * W.sway * D * Math.sin(S.wobT * W.freq * Math.PI * 1.3 + 0.7) : 0;
    layout(S.a, _cfg, wob, _sway);
  }

  update(1 / 60); // first layout

  function dispose() {
    mesh.removeFromParent();
    geo.dispose();
    mat.dispose();
  }
  return { mesh, update, hit, blockers, archRings, dispose, state: S };
}
