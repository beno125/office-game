/**
 * The about page's track: a ribbon of light the car drives on, drawn by a shader (no asphalt, no road markings):
 * glowing rims, light pulses racing down its lanes, a fine grid, a slow liquid shimmer of the accent, scan bands
 * sweeping along it, a glow under the car. It runs straight through the car and bends away into the dark at both
 * ends (`bend` / `hill`), flowing under the car as it drives (`distance`). Each section blends its own look in
 * (aboutContent.js `track.look`: lanes / grid / liquid). Built in the track's own frame: the car at its origin
 * facing +Z, the track's surface at y = 0.
 */
export const ABOUT_TRACK = {
  length: 150, // the ribbon's length (half each side of the car)
  segments: 300,
  straight: 13, // straight this far each side of the car (where the things on it sit), bending beyond
  fade: [26, 68], // it fades out from this far to this far from the car (the track's frame)
  near: [4, 10], // … and in from this close to the camera to this (world units: it doesn't run into your face)
  // the bumps (a section's `track.bumps`, 0..1): sharp rises and drops along the track, flowing under the car
  bumps: { height: 0.6, period: 9, sharp: 1.8, vary: 0.35, varyFreq: 0.17 }, // units up and down at most, units crest to crest, how sharp (steep sides, flat tops), how much their height varies along, how fast
};

/** The track's height at `d` along it (its own frame: d = z + the distance driven), with `bumps` (0..1). */
export function trackBump(d, bumps) {
  if (bumps <= 0) return 0;
  const B = ABOUT_TRACK.bumps;
  const w = Math.tanh(B.sharp * Math.sin((d * Math.PI * 2) / B.period)) / Math.tanh(B.sharp);
  return bumps * B.height * (1 - B.vary + B.vary * Math.sin(d * B.varyFreq)) * w;
}

const trackVertex = /* glsl */ `
  uniform float uWidth;
  uniform float uBend;
  uniform float uHill;
  uniform float uStraight;
  uniform float uBumps;
  uniform float uDistV;
  uniform vec4 uBumpK; // height, period, sharp, vary
  uniform float uBumpF;
  varying vec2 vUv;
  varying float vZ;
  varying float vDepth;
  void main() {
    vec3 p = position;            // x across (-0.5..0.5), z along
    float z = p.z;
    float far = max(abs(z) - uStraight, 0.0);
    float side = sign(z);
    p.x = p.x * uWidth + uBend * far * far * 0.006 * side;
    p.y = uHill * far * far * 0.003;
    float d = z + uDistV;
    float w = tanh(uBumpK.z * sin(d * 6.2831853 / uBumpK.y)) / tanh(uBumpK.z);
    p.y += uBumps * uBumpK.x * (1.0 - uBumpK.w + uBumpK.w * sin(d * uBumpF)) * w;
    vUv = vec2(position.x * 2.0, z);
    vZ = z;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vDepth = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

const trackFragment = /* glsl */ `
  uniform vec3 uAccent;
  uniform vec3 uAccent2;
  uniform vec3 uLook;      // lanes, grid, liquid
  uniform float uDist;     // how far the car has driven (the pattern flows by it)
  uniform float uTime;
  uniform float uAlpha;
  uniform vec2 uFade;
  varying vec2 vUv;
  varying float vZ;
  varying float vDepth;
  uniform vec2 uNear;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float a = 0.5; float s = 0.0;
    for (int i = 0; i < 4; i++) { s += a * noise(p); p *= 2.03; a *= 0.5; }
    return s;
  }
  void main() {
    float u = vUv.x;                 // -1 .. 1 across
    float v = vUv.y + uDist;         // along, flowing back under the car as it drives
    float au = abs(u);
    // the rims
    float rim = smoothstep(0.9, 0.975, au) * (1.0 - smoothstep(0.985, 1.0, au));
    float rimGlow = exp(-pow((1.0 - au) * 7.0, 2.0)) * 0.5;
    // lanes: hairlines with pulses of light racing down them
    float lanes = 0.0;
    for (int k = 0; k < 4; k++) {
      float c = -0.6 + float(k) * 0.4;
      float line = exp(-pow((u - c) * 90.0, 2.0));
      float ph = fract(v * 0.045 + float(k) * 0.29 + uTime * 0.12 * (1.0 + float(k) * 0.3));
      float pulse = pow(ph, 14.0) * 3.0 + 0.18;
      lanes += line * pulse;
    }
    // a fine grid
    vec2 g = vec2(u * 4.0, v * 0.9);
    vec2 gw = abs(fract(g - 0.5) - 0.5) / fwidth(g);
    float grid = (1.0 - min(min(gw.x, gw.y), 1.0)) * 0.55;
    // a slow liquid shimmer
    vec2 q = vec2(u * 1.3, v * 0.12);
    float n = fbm(q + vec2(fbm(q * 1.7 + uTime * 0.05), fbm(q * 1.3 - uTime * 0.04)) * 1.6);
    float liquid = smoothstep(0.5, 0.95, n) * 0.9 + smoothstep(0.62, 0.66, n) * 0.6;
    // scan bands sweeping down it
    float scan = exp(-pow(fract(v * 0.02 + uTime * 0.07) - 0.5, 2.0) * 900.0) * 0.8;
    // the glow under the car
    float under = exp(-(u * u * 2.2 + vZ * vZ * 0.09)) * 0.55;
    float light = rim * 1.8 + rimGlow + uLook.x * lanes + uLook.y * grid + uLook.z * liquid + scan + under;
    vec3 tint = mix(uAccent, uAccent2, 0.5 + 0.5 * sin(v * 0.035 + u * 1.2 + uTime * 0.2));
    vec3 col = mix(tint, vec3(1.0), clamp(light - 1.2, 0.0, 0.6)) * light;
    float fade = (1.0 - smoothstep(uFade.x, uFade.y, abs(vZ))) * smoothstep(uNear.x, uNear.y, vDepth);
    float alpha = (0.42 + min(light, 1.0) * 0.58) * fade * uAlpha;
    gl_FragColor = vec4(col + vec3(0.012, 0.012, 0.02), alpha);
  }`;

export function createAboutTrack(THREE, T = ABOUT_TRACK) {
  // ---- the ribbon (in the track's frame: added by the scene)
  const geo = new THREE.PlaneGeometry(1, T.length, 1, T.segments);
  geo.rotateX(-Math.PI / 2); // lying flat, its length along z
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    extensions: { derivatives: true },
    uniforms: {
      uWidth: { value: 3 },
      uBend: { value: 0 },
      uHill: { value: 0 },
      uStraight: { value: T.straight },
      uBumps: { value: 0 },
      uDistV: { value: 0 },
      uBumpK: { value: new THREE.Vector4(T.bumps.height, T.bumps.period, T.bumps.sharp, T.bumps.vary) },
      uBumpF: { value: T.bumps.varyFreq },
      uAccent: { value: new THREE.Color() },
      uAccent2: { value: new THREE.Color() },
      uLook: { value: new THREE.Vector3(1, 0, 0) },
      uDist: { value: 0 },
      uTime: { value: 0 },
      uAlpha: { value: 1 },
      uFade: { value: new THREE.Vector2(T.fade[0], T.fade[1]) },
      uNear: { value: new THREE.Vector2(T.near[0], T.near[1]) },
    },
    vertexShader: trackVertex,
    fragmentShader: trackFragment,
  });
  const ribbon = new THREE.Mesh(geo, mat);
  ribbon.frustumCulled = false;
  ribbon.renderOrder = -1;
  ribbon.position.y = 0.005;

  return {
    ribbon,
    /** The track's look: { width, bend, hill, bumps, look: Vector3 }, its accents, how far driven, alpha. */
    setTrack({ width, bend, hill, bumps = 0, look, distance, alpha, time }, accent, accent2) {
      const u = mat.uniforms;
      u.uBumps.value = bumps;
      u.uDistV.value = distance;
      u.uWidth.value = width;
      u.uBend.value = bend;
      u.uHill.value = hill;
      u.uLook.value.copy(look);
      u.uDist.value = distance;
      u.uTime.value = time;
      u.uAlpha.value = alpha;
      u.uAccent.value.copy(accent);
      u.uAccent2.value.copy(accent2);
    },
  };
}
