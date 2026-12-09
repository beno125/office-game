/**
 * The hand's first mode in the office (its green flame after the car hits it, before the walk): small green sparks
 * round the flame, none at first, more and more of them until the hand starts its walk.
 *
 * createOfficeHandWarnSparks({ THREE, scene }) → { update(dt, level, flamePos, tableY, around?), dispose() }
 *   level: 0..1, how many of them (0: none born; the live ones still burn out).
 *   around (optional, the charger's): an object they flow round, like in a flame — { centre, halfW, halfL, top,
 *   fwdX, fwdZ (its facing on the table), wind (Vector3: they are carried by it, units / s), margin, curl,
 *   wheels?: [{ c: Vector3, r }] balls they flow round too, wheelCount,
 *   attract?: Vector3 | null (world: a share of them, `attract.share`, flies off to it: over the table's edge, then
 *   down into it; `attractOver`: the height over the table they keep until they're over it) }.
 */

/** Tuning (world units of the office scene; the hand is ~1 across). */
export const OFFICE_HAND_WARN_SPARKS = {
  color: 0x59ff5f, // the walk's own green (its flame's light)
  max: 320, // in the pool
  perSec: 150, // born a second at level 1
  growth: 1.6, // their number: level ^ this (a few at first, then more and more)
  radius: 0.9, // born this far round the flame's centre …
  lift: [0.15, 1.1], // … this high over it (in the flame, over the hand: not hidden by it)
  burst: [0.4, 1.2], // units / s out from it (out past the flame's glow, where they show)
  rise: [0.6, 1.6], // units / s up
  float: 0.6, // units / s²: they float on up (the heat)
  swirl: 1.8, // units / s²: their turbulence
  drag: 1.2, // 1 / s
  life: [0.7, 1.6], // s
  size: [0.08, 0.22], // world units, at random (most of them small; the game camera is ~30 away: a few pixels)
  sizeSkew: 2.2, // rand ^ this (higher: more of them tiny)
  rim: 1.4, // their green × this (drawn over what is behind them: green on the white monitor too, where light added is lost)
  brightness: 15, // their hot core: HDR (over the bloom threshold: they glow)
  flicker: 0.45, // their brightness flickers by this much
  // Optional (the charger's): `smallRise` / `smallLife` (the smallest fly higher and live longer), `colors` (a list: each spark one of them at random; none: all `color`), and `cone`
  // (degrees: each flies up in a random direction up to this far off straight up, at its `rise` speed; none: straight up).
};

/** Over what is behind (premultiplied) on the colour only: the HDR image's alpha (the bloom weight, thresholdBloom.js) stays as it is. */
function overColourOnly(THREE) {
  return {
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  };
}

export function createOfficeHandWarnSparks({ THREE, scene, settings = OFFICE_HAND_WARN_SPARKS }) {
  const S = settings;
  const rand = (a, b) => a + Math.random() * (b - a);
  const n = S.max;
  const pos = new Float32Array(n * 3);
  const size = new Float32Array(n);
  const alpha = new Float32Array(n);
  const vel = new Float32Array(n * 3);
  const age = new Float32Array(n).fill(1e9);
  const life = new Float32Array(n).fill(1);
  const seed = new Float32Array(n);
  const colorAttr = new Float32Array(n * 3);
  const palette = (S.colors && S.colors.length ? S.colors : [S.color]).map((c) => new THREE.Color(c));
  for (let i = 0; i < n; i++) palette[0].toArray(colorAttr, i * 3);
  const cone = ((S.cone || 0) * Math.PI) / 180;
  const att = new Uint8Array(n); // 1: flying off to `around.attract`
  let next = 0;
  let time = 0;
  let owed = 0;
  const geo = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aSize = new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage);
  const aAlpha = new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("position", aPos);
  geo.setAttribute("size", aSize);
  geo.setAttribute("alpha", aAlpha);
  const aColor = new THREE.BufferAttribute(colorAttr, 3).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute("aColor", aColor);
  const viewH = { value: 1 };
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uRim: { value: S.rim },
      uBright: { value: S.brightness },
      uViewH: viewH,
    },
    vertexShader: `
      attribute float size;
      attribute float alpha;
      attribute vec3 aColor;
      uniform float uViewH;
      uniform float uRim;
      uniform float uBright;
      varying float vA;
      varying vec3 vColor;
      varying vec3 vHot;
      void main() {
        vA = alpha;
        vColor = aColor * uRim;
        vHot = mix(aColor, vec3(1.0), 0.25) * uBright;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float px = size * projectionMatrix[1][1] * 0.5 * uViewH / max(0.05, -mv.z);
        gl_PointSize = alpha <= 0.0 ? 0.0 : max(1.0, px);
        vA *= min(1.0, px); // under a pixel: dimmer, not bigger
      }`,
    fragmentShader: `
      varying float vA;
      varying vec3 vColor;
      varying vec3 vHot;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float cov = (1.0 - smoothstep(0.55, 1.0, d)) * clamp(vA, 0.0, 1.0); // a round dot
        float hot = 1.0 - smoothstep(0.0, 0.5, d); // its hot core
        vec3 c = mix(vColor, vHot, hot * hot);
        gl_FragColor = vec4(c * cov, cov);
      }`,
    transparent: true,
    depthWrite: false,
    ...overColourOnly(THREE),
    toneMapped: true,
  });
  const points = new THREE.Points(geo, mat);
  points.name = "handWarnSparks";
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.visible = false;
  const _size = new THREE.Vector2();
  points.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(_size);
    viewH.value = _size.y;
  };
  scene.add(points);

  function emit(c) {
    const i = next;
    next = (next + 1) % n;
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * S.radius;
    pos[i * 3] = c.x + Math.cos(a) * r;
    pos[i * 3 + 1] = c.y + rand(S.lift[0], S.lift[1]);
    pos[i * 3 + 2] = c.z + Math.sin(a) * r;
    const b = rand(S.burst[0], S.burst[1]);
    vel[i * 3] = Math.cos(a) * b;
    vel[i * 3 + 1] = rand(S.rise[0], S.rise[1]);
    vel[i * 3 + 2] = Math.sin(a) * b;
    if (cone > 0) {
      // Up, in a random direction (up to `cone` off straight up).
      const tilt = Math.acos(1 - Math.random() * (1 - Math.cos(cone)));
      const az = Math.random() * Math.PI * 2;
      const v = vel[i * 3 + 1];
      vel[i * 3] += Math.sin(tilt) * Math.cos(az) * v;
      vel[i * 3 + 1] = Math.cos(tilt) * v;
      vel[i * 3 + 2] += Math.sin(tilt) * Math.sin(az) * v;
    }
    if (palette.length > 1) palette[Math.floor(Math.random() * palette.length)].toArray(colorAttr, i * 3);
    age[i] = 0;
    life[i] = rand(S.life[0], S.life[1]);
    const sk = Math.pow(Math.random(), S.sizeSkew);
    size[i] = S.size[0] + (S.size[1] - S.size[0]) * sk;
    att[i] = 0;
    if (S.attract && attractTo && Math.random() < S.attract.share) {
      att[i] = 1;
      life[i] = rand(S.attract.life[0], S.attract.life[1]);
      size[i] *= S.attract.size || 1; // (bigger: seen on their way)
    }
    // Optional: the smaller the higher (`smallRise`) and longer (`smallLife`).
    if (S.smallRise) vel[i * 3 + 1] *= 1 + S.smallRise * (1 - sk);
    if (S.smallLife) life[i] *= 1 + S.smallLife * (1 - sk);
    seed[i] = Math.random();
  }

  let attractTo = null;
  function update(dt, level, flamePos, tableY, around = null) {
    attractTo = (around && around.attract) || null;
    time += dt;
    const k = Math.max(0, Math.min(1, level || 0));
    if (k > 0 && flamePos && dt > 0) {
      owed += S.perSec * Math.pow(k, S.growth) * dt;
      const m = Math.floor(owed);
      owed -= m;
      for (let j = 0; j < m; j++) emit(flamePos);
    } else owed = 0;
    const drag = Math.exp(-dt * S.drag);
    let live = 0;
    for (let i = 0; i < n; i++) {
      if (age[i] >= life[i]) {
        alpha[i] = 0;
        continue;
      }
      age[i] += dt;
      const t = age[i] / life[i];
      if (t >= 1) {
        alpha[i] = 0;
        continue;
      }
      live++;
      const j = i * 3;
      const ph = seed[i] * 6.283 + time * 3.3;
      vel[j] += Math.sin(ph * 1.7) * S.swirl * dt;
      vel[j + 1] += S.float * dt;
      vel[j + 2] += Math.cos(ph * 1.1) * S.swirl * dt;
      vel[j] *= drag;
      vel[j + 1] *= drag;
      vel[j + 2] *= drag;
      pos[j] += vel[j] * dt;
      pos[j + 1] += vel[j + 1] * dt;
      pos[j + 2] += vel[j + 2] * dt;
      if (around) {
        // Carried by the wind (the car's motion, blown back) …
        pos[j] += around.wind.x * dt;
        pos[j + 2] += around.wind.z * dt;
        // … and out round the object (inside its box, below its top: to its edge, thrown out and up).
        if (pos[j + 1] < around.top) {
          const dx = pos[j] - around.centre.x;
          const dz = pos[j + 2] - around.centre.z;
          const a = around.halfW * around.margin;
          const b = around.halfL * around.margin;
          const lx = dx * around.fwdZ - dz * around.fwdX;
          const lz = dx * around.fwdX + dz * around.fwdZ;
          const q = Math.hypot(lx / a, lz / b);
          if (q < 1) {
            const k = 1 / Math.max(q, 1e-3);
            const nlx = q < 1e-3 ? a : lx * k;
            const nlz = q < 1e-3 ? 0 : lz * k;
            const ndx = nlx * around.fwdZ + nlz * around.fwdX;
            const ndz = -nlx * around.fwdX + nlz * around.fwdZ;
            const ox = ndx - dx;
            const oz = ndz - dz;
            pos[j] = around.centre.x + ndx;
            pos[j + 2] = around.centre.z + ndz;
            if (dt > 0) {
              vel[j] += (ox / dt) * 0.15;
              vel[j + 2] += (oz / dt) * 0.15;
              vel[j + 1] += (Math.hypot(ox, oz) / dt) * 0.15 * around.curl;
            }
          }
        }
      }
      if (around && around.wheelCount) {
        // … and out of its wheels (balls), thrown out and up.
        for (let w = 0; w < around.wheelCount; w++) {
          const W = around.wheels[w];
          const dx = pos[j] - W.c.x, dy = pos[j + 1] - W.c.y, dz = pos[j + 2] - W.c.z;
          const d = Math.hypot(dx, dy, dz);
          if (d < W.r && d > 1e-4) {
            const k = W.r / d;
            pos[j] = W.c.x + dx * k;
            pos[j + 1] = W.c.y + dy * k;
            pos[j + 2] = W.c.z + dz * k;
            if (dt > 0) {
              const o = (W.r - d) / dt * 0.15;
              vel[j] += (dx / d) * o;
              vel[j + 1] += (dy / d) * o + o * around.curl;
              vel[j + 2] += (dz / d) * o;
            }
          }
        }
      }
      let free = false; // below the table's top (gone over its edge, into the target)
      if (att[i] && attractTo) {
        // Off to the target: over it first (at `over` above the table), then down into it.
        const A = S.attract;
        const tx = attractTo.x - pos[j], tz = attractTo.z - pos[j + 2];
        const h = Math.hypot(tx, tz);
        const overIt = h < A.overRadius;
        const ty = (overIt ? attractTo.y : tableY + A.over) - pos[j + 1];
        const d = Math.hypot(tx, ty, tz);
        if (d < A.arrive) {
          age[i] = life[i]; // in
          alpha[i] = 0;
          continue;
        }
        const g = (A.pull * dt) / Math.max(d, 1e-3);
        vel[j] += tx * g;
        vel[j + 1] += ty * g - S.float * dt; // (no heat lift on its way)
        vel[j + 2] += tz * g;
        free = overIt || pos[j + 1] < tableY;
      }
      if (!free && pos[j + 1] < tableY + 0.03) pos[j + 1] = tableY + 0.03;
      const flick = 1 - S.flicker * (0.5 + 0.5 * Math.sin(time * 31 + seed[i] * 40));
      alpha[i] = Math.min(1, t / 0.08) * (1 - t * t) * flick;
    }
    points.visible = live > 0;
    if (live > 0) aPos.needsUpdate = aSize.needsUpdate = aAlpha.needsUpdate = aColor.needsUpdate = true;
  }

  function dispose() {
    points.removeFromParent();
    geo.dispose();
    mat.dispose();
  }

  return { update, dispose };
}
