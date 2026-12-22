import { trackBump } from "./aboutTrack.js";

/**
 * The about page's balls (Lusion-like shaded spheres, a few glowing): not there all the time but now and then.
 * They come in a cycle: gone for a while; then they appear (growing in) and swim over the screen as one cloud, like a
 * school of fish (following its leader's wandering way: dense at its centre, thinning out, its shape turning; the
 * fish keep together, swim its way and keep apart from each other); now and then it swims off round the track in a
 * spiral, on along it; then they
 * scatter and fade away again. Pushed by the mouse and thrown by the rockets' blasts (a blast brings them in).
 * World units: their free flight is in a box round the text's plane; the spiral in the track's frame
 * (aboutTrack.js: the car at its origin facing +Z, the surface y = 0), turned into the world each frame.
 */
export const ABOUT_BALLS = {
  count: 4200, // (half on small screens)
  glowing: 260, // the brightest, lit from within (was 14)
  // their colours: the section's own (its track's two accents, and between them), glowing: shares of each, the
  // others' glow from within (× their colour), the brightest ones' brightness, each one's own brightness ± this
  colors: { shares: [0.42, 0.36, 0.22], glow: 0.7, bright: 2.2, vary: 0.35 },
  size: [0.012, 0.085], // (was 0.01–0.07)
  away: [1.5, 3], // s gone between two appearances (was 5–9: on screen about half the time)
  free: [6, 10], // s swimming in schools (was 4–7)
  spiral: [7, 10], // s in the spiral … (was 6–9)
  spiralChance: 0.7, // … after their free flight, this often (else they go) (was 0.6)
  grow: 1.2, // s to appear / disappear
  gather: 1.6, // s to gather into the spiral / scatter out of it
  box: { x: 1.25, y: 1.2, front: 6, back: 7 }, // (front was 4: nearer the screen now; 8 was too near) // their free flight: × the screen's half width / height at the text's plane, units in front / behind it
  school: {
    count: 1, // schools (one cloud)
    leaderSpeed: [0.18, 0.32], // their leaders' wandering (rad/s along their paths)
    cohesion: 1.6, // 1/s²: a fish pulled to its place by the leader …
    spread: 2.6, // … within this far of it (its place in the school, units): a dense core, thinning out, …
    core: 1.8, // … this dense (a higher power: more of them near the centre)
    halo: 0.14, // … this share of them strays out to twice as far
    swirl: 0.18, // rad/s: their places in the cloud turning round its centre, …
    flow: { amp: 1.1, freq: 0.75, speed: 0.55 }, // … and swept by a flowing field (units, 1/units, 1/s): streams and sheets, its shape always changing
    align: 1.8, // 1/s: it swims the leader's way
    separation: 0.16, // units: fish keep this far apart …
    push: 9, // … this hard (units/s²), …
    sepShare: 4, // … worked out for one in this many of them each frame, in turn (the others keep their last push)
    speed: [0.8, 4.2], // its speed (units/s), kept within
    jitter: 1.2, // units/s²: each fish's own wiggle
  },
  ring: { radius: 0.5, lift: 1.1, turn: 2.2, forward: -4.2, from: 0, trail: 2.8, cohesion: 3.4, speed: 9, grow: 1.5, stream: 3.2, loose: [0.6, 1.25], scatter: 0.6, keep: 0.3 }, // the schools' spiral: its radius × the track's width, its centre over the track, rad/s round it, units/s on along it (- : past the car into the distance, from about the car), each school this far behind the one before; the fish pulled harder to their places, faster (units/s at most), bigger ×
  // the spiral (above): each fish its own way behind the head of the stream, up to `stream` s (a long, loose ribbon
  // coiling round the track, not one ball), its distance from the track × `loose` (at random), its turn off by up to
  // `scatter` rad, its place in the cloud kept × `keep`
  // they keep off the track and the car: within `band` of the track's surface (its frame's units) and over it (or
  // `margin` past its edges) they're pushed away from it and out toward its nearer edge (round it, not through it);
  // within `car` of the car's middle, out from it
  avoid: { band: 0.9, margin: 0.5, push: 70, edge: 45, car: 2.4, carPush: 80 },
  keepAt: 0.72, // kept to the visuals' side: their middle this share of the way out (× the box), …
  keepRange: 0.3, // … wandering this share of their usual range round it, …
  keepEase: 1.5, // … moving over this quickly as the sections change (1/s)
  // (keep.band: { y, range }: at this height of the screen instead, up and down by `range` (shares of the half height),
  // for a section with its text up top): × their usual way across (they stay on screen), units behind their usual
  // middle and to and fro from there (never up at the lens, over the text)
  band: { across: 0.7, behind: 2, depth: 2 },
  // drawn to a point (keep.at: a rocket's landing, at their depth): coming in over `in` s, its place followed this
  // quickly (1/s), within `spread` (units) of it, pulled `pull` × harder and `speed` × faster; let go over `out` s
  focus: { in: 0.35, out: 1.2, ease: 6, spread: 1.8, pull: 3.5, speed: 2.2 }, // (spread: round it, the hit itself left to be seen)
  // the wind of the car's aerodynamics test (update's `wind`): streaming down the track in lines, from ahead of the
  // car over its body and away behind it (the track frame's units; heights × the car's)
  wind: {
    rows: 9, // lines one over the other, …
    cols: 1, // … and side by side, …
    top: 2, // … up to this high …
    lift: 1.7, // … lifted over the car by its outline, less the higher they are (falling off over this × its height), …
    side: 0.3, // … this share of the car's half width either way
    // this share of them goes by the car's sides instead (half each), up to `high` (× its height), `out` units off it at
    // most, its width pushing them aside less the farther they are (over `ease` units)
    sides: { share: 0.4, high: 1, out: 1.1, ease: 1.6 },
    clear: 0.13, // units over its body
    edge: 1.6, // they come from this far out (× the screen's half width) ahead of the car, and go as far behind it, …
    // … drawn together at both ends of the screen: from `at` of the way out, down to `to` of their spread, round this
    // height (× the car's)
    pinch: { at: 0.29, to: 0.42, y: 0.95 }, // (to was 0.1: too narrow)
    fade: 1.8, // … growing in / out over this (units)
    speed: 9, // units/s
    size: 0.042, // their size there (units; ± a third by their own)
    stretch: 1.15, // × longer along the wind
    vary: 0.3, // each its own speed: ± this share
    stray: 0.26, // units off their line at most, each its own (most of them near it) …
    wander: 0.06, // … wandering up and down this much on the way
    sway: 0.13, // the lines themselves swaying (units)
    wake: { from: -0.4, grow: 5, amp: 0.3, freq: 1.3, speed: 5 }, // behind the car (from this share of its length) the lines low down turn turbulent: over this many units, this far, …
    pushed: 0.08, // the mouse's and the blasts' push on them × this there (it broke the lines up)
    // on the way into the wind and out of it, those crossing before the car on screen shrink away: within this far of
    // its middle (× its length), whole again from `out`
    cross: { in: 0.5, out: 0.72 },
    spread: 0.45, // some start into it (and out of it) later than others: up to this share of the change
    light: 0.55, // the faster (squeezed over the car), the whiter
  },
  near: [2.5, 5.5], // world units from the camera: hidden closer than the first, whole from the second (was 4–10 → 3–7 → 2–4.5: always on the lens)
  nearFly: [1.5, 4.5], // one thrown at you (a blast): gone this close, whole from this far (it doesn't white the screen out)
  spring: 3,
  // after a blast they stay scattered a while: the spring back and the damping × these, easing back over `time` s
  loose: { time: 3, spring: 0.08, damping: 0.35 },
  damping: 1.8,
  mouseRadius: 1.8,
  mousePush: 6,
};

const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

export function createAboutBalls(THREE, scene, B = ABOUT_BALLS) {
  const count = window.innerWidth < 760 ? Math.round(B.count / 2) : B.count;
  const glowN = Math.min(B.glowing, count);
  const geo = new THREE.IcosahedronGeometry(1, 1); // (many of them, small: a lighter sphere)
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.1, envMapIntensity: 0.35 });
  // each glowing in its own colour (its instance colour, from within as well as lit)
  const glowU = { uBallGlow: { value: B.colors.glow } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, glowU);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uBallGlow;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\ntotalEmissiveRadiance += vColor.rgb * uBallGlow;\n#endif");
  };
  mat.customProgramCacheKey = () => "aboutBallsGlow";
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  glowMat.color.setScalar(B.colors.bright);
  const balls = new THREE.InstancedMesh(geo, mat, count - glowN);
  const glowBalls = new THREE.InstancedMesh(geo, glowMat, glowN);
  balls.frustumCulled = glowBalls.frustumCulled = false;
  scene.add(balls, glowBalls);

  /** A place in the cloud: dense at its centre, thinning out, a few strays. */
  function place() {
    const SCh = B.school;
    const u = Math.random() * 2 - 1;
    const a = Math.random() * Math.PI * 2;
    const q = Math.sqrt(1 - u * u);
    const r = SCh.spread * Math.pow(Math.random(), SCh.core) * (Math.random() < SCh.halo ? 2 : 1);
    return { ox: q * Math.cos(a) * r, oy: u * r * 0.7, oz: q * Math.sin(a) * r * 0.85 };
  }
  const ball = Array.from({ length: count }, (_, i) => {
    const glow = i >= count - glowN;
    return {
      r: B.size[0] + Math.pow(Math.random(), glow ? 1.2 : 3) * (B.size[1] - B.size[0]),
      x: 0, y: 0, z: 0, // its free flight (world)
      school: i % B.school.count,
      ...place(), // its place in the school: ox, oy, oz
      ux: 0, uy: 0, uz: 0, // its swimming velocity
      sx: 0, sy: 0, sz: 0, // its last push from its neighbours
      lag: Math.pow(Math.random(), 0.8) * B.ring.stream, // its way in the spiral: this far (s) behind its head, …
      rj: B.ring.loose[0] + Math.random() * (B.ring.loose[1] - B.ring.loose[0]), // … this much farther / nearer the track, …
      aj: (Math.random() * 2 - 1) * B.ring.scatter, // … turned off by this
      ph: Math.random() * Math.PI * 2,
      wRow: (Math.floor(Math.random() * B.wind.rows) + 0.3) / B.wind.rows, // its line in the wind: how high (0..1), …
      wCol: B.wind.cols > 1 ? (Math.floor(Math.random() * B.wind.cols) / (B.wind.cols - 1)) * 2 - 1 : 0, // … how far aside (-1..1), …
      wSide: Math.random() < B.wind.sides.share ? (Math.random() < 0.5 ? -1 : 1) : 0, // … over the car (0) or by its side, …
      wOut: Math.pow(Math.random(), 1.4), // … how far off its side, …
      wV: 1 + (Math.random() * 2 - 1) * B.wind.vary, // … how fast, …
      wY: Math.pow(Math.random(), 3.2) * (Math.random() < 0.5 ? -1 : 1) * B.wind.stray, // … how far off it, up / down …
      wX: (Math.random() * 2 - 1) * B.wind.stray, // … and aside, …
      wU: Math.random(), // … where along it, …
      wLate: Math.random(), // … how late into it
      wK: 0, // how much it's the wind now
      wL: 0, // how squeezed it is there (0..1: its light)
      ...(() => {
        const s = B.colors.shares;
        const q = Math.random() * (s[0] + s[1] + s[2]);
        return { hue: q < s[0] ? 0 : q < s[0] + s[1] ? 1 : 2, shade: 1 + (Math.random() * 2 - 1) * B.colors.vary }; // its colour (accent, accent2, between), its own brightness
      })(),
      wx: 0, wy: 0, wz: 0, // where it is (world), for the blasts
      dx: 0, dy: 0, dz: 0, vx: 0, vy: 0, vz: 0, // pushed off it (mouse, blasts), springing back
    };
  });

  // the cycle
  let phase = "away";
  let left = 1.2; // s left in this phase (the first ones come soon; was 2.5)
  let shown = 0; // 0..1 their size
  let coil = 0; // 0..1 gathered into the spiral
  let spiralT = 0; // s into the spiral
  const box = { x: 1, y: 1, z0: -20, z1: -10 };
  let keepX = 0;
  let viewH = 1; // the screen's half height at the text's plane
  let focusK = 0; // 0..1 drawn to keep.at
  const focusP = new THREE.Vector3();
  let keepY = 0;
  let bandK = 0; // 0..1 kept to keep.band
  const band = { y: 0, range: 0 };
  const mouseW = new THREE.Vector3(1e6, 0, 0);
  let looseT = 0; // s of the scatter after a blast left
  let springNow = B.spring;
  let dampNow = B.damping;
  const o = new THREE.Object3D();
  const tmp = new THREE.Color();
  const tmp2 = new THREE.Color();
  const white = new THREE.Color(1, 1, 1);
  const palette = [new THREE.Color(), new THREE.Color(), new THREE.Color()];
  // (their colours there from the first frame, so their shaders are built with them)
  for (let i = 0; i < count; i++) {
    if (i < count - glowN) balls.setColorAt(i, white);
    else glowBalls.setColorAt(i - (count - glowN), white);
  }
  let wasHidden = true;
  let windD = 0; // how far the wind has blown
  const rigQ = new THREE.Quaternion();
  const noQ = new THREE.Quaternion();

  // the schools' leaders: each wandering its own smooth way over the screen
  const SC = B.school;
  const leaders = Array.from({ length: SC.count }, () => ({
    f: [rnd(SC.leaderSpeed), rnd(SC.leaderSpeed), rnd(SC.leaderSpeed) * 0.7],
    ph: [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3],
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
  }));
  const _h = new THREE.Vector3();
  function placeLeaders(t, dt, cK = 0, rigMatrix = null, radius = 1) {
    const zm = (box.z0 + box.z1) / 2;
    const zh = (box.z1 - box.z0) / 2;
    const R = B.ring;
    leaders.forEach((L, k) => {
      let x = Math.sin(t * L.f[0] + L.ph[0]) * box.x * 0.75 + Math.sin(t * L.f[1] * 2.3 + L.ph[2]) * box.x * 0.15;
      let y = Math.sin(t * L.f[1] + L.ph[1]) * box.y * 0.6;
      // the visuals' side only (the text's zone kept clear)
      const kx = Math.abs(keepX);
      x = x * (1 - kx * (1 - B.keepRange)) + keepX * box.x * B.keepAt;
      const ky = Math.abs(keepY);
      y = y * (1 - ky * (1 - B.keepRange)) + keepY * box.y * B.keepAt;
      let z = zm + Math.sin(t * L.f[2] + L.ph[2]) * zh * 0.7;
      if (bandK > 0.001) {
        const W = B.band;
        x *= 1 - (1 - W.across) * bandK;
        y += (viewH * (band.y + Math.sin(t * L.f[1] + L.ph[1]) * band.range) - y) * bandK;
        z += (zm - W.behind + Math.sin(t * L.f[2] + L.ph[2]) * W.depth - z) * bandK;
      }
      if (focusK > 0.001) {
        const F = B.focus;
        x += (focusP.x + Math.sin(t * 1.7 + k) * F.spread - x) * focusK;
        y += (focusP.y + Math.cos(t * 1.3 + k) * F.spread - y) * focusK;
        z += (focusP.z - z) * focusK;
      }
      if (cK > 0.001 && rigMatrix) {
        // swimming the spiral round the track, on along it, each school behind the one before
        const along = R.from + spiralT * R.forward - k * R.trail;
        const a = (spiralT - (k * R.trail) / R.forward) * R.turn;
        _h.set(Math.cos(a) * radius, R.lift + Math.sin(a) * radius, along).applyMatrix4(rigMatrix);
        x += (_h.x - x) * cK;
        y += (_h.y - y) * cK;
        z += (_h.z - z) * cK;
      }
      if (dt > 0) {
        L.vx = (x - L.x) / dt;
        L.vy = (y - L.y) / dt;
        L.vz = (z - L.z) / dt;
      }
      L.x = x;
      L.y = y;
      L.z = z;
    });
  }
  // the fish near each other (a grid of cells the size of their spacing)
  const grid = new Map();
  const _inv = new THREE.Matrix4();
  const _rot = new THREE.Matrix4();
  const _car = new THREE.Vector3();
  const _ax = new THREE.Vector3();
  const _ay = new THREE.Vector3();
  const _az = new THREE.Vector3();
  let frameN = 0;
  const cell = (x) => Math.floor(x / SC.separation);
  function scatter(t) {
    placeLeaders(t, 0);
    for (const p of ball) {
      const L = leaders[p.school];
      p.x = L.x + p.ox * 1.6;
      p.y = L.y + p.oy * 1.6;
      p.z = L.z + p.oz * 1.6;
      p.ux = p.uy = p.uz = 0;
    }
  }
  function next() {
    if (phase === "away") {
      phase = "free";
      left = rnd(B.free);
    } else if (phase === "free") {
      phase = Math.random() < B.spiralChance ? "spiral" : "going";
      left = phase === "spiral" ? rnd(B.spiral) : B.grow;
      spiralT = 0;
    } else if (phase === "spiral") {
      phase = "free";
      left = rnd(B.free) * 0.6;
    } else {
      phase = "away";
      left = rnd(B.away);
    }
  }

  return {
    /** `wind`: { k (0..1: the balls the wind), outline (z → the car's height there), car (its size), y (how high it stands) }. `view`: { halfW, halfH, D } (the text's plane); `rigMatrix`: the track frame's world matrix. */
    update({ dt, t, accent, accent2 = accent, view, rigMatrix, trackWidth, avoid = null, keep = null, stay = false, wind = null }) {
      // out of the text's zone: their free flight kept over to the visuals' side (keep: { x: -1 / 0 / 1, y })
      const ek = 1 - Math.exp(-Math.min(dt, 0.1) * B.keepEase);
      keepX += ((keep ? keep.x : 0) - keepX) * ek;
      keepY += ((keep ? keep.y : 0) - keepY) * ek;
      if (keep && keep.band) Object.assign(band, keep.band);
      bandK += ((keep && keep.band ? 1 : 0) - bandK) * ek;
      viewH = view.halfH;
      {
        const F = B.focus;
        const at = keep && keep.at;
        if (at) focusP.lerp(at, focusK < 0.01 ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * F.ease));
        focusK = at ? Math.min(1, focusK + dt / F.in) : Math.max(0, focusK - dt / F.out);
      }
      box.x = view.halfW * B.box.x;
      box.y = view.halfH * B.box.y;
      box.z0 = -view.D - B.box.back;
      box.z1 = -view.D + B.box.front;
      left -= dt;
      // scattered by a blast: loose a while, then pulled back in
      looseT = Math.max(0, looseT - dt);
      const lk = smooth(clamp01(looseT / B.loose.time));
      springNow = B.spring * (1 - (1 - B.loose.spring) * lk);
      dampNow = B.damping * (1 - (1 - B.loose.damping) * lk);
      // kept on (the rockets' section: there for their blasts), swimming free, gathered
      if (stay && !(keep && keep.off)) {
        if (phase === "away" || phase === "going") {
          phase = "free";
          left = rnd(B.free);
        } else if (phase === "spiral") {
          phase = "free";
          left = rnd(B.free);
        }
        left = Math.max(left, 1);
      }
      // kept off (a section with no room for them, keep.off): they go, and stay away while it's on
      if (keep && keep.off) {
        if (phase === "free" || phase === "spiral") {
          phase = "going";
          left = B.grow;
        } else if (phase === "away") left = Math.max(left, 1);
      }
      if (left <= 0) next();
      if (phase === "going" && left <= 0.01) next();
      shown += ((phase === "away" || phase === "going" ? 0 : 1) - shown) * (1 - Math.exp((-3.5 * dt) / B.grow));
      coil += ((phase === "spiral" ? 1 : 0) - coil) * (1 - Math.exp((-3 * dt) / B.gather));
      const hidden = shown < 0.004;
      balls.visible = glowBalls.visible = !hidden;
      if (hidden) {
        wasHidden = true;
        return;
      }
      if (wasHidden) scatter(t);
      wasHidden = false;

      // their colours: the section's palette (eased with it), each its own of it
      palette[0].copy(accent);
      palette[1].copy(accent2);
      palette[2].copy(accent).lerp(accent2, 0.5).lerp(white, 0.25);
      for (let i = 0; i < count; i++) {
        const b = ball[i];
        tmp.copy(palette[b.hue]).multiplyScalar(b.shade);
        if (b.wK > 0) {
          // in the wind: its line's colour (from the one accent low down to the other up high), whiter where it's fast
          tmp2.copy(palette[0]).lerp(palette[1], b.wRow).lerp(white, b.wL * B.wind.light);
          tmp.lerp(tmp2, b.wK);
        }
        if (i < count - glowN) balls.setColorAt(i, tmp);
        else glowBalls.setColorAt(i - (count - glowN), tmp);
      }
      if (balls.instanceColor) balls.instanceColor.needsUpdate = true;
      if (glowBalls.instanceColor) glowBalls.instanceColor.needsUpdate = true;
      const R = B.ring;
      const h = Math.min(dt, 1 / 30);
      const cK = smooth(coil);
      if (phase === "spiral") spiralT += h;
      placeLeaders(t, h, cK, rigMatrix, trackWidth * R.radius);
      const cohesion = (SC.cohesion + (R.cohesion - SC.cohesion) * cK) * (1 + (B.focus.pull - 1) * focusK);
      const maxSpeed = (SC.speed[1] + (R.speed - SC.speed[1]) * cK) * (1 + (B.focus.speed - 1) * focusK);
      grid.clear();
      for (const p of ball) {
        const key = `${cell(p.x)},${cell(p.y)},${cell(p.z)}`;
        const list = grid.get(key);
        if (list) list.push(p);
        else grid.set(key, [p]);
      }
      const swC = Math.cos(t * SC.swirl);
      const swS = Math.sin(t * SC.swirl);
      const FL = SC.flow;
      const tf = t * FL.speed;
      frameN++;
      const me = rigMatrix ? rigMatrix.elements : null;
      const spR = trackWidth * R.radius;
      // the track's frame, both ways: to keep them off it
      const AV = B.avoid;
      if (rigMatrix && avoid) {
        _inv.copy(rigMatrix).invert();
        _ax.setFromMatrixColumn(rigMatrix, 0).normalize();
        _ay.setFromMatrixColumn(rigMatrix, 1).normalize();
        _az.setFromMatrixColumn(rigMatrix, 2).normalize();
      }
      const ie = rigMatrix && avoid ? _inv.elements : null;
      const hw = trackWidth / 2 + AV.margin;
      const W = B.wind;
      const wk = wind && rigMatrix ? wind.k : 0;
      const rigS = wk > 0 ? Math.hypot(me[0], me[1], me[2]) : 1; // (the car's scale on screen: the wind's balls with it)
      const wEnd = (view.halfW / rigS) * W.edge; // (the track's units)
      const wLen = wEnd * 2;
      const pinch0 = wk > 0 ? Math.max(wEnd * W.pinch.at, wind.car.z * 0.5 + 0.5) : 0; // (never over the car)
      // how high the wind keeps over the car at `z`: its outline, let go of behind it
      const floorAt = (z) => wind.y + W.clear + wind.outline(z) * clamp01(1 - (-z - wind.car.z * 0.5 - 0.4) / 1.5);
      if (wk > 0) {
        windD += W.speed * dt;
        _car.set(0, wind.y + wind.car.y * 0.5, 0).applyMatrix4(rigMatrix);
        rigQ.setFromRotationMatrix(_rot.extractRotation(rigMatrix));
      }
      for (let i = 0; i < count; i++) {
        const p = ball[i];
        // swimming in its school: to its place by the leader, the leader's way, apart from its neighbours
        const Ld = leaders[p.school];
        const tight = 1 - cK * 0.45; // a tighter school in the spiral
        const sox = (p.ox * swC - p.oz * swS) * tight; // its place, turning round the centre
        const soz = (p.ox * swS + p.oz * swC) * tight;
        // the flow: a smooth field over its place, changing in time (the cloud's streams)
        const fx = Math.sin(p.oy * FL.freq + tf) + Math.sin(soz * FL.freq * 1.3 - tf * 0.7) * 0.6;
        const fy = Math.sin(soz * FL.freq + tf * 0.8) + Math.sin(sox * FL.freq * 1.2 + tf * 1.1) * 0.6;
        const fz = Math.sin(sox * FL.freq + tf * 0.9) + Math.sin(p.oy * FL.freq * 1.4 - tf * 0.6) * 0.6;
        const fa = FL.amp * tight;
        let tx = Ld.x + sox + fx * fa;
        let ty = Ld.y + p.oy * tight + fy * fa * 0.7;
        let tz = Ld.z + soz + fz * fa;
        if (cK > 0.001 && rigMatrix) {
          // its own way round the track: behind the stream's head, loosely
          const sT = Math.max(0, spiralT - p.lag); // (none before the stream's start: it never comes toward you)
          const a = sT * R.turn + p.aj;
          const rr = spR * p.rj;
          const lx = Math.cos(a) * rr + (sox + fx * fa) * R.keep;
          const ly = R.lift + Math.sin(a) * rr + (p.oy + fy * fa) * R.keep;
          const lz = R.from + sT * R.forward + (soz + fz * fa) * R.keep;
          const hx = me[0] * lx + me[4] * ly + me[8] * lz + me[12];
          const hy = me[1] * lx + me[5] * ly + me[9] * lz + me[13];
          const hz = me[2] * lx + me[6] * ly + me[10] * lz + me[14];
          tx += (hx - tx) * cK;
          ty += (hy - ty) * cK;
          tz += (hz - tz) * cK;
        }
        const al = SC.align * (1 - cK);
        let ax = (tx - p.x) * cohesion + (Ld.vx - p.ux) * al;
        let ay = (ty - p.y) * cohesion + (Ld.vy - p.uy) * al;
        let az = (tz - p.z) * cohesion + (Ld.vz - p.uz) * al;
        if ((i + frameN) % SC.sepShare !== 0) {
          ax += p.sx;
          ay += p.sy;
          az += p.sz;
        } else {
        let sx = 0;
        let sy = 0;
        let sz = 0;
        const cx = cell(p.x);
        const cy = cell(p.y);
        const cz = cell(p.z);
        for (let gx = -1; gx <= 1; gx++)
          for (let gy = -1; gy <= 1; gy++)
            for (let gz = -1; gz <= 1; gz++) {
              const list = grid.get(`${cx + gx},${cy + gy},${cz + gz}`);
              if (!list) continue;
              for (const q of list) {
                if (q === p) continue;
                const ex = p.x - q.x;
                const ey = p.y - q.y;
                const ez = p.z - q.z;
                const d2 = ex * ex + ey * ey + ez * ez;
                if (d2 > SC.separation * SC.separation || d2 < 1e-8) continue;
                const d = Math.sqrt(d2);
                const k = ((SC.separation - d) / SC.separation) * SC.push / d;
                sx += ex * k;
                sy += ey * k;
                sz += ez * k;
              }
            }
        p.sx = sx;
        p.sy = sy;
        p.sz = sz;
        ax += sx;
        ay += sy;
        az += sz;
        }
        if (ie) {
          // off the track and the car: where it is in the track's frame
          const lx = ie[0] * p.x + ie[4] * p.y + ie[8] * p.z + ie[12];
          const ly = ie[1] * p.x + ie[5] * p.y + ie[9] * p.z + ie[13];
          const lz = ie[2] * p.x + ie[6] * p.y + ie[10] * p.z + ie[14];
          let px = 0;
          let py = 0;
          if (Math.abs(lx) < hw) {
            const dy = ly - trackBump(lz + avoid.distance, avoid.bumps);
            if (Math.abs(dy) < AV.band) {
              const k = 1 - Math.abs(dy) / AV.band;
              py += (dy >= 0 ? 1 : -1) * k * AV.push;
              px += (lx >= 0 ? 1 : -1) * k * AV.edge;
            }
          }
          const cy = ly - avoid.carY;
          const cd = Math.hypot(lx, cy, lz);
          if (cd < AV.car) {
            const k = ((1 - cd / AV.car) * AV.carPush) / Math.max(cd, 1e-3);
            px += lx * k;
            py += cy * k;
            const kz = lz * k;
            ax += _az.x * kz;
            ay += _az.y * kz;
            az += _az.z * kz;
          }
          if (px || py) {
            ax += _ax.x * px + _ay.x * py;
            ay += _ax.y * px + _ay.y * py;
            az += _ax.z * px + _ay.z * py;
          }
        }
        ax += Math.sin(t * 2.1 + p.ph * 5) * SC.jitter;
        ay += Math.cos(t * 1.7 + p.ph * 3) * SC.jitter * 0.6;
        az += Math.sin(t * 1.3 + p.ph * 7) * SC.jitter;
        p.ux += ax * h;
        p.uy += ay * h;
        p.uz += az * h;
        const sp = Math.hypot(p.ux, p.uy, p.uz);
        const lim = Math.min(Math.max(sp, SC.speed[0]), maxSpeed) / Math.max(sp, 1e-6);
        p.ux *= lim;
        p.uy *= lim;
        p.uz *= lim;
        p.x += p.ux * h;
        p.y += p.uy * h;
        p.z += p.uz * h;
        let x = p.x;
        let y = p.y;
        let z = p.z;
        let seen = 1;
        // the wind: along its line, up over the car's outline and down behind it
        const bk = wk > 0 ? smooth(clamp01((wk - p.wLate * W.spread) / (1 - W.spread))) : 0;
        p.wK = bk;
        p.wL = 0;
        if (bk > 0) {
          const u = (((p.wU + (windD * p.wV) / wLen) % 1) + 1) % 1;
          const lz = wEnd - u * wLen;
          const top = W.top * wind.car.y;
          // off its line by its own bit, wandering, its line swaying
          let y0 = p.wRow * top + p.wY + Math.sin(t * (1.1 + p.wLate) + p.ph + lz * 0.8) * W.wander + Math.sin(lz * 0.55 + t * 1.1 + p.wRow * 11) * W.sway;
          y0 = Math.abs(y0);
          const open = 1 - (1 - W.pinch.to) * smooth(clamp01((Math.abs(lz) - pinch0) / (wEnd - pinch0)));
          const yc = W.pinch.y * wind.car.y;
          y0 = yc + (y0 - yc) * open;
          const back = W.wake.from * wind.car.z - lz;
          let ly;
          let lx;
          if (p.wSide) {
            // by its side: round its width, low down
            const SD = W.sides;
            y0 = Math.abs(yc + (p.wRow * SD.high * wind.car.y + p.wY + Math.sin(lz * 0.55 + t * 1.1 + p.wRow * 11) * W.sway * 0.5 - yc) * open);
            const off = p.wOut * SD.out * open + Math.abs(p.wX) * 0.3;
            const aside = clamp01(wind.outline(lz) / (wind.car.y * 0.5)) * (wind.car.x * 0.5 + W.clear) * Math.exp(-off / (SD.ease + wind.car.x));
            ly = y0 + W.clear;
            lx = p.wSide * (off + aside);
            p.wL = clamp01(aside / wind.car.x);
          } else {
          const rise = wind.outline(lz) * Math.exp(-y0 / (W.lift * wind.car.y));
          const squeeze = rise / wind.car.y;
          ly = y0 + rise + W.clear;
          lx = (p.wCol * W.side * wind.car.x * 0.5 + p.wX) * open;
          p.wL = clamp01(squeeze);
          }
          if (back > 0) {
            const low = clamp01(1 - y0 / (wind.car.y * 1.3));
            const a = W.wake.amp * low * clamp01(back / W.wake.grow) * open;
            const q = lz * W.wake.freq + t * W.wake.speed;
            ly += (Math.sin(q + p.wRow * 9 + p.ph * 0.5) + Math.sin(q * 1.9 + p.ph)) * 0.5 * a;
            lx += Math.cos(q * 1.2 + p.wCol * 4 + p.ph) * a;
          }
          x += (me[0] * lx + me[4] * ly + me[8] * lz + me[12] - x) * bk;
          y += (me[1] * lx + me[5] * ly + me[9] * lz + me[13] - y) * bk;
          z += (me[2] * lx + me[6] * ly + me[10] * lz + me[14] - z) * bk;
          seen *= 1 - bk * (1 - smooth(clamp01((wEnd - Math.abs(lz)) / W.fade)));
        }
        seen *= smooth(clamp01((-z - B.near[0]) / (B.near[1] - B.near[0])));
        // the mouse and the blasts push it off its way
        const mx = x + p.dx - mouseW.x;
        const my = y + p.dy - mouseW.y;
        const md = Math.hypot(mx, my);
        if (md < B.mouseRadius) {
          const k = (1 - md / B.mouseRadius) * B.mousePush * h * 6;
          p.vx += (mx / (md + 1e-3)) * k;
          p.vy += (my / (md + 1e-3)) * k;
        }
        p.vx += (-springNow * p.dx - dampNow * p.vx) * h;
        p.vy += (-springNow * p.dy - dampNow * p.vy) * h;
        p.vz += (-springNow * p.dz - dampNow * p.vz) * h;
        p.dx += p.vx * h;
        p.dy += p.vy * h;
        p.dz += p.vz * h;
        const off = 1 - (1 - W.pushed) * bk;
        p.wx = x + p.dx * off;
        p.wy = y + p.dy * off;
        p.wz = z + p.dz * off;
        if (bk > 0 && ie) {
          // never in the car, nor before it on screen (seen from the side): lifted over its outline (on the way into
          // the wind and out of it too)
          const cz = ie[2] * p.wx + ie[6] * p.wy + ie[10] * p.wz + ie[14];
          if (p.wSide) {
            // (those by its sides: out past its width)
            if (Math.abs(cz) < wind.car.z * 0.5 + W.clear) {
              const out = (wind.car.x * 0.5 + W.clear - p.wSide * (ie[0] * p.wx + ie[4] * p.wy + ie[8] * p.wz + ie[12])) * Math.min(1, bk * 5) * p.wSide;
              if (out * p.wSide > 0) {
                p.wx += me[0] * out;
                p.wy += me[1] * out;
                p.wz += me[2] * out;
              }
            }
          } else if (Math.abs(cz) < wind.car.z) {
            const up = (floorAt(cz) - (ie[1] * p.wx + ie[5] * p.wy + ie[9] * p.wz + ie[13])) * Math.min(1, bk * 5);
            if (up > 0) {
              p.wx += me[4] * up;
              p.wy += me[5] * up;
              p.wz += me[6] * up;
            }
          }
        }
        if (bk > 0 && bk < 1) {
          // (the camera's at the origin: where its line through the ball passes the car)
          const f = (p.wx * _car.x + p.wy * _car.y + p.wz * _car.z) / _car.lengthSq();
          if (f > 0.05 && f < 1.02) {
            const d = Math.hypot(p.wx / f - _car.x, p.wy / f - _car.y, p.wz / f - _car.z) / (wind.car.z * rigS);
            const hide = 1 - smooth(clamp01((d - W.cross.in) / (W.cross.out - W.cross.in)));
            seen *= 1 - hide * Math.min(1, 6 * bk * (1 - bk));
          }
        }
        seen *= smooth(clamp01((-p.wz - B.nearFly[0]) / (B.nearFly[1] - B.nearFly[0])));
        o.position.set(p.wx, p.wy, p.wz);
        o.scale.setScalar(p.r * shown * seen * (1 + (R.grow - 1) * cK) * (1 + ((W.size * rigS * (0.67 + (0.66 * (p.r - B.size[0])) / (B.size[1] - B.size[0]))) / p.r - 1) * bk) + 1e-5);
        o.scale.z *= 1 + (W.stretch - 1) * bk;
        o.quaternion.copy(bk > 0 ? rigQ : noQ);
        o.updateMatrix();
        if (i < count - glowN) balls.setMatrixAt(i, o.matrix);
        else glowBalls.setMatrixAt(i - (count - glowN), o.matrix);
      }
      balls.instanceMatrix.needsUpdate = true;
      glowBalls.instanceMatrix.needsUpdate = true;
    },
    setMouse(m) {
      if (m) mouseW.copy(m);
      else mouseW.set(1e6, 0, 0);
    },
    /**
     * A blast at `point` (world): balls within `radius` thrown out from it, and `toward` (units/s at its centre) at
     * the screen (the camera's at the origin), flying past you; if they're gone, it brings them in.
     */
    blast(point, radius, strength, toward = 0, looseTime = B.loose.time) {
      // the harder the more gathered they are (a cloud burst; still scattered from the last, a lighter push)
      const gathered = 1 - smooth(clamp01(looseT / Math.max(looseTime, 1e-3)));
      const k0 = 0.35 + 0.65 * gathered;
      strength *= k0;
      toward *= k0;
      looseT = looseTime;
      if (phase === "away") {
        phase = "free";
        left = rnd(B.free);
      }
      for (const p of ball) {
        const x = p.wx - point.x;
        const y = p.wy - point.y;
        const z = p.wz - point.z;
        const d = Math.hypot(x, y, z);
        if (d > radius) continue;
        const k = (strength * (1 - d / radius)) / (d + 0.3);
        p.vx += x * k;
        p.vy += y * k;
        p.vz += z * k;
        const c = Math.hypot(p.wx, p.wy, p.wz) || 1;
        const t = toward * (1 - d / radius) * (0.6 + 0.8 * Math.random()); // each its own
        p.vx -= (p.wx / c) * t;
        p.vy -= (p.wy / c) * t;
        p.vz -= (p.wz / c) * t;
      }
    },
  };
}
