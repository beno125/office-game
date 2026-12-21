/**
 * The about page's characters from the game's rooms, and their physics with the page's text:
 *  - The text stands in the 3D world: each line of a heading or paragraph on screen (aboutText.js boxes) is a box in
 *    the text's plane (ABOUT_SCENE.planeDist in front of the camera), moving with it as it scrolls and gone as it
 *    fades. Characters dropped on a section's text (aboutContent.js `drop`, the rooms' order: the office's duck and
 *    musa, the kitchen's cups) land on it, dent its letters, pile up, and fall off when the text leaves.
 *  - `pyramid`: the kitchen's cup pyramid stacked on the section's heading; the car drives along the heading into it.
 *  - The car (a box following it, from aboutScene.js) and the mouse (a ball under the pointer) push them about.
 *  - Floating down the tunnel, like astronauts: the green hand (its walk), the duck, musa and cups, slowly turning.
 * Physics with cannon-es in the text's plane (they move across it and turn in it only). World units.
 */
import * as CANNON from "cannon-es";

export const ABOUT_PROPS = {
  propsFile: "about/about-office-props.glb", // the office's duck, musa and green hand (copied out of office-scene1.glb)
  musaMap: "office-scene-optimized/musa-color-2k.jpg",
  cupFile: "about/about-kitchen-cup.glb", // the kitchen's cup
  propEnv: 0.35, // the room reflections on them
  duckColors: { body: 0xf7d308, beak: 0xe0600f },
  sizes: { duck: 0.85, musa: 1.45, cup: 0.4 }, // dropped on the text: their height (world units)
  floatSizes: { duck: 1.3, musa: 2.2, cup: 0.8, hand: 2.8 }, // floating in the tunnel
  physics: { gravity: 22, step: 1 / 90, friction: 0.4, restitution: 0.2, mass: { duck: 0.6, musa: 1.6, cup: 0.12 } },
  textDepth: 1.4, // a text box's depth (world units)
  dropEvery: 0.32, // s between a section's drops
  dropFrom: 1.2, // dropped from this far over the top of the screen
  maxProps: 46, // at once (the oldest gone past this)
  dent: { min: 1.6, px: 80, strength: 55 }, // a landing faster than this (units/s) dents the letters within px, × its speed
  mouse: { radius: 0.32, maxSpeed: 40 }, // the pointer's ball
  pyramid: { rows: 5, gap: 0.012 },
  run: { wait: 0.9, sec: 1.7, stopShare: 0.4 }, // the car's run at the pyramid: s before it goes, s it takes, its stop (share of the heading's width from its left)
  floaters: { count: 6, radius: [6.2, 8.2], from: -95, drift: 1.4, spin: 0.35 },
  // the characters floating by, as you go down the page (by its sections): the rooms' order
  floatKinds: [
    [0, ["hand", "duck", "musa"]],
    [1.6, ["cup", "duck", "cup", "hand"]],
    [3.6, ["hand", "musa", "cup", "duck"]],
  ],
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


export function createAboutProps({ THREE, scene, loader, base, text }) {
  const P = ABOUT_PROPS;
  const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -P.physics.gravity, 0) });
  world.allowSleep = true;
  world.solver.iterations = 12;
  world.defaultContactMaterial.friction = P.physics.friction;
  world.defaultContactMaterial.restitution = P.physics.restitution;

  const templates = {}; // kind → { make(): Object3D centred, size: Vector3 (unit height), shape(scale) }
  let handNode = null;
  let mixer = null;
  const ready = () => templates.duck && templates.cup;

  /** `node` centred on its box and scaled to unit height, under a new group. */
  function centred(node) {
    const holder = new THREE.Group();
    holder.add(node);
    node.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const k = 1 / Math.max(size.y, 1e-6);
    const inner = new THREE.Group();
    inner.add(node);
    node.position.sub(c);
    holder.add(inner);
    inner.scale.setScalar(k);
    return { holder, size: size.multiplyScalar(k) };
  }

  loader.load(`${base}${P.propsFile}`, (gltf) => {
    const root = gltf.scene;
    const get = (n) => root.getObjectByName(n);
    const duckBody = get("duckBody");
    const duckBeak = get("duckMakor");
    const musa = get("musa001") || get("musa.001");
    const hand = get("handWalk");
    if (duckBody && duckBeak) {
      duckBody.material = new THREE.MeshStandardMaterial({ color: P.duckColors.body, roughness: 0.9, envMapIntensity: P.propEnv });
      duckBeak.material = new THREE.MeshStandardMaterial({ color: P.duckColors.beak, roughness: 0.9, envMapIntensity: P.propEnv });
      const g = new THREE.Group();
      g.add(duckBody, duckBeak);
      const { holder, size } = centred(g);
      templates.duck = { proto: holder, size };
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
      const { holder, size } = centred(musa);
      templates.musa = { proto: holder, size };
    }
    if (hand) {
      hand.traverse((o) => {
        if (o.isSkinnedMesh) o.frustumCulled = false;
        if (o.isMesh && o.material) o.material.envMapIntensity = P.propEnv;
      });
      // its length (not its height) the unit
      const holder = new THREE.Group();
      const inner = new THREE.Group();
      inner.add(hand);
      holder.add(inner);
      inner.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(inner);
      const s = box.getSize(new THREE.Vector3());
      const k = 1 / Math.max(s.x, s.z, 1e-6);
      inner.scale.setScalar(k);
      inner.position.copy(box.getCenter(new THREE.Vector3()).multiplyScalar(-k));
      handNode = holder;
      handNode.visible = false;
      scene.add(handNode);
      if (gltf.animations.length) {
        mixer = new THREE.AnimationMixer(hand);
        mixer.clipAction(gltf.animations[0]).play();
      }
    }
  });

  loader.load(`${base}${P.cupFile}`, (gltf) => {
    const root = gltf.scene;
    const cupBase = root.getObjectByName("cupBase");
    const cupGraphic = root.getObjectByName("cupGraphic");
    if (!cupBase || !cupGraphic) return;
    const sleeve = new THREE.CanvasTexture(drawCupSleeveCanvas());
    sleeve.colorSpace = THREE.SRGBColorSpace;
    sleeve.flipY = false;
    sleeve.wrapS = THREE.RepeatWrapping;
    sleeve.wrapT = THREE.ClampToEdgeWrapping;
    sleeve.repeat.set(1, 4);
    sleeve.offset.set(0, -1);
    cupBase.material = new THREE.MeshStandardMaterial({ color: 0xe8e8e6, roughness: 0.45, envMapIntensity: P.propEnv });
    cupGraphic.material = new THREE.MeshStandardMaterial({ map: sleeve, emissive: 0xffffff, emissiveMap: sleeve, emissiveIntensity: 0.12, roughness: 0.55, envMapIntensity: P.propEnv });
    const g = new THREE.Group();
    g.add(cupBase, cupGraphic);
    const { holder, size } = centred(g);
    templates.cup = { proto: holder, size };
  });

  // ---- the text's boxes
  const colliders = new Map(); // key → { body, mesh, hx, hy, line, heading, sectionIndex, seen }
  const obstacleMat = new THREE.MeshBasicMaterial({ visible: false });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  let view = null; // from the scene: { toPlane(px, py) → {x, y}, toScreen(v3) → {x, y}, D, halfW, halfH }

  function syncColliders(dt, sectionIndexOf) {
    let shifted = false; // the text under them moved or went: the sleeping ones wake (else they hang in the air)
    let removed = false;
    for (const c of colliders.values()) c.seen = false;
    for (const b of text.boxes()) {
      const a = view.toPlane(b.left, b.top);
      const z = view.toPlane(b.right, b.bottom);
      const hx = Math.max((z.x - a.x) / 2, 0.02);
      const hy = Math.max((a.y - z.y) / 2, 0.02);
      const cx = (a.x + z.x) / 2;
      const cy = (a.y + z.y) / 2;
      let c = colliders.get(b.key);
      if (!c) {
        const body = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, allowSleep: false });
        body.position.set(cx, cy, -view.D);
        world.addBody(body);
        const mesh = new THREE.Mesh(unitBox, obstacleMat);
        scene.add(mesh);
        c = { body, mesh, hx: 0, hy: 0 };
        body.addEventListener("collide", (e) => onTextHit(e, c));
        colliders.set(b.key, c);
      }
      if (Math.abs(c.hx - hx) > hx * 0.03 || Math.abs(c.hy - hy) > hy * 0.03) {
        c.body.shapes.length = 0;
        c.body.shapeOffsets.length = 0;
        c.body.shapeOrientations.length = 0;
        c.body.addShape(new CANNON.Box(new CANNON.Vec3(hx, hy, P.textDepth / 2)));
        c.hx = hx;
        c.hy = hy;
      }
      const vx = (cx - c.body.position.x) / Math.max(dt, 1e-3);
      const vy = (cy - c.body.position.y) / Math.max(dt, 1e-3);
      c.body.velocity.set(Math.abs(vx) < 60 ? vx : 0, Math.abs(vy) < 60 ? vy : 0, 0);
      if (Math.abs(vx) + Math.abs(vy) > 0.02) shifted = true;
      c.body.position.set(cx, cy, -view.D);
      c.mesh.position.set(cx, cy, -view.D);
      c.mesh.scale.set(hx * 2, hy * 2, P.textDepth);
      c.mesh.updateMatrixWorld();
      c.line = b.line;
      c.heading = b.heading;
      c.sectionIndex = sectionIndexOf(b.section);
      c.seen = true;
    }
    for (const [k, c] of colliders) {
      if (c.seen) continue;
      world.removeBody(c.body);
      scene.remove(c.mesh);
      colliders.delete(k);
      removed = true;
    }
    // (the pyramid's cups only once its heading's gone: they'd come apart as the text settles)
    if (shifted || removed) for (const p of props) if (p.body.sleepState === CANNON.Body.SLEEPING && (removed || !p.tag)) p.body.wakeUp();
  }

  const _p = new THREE.Vector3();
  function onTextHit(e, c) {
    const v = Math.abs(e.contact.getImpactVelocityAlongNormal());
    if (v < P.dent.min || !view) return;
    const ct = e.contact;
    const other = ct.bi === c.body ? ct.bj : ct.bi;
    const r = ct.bi === c.body ? ct.rj : ct.ri;
    _p.set(other.position.x + r.x, other.position.y + r.y, other.position.z + r.z);
    const s = view.toScreen(_p);
    text.impulse(s.x, s.y, P.dent.px, Math.min(v, 12) * P.dent.strength, true);
  }

  // ---- the characters
  const props = []; // { kind, body, mesh, born }
  let born = 0;
  function spawn(kind, x, y, opts = {}) {
    const T = templates[kind];
    if (!T) return null;
    const h = P.sizes[kind];
    const mesh = T.proto.clone(true);
    mesh.scale.setScalar(h);
    // a turn of its own about its height (it moves in the plane, but needn't face the camera)
    mesh.children[0].rotation.y = opts.yaw ?? (Math.random() - 0.5) * 2.4;
    scene.add(mesh);
    const sx = T.size.x * h;
    const sz = T.size.z * h;
    const shape = kind === "cup" ? new CANNON.Cylinder((Math.max(sx, sz) / 2) * 1.0, (Math.max(sx, sz) / 2) * 0.78, h, 12) : new CANNON.Box(new CANNON.Vec3((sx / 2) * 0.88, (h / 2) * 0.92, (sz / 2) * 0.88));
    const body = new CANNON.Body({ mass: P.physics.mass[kind], shape, linearDamping: 0.04, angularDamping: 0.1 });
    body.linearFactor.set(1, 1, 0);
    body.angularFactor.set(0, 0, 1);
    body.position.set(x, y, -view.D);
    if (opts.angle) body.quaternion.setFromEuler(0, 0, opts.angle);
    if (opts.vy !== undefined) body.velocity.set(opts.vx || 0, opts.vy, 0);
    body.angularVelocity.set(0, 0, opts.spin ?? (Math.random() - 0.5) * 3);
    body.sleepSpeedLimit = 0.15;
    body.sleepTimeLimit = 0.6;
    if (opts.sleep) body.sleep();
    world.addBody(body);
    const p = { kind, body, mesh, born: born++, tag: opts.tag || null };
    props.push(p);
    while (props.length > P.maxProps) removeProp(props.reduce((a, b) => (a.born < b.born ? a : b)));
    return p;
  }
  function removeProp(p) {
    const i = props.indexOf(p);
    if (i >= 0) props.splice(i, 1);
    world.removeBody(p.body);
    scene.remove(p.mesh);
  }

  // drops as a section's text comes on screen, and the pyramid
  const armed = new Map(); // section index → done (until it leaves again)
  const queue = []; // { at, kind, x }
  let clock = 0;
  const run = { state: "idle", section: -1, t: 0, x0: 0, x1: 0, y: 0 };

  function headingLine(sectionIndex, line = 0) {
    for (const c of colliders.values()) {
      if (c.sectionIndex === sectionIndex && c.heading && c.line === line) {
        return { x: c.body.position.x, y: c.body.position.y, hx: c.hx, hy: c.hy, left: c.body.position.x - c.hx, right: c.body.position.x + c.hx, top: c.body.position.y + c.hy, bottom: c.body.position.y - c.hy };
      }
    }
    return null;
  }

  function buildPyramid(sectionIndex) {
    const line = headingLine(sectionIndex);
    const T = templates.cup;
    if (!line || !T) return false;
    const h = P.sizes.cup;
    const r = (Math.max(T.size.x, T.size.z) * h) / 2;
    const step = 2 * r + P.pyramid.gap;
    const rows = P.pyramid.rows;
    const cx = line.right - (rows * step) / 2 - 0.1;
    for (let row = 0; row < rows; row++) {
      const n = rows - row;
      for (let i = 0; i < n; i++) {
        spawn("cup", cx + (i - (n - 1) / 2) * step, line.top + h / 2 + row * (h + 0.004) + 0.002, { yaw: 0.4, spin: 0, vy: 0, sleep: true, tag: `pyr${sectionIndex}` });
      }
    }
    return true;
  }

  function sectionsUpdate(dt, sections, sectionV) {
    sections.forEach((s, i) => {
      const v = sectionV[i] || 0;
      if (v > 0.85 && !armed.get(i)) {
        if (s.pyramid) {
          if (!buildPyramid(i)) return;
          run.state = "wait";
          run.section = i;
          run.t = 0;
        }
        armed.set(i, true);
        (s.drop || []).forEach((kind, k) => queue.push({ at: clock + 0.25 + k * P.dropEvery, kind, section: i }));
      } else if (v < 0.2 && armed.get(i)) {
        armed.set(i, false);
        if (run.section === i) run.state = "idle";
        for (const p of [...props]) if (p.tag === `pyr${i}`) p.body.wakeUp();
      }
    });
    for (let k = queue.length - 1; k >= 0; k--) {
      const q = queue[k];
      if (q.at > clock) continue;
      queue.splice(k, 1);
      if ((sectionV[q.section] || 0) < 0.5) continue;
      const line = headingLine(q.section) || { left: -view.halfW * 0.6, right: view.halfW * 0.6 };
      const x = line.left + 0.4 + Math.random() * Math.max(line.right - line.left - 0.8, 0.1);
      spawn(q.kind, x, view.halfH + P.dropFrom + Math.random() * 0.8, { vy: -2, angle: (Math.random() - 0.5) * 1.2 });
    }
  }

  // the car and the mouse in the physics
  // (kinematic bodies fall asleep in cannon too, and a sleeping one doesn't touch sleeping ones: never)
  const carBody = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, allowSleep: false });
  let carHalf = null;
  world.addBody(carBody);
  const mouseBody = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, shape: new CANNON.Sphere(P.mouse.radius), allowSleep: false });
  mouseBody.position.set(0, -1000, 0);
  world.addBody(mouseBody);
  let mouseTarget = null;

  // floating down the tunnel
  const floaters = [];
  const floatPool = (progress) => {
    let pool = P.floatKinds[0][1];
    for (const [from, kinds] of P.floatKinds) if (progress >= from) pool = kinds;
    return pool;
  };
  function makeFloater(progress, z) {
    const pool = floatPool(progress);
    let kind = pool[(Math.random() * pool.length) | 0];
    if (kind === "hand" && (!handNode || floaters.some((f) => f.kind === "hand"))) kind = "duck";
    const T = templates[kind];
    if (kind !== "hand" && !T) return null;
    const node = kind === "hand" ? handNode : T.proto.clone(true);
    node.visible = true;
    node.scale.setScalar(P.floatSizes[kind]);
    if (kind !== "hand") scene.add(node);
    const a = Math.random() * Math.PI * 2;
    const r = P.floaters.radius[0] + Math.random() * (P.floaters.radius[1] - P.floaters.radius[0]);
    return {
      kind,
      node,
      x: Math.cos(a) * r,
      y: Math.sin(a) * r * 0.75,
      z,
      rx: Math.random() * 6,
      ry: Math.random() * 6,
      vrx: (Math.random() - 0.5) * P.floaters.spin,
      vry: (Math.random() - 0.5) * P.floaters.spin,
    };
  }
  let lastTravel = null;

  const _q = new THREE.Quaternion();
  return {
    templatesReady: ready,
    /** The scene's view of the text's plane (see `view` above). */
    setView(v) {
      view = v;
    },
    /** The car's box in the physics: its centre (world), turn (Quaternion) and half sizes (Vector3). */
    setCar(center, quat, half, dt) {
      if (!carHalf || Math.abs(carHalf.x - half.x) > 0.01 || Math.abs(carHalf.y - half.y) > 0.01) {
        carBody.shapes.length = 0;
        carBody.shapeOffsets.length = 0;
        carBody.shapeOrientations.length = 0;
        carBody.addShape(new CANNON.Box(new CANNON.Vec3(half.x, half.y, half.z)));
        carHalf = half.clone();
      }
      const k = 1 / Math.max(dt, 1e-3);
      carBody.velocity.set((center.x - carBody.position.x) * k, (center.y - carBody.position.y) * k, 0);
      if (carBody.velocity.length() > 80) carBody.velocity.set(0, 0, 0);
      carBody.position.set(center.x, center.y, center.z);
      carBody.quaternion.set(quat.x, quat.y, quat.z, quat.w);
    },
    /** The pointer on the text's plane (world), or null. */
    setMouse(v) {
      mouseTarget = v ? v.clone() : null;
    },
    /** The car's run at the pyramid: { x, y (its wheels), active } while it's on, else null. */
    carRun() {
      if (run.state === "idle") return null;
      return { x: run.x, y: run.y, driving: run.state === "run" };
    },
    /** The meshes a rocket can hit: the text's boxes. */
    obstacles: () => [...colliders.values()].map((c) => c.mesh),
    headingLine,
    /** A blast at `point` (world): the characters within `radius` thrown out from it. */
    blast(point, radius, strength) {
      for (const p of props) {
        const dx = p.body.position.x - point.x;
        const dy = p.body.position.y - point.y;
        const d = Math.hypot(dx, dy);
        if (d > radius) continue;
        const k = (strength * (1 - d / radius)) / Math.max(d, 0.25);
        p.body.wakeUp();
        p.body.velocity.x += dx * k;
        p.body.velocity.y += dy * k + strength * 0.3 * (1 - d / radius);
        p.body.angularVelocity.z += (Math.random() - 0.5) * strength * 1.5;
      }
    },
    update(dt, t, { sections, sectionV, sectionIndexOf, progress, travel }) {
      if (!view) return;
      clock += dt;
      syncColliders(dt, sectionIndexOf);
      if (ready()) sectionsUpdate(dt, sections, sectionV);

      // the car's run along the heading into the pyramid
      if (run.state !== "idle") {
        const line = headingLine(run.section);
        if (line) {
          run.y = line.top;
          run.x0 = line.right + 1.6;
          run.x1 = line.left + (line.right - line.left) * P.run.stopShare;
        }
        run.t += dt;
        if (run.state === "wait") {
          run.x = run.x0;
          if (run.t > P.run.wait) {
            run.state = "run";
            run.t = 0;
          }
        } else if (run.state === "run") {
          const k = Math.min(run.t / P.run.sec, 1);
          const e = k < 0.7 ? (k / 0.7) * 0.82 : 0.82 + (1 - Math.pow(1 - (k - 0.7) / 0.3, 2)) * 0.18;
          run.x = run.x0 + (run.x1 - run.x0) * e;
          if (k >= 1) run.state = "done";
        } else run.x = run.x1;
      }

      // the mouse
      if (mouseTarget) {
        const k = 1 / Math.max(dt, 1e-3);
        let vx = (mouseTarget.x - mouseBody.position.x) * k;
        let vy = (mouseTarget.y - mouseBody.position.y) * k;
        const sp = Math.hypot(vx, vy);
        if (sp > P.mouse.maxSpeed) {
          vx *= P.mouse.maxSpeed / sp;
          vy *= P.mouse.maxSpeed / sp;
        }
        if (mouseBody.position.y < -500) vx = vy = 0;
        mouseBody.velocity.set(vx, vy, 0);
        mouseBody.position.set(mouseTarget.x, mouseTarget.y, -view.D);
      } else {
        mouseBody.velocity.set(0, 0, 0);
        mouseBody.position.set(0, -1000, 0);
      }

      world.step(P.physics.step, Math.min(dt, 0.05), 6);
      for (const p of [...props]) {
        p.mesh.position.set(p.body.position.x, p.body.position.y, p.body.position.z);
        p.mesh.quaternion.set(p.body.quaternion.x, p.body.quaternion.y, p.body.quaternion.z, p.body.quaternion.w);
        if (p.body.position.y < -view.halfH - 4 || Math.abs(p.body.position.x) > view.halfW + 6) removeProp(p);
      }

      // floaters
      if (ready()) {
        const dTravel = lastTravel == null ? 0 : travel - lastTravel;
        lastTravel = travel;
        while (floaters.length < P.floaters.count) {
          const f = makeFloater(progress, P.floaters.from * (0.3 + Math.random() * 0.7));
          if (!f) break;
          floaters.push(f);
        }
        for (let i = floaters.length - 1; i >= 0; i--) {
          const f = floaters[i];
          f.z += dTravel + P.floaters.drift * dt;
          f.rx += f.vrx * dt;
          f.ry += f.vry * dt;
          f.node.position.set(f.x, f.y, f.z);
          f.node.rotation.set(f.rx, f.ry, 0);
          if (f.kind === "hand") f.node.rotation.set(0.5 + Math.sin(t * 0.3) * 0.3, f.ry, 0.4);
          if (f.z > 3) {
            if (f.kind === "hand") f.node.visible = false;
            else scene.remove(f.node);
            floaters.splice(i, 1);
            const n = makeFloater(progress, P.floaters.from);
            if (n) floaters.push(n);
          }
        }
        if (mixer) mixer.update(dt);
      }
    },
  };
}
