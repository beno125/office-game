/**
 * Sun rays through the window blinds, for the office intro's bright shots: soft shafts of light that come in through
 * the gaps between the slats and slant down into the room (toward the camera), ending where they meet the desk, a
 * prop or the floor. As the blinds close the gaps narrow, the shafts (at the same angle: the sun's) thin with them and
 * are cut off when the slats meet. Additive and faint, so the bright room looks as it did; hidden (not drawn) whenever
 * its strength is 0.
 *
 * Each shaft is one quad on its axis (from its gap along the sun's direction), turned about that axis to face the
 * camera (in the vertex shader), soft across its width and faded in at the window and out, gradually, toward its end.
 * What makes a shaft visible is the dust in the air it lights: a slowly drifting 3D dust field, sampled where the
 * camera looks through the shaft, so as the camera moves it sees the shafts through more or less dust and they come
 * and go along their length; and dust scatters sunlight mostly onward (forward scattering), so a shaft is brighter
 * looking toward the sun and fainter seen from the side or from behind.
 *
 * And the dust itself: tiny motes floating in the air, seen only where a shaft lights them (in it, by its own fades),
 * drifting and turning slowly so they glint now and then, brighter looking toward the sun. They fill a box that goes
 * with the camera (wrapped round it), so wherever a shot looks there is dust in the light near it.
 *
 * The motes are drawn only for the view's own camera (isViewCamera), not in the scene's other renders (the laptop's
 * live screen, where they showed as a starfield on its dark picture). Each has a shape of its own (round, longish,
 * lumpy), turning slowly.
 *
 * createOfficeSunRays({ THREE, scene, windows, gapYs, hitTargets, landOn, isViewCamera }) → { mesh, dust, update(dt, strength, open), dispose() }
 *   windows: [{ minX, maxX, z }] the glass panels (z: the room side of the glass)
 *   gapYs: the heights of the gaps' centres between the slats (when open)
 *   hitTargets: the meshes a shaft can end on (desk, props, floor)
 *   landOn: { minX, maxX, minZ, maxZ, y } the desk's top: most shafts are laid out to land on it (in the shots' view)
 *   update: strength 0..1 (the shots' share), open 0..1 (the gaps' share left open by the slats' tilt)
 */

/** Tuning (world units of the office: the desk top is at ~6.3, the window glass at z ~-14.3). */
export const OFFICE_SUN_RAYS = {
  count: 80, // shafts
  heading: [-0.45, 1], // the shafts' way across the floor (x / z: into the room, slanting to the left)
  dipDeg: 14, // how steeply they go down (° below level) through the open slats, which lie level: along the slats
  // (the slats, 2 deep with gaps of 0.9, let through nothing steeper than ~24°; was 39°, steeper than the slats);
  // the same as the blinds close (the sun's: they only thin and are cut; was: tilting down with the slats)
  fromY: [7, 24], // the gaps the shafts start at (heights; level shafts from higher pass over the shots)
  x: [-24, 30], // across the windows (only where there is glass)
  landShare: 0.45, // this share of the shafts are aimed to land on the desk (the rest start anywhere on the glass)
  tries: 12, // attempts for each shaft to find a landing whose way back reaches the glass at a gap
  width: [1.2, 4.2], // a shaft's width (narrow ones more often; was [0.8, 3.2]: wider, with a softer edge)
  maxLen: 46, // a shaft's longest (when nothing is in its way)
  minLen: 9, // … and its shortest: one stopped sooner (by a prop), or on something not level, is laid out again
  groundSoft: 0.9, // it fades out this high above what it ends on (no hard line where it meets the desk)
  opacity: [0.032, 0.105], // each shaft's peak (where the dust is thickest; was [0.04, 0.13])
  color: [1.0, 0.98, 0.91], // bright sunlight: white with a touch of warmth (was [1.0, 0.93, 0.78], more golden)
  fadeIn: 0.1, // share of its length it fades in over at the window (was 0.06)
  fadeOut: 0.75, // share of its length (at the end) it fades out over, gradually (was 0.45: its far end showed)
  soft: 1.8, // its profile across: the higher, the narrower its bright core (was 3: sharper)
  dustScale: 0.3, // the dust's clumps (per unit: ~3 units across)
  dustDrift: [0.12, 0.05, -0.08], // its slow drift (units / s)
  dustMin: 0.2, // a shaft's strength where there is the least dust (share of its full)
  dustContrast: 1.6, // how unevenly the dust is spread (higher: clearer gaps in it)
  scatter: 0.35, // forward scattering (0: the same from every side; Henyey-Greenstein g)
  scatterRef: 0.8, // … normalised to its strength at this cosine (the shots' usual: looking roughly toward the sun)
  scatterMax: 1.5, // … at most this × that
  seed: 7, // the shafts' layout (the same every time)
  /** Dust motes in the light. */
  motes: {
    count: 4000, // (was 11000 tiny ones: unseen; then 6000: too much)
    box: [18, 11, 18], // the box of air they fill round the camera (x, y, z; wrapped as it moves) …
    ahead: 6, // … its centre this far ahead of the camera (where it looks)
    size: [0.0075, 0.029], // world units: a mote's (most of them small; under a pixel they dim, not grow; between 0.009–0.034 and 0.006–0.024: too small)
    sizeSkew: 2, // rand ^ this (was 2.6)
    wander: 0.22, // units: each one's slow wandering round its drift
    wanderHz: [0.04, 0.16], // … how fast
    glintHz: [0.15, 0.7], // their glint as they turn
    stretch: [1, 2.6], // a mote's shape: this long for its width (most near round) …
    lumps: 0.35, // … this lumpy (its outline uneven) …
    spin: [-0.6, 0.6], // … turning this fast (rad / s)
    glintMin: 0.55, // … their brightness between glints (share of it at a glint; was 0.35)
    litCurve: 0.45, // lit ^ this: a mote anywhere in a shaft shows (not only in its bright core; was 1)
    brightness: 15, // × the sunlight's colour at a mote fully in a shaft (was 26: too much; 10 went unseen)
    near: [0.25, 0.9], // faded in from this near the camera to this (no big blur right at the lens)
    far: 14, // … and out toward this far
  },
};

export function createOfficeSunRays({ THREE, scene, windows, gapYs, hitTargets = [], landOn = null, isViewCamera = null, settings = OFFICE_SUN_RAYS }) {
  const S = settings;
  const dir = new THREE.Vector3();
  const setDip = (deg) => {
    const a = (deg * Math.PI) / 180;
    const h = Math.hypot(S.heading[0], S.heading[1]) || 1;
    dir.set((S.heading[0] / h) * Math.cos(a), -Math.sin(a), (S.heading[1] / h) * Math.cos(a));
  };
  setDip(S.dipDeg); // the layout (and where each shaft ends) is worked out with the blinds open
  let seed = S.seed;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const gaps = gapYs.filter((y) => y >= S.fromY[0] && y <= S.fromY[1]);
  const panes = windows.filter((w) => w.maxX > S.x[0] && w.minX < S.x[1]);
  const shafts = [];
  if (gaps.length && panes.length) {
    const ray = new THREE.Raycaster();
    const from = new THREE.Vector3();
    const paneAt = (x) => panes.find((w) => x >= w.minX && x <= w.maxX && x >= S.x[0] && x <= S.x[1]);
    // A shaft from a spot on the desk: traced back against the sun to the glass, moved to the gap nearest there.
    const fromDesk = () => {
      for (let t = 0; t < S.tries; t++) {
        const tx = landOn.minX + (landOn.maxX - landOn.minX) * rand();
        const tz = landOn.minZ + (landOn.maxZ - landOn.minZ) * rand();
        const z0 = panes[0].z;
        const back = (z0 - tz) / dir.z; // ≤ 0: back along the sun's way
        const x = tx + dir.x * back;
        const y = landOn.y + dir.y * back;
        const w = paneAt(x);
        if (!w || y < S.fromY[0] || y > S.fromY[1]) continue;
        let gy = gaps[0];
        for (const g of gaps) if (Math.abs(g - y) < Math.abs(gy - y)) gy = g;
        return { x, y: gy, z: w.z };
      }
      return null;
    };
    const anywhere = () => {
      const w = panes[Math.floor(rand() * panes.length)];
      const lo = Math.max(w.minX, S.x[0]);
      const hi = Math.min(w.maxX, S.x[1]);
      return { x: lo + (hi - lo) * rand(), y: gaps[Math.floor(rand() * gaps.length)], z: w.z };
    };
    const nrm = new THREE.Vector3();
    for (let i = 0; i < S.count; i++) {
      // Only shafts that go well into the room and end on something level (the desk, the floor) or nowhere: one
      // that a prop stops right away (musa, the plant) was a short blob, cut off at the prop.
      let at = null;
      let len = 0;
      let endY = -1e4;
      for (let t = 0; t < S.tries && !at; t++) {
        const a = (landOn && rand() < S.landShare && fromDesk()) || anywhere();
        from.set(a.x, a.y, a.z);
        ray.set(from, dir);
        ray.far = S.maxLen;
        const hit = hitTargets.length ? ray.intersectObjects(hitTargets, false)[0] : null;
        if (hit) {
          const up = hit.face ? nrm.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).y : 1;
          if (hit.distance < S.minLen || up < 0.7) continue;
        }
        at = a;
        len = hit ? hit.distance : S.maxLen;
        endY = hit ? hit.point.y : -1e4;
      }
      if (!at) continue;
      const k = rand();
      shafts.push({
        x: at.x, y: at.y, z: at.z, len, endY,
        width: S.width[0] + (S.width[1] - S.width[0]) * k * k, // narrow ones more often
        opacity: S.opacity[0] + (S.opacity[1] - S.opacity[0]) * rand(),
        spare: rand(), // (keeps the layout as it was)
      });
    }
  }

  const n = shafts.length;
  const start = new Float32Array(n * 4 * 3);
  const param = new Float32Array(n * 4 * 4); // len, width, opacity, the height of what it ends on
  const uv = new Float32Array(n * 4 * 2);
  const position = new Float32Array(n * 4 * 3); // unused by the shader (bounds only)
  const index = new Uint32Array(n * 6);
  shafts.forEach((s, i) => {
    for (let c = 0; c < 4; c++) {
      const v = i * 4 + c;
      start.set([s.x, s.y, s.z], v * 3);
      param.set([s.len, s.width, s.opacity, s.endY], v * 4);
      const across = c & 1;
      const along = c >> 1;
      uv.set([across, along], v * 2);
      position.set([s.x + dir.x * s.len * along, s.y + dir.y * s.len * along, s.z + dir.z * s.len * along], v * 3);
    }
    const v = i * 4;
    index.set([v, v + 1, v + 2, v + 2, v + 1, v + 3], i * 6);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geo.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
  geo.setAttribute("aParam", new THREE.BufferAttribute(param, 4));
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeBoundingSphere();

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uDir: { value: dir },
      uStrength: { value: 0 },
      uOpen: { value: 1 },
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(...S.color) },
      uFadeIn: { value: S.fadeIn },
      uFadeOut: { value: S.fadeOut },
      uSoft: { value: S.soft },
      uGroundSoft: { value: S.groundSoft },
      uDustScale: { value: S.dustScale },
      uDustDrift: { value: new THREE.Vector3(...S.dustDrift) },
      uDustMin: { value: S.dustMin },
      uDustContrast: { value: S.dustContrast },
      uG: { value: S.scatter },
      uScatterRef: { value: S.scatterRef },
      uScatterMax: { value: S.scatterMax },
    },
    vertexShader: `
      attribute vec3 aStart;
      attribute vec4 aParam;
      uniform vec3 uDir;
      uniform float uOpen;
      varying vec2 vUv;
      varying float vA;
      varying vec3 vW;
      varying float vEndY;
      void main() {
        vUv = uv;
        vEndY = aParam.w;
        vec3 p = aStart + uDir * aParam.x * uv.y;
        // turned about its axis to face the camera
        vec3 toCam = cameraPosition - p;
        vec3 side = cross(uDir, toCam);
        float sl = length(side);
        side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
        p += side * (uv.x - 0.5) * aParam.y * uOpen; // thinner as the gaps close
        vA = aParam.z;
        vW = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor, uDir, uDustDrift;
      uniform float uStrength, uOpen, uFadeIn, uFadeOut, uSoft, uTime;
      uniform float uDustScale, uDustMin, uDustContrast, uG, uScatterRef, uScatterMax;
      varying vec2 vUv;
      varying float vA;
      varying vec3 vW;
      varying float vEndY;
      uniform float uGroundSoft;
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }
      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
                   mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
      }
      float hg(float c) {
        float g2 = uG * uG;
        return (1.0 - g2) / pow(1.0 + g2 - 2.0 * uG * c, 1.5);
      }
      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float across = exp(-x * x * uSoft) * (1.0 - x * x); // soft to its edges
        float e = 1.0 - smoothstep(1.0 - uFadeOut, 1.0, vUv.y);
        float along = smoothstep(0.0, uFadeIn, vUv.y) * e * e; // a long, gradual fade to its far end
        along *= smoothstep(vEndY, vEndY + uGroundSoft, vW.y); // and out just above what it ends on
        // the dust the camera looks through here (drifting), two octaves
        vec3 q = vW * uDustScale - uDustDrift * uDustScale * uTime;
        float dust = 0.65 * noise(q) + 0.35 * noise(q * 2.3 + 7.1);
        dust = clamp((dust - 0.5) * uDustContrast + 0.5, 0.0, 1.0);
        float d = mix(uDustMin, 1.0, dust);
        // forward scattering: brighter looking toward the sun
        float c = dot(uDir, normalize(cameraPosition - vW));
        float ph = min(hg(c) / hg(uScatterRef), uScatterMax);
        float a = vA * across * along * d * ph * uStrength * smoothstep(0.0, 0.35, uOpen);
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
  // --- The dust motes: a box of air round the camera; each lit by the shafts it is in (tested in the vertex shader). ---
  const M = S.motes;
  const shaftTex = new Float32Array(Math.max(1, n) * 2 * 4);
  shafts.forEach((s, i) => {
    shaftTex.set([s.x, s.y, s.z, s.len, s.width, s.opacity / S.opacity[1], s.endY, 0], i * 8);
  });
  const shaftData = new THREE.DataTexture(shaftTex, 2, Math.max(1, n), THREE.RGBAFormat, THREE.FloatType);
  shaftData.minFilter = shaftData.magFilter = THREE.NearestFilter;
  shaftData.needsUpdate = true;
  const mN = n > 0 ? M.count : 0;
  const mSeed = new Float32Array(mN * 3);
  const mRand = new Float32Array(mN * 4);
  const mShape = new Float32Array(mN * 4); // stretch, angle, lump seed, spin
  for (let i = 0; i < mN; i++) {
    const k = Math.random();
    mShape.set([
      M.stretch[0] + (M.stretch[1] - M.stretch[0]) * k * k,
      Math.random() * Math.PI,
      Math.random() * 6.283,
      M.spin[0] + (M.spin[1] - M.spin[0]) * Math.random(),
    ], i * 4);
    mSeed.set([Math.random(), Math.random(), Math.random()], i * 3);
    mRand.set([
      M.size[0] + (M.size[1] - M.size[0]) * Math.pow(Math.random(), M.sizeSkew),
      Math.random() * 6.283,
      M.wanderHz[0] + (M.wanderHz[1] - M.wanderHz[0]) * Math.random(),
      M.glintHz[0] + (M.glintHz[1] - M.glintHz[0]) * Math.random(),
    ], i * 4);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(mSeed, 3)); // 0..1 in the box
  dustGeo.setAttribute("aRand", new THREE.BufferAttribute(mRand, 4));
  dustGeo.setAttribute("aShape", new THREE.BufferAttribute(mShape, 4));
  const dustMat = new THREE.ShaderMaterial({
    defines: { SHAFTS: Math.max(1, n) },
    uniforms: {
      uShafts: { value: shaftData },
      uDir: mat.uniforms.uDir,
      uStrength: mat.uniforms.uStrength,
      uOpen: mat.uniforms.uOpen,
      uTime: mat.uniforms.uTime,
      uColor: { value: new THREE.Color(...S.color).multiplyScalar(M.brightness) },
      uFadeIn: mat.uniforms.uFadeIn,
      uFadeOut: mat.uniforms.uFadeOut,
      uSoft: mat.uniforms.uSoft,
      uGroundSoft: mat.uniforms.uGroundSoft,
      uDustDrift: mat.uniforms.uDustDrift,
      uG: mat.uniforms.uG,
      uScatterRef: mat.uniforms.uScatterRef,
      uScatterMax: mat.uniforms.uScatterMax,
      uBox: { value: new THREE.Vector3(...M.box) },
      uAhead: { value: M.ahead },
      uWander: { value: M.wander },
      uLumps: { value: M.lumps },
      uShow: { value: 1 }, // 0 in the scene's other renders (see onBeforeRender)
      uGlintMin: { value: M.glintMin },
      uLitCurve: { value: M.litCurve },
      uNear: { value: new THREE.Vector2(...M.near) },
      uFar: { value: M.far },
      uViewH: { value: 800 },
    },
    vertexShader: `
      attribute vec4 aRand; // size, phase, wander Hz, glint Hz
      attribute vec4 aShape; // stretch, angle, lump seed, spin
      varying vec4 vShape;
      uniform sampler2D uShafts;
      uniform vec3 uDir, uDustDrift, uBox;
      uniform float uOpen, uTime, uFadeIn, uFadeOut, uSoft, uGroundSoft, uAhead, uWander, uFar, uViewH, uGlintMin, uLitCurve;
      uniform float uG, uScatterRef, uScatterMax;
      uniform vec2 uNear;
      varying float vA;
      float hg(float c) {
        float g2 = uG * uG;
        return (1.0 - g2) / pow(1.0 + g2 - 2.0 * uG * c, 1.5);
      }
      void main() {
        // where it is: drifting with the air, wandering round that, in the box round the camera (wrapped)
        vec3 viewDir = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
        vec3 centre = cameraPosition + viewDir * uAhead;
        float ph = aRand.y;
        float w = 6.2832 * aRand.z * uTime;
        vec3 p = position * uBox + uDustDrift * uTime
          + uWander * vec3(sin(w + ph), sin(w * 0.83 + ph * 1.7), sin(w * 1.21 + ph * 2.3));
        p = centre + mod(p - centre + 0.5 * uBox, uBox) - 0.5 * uBox;
        // how lit: the brightest shaft it is in (by that shaft's fades, as drawn)
        float lit = 0.0;
        for (int i = 0; i < SHAFTS; i++) {
          vec4 s0 = texelFetch(uShafts, ivec2(0, i), 0); // start, length
          vec4 s1 = texelFetch(uShafts, ivec2(1, i), 0); // width, strength, end height
          vec3 v = p - s0.xyz;
          float t = dot(v, uDir);
          if (t < 0.0 || t > s0.w) continue;
          float hw = 0.5 * s1.x * uOpen;
          float r = length(v - uDir * t);
          if (r >= hw) continue;
          float u = t / s0.w;
          float e = 1.0 - smoothstep(1.0 - uFadeOut, 1.0, u);
          float along = smoothstep(0.0, uFadeIn, u) * e * e * smoothstep(s1.z, s1.z + uGroundSoft, p.y);
          float x = r / hw;
          float across = exp(-x * x * uSoft) * (1.0 - x * x);
          lit = max(lit, along * across * s1.y);
        }
        vec4 mv = viewMatrix * vec4(p, 1.0);
        float dist = -mv.z;
        // a glint now and then (as it turns), brighter looking toward the sun
        float g = 0.5 + 0.5 * sin(6.2832 * aRand.w * uTime + ph * 3.0);
        float glint = uGlintMin + (1.0 - uGlintMin) * g * g * g;
        float c = dot(uDir, normalize(cameraPosition - p));
        float sc = min(hg(c) / hg(uScatterRef), uScatterMax);
        float fade = smoothstep(uNear.x, uNear.y, dist) * (1.0 - smoothstep(uFar * 0.6, uFar, dist));
        float px = aRand.x * projectionMatrix[1][1] * 0.5 * uViewH / max(0.05, dist);
        vShape = vec4(aShape.x, aShape.y + aShape.w * uTime, aShape.z, 0.0);
        vA = pow(lit, uLitCurve) * glint * sc * fade * min(1.0, px) * smoothstep(0.0, 0.35, uOpen);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (vA <= 0.001 || dist <= 0.0) ? 0.0 : max(1.0, px);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uStrength, uLumps, uShow;
      varying float vA;
      varying vec4 vShape;
      void main() {
        // its own shape: turned, drawn out along one axis, its outline a little lumpy
        vec2 c = (gl_PointCoord - 0.5) * 2.0;
        float ca = cos(vShape.y), sa = sin(vShape.y);
        c = vec2(ca * c.x - sa * c.y, sa * c.x + ca * c.y);
        c.y *= vShape.x;
        float ang = atan(c.y, c.x);
        float lump = 1.0 + uLumps * (0.6 * sin(ang * 3.0 + vShape.z) + 0.4 * sin(ang * 5.0 + vShape.z * 2.3)) * 0.5;
        float d = length(c) * lump;
        if (d > 1.0 || uShow < 0.5) discard;
        float a = 1.0 - d;
        a = a * a * 0.7 + a * 0.3; // a hot centre with a soft rim (was a²: a single bright pixel)
        gl_FragColor = vec4(uColor * a * vA * uStrength, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  dust.name = "officeSunRayDust";
  dust.frustumCulled = false; // placed round the camera in the shader
  dust.renderOrder = 5;
  dust.visible = false;
  const _dv2 = new THREE.Vector2();
  dust.onBeforeRender = (renderer, _scene, camera) => {
    dustMat.uniforms.uViewH.value = renderer.getDrawingBufferSize(_dv2).y;
    dustMat.uniforms.uShow.value = !isViewCamera || isViewCamera(camera) ? 1 : 0;
    dustMat.uniformsNeedUpdate = true;
  };
  scene.add(dust);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "officeSunRays";
  mesh.frustumCulled = false; // turned to the camera in the shader
  mesh.renderOrder = 4;
  mesh.visible = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  scene.add(mesh);

  function update(dt, strength, open) {
    mat.uniforms.uTime.value += Math.max(0, dt);
    mat.uniforms.uStrength.value = strength;
    mat.uniforms.uOpen.value = Math.max(0, Math.min(1, open));
    mesh.visible = n > 0 && strength > 0.001 && open > 0.001;
    dust.visible = mN > 0 && mesh.visible;
  }
  function dispose() {
    mesh.removeFromParent();
    dust.removeFromParent();
    geo.dispose();
    mat.dispose();
    dustGeo.dispose();
    dustMat.dispose();
    shaftData.dispose();
  }
  return { mesh, dust, update, dispose, count: n };
}
