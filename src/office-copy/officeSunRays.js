/**
 * Sun rays through the window blinds, for the office intro's bright shots: soft shafts of light that come in through
 * the gaps between the slats and slant down into the room (toward the camera), ending where they meet the desk, a
 * prop or the floor. As the blinds close the gaps narrow, the shafts thin with them and are cut off when the slats
 * meet. Additive and faint, so the bright room looks as it did; hidden (not drawn) whenever its strength is 0.
 *
 * Each shaft is one quad on its axis (from its gap along the sun's direction), turned about that axis to face the
 * camera (in the vertex shader), soft across its width and faded in at the window and out toward its end.
 *
 * createOfficeSunRays({ THREE, scene, windows, gapYs, hitTargets, landOn }) → { mesh, update(dt, strength, open, tilt), dispose() }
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
  // (the slats, 2 deep with gaps of 0.9, let through nothing steeper than ~24°; was 39°, steeper than the slats)
  followTilt: 1, // as the blinds close the shafts tilt down with the slats (× the slats' tilt)
  fromY: [7, 24], // the gaps the shafts start at (heights; level shafts from higher pass over the shots)
  x: [-24, 30], // across the windows (only where there is glass)
  landShare: 0.45, // this share of the shafts are aimed to land on the desk (the rest start anywhere on the glass)
  tries: 12, // attempts for each shaft to find a landing whose way back reaches the glass at a gap
  width: [0.8, 3.2], // a shaft's width (narrow ones more often)
  maxLen: 46, // a shaft's longest (when nothing is in its way)
  opacity: [0.045, 0.14], // each shaft's strength (faint: they add up where they cross; was [0.085, 0.26])
  color: [1.0, 0.93, 0.78], // warm sunlight
  fadeIn: 0.06, // share of its length it fades in over at the window
  fadeOut: 0.45, // share of its length (at the end) it fades out over
  shimmer: 0.18, // the shafts' slow flicker (share of their strength) …
  shimmerHz: 0.35, // … and how fast
  seed: 7, // the shafts' layout (the same every time)
};

export function createOfficeSunRays({ THREE, scene, windows, gapYs, hitTargets = [], landOn = null, settings = OFFICE_SUN_RAYS }) {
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
    for (let i = 0; i < S.count; i++) {
      const at = (landOn && rand() < S.landShare && fromDesk()) || anywhere();
      from.set(at.x, at.y, at.z);
      ray.set(from, dir);
      ray.far = S.maxLen;
      const hit = hitTargets.length ? ray.intersectObjects(hitTargets, false)[0] : null;
      const len = hit ? hit.distance : S.maxLen;
      if (len < 1) continue;
      const k = rand();
      shafts.push({
        x: at.x, y: at.y, z: at.z, len,
        width: S.width[0] + (S.width[1] - S.width[0]) * k * k, // narrow ones more often
        opacity: S.opacity[0] + (S.opacity[1] - S.opacity[0]) * rand(),
        phase: rand() * Math.PI * 2,
      });
    }
  }

  const n = shafts.length;
  const start = new Float32Array(n * 4 * 3);
  const param = new Float32Array(n * 4 * 4); // len, width, opacity, phase
  const uv = new Float32Array(n * 4 * 2);
  const position = new Float32Array(n * 4 * 3); // unused by the shader (bounds only)
  const index = new Uint32Array(n * 6);
  shafts.forEach((s, i) => {
    for (let c = 0; c < 4; c++) {
      const v = i * 4 + c;
      start.set([s.x, s.y, s.z], v * 3);
      param.set([s.len, s.width, s.opacity, s.phase], v * 4);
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
      uShimmer: { value: S.shimmer },
      uShimmerW: { value: 2 * Math.PI * S.shimmerHz },
    },
    vertexShader: `
      attribute vec3 aStart;
      attribute vec4 aParam;
      uniform vec3 uDir;
      uniform float uOpen, uTime, uShimmer, uShimmerW;
      varying vec2 vUv;
      varying float vA;
      void main() {
        vUv = uv;
        vec3 p = aStart + uDir * aParam.x * uv.y;
        // turned about its axis to face the camera
        vec3 toCam = cameraPosition - p;
        vec3 side = cross(uDir, toCam);
        float sl = length(side);
        side = sl > 1e-4 ? side / sl : vec3(1.0, 0.0, 0.0);
        p += side * (uv.x - 0.5) * aParam.y * uOpen; // thinner as the gaps close
        vA = aParam.z * (1.0 - uShimmer * (0.5 + 0.5 * sin(uTime * uShimmerW + aParam.w)));
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uStrength, uOpen, uFadeIn, uFadeOut;
      varying vec2 vUv;
      varying float vA;
      void main() {
        float x = (vUv.x - 0.5) * 2.0;
        float across = exp(-x * x * 3.0) * (1.0 - x * x); // soft to its edges
        float along = smoothstep(0.0, uFadeIn, vUv.y) * (1.0 - smoothstep(1.0 - uFadeOut, 1.0, vUv.y));
        float a = vA * across * along * uStrength * smoothstep(0.0, 0.35, uOpen);
        gl_FragColor = vec4(uColor * a, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: true,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "officeSunRays";
  mesh.frustumCulled = false; // turned to the camera in the shader
  mesh.renderOrder = 4;
  mesh.visible = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  scene.add(mesh);

  /** tilt: the slats' tilt (radians, down toward the room); the shafts follow it. */
  function update(dt, strength, open, tilt = 0) {
    setDip(S.dipDeg + ((tilt * 180) / Math.PI) * S.followTilt);
    mat.uniforms.uTime.value += Math.max(0, dt);
    mat.uniforms.uStrength.value = strength;
    mat.uniforms.uOpen.value = Math.max(0, Math.min(1, open));
    mesh.visible = n > 0 && strength > 0.001 && open > 0.001;
  }
  function dispose() {
    mesh.removeFromParent();
    geo.dispose();
    mat.dispose();
  }
  return { mesh, update, dispose, count: n };
}
