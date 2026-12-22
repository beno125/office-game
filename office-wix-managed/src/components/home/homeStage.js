import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

/**
 * The entry page's second screen (homeScene.js): the car, so big in the opening, turns out tiny. Seen from behind and
 * above; far off something huge comes gliding by in the dark: Mister Spot (the kitchen's robot), black against the haze.
 * It stops, turns to you, its eyes throb red; it turns back the way it was going, fires its lasers and glides on.
 * World units: the car 3.6 long, at the origin facing +Z; on the screen +X is to the left.
 */
export const HOME_STAGE = {
  spot: {
    file: "kitchen-scene-optimized/Mister-spot2.glb",
    height: 14,
    z: 26,
    from: -30, // in from the right …
    stop: 1, // … to here (`tall`: on phones) …
    stopTall: 8,
    to: 48, // … and off to the left
    first: 1.2, // s before it comes in
    again: 3.5, // s before it comes back
    // s: gliding in, still, turning to you, its eyes throbbing, turning back, its eyes lighting, firing, gliding off
    acts: { in: 3.8, still: 0.4, turn: 1.3, stare: 2.5, back: 1.1, charge: 0.4, fire: 2.4, off: 4 },
    throbs: 3,
    rumble: 0.012, // the camera's tremble as it glides
    jolt: 0.07, // … as it fires
    rim: 0x31477f, // the faintest edge to its black
    rimAmp: 0.5,
  },
  // its lasers: a hot core, a glow and a wide halo, each softer to its edges (as the about page's)
  laser: {
    layers: [
      { r: 0.07, soft: 0.8, amp: 1.7, color: 0xffc0b0 },
      { r: 0.24, soft: 1.8, amp: 0.9, color: 0xff2010 },
      { r: 0.7, soft: 3.2, amp: 0.35, color: 0xff0a04 },
    ],
    ahead: [15, 21], // where they strike: this far ahead of it …
    near: [20, 9], // … sweeping from here (z) toward the car
    apart: 1.6,
    flare: 5, // its eyes' glow (units), and where they strike
    dot: 5.5,
    light: 260, // the red they throw round there
  },
  haze: { x: 15, z: 50, y: 10, size: [110, 46], color: 0x2c3f6e, alpha: 0.7 }, // what it's dark against
  pool: { z: 8.5, size: [9, 15], color: 0xffe2b8, alpha: 0.2 }, // the headlights on the ground
};

const smooth = (t) => t * t * (3 - 2 * t);
const clamp01 = (x) => Math.min(Math.max(x, 0), 1);
const mix = (a, b, k) => a + (b - a) * k;

/** `glowTex`: soft light. `car`: what the pool of light goes with. `camera`: who it turns to. */
export function createHomeStage({ scene, car, camera, glowTex, base }) {
  const S = HOME_STAGE;
  const P = S.spot;
  const L = S.laser;
  const add = { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending };

  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(...S.haze.size),
    new THREE.MeshBasicMaterial({ map: glowTex, color: S.haze.color, transparent: true, opacity: 0, depthWrite: false }),
  );
  haze.position.set(S.haze.x, S.haze.y, S.haze.z);
  haze.rotation.y = Math.PI;
  scene.add(haze);

  // ---- Mister Spot
  const spot = new THREE.Group();
  spot.visible = false;
  scene.add(spot);
  const dark = new THREE.ShaderMaterial({
    uniforms: { uRim: { value: new THREE.Color(P.rim) }, uK: { value: 0 } },
    vertexShader: `
      varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec3 uRim; uniform float uK;
      varying vec3 vN; varying vec3 vV;
      void main() {
        float k = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5);
        gl_FragColor = vec4(uRim * k * uK, 1.0);
      }`,
  });
  const EYE = new THREE.Color(0xff2a14);
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
  let eyes = []; // { mesh, mid }
  let gone = false;
  new GLTFLoader().load(`${base}${P.file}`, (gltf) => {
    if (gone) return;
    const root = gltf.scene;
    // (as the kitchen: the eye sockets' covers and the sensors bar away)
    ["Cylinder", "sensors"].forEach((n) => root.getObjectByName(n)?.removeFromParent());
    root.traverse((n) => {
      if (n.isMesh) n.material = /^eye(Left|Right)$/.test(n.name) ? eyeMat : dark;
    });
    eyes = ["eyeLeft", "eyeRight"]
      .map((n) => root.getObjectByName(n))
      .filter((mesh) => mesh?.geometry)
      .map((mesh) => {
        mesh.geometry.computeBoundingBox();
        return { mesh, mid: mesh.geometry.boundingBox.getCenter(new THREE.Vector3()) };
      });
    const box = new THREE.Box3().setFromObject(root);
    const c = box.getCenter(new THREE.Vector3());
    root.position.set(-c.x, -box.min.y, -c.z);
    const size = new THREE.Group();
    size.scale.setScalar(P.height / (box.max.y - box.min.y));
    size.add(root);
    spot.add(size);
  });

  // ---- its lasers
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 12, 1, true);
  beamGeo.translate(0, 0.5, 0); // from the origin along +Y
  const beams = [0, 1].map(() => {
    const layers = L.layers.map((q) => {
      const m = new THREE.Mesh(
        beamGeo,
        new THREE.ShaderMaterial({
          uniforms: { uColor: { value: new THREE.Color(q.color) }, uOpacity: { value: 0 }, uSoft: { value: q.soft } },
          vertexShader: dark.vertexShader,
          fragmentShader: `
            uniform vec3 uColor; uniform float uOpacity; uniform float uSoft;
            varying vec3 vN; varying vec3 vV;
            void main() {
              float k = pow(abs(dot(normalize(vN), normalize(vV))), uSoft);
              gl_FragColor = vec4(uColor * k * uOpacity, 1.0);
            }`,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        }),
      );
      m.frustumCulled = false;
      return m;
    });
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff2412, ...add }));
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xff5a3c, ...add, depthTest: false })); // (whole, not cut by the ground)
    scene.add(...layers, flare, dot);
    return { layers, flare, dot, eye: new THREE.Vector3(), hit: new THREE.Vector3() };
  });
  const red = new THREE.PointLight(0xff2a14, 0, 0, 1.4);
  scene.add(red);

  const pool = new THREE.Mesh(new THREE.PlaneGeometry(...S.pool.size), new THREE.MeshBasicMaterial({ map: glowTex, color: S.pool.color, ...add }));
  pool.rotation.x = -Math.PI / 2;
  scene.add(pool);

  const UP = new THREE.Vector3(0, 1, 0);
  const _d = new THREE.Vector3();
  const total = Object.values(P.acts).reduce((a, b) => a + b, 0);
  let T = -1; // s since the screen came in
  let time = 0;

  return {
    /** `k`: how much of it there is (0..1); `beam`: the headlights' share; `tall`: a phone. Returns the camera's shake. */
    update({ dt, k, beam, warm, tall }) {
      time += dt;
      const on = k > 0.01 || warm;
      haze.visible = on;
      haze.material.opacity = S.haze.alpha * k;
      pool.material.opacity = S.pool.alpha * beam;
      // (flat on the ground, however the car leans)
      const h = car.rotation.y;
      pool.position.set(car.position.x + Math.sin(h) * S.pool.z, 0.02, car.position.z + Math.cos(h) * S.pool.z);
      pool.rotation.z = h;
      pool.visible = beam > 0.01 || warm;

      // where it is in its act
      if (k < 0.05) T = -1;
      else if (T >= 0 || (k > 0.6 && eyes.length)) T = Math.max(T, 0) + dt;
      if (T > P.first + total + P.again) T = P.first;
      let t = T - P.first;
      const playing = T >= 0 && t >= 0 && t < total;
      const at = {}; // each act's own 0..1
      for (const [name, sec] of Object.entries(P.acts)) {
        at[name] = clamp01(t / sec);
        t -= sec;
      }
      spot.visible = (playing && on) || warm;
      dark.uniforms.uK.value = P.rimAmp * k;

      const stop = tall ? P.stopTall : P.stop;
      const glide = 1 - (1 - at.in) ** 2; // (coming to rest)
      const x = mix(P.from, stop, glide) + (P.to - stop) * at.off ** 2;
      const moving = playing ? (at.in < 1 ? 1 - at.in : at.off) : 0;
      spot.position.set(x, 0, P.z);
      // the way it goes; to you; and back
      const ahead = Math.PI / 2;
      let you = Math.atan2(camera.position.x - x, camera.position.z - P.z) - ahead;
      you = Math.atan2(Math.sin(you), Math.cos(you));
      const turned = smooth(at.turn) * (1 - smooth(at.back));
      spot.rotation.y = ahead + you * turned;
      spot.rotation.z = -0.03 * Math.sin(clamp01(at.in * 1.2 - 0.2) * Math.PI) - 0.03 * at.off; // (leaning as it goes)

      // its eyes: throbbing at you, then lit for good
      const throb = at.stare > 0 && at.stare < 1 ? Math.sin(at.stare * P.throbs * Math.PI) ** 2 : 0;
      const fire = playing && at.charge >= 1 ? smooth(clamp01(at.fire * 12)) * (1 - smooth(clamp01((at.off - 0.55) / 0.25))) : 0;
      const lit = playing ? Math.max(throb, at.charge * (1 - smooth(clamp01((at.off - 0.6) / 0.3)))) * k : 0;
      eyeMat.color.copy(EYE).multiplyScalar(lit * 5);
      const flick = 0.88 + 0.12 * Math.sin(time * 53);
      const power = fire * k * flick;
      spot.updateMatrixWorld();
      // (sweeping toward the car and back)
      const sweep = 0.5 - 0.5 * Math.cos((at.fire * P.acts.fire + at.off * P.acts.off) * 1.5);
      beams.forEach((b, i) => {
        const e = eyes[i];
        b.flare.visible = (!!e && lit > 0.004) || warm;
        const firing = (!!e && power > 0.004) || warm;
        b.dot.visible = firing;
        b.layers.forEach((m) => (m.visible = firing));
        if (!e) return;
        e.mesh.localToWorld(b.eye.copy(e.mid));
        _d.copy(camera.position).sub(b.eye).normalize();
        b.flare.position.copy(b.eye).addScaledVector(_d, 0.8); // (clear of its face)
        b.flare.scale.setScalar(L.flare * (0.6 + 0.5 * lit));
        b.flare.material.opacity = 0.8 * lit;
        if (!firing) return;
        b.hit.set(x + mix(L.ahead[0], L.ahead[1], sweep) + i * 0.8, 0.05, mix(L.near[0], L.near[1], sweep) + (i - 0.5) * L.apart);
        _d.copy(b.hit).sub(b.eye);
        const len = _d.length();
        _d.divideScalar(len);
        b.layers.forEach((m, j) => {
          const q = L.layers[j];
          m.position.copy(b.eye);
          m.quaternion.setFromUnitVectors(UP, _d);
          m.scale.set(q.r, len, q.r);
          m.material.uniforms.uOpacity.value = q.amp * power;
        });
        b.dot.position.copy(b.hit).setY(0.3);
        b.dot.scale.setScalar(L.dot * (0.8 + 0.3 * Math.random()));
        b.dot.material.opacity = 0.85 * power;
      });
      red.position.copy(beams[0].hit).setY(2);
      red.intensity = L.light * power;
      const kick = playing && at.charge >= 1 ? 1 - clamp01(at.fire * 6) : 0;
      return (P.rumble * moving + P.jolt * kick) * k;
    },
    dispose() {
      gone = true;
    },
  };
}
