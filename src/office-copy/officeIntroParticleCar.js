/**
 * The office intro's last shot (carOrbit): through the intro (the car itself hidden) the Mac's screen shows glowing
 * dots scattered all over it, drifting; in the last shot they burst out of the screen all at once, each from where
 * it is there, and fly (each its own way and time) onto the car's surface where it stands, landing all over it at
 * random. The real car shows where they've landed, in patches all over it at random (a soft, grainy edge that
 * glows), each dot fading as the car shows under it; then the screen goes back to its live feed of the car's front.
 *
 * createOfficeIntroParticleCar({ THREE, scene, car, screenMesh, settings }) →
 *   { update(tau), renderScreen(renderer, target), screenActive(tau), carShown(tau), finish(), dispose() }
 *   tau: seconds into that shot (negative before it: the screen already shows the drifting dots).
 *
 * Off (OFFICE_INTRO_PARTICLE_CAR.enabled false): the intro as it was (the car there from the start).
 */
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";

export const OFFICE_INTRO_PARTICLE_CAR = {
  enabled: true, // false: revert to the intro without it
  sec: 6.6, // the last shot then (was 2.8 without it)
  count: 9000, // dots
  // Colours, low → high over the car (the reference: orange / red at the bottom, pink, violet, blue and cyan up top).
  colors: ["#ff5a1a", "#ff2448", "#d0189e", "#6a1cff", "#1f4dff", "#36c8ff"],
  deep: "#14102e", // a landed dot facing the viewer: dim, the rims glow
  sparkle: 0.025, // share of white dots
  // On the screen: scattered all over it, drifting (`drift`: screen widths a second; `sway` its wobble), `dotPx`.
  screen: { drift: 0.035, sway: 0.03, dotPx: 2.4, glow: 1.0 },
  // Times (s into the shot)
  burst: [0.35, 0.6], // they leave the screen all at once (each between these) …
  land: [1.3, 3.5], // … and land between these, each at its own time (at random over the car)
  arc: 1.1, // world units: up over the straight way (× its length / 6)
  scatter: 0.7, // world units: each flight's own swerve
  // The real car where they've landed: `lag` s after them, `soft` its grainy edge (share of the build), `edge` its
  // glowing band, `glow` its HDR brightness (orange low down, blue up top); `patch` the size of its patches (× the
  // car); each dot fades out over `dotFade` (share of the build) as the car shows under it.
  reveal: { lag: 0.45, soft: 0.16, edge: 0.12, glow: 2.6, low: "#ff6a2a", high: "#3a7cff", patch: 1, dotFade: 0.22 },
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

/**
 * Where over the car a point shows (0 first … 1 last): smooth random patches over it (p: its share of the car's box,
 * 0..1 each way; k: their size). The same in the shaders (PATCH_GLSL) and here (for the dots' landing times).
 */
function patchAt(x, y, z, k) {
  const a = Math.sin((7.1 * x + 3.3 * y) / k + 1.7) * Math.sin((5.3 * z - 4.1 * y) / k + 0.6);
  const b = Math.sin((11.7 * z + 6.9 * x) / k + 2.4) * Math.sin((9.3 * y - 7.7 * x) / k + 4.0);
  const c = Math.sin((13.1 * x - 8.3 * z + 5.9 * y) / k + 1.1);
  const v = 0.5 + 0.22 * a + 0.18 * b + 0.1 * c;
  const t = Math.min(1, Math.max(0, (v - 0.2) / 0.6));
  return t * t * (3 - 2 * t);
}
const PATCH_GLSL = `
  float patchAt(vec3 p, float k) {
    float a = sin((7.1 * p.x + 3.3 * p.y) / k + 1.7) * sin((5.3 * p.z - 4.1 * p.y) / k + 0.6);
    float b = sin((11.7 * p.z + 6.9 * p.x) / k + 2.4) * sin((9.3 * p.y - 7.7 * p.x) / k + 4.0);
    float c = sin((13.1 * p.x - 8.3 * p.z + 5.9 * p.y) / k + 1.1);
    float v = 0.5 + 0.22 * a + 0.18 * b + 0.1 * c;
    return smoothstep(0.2, 0.8, v);
  }`;

/** A dot's place on the screen (0..1 each way) at time t: drifting, wrapping round its edges (here and in the shader). */
function screenUv(bu, bv, vu, vv, ph, t, sway) {
  const fr = (x) => x - Math.floor(x);
  return [fr(bu + vu * t + sway * Math.sin(t * 1.3 + ph)), fr(bv + vv * t + sway * Math.cos(t * 1.1 + ph * 1.7))];
}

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


  // ---- Per dot: colour (by height), sparkle, where it is on the screen, when it leaves, when it lands ----
  const gradL = new Float32Array(n * 3); // linear (the room's HDR image)
  const gradS = new Float32Array(n * 3); // sRGB values as they are (the screen's sRGB target)
  const spark = new Float32Array(n);
  const leave = new Float32Array(n);
  const dur = new Float32Array(n);
  const seed = new Float32Array(n);
  const order = new Float32Array(n); // when the car shows there (0 first … 1 last): its patch
  const scrA = new Float32Array(n * 4); // on the screen: base u, v, drift u, v
  const scrPh = new Float32Array(n);
  const R = S.reveal;
  const landSpan = S.land[1] - S.land[0];
  // The build at time tau: 0 … 1 (+ its soft edge) over the car, `lag` behind the dots landing.
  const buildAt = (tau) => (tau - S.land[0] - R.lag) / landSpan;
  const stops = S.colors.map((c) => new THREE.Color(c));
  const stopsRaw = S.colors.map((c) => new THREE.Color().setHex(new THREE.Color(c).getHex(), THREE.LinearSRGBColorSpace));
  const cL = new THREE.Color();
  const cS = new THREE.Color();
  const lerpStops = (arr, h, out) => {
    const x = Math.min(0.9999, Math.max(0, h)) * (arr.length - 1);
    const i = Math.floor(x);
    return out.copy(arr[i]).lerp(arr[i + 1], x - i);
  };
  const sx = Math.max(1e-3, size.x), sy = Math.max(1e-3, size.y), sz = Math.max(1e-3, size.z);
  for (let i = 0; i < n; i++) {
    const px = (local[i * 3] - box.min.x) / sx, py = (local[i * 3 + 1] - box.min.y) / sy, pz = (local[i * 3 + 2] - box.min.z) / sz;
    const h = Math.min(1, Math.max(0, py + (Math.random() - 0.5) * 0.18));
    lerpStops(stops, h, cL).toArray(gradL, i * 3);
    lerpStops(stopsRaw, h, cS).toArray(gradS, i * 3);
    spark[i] = Math.random() < S.sparkle ? 1 : 0;
    seed[i] = Math.random();
    order[i] = patchAt(px, py, pz, R.patch);
    leave[i] = rand(S.burst[0], S.burst[1]);
    // It lands as its patch comes (a little before, at random), so it's there as the car shows under it.
    const landT = S.land[0] + Math.min(1, Math.max(0, order[i] - Math.random() * R.soft)) * landSpan;
    dur[i] = Math.max(0.5, landT - leave[i]);
    const a = Math.random() * Math.PI * 2;
    const sp = S.screen.drift * (0.4 + Math.random());
    scrA[i * 4] = Math.random();
    scrA[i * 4 + 1] = Math.random();
    scrA[i * 4 + 2] = Math.cos(a) * sp;
    scrA[i * 4 + 3] = Math.sin(a) * sp;
    scrPh[i] = Math.random() * 6.283;
  }

  // ---- The screen: the dots scattered over it, drifting, on black ----
  const scr = S.screen;
  const screenScene = new THREE.Scene();
  const screenCam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1); // the screen's 0..1 each way
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3)); // (placed in the shader)
  sGeo.setAttribute("aScr", new THREE.BufferAttribute(scrA, 4));
  sGeo.setAttribute("aPh", new THREE.BufferAttribute(scrPh, 1));
  sGeo.setAttribute("aGrad", new THREE.BufferAttribute(gradS, 3));
  sGeo.setAttribute("aSpark", new THREE.BufferAttribute(spark, 1));
  sGeo.setAttribute("aLeave", new THREE.BufferAttribute(leave, 1));
  sGeo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const sMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDotPx: { value: scr.dotPx },
      uGlow: { value: scr.glow },
      uSway: { value: scr.sway },
    },
    vertexShader: `
      attribute vec4 aScr; attribute float aPh; attribute vec3 aGrad; attribute float aSpark; attribute float aLeave; attribute float aSeed;
      uniform float uTime; uniform float uDotPx; uniform float uSway;
      varying vec3 vC; varying float vA;
      void main() {
        vec2 uv = fract(aScr.xy + aScr.zw * uTime + uSway * vec2(sin(uTime * 1.3 + aPh), cos(uTime * 1.1 + aPh * 1.7)));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(uv, 0.0, 1.0);
        float tw = 0.65 + 0.35 * sin(uTime * 3.0 + aSeed * 40.0); // twinkling
        vC = mix(aGrad, vec3(1.0), aSpark) * tw;
        vA = 1.0 - step(aLeave, uTime); // gone from the screen as it flies out
        gl_PointSize = vA <= 0.0 ? 0.0 : uDotPx * (0.7 + 0.8 * aSeed);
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
  screenScene.add(sPoints);

  // ---- Where each dot leaves the screen: where it is there at that moment (the screen's plane, in the world) ----
  const sp = new THREE.Box3().setFromObject(screenMesh);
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
  const front = new THREE.Vector3().crossVectors(ex, ey).normalize();
  {
    const toCar = new THREE.Vector3().setFromMatrixPosition(car.matrixWorld).sub(corner.p00);
    if (toCar.dot(front) < 0) front.negate(); // toward the room (the car)
  }
  const start = new Float32Array(n * 3);
  {
    const p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const [u, v] = screenUv(scrA[i * 4], scrA[i * 4 + 1], scrA[i * 4 + 2], scrA[i * 4 + 3], scrPh[i], leave[i], scr.sway);
      p.copy(corner.p00).addScaledVector(ex, u).addScaledVector(ey, v).addScaledVector(front, 0.05);
      p.toArray(start, i * 3);
    }
  }

  // ---- In the room: the dots flying out and landing on the car ----
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute("position", new THREE.BufferAttribute(local, 3)); // its place on the car (the car's space)
  rGeo.setAttribute("aStart", new THREE.BufferAttribute(start, 3));
  rGeo.setAttribute("aNormal", new THREE.BufferAttribute(normal, 3));
  rGeo.setAttribute("aGrad", new THREE.BufferAttribute(gradL, 3));
  rGeo.setAttribute("aSpark", new THREE.BufferAttribute(spark, 1));
  rGeo.setAttribute("aLeave", new THREE.BufferAttribute(leave, 1));
  rGeo.setAttribute("aDur", new THREE.BufferAttribute(dur, 1));
  rGeo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  rGeo.setAttribute("aOrder", new THREE.BufferAttribute(order, 1));
  const viewH = { value: 1 };
  const rMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uCar: { value: new THREE.Matrix4() },
      uViewH: viewH,
      uSize: { value: S.dotSize },
      uArc: { value: S.arc },
      uScatter: { value: S.scatter },
      uBright: { value: S.brightness },
      uHot: { value: S.hot },
      uDeep: { value: new THREE.Color(S.deep) },
      uBuild: { value: -1 },
      uDotFade: { value: R.dotFade },
    },
    vertexShader: `
      attribute vec3 aStart; attribute vec3 aNormal; attribute vec3 aGrad; attribute float aSpark;
      attribute float aLeave; attribute float aDur; attribute float aSeed; attribute float aOrder;
      uniform float uTime; uniform mat4 uCar; uniform float uViewH; uniform float uSize;
      uniform float uArc; uniform float uScatter; uniform vec3 uDeep; uniform float uBuild; uniform float uDotFade;
      varying vec3 vC; varying float vA;
      ${COMMON_FN}
      void main() {
        float k = clamp((uTime - aLeave) / aDur, 0.0, 1.0);
        float e = 1.0 - pow(1.0 - k, 2.2); // out fast, settling in
        vec3 b = (uCar * vec4(position, 1.0)).xyz;
        vec3 a = aStart;
        float L = distance(a, b);
        // A curve out of the screen: up over the straight way and each its own swerve (gone as it lands).
        vec3 sw = vec3(sin(aSeed * 40.0), cos(aSeed * 23.0) * 0.6, sin(aSeed * 71.0)) * uScatter;
        vec3 c = mix(a, b, 0.5) + vec3(0.0, uArc * L / 6.0, 0.0) + sw;
        vec3 p = mix(mix(a, c, e), mix(c, b, e), e);
        p += sw * 0.3 * sin(3.14159 * e) * sin(uTime * 5.0 + aSeed * 30.0);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        vec3 nw = normalize(mat3(uCar) * aNormal);
        vec3 nv = normalize(mat3(viewMatrix) * nw);
        float rim = mix(0.75, 1.0 - abs(dot(nv, normalize(-mv.xyz))), k * k); // flying: bright; landed: the rim glows
        vC = dotColour(aGrad, uDeep, rim, aSpark);
        // From when it leaves the screen; landed, it fades as the car shows under it.
        vA = (uTime >= aLeave ? 1.0 : 0.0) * (1.0 - smoothstep(0.0, uDotFade, uBuild - aOrder));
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

  // ---- The real car's materials: shown in random patches where the dots have landed (a soft, grainy, glowing edge) ----
  const B = {
    uBuildOn: { value: 1 },
    uBuildQ: { value: -1 },
    uToCar: { value: new THREE.Matrix4() },
    uBuildMin: { value: box.min.clone() },
    uBuildSize: { value: new THREE.Vector3(sx, sy, sz) },
    uBuildPatch: { value: R.patch },
    uBuildSoft: { value: R.soft },
    uBuildEdge: { value: R.edge },
    uBuildLow: { value: new THREE.Color(R.low).multiplyScalar(R.glow) },
    uBuildHigh: { value: new THREE.Color(R.high).multiplyScalar(R.glow) },
  };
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
          "uniform float uBuildOn; uniform float uBuildQ; uniform vec3 uBuildMin; uniform vec3 uBuildSize; uniform float uBuildPatch; uniform float uBuildSoft; uniform float uBuildEdge; uniform vec3 uBuildLow; uniform vec3 uBuildHigh;\nvarying vec3 vBuildP;\n" +
          PATCH_GLSL +
          "\n" +
          sh.fragmentShader
            .replace(
              "#include <clipping_planes_fragment>",
              `#include <clipping_planes_fragment>
  vec3 bP = (vBuildP - uBuildMin) / uBuildSize;
  float bD = uBuildQ - patchAt(bP, uBuildPatch); // > 0: shown there
  // Its edge grainy and soft: shown only where this pixel's own grain is under how far it's come in.
  float bG = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  if (uBuildOn > 0.5 && bD < bG * uBuildSoft) discard;
  float bEdge = uBuildOn > 0.5 ? 1.0 - smoothstep(0.0, uBuildEdge, bD - uBuildSoft * 0.5) : 0.0;
  vec3 bCol = mix(uBuildLow, uBuildHigh, clamp(bP.y, 0.0, 1.0));`,
            )
            .replace("#include <dithering_fragment>", "gl_FragColor.rgb += bCol * bEdge * bEdge;\n#include <dithering_fragment>");
      };
      m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : "") + "|carBuild2";
      m.needsUpdate = true;
    }
  });
  let built = false;
  function endBuild() {
    if (built) return;
    built = true;
    B.uBuildOn.value = 0; // (the shader stays; it no longer cuts anything)
    for (const [o, c] of shadowWas) o.castShadow = c;
  }

  const buildDone = (tau) => buildAt(tau) >= 1 + R.soft + R.edge;
  const screenActive = (tau) => !buildDone(tau);
  const carShown = (tau) => buildAt(tau) > 0;

  function update(tau) {
    rMat.uniforms.uTime.value = tau;
    sMat.uniforms.uTime.value = tau;
    car.updateMatrixWorld(true);
    rMat.uniforms.uCar.value.copy(car.matrixWorld);
    B.uToCar.value.copy(car.matrixWorld).invert();
    const q = buildAt(tau);
    B.uBuildQ.value = q;
    rMat.uniforms.uBuild.value = q;
    rPoints.visible = tau >= S.burst[0] && q < 1 + R.dotFade + 0.05;
    if (buildDone(tau)) endBuild();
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

  function finish() {
    endBuild();
    rPoints.visible = false;
  }

  function dispose() {
    rPoints.removeFromParent();
    rGeo.dispose();
    rMat.dispose();
    sGeo.dispose();
    sMat.dispose();
  }

  return { update, renderScreen, screenActive, carShown, finish, dispose };
}
