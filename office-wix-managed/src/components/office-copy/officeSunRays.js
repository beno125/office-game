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
 * createOfficeSunRays({ THREE, scene, windows, gapYs, hitTargets, landOn }) → { mesh, update(dt, strength, open), dispose() }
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
  opacity: [0.075, 0.24], // each shaft's peak (where the dust is thickest; softer and dust-broken, so fainter overall; was [0.045, 0.14])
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
  }
  function dispose() {
    mesh.removeFromParent();
    geo.dispose();
    mat.dispose();
  }
  return { mesh, update, dispose, count: n };
}
