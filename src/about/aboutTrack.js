/**
 * The about page's track: a ribbon of light the car drives on, drawn by a shader (no asphalt, no road markings):
 * glowing rims, light pulses racing down its lanes, a fine grid, a slow liquid shimmer of the accent, scan bands
 * sweeping along it, a glow under the car. It runs straight through the car and bends away into the dark at both
 * ends (`bend` / `hill`), flowing under the car as it drives (`distance`). Each section blends its own look in
 * (aboutContent.js `track.look`: lanes / grid / liquid). Built in the track's own frame: the car at its origin
 * facing +Z, the track's surface at y = 0.
 * And a quiet swarm of shaded balls behind it all (Lusion-like), pushed by the mouse and by the blasts.
 */
export const ABOUT_TRACK = {
  length: 150, // the ribbon's length (half each side of the car)
  segments: 300,
  straight: 13, // straight this far each side of the car (where the things on it sit), bending beyond
  fade: [26, 68], // it fades out from this far to this far from the car (the track's frame)
  near: [4, 10], // … and in from this close to the camera to this (world units: it doesn't run into your face)
  balls: {
    count: 420, // (half on small screens)
    glowing: 14,
    size: [0.01, 0.075],
    spreadShare: 0.45,
    depth: 0.7,
    spring: 3,
    damping: 1.8,
    mouseRadius: 1.8,
    mousePush: 6,
    tint: 0.1,
  },
};

const trackVertex = /* glsl */ `
  uniform float uWidth;
  uniform float uBend;
  uniform float uHill;
  uniform float uStraight;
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

function gauss() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function createAboutTrack(THREE, scene, T = ABOUT_TRACK) {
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

  // ---- the balls
  const B = T.balls;
  const count = window.innerWidth < 760 ? Math.round(B.count / 2) : B.count;
  const glowN = Math.min(B.glowing, count);
  const ballGeo = new THREE.IcosahedronGeometry(1, 2);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0x9a9ea8, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.35 });
  const glowBallMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const balls = new THREE.InstancedMesh(ballGeo, ballMat, count - glowN);
  const glowBalls = new THREE.InstancedMesh(ballGeo, glowBallMat, glowN);
  balls.frustumCulled = glowBalls.frustumCulled = false;
  scene.add(balls, glowBalls);
  const ball = Array.from({ length: count }, (_, i) => {
    const glow = i >= count - glowN;
    const r = B.size[0] + Math.pow(Math.random(), glow ? 1.2 : 3) * (B.size[1] - B.size[0]);
    return {
      hx: gauss() * B.spreadShare,
      hy: gauss() * B.spreadShare,
      hz: Math.max(-2.2, Math.min(2.2, gauss())) * B.spreadShare * B.depth,
      r,
      sp: 0.4 + Math.random() * 0.9,
      ph: Math.random() * Math.PI * 2,
      dx: 0,
      dy: 0,
      dz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    };
  });
  const o = new THREE.Object3D();
  const mouseW = new THREE.Vector3(1e6, 0, 0);
  const tmp = new THREE.Color();
  let swirlAngle = 0;

  return {
    ribbon,
    /** The track's look: { width, bend, hill, look: Vector3 }, its accents, how far driven, alpha. */
    setTrack({ width, bend, hill, look, distance, alpha, time }, accent, accent2) {
      const u = mat.uniforms;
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
    /** The swarm: cloud { x, y, z, spread, swirl } in world units. */
    updateBalls(cloud, accent, dt, t) {
      ballMat.color.setRGB(0.4, 0.41, 0.44).lerp(accent, B.tint);
      glowBallMat.color.copy(tmp.setRGB(1.2, 1.2, 1.25).lerp(accent, 0.25));
      swirlAngle += dt * (0.04 + cloud.swirl * 0.25);
      const S = cloud.spread;
      const h = Math.min(dt, 1 / 30);
      for (let i = 0; i < count; i++) {
        const p = ball[i];
        const a = swirlAngle * p.sp + p.ph * 0.1;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const wob = Math.sin(t * 0.6 * p.sp + p.ph) * 0.05;
        const x = (p.hx * ca - p.hz * sa) * S + cloud.x;
        const z = (p.hx * sa + p.hz * ca) * S + cloud.z;
        const y = (p.hy + wob) * S + cloud.y;
        const mx = x + p.dx - mouseW.x;
        const my = y + p.dy - mouseW.y;
        const md = Math.hypot(mx, my);
        if (md < B.mouseRadius) {
          const k = (1 - md / B.mouseRadius) * B.mousePush * h * 6;
          p.vx += (mx / (md + 1e-3)) * k;
          p.vy += (my / (md + 1e-3)) * k;
        }
        p.vx += (-B.spring * p.dx - B.damping * p.vx) * h;
        p.vy += (-B.spring * p.dy - B.damping * p.vy) * h;
        p.vz += (-B.spring * p.dz - B.damping * p.vz) * h;
        p.dx += p.vx * h;
        p.dy += p.vy * h;
        p.dz += p.vz * h;
        o.position.set(x + p.dx, y + p.dy, z + p.dz);
        o.scale.setScalar(p.r);
        o.updateMatrix();
        if (i < count - glowN) balls.setMatrixAt(i, o.matrix);
        else glowBalls.setMatrixAt(i - (count - glowN), o.matrix);
      }
      balls.instanceMatrix.needsUpdate = true;
      glowBalls.instanceMatrix.needsUpdate = true;
    },
    setMouse(v) {
      if (v) mouseW.copy(v);
      else mouseW.set(1e6, 0, 0);
    },
    /** A blast at `point` (world): balls within `radius` thrown out from it. */
    blast(point, radius, strength, cloud) {
      const S = cloud.spread;
      for (const p of ball) {
        const x = p.hx * S + cloud.x + p.dx - point.x;
        const y = p.hy * S + cloud.y + p.dy - point.y;
        const z = p.hz * S + cloud.z + p.dz - point.z;
        const d = Math.hypot(x, y, z);
        if (d > radius) continue;
        const k = (strength * (1 - d / radius)) / (d + 0.3);
        p.vx += x * k;
        p.vy += y * k;
        p.vz += z * k;
      }
    },
  };
}
