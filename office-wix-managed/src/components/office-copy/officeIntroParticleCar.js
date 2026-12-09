/**
 * The office intro's last shot (carOrbit): the car, made of glowing particles (dots over its surface, a rim glow,
 * its colours from orange low down through pink and violet to blue up top), turns on the Mac's screen through the
 * intro (the car itself hidden); in the last shot the dots fly out of the screen, each from where it shows there,
 * and land on the car's surface where it stands, front to back; the real car follows them, solid behind a glowing
 * seam (each dot fading as the seam passes it), and the screen goes back to its live feed of the car's front.
 *
 * createOfficeIntroParticleCar({ THREE, scene, car, screenMesh, settings }) →
 *   { update(tau), renderScreen(renderer, target), screenActive(tau), carShown(tau), finish(), dispose() }
 *   tau: seconds into that shot (negative before it: the screen already shows the turning particle car).
 *
 * Off (OFFICE_INTRO_PARTICLE_CAR.enabled false): the intro as it was (no shot; the car there from the start).
 */
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";

export const OFFICE_INTRO_PARTICLE_CAR = {
  enabled: true, // false: revert to the intro without this shot
  sec: 6.6, // the last shot then (was 2.8 without it)
  count: 9000, // dots
  // Colours, low → high over the car (the reference: orange / red at the bottom, pink, violet, blue and cyan up top).
  colors: ["#ff5a1a", "#ff2448", "#d0189e", "#6a1cff", "#1f4dff", "#36c8ff"],
  deep: "#14102e", // a dot facing the viewer (its middle): dim, the rims glow
  sparkle: 0.025, // share of white dots
  // On the screen
  screen: { yaw: 0.65, spin: 0.35, elev: 0.28, fov: 30, fill: 0.62, dotPx: 2.2, glow: 0.95, wave: 0.03 },
  // Times (s into the shot)
  flyFrom: 0.2, // the first dots leave the screen …
  flyTo: 3.6, // … the last land by then (the car's front first, its back last)
  flySec: [0.9, 1.4], // each one's flight
  arc: 1.1, // world units: up over the straight way (× its length / 6)
  scatter: 0.6, // world units: each flight's own swerve
  // The real car, solid behind a seam that follows the dots landing (front to back; was all at once as they faded):
  // `lag` s behind them, `edge` its glowing band (share of the car's length), `glow` its HDR brightness (orange low
  // down, blue up top), `jitter` its ragged edge; each dot fades out over `dotFade` of the length once it passes.
  seam: { lag: 0.35, edge: 0.08, glow: 3.2, low: "#ff6a2a", high: "#3a7cff", jitter: 0.05, dotFade: 0.12 },
  // In the room
  dotSize: 0.032, // world units
  brightness: 2.2, // HDR (the bloom's glow)
  hot: 1.5, // a dot's hot centre ×
};

/** Over what is behind (premultiplied) on the colour only: the HDR image's alpha (the bloom weight) stays as it is. */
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

const COMMON_FN = `
  vec3 dotColour(vec3 grad, vec3 deep, float rim, float spark) {
    vec3 c = mix(deep, grad, 0.22 + 0.78 * pow(rim, 1.4));
    return mix(c, vec3(1.0), spark);
  }`;

export function createOfficeIntroParticleCar({ THREE, scene, car, screenMesh, settings = OFFICE_INTRO_PARTICLE_CAR }) {
  const S = settings;
  const n = S.count;
  const rand = (a, b) => a + Math.random() * (b - a);

  // ---- Samples over the car's surface (in the car's own space) ----
  car.updateMatrixWorld(true);
  const invCar = new THREE.Matrix4().copy(car.matrixWorld).invert();
  const meshes = [];
  car.traverse((o) => {
    if (!o.isMesh || !o.visible || !o.geometry || !o.geometry.attributes.position) return;
    let vis = true;
    for (let p = o; p && p !== car; p = p.parent) if (!p.visible) vis = false;
    if (!vis) return;
    const sampler = new MeshSurfaceSampler(o).build();
    const area = sampler.distribution ? sampler.distribution[sampler.distribution.length - 1] : 0;
    // Its area in the world (the sampler's is in the mesh's own units).
    const sc = new THREE.Vector3();
    o.matrixWorld.decompose(new THREE.Vector3(), new THREE.Quaternion(), sc);
    if (area > 0) meshes.push({ o, sampler, area: area * Math.abs(sc.x * sc.y * sc.z) ** (2 / 3) });
  });
  const totalArea = meshes.reduce((a, m) => a + m.area, 0) || 1;
  const local = new Float32Array(n * 3);
  const normal = new Float32Array(n * 3);
  {
    let k = 0;
    const p = new THREE.Vector3();
    const q = new THREE.Vector3();
    const nm = new THREE.Matrix3();
    for (let mi = 0; mi < meshes.length && k < n; mi++) {
      const m = meshes[mi];
      const want = mi === meshes.length - 1 ? n - k : Math.round((m.area / totalArea) * n);
      const toCar = new THREE.Matrix4().multiplyMatrices(invCar, m.o.matrixWorld);
      nm.getNormalMatrix(toCar);
      for (let j = 0; j < want && k < n; j++, k++) {
        m.sampler.sample(p, q);
        p.applyMatrix4(toCar);
        q.applyMatrix3(nm).normalize();
        p.toArray(local, k * 3);
        q.toArray(normal, k * 3);
      }
    }
    for (; k < n; k++) normal[k * 3 + 1] = 1; // (no meshes: all at the origin)
  }
  const box = new THREE.Box3();
  for (let i = 0; i < n; i++) box.expandByPoint(new THREE.Vector3(local[i * 3], local[i * 3 + 1], local[i * 3 + 2]));
  const centre = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());

  // ---- Per dot: colour (by height), sparkle, when it leaves and how long it flies ----
  const gradL = new Float32Array(n * 3); // linear (the room's HDR image)
  const gradS = new Float32Array(n * 3); // sRGB values as they are (the screen's sRGB target)
  const spark = new Float32Array(n);
  const leave = new Float32Array(n);
  const dur = new Float32Array(n);
  const seed = new Float32Array(n);
  const frontShare = new Float32Array(n); // 0 at the car's front … 1 at its back
  const flyWindow = Math.max(0.1, S.flyTo - S.flyFrom - S.flySec[1]); // when they leave (front first)
  // The seam: at the car's share q of its length (from the front) at time tau, `lag` behind the dots landing there.
  const seamAt = (tau) => (tau - S.flyFrom - S.flySec[1] - S.seam.lag) / (0.9 * flyWindow);
  const stops = S.colors.map((c) => new THREE.Color(c));
  const stopsRaw = S.colors.map((c) => new THREE.Color().setHex(new THREE.Color(c).getHex(), THREE.LinearSRGBColorSpace));
  const cL = new THREE.Color();
  const cS = new THREE.Color();
  const lerpStops = (arr, h, out) => {
    const x = Math.min(0.9999, Math.max(0, h)) * (arr.length - 1);
    const i = Math.floor(x);
    return out.copy(arr[i]).lerp(arr[i + 1], x - i);
  };
  // Front of the car first: its facing is +z in its own space (the game's: sin / cos of its angle).
  const zMin = box.min.z, zSpan = Math.max(1e-3, size.z);
  for (let i = 0; i < n; i++) {
    const hy = (local[i * 3 + 1] - box.min.y) / Math.max(1e-3, size.y);
    const h = Math.min(1, Math.max(0, hy + (Math.random() - 0.5) * 0.18));
    lerpStops(stops, h, cL).toArray(gradL, i * 3);
    lerpStops(stopsRaw, h, cS).toArray(gradS, i * 3);
    spark[i] = Math.random() < S.sparkle ? 1 : 0;
    seed[i] = Math.random();
    dur[i] = rand(S.flySec[0], S.flySec[1]);
    const fr = 1 - (local[i * 3 + 2] - zMin) / zSpan; // 0: the front
    frontShare[i] = fr;
    const order = Math.min(1, Math.max(0, fr * 0.9 + Math.random() * 0.1));
    leave[i] = S.flyFrom + order * flyWindow;
  }

  // ---- The screen: its own little scene, the dots turning on black ----
  const scr = S.screen;
  const screenScene = new THREE.Scene();
  const screenCam = new THREE.PerspectiveCamera(scr.fov, 1, 0.05, 200);
  const sp = new THREE.Box3().setFromObject(screenMesh);
  const screenW = sp.max.x - sp.min.x;
  const screenH = sp.max.y - sp.min.y;
  screenCam.aspect = screenW / Math.max(1e-3, screenH);
  {
    // Far enough that the car fills `fill` of the screen's height (its biggest size, as it turns).
    const r = Math.hypot(size.x, size.z) * 0.5;
    const fitH = Math.max(size.y, r * 2 / screenCam.aspect) / scr.fill;
    const d = fitH / 2 / Math.tan(THREE.MathUtils.degToRad(scr.fov) / 2) + r;
    screenCam.position.set(0, Math.sin(scr.elev) * d, Math.cos(scr.elev) * d);
    screenCam.lookAt(0, 0, 0);
    screenCam.updateProjectionMatrix();
    screenCam.updateMatrixWorld(true);
  }
  const spin = new THREE.Group(); // turns the car on the screen
  screenScene.add(spin);
  const sGeo = new THREE.BufferGeometry();
  const centred = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    centred[i * 3] = local[i * 3] - centre.x;
    centred[i * 3 + 1] = local[i * 3 + 1] - centre.y;
    centred[i * 3 + 2] = local[i * 3 + 2] - centre.z;
  }
  sGeo.setAttribute("position", new THREE.BufferAttribute(centred, 3));
  sGeo.setAttribute("aNormal", new THREE.BufferAttribute(normal, 3));
  sGeo.setAttribute("aGrad", new THREE.BufferAttribute(gradS, 3));
  sGeo.setAttribute("aSpark", new THREE.BufferAttribute(spark, 1));
  sGeo.setAttribute("aLeave", new THREE.BufferAttribute(leave, 1));
  sGeo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const deepRaw = new THREE.Color().setHex(new THREE.Color(S.deep).getHex(), THREE.LinearSRGBColorSpace);
  const sMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDotPx: { value: scr.dotPx },
      uGlow: { value: scr.glow },
      uWave: { value: scr.wave * Math.max(size.x, size.y, size.z) },
      uDeep: { value: deepRaw },
    },
    vertexShader: `
      attribute vec3 aNormal; attribute vec3 aGrad; attribute float aSpark; attribute float aLeave; attribute float aSeed;
      uniform float uTime; uniform float uDotPx; uniform float uWave; uniform vec3 uDeep;
      varying vec3 vC; varying float vA;
      ${COMMON_FN}
      void main() {
        // Its surface ripples a little (the reference's waves of dots).
        vec3 p = position + aNormal * uWave * sin(uTime * 2.2 + position.y * 7.0 + position.x * 3.0 + aSeed * 2.0);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vec3 nv = normalize(normalMatrix * aNormal);
        float rim = 1.0 - abs(dot(nv, normalize(-mv.xyz)));
        vC = dotColour(aGrad, uDeep, rim, aSpark);
        vA = 1.0 - smoothstep(aLeave - 0.06, aLeave, uTime); // gone from the screen as it flies out
        gl_PointSize = vA <= 0.0 ? 0.0 : uDotPx * (0.8 + 0.6 * rim);
      }`,
    fragmentShader: `
      uniform float uGlow;
      varying vec3 vC; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float a = (1.0 - smoothstep(0.4, 1.0, d)) * vA;
        gl_FragColor = vec4(vC * uGlow * a, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const sPoints = new THREE.Points(sGeo, sMat);
  sPoints.frustumCulled = false;
  spin.add(sPoints);
  const screenAngle = (tau) => scr.yaw + scr.spin * tau;

  // ---- Where each dot leaves the screen: where it shows there at that moment (the screen's plane, in the world) ----
  screenMesh.updateMatrixWorld(true);
  const corner = { p00: null, p10: null, p01: null };
  {
    const pos = screenMesh.geometry.attributes.position;
    const uv = screenMesh.geometry.attributes.uv;
    const best = { p00: [1e9, null], p10: [1e9, null], p01: [1e9, null] };
    const targets = { p00: [0, 0], p10: [1, 0], p01: [0, 1] };
    for (let i = 0; i < pos.count; i++) {
      const u = uv ? uv.getX(i) : 0, v = uv ? uv.getY(i) : 0;
      for (const k in targets) {
        const s = Math.abs(u - targets[k][0]) + Math.abs(v - targets[k][1]);
        if (s < best[k][0]) best[k] = [s, new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(screenMesh.matrixWorld)];
      }
    }
    corner.p00 = best.p00[1] || sp.min.clone();
    corner.p10 = best.p10[1] || new THREE.Vector3(sp.max.x, sp.min.y, sp.min.z);
    corner.p01 = best.p01[1] || new THREE.Vector3(sp.min.x, sp.max.y, sp.min.z);
  }
  const ex = new THREE.Vector3().subVectors(corner.p10, corner.p00);
  const ey = new THREE.Vector3().subVectors(corner.p01, corner.p00);
  const front = new THREE.Vector3().crossVectors(ex, ey).normalize(); // its front (toward the room; fixed below)
  const start = new Float32Array(n * 3);
  {
    const p = new THREE.Vector3();
    const ry = new THREE.Matrix4();
    const viewProj = new THREE.Matrix4().multiplyMatrices(screenCam.projectionMatrix, screenCam.matrixWorldInverse);
    for (let i = 0; i < n; i++) {
      ry.makeRotationY(screenAngle(leave[i]));
      p.fromArray(centred, i * 3).applyMatrix4(ry).applyMatrix4(viewProj);
      const u = (p.x + 1) / 2, v = (p.y + 1) / 2;
      p.copy(corner.p00).addScaledVector(ex, u).addScaledVector(ey, v);
      p.toArray(start, i * 3);
    }
  }

  // ---- In the room: the dots flying out and building the car ----
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute("position", new THREE.BufferAttribute(local, 3)); // its place on the car (the car's space)
  rGeo.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
  rGeo.setAttribute("aNormal", new THREE.BufferAttribute(normal, 3));
  rGeo.setAttribute("aGrad", new THREE.BufferAttribute(gradL, 3));
  rGeo.setAttribute("aSpark", new THREE.BufferAttribute(spark, 1));
  rGeo.setAttribute("aLeave", new THREE.BufferAttribute(leave, 1));
  rGeo.setAttribute("aDur", new THREE.BufferAttribute(dur, 1));
  rGeo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  rGeo.setAttribute("aFront", new THREE.BufferAttribute(frontShare, 1));
  const viewH = { value: 1 };
  const rMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCar: { value: new THREE.Matrix4() },
      uViewH: viewH,
      uSize: { value: S.dotSize },
      uArc: { value: S.arc },
      uScatter: { value: S.scatter },
      uFade: { value: 1 },
      uBright: { value: S.brightness },
      uHot: { value: S.hot },
      uDeep: { value: new THREE.Color(S.deep) },
      uFront: { value: front },
      uSeam: { value: -1 },
      uDotFade: { value: S.seam.dotFade },
    },
    vertexShader: `
      attribute vec3 aStart; attribute vec3 aNormal; attribute vec3 aGrad; attribute float aSpark;
      attribute float aLeave; attribute float aDur; attribute float aSeed; attribute float aFront;
      uniform float uSeam; uniform float uDotFade;
      uniform float uTime; uniform mat4 uCar; uniform float uViewH; uniform float uSize;
      uniform float uArc; uniform float uScatter; uniform float uFade; uniform vec3 uDeep;
      varying vec3 vC; varying float vA;
      ${COMMON_FN}
      void main() {
        float k = clamp((uTime - aLeave) / aDur, 0.0, 1.0);
        float e = k * k * (3.0 - 2.0 * k);
        vec3 b = (uCar * vec4(position, 1.0)).xyz;
        vec3 a = aStart;
        float L = distance(a, b);
        // A curve out of the screen: up over the straight way and each its own swerve (gone as it lands).
        vec3 sw = vec3(sin(aSeed * 40.0), cos(aSeed * 23.0) * 0.5, sin(aSeed * 71.0)) * uScatter;
        vec3 c = mix(a, b, 0.5) + vec3(0.0, uArc * L / 6.0, 0.0) + sw;
        vec3 p = mix(mix(a, c, e), mix(c, b, e), e);
        p += sw * 0.25 * sin(3.14159 * e) * sin(uTime * 5.0 + aSeed * 30.0);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vec3 nw = normalize(mat3(uCar) * aNormal);
        vec3 nv = normalize(mat3(viewMatrix) * nw);
        float rim = mix(0.7, 1.0 - abs(dot(nv, normalize(-mv.xyz))), e); // on its way: bright; landed: the rim glows
        vC = dotColour(aGrad, uDeep, rim, aSpark);
        // Shown from when it leaves the screen; landed, it stays until the seam (the solid car) passes it.
        vA = (uTime >= aLeave ? 1.0 : 0.0) * uFade * (1.0 - smoothstep(0.0, uDotFade, uSeam - aFront));
        float px = uSize * projectionMatrix[1][1] * 0.5 * uViewH / max(0.05, -mv.z);
        gl_PointSize = vA <= 0.0 ? 0.0 : max(1.0, px * (0.8 + 0.5 * rim));
        vA *= min(1.0, px);
      }`,
    fragmentShader: `
      uniform float uBright; uniform float uHot;
      varying vec3 vC; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float cov = (1.0 - smoothstep(0.5, 1.0, d)) * clamp(vA, 0.0, 1.0);
        float hot = 1.0 - smoothstep(0.0, 0.5, d);
        vec3 c = vC * uBright * (1.0 + uHot * hot * hot);
        gl_FragColor = vec4(c * cov, cov);
      }`,
    transparent: true,
    depthWrite: false,
    ...overColourOnly(THREE),
    toneMapped: false,
  });
  const rPoints = new THREE.Points(rGeo, rMat);
  rPoints.name = "introParticleCar";
  rPoints.frustumCulled = false;
  rPoints.renderOrder = 8;
  rPoints.visible = false;
  rPoints.userData.skipBloomDarken = true;
  const _sz = new THREE.Vector2();
  rPoints.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(_sz);
    viewH.value = _sz.y;
  };
  scene.add(rPoints);

  // Which way the screen faces the room: toward the car.
  {
    const toCar = new THREE.Vector3().setFromMatrixPosition(car.matrixWorld).sub(corner.p00);
    if (toCar.dot(front) < 0) front.negate();
    for (let i = 0; i < n; i++) {
      start[i * 3] += front.x * 0.05;
      start[i * 3 + 1] += front.y * 0.05;
      start[i * 3 + 2] += front.z * 0.05;
    }
  }

  // ---- The real car's materials: solid only behind the seam (front to back), its glowing band at the seam ----
  const B = {
    uBuildOn: { value: 1 },
    uBuildQ: { value: -1 },
    uToCar: { value: new THREE.Matrix4() },
    uBuildZ: { value: new THREE.Vector2(zMin, zSpan) },
    uBuildY: { value: new THREE.Vector2(box.min.y, Math.max(1e-3, size.y)) },
    uBuildEdge: { value: S.seam.edge },
    uBuildJit: { value: S.seam.jitter },
    uBuildLow: { value: new THREE.Color(S.seam.low).multiplyScalar(S.seam.glow) },
    uBuildHigh: { value: new THREE.Color(S.seam.high).multiplyScalar(S.seam.glow) },
  };
  const patched = [];
  const shadowWas = [];
  car.traverse((o) => {
    if (!o.isMesh) return;
    shadowWas.push([o, o.castShadow]);
    o.castShadow = false; // (no shadow of the whole car while it builds)
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      if (!m || m.isShaderMaterial || m.userData.carBuild) continue;
      m.userData.carBuild = true;
      const prev = m.onBeforeCompile;
      const prevKey = m.customProgramCacheKey;
      m.onBeforeCompile = (sh, r) => {
        if (prev) prev.call(m, sh, r);
        if (!sh.vertexShader.includes("#include <project_vertex>") || !sh.fragmentShader.includes("#include <clipping_planes_fragment>")) return;
        Object.assign(sh.uniforms, B);
        sh.vertexShader =
          "uniform mat4 uToCar;\nvarying vec3 vBuildP;\n" +
          sh.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\n  vBuildP = (uToCar * modelMatrix * vec4(transformed, 1.0)).xyz;");
        sh.fragmentShader =
          "uniform float uBuildOn; uniform float uBuildQ; uniform vec2 uBuildZ; uniform vec2 uBuildY; uniform float uBuildEdge; uniform float uBuildJit; uniform vec3 uBuildLow; uniform vec3 uBuildHigh;\nvarying vec3 vBuildP;\n" +
          sh.fragmentShader
            .replace(
              "#include <clipping_planes_fragment>",
              `#include <clipping_planes_fragment>
  float bF = 1.0 - (vBuildP.z - uBuildZ.x) / uBuildZ.y;
  float bJ = (fract(sin(dot(floor(vBuildP * 14.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453) - 0.5) * uBuildJit;
  float bD = uBuildQ - (bF + bJ); // > 0: built
  if (uBuildOn > 0.5 && bD < 0.0) discard;
  float bEdge = uBuildOn > 0.5 ? 1.0 - smoothstep(0.0, uBuildEdge, bD) : 0.0;
  vec3 bCol = mix(uBuildLow, uBuildHigh, clamp((vBuildP.y - uBuildY.x) / uBuildY.y, 0.0, 1.0));`,
            )
            .replace("#include <dithering_fragment>", "gl_FragColor.rgb += bCol * bEdge * bEdge;\n#include <dithering_fragment>");
      };
      m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : "") + "|carBuild";
      m.needsUpdate = true;
      patched.push(m);
    }
  });
  let built = false;
  function endBuild() {
    if (built) return;
    built = true;
    B.uBuildOn.value = 0; // (the shader stays; it no longer cuts anything)
    for (const [o, c] of shadowWas) o.castShadow = c;
  }

  const seamDone = (tau) => seamAt(tau) >= 1 + S.seam.edge + S.seam.jitter;
  const screenActive = (tau) => !seamDone(tau);
  const carShown = (tau) => seamAt(tau) > -S.seam.jitter;

  function update(tau) {
    rMat.uniforms.uTime.value = tau;
    sMat.uniforms.uTime.value = tau;
    spin.rotation.y = screenAngle(tau);
    car.updateMatrixWorld(true);
    rMat.uniforms.uCar.value.copy(car.matrixWorld);
    B.uToCar.value.copy(car.matrixWorld).invert();
    const q = seamAt(tau);
    B.uBuildQ.value = q;
    rMat.uniforms.uSeam.value = q;
    rMat.uniforms.uFade.value = 1;
    rPoints.visible = tau >= S.flyFrom && q < 1 + S.seam.dotFade + 0.05;
    if (seamDone(tau)) endBuild();
  }

  function finish() {
    endBuild();
    rPoints.visible = false;
  }

  const _clear = new THREE.Color();
  function renderScreen(renderer, target) {
    const prevTarget = renderer.getRenderTarget();
    const prevAlpha = renderer.getClearAlpha();
    renderer.getClearColor(_clear);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    renderer.render(screenScene, screenCam);
    renderer.setClearColor(_clear, prevAlpha);
    renderer.setRenderTarget(prevTarget);
  }

  function hide() {
    rPoints.visible = false;
  }

  function dispose() {
    rPoints.removeFromParent();
    rGeo.dispose();
    rMat.dispose();
    sGeo.dispose();
    sMat.dispose();
  }

  return { update, renderScreen, screenActive, carShown, finish, hide, dispose, centre, size };
}
