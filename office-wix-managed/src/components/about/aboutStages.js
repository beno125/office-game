/**
 * The about page's sets round the car, one per section's `stage` (aboutContent.js), each growing in as its section
 * comes on screen and shrinking away as it goes (its weight 0..1), and the particles (their amounts from the shots):
 *   turntable  glowing rings turning on the floor round the car
 *   road       an asphalt strip with lane lines and light posts streaming past
 *   tunnel     neon arches the car speeds through
 *   orbit      nine glowing beads circling the car (the stack's tools)
 *   blueprint  a fine blueprint grid under the exploded car
 * (The worlds' sets are aboutWorldProps.js.) Lengths in world units: the car is ABOUT_SCENE.carLength (4) long,
 * facing +Z; the track streams toward -Z.
 */
export const ABOUT_STAGES = {
  rings: [3.4, 4.6, 6.2], // turntable ring radii
  ringSpin: [0.18, -0.12, 0.07], // rad/s each
  road: { width: 7.5, length: 120, postEvery: 6, postX: 5.6, postHeight: 1.6 },
  tunnel: { count: 12, every: 6, radius: 5.2, tube: 0.06 },
  orbit: { count: 9, radius: 5.4, spin: 0.25, bead: 0.18 },
  blueprintCell: 0.5,
  particles: {
    dust: { count: 420, box: [24, 7, 24], size: 1.6 },
    sparks: { count: 260, radius: 7.5, height: 7, rise: [0.6, 1.6], size: 2.4 },
    streaks: { count: 140, box: [20, 5, 60], len: [1.5, 4.5], speed: 26 },
  },
};

const smooth = (t) => t * t * (3 - 2 * t);
/** A pop-in scale: overshoots a little before it settles. */
const pop = (w) => {
  if (w <= 0) return 1e-4;
  const t = Math.min(w, 1);
  return 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
};

function additive(THREE, color = 0xffffff, opacity = 1) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
}

function makeRoadMaterial(THREE) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uAccent: { value: new THREE.Color() }, uFlow: { value: 0 }, uAlpha: { value: 0 }, uHalf: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        vUv = uv;
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uAccent;
      uniform float uFlow;
      uniform float uAlpha;
      uniform float uHalf;
      varying vec2 vUv;
      varying vec3 vW;
      void main() {
        float x = abs(vW.x) / uHalf;              // 0 centre .. 1 edge
        float z = vW.z + uFlow;
        float edge = smoothstep(0.93, 0.95, x) * (1.0 - smoothstep(0.985, 1.0, x));
        float dash = step(0.5, fract(z / 3.0)) * (1.0 - smoothstep(0.012, 0.022, x));
        float lane = step(0.5, fract(z / 3.0 + 0.5)) * (1.0 - smoothstep(0.012, 0.02, abs(x - 0.5)));
        float grain = fract(sin(dot(floor(vW.xz * 18.0 + vec2(0.0, uFlow * 18.0)), vec2(12.9898, 78.233))) * 43758.5453);
        vec3 asphalt = vec3(0.035, 0.035, 0.05) + grain * 0.012;
        vec3 col = asphalt + uAccent * edge * 1.6 + vec3(0.9) * dash * 0.8 + vec3(0.6) * lane * 0.35;
        float fade = 1.0 - smoothstep(18.0, 55.0, abs(vW.z));
        gl_FragColor = vec4(col, uAlpha * fade * (0.92 + edge * 0.08));
      }`,
  });
}

export function createAboutStages(THREE, scene, S = ABOUT_STAGES) {
  const stages = {};
  const accentMats = []; // materials that take the accent colour

  // ---- turntable
  {
    const group = new THREE.Group();
    const rings = S.rings.map((r, i) => {
      const m = additive(THREE, 0xffffff, 0.9);
      accentMats.push(m);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(r, i === 1 ? 0.035 : 0.02, 8, 160), m);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.02;
      // ticks round it: short bars, like a dial
      // (in the ring's own plane: x / y, the torus's)
      const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(i === 1 ? 0.35 : 0.18, 0.04, 0.01), m, 48);
      const o = new THREE.Object3D();
      for (let k = 0; k < 48; k++) {
        const a = (k / 48) * Math.PI * 2;
        o.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
        o.rotation.set(0, 0, a);
        o.updateMatrix();
        ticks.setMatrixAt(k, o.matrix);
      }
      ring.add(ticks);
      group.add(ring);
      return ring;
    });
    scene.add(group);
    stages.turntable = {
      group,
      update(w, dt, t) {
        rings.forEach((r, i) => {
          r.rotation.z += S.ringSpin[i] * dt;
          r.scale.setScalar(pop(w - i * 0.12));
          r.material.opacity = 0.9 * smooth(w);
        });
      },
    };
  }

  // ---- road: asphalt strip, lane lines, light posts streaming past
  {
    const R = S.road;
    const group = new THREE.Group();
    const roadMat = makeRoadMaterial(THREE);
    roadMat.uniforms.uHalf.value = R.width / 2;
    const road = new THREE.Mesh(new THREE.PlaneGeometry(R.width, R.length), roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.y = 0.012;
    group.add(road);
    const postCount = Math.ceil(R.length / R.postEvery) * 2;
    const postMat = new THREE.MeshStandardMaterial({ color: 0x15151c, metalness: 0.6, roughness: 0.4 });
    const tipMat = additive(THREE, 0xffffff, 1);
    accentMats.push(tipMat);
    const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, R.postHeight, 0.14), postMat, postCount);
    const tips = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.12, 0.6), tipMat, postCount);
    group.add(posts, tips);
    scene.add(group);
    const o = new THREE.Object3D();
    stages.road = {
      group,
      roadMat,
      update(w, dt, t, flow) {
        roadMat.uniforms.uAlpha.value = smooth(w);
        roadMat.uniforms.uFlow.value = flow;
        const half = R.length / 2;
        const grow = smooth(Math.min(Math.max(w * 1.4 - 0.2, 0), 1));
        for (let i = 0; i < postCount; i++) {
          const side = i % 2 ? 1 : -1;
          const k = Math.floor(i / 2);
          let z = k * R.postEvery - (flow % R.postEvery);
          z = ((z + half) % R.length + R.length) % R.length - half;
          const fade = 1 - smooth(Math.min(Math.max((Math.abs(z) - 20) / 30, 0), 1));
          const h = grow * fade;
          // the near side (+X, where the side shots look from) only low markers on the floor: nothing in front of the car
          const tall = side < 0 ? h : 0;
          o.position.set(side * R.postX, (R.postHeight / 2) * tall, z);
          o.rotation.set(0, 0, 0);
          o.scale.set(1, Math.max(tall, 1e-4), 1);
          o.updateMatrix();
          posts.setMatrixAt(i, o.matrix);
          o.position.set(side * (R.postX - 0.25), side < 0 ? R.postHeight * h : 0.06, z);
          o.scale.setScalar(Math.max(h, 1e-4));
          o.updateMatrix();
          tips.setMatrixAt(i, o.matrix);
        }
        posts.instanceMatrix.needsUpdate = true;
        tips.instanceMatrix.needsUpdate = true;
      },
    };
    accentMats.push({ color: roadMat.uniforms.uAccent.value });
  }

  // ---- tunnel: neon arches
  {
    const T = S.tunnel;
    const group = new THREE.Group();
    const mat = additive(THREE, 0xffffff, 1);
    accentMats.push(mat);
    const geo = new THREE.TorusGeometry(T.radius, T.tube, 8, 96, Math.PI);
    const arches = [];
    for (let i = 0; i < T.count; i++) {
      const a = new THREE.Mesh(geo, mat);
      group.add(a);
      arches.push(a);
    }
    scene.add(group);
    stages.tunnel = {
      group,
      update(w, dt, t, flow) {
        const len = T.count * T.every;
        arches.forEach((a, i) => {
          let z = i * T.every - (flow % len);
          z = ((z + len / 2) % len + len) % len - len / 2;
          const fade = 1 - smooth(Math.min(Math.max((Math.abs(z) - 10) / 22, 0), 1));
          a.position.set(0, 0, z);
          a.scale.setScalar(Math.max(pop(w) * fade, 1e-4));
        });
        mat.opacity = smooth(w);
      },
    };
  }

  // ---- orbit: glowing beads round the car
  {
    const O = S.orbit;
    const group = new THREE.Group();
    const mat = additive(THREE, 0xffffff, 1);
    accentMats.push(mat);
    const ringMat = additive(THREE, 0xffffff, 0.35);
    accentMats.push(ringMat);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(O.radius, 0.015, 6, 160), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.6;
    group.add(ring);
    const beads = [];
    for (let i = 0; i < O.count; i++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(O.bead, 16, 12), mat);
      group.add(b);
      beads.push(b);
    }
    scene.add(group);
    stages.orbit = {
      group,
      update(w, dt, t) {
        const s = pop(w);
        ring.scale.setScalar(s);
        ringMat.opacity = 0.35 * smooth(w);
        beads.forEach((b, i) => {
          const a = (i / O.count) * Math.PI * 2 + t * O.spin;
          b.position.set(Math.cos(a) * O.radius * s, 0.6 + Math.sin(t * 1.4 + i) * 0.25, Math.sin(a) * O.radius * s);
          b.scale.setScalar(Math.max(smooth(w), 1e-4));
        });
      },
    };
  }

  // ---- blueprint: a fine grid
  {
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { uAccent: { value: new THREE.Color() }, uAlpha: { value: 0 }, uCell: { value: S.blueprintCell } },
      vertexShader: /* glsl */ `
        varying vec2 vXZ;
        void main() { vec4 w = modelMatrix * vec4(position, 1.0); vXZ = w.xz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uAccent; uniform float uAlpha; uniform float uCell;
        varying vec2 vXZ;
        void main() {
          vec2 g = abs(fract(vXZ / uCell - 0.5) - 0.5) / fwidth(vXZ / uCell);
          float l = 1.0 - min(min(g.x, g.y), 1.0);
          float r = length(vXZ);
          float a = l * (1.0 - smoothstep(4.0, 11.0, r)) * uAlpha;
          gl_FragColor = vec4(uAccent * 0.9, a * 0.6);
        }`,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), mat);
    plane.rotation.x = -Math.PI / 2;
    plane.position.y = 0.008;
    scene.add(plane);
    accentMats.push({ color: mat.uniforms.uAccent.value });
    stages.blueprint = {
      group: plane,
      update(w) {
        mat.uniforms.uAlpha.value = smooth(w);
      },
    };
  }

  // ---- particles
  const P = S.particles;
  const pixel = Math.min(window.devicePixelRatio || 1, 2);
  const pointsMat = (size) =>
    new THREE.PointsMaterial({ size: size * pixel, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });

  const dustGeo = new THREE.BufferGeometry();
  const dustPos = new Float32Array(P.dust.count * 3);
  for (let i = 0; i < P.dust.count; i++) {
    dustPos[i * 3] = (Math.random() - 0.5) * P.dust.box[0];
    dustPos[i * 3 + 1] = Math.random() * P.dust.box[1];
    dustPos[i * 3 + 2] = (Math.random() - 0.5) * P.dust.box[2];
  }
  dustGeo.setAttribute("position", new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, pointsMat(P.dust.size));

  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(P.sparks.count * 3);
  const sparkVel = new Float32Array(P.sparks.count);
  const resetSpark = (i, y) => {
    const a = Math.random() * Math.PI * 2;
    const r = 2.5 + Math.random() * P.sparks.radius;
    sparkPos[i * 3] = Math.cos(a) * r;
    sparkPos[i * 3 + 1] = y;
    sparkPos[i * 3 + 2] = Math.sin(a) * r;
    sparkVel[i] = P.sparks.rise[0] + Math.random() * (P.sparks.rise[1] - P.sparks.rise[0]);
  };
  for (let i = 0; i < P.sparks.count; i++) resetSpark(i, Math.random() * P.sparks.height);
  sparkGeo.setAttribute("position", new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, pointsMat(P.sparks.size));

  const streakGeo = new THREE.BufferGeometry();
  const streakPos = new Float32Array(P.streaks.count * 6);
  const streakLen = new Float32Array(P.streaks.count);
  const placeStreak = (i, z) => {
    const x = (Math.random() < 0.5 ? -1 : 1) * (2.6 + Math.random() * (P.streaks.box[0] / 2 - 2.6));
    const y = 0.2 + Math.random() * P.streaks.box[1];
    streakLen[i] = P.streaks.len[0] + Math.random() * (P.streaks.len[1] - P.streaks.len[0]);
    streakPos.set([x, y, z, x, y, z + streakLen[i]], i * 6);
  };
  for (let i = 0; i < P.streaks.count; i++) placeStreak(i, (Math.random() - 0.5) * P.streaks.box[2]);
  streakGeo.setAttribute("position", new THREE.BufferAttribute(streakPos, 3));
  const streakMat = new THREE.LineBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const streaks = new THREE.LineSegments(streakGeo, streakMat);
  scene.add(dust, sparks, streaks);
  for (const p of [dust, sparks]) p.frustumCulled = false;
  streaks.frustumCulled = false;

  return {
    stages,
    /** `weights`: stage name → 0..1; `amounts`: { dust, sparks, streaks, speed }; `flow`: the track's distance. */
    update(weights, amounts, accent, dt, t, flow) {
      for (const m of accentMats) m.color.copy(accent);
      for (const [name, st] of Object.entries(stages)) {
        const w = weights[name] || 0;
        st.group.visible = w > 0.002;
        if (st.group.visible) st.update(w, dt, t, flow);
      }
      // dust: drifting, streaming with the track
      dust.material.color.copy(accent);
      dust.material.opacity = 0.6 * amounts.dust;
      dust.visible = amounts.dust > 0.01;
      if (dust.visible) {
        const half = P.dust.box[2] / 2;
        const v = amounts.speed * 6 + 0.15;
        for (let i = 0; i < P.dust.count; i++) {
          let z = dustPos[i * 3 + 2] - v * dt;
          if (z < -half) z += P.dust.box[2];
          dustPos[i * 3 + 2] = z;
          dustPos[i * 3 + 1] += Math.sin(t * 0.6 + i) * 0.0015;
        }
        dustGeo.attributes.position.needsUpdate = true;
      }
      // sparks: rising round the car, warm-tinted accent
      sparks.material.color.copy(accent).lerp(new THREE.Color(0xffffff), 0.35);
      sparks.material.opacity = 0.9 * amounts.sparks;
      sparks.visible = amounts.sparks > 0.01;
      if (sparks.visible) {
        for (let i = 0; i < P.sparks.count; i++) {
          sparkPos[i * 3 + 1] += sparkVel[i] * dt;
          sparkPos[i * 3] += Math.sin(t * 2 + i) * 0.004;
          if (sparkPos[i * 3 + 1] > P.sparks.height) resetSpark(i, 0);
        }
        sparkGeo.attributes.position.needsUpdate = true;
      }
      // streaks: lines rushing past
      streakMat.color.copy(accent).lerp(new THREE.Color(0xffffff), 0.5);
      streakMat.opacity = 0.85 * amounts.streaks;
      streaks.visible = amounts.streaks > 0.01;
      if (streaks.visible) {
        const half = P.streaks.box[2] / 2;
        const v = P.streaks.speed * Math.max(amounts.speed, 0.25) * dt;
        for (let i = 0; i < P.streaks.count; i++) {
          const z = streakPos[i * 6 + 2] - v;
          if (z < -half) placeStreak(i, half);
          else {
            streakPos[i * 6 + 2] = z;
            streakPos[i * 6 + 5] = z + streakLen[i];
          }
        }
        streakGeo.attributes.position.needsUpdate = true;
      }
    },
  };
}
