/**
 * The about page's characters from the game's rooms, and their physics (cannon-es), in two worlds:
 *  - On the track (`road` in aboutContent.js): as a section comes on screen, what it lists waits on the track ahead
 *    of the car (the rooms' order: the office's ducks and musa, the kitchen's cup pyramid) and the car runs into it
 *    as it drives: each thing it hits is thrown up and aside, and off the track's edges they fall away. In the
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
  roadSizes: { duck: 0.7, musa: 1.5, cup: 0.36 }, // on the track: their height (the car's frame: it's 3.6 long)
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
    pyramidRows: 4, // the cup pyramid: n × n cups at its base
    gap: 0.01,
    behind: 20, // gone this far behind the car
    kick: { up: [4, 8], side: [2, 5], forward: 1.25, spin: 9 }, // a thing the car hits: thrown up (units/s), aside, ahead (× the car's speed), spun (rad/s)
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
  const carBody = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, allowSleep: false });
  roadWorld.addBody(carBody);
  let carHalf = null;
  let carZ = 0; // the car's place along the track (the distance it has driven)
  let carSpeed = 0;
  carBody.addEventListener("collide", (e) => {
    const other = e.body;
    const p = roadProps.find((x) => x.body === other);
    if (!p || p.kicked) return;
    p.kicked = true;
    const side = Math.sign(other.position.x || Math.random() - 0.5) || 1;
    const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
    const sp = Math.max(carSpeed, 3);
    other.wakeUp();
    other.velocity.set(side * rnd(R.kick.side), rnd(R.kick.up), sp * R.kick.forward + Math.random() * 2);
    other.angularVelocity.set((Math.random() - 0.5) * R.kick.spin, (Math.random() - 0.5) * R.kick.spin, (Math.random() - 0.5) * R.kick.spin);
  });

  function onRoad(kind, x, z, h, opts = {}) {
    if (!templates[kind]) return;
    const { mesh, body } = make(kind, h, opts.yaw ?? Math.random() * Math.PI * 2);
    body.position.set(x, h / 2 + 0.002 + (opts.lift || 0), z);
    body.allowSleep = true;
    body.sleep();
    roadWorld.addBody(body);
    roadGroup.add(mesh);
    roadProps.push({ body, mesh, kicked: false, section: placing });
  }

  let placing = -1; // the section whose things are being placed
  function removeRoadProp(i) {
    const p = roadProps[i];
    roadWorld.removeBody(p.body);
    roadGroup.remove(p.mesh);
    roadProps.splice(i, 1);
  }
  function placeRoad(items, width) {
    let z = carZ + R.ahead;
    for (const item of items) {
      if (item === "ducks") {
        for (let i = 0; i < R.ducks; i++) {
          onRoad("duck", (Math.random() - 0.5) * width * 0.5, z, P.roadSizes.duck, { yaw: Math.PI + (Math.random() - 0.5) * 1.4 });
          z += R.every * 0.6;
        }
      } else if (item === "musa") {
        onRoad("musa", (Math.random() < 0.5 ? -1 : 1) * width * 0.12, z, P.roadSizes.musa, { yaw: Math.PI + (Math.random() - 0.5) * 0.8 });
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
     * Each frame. `car`: { half: Vector3 (its box, the track's frame), width (the track's) }; `distance`: how far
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
              placeRoad(s.road, car.width);
            }
          } else if (v < 0.2 && armed.get(i)) {
            armed.set(i, false);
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
        p.mesh.position.set(p.body.position.x, p.body.position.y, p.body.position.z);
        p.mesh.quaternion.set(p.body.quaternion.x, p.body.quaternion.y, p.body.quaternion.z, p.body.quaternion.w);
        if (p.body.position.z < carZ - R.behind || p.body.position.y < -14) removeRoadProp(i);
      }
    },
  };
}
