/**
 * The about page's surroundings of the track, a set per section (aboutContent.js `env`), handed over as you scroll:
 * each set rises in (grows up from the track's level) as its section comes and sinks away as it goes.
 *   gates    neon hexagonal frames the track runs through
 *   pillars  thin columns of light either side, of all heights, a bright cap on each
 *   city     dark blocks either side, some of them lit in the accent
 *   orbs     big soft glows floating high over it, slowly bobbing
 *   floor    a wide grid far under the track, its lines flowing with it
 * Built in the track's frame (aboutTrack.js: the car at its origin facing +Z, the surface y = 0), flowing past
 * the car as it drives (`distance`), bending away with the track beyond it; gone near the camera and far off.
 */
export const ABOUT_ENV = {
  length: 120, // the stretch they're laid along (repeats), half each side of the car
  reach: 0.65, // a section's set is on within this much scroll of it (sections)
  near: [4, 11], // world units from the camera: hidden closer than the first, whole from the second
  far: [34, 56], // track units from the car: whole up to the first, gone by the second
  gates: { every: 10, radius: 1.05, tube: 0.045, sides: 6 }, // radius × the track's width
  pillars: { every: 4.2, out: 1.4, height: [1.2, 7], width: 0.07 }, // out: past the track's edge
  city: { count: 150, out: [2.4, 15], height: [0.6, 9], size: [0.8, 2.6], lit: 0.18, below: 3 },
  orbs: { count: 14, out: [4, 16], height: [3, 9], size: [2.5, 6] },
  floor: { depth: 3.2, size: 160 },
};

const rnd = (a, b) => a + Math.random() * (b - a);
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

function glowTexture(THREE) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createAboutEnv(THREE, E = ABOUT_ENV) {
  const group = new THREE.Group();
  const L = E.length;
  const o = new THREE.Object3D();
  const _w = new THREE.Vector3();

  // ---- gates
  const G = E.gates;
  const gateN = Math.round(L / G.every);
  const gateMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const gates = new THREE.InstancedMesh(new THREE.TorusGeometry(1, G.tube, 6, G.sides), gateMat, gateN);
  const gateItems = Array.from({ length: gateN }, (_, i) => ({ z: i * G.every, x: 0, y: 0, s: 1 }));

  // ---- pillars (a column and its cap)
  const P = E.pillars;
  const pillarN = Math.round(L / P.every) * 2;
  const pillarMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const capMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const pillarGeo = new THREE.CylinderGeometry(1, 1, 1, 6);
  pillarGeo.translate(0, 0.5, 0);
  const pillars = new THREE.InstancedMesh(pillarGeo, pillarMat, pillarN);
  const caps = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), capMat, pillarN);
  const pillarItems = Array.from({ length: pillarN }, (_, i) => ({ z: Math.floor(i / 2) * P.every + (i % 2) * P.every * 0.5, side: i % 2 ? 1 : -1, h: rnd(P.height[0], P.height[1]), out: P.out + Math.random() * 0.6 }));

  // ---- city
  const C = E.city;
  const cityMat = new THREE.MeshStandardMaterial({ color: 0x15161c, roughness: 0.6, metalness: 0.3, envMapIntensity: 0.4, transparent: true });
  const litMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false });
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  boxGeo.translate(0, 0.5, 0);
  const litN = Math.round(C.count * C.lit);
  const city = new THREE.InstancedMesh(boxGeo, cityMat, C.count - litN);
  const cityLit = new THREE.InstancedMesh(boxGeo, litMat, litN);
  const cityItems = Array.from({ length: C.count }, (_, i) => {
    const lit = i >= C.count - litN;
    return {
      z: Math.random() * L,
      side: Math.random() < 0.5 ? -1 : 1,
      out: rnd(C.out[0], C.out[1]),
      h: lit ? rnd(0.15, 0.5) : rnd(C.height[0], C.height[1]) * (0.4 + Math.random() * 0.6),
      sx: rnd(C.size[0], C.size[1]) * (lit ? 0.35 : 1),
      sz: rnd(C.size[0], C.size[1]) * (lit ? 0.35 : 1),
      y0: lit ? rnd(0.5, 6) : -C.below,
      lit,
    };
  });

  // ---- orbs
  const O = E.orbs;
  const glow = glowTexture(THREE);
  const orbs = Array.from({ length: O.count }, () => {
    const m = new THREE.SpriteMaterial({ map: glow, color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const s = new THREE.Sprite(m);
    group.add(s);
    return { sprite: s, z: Math.random() * L, side: Math.random() < 0.5 ? -1 : 1, out: rnd(O.out[0], O.out[1]), y: rnd(O.height[0], O.height[1]), size: rnd(O.size[0], O.size[1]), ph: Math.random() * 6.3 };
  });

  // ---- floor
  const floorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    extensions: { derivatives: true },
    uniforms: { uColor: { value: new THREE.Color() }, uAlpha: { value: 0 }, uDist: { value: 0 }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vP;
      void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; uniform float uAlpha; uniform float uDist; uniform float uTime;
      varying vec2 vP;
      void main() {
        vec2 p = vec2(vP.x, vP.y + uDist);
        vec2 g = p / 2.5;
        vec2 w = abs(fract(g - 0.5) - 0.5) / fwidth(g);
        float line = 1.0 - min(min(w.x, w.y), 1.0);
        vec2 g2 = p / 12.5;
        vec2 w2 = abs(fract(g2 - 0.5) - 0.5) / fwidth(g2);
        float major = 1.0 - min(min(w2.x, w2.y), 1.0);
        float d = length(vP);
        float fade = 1.0 - smoothstep(14.0, 70.0, d);
        float pulse = 0.6 + 0.4 * sin(d * 0.25 - uTime * 1.5);
        float a = (line * 0.25 + major * 0.7 * pulse) * fade * uAlpha;
        gl_FragColor = vec4(uColor * (0.6 + major), a);
      }`,
  });
  const floorGeo = new THREE.PlaneGeometry(E.floor.size, E.floor.size, 1, 1);
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -E.floor.depth;
  floor.renderOrder = -2;

  for (const m of [gates, pillars, caps, city, cityLit]) {
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(m);
  }
  group.add(floor);

  const weights = { gates: 0, pillars: 0, city: 0, orbs: 0, floor: 0 };
  const tmp = new THREE.Color();

  /** Where track z (its frame, around the car) is, with the track's bend beyond its straight. */
  function bent(x, y, z, track) {
    const far = Math.max(Math.abs(z) - track.straight, 0);
    const side = Math.sign(z);
    return [x + track.bend * far * far * 0.006 * side, y + track.hill * far * far * 0.003, z];
  }
  /** How much of a thing at track z shows (far off, and near the camera). */
  function seen(x, y, z, rigMatrix) {
    const farK = 1 - smooth(clamp01((Math.abs(z) - E.far[0]) / (E.far[1] - E.far[0])));
    if (farK <= 0) return 0;
    _w.set(x, y, z).applyMatrix4(rigMatrix);
    const depth = -_w.z;
    return farK * smooth(clamp01((depth - E.near[0]) / (E.near[1] - E.near[0])));
  }
  const wrap = (z, distance) => ((((z - distance) % L) + L) % L) - L / 2;

  return {
    group,
    /**
     * Each frame. `sections`/`progress`: which sets are on; `track`: { width, bend, hill, straight };
     * `rigMatrix`: the track frame's world matrix (for the camera's nearness).
     */
    update({ sections, progress, distance, track, accent, accent2, rigMatrix, time }) {
      for (const k in weights) weights[k] = 0;
      sections.forEach((s, i) => {
        const w = smooth(clamp01(1 - Math.abs(progress - i) / E.reach));
        for (const k of [].concat(s.env || [])) weights[k] = Math.max(weights[k], w);
      });
      const half = track.width / 2;

      // gates
      const wg = weights.gates;
      gates.visible = wg > 0.005;
      if (gates.visible) {
        gateMat.color.copy(accent).lerp(accent2, 0.5 + 0.5 * Math.sin(time * 0.4)).multiplyScalar(1.6 * wg);
        const r = track.width * G.radius;
        gateItems.forEach((g, i) => {
          const z = wrap(g.z, distance);
          const [x, y] = bent(0, 0, z, track);
          const k = seen(x, y, z, rigMatrix) * smooth(wg);
          o.position.set(x, y + r * 0.35 * k - r * 0.35, z);
          o.rotation.set(0, 0, Math.PI / 6 + Math.sin(time * 0.3 + i) * 0.05);
          o.scale.set(r * k + 1e-4, r * k + 1e-4, r * k + 1e-4);
          o.updateMatrix();
          gates.setMatrixAt(i, o.matrix);
        });
        gates.instanceMatrix.needsUpdate = true;
      }

      // pillars
      const wp = weights.pillars;
      pillars.visible = caps.visible = wp > 0.005;
      if (pillars.visible) {
        pillarMat.color.copy(accent).multiplyScalar(0.7 * wp);
        capMat.color.copy(accent2).lerp(tmp.set(0xffffff), 0.4).multiplyScalar(2 * wp);
        pillarItems.forEach((p, i) => {
          const z = wrap(p.z, distance);
          const [x, y] = bent(p.side * (half + p.out), 0, z, track);
          const k = seen(x, y, z, rigMatrix) * smooth(wp);
          const h = p.h * k + 1e-4;
          o.rotation.set(0, 0, 0);
          o.position.set(x, y - 2 + 2 * k, z);
          o.scale.set(P.width, h, P.width);
          o.updateMatrix();
          pillars.setMatrixAt(i, o.matrix);
          o.position.y += h;
          o.scale.setScalar(P.width * 2.2 * k + 1e-4);
          o.updateMatrix();
          caps.setMatrixAt(i, o.matrix);
        });
        pillars.instanceMatrix.needsUpdate = true;
        caps.instanceMatrix.needsUpdate = true;
      }

      // city
      const wc = weights.city;
      city.visible = cityLit.visible = wc > 0.005;
      if (city.visible) {
        cityMat.opacity = Math.min(1, wc * 1.5);
        litMat.color.copy(accent).lerp(accent2, 0.3).multiplyScalar(1.4 * wc);
        let a = 0;
        let b = 0;
        for (const c of cityItems) {
          const z = wrap(c.z, distance);
          const [x, y] = bent(c.side * (half + c.out), 0, z, track);
          const k = seen(x, y, z, rigMatrix) * smooth(wc);
          o.rotation.set(0, 0, 0);
          if (c.lit) {
            o.position.set(x, y + c.y0 * k - 3 * (1 - k), z);
            o.scale.set(c.sx * k + 1e-4, c.h * k + 1e-4, c.sz * k + 1e-4);
          } else {
            o.position.set(x, y + c.y0, z);
            o.scale.set(c.sx, (c.h + C.below) * k + 1e-4, c.sz);
          }
          o.updateMatrix();
          if (c.lit) cityLit.setMatrixAt(b++, o.matrix);
          else city.setMatrixAt(a++, o.matrix);
        }
        city.instanceMatrix.needsUpdate = true;
        cityLit.instanceMatrix.needsUpdate = true;
      }

      // orbs
      const wo = weights.orbs;
      for (const b of orbs) {
        b.sprite.visible = wo > 0.005;
        if (!b.sprite.visible) continue;
        const z = wrap(b.z, distance * 0.6);
        const [x, y] = bent(b.side * (half + b.out), b.y + Math.sin(time * 0.5 + b.ph) * 0.6, z, track);
        const k = seen(x, y, z, rigMatrix) * smooth(wo);
        b.sprite.position.set(x, y - 4 * (1 - smooth(wo)), z);
        b.sprite.scale.setScalar(b.size);
        b.sprite.material.opacity = 0.55 * k;
        b.sprite.material.color.copy(b.side > 0 ? accent : accent2);
      }

      // floor
      const wf = weights.floor;
      floor.visible = wf > 0.005;
      if (floor.visible) {
        floorMat.uniforms.uAlpha.value = wf;
        floorMat.uniforms.uColor.value.copy(accent).lerp(accent2, 0.35);
        floorMat.uniforms.uDist.value = distance;
        floorMat.uniforms.uTime.value = time;
        floor.position.y = -E.floor.depth - 3 * (1 - smooth(wf));
      }
    },
  };
}
