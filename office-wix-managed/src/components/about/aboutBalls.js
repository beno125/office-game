/**
 * The about page's balls (Lusion-like shaded spheres, a few glowing): not there all the time but now and then.
 * They come in a cycle: gone for a while; then they appear (growing in) and swim over the screen in schools, like
 * fish (each school following its leader's wandering way: its fish keep together, swim its way and keep apart from
 * each other); now and then they gather into a spiral round the track, streaming along it as they turn round it; then they
 * scatter and fade away again. Pushed by the mouse and thrown by the rockets' blasts (a blast brings them in).
 * World units: their free flight is in a box round the text's plane; the spiral in the track's frame
 * (aboutTrack.js: the car at its origin facing +Z, the surface y = 0), turned into the world each frame.
 */
export const ABOUT_BALLS = {
  count: 360, // (half on small screens)
  glowing: 14,
  size: [0.012, 0.085],
  away: [5, 9], // s gone between two appearances
  free: [4, 7], // s swimming in schools
  spiral: [6, 9], // s in the spiral …
  spiralChance: 0.6, // … after their free flight, this often (else they go)
  grow: 1.2, // s to appear / disappear
  gather: 1.6, // s to gather into the spiral / scatter out of it
  box: { x: 1.25, y: 1.2, front: 4, back: 7 }, // their free flight: × the screen's half width / height at the text's plane, units in front / behind it
  school: {
    count: 3, // schools
    leaderSpeed: [0.18, 0.32], // their leaders' wandering (rad/s along their paths)
    cohesion: 1.6, // 1/s²: a fish pulled to its place by the leader …
    spread: 1.5, // … within this far of it (its place in the school, units)
    align: 1.8, // 1/s: it swims the leader's way
    separation: 0.32, // units: fish keep this far apart …
    push: 9, // … this hard (units/s²)
    speed: [0.8, 4.2], // its speed (units/s), kept within
    jitter: 1.2, // units/s²: each fish's own wiggle
  },
  ring: { radius: 0.62, wobble: 0.08, lift: 1.1, turn: 1.1, flow: 5, length: 30, coils: 3.5, strands: 2, grow: 2.2, tube: 0.1 }, // the spiral: radius × the track's width, its waves, its centre over the track, rad/s, units/s along it, its length, turns over its length, strands, the balls bigger in it ×, their scatter round its line (units)
  near: [4, 10], // world units from the camera: hidden closer than the first, whole from the second
  spring: 3,
  damping: 1.8,
  mouseRadius: 1.8,
  mousePush: 6,
  tint: 0.1,
};

const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

export function createAboutBalls(THREE, scene, B = ABOUT_BALLS) {
  const count = window.innerWidth < 760 ? Math.round(B.count / 2) : B.count;
  const glowN = Math.min(B.glowing, count);
  const geo = new THREE.IcosahedronGeometry(1, 2);
  const mat = new THREE.MeshStandardMaterial({ color: 0x9a9ea8, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.35 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const balls = new THREE.InstancedMesh(geo, mat, count - glowN);
  const glowBalls = new THREE.InstancedMesh(geo, glowMat, glowN);
  balls.frustumCulled = glowBalls.frustumCulled = false;
  scene.add(balls, glowBalls);

  const ball = Array.from({ length: count }, (_, i) => {
    const glow = i >= count - glowN;
    return {
      r: B.size[0] + Math.pow(Math.random(), glow ? 1.2 : 3) * (B.size[1] - B.size[0]),
      x: 0, y: 0, z: 0, // its free flight (world)
      school: i % B.school.count,
      ox: (Math.random() * 2 - 1) * B.school.spread, // its place in the school
      oy: (Math.random() * 2 - 1) * B.school.spread * 0.55,
      oz: (Math.random() * 2 - 1) * B.school.spread * 0.8,
      ux: 0, uy: 0, uz: 0, // its swimming velocity
      s: Math.floor(i / 2) / Math.ceil(count / 2) + Math.random() * 0.002, // its place along the spiral (0..1): strung evenly along its strand
      ph: Math.random() * Math.PI * 2,
      wx: 0, wy: 0, wz: 0, // where it is (world), for the blasts
      dx: 0, dy: 0, dz: 0, vx: 0, vy: 0, vz: 0, // pushed off it (mouse, blasts), springing back
    };
  });

  // the cycle
  let phase = "away";
  let left = 2.5; // s left in this phase (the first ones come soon)
  let shown = 0; // 0..1 their size
  let coil = 0; // 0..1 gathered into the spiral
  let turnAngle = 0;
  let flow = 0;
  const box = { x: 1, y: 1, z0: -20, z1: -10 };
  const mouseW = new THREE.Vector3(1e6, 0, 0);
  const o = new THREE.Object3D();
  const v = new THREE.Vector3();
  const tmp = new THREE.Color();
  let wasHidden = true;

  // the schools' leaders: each wandering its own smooth way over the screen
  const SC = B.school;
  const leaders = Array.from({ length: SC.count }, () => ({
    f: [rnd(SC.leaderSpeed), rnd(SC.leaderSpeed), rnd(SC.leaderSpeed) * 0.7],
    ph: [Math.random() * 6.3, Math.random() * 6.3, Math.random() * 6.3],
    x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0,
  }));
  function placeLeaders(t, dt) {
    const zm = (box.z0 + box.z1) / 2;
    const zh = (box.z1 - box.z0) / 2;
    for (const L of leaders) {
      const x = Math.sin(t * L.f[0] + L.ph[0]) * box.x * 0.75 + Math.sin(t * L.f[1] * 2.3 + L.ph[2]) * box.x * 0.15;
      const y = Math.sin(t * L.f[1] + L.ph[1]) * box.y * 0.6;
      const z = zm + Math.sin(t * L.f[2] + L.ph[2]) * zh * 0.7;
      if (dt > 0) {
        L.vx = (x - L.x) / dt;
        L.vy = (y - L.y) / dt;
        L.vz = (z - L.z) / dt;
      }
      L.x = x;
      L.y = y;
      L.z = z;
    }
  }
  // the fish near each other (a grid of cells the size of their spacing)
  const grid = new Map();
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
    } else if (phase === "spiral") {
      phase = "free";
      left = rnd(B.free) * 0.6;
      // out of the spiral: their free flight goes on from where they are
      for (const p of ball) {
        p.x = p.wx;
        p.y = p.wy;
        p.z = p.wz;
      }
    } else {
      phase = "away";
      left = rnd(B.away);
    }
  }

  return {
    /** `view`: { halfW, halfH, D } (the text's plane); `rigMatrix`: the track frame's world matrix. */
    update({ dt, t, accent, view, rigMatrix, trackWidth }) {
      box.x = view.halfW * B.box.x;
      box.y = view.halfH * B.box.y;
      box.z0 = -view.D - B.box.back;
      box.z1 = -view.D + B.box.front;
      left -= dt;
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

      mat.color.setRGB(0.4, 0.41, 0.44).lerp(accent, B.tint);
      glowMat.color.copy(tmp.setRGB(1.2, 1.2, 1.25).lerp(accent, 0.25));
      const R = B.ring;
      turnAngle += dt * R.turn;
      flow += dt * R.flow;
      const radius = trackWidth * R.radius;
      const h = Math.min(dt, 1 / 30);
      const cK = smooth(coil);
      placeLeaders(t, h);
      grid.clear();
      for (const p of ball) {
        const key = `${cell(p.x)},${cell(p.y)},${cell(p.z)}`;
        const list = grid.get(key);
        if (list) list.push(p);
        else grid.set(key, [p]);
      }
      for (let i = 0; i < count; i++) {
        const p = ball[i];
        // swimming in its school: to its place by the leader, the leader's way, apart from its neighbours
        const Ld = leaders[p.school];
        let ax = (Ld.x + p.ox - p.x) * SC.cohesion + (Ld.vx - p.ux) * SC.align;
        let ay = (Ld.y + p.oy - p.y) * SC.cohesion + (Ld.vy - p.uy) * SC.align;
        let az = (Ld.z + p.oz - p.z) * SC.cohesion + (Ld.vz - p.uz) * SC.align;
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
                ax += ex * k;
                ay += ey * k;
                az += ez * k;
              }
            }
        ax += Math.sin(t * 2.1 + p.ph * 5) * SC.jitter;
        ay += Math.cos(t * 1.7 + p.ph * 3) * SC.jitter * 0.6;
        az += Math.sin(t * 1.3 + p.ph * 7) * SC.jitter;
        p.ux += ax * h;
        p.uy += ay * h;
        p.uz += az * h;
        const sp = Math.hypot(p.ux, p.uy, p.uz);
        const lim = Math.min(Math.max(sp, SC.speed[0]), SC.speed[1]) / Math.max(sp, 1e-6);
        p.ux *= lim;
        p.uy *= lim;
        p.uz *= lim;
        p.x += p.ux * h;
        p.y += p.uy * h;
        p.z += p.uz * h;
        let x = p.x;
        let y = p.y;
        let z = p.z;
        // the spiral round the track, streaming along it
        let seen = 1;
        if (cK > 0.001) {
          const s = (((p.s + flow / R.length) % 1) + 1) % 1;
          const zl = (s - 0.5) * R.length;
          const a = s * R.coils * Math.PI * 2 + turnAngle + ((i % R.strands) / R.strands) * Math.PI * 2;
          const rr = radius * (1 + Math.sin(p.ph * 3 + t * 0.8) * R.wobble) + (p.ox / B.school.spread) * R.tube;
          v.set(Math.cos(a) * rr, R.lift + Math.sin(a) * rr + (p.oy / B.school.spread) * R.tube, zl + (p.oz / B.school.spread) * R.tube).applyMatrix4(rigMatrix);
          x += (v.x - x) * cK;
          y += (v.y - y) * cK;
          z += (v.z - z) * cK;
          // gone toward its ends (it doesn't start or stop sharp)
          seen = 1 - cK + cK * Math.sin(s * Math.PI);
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
        p.vx += (-B.spring * p.dx - B.damping * p.vx) * h;
        p.vy += (-B.spring * p.dy - B.damping * p.vy) * h;
        p.vz += (-B.spring * p.dz - B.damping * p.vz) * h;
        p.dx += p.vx * h;
        p.dy += p.vy * h;
        p.dz += p.vz * h;
        p.wx = x + p.dx;
        p.wy = y + p.dy;
        p.wz = z + p.dz;
        o.position.set(p.wx, p.wy, p.wz);
        o.scale.setScalar(p.r * shown * seen * (1 + (R.grow - 1) * cK) + 1e-5);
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
    /** A blast at `point` (world): balls within `radius` thrown out from it; if they're gone, it brings them in. */
    blast(point, radius, strength) {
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
      }
    },
  };
}
