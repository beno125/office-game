/**
 * The about page's worlds section sets (aboutContent.js ABOUT_WORLDS), each growing in while its world is on screen:
 *   office   the green hand (its own walk animation) walking round the car, the rubber duck and musa
 *            (about-office-props.glb: copied out of office-scene1.glb, the hand's textures at 1k)
 *   kitchen  a tiled floor and the kitchen's cup pyramid (about-kitchen-cup.glb: the kitchen's cup, its sleeve
 *            print redrawn as in the kitchen), 5 layers, real physics (cannon-es): the car drives through it as the
 *            kitchen comes on screen (again each time you scroll back to it)
 *   meeting  target pads ahead of the car for its rockets (fired in aboutScene.js)
 * Lengths in world units (the car 4 long, facing +Z, its wheels on y = 0).
 */
import * as CANNON from "cannon-es";

export const ABOUT_WORLD_PROPS = {
  propsFile: "about/about-office-props.glb",
  musaMap: "office-scene-optimized/musa-color-2k.jpg",
  cupFile: "about/about-kitchen-cup.glb",
  propEnv: 0.35, // the room reflections on the props (the hand's strong specular read white)
  // placed behind the car as the office shot sees it (its camera at az 35°): angles round the car like the shots' az
  hand: { length: 3.6, radius: 5.6, arc: [150, 235], period: 14, turn: 4, animRate: 1 }, // size, its walk to and fro on an arc (deg), s per round trip, 1/s turning
  duck: { height: 1.5, az: 178, r: 4.6, yaw: 0.9 },
  musa: { height: 3.4, az: 242, r: 6.6, yaw: 1.2 },
  duckColors: { body: 0xf7d308, beak: 0xe0600f },
  tiles: { radius: 10, cell: 1.2, colors: ["#eae3d6", "#2c2a33"] },
  pyramid: { layers: 5, cupHeight: 0.62, gap: 0.004, z: 3.2 },
  physics: { gravity: 32, cupMass: 0.25, friction: 0.35, restitution: 0.15, step: 1 / 90 },
  crash: { delay: 0.45, from: -9, to: 6.5, sec: 1.7 }, // the car's run: s before it goes, start / end z, s it takes
  targets: [
    [-3.6, 7.5],
    [3.8, 8.5],
    [0.4, 11],
  ], // [x, z] ahead of the car
};

const smooth = (t) => t * t * (3 - 2 * t);
const pop = (w) => {
  if (w <= 0) return 1e-4;
  const t = Math.min(w, 1);
  return 1 + 2.2 * Math.pow(t - 1, 3) + 1.2 * Math.pow(t - 1, 2);
};

/** The kitchen's cup sleeve (kitchenSceneModule.js drawCupSleeveCanvas, the same drawing). */
function drawCupSleeveCanvas() {
  const W = 2048;
  const H = 896;
  const cv = document.createElement("canvas");
  cv.width = W;
  cv.height = H;
  const ctx = cv.getContext("2d");
  const BEIGE = "#cdbf9f";
  const BLUE = "#2b4a96";
  const RED = "#e3304e";
  const PINK = "#ef8aa6";
  const INK = "#2a1a20";
  const yb = Math.round(H * 0.47);
  ctx.fillStyle = BEIGE;
  ctx.fillRect(0, 0, W, yb);
  ctx.fillStyle = BLUE;
  const cell = W / 8;
  const ry = (yb / 2) * 0.96;
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.ellipse((i + 1) * cell, yb / 2, cell * 0.985, ry, 0, Math.PI / 2, Math.PI * 1.5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = RED;
  ctx.fillRect(0, yb, W, H - yb);
  const ax = W * 0.5;
  ctx.fillStyle = PINK;
  ctx.beginPath();
  ctx.moveTo(ax, yb);
  ctx.lineTo(ax + W * 0.31, H);
  ctx.lineTo(ax - W * 0.31, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.textBaseline = "middle";
  const logoY = yb + (H - yb) * 0.6;
  const logoSize = Math.round((H - yb) * 0.2);
  ctx.font = `900 ${logoSize}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  const wWix = ctx.measureText("WiX").width;
  ctx.font = `500 ${logoSize}px "Helvetica Neue", Arial, sans-serif`;
  const wCafe = ctx.measureText("CAFE").width;
  const x0 = ax - (wWix + wCafe) / 2;
  ctx.textAlign = "left";
  ctx.font = `900 ${logoSize}px "Arial Black", "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText("WiX", x0, logoY);
  ctx.font = `500 ${logoSize}px "Helvetica Neue", Arial, sans-serif`;
  ctx.fillText("CAFE", x0 + wWix, logoY);
  ctx.textAlign = "center";
  ctx.font = `400 ${Math.round((H - yb) * 0.1)}px "Helvetica Neue", Arial, sans-serif`;
  const tagY = yb + (H - yb) * 0.22;
  ctx.fillText("Freshly roasted coffee", W * 0.19, tagY);
  ctx.fillText("Freshly roasted coffee", W * 0.81, tagY);
  return cv;
}

/** A prop at `az` degrees round the car (as the shots' az: 0 in front of it, +Z) and `r` out, turned `yaw`. */
function placeAt(holder, { az, r, yaw }) {
  const a = (az * Math.PI) / 180;
  holder.position.set(Math.sin(a) * r, 0, Math.cos(a) * r);
  holder.rotation.y = yaw;
}

/** `node` (with its subtree) under a new holder: centred on x / z, standing on y = 0, scaled so `measure` is `size`. */
function standOnFloor(THREE, node, size, measure = "y") {
  const holder = new THREE.Group();
  const inner = new THREE.Group();
  holder.add(inner);
  inner.add(node);
  inner.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(inner);
  const s = box.getSize(new THREE.Vector3());
  const k = size / Math.max(measure === "y" ? s.y : Math.max(s.x, s.z), 1e-6);
  inner.scale.setScalar(k);
  const c = box.getCenter(new THREE.Vector3());
  inner.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  return holder;
}

export function createAboutWorldProps({ THREE, scene, loader, renderer, base }) {
  const P = ABOUT_WORLD_PROPS;
  const sets = { office: new THREE.Group(), kitchen: new THREE.Group(), meeting: new THREE.Group() };
  Object.values(sets).forEach((g) => {
    g.visible = false;
    scene.add(g);
  });
  const weights = { office: 0, kitchen: 0, meeting: 0 };
  let mixer = null;
  let hand = null;
  const officeProps = [];

  // ---- office: hand, duck, musa
  loader.load(`${base}${P.propsFile}`, (gltf) => {
    const root = gltf.scene;
    const get = (n) => root.getObjectByName(n);
    const duckBody = get("duckBody");
    const duckBeak = get("duckMakor");
    const handWalk = get("handWalk");
    const musa = get("musa001") || get("musa.001"); // (the loader drops the dot)
    if (duckBody && duckBeak) {
      duckBody.material = new THREE.MeshStandardMaterial({ color: P.duckColors.body, roughness: 0.95, metalness: 0, envMapIntensity: P.propEnv });
      duckBeak.material = new THREE.MeshStandardMaterial({ color: P.duckColors.beak, roughness: 0.95, metalness: 0, envMapIntensity: P.propEnv });
      const duck = new THREE.Group();
      duck.add(duckBody, duckBeak);
      const holder = standOnFloor(THREE, duck, P.duck.height);
      placeAt(holder, P.duck);
      holder.rotation.y = P.duck.yaw;
      sets.office.add(holder);
      officeProps.push(holder);
    }
    if (musa) {
      const tex = new THREE.TextureLoader().load(`${base}${P.musaMap}`);
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      musa.traverse((o) => {
        if (o.isMesh && o.material) {
          o.material.map = tex;
          o.material.vertexColors = false;
          o.material.envMapIntensity = P.propEnv;
          if (o.material.emissive) o.material.emissive.setRGB(0, 0, 0);
          o.material.needsUpdate = true;
        }
      });
      const holder = standOnFloor(THREE, musa, P.musa.height);
      placeAt(holder, P.musa);
      holder.rotation.y = P.musa.yaw;
      sets.office.add(holder);
      officeProps.push(holder);
    }
    if (handWalk) {
      handWalk.traverse((o) => {
        if (o.isSkinnedMesh) o.frustumCulled = false;
        if (o.isMesh && o.material) o.material.envMapIntensity = P.propEnv;
      });
      const holder = standOnFloor(THREE, handWalk, P.hand.length, "xz");
      sets.office.add(holder);
      hand = holder;
      if (gltf.animations.length) {
        mixer = new THREE.AnimationMixer(handWalk);
        mixer.clipAction(gltf.animations[0]).setEffectiveTimeScale(P.hand.animRate).play();
      }
    }
  });

  // ---- kitchen: tiles and the cup pyramid
  const tileTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) {
        g.fillStyle = P.tiles.colors[(x + y) % 2];
        g.fillRect(x * 128, y * 128, 128, 128);
      }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.setScalar((P.tiles.radius * 2) / (P.tiles.cell * 2));
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    return t;
  })();
  const tileMat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.35, metalness: 0, transparent: true, opacity: 0 });
  tileMat.onBeforeCompile = (sh) => {
    // fade out to the edge of the disc (its own varying: the disc's local x / y over its radius)
    sh.uniforms.uDiscR = { value: P.tiles.radius };
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uDiscR;\nvarying vec2 vDisc;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDisc = position.xy / uDiscR;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vDisc;")
      .replace("#include <dithering_fragment>", "#include <dithering_fragment>\n gl_FragColor.a *= 1.0 - smoothstep(0.62, 1.0, length(vDisc));");
  };
  const tiles = new THREE.Mesh(new THREE.CircleGeometry(P.tiles.radius, 64), tileMat);
  tiles.rotation.x = -Math.PI / 2;
  tiles.position.y = 0.006;
  sets.kitchen.add(tiles);

  const pyramid = new THREE.Group();
  pyramid.position.z = P.pyramid.z;
  sets.kitchen.add(pyramid);
  const cups = []; // { mesh, body, rest: Vec3 }
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -P.physics.gravity, 0) });
  world.allowSleep = true;
  world.solver.iterations = 12;
  const mat = new CANNON.Material("about");
  world.defaultContactMaterial.friction = P.physics.friction;
  world.defaultContactMaterial.restitution = P.physics.restitution;
  const ground = new CANNON.Body({ mass: 0, material: mat, shape: new CANNON.Plane() });
  ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
  world.addBody(ground);
  const carBody = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0 });
  carBody.addShape(new CANNON.Box(new CANNON.Vec3(2, 1.05, 2.7)));
  carBody.position.set(0, 1.3, P.crash.from);
  world.addBody(carBody);

  loader.load(`${base}${P.cupFile}`, (gltf) => {
    const root = gltf.scene;
    const cupBase = root.getObjectByName("cupBase");
    const cupGraphic = root.getObjectByName("cupGraphic");
    const cupPhysic = root.getObjectByName("cupPhysic");
    if (!cupBase || !cupGraphic) return;
    const sleeveTex = new THREE.CanvasTexture(drawCupSleeveCanvas());
    sleeveTex.colorSpace = THREE.SRGBColorSpace;
    sleeveTex.flipY = false;
    sleeveTex.wrapS = THREE.RepeatWrapping;
    sleeveTex.wrapT = THREE.ClampToEdgeWrapping;
    sleeveTex.repeat.set(1, 4);
    sleeveTex.offset.set(0, -1);
    cupBase.material = new THREE.MeshStandardMaterial({ color: 0xe8e8e6, roughness: 0.45, metalness: 0, envMapIntensity: P.propEnv });
    cupGraphic.material = new THREE.MeshStandardMaterial({ map: sleeveTex, emissive: 0xffffff, emissiveMap: sleeveTex, emissiveIntensity: 0.12, roughness: 0.55, envMapIntensity: P.propEnv });
    // one cup, centred, its height cupHeight
    const cup = new THREE.Group();
    cup.add(cupBase, cupGraphic);
    const measure = cupPhysic || cupBase;
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(measure);
    const size = box.getSize(new THREE.Vector3());
    const k = P.pyramid.cupHeight / size.y;
    const c = box.getCenter(new THREE.Vector3());
    cup.children.forEach((m) => m.position.sub(c));
    cup.scale.setScalar(k);
    const radius = ((size.x + size.z) / 4) * k;
    const h = P.pyramid.cupHeight;
    const step = 2 * radius + P.pyramid.gap;
    const shape = new CANNON.Cylinder(radius * 0.8, radius, h, 12);
    for (let layer = 0; layer < P.pyramid.layers; layer++) {
      const n = P.pyramid.layers - layer;
      for (let i = 0; i < n * n; i++) {
        const mesh = cup.clone(true);
        const rest = new THREE.Vector3(((i % n) - (n - 1) / 2) * step, h / 2 + layer * (h + P.pyramid.gap), (Math.floor(i / n) - (n - 1) / 2) * step);
        mesh.position.copy(rest);
        pyramid.add(mesh);
        const body = new CANNON.Body({ mass: P.physics.cupMass, material: mat, shape, linearDamping: 0.05, angularDamping: 0.12 });
        body.sleepSpeedLimit = 0.3;
        body.sleepTimeLimit = 0.4;
        world.addBody(body);
        cups.push({ mesh, body, rest });
      }
    }
    resetCups();
  });

  function resetCups() {
    for (const c of cups) {
      c.body.position.set(c.rest.x, c.rest.y, c.rest.z + P.pyramid.z);
      c.body.quaternion.set(0, 0, 0, 1);
      c.body.velocity.setZero();
      c.body.angularVelocity.setZero();
      c.body.sleep();
      c.mesh.position.copy(c.rest);
      c.mesh.quaternion.identity();
    }
  }

  // ---- meeting: target pads
  const padMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const pads = P.targets.map(([x, z]) => {
    const g = new THREE.Group();
    g.position.set(x, 0.02, z);
    const r1 = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.2, 64), padMat);
    const r2 = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.55, 48), padMat);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.12, 24), padMat);
    [r1, r2, dot].forEach((m) => (m.rotation.x = -Math.PI / 2));
    g.add(r1, r2, dot);
    sets.meeting.add(g);
    return g;
  });

  // the kitchen run: idle → wait → run → done (again from the start each time the kitchen comes back)
  const crash = { state: "idle", t: 0, z: 0 };
  let acc = 0;

  return {
    /** The car's z on the kitchen run (0 when it's not on), for the scene to put the car there. */
    carZ: () => (crash.state === "idle" ? 0 : crash.z),
    /** The car is driving (the kitchen run): its wheels turn. */
    carDriving: () => crash.state === "run",
    targets: () => pads.map((p) => p.position),
    update(w, dt, t, accent) {
      Object.assign(weights, w);
      for (const [k, g] of Object.entries(sets)) g.visible = weights[k] > 0.002;

      // office
      officeProps.forEach((p, i) => p.scale.setScalar(pop(weights.office - i * 0.15)));
      if (hand) {
        // to and fro along its arc, turning round at its ends (its walk is along its own +Z)
        const H = P.hand;
        const ph = (t / H.period) * Math.PI * 2;
        const deg = H.arc[0] + (H.arc[1] - H.arc[0]) * (0.5 - 0.5 * Math.cos(ph));
        const a = THREE.MathUtils.degToRad(deg);
        const prev = hand.position.clone();
        hand.position.set(Math.sin(a) * H.radius, 0, Math.cos(a) * H.radius);
        const vx = hand.position.x - prev.x;
        const vz = hand.position.z - prev.z;
        if (vx * vx + vz * vz > 1e-8) {
          const want = Math.atan2(vx, vz);
          let d = want - hand.rotation.y;
          d = Math.atan2(Math.sin(d), Math.cos(d));
          hand.rotation.y += d * Math.min(1, H.turn * dt);
        }
        hand.scale.setScalar(pop(weights.office));
      }
      if (mixer && weights.office > 0.002) mixer.update(dt);

      // kitchen
      tileMat.opacity = smooth(weights.kitchen);
      const kitchenOn = weights.kitchen > 0.85;
      if (!kitchenOn && crash.state !== "idle" && weights.kitchen < 0.05) {
        crash.state = "idle";
        resetCups();
      }
      if (kitchenOn && crash.state === "idle" && cups.length) {
        resetCups();
        crash.state = "wait";
        crash.t = 0;
        crash.z = P.crash.from;
      }
      if (crash.state === "wait") {
        crash.t += dt;
        crash.z = P.crash.from;
        if (crash.t >= P.crash.delay) {
          crash.state = "run";
          crash.t = 0;
        }
      } else if (crash.state === "run") {
        crash.t += dt;
        const k = Math.min(crash.t / P.crash.sec, 1);
        crash.z = P.crash.from + (P.crash.to - P.crash.from) * (k < 0.75 ? (k / 0.75) * 0.85 : 0.85 + smooth((k - 0.75) / 0.25) * 0.15);
        if (k >= 1) crash.state = "done";
      }
      pyramid.scale.setScalar(crash.state === "idle" ? pop(weights.kitchen) : 1);
      if (weights.kitchen > 0.002 && crash.state !== "idle") {
        const prevZ = carBody.position.z;
        acc += Math.min(dt, 0.05);
        while (acc >= P.physics.step) {
          acc -= P.physics.step;
          carBody.velocity.set(0, 0, (crash.z - prevZ) / Math.max(dt, 1e-3));
          carBody.position.z = crash.z;
          // the car close: every cup wakes, so the whole pyramid reacts
          if (crash.state === "run" && crash.z > P.pyramid.z - 5.5) cups.forEach((c) => c.body.sleepState === CANNON.Body.SLEEPING && c.body.wakeUp());
          world.step(P.physics.step);
        }
        for (const c of cups) {
          c.mesh.position.set(c.body.position.x, c.body.position.y, c.body.position.z - P.pyramid.z);
          c.mesh.quaternion.set(c.body.quaternion.x, c.body.quaternion.y, c.body.quaternion.z, c.body.quaternion.w);
        }
      } else carBody.position.z = P.crash.from;

      // meeting
      padMat.color.copy(accent);
      pads.forEach((p, i) => {
        p.scale.setScalar(pop(weights.meeting - i * 0.1) * (1 + Math.sin(t * 3 + i) * 0.04));
      });
    },
  };
}
