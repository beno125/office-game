import * as THREE from "three";

/**
 * The entry page's second screen (homeScene.js): the car, so big in the opening, turns out tiny. Seen from behind and
 * above, its headlights find the middle of a pencil lying in the dark; far off something huge walks by.
 * World units: the car 3.6 long, at the origin facing +Z.
 */
export const HOME_STAGE = {
  pencil: { z: 9.5, x: -1.5, yaw: 0.16, radius: 1.25, length: 21 },
  walker: { z: 30, from: 24, step: 7, steps: 7, stepSec: 0.95, lift: 3, every: 11, first: 2.2, shake: 0.12 }, // two legs, right to left
  haze: { z: 48, y: 9, size: [95, 34], color: 0x2c3f6e, alpha: 0.5 }, // what they're dark against
  pool: { z: 8.5, size: [9, 15], color: 0xffe2b8, alpha: 0.2 }, // the headlights on the ground
};

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);

/** `glowTex`: soft light. `car`: what the pool of light goes with. */
export function createHomeStage({ scene, car, glowTex, envTex }) {
  const S = HOME_STAGE;
  const mats = []; // { m, c }: out of the dark and back
  const mat = (color, roughness, metalness = 0) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, envMap: envTex, envMapIntensity: 0 });
    mats.push({ m, c: new THREE.Color(color) });
    return m;
  };

  const P = S.pencil;
  const pencil = new THREE.Group();
  const part = (geo, m, z) => {
    geo.rotateX(Math.PI / 2);
    const q = new THREE.Mesh(geo, m);
    q.position.z = z;
    pencil.add(q);
  };
  const body = mat(0xd08a10, 0.42);
  body.flatShading = true;
  part(new THREE.CylinderGeometry(P.radius, P.radius, P.length, 6), body, 0);
  part(new THREE.CylinderGeometry(0.32, P.radius * 0.94, 2.9, 32), mat(0xb98d62, 0.85), P.length / 2 + 1.45);
  part(new THREE.ConeGeometry(0.32, 0.85, 24), mat(0x17171b, 0.4), P.length / 2 + 3.32);
  part(new THREE.CylinderGeometry(P.radius * 1.03, P.radius * 1.03, 1.9, 32), mat(0x9fa3aa, 0.3, 0.9), -P.length / 2 - 0.95);
  part(new THREE.CylinderGeometry(P.radius * 0.96, P.radius * 0.96, 1.6, 32), mat(0xa84a58, 0.9), -P.length / 2 - 2.7);
  pencil.position.set(P.x, P.radius * 0.87, P.z);
  pencil.rotation.y = Math.PI / 2 + P.yaw;
  pencil.rotation.order = "YXZ";
  scene.add(pencil);

  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(...S.haze.size),
    new THREE.MeshBasicMaterial({ map: glowTex, color: S.haze.color, transparent: true, opacity: 0, depthWrite: false }),
  );
  haze.position.set(0, S.haze.y, S.haze.z);
  haze.rotation.y = Math.PI;
  scene.add(haze);

  const W = S.walker;
  const black = new THREE.MeshBasicMaterial({ color: 0x000000 });
  const legs = [0, 1].map((i) => {
    const g = new THREE.Group();
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 1.7, 40, 28), black);
    leg.position.y = 21;
    const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 18), black);
    foot.scale.set(3.6, 1.7, 2.4);
    foot.position.set(-1, 0.9, 0);
    g.add(leg, foot);
    g.position.z = W.z + i * 3.5;
    scene.add(g);
    return g;
  });

  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(...S.pool.size),
    new THREE.MeshBasicMaterial({ map: glowTex, color: S.pool.color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }),
  );
  pool.rotation.x = -Math.PI / 2;
  scene.add(pool);

  let walkT = -1;
  let last = 0;

  return {
    /** `k`: how much of it there is (0..1); `beam`: the headlights' share; returns how hard a foot has just come down. */
    update({ dt, k, beam, warm }) {
      const on = k > 0.01 || warm;
      pencil.visible = haze.visible = on;
      for (const q of mats) {
        q.m.color.copy(q.c).multiplyScalar(k);
        q.m.envMapIntensity = 0.07 * k;
      }
      haze.material.opacity = S.haze.alpha * k;
      pool.material.opacity = S.pool.alpha * beam;
      // (flat on the ground, however the car leans)
      const h = car.rotation.y;
      pool.position.set(car.position.x + Math.sin(h) * S.pool.z, 0.02, car.position.z + Math.cos(h) * S.pool.z);
      pool.rotation.z = h;
      pool.visible = beam > 0.01 || warm;
      walkT = k > 0.6 ? (walkT < 0 ? 0 : walkT + dt) : k < 0.05 ? -1 : walkT + dt;
      const w = ((walkT % W.every) - W.first) / W.stepSec; // steps
      const walking = walkT >= 0 && w > 0 && w < W.steps;
      let hit = 0;
      legs.forEach((g, i) => {
        g.visible = (walking && on) || warm;
        if (!walking) return;
        const own = (w - i) / 2; // one foot down while the other goes past it
        const n = Math.floor(own);
        const s = clamp01((own - n) * 2);
        g.position.x = W.from - (n * 2 + i + smooth(s) * 2) * W.step;
        g.position.y = Math.sin(s * Math.PI) * W.lift;
      });
      if (walking) {
        const n = Math.floor(w);
        if (n !== last && n > 0) hit = W.shake * k;
        last = n;
      }
      return hit;
    },
  };
}
