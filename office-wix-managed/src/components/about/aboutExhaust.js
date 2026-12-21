/**
 * The about page's car: fire out of its exhausts now and then, as in the game's levels (officeSceneModule.js, the
 * exhaust flames: the same flame points, colours and flicker), at its two exhaust lights (egzozLightLeft / Right).
 * A burst lasts `duration` s, coming every `every` s (or at once: `burst()`, the car bolting).
 */
export const ABOUT_EXHAUST = {
  every: [2.5, 6], // s between bursts
  first: [1.2, 2.5], // s before the first
  duration: 1.5, // s (the game's)
  // a jet, not a blob (was 60 points 0.1 car lengths big, 0.8 of the exhaust's own tiny units long: one smudge)
  count: 140, // flame points each (was 60)
  length: 0.6, // the jet's length, × the car's length (shorter in its flicker's pauses)
  low: 0.55, // its brightness in the flicker's pauses (it doesn't go out between its flares)
  radius: 0.018, // its width at the nozzle, × the car's length, … (was 0.025)
  flare: 1.6, // … widening this many times toward its tip (was 2.6)
  size: [0.05, 0.016], // a point's size at the nozzle → the tip, × the car's length (was 0.1 everywhere)
  speed: 3.6, // its points' run along it (lengths/s; was 2.4)
  wobble: 0.15, // the tip's lick from side to side (× its width; was 0.35)
  back: 0.35, // behind the exhaust (the game's)
  tilt: 0.12, // rad up from straight back: a straight jet (was 0.6: rising)
};

const VERT = `
  attribute vec2 seed;
  varying float vT;
  uniform float uSize0, uSize1, uLen, uRad, uFlare, uTime, uWobble;
  void main() {
    float t = position.x;
    vT = t;
    float w = uRad * (1.0 + (uFlare - 1.0) * t);
    vec3 p = vec3(position.y * w, t * uLen, position.z * w);
    p.x += sin(uTime * 23.0 + t * 7.0 + seed.x * 6.0) * uWobble * w * t;
    p.z += cos(uTime * 19.0 + t * 5.0 + seed.y * 6.0) * uWobble * w * t;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = mix(uSize0, uSize1, t) * (0.7 + seed.x * 0.6) / max(0.1, -mv.z);
  }`;
const FRAG = `
  varying float vT;
  uniform float uFade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = length(c) * 2.0;
    float a = exp(-d * d * 4.0) * (1.0 - smoothstep(0.0, 1.0, d));
    // white-blue at the nozzle, yellow, orange, a deep red at the tip, fading out
    vec3 col = mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.85, 0.35), smoothstep(0.0, 0.18, vT));
    col = mix(col, vec3(1.0, 0.42, 0.08), smoothstep(0.18, 0.55, vT));
    col = mix(col, vec3(0.7, 0.08, 0.03), smoothstep(0.55, 1.0, vT));
    a *= uFade * (1.0 - smoothstep(0.55, 1.0, vT)) * (0.6 + 0.4 * (1.0 - vT));
    gl_FragColor = vec4(col * (2.2 - 1.2 * vT), a);
  }`;

export function createAboutExhaust(THREE, carModel, X = ABOUT_EXHAUST) {
  const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
  const flames = [];
  const scl = new THREE.Vector3();
  for (const name of ["egzozLightLeft", "egzozLightRight"]) {
    const anchor = carModel.getObjectByName(name);
    if (!anchor || !anchor.parent) continue;
    const run = new Float32Array(X.count);
    const across = new Float32Array(X.count * 2);
    const pos = new Float32Array(X.count * 3);
    const seed = new Float32Array(X.count * 2);
    for (let i = 0; i < X.count; i++) {
      run[i] = Math.random();
      const r = Math.sqrt(Math.random());
      const a = Math.random() * Math.PI * 2;
      across[i * 2] = Math.cos(a) * r;
      across[i * 2 + 1] = Math.sin(a) * r;
      seed.set([Math.random(), Math.random()], i * 2);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("seed", new THREE.BufferAttribute(seed, 2));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uSize0: { value: 1 }, uSize1: { value: 1 }, uLen: { value: 1 }, uRad: { value: 0.1 }, uFlare: { value: X.flare }, uTime: { value: 0 }, uWobble: { value: X.wobble }, uFade: { value: 0 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.rotation.x = -Math.PI / 2 + X.tilt; // (its flames out backwards, as the game's, and up)
    points.frustumCulled = false;
    points.visible = false;
    anchor.parent.add(points);
    flames.push({ anchor, points, run, across, attr: geo.attributes.position, timer: 0, next: 0, target: 0, value: 0 });
  }

  let next = rnd(X.first);
  let start = -1; // s into the burst (-1: none)
  let time = 0;

  return {
    /** A burst now (unless one's on). */
    burst() {
      if (start < 0) start = 0;
    },
    /** `pxPerUnit`: the camera's pixels per world unit at distance 1; `carLength`: the car's length (world units). */
    update(dt, on, pxPerUnit, carLength) {
      if (!flames.length) return;
      time += dt;
      if (start < 0 && on) {
        next -= dt;
        if (next <= 0) start = 0;
      }
      const show = start >= 0 && start < X.duration;
      if (!show) {
        if (start >= X.duration) {
          start = -1;
          next = rnd(X.every);
        }
        for (const f of flames) f.points.visible = false;
        return;
      }
      start += dt;
      const k = Math.min(start / X.duration, 1);
      const baseFade = 1 - Math.pow(k, 0.5);
      for (const f of flames) {
        // the game's flicker: bursts, more of them at first, with pauses between
        f.timer += dt;
        if (f.timer >= f.next) {
          f.timer = 0;
          const boost = Math.pow(1 - k, 1.8);
          const burst = Math.random() < 0.22 + 0.45 * boost;
          f.target = burst ? 0.85 + Math.random() * 0.15 : 0;
          f.next = burst ? 0.015 + Math.random() * 0.04 : 0.14 - 0.1 * boost + Math.random() * (0.32 - 0.22 * boost);
        }
        f.value += (f.target - f.value) * Math.min(1, dt * (f.target > 0.5 ? 80 : 65));
        const fade = baseFade * (X.low + (1 - X.low) * f.value);
        f.points.visible = fade > 0.05;
        f.points.position.copy(f.anchor.position);
        f.points.position.z -= X.back;
        // world sizes into the exhaust's own (scaled) frame
        f.anchor.parent.getWorldScale(scl);
        const toLocal = 1 / Math.max(scl.x, 1e-6);
        const u = f.points.material.uniforms;
        u.uFade.value = fade;
        u.uTime.value = time;
        u.uLen.value = X.length * carLength * toLocal * (0.65 + 0.35 * f.value) * (0.6 + 0.4 * baseFade);
        u.uRad.value = X.radius * carLength * toLocal;
        // its size on screen as the car's (gl_PointSize is in pixels)
        u.uSize0.value = X.size[0] * carLength * pxPerUnit;
        u.uSize1.value = X.size[1] * carLength * pxPerUnit;
        for (let i = 0; i < f.run.length; i++) {
          f.run[i] += dt * X.speed;
          if (f.run[i] > 1) f.run[i] -= 1;
          f.attr.array[i * 3] = f.run[i];
          f.attr.array[i * 3 + 1] = f.across[i * 2];
          f.attr.array[i * 3 + 2] = f.across[i * 2 + 1];
        }
        f.attr.needsUpdate = true;
      }
    },
  };
}
