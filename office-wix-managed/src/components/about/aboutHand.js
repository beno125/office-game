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
  glow: { color: 0x0f8a2c, intensity: 0.35 }, // a glow of its own, so it reads in the dark (its colour kept)
  // its glow, flame and the walk's smoke and bolts in the section's colours (were the office walk's green): its glow
  // the first accent × `glow`, the flame from the second (its tips) into the first, whitened at its base by `white`
  palette: { glow: 0.45, white: 0.45 },
  walkSpeed: 1.5, // its walk clip's speed
  enter: 1.6, // s: coming in from far behind
  from: 26, // it starts this far behind the car …
  // then it tries for the car, `count` times: holding `hold` behind it (swaying in and out by `sway`) for `wait` s,
  // it lunges in `lunge` s to `reach` behind it, pouncing up `pounce`, as the car swerves aside, and falls back in
  // `back` s; the next time it comes on (to `final` behind it), the car bolts (aboutScene.js S.escape)
  // (was a slow lunge in and out between 3.9 and 7 behind it, every 2.4 s, the car bolting the first time)
  // never nearer it than `gap` (centre to centre: their half lengths, 3.8 / 2 + 3.6 / 2, and a little): not into it
  grabs: { count: 1, hold: 6.2, sway: 0.8, wait: [0.7, 1.3], lunge: 0.38, reach: 4, pounce: 0.9, back: 0.75, final: 4.2, finalIn: 0.5, gap: 3.95 }, // (count was 3, reach 1.5 and final 3.4: into the car)
  // outrun by the car (it bolts as the hand reaches it): it falls back this far over `fall` s, out of the frame, and
  // doesn't come back (the car going on to its last stop); again only once the section has gone and come back
  outrun: { lag: 30, fall: 0.9 },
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

  const handMats = [];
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
          handMats.push(o.material);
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
    uniforms: { uTime: { value: 0 }, uFade: { value: 0 }, uIgnite: { value: 0 }, uCol0: { value: new THREE.Color(0.75, 1, 0.55) }, uCol1: { value: new THREE.Color(0.08, 0.85, 0.3) }, uSize: { value: F.size }, uRadius: { value: F.radius }, uHeight: { value: F.height } },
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
      uniform vec3 uCol0, uCol1;
      varying float vT;
      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c) * 2.0;
        float a = smoothstep(1.0, 0.0, d) * (1.0 - vT) * uFade;
        vec3 col = mix(uCol0, uCol1, vT);
        gl_FragColor = vec4(col * a * 0.9, a);
      }`,
  });
  const white = new THREE.Color(1, 1, 1);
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
  const G = H.grabs;
  const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
  const smooth = (x) => x * x * (3 - 2 * x);
  // its tries: { phase: wait / lunge / back / final, t: s into it, len: s it lasts, n: tries made, side: the car's way out }
  const grab = { phase: "wait", t: 0, len: 1, n: 0, side: 1, k: 0, behind: G.hold, from: G.hold, lift: 0 };
  function resetGrabs() {
    Object.assign(grab, { phase: "wait", t: 0, len: H.enter + rnd(G.wait), n: 0, side: Math.random() < 0.5 ? 1 : -1, k: 0, behind: G.hold, from: G.hold, lift: 0 });
  }
  function stepGrabs(dt, time) {
    grab.t += dt;
    const u = Math.min(grab.t / grab.len, 1);
    const hold = G.hold + Math.sin(time * 2.1) * G.sway;
    if (grab.phase === "wait") {
      grab.behind += (hold - grab.behind) * (1 - Math.exp(-4 * dt));
      grab.k = 0;
      grab.lift = 0;
      if (u >= 1) {
        grab.from = grab.behind;
        grab.phase = grab.n < G.count ? "lunge" : "final";
        grab.t = 0;
        grab.len = grab.phase === "lunge" ? G.lunge : G.finalIn;
      }
    } else if (grab.phase === "lunge") {
      const e = 1 - (1 - u) ** 3; // fast, then reaching
      grab.behind = grab.from + (G.reach - grab.from) * e;
      grab.k = e;
      grab.lift = Math.sin(Math.PI * u) * G.pounce;
      if (u >= 1) {
        grab.phase = "back";
        grab.t = 0;
        grab.len = G.back;
        grab.from = grab.behind;
      }
    } else if (grab.phase === "back") {
      const e = smooth(u);
      grab.behind = grab.from + (hold - grab.from) * e;
      grab.k = 1 - e;
      grab.lift = 0;
      if (u >= 1) {
        grab.n++;
        grab.side = -grab.side; // (the car the other way next time)
        grab.phase = "wait";
        grab.t = 0;
        grab.len = rnd(G.wait);
      }
    } else {
      // the last: on at the car, which bolts
      const e = 1 - (1 - u) ** 2;
      grab.behind = grab.from + (G.final - grab.from) * e;
      grab.k = 0;
      grab.lift = 0;
    }
  }

  return {
    /** Each frame: `weight` the chase section's (0..1), `camera`. */
    update(dt, time, weight, camera, accent = null, accent2 = accent) {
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
        resetGrabs();
        return;
      }
      if (!wasOn) {
        t = 0;
        resetGrabs();
      }
      wasOn = true;
      if (accent) {
        const P = H.palette;
        for (const m of handMats) m.emissive.copy(accent).multiplyScalar(P.glow);
        flameMat.uniforms.uCol0.value.copy(accent2).lerp(white, P.white);
        flameMat.uniforms.uCol1.value.copy(accent);
        flameLight.color.copy(accent);
        fx.tint(accent, accent2);
      }
      t += dt;
      const enter = Math.min(t / H.enter, 1);
      const e = 1 - Math.pow(1 - enter, 3);
      if (dropT < 0) stepGrabs(dt, time);
      const behind = Math.max(grab.behind, G.gap);
      // outrun: falling back out of the frame, then catching up again
      let lag = 0;
      if (dropT >= 0) {
        const O = H.outrun;
        dropT += dt;
        lag = dropT < O.fall ? O.lag * (dropT / O.fall) ** 2 : O.lag;
      }
      const z = -(H.from + (behind - H.from) * e) - lag;
      // (lunging: straight at where the car was, up in a pounce, tipped forward)
      const free = 1 - grab.k;
      group.position.set(Math.sin(t * 1.3) * H.weave * free, grab.lift, z);
      group.rotation.y = Math.sin(t * 1.3) * 0.12 * free;
      group.rotation.x = grab.k * 0.25;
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
    /** Its try at the car now: k 0..1 (lunging in → reached → falling back), the car's way out (±1). */
    grab: () => ({ k: group.visible && dropT < 0 ? grab.k : 0, side: grab.side }),
    /** Whether it's on its last go at the car (which bolts). */
    final: () => group.visible && grab.phase === "final",
    /** Where it is along the track (its frame), when it's chasing; else null. */
    z: () => (group.visible ? group.position.z : null),
  };
}
