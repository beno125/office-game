/**
 * A soft glow (a bloom look without a bloom pass) round a car's lamps: an ellipsoid round each lamp's box, `spread` ×
 * the lamp's size bigger each way, bright where its surface faces the camera and fading to nothing at its rim
 * (pow(facing, power)), so it is round from every side, never a square. Additive, `strength` × `color`, with a little
 * dither (no banding), drawn without writing depth. A lamp that shines one way (`facing`: the headlights) glows only
 * while it faces the camera: from `faceFrom` (its forward · toward the camera; 0: side on) to full at `faceFull`.
 *
 * One small mesh per lamp, a child of the lamp mesh (it moves and hides with it). A mesh holding several lamps (the
 * two headlights in one mesh) is split along its longest side into `parts` halos.
 */

/** The glow's look per kind of lamp (world units are the scene's; spread is relative to the lamp's size). */
export const LIGHT_HALO = {
  /** The light bars (lightBar1 and its copies), seen from every side. */
  bar: { color: 0xff2020, strength: 0.6, spread: 0.9, power: 2.2, parts: 1, facing: false },
  /** The headlights (frontLights: both lamps in one mesh), only from in front. */
  front: { color: 0xfff6e8, strength: 0.22, spread: 0.25, power: 1.6, parts: 2, facing: true, faceFrom: -0.1, faceFull: 0.6 },
  segments: 20, // the ellipsoid's rings (× 2 around)
  dither: 0.6, // in 8-bit steps
};

const _cache = new WeakMap(); // THREE → { geo }

const VERT = `
  uniform vec3 uFwd;
  varying vec3 vN;
  varying vec3 vV;
  varying float vFace;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = -mv.xyz;
    vec3 centre = (modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    vec3 fwd = normalize((modelViewMatrix * vec4(uFwd, 0.0)).xyz);
    vFace = dot(fwd, normalize(-centre));
    gl_Position = projectionMatrix * mv;
  }`;
const FRAG = `
  uniform vec3 uColor;
  uniform float uPower;
  uniform float uDither;
  uniform vec2 uFace; // from, full (from > 1: no facing)
  varying vec3 vN;
  varying vec3 vV;
  varying float vFace;
  void main() {
    float f = abs(dot(normalize(vN), normalize(vV)));
    float k = uFace.x > 1.0 ? 1.0 : smoothstep(uFace.x, uFace.y, vFace);
    float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
    gl_FragColor = vec4(max(uColor * pow(f, uPower) * k + n * uDither, 0.0), 1.0);
  }`;

function makeMaterial(THREE, spec, fwd) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(spec.color).multiplyScalar(spec.strength) },
      uPower: { value: spec.power },
      uDither: { value: LIGHT_HALO.dither / 255 },
      uFace: { value: new THREE.Vector2(spec.facing ? spec.faceFrom : 2, spec.facing ? spec.faceFull : 3) },
      uFwd: { value: fwd },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  });
}

/**
 * Halos for `lamp` (a mesh), of `kind` (a LIGHT_HALO key). `carRoot`: the car (its local +z / -z, whichever side the
 * lamp is on, is the lamp's forward, for `facing`). Once per lamp (marked in its userData, which survives a clone).
 */
export function addLightHalo(THREE, lamp, kind, carRoot = null) {
  if (!lamp || !lamp.isMesh || !lamp.geometry || lamp.userData.lightHalo) return;
  const spec = LIGHT_HALO[kind];
  if (!spec) return;
  let c = _cache.get(THREE);
  if (!c) {
    const geo = new THREE.SphereGeometry(1, LIGHT_HALO.segments * 2, LIGHT_HALO.segments);
    geo.computeBoundingSphere(); // kept: its view culling
    geo.boundingBox = new THREE.Box3(); // empty: never part of the car's measured box (Box3.setFromObject), nor hit by rays
    c = { geo };
    _cache.set(THREE, c);
  }
  const geom = lamp.geometry;
  if (!geom.boundingBox) geom.computeBoundingBox();
  const full = geom.boundingBox;
  const size = full.getSize(new THREE.Vector3());
  const axis = size.x >= size.y && size.x >= size.z ? "x" : size.y >= size.z ? "y" : "z";
  lamp.updateWorldMatrix(true, false);
  const ws = lamp.getWorldScale(new THREE.Vector3());
  // The lamp's forward in its own space: the car's +z or -z (the side the lamp is on), for `facing`.
  const fwd = new THREE.Vector3(0, 0, 1);
  if (spec.facing && carRoot) {
    carRoot.updateWorldMatrix(true, false);
    const inv = carRoot.matrixWorld.clone().invert();
    const lampInCar = full.getCenter(new THREE.Vector3()).applyMatrix4(lamp.matrixWorld).applyMatrix4(inv);
    const fwdWorld = new THREE.Vector3(0, 0, Math.sign(lampInCar.z) || 1).transformDirection(carRoot.matrixWorld);
    const lampRot = new THREE.Quaternion();
    lamp.getWorldQuaternion(lampRot);
    fwd.copy(fwdWorld).applyQuaternion(lampRot.invert()).normalize();
  }
  const mat = makeMaterial(THREE, spec, fwd);
  // The parts: the box split evenly along its longest side (each lamp's own box from the vertices in it).
  const parts = Math.max(1, spec.parts | 0);
  const boxes = [];
  for (let i = 0; i < parts; i++) boxes.push(new THREE.Box3());
  const pos = geom.attributes.position;
  const lo = full.min[axis];
  const span = full.max[axis] - lo || 1;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    boxes[Math.min(parts - 1, Math.floor(((v[axis] - lo) / span) * parts))].expandByPoint(v);
  }
  for (const box of boxes) {
    if (box.isEmpty()) continue;
    const s = box.getSize(new THREE.Vector3());
    const sizeW = Math.max(s.x * Math.abs(ws.x), s.y * Math.abs(ws.y), s.z * Math.abs(ws.z));
    const pad = spec.spread * sizeW; // world units, the same each way
    const halo = new THREE.Mesh(c.geo, mat);
    halo.name = "lightHalo";
    box.getCenter(halo.position);
    halo.scale.set(
      s.x / 2 + pad / (Math.abs(ws.x) || 1),
      s.y / 2 + pad / (Math.abs(ws.y) || 1),
      s.z / 2 + pad / (Math.abs(ws.z) || 1),
    );
    halo.renderOrder = 5;
    halo.castShadow = false;
    halo.receiveShadow = false;
    halo.frustumCulled = true;
    halo.userData.skipBounds = true; // the meeting room's own box of the car's visible meshes skips it
    lamp.add(halo);
  }
  lamp.userData.lightHalo = true; // a flag, not the meshes (userData is copied as JSON when cloned)
}
