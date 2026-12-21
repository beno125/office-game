/**
 * The about page's green hand (the office's, out of about-office-props.glb with its walk) chasing the car down the
 * track in the section with `chase` (aboutContent.js): it comes in from far behind, its green flame catching as it
 * does (a burst, then burning), and lunges after the car, never quite reaching it. With the office walk's own
 * additions round it (officeHandWalkFx.js: its smoke trail, the rush of smoke, embers, lightning to the track and
 * their light), scaled up to the page.
 * In the track's frame (aboutTrack.js: the car at its origin facing +Z, the surface y = 0).
 */
import { createOfficeHandWalkFx, OFFICE_HAND_WALK_FX } from "../office-copy/officeHandWalkFx.js";

export const ABOUT_HAND = {
  file: "about/about-office-props.glb",
  length: 3.8, // the hand's length (the car is 3.6)
  turn: 0, // rad about its height: its fingers along the track (+Z)
  env: 0.5, // the room reflections on it (more wash its colour out)
  specular: 0.5, // its shine (the model's is 2: the whole hand pale)
  glow: { color: 0x0f8a2c, intensity: 0.35 }, // a green glow of its own, so it reads in the dark (its colour kept)
  walkSpeed: 1.5, // its walk clip's speed
  enter: 1.6, // s: coming in from far behind
  from: 26, // it starts this far behind the car …
  behind: [3.9, 7], // … and lunges between these (was 4.4–7: now right up to the car, which bolts as it comes)
  lunge: 2.4, // s per lunge
  // outrun by the car (it bolts as the hand reaches it): it falls back this far over `fall` s (out of the frame),
  // stays out `away` s, then catches up again over `back` s
  outrun: { lag: 30, fall: 0.9, away: 1.4, back: 1.8 },
  weave: 0.5, // its sway across the track
  fxScale: 1.7, // the office walk's additions scaled up this much
  fx: { emberBrightness: 2, boltCore: 1.4, boltGlow: 0.5, boltWidth: 0.2, strikeEvery: [1.2, 2.2], smokeBrightness: 0.7, rushBrightness: 0.6, smokeOpacity: 0.05, rushOpacity: 0.04, flashLight: 12, trailLight: 5 },
  flame: { count: 320, radius: 0.32, height: 1.7, speed: [0.7, 1.5], size: 90, ignite: 0.45, light: 22, lightDistance: 9 },
};

function settingsFor(H) {
  const s = JSON.parse(JSON.stringify(OFFICE_HAND_WALK_FX));
  s.embers.brightness = H.fx.emberBrightness;
  s.bolts.core = H.fx.boltCore;
  s.bolts.glow = H.fx.boltGlow;
  s.bolts.width = H.fx.boltWidth;
  s.strike.every = H.fx.strikeEvery;
  s.smoke.brightness = H.fx.smokeBrightness;
  s.rush.brightness = H.fx.rushBrightness;
  s.smoke.opacity = H.fx.smokeOpacity;
  s.rush.opacity = H.fx.rushOpacity;
  s.light.flash = H.fx.flashLight;
  s.light.trail = H.fx.trailLight;
  return s;
}

export function createAboutHand({ THREE, rig, loader, base, H = ABOUT_HAND }) {
  const group = new THREE.Group(); // the hand's place on the track
  group.visible = false;
  rig.add(group);
  let mixer = null;
  let loaded = false;

  loader.load(`${base}${H.file}`, (gltf) => {
    const hand = gltf.scene.getObjectByName("handWalk");
    if (!hand) return;
    hand.traverse((o) => {
      if (o.isSkinnedMesh) o.frustumCulled = false;
      if (o.isMesh && o.material) {
        o.material.envMapIntensity = H.env;
        if (o.material.specularColor) o.material.specularColor.setScalar(H.specular);
        if (o.material.emissive) {
          o.material.emissive.set(H.glow.color);
          o.material.emissiveIntensity = H.glow.intensity;
        }
      }
    });
    const inner = new THREE.Group();
    inner.add(hand);
    hand.position.set(0, 0, 0);
    inner.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner);
    const s = box.getSize(new THREE.Vector3());
    const k = H.length / Math.max(s.x, s.z, 1e-6);
    const c = box.getCenter(new THREE.Vector3());
    inner.scale.setScalar(k);
    inner.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    const turn = new THREE.Group();
    turn.rotation.y = H.turn;
    turn.add(inner);
    group.add(turn);
    if (gltf.animations.length) {
      mixer = new THREE.AnimationMixer(hand);
      const a = mixer.clipAction(gltf.animations[0]);
      a.timeScale = H.walkSpeed;
      a.play();
    }
    loaded = true;
  });

  // ---- its flame: green licks rising off it
  const F = H.flame;
  const seeds = new Float32Array(F.count * 4);
  for (let i = 0; i < F.count; i++) seeds.set([Math.random(), Math.random() * 6.283, Math.sqrt(Math.random()), F.speed[0] + Math.random() * (F.speed[1] - F.speed[0])], i * 4);
  const flameGeo = new THREE.BufferGeometry();
  flameGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(F.count * 3), 3));
  flameGeo.setAttribute("seed", new THREE.BufferAttribute(seeds, 4));
  const flameMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uFade: { value: 0 }, uIgnite: { value: 0 }, uSize: { value: F.size }, uRadius: { value: F.radius }, uHeight: { value: F.height } },
    vertexShader: /* glsl */ `
      attribute vec4 seed;
      uniform float uTime, uFade, uIgnite, uSize, uRadius, uHeight;
      varying float vT;
      void main() {
        float t = fract(seed.x + uTime * seed.w * 0.6);
        vT = t;
        float r = uRadius * seed.z * (1.0 - t * 0.6) * (1.0 + uIgnite * 2.5);
        float a = seed.y + t * 2.0;
        vec3 p = vec3(cos(a) * r, t * uHeight * (0.6 + uFade * 0.4) * (1.0 + uIgnite * 0.8), sin(a) * r);
        p.x += sin(uTime * 3.0 + seed.y * 4.0 + t * 6.0) * 0.08 * t;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_PointSize = uSize * (1.0 - t * 0.7) * (0.6 + seed.z * 0.6) / max(-mv.z, 0.1);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uFade;
      varying float vT;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        float a = smoothstep(1.0, 0.0, d) * (1.0 - vT) * uFade;
        vec3 col = mix(vec3(0.75, 1.0, 0.55), vec3(0.08, 0.85, 0.3), vT);
        gl_FragColor = vec4(col * a * 0.9, a);
      }`,
  });
  const flame = new THREE.Points(flameGeo, flameMat);
  flame.frustumCulled = false;
  flame.position.y = H.length * 0.25;
  group.add(flame);
  const flameLight = new THREE.PointLight(0x3cff66, 0, F.lightDistance, 1.6);
  flameLight.position.y = H.length * 0.4;
  group.add(flameLight);

  // ---- the office walk's additions, in a frame scaled up to the page
  const fxFrame = new THREE.Group();
  fxFrame.scale.setScalar(H.fxScale);
  rig.add(fxFrame);
  const fx = createOfficeHandWalkFx({ THREE, scene: fxFrame, settings: settingsFor(H) });
  const fxCam = { position: new THREE.Vector3() };
  const handLocal = new THREE.Vector3();
  const carLocal = new THREE.Vector3();

  let on = 0; // 0..1 the chase's weight
  let t = 0; // s into the chase
  let wasOn = false;
  let dropT = -1; // s since the car outran it (-1: chasing)

  return {
    /** Each frame: `weight` the chase section's (0..1), `camera`. */
    update(dt, time, weight, camera) {
      on += (weight - on) * (1 - Math.exp(-4 * dt));
      const active = loaded && on > 0.02;
      group.visible = active;
      fxFrame.visible = active; // (its sprites and lights stay out of the other sections)
      if (!active) {
        if (wasOn) fx.update(dt, 0, null, 0, null);
        wasOn = false;
        t = 0;
        dropT = -1;
        flameLight.intensity = 0;
        return;
      }
      if (!wasOn) t = 0;
      wasOn = true;
      t += dt;
      const enter = Math.min(t / H.enter, 1);
      const e = 1 - Math.pow(1 - enter, 3);
      const lunge = 0.5 + 0.5 * Math.sin((t * Math.PI * 2) / H.lunge);
      const behind = H.behind[0] + (H.behind[1] - H.behind[0]) * lunge;
      // outrun: falling back out of the frame, then catching up again
      let lag = 0;
      if (dropT >= 0) {
        const O = H.outrun;
        dropT += dt;
        if (dropT < O.fall) lag = O.lag * (dropT / O.fall) ** 2;
        else if (dropT < O.fall + O.away) lag = O.lag;
        else if (dropT < O.fall + O.away + O.back) lag = O.lag * (1 - (1 - (1 - (dropT - O.fall - O.away) / O.back) ** 3));
        else dropT = -1;
      }
      const z = -(H.from + (behind - H.from) * e) - lag;
      group.position.set(Math.sin(t * 1.3) * H.weave, 0, z);
      group.rotation.y = Math.sin(t * 1.3) * 0.12;
      mixer?.update(dt);

      // the flame catching as it comes in: a burst, then burning
      const ignite = t < H.enter * 0.5 ? 0 : Math.max(0, 1 - (t - H.enter * 0.5) / F.ignite);
      const flameOn = t < H.enter * 0.5 ? 0 : 1;
      flameMat.uniforms.uTime.value = time;
      flameMat.uniforms.uFade.value = flameOn * on;
      flameMat.uniforms.uIgnite.value = ignite * ignite;
      flameLight.intensity = F.light * flameOn * on * (1 + ignite * 1.5 + Math.sin(time * 23) * 0.12);

      // the walk's additions
      handLocal.copy(group.position).divideScalar(H.fxScale);
      carLocal.set(0, 0, 0);
      rig.updateMatrixWorld();
      fxCam.position.copy(camera.position);
      fxFrame.worldToLocal(fxCam.position);
      fx.update(dt, flameOn * on, handLocal, 0, fxCam, carLocal, 1.8 / H.fxScale);
    },
    /** The car bolting from it: it falls back out of the frame, then catches up again. */
    outrun() {
      if (dropT < 0) dropT = 0;
    },
    /** Where it is along the track (its frame), when it's chasing; else null. */
    z: () => (group.visible ? group.position.z : null),
  };
}
