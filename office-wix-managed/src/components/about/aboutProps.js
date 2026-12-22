/**
 * The about page's characters from the game's rooms, and their physics (cannon-es), in two worlds:
 *  - By and on the track (`road` in aboutContent.js): as a section comes on screen, what it lists waits ahead of the
 *    car (the rooms' order): the office's ducks, three in a row beside the track, their eyes (and heads) following
 *    the car as it goes by; its musa beside it, waving hello as the car passes; the kitchen's cup pyramid on the
 *    track, which the car drives through (each cup it hits thrown up and aside, off the track's edges). In the
 *    track's own frame (aboutTrack.js: the car at its origin facing +Z, the surface y = 0); the car drives on through
 *    it (`distance`) while the scene keeps it put and the track flows by under it.
 *  - On the text (`drop`): each line of a heading or paragraph on screen (aboutText.js boxes) is a box in the text's
 *    plane (ABOUT_SCENE.planeDist in front of the camera), moving with it and gone as it fades; characters dropped on
 *    it land, dent its letters, and fall when it goes. The mouse is a ball there that flicks them.
 * World units.
 */
import * as CANNON from "cannon-es";

export const ABOUT_PROPS = {
  propsFile: "about/about-office-props.glb", // the office's duck and musa (copied out of office-scene1.glb)
  musaMap: "office-scene-optimized/musa-color-2k.jpg",
  cupFile: "about/about-kitchen-cup.glb", // the kitchen's cup
  propEnv: 0.35, // the room reflections on them
  duckColors: { body: 0xf7d308, beak: 0xe0600f },
  sizes: { duck: 0.85, musa: 1.45, cup: 0.4 }, // dropped on the text: their height
  roadSizes: { duck: 2, musa: 3.2, cup: 1.25 }, // (duck was 0.95 → 1.5, musa 1.5 → 2.4, cup 0.36 → 0.62 → 1.25) // on the track: their height (the car's frame: it's 3.6 long)
  physics: { gravity: 22, step: 1 / 90, friction: 0.4, restitution: 0.2, mass: { duck: 0.6, musa: 1.6, cup: 0.12 } },
  textDepth: 1.4, // a text box's depth
  dropEvery: 0.32, // s between a section's drops on its text
  dropFrom: 1.2, // dropped from this far over the top of the screen
  maxProps: 40, // on the text at once (the oldest gone past this)
  dent: { min: 1.6, px: 80, strength: 55 }, // a landing faster than this (units/s) dents the letters within px, × its speed
  mouse: { radius: 0.32, maxSpeed: 40 },
  road: {
    ahead: 12, // things wait this far ahead of the car …
    every: 2.2, // … one after another this far apart
    ducks: 3, // how many ducks
    pyramidRows: 3, // the cup pyramid: n × n cups at its base
    gap: 0.01,
    behind: 20, // gone this far behind the car
    besideBehind: 70, // musa and the ducks kept this far behind it (was 20): left behind, getting smaller down the track (its end 75)
    kick: { up: [5, 12], side: [3, 10], forward: 1.3, scatter: 6, spin: 14, atYou: 0.75, atYouTime: [0.45, 0.75], atYouReach: 0.97, atYouSpread: 7 }, // (atYou was 0.5, its time 0.5–0.85, reach 0.9, spread 9: now more of them, nearer the screen) // a cup thrown: up, aside, ahead (× the car's speed) ± scatter (units/s), spun; this share of them at you, reaching this share of the way to the camera in this time (s), spread over this much round it (units). The first hit bursts the whole pyramid
    ducksOut: 1.2, // the ducks this far past the track's edge, …
    ducksApart: 1.6, // … this far apart along it
    duckLook: 1.2, // rad they turn toward the car at most (from facing the track), …
    duckEase: 5, // … this quickly (1/s)
    eyes: { r: 0.075, pupil: 0.042, apart: 0.09, up: 0.1, back: 0.07 }, // × the duck's height: their size, spacing, place by its beak
    musaOut: 1.6, // musa this far past the edge (the ducks and musa on the track's far side: facing you)
    musaTurn: 0, // rad: its own turn so it faces the track
    wave: { reach: 6, hz: 2.2, arm: 0.12, forearm: 0.42 }, // it waves its raised hand while the car is within this far (as the office's: its arm about the shoulder, its forearm about the elbow; rad, Hz); its body still (was rocking and hopping whole) // a thing the car hits: thrown up (units/s), aside, ahead (× the car's speed), spun (rad/s)
  },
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
  const newWorld = () => {
    const w = new CANNON.World({ gravity: new CANNON.Vec3(0, -P.physics.gravity, 0) });
    w.allowSleep = true;
    w.solver.iterations = 12;
    w.defaultContactMaterial.friction = P.physics.friction;
    w.defaultContactMaterial.restitution = P.physics.restitution;
    return w;
  };
  const textWorld = newWorld();
  const roadWorld = newWorld();

  const templates = {}; // kind → { proto: Object3D (centred, unit height), size: Vector3 }
  const ready = () => templates.duck && templates.cup;

  function centred(node) {
    const holder = new THREE.Group();
    const inner = new THREE.Group();
    inner.add(node);
    holder.add(inner);
    holder.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(holder);
    const size = box.getSize(new THREE.Vector3());
    const c = box.getCenter(new THREE.Vector3());
    const k = 1 / Math.max(size.y, 1e-6);
    node.position.sub(c);
    inner.scale.setScalar(k);
    return { proto: holder, size: size.multiplyScalar(k) };
  }

  loader.load(`${base}${P.propsFile}`, (gltf) => {
    const root = gltf.scene;
    const get = (n) => root.getObjectByName(n);
    const duckBody = get("duckBody");
    const duckBeak = get("duckMakor");
    const musa = get("musa001") || get("musa.001");
    if (duckBody && duckBeak) {
      duckBody.material = new THREE.MeshStandardMaterial({ color: P.duckColors.body, roughness: 0.9, envMapIntensity: P.propEnv });
      duckBeak.material = new THREE.MeshStandardMaterial({ color: P.duckColors.beak, roughness: 0.9, envMapIntensity: P.propEnv });
      const g = new THREE.Group();
      g.add(duckBody, duckBeak);
      templates.duck = centred(g);
      // which way it faces (its beak), and where its head is
      templates.duck.proto.updateMatrixWorld(true);
      const bc = new THREE.Box3().setFromObject(duckBeak).getCenter(new THREE.Vector3());
      templates.duck.beak = bc;
      templates.duck.fwd = new THREE.Vector3(bc.x, 0, bc.z).normalize();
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
      templates.musa = centred(musa);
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
    templates.cup = centred(g);
  });

  /** A body for `kind` of height `h` and its mesh (a clone, turned `yaw` about its height). */
  function make(kind, h, yaw) {
    const T = templates[kind];
    const mesh = T.proto.clone(true);
    mesh.scale.setScalar(h);
    mesh.children[0].rotation.y = yaw;
    const sx = T.size.x * h;
    const sz = T.size.z * h;
    const shape =
      kind === "cup"
        ? new CANNON.Cylinder(Math.max(sx, sz) / 2, (Math.max(sx, sz) / 2) * 0.78, h, 12)
        : new CANNON.Box(new CANNON.Vec3((sx / 2) * 0.88, (h / 2) * 0.92, (sz / 2) * 0.88));
    const body = new CANNON.Body({ mass: P.physics.mass[kind], shape, linearDamping: 0.04, angularDamping: 0.1 });
    return { mesh, body };
  }

  // ================= the text =================
  const colliders = new Map();
  const obstacleMat = new THREE.MeshBasicMaterial({ visible: false });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  let view = null; // from the scene: { toPlane(px, py), toScreen(v3), D, halfW, halfH }
  const textProps = [];
  let born = 0;

  function syncColliders(dt, sectionIndexOf) {
    let moved = false; // the text under them moved or went: the sleeping ones wake (else they hang in the air)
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
        // (kinematic bodies fall asleep in cannon too, and a sleeping one doesn't touch sleeping ones: never)
        const body = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, allowSleep: false });
        body.position.set(cx, cy, -view.D);
        textWorld.addBody(body);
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
      if (Math.abs(vx) + Math.abs(vy) > 0.02) moved = true;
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
      textWorld.removeBody(c.body);
      scene.remove(c.mesh);
      colliders.delete(k);
      moved = true;
    }
    if (moved) for (const p of textProps) if (p.body.sleepState === CANNON.Body.SLEEPING) p.body.wakeUp();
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

  function dropOnText(kind, x, y) {
    if (!templates[kind]) return;
    const { mesh, body } = make(kind, P.sizes[kind], (Math.random() - 0.5) * 2.4);
    body.linearFactor.set(1, 1, 0); // across the text's plane, turning in it only
    body.angularFactor.set(0, 0, 1);
    body.sleepSpeedLimit = 0.15;
    body.sleepTimeLimit = 0.6;
    body.position.set(x, y, -view.D);
    body.quaternion.setFromEuler(0, 0, (Math.random() - 0.5) * 1.2);
    body.velocity.set(0, -2, 0);
    body.angularVelocity.set(0, 0, (Math.random() - 0.5) * 3);
    textWorld.addBody(body);
    scene.add(mesh);
    textProps.push({ body, mesh, born: born++ });
    while (textProps.length > P.maxProps) removeTextProp(textProps.reduce((a, b) => (a.born < b.born ? a : b)));
  }
  function removeTextProp(p) {
    textProps.splice(textProps.indexOf(p), 1);
    textWorld.removeBody(p.body);
    scene.remove(p.mesh);
  }

  function headingLine(sectionIndex, line = 0) {
    for (const c of colliders.values()) {
      if (c.sectionIndex === sectionIndex && c.heading && c.line === line) {
        const { x, y } = c.body.position;
        return { x, y, hx: c.hx, hy: c.hy, left: x - c.hx, right: x + c.hx, top: y + c.hy, bottom: y - c.hy };
      }
    }
    return null;
  }

  const mouseBody = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, shape: new CANNON.Sphere(P.mouse.radius), allowSleep: false });
  mouseBody.position.set(0, -1000, 0);
  textWorld.addBody(mouseBody);
  let mouseTarget = null;

  // ================= the track =================
  const R = P.road;
  const roadGroup = new THREE.Group(); // in the track's frame (the scene adds it): moved back by the distance driven
  const roadProps = [];
  const floor = new CANNON.Body({ mass: 0, shape: new CANNON.Box(new CANNON.Vec3(1, 0.5, 5000)) });
  floor.position.set(0, -0.5, 0);
  roadWorld.addBody(floor);
  let floorHalf = 1;
  const CAR_GROUP = 4; // the car's collision group: a cup once thrown no longer meets it (one landing ahead of it was pushed along at its nose)
  const carBody = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, allowSleep: false, collisionFilterGroup: CAR_GROUP });
  roadWorld.addBody(carBody);
  let carHalf = null;
  let carZ = 0; // the car's place along the track (the distance it has driven)
  let carSpeed = 0;
  let onCrash = null; // the car into the pyramid (the scene's shot of it)
  const crashed = new Set(); // sections whose pyramid it has hit
  const camPhys = new CANNON.Vec3(0, 6, 40); // the camera in the track's physics frame
  const _toCam = new CANNON.Vec3();
  /** A cup the car hits: thrown up, aside and ahead, or at you (aimed past the camera, its fall allowed for). */
  function kick(p, power = 1) {
    if (p.kicked || !p.body) return;
    p.kicked = true;
    const other = p.body;
    other.collisionFilterMask &= ~CAR_GROUP; // (through the car from now on: never caught at its nose)
    const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
    const side = Math.sign(other.position.x || Math.random() - 0.5) || 1;
    const sp = Math.max(carSpeed, 3);
    const K = R.kick;
    other.wakeUp();
    if (Math.random() < K.atYou) {
      // at you: to a point by the camera (spread round the screen), in time T, rising against the fall
      const T = rnd(K.atYouTime);
      _toCam.set(
        other.position.x + (camPhys.x - other.position.x) * K.atYouReach + (Math.random() - 0.5) * K.atYouSpread,
        other.position.y + (camPhys.y - other.position.y) * K.atYouReach + (Math.random() - 0.5) * K.atYouSpread * 0.6,
        other.position.z + (camPhys.z - other.position.z) * K.atYouReach,
      );
      other.velocity.set(
        (_toCam.x - other.position.x) / T,
        (_toCam.y - other.position.y) / T + 0.5 * P.physics.gravity * T,
        (_toCam.z - other.position.z) / T,
      );
    } else other.velocity.set(side * rnd(K.side) * power, rnd(K.up) * power, sp * K.forward + (Math.random() - 0.3) * K.scatter);
    other.angularVelocity.set((Math.random() - 0.5) * K.spin, (Math.random() - 0.5) * K.spin, (Math.random() - 0.5) * K.spin);
  }
  carBody.addEventListener("collide", (e) => {
    const p = roadProps.find((x) => x.body === e.body);
    if (!p || p.kicked) return;
    kick(p, 1.15);
    if (!crashed.has(p.section)) {
      crashed.add(p.section);
      onCrash?.();
      // the whole pyramid bursts: every cup of it thrown out at once
      for (const q of roadProps) if (q.section === p.section && q.body && !q.kicked) kick(q, 0.75 + Math.random() * 0.6);
    }
  });

  function onRoad(kind, x, z, h, opts = {}) {
    if (!templates[kind]) return;
    const { mesh, body } = make(kind, h, opts.yaw ?? Math.random() * Math.PI * 2);
    body.position.set(x, h / 2 + 0.002 + (opts.lift || 0), z);
    body.allowSleep = true;
    body.sleep();
    roadWorld.addBody(body);
    roadGroup.add(mesh);
    roadProps.push({ kind, body, mesh, kicked: false, section: placing });
  }

  let placing = -1; // the section whose things are being placed
  const besideDone = new Set(); // sections whose musa and ducks the car has left behind (until they're placed again)
  function removeRoadProp(i) {
    const p = roadProps[i];
    if (p.body) roadWorld.removeBody(p.body);
    roadGroup.remove(p.mesh);
    roadProps.splice(i, 1);
  }
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, envMapIntensity: 0.6 });
  const eyeBlack = new THREE.MeshStandardMaterial({ color: 0x080808, roughness: 0.2 });
  const eyeGeo = new THREE.SphereGeometry(1, 16, 12);
  /** A duck beside the track at (x, z), facing it, with eyes of its own (their pupils follow the car). */
  function duckBeside(x, z) {
    const T = templates.duck;
    const h = P.roadSizes.duck;
    const E = R.eyes;
    const mesh = T.proto.clone(true);
    mesh.children[0].rotation.y = 0;
    const side = new THREE.Vector3(-T.fwd.z, 0, T.fwd.x);
    const eyes = [-1, 1].map((sgn) => {
      const c = T.beak.clone().addScaledVector(T.fwd, -E.back).add(new THREE.Vector3(0, E.up, 0)).addScaledVector(side, sgn * E.apart);
      const white = new THREE.Mesh(eyeGeo, eyeWhite);
      white.scale.setScalar(E.r);
      white.position.copy(c);
      const pupil = new THREE.Mesh(eyeGeo, eyeBlack);
      pupil.scale.setScalar(E.pupil);
      mesh.add(white, pupil);
      return { c, pupil };
    });
    const holder = new THREE.Group();
    holder.position.set(x, h / 2, z);
    mesh.scale.setScalar(h);
    holder.add(mesh);
    roadGroup.add(holder);
    const face = Math.atan2(-Math.sign(x), 0) - Math.atan2(T.fwd.x, T.fwd.z); // facing the track
    mesh.rotation.y = face;
    roadProps.push({ kind: "duck", body: null, mesh: holder, inner: mesh, face, eyes, x, z, y0: holder.position.y, section: placing });
  }
  /** Musa beside the track at (x, z), facing it: it waves hello as the car goes by. */
  /**
   * Musa's wave, as the office's (officeSceneModule.js MUSA_ANIM): one mesh with no bones, so its raised arm turns
   * about the shoulder and its forearm about the elbow in its vertex shader, soft weights keeping it smooth. Mesh-local
   * units (its up is -z, x across). Its own material (the musas dropped on the text don't wave with it).
   */
  const MUSA_ARM = { shoulder: [-2.1, 0.3], elbow: [-3.1, -1.0], armX: [-2.0, -2.45], armZ: [0.7, 0.2], forearmX: [-2.3, -2.6], forearmZ: [-0.9, -1.4] };
  function musaWaving(root) {
    const u = { uMusaArm: { value: 0 }, uMusaForearm: { value: 0 } };
    const A = MUSA_ARM;
    const f = (v) => v.toFixed(3);
    const glsl = `
      uniform float uMusaArm, uMusaForearm;
      vec2 musaRot(vec2 p, vec2 c, float a) { float s = sin(a), k = cos(a); p -= c; return c + vec2(k * p.x - s * p.y, s * p.x + k * p.y); }
      vec3 musaDeform(vec3 p, vec3 rest, float isPoint) {
        float wArm = smoothstep(${f(A.armX[0])}, ${f(A.armX[1])}, rest.x) * smoothstep(${f(A.armZ[0])}, ${f(A.armZ[1])}, rest.z);
        float wFore = smoothstep(${f(A.forearmX[0])}, ${f(A.forearmX[1])}, rest.x) * smoothstep(${f(A.forearmZ[0])}, ${f(A.forearmZ[1])}, rest.z);
        p.xz = musaRot(p.xz, vec2(${f(A.elbow[0])}, ${f(A.elbow[1])}) * isPoint, uMusaForearm * wFore);
        p.xz = musaRot(p.xz, vec2(${f(A.shoulder[0])}, ${f(A.shoulder[1])}) * isPoint, uMusaArm * wArm);
        return p;
      }`;
    root.traverse((o) => {
      if (!o.isMesh || Array.isArray(o.material)) return;
      const m = o.material.clone();
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader
          .replace("#include <common>", "#include <common>\n" + glsl)
          .replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed = musaDeform(transformed, position, 1.0);")
          .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nobjectNormal = normalize(musaDeform(objectNormal, position, 0.0));");
      };
      m.customProgramCacheKey = () => "aboutMusaWave";
      o.material = m;
    });
    return u;
  }
  function musaBeside(x, z) {
    const h = P.roadSizes.musa;
    const mesh = templates.musa.proto.clone(true);
    const arm = musaWaving(mesh);
    mesh.scale.setScalar(h);
    mesh.position.y = h / 2;
    const rocker = new THREE.Group(); // rocks about its feet
    rocker.add(mesh);
    const holder = new THREE.Group();
    holder.position.set(x, 0, z);
    holder.rotation.y = (x > 0 ? -Math.PI / 2 : Math.PI / 2) + R.musaTurn;
    holder.add(rocker);
    roadGroup.add(holder);
    roadProps.push({ kind: "musa", body: null, mesh: holder, rocker, arm, h, x, z, y0: 0, section: placing, waveT: 0 });
  }
  const _toCar = new THREE.Vector3();
  const _inv = new THREE.Quaternion();
  /** The ducks looking at the car, musa waving at it. */
  function animateBeside(p, dt, t) {
    const dz = carZ - p.z;
    if (p.kind === "duck") {
      // turn toward the car (within duckLook of facing the track)
      const want = Math.atan2(-p.x, dz) - Math.atan2(templates.duck.fwd.x, templates.duck.fwd.z);
      let d = want - p.face;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      d = Math.max(-R.duckLook, Math.min(R.duckLook, d));
      const target = p.face + d;
      let cur = p.inner.rotation.y;
      let dd = Math.atan2(Math.sin(target - cur), Math.cos(target - cur));
      p.inner.rotation.y = cur + dd * (1 - Math.exp(-R.duckEase * dt));
      // the pupils toward the car (in the duck's own frame)
      const h = P.roadSizes.duck;
      _inv.copy(p.inner.quaternion).invert();
      for (const e of p.eyes) {
        _toCar.set(-p.x, 1.2 - h / 2, dz).divideScalar(h).sub(e.c).applyQuaternion(_inv).normalize();
        _toCar.addScaledVector(templates.duck.fwd, 0.5).normalize();
        e.pupil.position.copy(e.c).addScaledVector(_toCar, R.eyes.r * 0.72);
      }
    } else if (p.kind === "musa") {
      const W = R.wave;
      const on = Math.max(0, 1 - Math.abs(dz) / W.reach);
      p.waveT += dt;
      const k = on * on * (3 - 2 * on);
      const w = Math.sin(p.waveT * W.hz * Math.PI * 2) * k;
      p.arm.uMusaArm.value = w * W.arm;
      p.arm.uMusaForearm.value = w * W.forearm;
    }
  }
  let farSide = 1; // the track's side away from the camera (its things face you from there)
  let pending = 0; // the way the car still has to go with the scroll (things placed past it)
  function placeRoad(items, width) {
    let z = carZ + pending + R.ahead;
    for (const item of items) {
      if (item === "ducks" && templates.duck) {
        // three in a row along the track, beside it
        const x = farSide * (width / 2 + R.ducksOut);
        for (let i = 0; i < R.ducks; i++) duckBeside(x, z + i * R.ducksApart);
        z += (R.ducks - 1) * R.ducksApart;
      } else if (item === "musa" && templates.musa) {
        musaBeside(farSide * (width / 2 + R.musaOut), z);
      } else if (item === "pyramid" && templates.cup) {
        const T = templates.cup;
        const h = P.roadSizes.cup;
        const r = (Math.max(T.size.x, T.size.z) * h) / 2;
        const step = 2 * r + R.gap;
        const n0 = R.pyramidRows;
        // a square pyramid, as in the kitchen: n × n cups per layer
        for (let layer = 0; layer < n0; layer++) {
          const n = n0 - layer;
          for (let i = 0; i < n * n; i++) {
            const x = ((i % n) - (n - 1) / 2) * step;
            const zz = z + (Math.floor(i / n) - (n - 1) / 2) * step;
            onRoad("cup", x, zz, h, { yaw: 0.4, lift: layer * (h + 0.004) });
          }
        }
        z += n0 * step;
      }
      z += R.every;
    }
  }

  const armed = new Map(); // section index → placed (until it leaves again)
  const queue = [];
  let clock = 0;

  return {
    templatesReady: ready,
    roadGroup,
    setView(v) {
      view = v;
    },
    setMouse(v) {
      mouseTarget = v ? v.clone() : null;
    },
    headingLine,
    /** Whether musa or a duck is still within `range` of the car (along the track): they're still in the scene. */
    besideNear(range) {
      return roadProps.some((p) => !p.body && Math.abs(p.z - carZ) < range);
    },
    /** Whether the car has hit section `i`'s pyramid. */
    crashedIn: (i) => crashed.has(i),
    /** Whether section `i`'s musa and ducks are out on the track and all left at least `range` behind the car. */
    besidePassed(i, range) {
      if (besideDone.has(i)) return true; // (kept: they're taken off the track farther back)
      const mine = roadProps.filter((p) => !p.body && p.section === i);
      const passed = mine.length > 0 && mine.every((p) => p.z < carZ - range);
      if (passed) besideDone.add(i);
      return passed;
    },
    /** How far the car's nose still is from the nearest pyramid it hasn't hit (along the track), or null. */
    hitGap() {
      let g = Infinity;
      for (const p of roadProps) {
        if (p.kind !== "cup" || !p.body || p.kicked || crashed.has(p.section)) continue;
        g = Math.min(g, p.body.position.z - carZ - (carHalf ? carHalf.z : 0));
      }
      return g === Infinity ? null : g;
    },
    /** `fn` called as the car hits a pyramid. */
    onCrash(fn) {
      onCrash = fn;
    },
    /** The meshes a rocket can hit: the text's boxes. */
    obstacles: () => [...colliders.values()].map((c) => c.mesh),
    /** A blast at `point` (world): the characters on the text within `radius` thrown out from it. */
    blast(point, radius, strength) {
      for (const p of textProps) {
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
    /**
     * Each frame. `car`: { half: Vector3 (its box, the track's frame), width (the track's), farSide (±1), cam (the camera
     * in the track's frame) }; `distance`: how far
     * it has driven along the track.
     */
    update(dt, t, { sections, sectionV, sectionIndexOf, distance, car }) {
      if (!view) return;
      clock += dt;
      syncColliders(dt, sectionIndexOf);

      // a section coming on screen: its drops on the text, its things on the track
      if (ready()) {
        sections.forEach((s, i) => {
          const v = sectionV[i] || 0;
          if (v > 0.85 && !armed.get(i)) {
            armed.set(i, true);
            (s.drop || []).forEach((kind, k) => queue.push({ at: clock + 0.25 + k * P.dropEvery, kind, section: i }));
            if (s.road) {
              placing = i;
              besideDone.delete(i);
              placeRoad(s.road, car.width);
            }
          } else if (v < 0.2 && armed.get(i)) {
            armed.set(i, false);
            crashed.delete(i);
            // its section gone: what it left on the track goes with it
            for (let k = roadProps.length - 1; k >= 0; k--) if (roadProps[k].section === i) removeRoadProp(k);
          }
        });
      }
      for (let k = queue.length - 1; k >= 0; k--) {
        const q = queue[k];
        if (q.at > clock) continue;
        queue.splice(k, 1);
        if ((sectionV[q.section] || 0) < 0.5) continue;
        const line = headingLine(q.section) || { left: -view.halfW * 0.6, right: view.halfW * 0.6 };
        dropOnText(q.kind, line.left + 0.4 + Math.random() * Math.max(line.right - line.left - 0.8, 0.1), view.halfH + P.dropFrom + Math.random() * 0.8);
      }

      // the mouse on the text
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
      textWorld.step(P.physics.step, Math.min(dt, 0.05), 6);
      for (const p of [...textProps]) {
        p.mesh.position.set(p.body.position.x, p.body.position.y, p.body.position.z);
        p.mesh.quaternion.set(p.body.quaternion.x, p.body.quaternion.y, p.body.quaternion.z, p.body.quaternion.w);
        if (p.body.position.y < -view.halfH - 4 || Math.abs(p.body.position.x) > view.halfW + 6) removeTextProp(p);
      }

      // the track: its width, the car driving on through what waits there
      farSide = car.farSide || 1;
      pending = car.pending || 0;
      if (car.cam) camPhys.set(car.cam.x, car.cam.y, car.cam.z + distance);
      const halfW = car.width / 2;
      if (Math.abs(halfW - floorHalf) > 0.01) {
        floor.shapes[0].halfExtents.x = halfW;
        floor.shapes[0].updateConvexPolyhedronRepresentation();
        floor.updateBoundingRadius();
        floor.aabbNeedsUpdate = true;
        floorHalf = halfW;
      }
      if (!carHalf || carHalf.distanceTo(car.half) > 0.01) {
        carBody.shapes.length = 0;
        carBody.shapeOffsets.length = 0;
        carBody.shapeOrientations.length = 0;
        carBody.addShape(new CANNON.Box(new CANNON.Vec3(car.half.x, car.half.y, car.half.z)));
        carHalf = car.half.clone();
      }
      carSpeed = (distance - carZ) / Math.max(dt, 1e-3);
      carZ = distance;
      carBody.velocity.set(0, 0, Math.min(Math.max(carSpeed, -60), 60));
      carBody.position.set(0, car.half.y, carZ);
      if (roadProps.length) roadWorld.step(P.physics.step, Math.min(dt, 0.05), 6);
      roadGroup.position.z = -carZ;
      for (let i = roadProps.length - 1; i >= 0; i--) {
        const p = roadProps[i];
        if (!p.body) {
          // turned to face the camera (their fronts always toward you; the ducks still look round at the car)
          if (car.cam) {
            const ang = Math.atan2(car.cam.x - p.mesh.position.x, car.cam.z + carZ - p.z);
            if (p.kind === "duck") p.face = ang - Math.atan2(templates.duck.fwd.x, templates.duck.fwd.z);
            else p.mesh.rotation.y = ang + R.musaTurn;
          }
          animateBeside(p, dt, t);
          // beside the track as it bends / climbs away past its straight (as aboutTrack.js's shader)
          const zr = p.z - carZ;
          const far = Math.max(Math.abs(zr) - (car.straight || 13), 0);
          p.mesh.position.x = p.x + (car.bend || 0) * far * far * 0.006 * Math.sign(zr);
          p.mesh.position.y = p.y0 + (car.hill || 0) * far * far * 0.003;
          if (p.z < carZ - R.besideBehind) removeRoadProp(i);
          continue;
        }
        p.mesh.position.set(p.body.position.x, p.body.position.y, p.body.position.z);
        p.mesh.quaternion.set(p.body.quaternion.x, p.body.quaternion.y, p.body.quaternion.z, p.body.quaternion.w);
        if (p.body.position.z < carZ - R.behind || p.body.position.y < -14) removeRoadProp(i);
      }
    },
  };
}
