/**
 * Additions to the hand's walk in the office (the hand chasing the car with its green flame):
 *   - a trail of green smoke left behind it, drifting up and spreading as it fades;
 *   - green lightning between the table and the hand: bolts shooting out of the table up into it, and from it
 *     down into the table, each a short flickering zig-zag with a branch or two and a flash where it meets
 *     the table;
 *   - a rush of smoke thrown ahead of the hand as it charges, flowing round the car (splitting either side of
 *     it, curling up over it) like the blast round a car in an action shot;
 *   - glowing green embers in the smoke, rising and swirling, and a few short arcs of electricity between its puffs;
 *   - their light on what is round the hand: a green light that flashes with each bolt, and a softer one over
 *     the smoke trail.
 *
 * Everything follows `fade` (0..1, the walk's own effect: 0 at rest). The lights are in the scene from the
 * start (the light count never changes, no shader recompiles).
 *
 * createOfficeHandWalkFx({ THREE, scene, lightLayers }) →
 *   { update(dt, fade, handPos, tableY, camera, carPos, carRadius), dispose() }
 */

/** Tuning (world units of the office scene; the hand is ~1 across). */
export const OFFICE_HAND_WALK_FX = {
  color: 0x59ff5f, // the walk's own green (its flame's light)
  smoke: {
    max: 760, // particles in the pool (was 420)
    perUnit: 17, // emitted per unit the hand travels … (was 11)
    perSec: 32, // … plus this many a second (also while it turns round; was 22)
    life: [1.7, 3], // s (was 1.3–2.2)
    size: [0.5, 2], // world units: as it starts / at its end (each ± 30%; was 0.55–2.4: too thick)
    rise: 0.32, // units / s up
    drift: 0.25, // units / s sideways at most (random)
    lift: [0.15, 0.7], // born this high over the hand's pivot
    jitter: 0.32, // and this far round it
    opacity: 0.26, // (was 0.5: too thick; then 0.32)
    brightness: 1.5, // its colour × this (a glow of its own; was 2.1: burnt out)
  },
  /** The rush of smoke ahead of the charging hand, flowing round the car. */
  rush: {
    max: 700,
    perSec: 300, // emitted a second (at full fade, while the hand charges; was 420: too thick)
    minSpeed: 2.5, // units / s: the hand charging from this speed
    ahead: 0.55, // born this far ahead of the hand …
    spread: 0.45, // … this far either side of its path
    height: [0.08, 0.7], // … this high over the table
    speed: [1.6, 2.4], // × the hand's speed, thrown forward (past the car, which goes as fast as the hand)
    side: 0.9, // units / s sideways at most (random)
    up: [0.05, 0.55], // units / s up
    drag: 0.9, // 1 / s: it slows as it spreads
    swirl: 1.6, // units / s²: its billowing (a slow turbulence)
    around: 3, // a little push out from the car (units / s² at its edge) …
    aroundReach: 1.9, // … from this far (× the car's radius); there its flow into the car turns along it
    overCar: 2.2, // units / s² up as it meets the car (curling over it)
    life: [0.9, 1.7], // s
    size: [0.4, 2.3], // world units: as it starts / at its end (each ± 30%; was 0.45–2.9)
    opacity: 0.28, // (was 0.55: too thick; then 0.34)
    brightness: 1.6, // (was 2.3: burnt out)
  },
  /** Glowing green embers in the smoke: out of the hand, rising and swirling, some thrown ahead with its charge. */
  embers: {
    max: 1000, // (was 520)
    perSec: 280, // emitted a second (at full fade) … (was 150)
    perUnit: 13, // … plus this many per unit the hand travels (was 7)
    life: [0.7, 1.8], // s
    size: [0.006, 0.085], // world units: each ember's, at random, most of them small (was 0.006–0.17: the big ones too big)
    sizeSkew: 2.4, // the size's spread: rand ^ this (higher: more of them tiny)
    burst: [0.5, 2.6], // units / s out from the hand (any way, mostly round it)
    thrown: 0.45, // share thrown on with the hand's charge …
    carry: [0.6, 1.5], // … at this × its speed
    rise: [0.4, 1.8], // units / s up
    lift: 0.9, // units / s²: they float on up (the heat)
    swirl: 3.2, // units / s²: their turbulence
    drag: 1.3, // 1 / s
    brightness: 17, // HDR (over the bloom threshold of 12: they glow)
    flicker: 0.45, // their brightness flickers by this much
  },
  bolts: {
    max: 12, // at once (was 9)
    every: [0.04, 0.14], // s between two new bolts (at full fade)
    life: [0.12, 0.26], // s
    grow: 0.05, // s to shoot from its start to its end
    rejag: 0.045, // s between two new zig-zags of a bolt (its flicker)
    reach: [0.9, 2.6], // its table end: this far from the hand (across the table)
    top: [0.25, 1.2], // its hand end: this high over the pivot …
    topSpread: 0.45, // … and this far round it
    segments: 12,
    jag: 0.15, // the zig-zag's size (× its length)
    arc: 0.1, // its middle bowed up this much (× its length): just off the table, near straight (was 0.32: too round)
    branches: 2, // at most
    width: 0.32, // the ribbon's width (its soft glow; the hot core is a third of it)
    core: 15, // the core's HDR brightness (over the bloom threshold of 12: it glows)
    glow: 5, // the glow round it (green)
    flashSize: 1.1, // the flash where it meets the table (world units; was 0.9)
  },
  /**
   * Now and then a big strike among the small bolts: longer (further out across the table, higher over the
   * hand), thicker and brighter, with a bigger flash on the table and a burst of light.
   */
  strike: {
    every: [0.3, 0.65], // s between two (at full fade)
    life: [0.24, 0.4], // s
    reach: [2.6, 4.8],
    top: [0.9, 2.3],
    width: 2, // × a bolt's
    power: 1.7, // × a bolt's brightness
    flash: 2.4, // × a bolt's table flash
    light: 2, // × a bolt's share of the light
  },
  /** A few short arcs of electricity between the puffs of smoke (from one to another near it), not many. */
  arcs: {
    max: 4, // at once (their own, besides the bolts)
    every: [0.1, 0.28], // s between two (at full fade)
    life: [0.08, 0.18], // s
    length: [0.6, 2.2], // between two puffs this far apart
    width: 0.6, // × a bolt's
    power: 0.85, // × a bolt's brightness
    light: 0.4, // × a bolt's share of the light
  },
  light: {
    flash: 70, // the bolts' light at its brightest (all of them together, capped at 1.6×; was 110, capped at 2.2×: burnt out)
    cap: 1.6,
    trail: 15, // the light over the smoke trail (was 26: burnt out)
    distance: 14,
    decay: 1.45,
    lift: 0.6, // over the hand / the trail
  },
};

/** Additive on the colour only: the HDR image's alpha (the bloom weight, thresholdBloom.js) stays as it is. */
function ADD_COLOUR_ONLY(THREE) {
  return {
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  };
}

export function createOfficeHandWalkFx({ THREE, scene, lightLayers = [], settings = OFFICE_HAND_WALK_FX }) {
  const S = settings;
  const green = new THREE.Color(S.color);
  const rand = (a, b) => a + Math.random() * (b - a);

  // --- The smoke trail: world-space soft sprites. ---
  const SM = S.smoke;
  const sN = SM.max;
  const sPos = new Float32Array(sN * 3);
  const sSize = new Float32Array(sN);
  const sAlpha = new Float32Array(sN);
  const sVel = new Float32Array(sN * 3);
  const sAge = new Float32Array(sN).fill(1e9);
  const sLife = new Float32Array(sN).fill(1);
  const sScale = new Float32Array(sN);
  const sSeed = new Float32Array(sN);
  let sNext = 0;
  const smokeGeo = new THREE.BufferGeometry();
  const aSPos = new THREE.BufferAttribute(sPos, 3).setUsage(THREE.DynamicDrawUsage);
  const aSSize = new THREE.BufferAttribute(sSize, 1).setUsage(THREE.DynamicDrawUsage);
  const aSAlpha = new THREE.BufferAttribute(sAlpha, 1).setUsage(THREE.DynamicDrawUsage);
  smokeGeo.setAttribute("position", aSPos);
  smokeGeo.setAttribute("size", aSSize);
  smokeGeo.setAttribute("alpha", aSAlpha);
  smokeGeo.setAttribute("seed", new THREE.BufferAttribute(sSeed, 1));
  const viewH = { value: 800 };
  const smokeMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: green.clone().multiplyScalar(SM.brightness) },
      uViewH: viewH,
    },
    vertexShader: `
      attribute float size;
      attribute float alpha;
      attribute float seed;
      uniform float uViewH;
      varying float vA;
      varying float vSeed;
      void main() {
        vA = alpha;
        vSeed = seed;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = alpha <= 0.0 ? 0.0 : size * projectionMatrix[1][1] * 0.5 * uViewH / max(0.05, -mv.z);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vA;
      varying float vSeed;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        if (d > 1.0) discard;
        // a soft puff, a little lumpy (not a perfect disc)
        float a = (1.0 - smoothstep(0.15, 1.0, d));
        float ang = atan(c.y, c.x);
        a *= 0.78 + 0.22 * sin(ang * 3.0 + vSeed * 6.283) * d;
        gl_FragColor = vec4(uColor * (0.75 + 0.5 * (1.0 - d)), a * vA);
      }`,
    transparent: true,
    depthWrite: false,
    // normal blending on the colour, the HDR image's alpha (bloom weight) left as it is
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
    toneMapped: true,
  });
  const smoke = new THREE.Points(smokeGeo, smokeMat);
  smoke.name = "handWalkSmokeTrail";
  smoke.frustumCulled = false;
  smoke.renderOrder = 4;
  smoke.visible = false;
  smoke.onBeforeRender = (renderer) => {
    viewH.value = renderer.getDrawingBufferSize(_v2).y;
  };
  const _v2 = new THREE.Vector2();
  scene.add(smoke);

  function emitSmoke(x, y, z) {
    const i = sNext;
    sNext = (sNext + 1) % sN;
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * SM.jitter;
    sPos[i * 3] = x + Math.cos(a) * r;
    sPos[i * 3 + 1] = y + rand(SM.lift[0], SM.lift[1]);
    sPos[i * 3 + 2] = z + Math.sin(a) * r;
    const da = Math.random() * Math.PI * 2;
    const dv = Math.random() * SM.drift;
    sVel[i * 3] = Math.cos(da) * dv;
    sVel[i * 3 + 1] = SM.rise * rand(0.6, 1.3);
    sVel[i * 3 + 2] = Math.sin(da) * dv;
    sAge[i] = 0;
    sLife[i] = rand(SM.life[0], SM.life[1]);
    sScale[i] = rand(0.7, 1.3);
    sSeed[i] = Math.random();
  }

  // --- The rush of smoke ahead of the charging hand (the same puffs, its own pool and motion). ---
  const RU = S.rush;
  const rN = RU.max;
  const rPos = new Float32Array(rN * 3);
  const rSize = new Float32Array(rN);
  const rAlpha = new Float32Array(rN);
  const rVel = new Float32Array(rN * 3);
  const rAge = new Float32Array(rN).fill(1e9);
  const rLife = new Float32Array(rN).fill(1);
  const rScale = new Float32Array(rN);
  const rSeed = new Float32Array(rN);
  let rNext = 0;
  const rushGeo = new THREE.BufferGeometry();
  const aRPos = new THREE.BufferAttribute(rPos, 3).setUsage(THREE.DynamicDrawUsage);
  const aRSize = new THREE.BufferAttribute(rSize, 1).setUsage(THREE.DynamicDrawUsage);
  const aRAlpha = new THREE.BufferAttribute(rAlpha, 1).setUsage(THREE.DynamicDrawUsage);
  const aRSeed = new THREE.BufferAttribute(rSeed, 1).setUsage(THREE.DynamicDrawUsage);
  rushGeo.setAttribute("position", aRPos);
  rushGeo.setAttribute("size", aRSize);
  rushGeo.setAttribute("alpha", aRAlpha);
  rushGeo.setAttribute("seed", aRSeed);
  const rushMat = smokeMat.clone();
  rushMat.uniforms.uColor.value = green.clone().multiplyScalar(RU.brightness);
  rushMat.uniforms.uViewH = viewH; // shared with the trail's
  const rushSmoke = new THREE.Points(rushGeo, rushMat);
  rushSmoke.name = "handWalkSmokeRush";
  rushSmoke.frustumCulled = false;
  rushSmoke.renderOrder = 4;
  rushSmoke.visible = false;
  rushSmoke.onBeforeRender = smoke.onBeforeRender;
  scene.add(rushSmoke);
  const lastRushHand = new THREE.Vector3();
  let haveRushHand = false;
  let rushTime = 0;

  function emitRush(hand, dx, dz, handSpeed, tableY) {
    const i = rNext;
    rNext = (rNext + 1) % rN;
    const sx = -dz; // across the path
    const sz = dx;
    const across = (Math.random() * 2 - 1) * RU.spread;
    rPos[i * 3] = hand.x + dx * RU.ahead + sx * across;
    rPos[i * 3 + 1] = tableY + rand(RU.height[0], RU.height[1]);
    rPos[i * 3 + 2] = hand.z + dz * RU.ahead + sz * across;
    const v = handSpeed * rand(RU.speed[0], RU.speed[1]);
    const side = (Math.random() * 2 - 1) * RU.side;
    rVel[i * 3] = dx * v + sx * side;
    rVel[i * 3 + 1] = rand(RU.up[0], RU.up[1]);
    rVel[i * 3 + 2] = dz * v + sz * side;
    rAge[i] = 0;
    rLife[i] = rand(RU.life[0], RU.life[1]);
    rScale[i] = rand(0.7, 1.3);
    rSeed[i] = Math.random();
  }
  function updateRush(dt, on, f, hand, tableY, carPos, carR) {
    rushTime += dt;
    if (on && dt > 0) {
      if (haveRushHand) {
        const hx = (hand.x - lastRushHand.x) / dt;
        const hz = (hand.z - lastRushHand.z) / dt;
        const hs = Math.hypot(hx, hz);
        if (hs > RU.minSpeed && hs < 200) {
          const n = Math.floor(RU.perSec * dt * f * Math.min(1, hs / (RU.minSpeed * 3)) + Math.random());
          for (let k = 0; k < n; k++) emitRush(hand, hx / hs, hz / hs, hs, tableY);
        }
      }
      lastRushHand.copy(hand);
      haveRushHand = true;
    } else {
      haveRushHand = false;
    }
    const R = carPos ? Math.max(0.2, carR || 1) : 0;
    const reach = R * RU.aroundReach;
    const drag = Math.exp(-dt * RU.drag);
    let live = 0;
    for (let i = 0; i < rN; i++) {
      if (rAge[i] >= rLife[i]) {
        rAlpha[i] = 0;
        continue;
      }
      rAge[i] += dt;
      const t = rAge[i] / rLife[i];
      if (t >= 1) {
        rAlpha[i] = 0;
        continue;
      }
      live++;
      const j = i * 3;
      // billowing: a slow swirl of its own
      const ph = rSeed[i] * 6.283 + rushTime * 2.1;
      rVel[j] += Math.sin(ph) * RU.swirl * dt;
      rVel[j + 2] += Math.cos(ph * 1.3) * RU.swirl * dt;
      // round the car (a flow round it): its motion into the car turned along it, either side (same speed),
      // a little push out, and up over it; harder the nearer
      if (R > 0) {
        const ox = rPos[j] - carPos.x;
        const oz = rPos[j + 2] - carPos.z;
        const r = Math.hypot(ox, oz);
        if (r < reach && r > 1e-4) {
          const k = 1 - r / reach;
          const nx = ox / r;
          const nz = oz / r;
          const vn = rVel[j] * nx + rVel[j + 2] * nz; // < 0: heading into the car
          if (vn < 0) {
            // the tangent on its own side of the car (by how it already moves round it; else by its seed)
            let tx = -nz;
            let tz = nx;
            const vt = rVel[j] * tx + rVel[j + 2] * tz;
            if (vt < 0 || (vt === 0 && rSeed[i] < 0.5)) {
              tx = -tx;
              tz = -tz;
            }
            const turn = Math.min(1, k * 2.2);
            rVel[j] += (-nx * vn + tx * -vn) * turn;
            rVel[j + 2] += (-nz * vn + tz * -vn) * turn;
          }
          const push = RU.around * k * k;
          rVel[j] += nx * push * dt;
          rVel[j + 2] += nz * push * dt;
          rVel[j + 1] += RU.overCar * k * dt;
          if (r < R * 0.8) {
            // never through it
            rPos[j] = carPos.x + (ox / r) * R * 0.8;
            rPos[j + 2] = carPos.z + (oz / r) * R * 0.8;
          }
        }
      }
      rVel[j] *= drag;
      rVel[j + 1] *= drag;
      rVel[j + 2] *= drag;
      rPos[j] += rVel[j] * dt;
      rPos[j + 1] += rVel[j + 1] * dt;
      rPos[j + 2] += rVel[j + 2] * dt;
      if (rPos[j + 1] < tableY + 0.06) {
        rPos[j + 1] = tableY + 0.06;
        if (rVel[j + 1] < 0) rVel[j + 1] *= -0.3;
      }
      rSize[i] = (RU.size[0] + (RU.size[1] - RU.size[0]) * Math.sqrt(t)) * rScale[i];
      rAlpha[i] = RU.opacity * Math.min(1, t / 0.06) * (1 - Math.pow(t, 1.6));
    }
    rushSmoke.visible = live > 0;
    if (live > 0) aRPos.needsUpdate = aRSize.needsUpdate = aRAlpha.needsUpdate = aRSeed.needsUpdate = true;
  }

  // --- The embers: tiny hot points, additive (their colour only). ---
  const EM = S.embers;
  const eN = EM.max;
  const ePos = new Float32Array(eN * 3);
  const eSize = new Float32Array(eN);
  const eAlpha = new Float32Array(eN);
  const eVel = new Float32Array(eN * 3);
  const eAge = new Float32Array(eN).fill(1e9);
  const eLife = new Float32Array(eN).fill(1);
  const eSeed = new Float32Array(eN);
  let eNext = 0;
  const emberGeo = new THREE.BufferGeometry();
  const aEPos = new THREE.BufferAttribute(ePos, 3).setUsage(THREE.DynamicDrawUsage);
  const aESize = new THREE.BufferAttribute(eSize, 1).setUsage(THREE.DynamicDrawUsage);
  const aEAlpha = new THREE.BufferAttribute(eAlpha, 1).setUsage(THREE.DynamicDrawUsage);
  emberGeo.setAttribute("position", aEPos);
  emberGeo.setAttribute("size", aESize);
  emberGeo.setAttribute("alpha", aEAlpha);
  const emberMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: green.clone().lerp(new THREE.Color(1, 1, 1), 0.25).multiplyScalar(EM.brightness) },
      uViewH: viewH, // shared with the smoke's
    },
    vertexShader: `
      attribute float size;
      attribute float alpha;
      uniform float uViewH;
      varying float vA;
      void main() {
        vA = alpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float px = size * projectionMatrix[1][1] * 0.5 * uViewH / max(0.05, -mv.z);
        gl_PointSize = alpha <= 0.0 ? 0.0 : max(1.0, px);
        vA *= min(1.0, px); // under a pixel: dimmer, not bigger (the tiniest stay tiny)
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float a = 1.0 - d;
        a = a * a; // a hot core, fading out
        gl_FragColor = vec4(uColor * a * clamp(vA, 0.0, 1.0), 0.0);
      }`,
    transparent: true,
    depthWrite: false,
    ...ADD_COLOUR_ONLY(THREE),
    toneMapped: true,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  embers.name = "handWalkEmbers";
  embers.frustumCulled = false;
  embers.renderOrder = 5;
  embers.visible = false;
  embers.onBeforeRender = smoke.onBeforeRender;
  scene.add(embers);
  const lastEmberHand = new THREE.Vector3();
  let haveEmberHand = false;
  let emberTime = 0;

  function emitEmber(hand, vx, vz) {
    const i = eNext;
    eNext = (eNext + 1) % eN;
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * 0.4;
    ePos[i * 3] = hand.x + Math.cos(a) * r;
    ePos[i * 3 + 1] = hand.y + rand(0.05, 0.9);
    ePos[i * 3 + 2] = hand.z + Math.sin(a) * r;
    const b = rand(EM.burst[0], EM.burst[1]);
    const carry = Math.random() < EM.thrown ? rand(EM.carry[0], EM.carry[1]) : 0;
    eVel[i * 3] = Math.cos(a) * b + vx * carry;
    eVel[i * 3 + 1] = rand(EM.rise[0], EM.rise[1]);
    eVel[i * 3 + 2] = Math.sin(a) * b + vz * carry;
    eAge[i] = 0;
    eLife[i] = rand(EM.life[0], EM.life[1]);
    eSize[i] = EM.size[0] + (EM.size[1] - EM.size[0]) * Math.pow(Math.random(), EM.sizeSkew);
    eSeed[i] = Math.random();
  }
  function updateEmbers(dt, on, f, hand, tableY) {
    emberTime += dt;
    if (on && dt > 0) {
      let vx = 0;
      let vz = 0;
      let moved = 0;
      if (haveEmberHand) {
        moved = Math.hypot(hand.x - lastEmberHand.x, hand.z - lastEmberHand.z);
        if (moved < 3) {
          vx = (hand.x - lastEmberHand.x) / dt;
          vz = (hand.z - lastEmberHand.z) / dt;
        } else moved = 0;
      }
      const n = Math.floor((EM.perSec * dt + EM.perUnit * moved) * f + Math.random());
      for (let k = 0; k < n; k++) emitEmber(hand, vx, vz);
      lastEmberHand.copy(hand);
      haveEmberHand = true;
    } else {
      haveEmberHand = false;
    }
    const drag = Math.exp(-dt * EM.drag);
    let live = 0;
    for (let i = 0; i < eN; i++) {
      if (eAge[i] >= eLife[i]) {
        eAlpha[i] = 0;
        continue;
      }
      eAge[i] += dt;
      const t = eAge[i] / eLife[i];
      if (t >= 1) {
        eAlpha[i] = 0;
        continue;
      }
      live++;
      const j = i * 3;
      const ph = eSeed[i] * 6.283 + emberTime * 3.3;
      eVel[j] += Math.sin(ph * 1.7) * EM.swirl * dt;
      eVel[j + 1] += EM.lift * dt;
      eVel[j + 2] += Math.cos(ph * 1.1) * EM.swirl * dt;
      eVel[j] *= drag;
      eVel[j + 1] *= drag;
      eVel[j + 2] *= drag;
      ePos[j] += eVel[j] * dt;
      ePos[j + 1] += eVel[j + 1] * dt;
      ePos[j + 2] += eVel[j + 2] * dt;
      if (ePos[j + 1] < tableY + 0.03) {
        ePos[j + 1] = tableY + 0.03;
        if (eVel[j + 1] < 0) eVel[j + 1] *= -0.4;
      }
      const flick = 1 - EM.flicker * (0.5 + 0.5 * Math.sin(emberTime * 31 + eSeed[i] * 40));
      eAlpha[i] = Math.min(1, t / 0.05) * (1 - t * t) * flick;
    }
    embers.visible = live > 0;
    if (live > 0) aEPos.needsUpdate = aESize.needsUpdate = aEAlpha.needsUpdate = true;
  }

  // --- The lightning: camera-facing ribbons (a bolt and its branches), rebuilt each frame. ---
  const B = S.bolts;
  const PTS = B.segments + 1;
  const LINES = 1 + B.branches; // the bolt and its branches
  const AR = S.arcs;
  const NB = B.max + AR.max; // the bolts' slots, then the smoke arcs'
  const vMax = NB * LINES * PTS * 2;
  const bPos = new Float32Array(vMax * 3);
  const bUv = new Float32Array(vMax * 2);
  const bA = new Float32Array(vMax);
  const bIndex = [];
  for (let s = 0; s < NB * LINES; s++) {
    const v0 = s * PTS * 2;
    for (let k = 0; k < PTS - 1; k++) {
      const a = v0 + k * 2;
      bIndex.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
    }
  }
  const boltGeo = new THREE.BufferGeometry();
  const aBPos = new THREE.BufferAttribute(bPos, 3).setUsage(THREE.DynamicDrawUsage);
  const aBA = new THREE.BufferAttribute(bA, 1).setUsage(THREE.DynamicDrawUsage);
  boltGeo.setAttribute("position", aBPos);
  boltGeo.setAttribute("uv", new THREE.BufferAttribute(bUv, 2).setUsage(THREE.DynamicDrawUsage));
  boltGeo.setAttribute("alpha", aBA);
  boltGeo.setIndex(bIndex);
  const boltMat = new THREE.ShaderMaterial({
    uniforms: {
      // HDR, not tone mapped: a white-hot core, a deep green glow round it (red and blue under ~1 even ×brightness)
      uCore: { value: new THREE.Color(0.5, 1, 0.55).multiplyScalar(B.core) },
      uGlow: { value: new THREE.Color(0.1, 1, 0.13).multiplyScalar(B.glow) },
    },
    vertexShader: `
      attribute float alpha;
      varying float vA;
      varying vec2 vUv;
      void main() {
        vA = alpha;
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 uCore;
      uniform vec3 uGlow;
      varying float vA;
      varying vec2 vUv;
      void main() {
        if (vA <= 0.001) discard;
        float x = clamp(abs(vUv.x - 0.5) * 2.0, 0.0, 1.0); // 0 on the bolt's line, 1 at the ribbon's edge
        float core = 1.0 - smoothstep(0.12, 0.34, x);
        float glow = pow(1.0 - x, 2.2);
        gl_FragColor = vec4((uCore * core + uGlow * glow) * vA, 0.0);
      }`,
    transparent: true,
    depthWrite: false,
    ...ADD_COLOUR_ONLY(THREE),
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const boltMesh = new THREE.Mesh(boltGeo, boltMat);
  boltMesh.name = "handWalkLightning";
  boltMesh.frustumCulled = false;
  boltMesh.renderOrder = 5;
  boltMesh.visible = false;
  scene.add(boltMesh);

  // The flashes where the bolts meet the table.
  const fPos = new Float32Array(NB * 3);
  const fA = new Float32Array(NB);
  const fS = new Float32Array(NB).fill(1); // each flash's size (× flashSize)
  const flashGeo = new THREE.BufferGeometry();
  const aFPos = new THREE.BufferAttribute(fPos, 3).setUsage(THREE.DynamicDrawUsage);
  const aFA = new THREE.BufferAttribute(fA, 1).setUsage(THREE.DynamicDrawUsage);
  flashGeo.setAttribute("position", aFPos);
  flashGeo.setAttribute("alpha", aFA);
  const aFS = new THREE.BufferAttribute(fS, 1).setUsage(THREE.DynamicDrawUsage);
  flashGeo.setAttribute("fsize", aFS);
  const flashMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0.6, 1, 0.65).multiplyScalar(B.glow * 1.6) },
      uSize: { value: B.flashSize },
      uViewH: viewH,
    },
    vertexShader: `
      attribute float alpha;
      attribute float fsize;
      uniform float uSize;
      uniform float uViewH;
      varying float vA;
      void main() {
        vA = alpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = alpha <= 0.0 ? 0.0 : uSize * fsize * projectionMatrix[1][1] * 0.5 * uViewH / max(0.05, -mv.z);
      }`,
    fragmentShader: `
      uniform vec3 uColor;
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        float a = pow(max(0.0, 1.0 - d), 2.5);
        gl_FragColor = vec4(uColor * a * vA, 0.0);
      }`,
    transparent: true,
    depthWrite: false,
    ...ADD_COLOUR_ONLY(THREE),
    toneMapped: false,
  });
  const flashes = new THREE.Points(flashGeo, flashMat);
  flashes.name = "handWalkLightningFlashes";
  flashes.frustumCulled = false;
  flashes.renderOrder = 5;
  flashes.visible = false;
  flashes.onBeforeRender = smoke.onBeforeRender;
  scene.add(flashes);

  const bolts = Array.from({ length: NB }, (_, i) => ({
    alive: false,
    arc: i >= B.max, // a smoke arc's slot (its ends in the world, between two puffs)
    age: 0,
    life: 1,
    up: true, // out of the table (true) or into it (false): which end it shoots from
    strike: false, // a big strike (S.strike)
    jagT: 0,
    a: new THREE.Vector3(), // its table end, in the hand's frame (relative to the pivot, y absolute)
    b: new THREE.Vector3(), // its hand end, relative to the pivot
    lines: Array.from({ length: LINES }, () => Array.from({ length: PTS }, () => new THREE.Vector3())),
    branchFrom: new Int8Array(B.branches),
    branchCount: 0,
  }));
  let boltWait = 0;
  let strikeWait = 0;
  let arcWait = 0;
  const K = S.strike;

  // --- Their light. ---
  const L = S.light;
  const flashLight = new THREE.PointLight(S.color, 0, L.distance, L.decay);
  const trailLight = new THREE.PointLight(S.color, 0, L.distance, L.decay);
  for (const l of [flashLight, trailLight]) {
    for (const layer of lightLayers) l.layers.enable(layer);
    l.castShadow = false;
    scene.add(l);
  }

  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const _d = new THREE.Vector3();
  const _side = new THREE.Vector3();
  const _toCam = new THREE.Vector3();
  const _perp1 = new THREE.Vector3();
  const _perp2 = new THREE.Vector3();
  const _lightAt = new THREE.Vector3();
  const _trailAt = new THREE.Vector3();
  const lastHand = new THREE.Vector3();
  let haveLast = false;

  let floorY = -Infinity; // the table: no bolt point under it (it would be hidden in it)
  function jagLine(pts, from, to, jag, arc = 0) {
    _d.subVectors(to, from);
    const len = _d.length() || 1;
    _perp1.set(-_d.z, 0, _d.x);
    if (_perp1.lengthSq() < 1e-6) _perp1.set(1, 0, 0);
    _perp1.normalize();
    _perp2.crossVectors(_d, _perp1).normalize();
    const n = pts.length - 1;
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      const env = Math.sin(t * Math.PI); // ends pinned
      const amp = jag * len * env;
      pts[k].copy(from).addScaledVector(_d, t)
        .addScaledVector(_perp1, (Math.random() * 2 - 1) * amp)
        .addScaledVector(_perp2, (Math.random() * 2 - 1) * amp);
      pts[k].y += arc * len * env;
      if (pts[k].y < floorY + 0.02) pts[k].y = floorY + 0.02;
    }
  }
  function rejag(bt) {
    // in world space round the current pivot: from and to come from the caller
    jagLine(bt.lines[0], _a, _b, B.jag, B.arc);
    bt.branchCount = Math.floor(Math.random() * (B.branches + 1));
    for (let j = 0; j < bt.branchCount; j++) {
      const k = 2 + Math.floor(Math.random() * (PTS - 5));
      bt.branchFrom[j] = k;
      const start = bt.lines[0][k];
      _d.subVectors(_b, _a);
      const len = _d.length();
      _side.set(Math.random() * 2 - 1, Math.random() * 1.2 - 0.6, Math.random() * 2 - 1).normalize().multiplyScalar(len * rand(0.18, 0.35));
      _toCam.copy(start).addScaledVector(_d, rand(0.05, 0.2)).add(_side); // the branch's end (reused vector)
      jagLine(bt.lines[1 + j], start, _toCam, B.jag * 1.2);
    }
  }
  function spawnBolt(hand, tableY, strike = false) {
    let bt = bolts.find((x) => !x.alive && !x.arc);
    if (!bt && strike) bt = bolts.find((x) => !x.strike && !x.arc); // a strike takes a small bolt's place
    if (!bt) return;
    floorY = tableY;
    bt.alive = true;
    bt.strike = strike;
    bt.age = 0;
    const life = strike ? K.life : B.life;
    bt.life = rand(life[0], life[1]);
    bt.up = Math.random() < 0.5;
    bt.jagT = 0;
    const ang = Math.random() * Math.PI * 2;
    const reach = strike ? K.reach : B.reach;
    const r = rand(reach[0], reach[1]);
    bt.a.set(Math.cos(ang) * r, tableY, Math.sin(ang) * r);
    const ta = Math.random() * Math.PI * 2;
    const tr = Math.sqrt(Math.random()) * B.topSpread;
    const top = strike ? K.top : B.top;
    bt.b.set(Math.cos(ta) * tr, rand(top[0], top[1]), Math.sin(ta) * tr);
    endsOf(bt, hand);
    rejag(bt);
  }
  /** A smoke arc: between a live puff (the rush's or the trail's) and another one near it. */
  function livePuff(out) {
    for (let tries = 0; tries < 14; tries++) {
      const useRush = Math.random() < 0.6;
      const n = useRush ? rN : sN;
      const i = Math.floor(Math.random() * n);
      if (useRush ? rAlpha[i] > 0.05 : sAlpha[i] > 0.05) {
        const P = useRush ? rPos : sPos;
        out.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
        return true;
      }
    }
    return false;
  }
  function spawnArc(tableY) {
    const bt = bolts.find((x) => x.arc && !x.alive);
    if (!bt || !livePuff(bt.a)) return;
    let found = false;
    for (let tries = 0; tries < 20 && !found; tries++) {
      if (!livePuff(bt.b)) break;
      const d = bt.a.distanceTo(bt.b);
      found = d >= AR.length[0] && d <= AR.length[1];
    }
    if (!found) return;
    floorY = tableY;
    bt.alive = true;
    bt.strike = false;
    bt.age = 0;
    bt.life = rand(AR.life[0], AR.life[1]);
    bt.up = Math.random() < 0.5;
    bt.jagT = 0;
    endsOf(bt, null);
    rejag(bt);
  }
  function endsOf(bt, hand) {
    if (bt.arc) {
      _a.copy(bt.a);
      _b.copy(bt.b);
      return;
    }
    _a.set(hand.x + bt.a.x, bt.a.y, hand.z + bt.a.z);
    _b.set(hand.x + bt.b.x, hand.y + bt.b.y, hand.z + bt.b.z);
  }
  /** The bolt's ribbons into the buffers from vertex v; returns its brightness now (0..1). */
  function writeBolt(bt, slot, hand, camera, fade) {
    const t = bt.age / bt.life;
    const flicker = 0.65 + 0.35 * Math.random();
    const bright = Math.min(1, (1 - t) * 1.6) * flicker * fade * (bt.strike ? K.power : bt.arc ? AR.power : 1);
    const grow = Math.min(1, bt.age / Math.max(1e-3, B.grow)); // how far it has shot along
    // Follow the hand: shift the whole zig-zag by its move since the last shape (the table end stays put
    // relative to the hand, so it slides along the table with it, like a contact being dragged).
    for (let l = 0; l < LINES; l++) {
      const v0 = (slot * LINES + l) * PTS * 2;
      const pts = bt.lines[l];
      const visibleLine = l === 0 || l <= bt.branchCount;
      for (let k = 0; k < PTS; k++) {
        const v = v0 + k * 2;
        let along = k / (PTS - 1);
        if (l > 0) along = (bt.branchFrom[l - 1] + k * 0.4) / (PTS - 1); // a branch shows when its root has
        const fromStart = bt.up ? along : 1 - along; // 0 at the end it shoots from
        const shown = visibleLine && fromStart <= grow + 1e-3 ? 1 : 0;
        const p = pts[k];
        const k0 = Math.max(0, k - 1);
        const k1 = Math.min(PTS - 1, k + 1);
        _d.subVectors(pts[k1], pts[k0]);
        _toCam.subVectors(camera.position, p);
        _side.crossVectors(_d, _toCam);
        if (_side.lengthSq() < 1e-12) _side.set(B.width, 0, 0);
        _side.normalize().multiplyScalar(B.width * (l === 0 ? 0.5 : 0.32) * (bt.strike ? K.width : bt.arc ? AR.width : 1));
        bPos[v * 3] = p.x + _side.x;
        bPos[v * 3 + 1] = p.y + _side.y;
        bPos[v * 3 + 2] = p.z + _side.z;
        bPos[v * 3 + 3] = p.x - _side.x;
        bPos[v * 3 + 4] = p.y - _side.y;
        bPos[v * 3 + 5] = p.z - _side.z;
        bUv[v * 2] = 0;
        bUv[v * 2 + 1] = along;
        bUv[v * 2 + 2] = 1;
        bUv[v * 2 + 3] = along;
        const a = shown * bright * (l === 0 ? 1 : 0.7);
        bA[v] = bA[v + 1] = a;
      }
    }
    // the flash on the table end, once the bolt reaches it (or from the start, when it shoots out of it)
    const reached = bt.up ? 1 : grow >= 1 ? 1 : 0;
    const tableEnd = bt.lines[0][0];
    fPos[slot * 3] = tableEnd.x;
    fPos[slot * 3 + 1] = tableEnd.y + 0.02;
    fPos[slot * 3 + 2] = tableEnd.z;
    fA[slot] = bt.arc ? 0 : reached * bright; // a smoke arc: no table under it to flash
    fS[slot] = bt.strike ? K.flash : 1;
    return bright * (bt.strike ? K.light / K.power : bt.arc ? AR.light / AR.power : 1);
  }
  function clearBolt(slot) {
    for (let l = 0; l < LINES; l++) {
      const v0 = (slot * LINES + l) * PTS * 2;
      bA.fill(0, v0, v0 + PTS * 2);
    }
    fA[slot] = 0;
  }

  function update(dt, fade, handPos, tableY, camera, carPos = null, carRadius = 1) {
    dt = Math.min(Math.max(dt || 0, 0), 0.1);
    const f = Math.max(0, Math.min(1, fade || 0));
    const on = f > 0.01 && handPos && camera;
    updateRush(dt, on, f, handPos, tableY, carPos, carRadius);
    updateEmbers(dt, on, f, handPos, tableY);

    // Smoke: emitted along the hand's path (and a little on the spot), aged and faded.
    let live = 0;
    if (on) {
      const moved = haveLast ? Math.hypot(handPos.x - lastHand.x, handPos.z - lastHand.z) : 0;
      const n = (moved < 3 ? moved * SM.perUnit : 0) + SM.perSec * dt;
      let count = Math.floor(n * f + Math.random());
      for (let i = 0; i < count; i++) {
        // spread along the segment travelled this frame (no clumps at the frame's end point)
        const t = Math.random();
        const x = haveLast && moved < 3 ? lastHand.x + (handPos.x - lastHand.x) * t : handPos.x;
        const z = haveLast && moved < 3 ? lastHand.z + (handPos.z - lastHand.z) * t : handPos.z;
        emitSmoke(x, handPos.y, z);
      }
      lastHand.copy(handPos);
      haveLast = true;
    } else {
      haveLast = false;
    }
    _trailAt.set(0, 0, 0);
    let trailW = 0;
    for (let i = 0; i < sN; i++) {
      if (sAge[i] >= sLife[i]) {
        sAlpha[i] = 0;
        continue;
      }
      sAge[i] += dt;
      const t = sAge[i] / sLife[i];
      if (t >= 1) {
        sAlpha[i] = 0;
        continue;
      }
      live++;
      sPos[i * 3] += sVel[i * 3] * dt;
      sPos[i * 3 + 1] += sVel[i * 3 + 1] * dt;
      sPos[i * 3 + 2] += sVel[i * 3 + 2] * dt;
      sVel[i * 3] *= 1 - Math.min(1, dt * 0.6);
      sVel[i * 3 + 2] *= 1 - Math.min(1, dt * 0.6);
      sSize[i] = (SM.size[0] + (SM.size[1] - SM.size[0]) * Math.sqrt(t)) * sScale[i];
      const fadeIn = Math.min(1, t / 0.08);
      const fadeOut = 1 - t * t;
      sAlpha[i] = SM.opacity * fadeIn * fadeOut;
      const w = sAlpha[i];
      _trailAt.x += sPos[i * 3] * w;
      _trailAt.y += sPos[i * 3 + 1] * w;
      _trailAt.z += sPos[i * 3 + 2] * w;
      trailW += w;
    }
    smoke.visible = live > 0;
    if (smoke.visible) {
      aSPos.needsUpdate = aSSize.needsUpdate = aSAlpha.needsUpdate = true;
      smokeGeo.attributes.seed.needsUpdate = true;
    }

    // Lightning: new bolts now and then while the walk's effect is up.
    if (on && f > 0.3) {
      boltWait -= dt;
      if (boltWait <= 0) {
        spawnBolt(handPos, tableY);
        boltWait = rand(B.every[0], B.every[1]) / f;
      }
      strikeWait -= dt;
      if (strikeWait <= 0) {
        spawnBolt(handPos, tableY, true);
        strikeWait = rand(K.every[0], K.every[1]) / f;
      }
      arcWait -= dt;
      if (arcWait <= 0) {
        spawnArc(tableY);
        arcWait = rand(AR.every[0], AR.every[1]) / f;
      }
    } else {
      arcWait = 0;
      boltWait = 0;
      strikeWait = rand(0, 0.12); // the first strike comes almost at once
    }
    let flash = 0;
    let anyBolt = false;
    _lightAt.set(0, 0, 0);
    let lightW = 0;
    for (let s = 0; s < NB; s++) {
      const bt = bolts[s];
      if (!bt.alive) continue;
      bt.age += dt;
      if (bt.age >= bt.life || !on) {
        bt.alive = false;
        clearBolt(s);
        continue;
      }
      bt.jagT += dt;
      if (bt.jagT >= B.rejag) {
        bt.jagT = 0;
        floorY = tableY;
        endsOf(bt, handPos);
        rejag(bt);
      }
      const br = writeBolt(bt, s, handPos, camera, f);
      anyBolt = true;
      flash += br;
      const mid = bt.lines[0][Math.floor(PTS / 2)];
      _lightAt.addScaledVector(mid, br);
      lightW += br;
    }
    boltMesh.visible = anyBolt;
    flashes.visible = anyBolt;
    if (anyBolt) {
      aBPos.needsUpdate = aBA.needsUpdate = true;
      boltGeo.attributes.uv.needsUpdate = true;
      aFPos.needsUpdate = aFA.needsUpdate = aFS.needsUpdate = true;
    }

    // Their light on what is round the hand.
    if (lightW > 1e-4) {
      flashLight.position.copy(_lightAt).divideScalar(lightW);
      flashLight.position.y += 0.2;
      flashLight.intensity = L.flash * Math.min(L.cap, flash);
    } else {
      flashLight.intensity = 0;
    }
    if (trailW > 1e-4) {
      trailLight.position.copy(_trailAt).divideScalar(trailW);
      trailLight.position.y += L.lift;
      trailLight.intensity = L.trail * Math.min(1, trailW / (SM.opacity * 25));
    } else {
      trailLight.intensity = 0;
    }
  }

  function dispose() {
    for (const o of [smoke, rushSmoke, embers, boltMesh, flashes, flashLight, trailLight]) o.removeFromParent();
    emberGeo.dispose();
    emberMat.dispose();
    rushGeo.dispose();
    rushMat.dispose();
    smokeGeo.dispose();
    smokeMat.dispose();
    boltGeo.dispose();
    boltMat.dispose();
    flashGeo.dispose();
    flashMat.dispose();
  }
  // (the about page) its colours from `a` (the smoke, embers, light) and `b` (the bolts' glow): the green's place
  const tmpT = new THREE.Color();
  const white = new THREE.Color(1, 1, 1);
  function tint(a, b = a) {
    smokeMat.uniforms.uColor.value.copy(a).multiplyScalar(SM.brightness);
    rushMat.uniforms.uColor.value.copy(a).multiplyScalar(S.rush.brightness);
    emberMat.uniforms.uColor.value.copy(a).lerp(white, 0.25).multiplyScalar(S.embers.brightness);
    boltMat.uniforms.uCore.value.copy(tmpT.copy(b).lerp(white, 0.5)).multiplyScalar(B.core);
    boltMat.uniforms.uGlow.value.copy(b).multiplyScalar(B.glow);
    flashMat.uniforms.uColor.value.copy(tmpT.copy(b).lerp(white, 0.4)).multiplyScalar(B.glow * 1.6);
    flashLight.color.copy(b);
    trailLight.color.copy(a);
  }
  return { update, dispose, tint, settings: S };
}
