/**
 * Black tyre marks on the ground while the tyres squeal (a hard turn at speed): each wheel lays a strip of
 * tread-patterned rubber behind it, which fades out by itself after a few seconds.
 *
 * One mesh for all the marks: a ring buffer of quads (the oldest reused once full), each vertex stamped with its
 * time, so the fade is done on the GPU (nothing rewritten per frame but the new segments). Unlit black with a soft
 * tread (stripes along the strip, soft edges across it), drawn just above the ground with a polygon offset.
 *
 * update(dt, wheels, turn): wheels is [{ x, y, z, on }] (the contact point under each wheel, `on` when it touches
 * the ground); turn is the scene's squeal turn amount (0..1, as handed to the car sound's updateSqueal): marks
 * start past `on` and stop below `off` (the squeal's own thresholds), darker the harder the turn.
 */
import { CAR_ENGINE_SOUND } from "./carEngineSound.js";

/** Tuning (world units of the scene; see scaleSkidMarks). */
export const SKID_MARKS = {
  max: 1600, // segments in the pool (all wheels together)
  width: 0.32, // a mark's width (a tyre's)
  step: 0.12, // a new segment every this much a wheel travels
  breakAt: 1.2, // a wheel jumping further than this in a frame starts a new strip (not a long streak)
  lift: 0.008, // above the ground (plus a polygon offset)
  on: CAR_ENGINE_SOUND.squealOn, // turn amount that starts the marks (the squeal's start) …
  off: CAR_ENGINE_SOUND.squealOff, // … and below which they stop
  opacity: [0.05, 0.38], // the marks' darkness as the squeal starts / ends and at the turn's peak (was [0.08, 0.55])
  peak: 0.85, // turn amount at which a mark is its darkest (from `off` up to this it darkens gradually)
  rise: 0.4, // s: a new squeal's marks darken in over this (faint at its start)
  life: 4.5, // s: gone after this …
  fadeFrom: 2.2, // … fading out from this age
  tread: 9, // tread stripes per unit along the strip
  treadDepth: 0.35, // the stripes' lighter share (was 0.25: a softer tread)
  edge: 0.3, // share of the width (each side) that softens to the edge (was 0.15: softer edges)
};

/** A set for a scene whose cars are `size` times as big (the widths and steps scale). */
export function scaleSkidMarks(size, base = SKID_MARKS) {
  return { ...base, width: base.width * size, step: base.step * size, breakAt: base.breakAt * size, lift: base.lift * size, tread: base.tread / size };
}

const _tw = { inv: null, m: null, box: null, part: null };
/**
 * A tyre's width (world units): `wheel`'s extent across `carRoot` (its local x), from the wheel meshes' own
 * bounds, so whatever way the car faces; times `share` (the tread, not the rounded sides).
 */
export function tyreWidthOf(THREE, carRoot, wheel, share = 0.8) {
  if (!_tw.inv) {
    _tw.inv = new THREE.Matrix4();
    _tw.m = new THREE.Matrix4();
    _tw.box = new THREE.Box3();
    _tw.part = new THREE.Box3();
  }
  carRoot.updateMatrixWorld(true);
  _tw.inv.copy(carRoot.matrixWorld).invert();
  _tw.box.makeEmpty();
  wheel.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    _tw.m.multiplyMatrices(_tw.inv, o.matrixWorld);
    _tw.box.union(_tw.part.copy(o.geometry.boundingBox).applyMatrix4(_tw.m));
  });
  if (_tw.box.isEmpty()) return 0;
  const sx = new THREE.Vector3();
  carRoot.getWorldScale(sx);
  return (_tw.box.max.x - _tw.box.min.x) * sx.x * share;
}

export function createSkidMarks({ THREE, scene, settings = SKID_MARKS, wheelCount = 4 }) {
  const S = settings;
  const M = S.max;
  const pos = new Float32Array(M * 4 * 3);
  const uv = new Float32Array(M * 4 * 2); // u: across (0..1), v: along (units travelled)
  const born = new Float32Array(M * 4); // each vertex's time
  const dark = new Float32Array(M * 4); // each vertex's darkness
  const index = new Uint32Array(M * 6);
  for (let i = 0; i < M; i++) {
    const v = i * 4;
    index.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
  }
  born.fill(-1e6); // unused: long gone
  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3);
  const aUv = new THREE.BufferAttribute(uv, 2);
  const aBorn = new THREE.BufferAttribute(born, 1);
  const aDark = new THREE.BufferAttribute(dark, 1);
  for (const a of [aPos, aUv, aBorn, aDark]) a.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", aPos);
  geo.setAttribute("uv", aUv);
  geo.setAttribute("born", aBorn);
  geo.setAttribute("dark", aDark);
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uNow: { value: 0 },
      uLife: { value: S.life },
      uFadeFrom: { value: S.fadeFrom },
      uTread: { value: S.tread },
      uTreadDepth: { value: S.treadDepth },
      uEdge: { value: S.edge },
    },
    vertexShader: `
      attribute float born;
      attribute float dark;
      varying vec2 vUv;
      varying float vA;
      uniform float uNow, uLife, uFadeFrom;
      void main() {
        vUv = uv;
        float age = uNow - born;
        vA = dark * (1.0 - smoothstep(uFadeFrom, uLife, age));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vUv;
      varying float vA;
      uniform float uTread, uTreadDepth, uEdge;
      void main() {
        if (vA <= 0.001) discard;
        float across = smoothstep(0.0, uEdge, vUv.x) * smoothstep(0.0, uEdge, 1.0 - vUv.x);
        float stripe = 1.0 - uTreadDepth * smoothstep(0.35, 0.65, abs(fract(vUv.y * uTread) - 0.5) * 2.0);
        gl_FragColor = vec4(0.02, 0.02, 0.02, vA * across * stripe);
      }`,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide, // the quads' winding follows the travel (either way up)
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "skidMarks";
  mesh.frustumCulled = false; // the marks are anywhere
  mesh.renderOrder = 3; // after the ground's see-through layers (a reflection, a shadow catcher)
  scene.add(mesh);

  let now = 0;
  let next = 0; // the next segment to (re)use
  let active = false;
  let activeFor = 0; // s since the marks started
  // Each wheel's strip: its last point, its last edge's two vertices, how far along.
  const trails = Array.from({ length: wheelCount }, () => ({ has: false, x: 0, y: 0, z: 0, lx: 0, lz: 0, rx: 0, rz: 0, ly: 0, v: 0, d: 0 }));
  let lo = Infinity; // the segments written this frame (to upload just those)
  let hi = -1;

  function addSegment(t, x, y, z, d) {
    let dx = x - t.x;
    let dz = z - t.z;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const hw = S.width / 2;
    const sx = -dz * hw; // across the travel
    const sz = dx * hw;
    const i = next;
    next = (next + 1) % M;
    const p = i * 12;
    const yy = y + S.lift;
    // Start: the strip's last edge (joined), end: across the new point.
    pos[p] = t.lx; pos[p + 1] = t.ly; pos[p + 2] = t.lz;
    pos[p + 3] = t.rx; pos[p + 4] = t.ly; pos[p + 5] = t.rz;
    pos[p + 6] = x + sx; pos[p + 7] = yy; pos[p + 8] = z + sz;
    pos[p + 9] = x - sx; pos[p + 10] = yy; pos[p + 11] = z - sz;
    const q = i * 8;
    const v1 = t.v + len;
    uv[q] = 0; uv[q + 1] = t.v; uv[q + 2] = 1; uv[q + 3] = t.v;
    uv[q + 4] = 0; uv[q + 5] = v1; uv[q + 6] = 1; uv[q + 7] = v1;
    const b = i * 4;
    born[b] = born[b + 1] = born[b + 2] = born[b + 3] = now;
    dark[b] = dark[b + 1] = t.d; // the start edge keeps the strip's last darkness: a smooth change along it
    dark[b + 2] = dark[b + 3] = d;
    t.d = d;
    t.lx = x + sx; t.lz = z + sz; t.rx = x - sx; t.rz = z - sz; t.ly = yy;
    t.x = x; t.y = y; t.z = z; t.v = v1;
    if (i < lo) lo = i;
    if (i > hi) hi = i;
  }
  function startTrail(t, w) {
    t.has = true;
    t.x = w.x; t.y = w.y; t.z = w.z;
    t.lx = t.rx = w.x; t.lz = t.rz = w.z; t.ly = w.y + S.lift; // a point: the first segment widens from it
    t.v = 0;
    t.d = 0; // a strip starts from nothing
  }

  function update(dt, wheels, turn) {
    now += Math.max(0, dt);
    mat.uniforms.uNow.value = now;
    active = active ? turn >= S.off : turn >= S.on;
    activeFor = active ? activeFor + Math.max(0, dt) : 0;
    // Darkest at the turn's peak; fainter toward the squeal's start (rising in) and its end (the turn easing off).
    const x = Math.min(1, Math.max(0, (turn - S.off) / Math.max(0.01, S.peak - S.off)));
    const rise = Math.min(1, activeFor / Math.max(0.01, S.rise));
    const k = x * x * (3 - 2 * x) * rise * rise * (3 - 2 * rise);
    const d = S.opacity[0] + (S.opacity[1] - S.opacity[0]) * k;
    lo = Infinity;
    hi = -1;
    for (let wi = 0; wi < trails.length; wi++) {
      const t = trails[wi];
      const w = wheels && wheels[wi];
      if (!active || !w || !w.on) {
        t.has = false;
        continue;
      }
      if (!t.has) {
        startTrail(t, w);
        continue;
      }
      const moved = Math.hypot(w.x - t.x, w.z - t.z);
      if (moved > S.breakAt || Math.abs(w.y - t.y) > S.breakAt * 0.5) startTrail(t, w);
      else if (moved >= S.step) addSegment(t, w.x, w.y, w.z, d);
    }
    if (hi >= 0) {
      // Upload just the segments written (a wrap writes two ranges: upload the lot then).
      const wrapped = hi - lo > M / 2;
      const from = wrapped ? 0 : lo;
      const count = wrapped ? M : hi - lo + 1;
      aPos.clearUpdateRanges?.();
      aPos.addUpdateRange?.(from * 12, count * 12);
      aUv.clearUpdateRanges?.();
      aUv.addUpdateRange?.(from * 8, count * 8);
      aBorn.clearUpdateRanges?.();
      aBorn.addUpdateRange?.(from * 4, count * 4);
      aDark.clearUpdateRanges?.();
      aDark.addUpdateRange?.(from * 4, count * 4);
      aPos.needsUpdate = aUv.needsUpdate = aBorn.needsUpdate = aDark.needsUpdate = true;
    }
  }
  /** Wipes every mark (a respawn, a scene reset). */
  function clear() {
    born.fill(-1e6);
    aBorn.clearUpdateRanges?.();
    aBorn.needsUpdate = true;
    for (const t of trails) t.has = false;
  }
  function dispose() {
    mesh.removeFromParent();
    geo.dispose();
    mat.dispose();
  }
  return { mesh, update, clear, dispose, settings: S };
}
