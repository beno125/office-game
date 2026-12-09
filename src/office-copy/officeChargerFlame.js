/**
 * The charger's flame in the office: the smoke of the drawer's portal ring (portalRing.js: soft sprites with moving
 * fbm noise, the transition's colours, its glow), in the shape of a flame: puffs rising from a disc, drawing in
 * and getting smaller as they go up, swaying, and fading out at its top.
 *
 * createOfficeChargerFlame({ THREE, scene, settings }) →
 *   { update(dt, level, basePos, scale, deform?), mesh, dispose() }
 *   level: 0..1 (its fade); basePos: the flame's base (world); scale: its size; deform(x, y, z, out): optional, moves
 *   a puff (the flame's own space, before `scale`) — the charger's car flowing through it.
 *   setSolids(floorY, box): what it never goes into (world): the table below `floorY`, and `box` (Box3: the
 *   charger); each puff cut off softly (`solidSoft`) where it would.
 */
import { TRANSITION_STRIP_COLORS } from "../game/transitionStrips.js";

/** Tuning (the flame's own units: × scale in the world). */
export const OFFICE_CHARGER_FLAME = {
  count: 150, // puffs
  height: [2.8, 4.0], // each puff's rise (its life ends there)
  speed: [0.35, 0.6], // shares of its rise a second
  baseRadius: 0.62, // the disc they rise from …
  topRadius: 0.1, // … drawn in to this by the top (a flame's shape)
  twist: 1.2, // rad: turned round the flame on their way up
  sway: 0.16, // its sway (× the height share)
  swaySpeed: 1.7,
  size: [1.1, 1.8], // a puff's size at the base …
  topSize: 0.35, // … × this at the top
  alpha: 0.75, // (the ring's 0.5)
  glow: 1.9, // (the ring's 1.15; was 1.6)
  innerGlow: 0.9,
  noiseScale: 2.6,
  noiseSpeed: 0.55,
  // Its colours round it: the drawer ring's own (TRANSITION_STRIP_COLORS: blues, purple, peach, amber), each one
  // patch, `rounds` times round (was once: mostly one orange side).
  colors: null,
  rounds: 2,
  patch: 1, // each colour's patch round it: this share of its slice of the circle (1: its slice)
  core: 0.35, // its puffs this share of the radius out at least (fewer on the axis, where they all overlap)
  saturate: 1.3, // its colours' saturation × (over the white panel and table: as vivid as the ring's in the dark drawer)
  white: 0, // the white added in its core (the ring's 0.15: here it washed it out)
  solidSoft: 0.12, // world units: its soft edge where the table or the charger cuts it off
  dense: 0.6, // its density ^ this (under 1: more opaque, the background shows through less)
};

const SMOKE_VS = `
  attribute vec3 aPos; attribute vec2 aSA; attribute vec3 aColor; attribute float aSeed;
  varying vec2 vUv; varying vec3 vColor; varying float vSeed; varying float vA; varying float vCore;
  uniform float uScale;
  uniform mat4 uViewInv;
  varying vec3 vWorld;
  void main() {
    vec4 wp = modelMatrix * vec4(aPos, 1.0);
    vec4 mv = viewMatrix * wp;
    mv.xy += position.xy * aSA.x * uScale;
    vWorld = (uViewInv * mv).xyz; // this point of the puff in the world
    gl_Position = projectionMatrix * mv;
    vUv = position.xy + 0.5;
    vColor = aColor;
    vSeed = aSeed;
    vA = aSA.y;
    vCore = clamp(1.0 - length(aPos.xz) / 0.7, 0.0, 1.0);
  }`;
const SMOKE_FS = `
  uniform float uTime; uniform float uAlpha; uniform float uGlowS; uniform float uInner; uniform vec2 uNoise;
  uniform float uSat; uniform float uWhite; uniform float uDense;
  uniform float uFloorY; uniform vec3 uBoxMin; uniform vec3 uBoxMax; uniform float uSoft;
  varying vec3 vWorld;
  varying vec2 vUv; varying vec3 vColor; varying float vSeed; varying float vA; varying float vCore;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
  void main() {
    vec2 q = vUv - 0.5;
    float soft = 1.0 - smoothstep(0.15, 0.5, length(q));
    // Rising noise (the flame's licks: upward).
    float n = fbm(vUv * uNoise.x + vec2(vSeed * 17.0, -uTime * uNoise.y) + fbm(vUv * 1.7 + vec2(0.0, -uTime * uNoise.y * 0.5)));
    float dens = soft * smoothstep(0.2, 0.75, n);
    float a = clamp(pow(dens, uDense) * uAlpha * vA, 0.0, 1.0);
    // Never in the table or the charger: cut off softly at their surfaces.
    a *= smoothstep(0.0, uSoft, vWorld.y - uFloorY);
    vec3 o = max(uBoxMin - vWorld, vWorld - uBoxMax); // > 0 outside the box, on that axis
    a *= smoothstep(0.0, uSoft, max(max(o.x, o.y), o.z));
    float l = dot(vColor, vec3(0.299, 0.587, 0.114));
    vec3 sat = max(mix(vec3(l), vColor, uSat), vec3(0.0)); // as saturated as the ring's look in the dark drawer
    vec3 col = sat * uGlowS * (0.65 + uInner * vCore) + vec3(uWhite) * dens * vCore;
    gl_FragColor = vec4(col, a);
  }`;

export function createOfficeChargerFlame({ THREE, scene, settings = OFFICE_CHARGER_FLAME }) {
  const S = settings;
  const n = S.count;
  const COLORS = S.colors || TRANSITION_STRIP_COLORS;
  const rand = (a, b) => a + Math.random() * (b - a);
  const quad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry().copy(quad);
  geo.instanceCount = n;
  const aPos = new Float32Array(n * 3);
  const aSA = new Float32Array(n * 2); // size, alpha
  const aColor = new Float32Array(n * 3);
  const aSeed = new Float32Array(n);
  const u = new Float32Array(n); // its share of the way up
  const speed = new Float32Array(n);
  const height = new Float32Array(n);
  const angle = new Float32Array(n);
  const radShare = new Float32Array(n);
  const size = new Float32Array(n);
  const col = new THREE.Color();
  for (let i = 0; i < n; i++) {
    u[i] = Math.random();
    speed[i] = rand(S.speed[0], S.speed[1]);
    height[i] = rand(S.height[0], S.height[1]);
    // Its colours in patches round it (each its own side, as in the ring: not blended into one in the middle).
    const slices = COLORS.length * S.rounds;
    const si = i % slices;
    const ci = si % COLORS.length;
    angle[i] = ((si + (Math.random() - 0.5) * S.patch) / slices) * Math.PI * 2;
    radShare[i] = S.core + (1 - S.core) * Math.sqrt(Math.random());
    size[i] = rand(S.size[0], S.size[1]);
    aSeed[i] = Math.random();
    col.set(COLORS[ci]);
    aColor[i * 3] = col.r;
    aColor[i * 3 + 1] = col.g;
    aColor[i * 3 + 2] = col.b;
  }
  const attrPos = new THREE.InstancedBufferAttribute(aPos, 3).setUsage(THREE.DynamicDrawUsage);
  const attrSA = new THREE.InstancedBufferAttribute(aSA, 2).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aPos", attrPos);
  geo.setAttribute("aSA", attrSA);
  geo.setAttribute("aColor", new THREE.InstancedBufferAttribute(aColor, 3));
  geo.setAttribute("aSeed", new THREE.InstancedBufferAttribute(aSeed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uAlpha: { value: 0 },
      uGlowS: { value: S.glow },
      uInner: { value: S.innerGlow },
      uNoise: { value: new THREE.Vector2(S.noiseScale, S.noiseSpeed) },
      uScale: { value: 1 },
      uSat: { value: S.saturate },
      uWhite: { value: S.white },
      uDense: { value: S.dense },
      uViewInv: { value: new THREE.Matrix4() },
      uFloorY: { value: -1e9 },
      uBoxMin: { value: new THREE.Vector3(1e9, 1e9, 1e9) },
      uBoxMax: { value: new THREE.Vector3(1e9, 1e9, 1e9) },
      uSoft: { value: S.solidSoft },
    },
    vertexShader: SMOKE_VS,
    fragmentShader: SMOKE_FS,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "chargerFlameSmoke";
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  mesh.visible = false;
  mesh.userData.skipBloomDarken = true;
  mesh.onBeforeRender = (renderer, sc, camera) => {
    mat.uniforms.uViewInv.value.copy(camera.matrixWorld);
  };
  scene.add(mesh);
  let time = 0;
  const out = new THREE.Vector3();

  function update(dt, level, basePos, scale = 1, deform = null) {
    const f = Math.max(0, Math.min(1, level || 0));
    mesh.visible = f > 0.01 && !!basePos;
    if (!mesh.visible) return;
    time += dt;
    mat.uniforms.uTime.value = time;
    mat.uniforms.uAlpha.value = S.alpha * f;
    mat.uniforms.uScale.value = scale;
    mesh.position.copy(basePos);
    mesh.scale.setScalar(scale);
    for (let i = 0; i < n; i++) {
      u[i] += dt * speed[i];
      if (u[i] >= 1) {
        u[i] -= 1;
      }
      const k = u[i];
      const r = (S.baseRadius + (S.topRadius - S.baseRadius) * k) * radShare[i];
      const a = angle[i] + S.twist * k;
      const sway = Math.sin(time * S.swaySpeed + aSeed[i] * 6.28) * S.sway * k;
      let x = Math.cos(a) * r + sway;
      let y = k * height[i];
      let z = Math.sin(a) * r + Math.cos(time * S.swaySpeed * 0.8 + aSeed[i] * 4) * S.sway * k * 0.6;
      if (deform) {
        deform(x, y, z, out);
        x = out.x;
        y = out.y;
        z = out.z;
      }
      aPos[i * 3] = x;
      aPos[i * 3 + 1] = y;
      aPos[i * 3 + 2] = z;
      aSA[i * 2] = size[i] * (1 + (S.topSize - 1) * k); // smaller higher up
      aSA[i * 2 + 1] = Math.min(1, k / 0.08) * Math.pow(1 - k, 1.3); // in at its base, out at its top
    }
    attrPos.needsUpdate = attrSA.needsUpdate = true;
  }

  function setSolids(floorY, box) {
    mat.uniforms.uFloorY.value = floorY;
    if (box) {
      mat.uniforms.uBoxMin.value.copy(box.min);
      mat.uniforms.uBoxMax.value.copy(box.max);
    }
  }

  function dispose() {
    mesh.removeFromParent();
    geo.dispose();
    quad.dispose();
    mat.dispose();
  }

  return { update, setSolids, mesh, dispose };
}
