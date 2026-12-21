/**
 * The about page's car: fire out of its exhausts now and then, as in the game's levels (officeSceneModule.js, the
 * exhaust flames: the same flame points, colours and flicker), at its two exhaust lights (egzozLightLeft / Right).
 * A burst lasts `duration` s, coming every `every` s (or at once: `burst()`, the car bolting).
 */
export const ABOUT_EXHAUST = {
  every: [2.5, 6], // s between bursts
  first: [1.2, 2.5], // s before the first
  duration: 1.5, // s (the game's)
  count: 60, // flame points each (the game's)
  spread: 0.06 * 0.22, // (the game's, in the exhaust's frame)
  rise: 2.5, // (the game's)
  size: 0.1, // a flame point's size, × the car's length (world units)
  back: 0.35, // behind the exhaust (the game's)
};

const VERT = `
  attribute vec3 color;
  varying vec3 vColor;
  varying float vHeight;
  uniform float uSize;
  void main() {
    vColor = color;
    vHeight = position.y;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uSize / max(0.1, -mv.z);
  }`;
const FRAG = `
  varying vec3 vColor;
  varying float vHeight;
  uniform float uFade;
  void main() {
    vec2 c = gl_PointCoord - 0.5;
    c.y *= 0.45;
    float d = length(c) * 1.6;
    float a = 1.0 - smoothstep(0.0, 1.0, d);
    a *= uFade * (1.0 - smoothstep(0.25, 0.85, vHeight));
    vec3 fire = mix(vColor, vec3(1.0, 0.95, 0.6), smoothstep(0.0, 1.1, vHeight) * 0.8);
    gl_FragColor = vec4(fire, a);
  }`;

export function createAboutExhaust(THREE, carModel, X = ABOUT_EXHAUST) {
  const colors = [new THREE.Color(0xff6600), new THREE.Color(0xffaa00), new THREE.Color(0xff3300)];
  const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
  const flames = [];
  for (const name of ["egzozLightLeft", "egzozLightRight"]) {
    const anchor = carModel.getObjectByName(name);
    if (!anchor || !anchor.parent) continue;
    const rise = new Float32Array(X.count);
    const spread = new Float32Array(X.count * 2);
    const pos = new Float32Array(X.count * 3);
    const col = new Float32Array(X.count * 3);
    for (let i = 0; i < X.count; i++) {
      rise[i] = Math.random() * 2;
      const r = Math.sqrt(Math.random()) * X.spread;
      const a = Math.random() * Math.PI * 2;
      spread[i * 2] = Math.cos(a) * r;
      spread[i * 2 + 1] = Math.sin(a) * r;
      const c = colors[i % 3].clone().multiplyScalar(0.9 + Math.random() * 0.25);
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.ShaderMaterial({
      uniforms: { uSize: { value: 1 }, uFade: { value: 0 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const points = new THREE.Points(geo, mat);
    points.rotation.x = -Math.PI / 2; // (its flames out backwards, as the game's)
    points.frustumCulled = false;
    points.visible = false;
    anchor.parent.add(points);
    flames.push({ anchor, points, rise, spread, attr: geo.attributes.position, timer: 0, next: 0, target: 0, value: 0 });
  }

  let next = rnd(X.first);
  let start = -1; // s into the burst (-1: none)

  return {
    /** A burst now (unless one's on). */
    burst() {
      if (start < 0) start = 0;
    },
    /** `pxPerUnit`: the camera's pixels per world unit at distance 1; `carLength`: the car's length (world units). */
    update(dt, on, pxPerUnit, carLength) {
      if (!flames.length) return;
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
      const easeIn = Math.min(1, (k / 0.25) ** 2);
      const stretch = 1 + (1 - easeIn) * 1.4;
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
        const fade = baseFade * f.value;
        f.points.visible = fade > 0.05;
        f.points.position.copy(f.anchor.position);
        f.points.position.z -= X.back;
        f.points.material.uniforms.uFade.value = fade;
        // its size on screen as the car's (gl_PointSize is in pixels)
        f.points.material.uniforms.uSize.value = X.size * carLength * pxPerUnit;
        for (let i = 0; i < f.rise.length; i++) {
          f.rise[i] += dt * X.rise;
          if (f.rise[i] > 1) f.rise[i] -= 1;
          f.attr.array[i * 3] = f.spread[i * 2];
          f.attr.array[i * 3 + 1] = f.rise[i] * 0.8 * stretch;
          f.attr.array[i * 3 + 2] = f.spread[i * 2 + 1];
        }
        f.attr.needsUpdate = true;
      }
    },
  };
}
