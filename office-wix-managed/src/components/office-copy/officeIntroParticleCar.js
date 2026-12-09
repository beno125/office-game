/**
 * The office intro's shot after the opening (macBuild; the car itself hidden until then): on the Mac's screen and the
 * car's place, glowing dots shoot into the screen from all round its edges (at random, trails behind them), drift
 * there scattered all over it and gather toward its middle (a loose cloud); then they burst out of the screen all at
 * once, each from where it is there, and fly (each its own way and time, slowly) onto the car's surface where it
 * stands, landing all over it at
 * random. The real car shows where they've landed, in patches all over it at random (a soft, grainy edge that
 * glows), each dot fading as the car shows under it; then the screen goes back to its live feed of the car's front.
 *
 * createOfficeIntroParticleCar({ THREE, scene, car, screenMesh, light, settings }) →
 *   { update(tau), renderScreen(renderer, target), screenActive(tau), carShown(tau), finish(), dispose() }
 *   tau: seconds into that shot (the screen its live feed before it).
 *   light: a point light of the scene's to borrow for theirs (no light of its own: one more would cost every
 *   material in the scene for the whole game); its colour and reach given back by finish().
 *
 * Off (OFFICE_INTRO_PARTICLE_CAR.enabled false): the intro as it was (the car there from the start).
 */
import { MeshSurfaceSampler } from "three/addons/math/MeshSurfaceSampler.js";

export const OFFICE_INTRO_PARTICLE_CAR = {
  enabled: true, // false: revert to the intro without it
  sec: 14, // its shot (after the opening; was 16: the car comes in faster)
  // Its camera (officeSceneModule.js): the screen and the car's place in frame (from `yaw`, `rise` up, `fov`; pushing
  // in from `dist` to `distEnd` × the fit) until `carFrom` s, then over `blendSec` onto the car (from `carYaw`,
  // `carRise` up, `carFov`, `carDist` × its fit, closing in to `carDistEnd` by the end).
  view: { yaw: 0.42, rise: 0.16, fov: 44, dist: 1.12, distEnd: 1.0, carFrom: 6.9, blendSec: 3.2, // (was 3.6, 2.4)
    carYaw: 0.75, carRise: 0.32, carFov: 40, carDist: 1.35, carDistEnd: 1.15 },
  count: 30000, // dots (was 16000: a layer of tiny ones added over the drying)
  small: { share: 0.35, scale: 0.5 }, // that share of them `scale` × the size (was 0.65 of 16000)
  // Tiny ones (that share, `scale` × the size): they stay on the car `hold` (share of the build) longer, till its
  // spot under them is solid (over its drying), then fade.
  tiny: { share: 0.47, scale: 0.26, hold: 0.24 },
  // Colours, low → high over the car (the reference: orange / red at the bottom, pink, violet, blue and cyan up top).
  colors: ["#ff5a1a", "#ff2448", "#d0189e", "#6a1cff", "#1f4dff", "#36c8ff"],
  // Each dot in the colour of the car's part it lands on, as the car looks in dark mode ("carDark": lit by the dark
  // mode's fills on the car, `darkFill` from the scene: a white key from the front and above, a blue rim from
  // behind, a little ambient; `fillGain` × them), and the ghost in the car's own dark-mode shading; "car": the
  // parts' plain colours (was); "gradient": the colours above, low → high. Dark parts lifted to `dark` (their
  // dots would not show) where under `darkBelow` (luminance); each `saturate` × more saturated.
  colorFrom: "carDark",
  carColor: { dark: "#3a3f5e", darkBelow: 0.12, saturate: 1.25, fillGain: 1.0 }, // (dark was #4a4f6e)
  deep: "#14102e", // a landed dot facing the viewer: dim, the rims glow
  sparkle: 0.025, // share of white dots
  // On the screen: scattered all over it, drifting (`drift`: screen widths a second; `sway` its wobble), `dotPx`.
  screen: { drift: 0.035, sway: 0.03, dotPx: 2.4, glow: 1.0 },
  // Into the screen from all round its edges, at random (each from a random point on them; was the nearest edge,
  // four triangles): from `from` s (+ up to `jitter`), `sec` + `perDist` × its way in (screen widths) long, from
  // `off` beyond the edge; `flash` × brighter and `grow` × bigger as it flies in, `trail` ghosts `trailGap` s apart.
  // Few at first, more and more (`rise`: when each starts is from + jitter × random^(1 / rise); 1: evenly, was), each
  // on its own curved way (`bend`: its swerve, screen widths at most), `ease` how hard it slows into its place
  // (was 4: in very fast).
  enter: { from: 0.2, jitter: 2.8, sec: 0.9, perDist: 1.1, rise: 2.2, bend: 0.22, ease: 2.2, // (was 0.2, 1.8, 0.5, 0.8)
     off: [0.02, 0.35], flash: 2.2, grow: 1.8, trail: 3, trailGap: 0.035 }, // (off was [0.02, 0.2])
  // Then toward the middle (`from` … `to` s), into a soft, uneven cloud (was each scaled toward it: a square): each
  // dot to its own place round the middle, the way it was from it, `sigma` (screen heights) out at random (denser
  // in the middle, thinning out), its edge uneven (`lobes`), `wide` × wider than high; the cloud slowly turning
  // (`swirl` rad a second) and each dot wandering (`wander` screen heights).
  gather: { from: 4.4, to: 5.9, // (was 3.6, 5.6: after they're all in)
    sigma: 0.15, lobes: 0.28, wide: 1.35, swirl: 0.22, wander: 0.018 },
  // Gathered, it charges up before the burst: `glow` × brighter and `pulse` × throbbing over the last `sec` s.
  charge: { sec: 0.9, glow: 1.9, pulse: 0.25 },
  // Times (s into the shot; were 1.5-2.6 gathering, 2.7-3.1 burst, 4.0-6.6 landing)
  burst: [6.0, 6.5], // they leave the screen all at once (each between these) …
  land: [7.6, 11.8], // … and land between these, each at its own time (at random over the car)
  arc: 1.5, // (was 1.1) world units: up over the straight way (× its length / 6)
  scatter: 0.7, // world units: each flight's own swerve
  // The real car solidifying out of them, in fine, round specks that grow and join (was patches uncovered behind a
  // soft edge): each spot (specks `grain` across the car's length, smooth noise) shows at its own time, `mix` random (else by `patch`, smooth regions over the
  // car: its dots land there first), `lag` s after its dots have landed; a new grain glows in the dots' colours
  // (orange low down, blue up top; `glow` HDR) and settles into the car's own over `edge` (share of the build).
  // A dot lands `lead` (at most, at random) before its time, and fades `dotHold` after it, over `dotFade`.
  // Each spot comes in soft (was at once, hard specks): first a see-through, glowing ghost of the car in the dots'
  // colours (its rim brighter), filling in over `soft` (share of the build; fine shimmering dither), then over
  // `edge` its glow settles into the car's own colours. `mix`: how much of each spot's time is the fine noise.
  // Landed dots shrink (`shrink` of their size) and fade into it as it fills in.
  // `span`: s the whole car takes to come in (faster than they land: it waits for them, the last spot `lag` s
  // after its dots; was the landing's 4.2 s, a slow dry).
  reveal: { span: 1.0, lag: 0.5, // (span was 2.0)
    mix: 0.35, grain: 60, patch: 1, lead: 0.12, soft: 0.12, edge: 0.12, glow: 1.8, rim: 1.6,
    low: "#ff6a2a", high: "#3a7cff", dotHold: 0.02, dotFade: 0.15, shrink: 0.7 },
  // (were lag 1.0, soft 0.22, edge 0.22, dotHold 0.04, dotFade 0.3 of the 4.2 s landing: ~0.9 s a spot; now ~0.25 s)
  // (were lag 1.3, mix 0.6, grain 110, edge 0.14, glow 2.2, dotHold 0.06, no soft, rim or shrink: hard specks)
  // In the room
  dotSize: 0.032, // world units
  brightness: 2.2, // HDR (the bloom's glow)
  hot: 1.5, // a dot's hot centre ×
  // Their light on the room (the desk and what's on it; soft; one borrowed light, was two of its own): at the screen
  // while they're on it (`screen`), then following the swarm as it flies and lands (`swarm`), `intensity` at most.
  light: {
    distance: 20, decay: 1.5,
    screen: { color: "#8a5cff", intensity: 9, out: 1.4 }, // `out`: in front of the screen
    swarm: { color: "#ff4f9a", intensity: 12, lift: 0.6 }, // `lift`: over the swarm
  },
  maxPx: 18, // a dot's size on the room's image at most (px; a close one was any size: costly)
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
  float buildHash(vec3 c) { return fract(sin(dot(c, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float buildNoise(vec3 p) { // smooth value noise
    vec3 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(mix(buildHash(i), buildHash(i + vec3(1, 0, 0)), f.x), mix(buildHash(i + vec3(0, 1, 0)), buildHash(i + vec3(1, 1, 0)), f.x), f.y),
      mix(mix(buildHash(i + vec3(0, 0, 1)), buildHash(i + vec3(1, 0, 1)), f.x), mix(buildHash(i + vec3(0, 1, 1)), buildHash(i + vec3(1, 1, 1)), f.x), f.y),
      f.z);
  }
  float patchAt(vec3 p, float k) {
    float a = sin((7.1 * p.x + 3.3 * p.y) / k + 1.7) * sin((5.3 * p.z - 4.1 * p.y) / k + 0.6);
    float b = sin((11.7 * p.z + 6.9 * p.x) / k + 2.4) * sin((9.3 * p.y - 7.7 * p.x) / k + 4.0);
    float c = sin((13.1 * p.x - 8.3 * p.z + 5.9 * p.y) / k + 1.1);
    float v = 0.5 + 0.22 * a + 0.18 * b + 0.1 * c;
    return smoothstep(0.2, 0.8, v);
  }`;

/**
 * A dot's place on the screen (0..1 each way) at time t: drifting, wrapping round its edges, then drawn toward the
 * middle (g: how far, 0..1) to its place in the cloud (gx, gy: from the middle, in screen heights; turning there;
 * aspect: the screen's width / height; G the gather settings). The same in the shader.
 */
function screenUv(bu, bv, vu, vv, ph, t, sway, g = 0, gx = 0, gy = 0, aspect = 1, G = null) {
  const fr = (x) => x - Math.floor(x);
  let u = fr(bu + vu * t + sway * Math.sin(t * 1.3 + ph));
  let v = fr(bv + vv * t + sway * Math.cos(t * 1.1 + ph * 1.7));
  if (g > 0 && G) {
    const a = G.swirl * Math.max(0, t - G.from), c = Math.cos(a), s = Math.sin(a);
    const wx = G.wander * Math.sin(t * 1.7 + ph * 3.1), wy = G.wander * Math.cos(t * 1.3 + ph * 2.3);
    const ox = gx * c - gy * s + wx, oy = gx * s + gy * c + wy;
    u += (0.5 + ox / aspect - u) * g;
    v += (0.5 + oy - v) * g;
  }
  return [u, v];
}
const gatherAt = (G, t) => {
  const x = Math.min(1, Math.max(0, (t - G.from) / (G.to - G.from)));
  return x * x * (3 - 2 * x);
};

export function createOfficeIntroParticleCar({ THREE, scene, car, screenMesh, light = null, darkFill = null, settings = OFFICE_INTRO_PARTICLE_CAR }) {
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
  const partCol = new Float32Array(n * 3); // its part's colour (linear)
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
      const mat = Array.isArray(m.o.material) ? m.o.material[0] : m.o.material;
      const mc = mat && mat.color ? mat.color : new THREE.Color(1, 1, 1);
      for (let j = 0; j < want && k < n; j++, k++) {
        mc.toArray(partCol, k * 3);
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
  const dotScale = new Float32Array(n); // its size ×
  const order = new Float32Array(n); // when the car shows there (0 first … 1 last): its patch
  const scrA = new Float32Array(n * 4); // on the screen: base u, v, drift u, v
  const scrPh = new Float32Array(n);
  const enterA = new Float32Array(n * 4); // into the screen: when, how long, from where (u, v; outside it)
  const gTarget = new Float32Array(n * 2); // its place in the gathered cloud (from the middle, screen heights)
  const R = S.reveal;
  const landSpan = S.land[1] - S.land[0];
  // The build at time tau: 0 … 1 (+ its soft edge) over the car, `lag` behind the dots landing.
  const revealFrom = S.land[0] + landSpan + R.lag - R.span; // (its last spot `lag` after the last dots land)
  const buildAt = (tau) => (tau - revealFrom) / R.span;
  const stops = S.colors.map((c) => new THREE.Color(c));
  const stopsRaw = S.colors.map((c) => new THREE.Color().setHex(new THREE.Color(c).getHex(), THREE.LinearSRGBColorSpace));
  const cL = new THREE.Color();
  const _dark = new THREE.Color(S.carColor.dark);
  const _rimC = new THREE.Color();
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
    if (S.colorFrom === "car" || S.colorFrom === "carDark") {
      // Its part's colour, a little more saturated, dark ones lifted (so they show).
      const CC = S.carColor;
      cL.fromArray(partCol, i * 3);
      const hsl = cL.getHSL({});
      cL.setHSL(hsl.h, Math.min(1, hsl.s * CC.saturate), hsl.l);
      const lum = 0.2126 * cL.r + 0.7152 * cL.g + 0.0722 * cL.b;
      if (lum < CC.darkBelow) cL.lerp(_dark, 1 - lum / CC.darkBelow);
      if (S.colorFrom === "carDark" && darkFill) {
        // Lit as in dark mode (its fills turn with the car: fixed in its own space, its front +z).
        const nx = normal[i * 3], ny = normal[i * 3 + 1], nz = normal[i * 3 + 2];
        const kd = Math.max(0, (nx * 0 + ny * 1 + nz * darkFill.key.forward) / Math.hypot(1, darkFill.key.forward));
        const rd = Math.max(0, (ny * darkFill.rim.up - nz) / Math.hypot(1, darkFill.rim.up));
        const g = CC.fillGain;
        _rimC.setHex(darkFill.rim.color);
        const kI = (darkFill.ambient + darkFill.key.intensity * kd) * g;
        const rI = darkFill.rim.intensity * rd * g;
        cL.setRGB(cL.r * (kI + _rimC.r * rI), cL.g * (kI + _rimC.g * rI), cL.b * (kI + _rimC.b * rI));
        // (a rim of blue on its back faces even where the part is dark: as the car shows it)
        cL.r += _rimC.r * rI * 0.25;
        cL.g += _rimC.g * rI * 0.25;
        cL.b += _rimC.b * rI * 0.25;
      }
      cL.toArray(gradL, i * 3);
      cS.copy(cL).convertLinearToSRGB().toArray(gradS, i * 3); // (the screen's target: sRGB values as they are)
    } else {
      lerpStops(stops, h, cL).toArray(gradL, i * 3);
      lerpStops(stopsRaw, h, cS).toArray(gradS, i * 3);
    }
    spark[i] = Math.random() < S.sparkle ? 1 : 0;
    seed[i] = Math.random();
    {
      const r = Math.random();
      dotScale[i] = r < S.tiny.share ? S.tiny.scale : r < S.tiny.share + S.small.share ? S.small.scale : 1;
    }
    order[i] = patchAt(px, py, pz, R.patch) * (1 - R.mix) + Math.random() * R.mix;
    leave[i] = rand(S.burst[0], S.burst[1]);
    // It lands as its patch comes (a little before, at random), so it's there as the car shows under it.
    const landT = S.land[0] + Math.min(1, Math.max(0, order[i] - Math.random() * R.lead)) * landSpan;
    dur[i] = Math.max(0.5, landT - leave[i]);
    const a = Math.random() * Math.PI * 2;
    const sp = S.screen.drift * (0.4 + Math.random());
    scrA[i * 4] = Math.random();
    scrA[i * 4 + 1] = Math.random();
    scrA[i * 4 + 2] = Math.cos(a) * sp;
    scrA[i * 4 + 3] = Math.sin(a) * sp;
    scrPh[i] = Math.random() * 6.283;
    // In from a random point round the screen's edges (its perimeter, 0..4: left, right, bottom, top), its way in
    // to where it is once in (near enough: the drift is slow).
    const E = S.enter;
    const [tu, tv] = screenUv(scrA[i * 4], scrA[i * 4 + 1], scrA[i * 4 + 2], scrA[i * 4 + 3], scrPh[i], E.from + E.jitter, S.screen.sway);
    const per = Math.random() * 4;
    const off = rand(E.off[0], E.off[1]);
    const f = per % 1, side = Math.floor(per);
    const fu = side === 0 ? -off : side === 1 ? 1 + off : f;
    const fv = side < 2 ? f : side === 2 ? -off : 1 + off;
    enterA[i * 4] = E.from + E.jitter * Math.pow(Math.random(), 1 / E.rise);
    enterA[i * 4 + 1] = E.sec + Math.hypot(tu - fu, tv - fv) * E.perDist * (0.8 + 0.4 * Math.random());
    enterA[i * 4 + 2] = fu;
    enterA[i * 4 + 3] = fv;
    {
      // Its place in the cloud: the way it was from the middle (once in), a random way out (thinning: Gaussian),
      // an uneven edge.
      const G = S.gather;
      const a = Math.atan2(tv - 0.5, (tu - 0.5) * 1.6) + (Math.random() - 0.5) * 0.6;
      const r = G.sigma * Math.sqrt(-2 * Math.log(1 - Math.random() * 0.995));
      const lobe = 1 + G.lobes * (0.6 * Math.sin(3 * a + 1.3) + 0.4 * Math.sin(5 * a + 4.1));
      gTarget[i * 2] = Math.cos(a) * r * lobe * G.wide;
      gTarget[i * 2 + 1] = Math.sin(a) * r * lobe;
    }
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
  sGeo.setAttribute("aScale", new THREE.BufferAttribute(dotScale, 1));
  sGeo.setAttribute("aEnter", new THREE.BufferAttribute(enterA, 4));
  sGeo.setAttribute("aGTarget", new THREE.BufferAttribute(gTarget, 2));
  const sMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uDotPx: { value: scr.dotPx },
      uGlow: { value: scr.glow },
      uSway: { value: scr.sway },
      uFlash: { value: S.enter.flash },
      uGrow: { value: S.enter.grow },
      uBend: { value: S.enter.bend },
      uEase: { value: S.enter.ease },
      uGhost: { value: 0 }, // 0: the dot itself; > 0: a trail ghost (that share faded, only while flying in)
      uGather: { value: 0 },
      uCharge: { value: 0 },
      uGFrom: { value: S.gather.from },
      uGSwirl: { value: S.gather.swirl },
      uGWander: { value: S.gather.wander },
      uAspect: { value: 1 }, // (set below, from the screen's size)
    },
    vertexShader: `
      attribute vec4 aScr; attribute float aPh; attribute vec3 aGrad; attribute float aSpark; attribute float aLeave; attribute float aSeed;
      attribute vec4 aEnter; attribute vec2 aGTarget; attribute float aScale;
      uniform float uTime; uniform float uDotPx; uniform float uSway; uniform float uFlash; uniform float uGrow; uniform float uGhost;
      uniform float uBend; uniform float uEase;
      uniform float uGather; uniform float uGFrom; uniform float uGSwirl; uniform float uGWander; uniform float uAspect;
      varying vec3 vC; varying float vA;
      void main() {
        vec2 uv = fract(aScr.xy + aScr.zw * uTime + uSway * vec2(sin(uTime * 1.3 + aPh), cos(uTime * 1.1 + aPh * 1.7)));
        // Flying in from its edge: fast, settling into its place.
        float k = clamp((uTime - aEnter.x) / aEnter.y, 0.0, 1.0);
        float e = 1.0 - pow(1.0 - k, uEase);
        vec2 dIn = uv - aEnter.zw;
        vec2 side = normalize(vec2(-dIn.y, dIn.x) + 1e-5);
        float bend = (fract(aSeed * 91.7) - 0.5) * 2.0 * uBend; // its own swerve (either way)
        uv = mix(aEnter.zw, uv, e) + side * bend * sin(3.14159 * e);
        // Toward the middle (a loose cloud: each its own scale), turning a little.
        if (uGather > 0.0) {
          float a = uGSwirl * max(0.0, uTime - uGFrom), c = cos(a), s = sin(a);
          vec2 w = uGWander * vec2(sin(uTime * 1.7 + aPh * 3.1), cos(uTime * 1.3 + aPh * 2.3));
          vec2 o = vec2(aGTarget.x * c - aGTarget.y * s, aGTarget.x * s + aGTarget.y * c) + w;
          uv = mix(uv, 0.5 + vec2(o.x / uAspect, o.y), uGather);
        }
        gl_Position = projectionMatrix * modelViewMatrix * vec4(uv, 0.0, 1.0);
        float fly = 1.0 - e; // 1 as it comes in … 0 in its place
        float tw = 0.65 + 0.35 * sin(uTime * 3.0 + aSeed * 40.0); // twinkling
        vC = mix(aGrad, vec3(1.0), aSpark) * mix(tw, 1.0, fly) * (1.0 + uFlash * fly);
        vA = step(aEnter.x, uTime) * (1.0 - step(aLeave, uTime)); // in from its entry; gone as it flies out
        if (uGhost > 0.0) vA *= (1.0 - uGhost) * step(0.02, fly); // a trail only while it flies in
        gl_PointSize = vA <= 0.0 ? 0.0 : max(1.0, uDotPx * (0.7 + 0.8 * aSeed) * aScale * (1.0 + (uGrow - 1.0) * fly));
      }`,
    fragmentShader: `
      uniform float uGlow; uniform float uCharge;
      varying vec3 vC; varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float a = (1.0 - smoothstep(0.4, 1.0, d)) * vA;
        gl_FragColor = vec4(vC * uGlow * (1.0 + uCharge) * a, 1.0);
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
  const aspect = ex.length() / Math.max(1e-6, ey.length());
  sMat.uniforms.uAspect.value = aspect;
  {
    const toCar = new THREE.Vector3().setFromMatrixPosition(car.matrixWorld).sub(corner.p00);
    if (toCar.dot(front) < 0) front.negate(); // toward the room (the car)
  }
  const start = new Float32Array(n * 3);
  {
    const p = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      const [u, v] = screenUv(scrA[i * 4], scrA[i * 4 + 1], scrA[i * 4 + 2], scrA[i * 4 + 3], scrPh[i], leave[i], scr.sway, gatherAt(S.gather, leave[i]), gTarget[i * 2], gTarget[i * 2 + 1], aspect, S.gather);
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
  rGeo.setAttribute("aScale", new THREE.BufferAttribute(dotScale, 1));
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
      uDotHold: { value: R.dotHold },
      uShrink: { value: R.shrink },
      uTinyHold: { value: S.tiny.hold },
      uMaxPx: { value: S.maxPx },
    },
    vertexShader: `
      attribute vec3 aStart; attribute vec3 aNormal; attribute vec3 aGrad; attribute float aSpark;
      attribute float aLeave; attribute float aDur; attribute float aSeed; attribute float aOrder; attribute float aScale;
      uniform float uTime; uniform mat4 uCar; uniform float uViewH; uniform float uSize;
      uniform float uArc; uniform float uScatter; uniform vec3 uDeep; uniform float uBuild; uniform float uDotFade; uniform float uDotHold; uniform float uShrink; uniform float uTinyHold; uniform float uMaxPx;
      varying vec3 vC; varying float vA;
      ${COMMON_FN}
      void main() {
        float k = clamp((uTime - aLeave) / aDur, 0.0, 1.0);
        float e = 1.0 - pow(1.0 - k, 1.6); // out steady, settling in (was 2.2: out fast)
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
        float hold = uDotHold + (aScale < 0.4 ? uTinyHold : 0.0); // (the tiny ones: till the car's solid under them)
        float gone = smoothstep(hold, hold + uDotFade, uBuild - aOrder); // fading into the car
        vA = (uTime >= aLeave ? 1.0 : 0.0) * (1.0 - gone);
        float px = uSize * aScale * projectionMatrix[1][1] * 0.5 * uViewH / max(0.05, -mv.z);
        gl_PointSize = vA <= 0.0 ? 0.0 : clamp(px * (0.8 + 0.5 * rim) * (1.0 - uShrink * gone), 1.0, uMaxPx);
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

  // ---- Their light on the room: the scene's own, borrowed (its colour and reach given back by finish()) ----
  const L = S.light;
  const was = light ? { color: light.color.clone(), distance: light.distance, decay: light.decay } : null;
  if (light) {
    light.distance = L.distance;
    light.decay = L.decay;
  }
  const lightScreenPos = new THREE.Vector3().copy(corner.p00).addScaledVector(ex, 0.5).addScaledVector(ey, 0.5).addScaledVector(front, L.screen.out);
  const colScreen = new THREE.Color(L.screen.color), colSwarm = new THREE.Color(L.swarm.color);
  // A few dots stand for the swarm (its middle, and how many of them fly / are still showing).
  const probe = Array.from({ length: 64 }, () => Math.floor(Math.random() * n));
  const _pa = new THREE.Vector3(), _pb = new THREE.Vector3(), _pc = new THREE.Vector3(), _pm = new THREE.Vector3();
  function swarmAt(tau, q) {
    _pm.set(0, 0, 0);
    let on = 0;
    for (const i of probe) {
      if (tau < leave[i]) continue;
      const fade = 1 - Math.min(1, Math.max(0, (q - order[i] - R.dotHold) / R.dotFade));
      if (fade <= 0) continue;
      const k = Math.min(1, (tau - leave[i]) / dur[i]);
      const e = 1 - Math.pow(1 - k, 1.6);
      _pa.fromArray(start, i * 3);
      _pb.fromArray(local, i * 3).applyMatrix4(car.matrixWorld);
      const Ln = _pa.distanceTo(_pb);
      _pc.lerpVectors(_pa, _pb, 0.5).y += (S.arc * Ln) / 6;
      _pa.lerp(_pc, e);
      _pc.lerp(_pb, e);
      _pm.addScaledVector(_pa.lerp(_pc, e), fade);
      on += fade;
    }
    if (on > 0) _pm.divideScalar(on);
    return on / probe.length;
  }

  // ---- The real car's materials: shown in random patches where the dots have landed (a soft, grainy, glowing edge) ----
  const B = {
    uBuildOn: { value: 1 },
    uBuildQ: { value: -1 },
    uToCar: { value: new THREE.Matrix4() },
    uBuildMin: { value: box.min.clone() },
    uBuildSize: { value: new THREE.Vector3(sx, sy, sz) },
    uBuildPatch: { value: R.patch },
    uBuildMix: { value: R.mix },
    uBuildGrain: { value: Math.max(sx, sy, sz) / R.grain },
    uBuildEdge: { value: R.edge },
    uBuildSoft: { value: R.soft },
    uBuildRim: { value: R.rim },
    uBuildFrame: { value: 0 },
    uBuildOwn: { value: S.colorFrom === "car" ? 1 : S.colorFrom === "carDark" ? 2 : 0 },
    uBuildGlowK: { value: R.glow },
    uBuildDark: { value: new THREE.Color(S.carColor.dark) },
    uBuildDarkBelow: { value: S.carColor.darkBelow },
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
          "uniform float uBuildOn; uniform float uBuildQ; uniform vec3 uBuildMin; uniform vec3 uBuildSize; uniform float uBuildPatch; uniform float uBuildMix; uniform float uBuildGrain; uniform float uBuildSoft; uniform float uBuildRim; uniform float uBuildFrame; uniform float uBuildEdge; uniform vec3 uBuildLow; uniform vec3 uBuildHigh; uniform float uBuildOwn; uniform float uBuildGlowK; uniform vec3 uBuildDark; uniform float uBuildDarkBelow;\nvarying vec3 vBuildP;\n" +
          PATCH_GLSL +
          "\n" +
          sh.fragmentShader
            .replace(
              "#include <clipping_planes_fragment>",
              `#include <clipping_planes_fragment>
  float bEdge = 0.0;
  vec3 bCol = vec3(0.0);
  if (uBuildOn > 0.5) { // (built: none of it runs)
    vec3 bP = (vBuildP - uBuildMin) / uBuildSize;
    // Its own time there: partly its region's, partly a fine, smooth noise fixed on the car's surface (round,
    // uneven specks that grow and join; was a square cell's each: pixels).
    vec3 bN = vBuildP / uBuildGrain;
    float bH = clamp((0.65 * buildNoise(bN) + 0.35 * buildNoise(bN * 2.3 + 7.1) - 0.5) * 2.4 + 0.5, 0.0, 1.0);
    float bD = uBuildQ - mix(patchAt(bP, uBuildPatch), bH, uBuildMix); // > 0: coming in there
    // See-through as it comes in: a fine dither, a new pattern each frame (it reads as a soft fade, not dots).
    float bA = smoothstep(0.0, uBuildSoft, bD);
    vec2 bF = gl_FragCoord.xy + vec2(5.588238, 7.11331) * mod(uBuildFrame, 64.0);
    float bG = fract(52.9829189 * fract(dot(bF, vec2(0.06711056, 0.00583715))));
    if (bA <= bG * 0.98 + 0.01) discard;
    bEdge = 1.0 - smoothstep(uBuildSoft * 0.5, uBuildSoft + uBuildEdge, bD); // 1: a glowing ghost … 0: the car
    bCol = mix(uBuildLow, uBuildHigh, clamp(bP.y, 0.0, 1.0));
  }`,
            )
            .replace("#include <dithering_fragment>", `if (uBuildOn > 0.5) {
  #if defined(STANDARD) || defined(PHONG) || defined(LAMBERT) || defined(TOON)
    float bRim = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
  #else
    float bRim = 0.5;
  #endif
  if (uBuildOwn > 1.5) { // as it shows (its dark-mode shading), dark lifted: as its dots
    vec3 bS = gl_FragColor.rgb;
    float bL = dot(bS, vec3(0.2126, 0.7152, 0.0722));
    bCol = mix(bS, uBuildDark, 1.0 - clamp(bL / uBuildDarkBelow, 0.0, 1.0)) * uBuildGlowK;
  } else if (uBuildOwn > 0.5) { // its own colour (as its dots), dark lifted
    float bL = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
    bCol = mix(diffuseColor.rgb, uBuildDark, 1.0 - clamp(bL / uBuildDarkBelow, 0.0, 1.0)) * uBuildGlowK;
  }
  vec3 bGhost = bCol * (0.35 + uBuildRim * bRim * bRim);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, bGhost, bEdge);
}
#include <dithering_fragment>`);
      };
      m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : "") + "|carBuild7";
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
  const screenActive = (tau) => tau >= 0 && !buildDone(tau);
  const carShown = (tau) => buildAt(tau) > 0;
  const E = S.enter;
  const enterEnd = E.from + E.jitter + E.sec + 1.5 * E.perDist * 1.2; // the last dot in

  function update(tau) {
    rMat.uniforms.uTime.value = tau;
    sMat.uniforms.uTime.value = tau;
    sMat.uniforms.uGather.value = gatherAt(S.gather, tau);
    {
      const C = S.charge;
      const c = Math.min(1, Math.max(0, (tau - (S.burst[0] - C.sec)) / C.sec));
      sMat.uniforms.uCharge.value = c * c * ((C.glow - 1) + C.pulse * Math.sin(tau * 18));
    }
    car.updateMatrixWorld(true);
    rMat.uniforms.uCar.value.copy(car.matrixWorld);
    B.uToCar.value.copy(car.matrixWorld).invert();
    const q = buildAt(tau);
    B.uBuildQ.value = q;
    B.uBuildFrame.value++;
    rMat.uniforms.uBuild.value = q;
    rPoints.visible = tau >= S.burst[0] && q < 1 + R.dotHold + S.tiny.hold + R.dotFade + 0.05;
    if (buildDone(tau)) endBuild();
    // The light: on the screen as they come in (until they leave it), then with the swarm until the car shows.
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    if (light && !built) {
      const onScreen = tau < 0 ? 0 : L.screen.intensity * sm(E.from, enterEnd, tau) * (1 - sm(S.burst[0], S.burst[1] + 0.3, tau));
      const share = rPoints.visible ? swarmAt(tau, q) : 0;
      const flying = L.swarm.intensity * share;
      // Whichever is brighter (the screen's as they leave it, then the swarm's).
      if (flying > onScreen) {
        light.position.copy(_pm).y += L.swarm.lift;
        light.color.copy(colSwarm);
      } else {
        light.position.copy(lightScreenPos);
        light.color.copy(colScreen);
      }
      light.intensity = Math.max(flying, onScreen);
    }
  }

  const _clear = new THREE.Color();
  function renderScreen(renderer, target) {
    const prevTarget = renderer.getRenderTarget();
    const prevAlpha = renderer.getClearAlpha();
    renderer.getClearColor(_clear);
    renderer.setRenderTarget(target);
    renderer.setClearColor(0x000000, 1);
    renderer.clear();
    const autoClear = renderer.autoClear;
    renderer.autoClear = false; // (the ghosts and the dots drawn over each other)
    // Trail ghosts (only while dots fly in): the same dots a little earlier, fainter.
    const t = sMat.uniforms.uTime.value;
    if (t < enterEnd) {
      for (let g = E.trail; g >= 1; g--) {
        sMat.uniforms.uTime.value = t - g * E.trailGap;
        sMat.uniforms.uGhost.value = g / (E.trail + 1);
        renderer.render(screenScene, screenCam);
      }
      sMat.uniforms.uTime.value = t;
      sMat.uniforms.uGhost.value = 0;
    }
    renderer.render(screenScene, screenCam);
    renderer.autoClear = autoClear;
    renderer.setClearColor(_clear, prevAlpha);
    renderer.setRenderTarget(prevTarget);
  }

  function finish() {
    endBuild();
    rPoints.visible = false;
    if (light && was) {
      light.intensity = 0;
      light.color.copy(was.color);
      light.distance = was.distance;
      light.decay = was.decay;
    }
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
