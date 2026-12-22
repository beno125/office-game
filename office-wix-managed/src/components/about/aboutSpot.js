/**
 * The about page's Mister Spot (the kitchen's robot, Mister-spot2.glb): in its section it drops onto the track ahead of
 * the car with a thump, then fires its eyes' red lasers back at it in bursts, sweeping the track round the car (sparks
 * where they strike); the car steps aside from them. In the track's frame (`rig`: the car at its origin facing +Z).
 */
import { trackBump } from "./aboutTrack.js";

export const ABOUT_SPOT = {
  file: "kitchen-scene-optimized/Mister-spot2.glb",
  height: 5, // its height (the car is 3.6 long; was 3)
  gone: 60, // standing beside the track: gone once this far behind the car (the track ends at 75)
  ahead: 6, // this far ahead of the car, facing it …
  side: 0.35, // … off the track's middle (× half its width)
  drop: { from: 10, time: 0.5, bounce: 0.35, settle: 0.6 }, // it lands from this high over this long (s), bouncing this high, settling over this long
  cycle: { first: 0.5, wait: [0.5, 1.1], charge: 0.4, fire: 2.6, cool: 0.3 }, // s: before its first burst, between bursts, its eyes lighting, the lasers on, going off
  sweep: { across: 0.9, along: [-3, 3], speed: 0.55, cross: 1.7 }, // where the beams strike: across the track (× half its width), along it (from the car), how fast they sweep (turns/s), the two beams this far apart (rad)
  // the beams (the about page's own, softer than the kitchen's): a hot core, a glow and a wide halo round it, each
  // fading out to its edges (`soft`: the higher, the softer); radii, brightness; its eye's flare, the dot where it strikes
  beam: { core: 0.025, glow: 0.08, halo: 0.2, coreSoft: 0.8, glowSoft: 1.8, haloSoft: 3.2, coreAmp: 1.6, glowAmp: 0.9, haloAmp: 0.35, flare: 1.4, dot: 1.2, flareAmp: 0.75, dotAmp: 0.85, falloff: 9 }, // (flare 1.8, dot 1.4 on the page's glow, whose bright middle's edge showed as a disc stuck on: now its own, falling off smoothly, exp(-falloff r²))
  sparks: 28, // per beam
  sparkLife: 0.4, // s
  sparkSpeed: [2.5, 7], // units/s
  gravity: 14,
  dodge: { reach: 2.4, keep: 0.6, ease: 6, lean: 0.14 }, // the car steps aside from a beam striking within reach of it (units across), staying this share of the track's half-width from its edge; its ease (1/s), its lean (rad)
  eyeGlow: 4, // its eyes lit (emissive) while the lasers fire
  rubberGlow: 0.35,
  recoil: 0.06, // it rocks back as it fires (rad)
};

export function createAboutSpot({ THREE, rig, loader, base, glowTex, onLand, onFire, H = ABOUT_SPOT }) {
  const group = new THREE.Group(); // its place on the track
  group.visible = false;
  rig.add(group);
  const rock = new THREE.Group(); // its recoil / bounce about its feet
  group.add(rock);
  let eyes = [];
  let eyeMid = []; // each eye's middle (its own frame)
  let eyeMat = null;
  let loaded = false;

  loader.load(`${base}${H.file}`, (gltf) => {
    const root = gltf.scene;
    const matt = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, envMapIntensity: 0.4 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0xff4fa0, roughness: 0.9, metalness: 0 });
    rubber.emissive.copy(rubber.color);
    rubber.emissiveIntensity = H.rubberGlow;
    const black = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.25, metalness: 0.1, envMapIntensity: 1 });
    eyeMat = black.clone();
    eyeMat.emissive.setHex(0xff1a0a);
    eyeMat.emissiveIntensity = 0;
    const mats = {
      bodyMainWhite: matt(0xf3f3f3),
      Text: matt(0xf3f3f3),
      buttonBaseMain: matt(0xf0c000),
      stikerPurple: matt(0x7a4dff),
      buttonMain: new THREE.MeshBasicMaterial({ color: 0xff2a2a }),
      buttonsSmall: matt(0xffffff),
      eyes: black,
      eyesMiddle: black,
      rubber,
      screen: new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.4, metalness: 0.02 }),
    };
    root.traverse((n) => {
      if (!n.isMesh) return;
      if (mats[n.name]) n.material = mats[n.name];
      else if (n.name === "eyeLeft" || n.name === "eyeRight") n.material = eyeMat;
    });
    // (as the kitchen: the eye sockets' covers hidden, the sensors bar gone)
    const covers = root.getObjectByName("Cylinder");
    if (covers) covers.visible = false;
    const sensors = root.getObjectByName("sensors");
    if (sensors && sensors.parent) sensors.parent.remove(sensors);
    eyes = [root.getObjectByName("eyeLeft"), root.getObjectByName("eyeRight")].filter(Boolean);
    eyeMid = eyes.map((e) => {
      if (!e.geometry) return new THREE.Vector3();
      e.geometry.computeBoundingBox();
      return e.geometry.boundingBox.getCenter(new THREE.Vector3());
    });

    // its height H.height, its feet at 0, centred (its face toward its own +Z, as in the kitchen)
    const inner = new THREE.Group();
    inner.add(root);
    inner.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(inner);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const k = H.height / Math.max(size.y, 1e-6);
    root.position.set(-c.x, -box.min.y, -c.z);
    const turn = new THREE.Group();
    turn.scale.setScalar(k);
    turn.add(inner);
    rock.add(turn);
    loaded = true;
  });

  // ---- the lasers (as the kitchen's: a core and a glow along each, a flare at its eye, a dot and sparks where it strikes)
  const beamGeo = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true);
  beamGeo.translate(0, 0.5, 0); // its base at the origin, its length along +Y
  const add = { transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false };
  /** A beam's layer: brightest along its middle (facing you), fading out to its edges. */
  const softBeam = (color, soft) =>
    new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: 0 }, uSoft: { value: soft } },
      vertexShader: `
        varying vec3 vN; varying vec3 vV;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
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
      toneMapped: false,
      side: THREE.DoubleSide,
    });
  /** The flares' and dots' glow: falling off smoothly from its middle (no edge to it). */
  const softTex = (() => {
    const n = 128;
    const c = document.createElement("canvas");
    c.width = c.height = n;
    const g = c.getContext("2d");
    const img = g.createImageData(n, n);
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++) {
        const dx = (x + 0.5) / n - 0.5;
        const dy = (y + 0.5) / n - 0.5;
        const r2 = (dx * dx + dy * dy) * 4; // 0 middle → 1 edge
        const a = Math.max(0, Math.exp(-H.beam.falloff * r2) - Math.exp(-H.beam.falloff)) / (1 - Math.exp(-H.beam.falloff));
        const i = (y * n + x) * 4;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = 255;
        img.data[i + 3] = Math.round(a * 255);
      }
    g.putImageData(img, 0, 0);
    return new THREE.CanvasTexture(c);
  })();
  const beams = [0, 1].map(() => {
    const core = new THREE.Mesh(beamGeo, softBeam(0xffc0b0, H.beam.coreSoft));
    const glow = new THREE.Mesh(beamGeo, softBeam(0xff2010, H.beam.glowSoft));
    const halo = new THREE.Mesh(beamGeo, softBeam(0xff0a04, H.beam.haloSoft));
    const flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xff2a14, ...add }));
    const dot = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xffd0c0, ...add }));
    const pos = new Float32Array(H.sparks * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const sparks = new THREE.Points(geo, new THREE.PointsMaterial({ map: softTex, color: 0xffa070, size: 0.35, ...add }));
    sparks.frustumCulled = false;
    const vel = new Float32Array(H.sparks * 3);
    const age = new Float32Array(H.sparks).map((_, s) => (s / H.sparks) * H.sparkLife);
    for (const o of [core, glow, halo, flare, dot, sparks]) {
      o.visible = false;
      o.renderOrder = 5;
      rig.add(o);
    }
    return { core, glow, halo, flare, dot, sparks, pos, vel, age, eye: new THREE.Vector3(), hit: new THREE.Vector3() };
  });

  const _up = new THREE.Vector3(0, 1, 0);
  const _dir = new THREE.Vector3();
  const _w = new THREE.Vector3();
  let on = 0; // the section's weight (eased)
  let state = "off"; // off, drop, wait, charge, fire, cool
  let stT = 0; // s into the state
  let stLen = 0;
  let landT = -1; // s since it landed
  let at = 0; // where along the track it stands (beside it)
  let fireT = 0; // s of lasers so far (the sweep's clock)
  let laser = 0; // 0..1 the lasers' strength
  let dodgeX = 0;
  let lean = 0;
  let fired = 0; // bursts of lasers since it came in
  const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
  const go = (s, len) => {
    state = s;
    stT = 0;
    stLen = len;
  };

  return {
    /** Where the car is to sit across the track (dodging the beams), and its lean. */
    get dodge() {
      return dodgeX;
    },
    get lean() {
      return lean;
    },
    /** Its bursts of lasers since it came in. */
    get fired() {
      return fired;
    },
    /** Each frame: `weight` its section's (0..1); the track: how far driven, its bumps, its width; the car's x. */
    update(dt, time, weight, { distance, bumps, width, carX, place, farSide = 1, bend = 0, hill = 0, straight = 13 }) {
      on += (weight - on) * (1 - Math.exp(-6 * dt));
      const active = loaded && weight > 0.5;
      if (!active && state !== "off" && on < 0.3) {
        go("off", 0);
        fired = 0;
        landT = -1;
      }
      if (active && state === "off") {
        go("drop", H.drop.time);
        at = distance + (place?.ahead ?? H.ahead); // where along the track it stands (beside it)
      }
      const visible = loaded && state !== "off" && state !== "gone";
      group.visible = visible;
      const halfW = width / 2;
      if (!visible) {
        laser = 0;
        for (const b of beams) for (const o of [b.core, b.glow, b.halo, b.flare, b.dot, b.sparks]) o.visible = false;
        dodgeX += (0 - dodgeX) * (1 - Math.exp(-H.dodge.ease * dt));
        lean += (0 - lean) * (1 - Math.exp(-H.dodge.ease * dt));
        return;
      }

      // its burst cycle
      stT += dt;
      if (stT >= stLen) {
        if (state === "drop") {
          landT = 0;
          onLand?.();
          go("wait", H.cycle.first);
        } else if (state === "wait") go("charge", H.cycle.charge);
        else if (state === "charge") {
          onFire?.();
          go("fire", H.cycle.fire);
        } else if (state === "fire") {
          fired++;
          go("cool", H.cycle.cool);
        }
        else if (state === "cool") go("wait", rnd(H.cycle.wait));
      }
      const charge = state === "charge" ? stT / stLen : state === "fire" ? 1 : state === "cool" ? 1 - stT / stLen : 0;
      const want = state === "fire" ? 1 : state === "cool" ? 1 - stT / stLen : 0;
      laser += (want - laser) * (1 - Math.exp(-(want > laser ? 18 : 10) * dt));
      if (state === "fire") fireT += dt;
      if (eyeMat) eyeMat.emissiveIntensity = H.eyeGlow * charge * (0.85 + 0.15 * Math.sin(time * 40));

      // its place: beside the track as musa (`place.out` past its edge, on its far side), standing where it landed as
      // the car goes by (then left behind), or else on it, keeping its distance from the car; dropping in, then
      // bouncing to rest; turned to the car; rocking back as it fires
      const beside = place?.out !== undefined;
      const z = beside ? at - distance : place?.ahead ?? H.ahead;
      if (beside && z < -H.gone) {
        go("gone", 0);
        return;
      }
      const far = Math.max(Math.abs(z) - straight, 0);
      const x = beside ? farSide * (halfW + place.out) + bend * far * far * 0.006 * Math.sign(z) : (place?.side ?? H.side) * halfW;
      group.rotation.y = Math.atan2(-x, -z); // its face (its +Z) toward the car
      let y = beside ? hill * far * far * 0.003 : trackBump(distance + z, bumps);
      if (state === "drop") y += H.drop.from * (1 - stT / stLen) ** 2;
      else if (landT >= 0 && landT < H.drop.settle) {
        landT += dt;
        y += H.drop.bounce * Math.abs(Math.sin((landT / H.drop.settle) * Math.PI * 2)) * (1 - landT / H.drop.settle);
      }
      group.position.set(x, y, z);
      rock.rotation.x = -H.recoil * laser * (0.7 + 0.3 * Math.sin(time * 31));
      rig.updateMatrixWorld();

      // the beams: from its eyes to where they strike, sweeping across the track round the car
      const S = H.sweep;
      let nearest = null;
      beams.forEach((b, i) => {
        const shown = laser > 0.01 && eyes[i];
        for (const o of [b.core, b.glow, b.halo, b.flare, b.dot]) o.visible = !!shown;
        if (shown) {
          // from the eye itself (its geometry's middle: the mesh's own origin is elsewhere)
          _w.copy(eyeMid[i]);
          eyes[i].localToWorld(_w);
          rig.worldToLocal(b.eye.copy(_w));
          const ph = fireT * S.speed * Math.PI * 2 + i * S.cross;
          const tx = Math.sin(ph) * S.across * halfW;
          const tz = S.along[0] + (S.along[1] - S.along[0]) * (0.5 + 0.5 * Math.sin(ph * 0.63 + i * 2.1));
          b.hit.set(tx, trackBump(distance + tz, bumps) + 0.02, tz);
          _dir.copy(b.hit).sub(b.eye);
          const len = _dir.length();
          _dir.divideScalar(Math.max(len, 1e-6));
          const flick = 0.85 + 0.15 * Math.sin(time * 53 + i * 2);
          const Bm = H.beam;
          for (const [m, r, a] of [[b.core, Bm.core, Bm.coreAmp], [b.glow, Bm.glow, Bm.glowAmp], [b.halo, Bm.halo, Bm.haloAmp]]) {
            m.position.copy(b.eye);
            m.quaternion.setFromUnitVectors(_up, _dir);
            m.scale.set(r * (0.6 + 0.4 * laser), len, r * (0.6 + 0.4 * laser));
            m.material.uniforms.uOpacity.value = a * laser * flick;
          }
          b.flare.position.copy(b.eye);
          b.flare.scale.setScalar(H.beam.flare * (0.8 + 0.4 * laser));
          b.flare.material.opacity = H.beam.flareAmp * laser * flick;
          b.dot.position.copy(b.hit);
          b.dot.scale.setScalar(H.beam.dot * (0.7 + 0.5 * Math.random()));
          b.dot.material.opacity = H.beam.dotAmp * laser;
          if (Math.abs(tz) < 3 && (nearest === null || Math.abs(tx - carX) < Math.abs(nearest - carX))) nearest = tx;
        }
        // its sparks, thrown up from where it strikes (they live out their time once it's off)
        let any = false;
        for (let s = 0; s < H.sparks; s++) {
          const j = s * 3;
          b.age[s] += dt;
          if (b.age[s] >= H.sparkLife) {
            if (!shown) {
              b.pos[j + 1] = -999;
              continue;
            }
            b.age[s] -= H.sparkLife;
            b.pos[j] = b.hit.x;
            b.pos[j + 1] = b.hit.y;
            b.pos[j + 2] = b.hit.z;
            const v = rnd(H.sparkSpeed);
            const a = Math.random() * Math.PI * 2;
            b.vel[j] = Math.cos(a) * v * 0.6;
            b.vel[j + 1] = v * (0.5 + Math.random() * 0.5);
            b.vel[j + 2] = Math.sin(a) * v * 0.6;
          }
          any = true;
          b.vel[j + 1] -= H.gravity * dt;
          b.pos[j] += b.vel[j] * dt;
          b.pos[j + 1] += b.vel[j + 1] * dt;
          b.pos[j + 2] += b.vel[j + 2] * dt;
        }
        b.sparks.visible = any;
        b.sparks.material.opacity = Math.max(laser, 0.5);
        b.sparks.geometry.attributes.position.needsUpdate = true;
      });

      // the car stepping aside from a beam striking near it, leaning into it
      const D = H.dodge;
      let target = 0;
      if (nearest !== null && Math.abs(nearest - carX) < D.reach) {
        const away = Math.sign(carX - nearest) || 1;
        const lim = halfW * (1 - D.keep);
        target = Math.max(-lim, Math.min(lim, nearest + away * D.reach));
        if (Math.abs(target - nearest) < D.reach * 0.6) target = Math.max(-lim, Math.min(lim, nearest - away * D.reach));
      } else target = dodgeX * (1 - Math.min(dt * 0.8, 1));
      const prev = dodgeX;
      dodgeX += (target - dodgeX) * (1 - Math.exp(-D.ease * dt));
      lean += (Math.max(-D.lean, Math.min(D.lean, ((dodgeX - prev) / Math.max(dt, 1e-3)) * 0.06)) - lean) * (1 - Math.exp(-10 * dt));
    },
  };
}
