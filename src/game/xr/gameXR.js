/**
 * VR on a Meta Quest (WebXR, immersive-vr), for every level. Only in the Quest's browser: anywhere else (desktop,
 * phones, tablets) nothing here runs and the game is exactly as it is — no button, no wrapper, no change.
 *
 * In the headset the level is shown at full size (a real room: its table at a real table's height) and you look
 * round with your head. Two views, the player's choice (B on the right controller switches):
 *   ROOM  where the game's camera is when you go in (its height, its way), standing still: the default
 *   CAR   behind the car, low, moving and turning with it (like the chase camera, "2")
 * Y (left controller) puts you back where the game's camera is now, facing its way.
 *
 * Driving: a stick (either) is the way to go, as you see it — push it the way you want the car to go and it turns
 * that way and drives (pushed further: faster); toward the car's back, it reverses (as the touch drive's finger
 * behind the car). A brakes. It sets the level's own keys (forward / reverse / left / right / brake), so each level
 * drives as it always does.
 *
 * How it renders: the level's own loop keeps running (its window frames are moved onto the headset's frames while
 * in VR), its post-processing is skipped (a headset can't take it), and once per frame the level's scene is drawn
 * to the headset from a camera of our own, on a rig placed and scaled in the level's world. The game's camera
 * itself is never moved, so nothing of the game's own camera logic changes.
 */

/** Tuning. */
export const GAME_XR = {
  tableHeightM: 0.75, // a real table's height: sets the level's scale (its table top above its floor)
  carLengthM: 0.35, // …or, if there's no floor to measure from, the car's real length
  nearM: 0.03, // the headset camera's near / far planes (metres)
  farM: 60, // was 400: a room is far smaller (more depth precision: no surfaces fighting)
  framebufferScale: 0.85, // the headset's resolution (× its own): fewer pixels, a steady frame rate
  // CAR view: behind the car, as the chase camera ("2"), in its length; a little softer (in a headset).
  carDistance: 2.35, // behind (× its length)
  carHeight: 0.85, // eye height above the car's base (× its length)
  carPosDamping: 20, // per second
  carYawDamping: 6, // per second
  // Controllers: a stick is the way to go (as the touch drive, TOUCH_DRIVE).
  stickDead: 0.2, // a stick counts as pushed past this
  speedCurve: 1.5, // speed = (push past the dead zone)^this
  fullSteerDeg: 45, // full steering lock at this heading error
  reverseConeDeg: 45, // pushed within ± this of the car's back → reverse
  reverseHysteresisDeg: 8, // once reversing, stay until past cone + this
  fullDuty: 0.97, // a duty above this holds the key down
  buttonOn: 0.5, // a button counts as pressed past this
  foveation: 1, // fixed foveation (0..1: more = faster, blurrier edges)
  msaaSamples: 4, // the headset's own anti-aliasing (the levels draw with none: they smooth edges in a pass that VR
  // skips; without it every thin edge shimmers). 0 = none
  shadowEvery: 2, // shadows drawn again every this many frames (they're the scene drawn again for each light)
  // In VR (each is undone on the way out):
  glassOpacity: 0.3, // glass (transmission) drawn as plain see-through at this opacity: transmission draws the
  // scene again for each eye
};

export const XR_VIEW = { ROOM: "room", CAR: "car" };

/** A headset's browser (by its user agent), or "?vr" in the address (to switch VR on where that isn't recognised). */
const XR_UA = /OculusBrowser|Quest|Oculus|Pico|Wolvic/i;
const XR_FORCE_PARAM = "vr";
const IS_QUEST =
  (typeof navigator !== "undefined" && XR_UA.test(navigator.userAgent || "")) ||
  (typeof location !== "undefined" && new URLSearchParams(location.search).has(XR_FORCE_PARAM));

/** The levels that can go into VR (each registers itself, see createGameXR); the one shown now is used. */
const _levels = new Set();
const _listeners = new Set();
let _supported = false;
let _checked = false; // the browser has answered whether it can do VR
let _presenting = false;
let _view = XR_VIEW.ROOM;

function notify() {
  for (const fn of _listeners) fn();
}

if (IS_QUEST && navigator.xr && navigator.xr.isSessionSupported) {
  navigator.xr
    .isSessionSupported("immersive-vr")
    .then((ok) => {
      _supported = !!ok;
      _checked = true;
      notify();
    })
    .catch(() => {
      _checked = true;
      notify();
    });
} else if (IS_QUEST) _checked = true; // no WebXR here at all

// ---------------------------------------------------------------------------------------------------------------
// On the Quest only: its errors shown on the page (bottom, small), so they can be read without a debugger.
// Nothing shows until there's an error.
// ---------------------------------------------------------------------------------------------------------------
const XR_ERROR_LINES = 6; // the last few kept
if (IS_QUEST && typeof window !== "undefined" && typeof document !== "undefined") {
  const lines = [];
  let box = null;
  const show = (msg) => {
    lines.push(String(msg).slice(0, 300));
    while (lines.length > XR_ERROR_LINES) lines.shift();
    if (!box && document.body) {
      box = document.createElement("pre");
      box.style.cssText =
        "position:fixed;left:8px;right:8px;bottom:60px;z-index:100;max-height:40vh;overflow:auto;margin:0;padding:8px;" +
        "font:11px/1.4 monospace;color:#ffb4b4;background:rgba(20,0,0,.85);border-radius:8px;white-space:pre-wrap;pointer-events:none";
      document.body.appendChild(box);
    }
    if (box) box.textContent = lines.join("\n");
  };
  window.addEventListener("error", (e) => show("error: " + (e.message || e.error)));
  window.addEventListener("unhandledrejection", (e) => show("promise: " + ((e.reason && e.reason.message) || e.reason)));
  const origError = console.error.bind(console);
  console.error = (...args) => {
    origError(...args);
    show(args.map((x) => (x && x.message) || x).join(" "));
  };
  document.addEventListener("webglcontextlost", () => show("WebGL context lost (out of GPU memory?)"), true);
}

// ---------------------------------------------------------------------------------------------------------------
// The levels' window frames, onto the headset's frames while in VR (the Quest holds window frames back in VR).
// Installed on the Quest only.
// ---------------------------------------------------------------------------------------------------------------
const _raf = { installed: false, inXr: false, nextId: 1, pending: new Map(), native: null, nativeCancel: null };
if (IS_QUEST && typeof window !== "undefined" && window.requestAnimationFrame) {
  _raf.installed = true;
  _raf.native = window.requestAnimationFrame.bind(window);
  _raf.nativeCancel = window.cancelAnimationFrame.bind(window);
  const schedule = (id, entry) => {
    entry.nativeId = _raf.native((t) => {
      _raf.pending.delete(id);
      entry.cb(t);
    });
  };
  window.requestAnimationFrame = (cb) => {
    const id = _raf.nextId++;
    const entry = { cb, nativeId: null };
    _raf.pending.set(id, entry);
    if (!_raf.inXr) schedule(id, entry);
    return id;
  };
  window.cancelAnimationFrame = (id) => {
    const e = _raf.pending.get(id);
    if (!e) return;
    if (e.nativeId != null) _raf.nativeCancel(e.nativeId);
    _raf.pending.delete(id);
  };
  _raf.toXr = () => {
    _raf.inXr = true;
    for (const e of _raf.pending.values()) {
      if (e.nativeId != null) _raf.nativeCancel(e.nativeId);
      e.nativeId = null;
    }
  };
  _raf.fromXr = () => {
    _raf.inXr = false;
    for (const [id, e] of _raf.pending) if (e.nativeId == null) schedule(id, e);
  };
  /** Runs the frames due (asked for before this one), on the headset's frame. */
  _raf.flush = (t) => {
    const due = [];
    for (const [id, e] of _raf.pending) if (e.nativeId == null) due.push([id, e]);
    for (const [id] of due) _raf.pending.delete(id);
    for (const [, e] of due) {
      try {
        e.cb(t);
      } catch (err) {
        console.error(err);
      }
    }
  };
}

// ---------------------------------------------------------------------------------------------------------------
// For the page (the "Enter VR" button) and the levels.
// ---------------------------------------------------------------------------------------------------------------

/** VR can be offered here (the Quest's browser, VR supported, a level shown). */
export function isXrAvailable() {
  return IS_QUEST && _supported && !!activeLevel();
}
/**
 * For the button (headset browsers only; "off" anywhere else):
 *   "ready"        VR can start
 *   "loading"      still checking, or the level isn't loaded yet
 *   "unsupported"  this browser can't do VR (no WebXR, or not on a secure https page)
 */
export function getXrStatus() {
  if (!IS_QUEST) return "off";
  if (_checked && !_supported) return "unsupported";
  if (!_checked || !activeLevel()) return "loading";
  return "ready";
}
export function isXrPresenting() {
  return _presenting;
}
export function isQuestBrowser() {
  return IS_QUEST;
}
export function getXrView() {
  return _view;
}
export function subscribeXr(fn) {
  _listeners.add(fn);
  return () => _listeners.delete(fn);
}
function activeLevel() {
  for (const L of _levels) if (L.isActive()) return L;
  return null;
}
/** Into VR, on the level shown (from a click: the browser asks for that). */
export async function enterXr() {
  const L = activeLevel();
  if (!L || _presenting || !navigator.xr) return false;
  try {
    const session = await navigator.xr.requestSession("immersive-vr", { optionalFeatures: ["local-floor", "bounded-floor"] });
    await L.start(session);
    return true;
  } catch (err) {
    console.error("VR:", err);
    return false;
  }
}

/**
 * A level registers itself (once, when it's built). On anything but a Quest this does nothing.
 *   THREE, renderer, scene
 *   getCamera()     the game's camera now (its pose: where the ROOM view starts; its layers)
 *   getCar(), getAngle(), getCarLength()   the player's car, its heading (forward = (sin, cos)), its length
 *   getKeys()       the level's input (forward / reverse / left / right / brake), as the keyboard writes it
 *   getTableY()     the table top's height (world)
 *   getRoot()       the level's model (its lowest point: the floor)
 *   isActive()      the level is the one shown
 *   getUnitsPerMetre()  optional: the level's own scale (when its table isn't a table's height off its floor)
 */
export function createGameXR({ THREE, renderer, scene, getCamera, getCar, getAngle, getCarLength, getKeys, getTableY, getRoot, isActive, getUnitsPerMetre = null, settings = GAME_XR }) {
  if (!IS_QUEST || !_raf.installed) return null;
  const S = settings;
  const rig = new THREE.Group(); // the player's place in the level (its scale: the level's units per metre)
  const eye = new THREE.PerspectiveCamera(70, 1, 0.1, 1000); // the headset's camera, on the rig
  rig.add(eye);
  const st = {
    session: null,
    scale: 1, // world units per metre
    floorY: 0,
    yaw: 0, // the rig's turn
    pos: new THREE.Vector3(),
    carYaw: 0,
    fresh: true,
    drive: { wrote: false, reversing: false, dThrottle: 0, dSteer: 0 },
    undo: [], // what VR changed in the level (restored on the way out)
    head: new THREE.Vector3(0, 1.2, 0), // the head in the rig (metres: the headset's own floor space), this frame
    headQ: new THREE.Quaternion(),
    bWas: false,
    yWas: false,
  };
  const _v = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _e = new THREE.Euler(0, 0, 0, "YXZ");
  const _up = new THREE.Vector3(0, 1, 0);
  const _box = new THREE.Box3();
  let origRender = null;

  /** The level's units per metre: its table top above its floor = a real table's height. */
  function measure() {
    const root = getRoot();
    const tableY = getTableY();
    let floorY = null;
    if (root) {
      _box.setFromObject(root);
      if (!_box.isEmpty()) floorY = _box.min.y;
    }
    const carLen = Math.max(1e-4, getCarLength() || 0);
    let scale = floorY != null && Number.isFinite(tableY) && tableY - floorY > carLen ? (tableY - floorY) / S.tableHeightM : carLen / S.carLengthM;
    const own = getUnitsPerMetre ? getUnitsPerMetre() : null;
    if (Number.isFinite(own) && own > 0) scale = own;
    if (!Number.isFinite(scale) || scale <= 0) scale = 1;
    st.scale = scale;
    st.floorY = floorY != null ? floorY : (Number.isFinite(tableY) ? tableY - S.tableHeightM * scale : 0);
  }

  /** The head (in the rig, metres) and its turn, this frame (the headset's pose). */
  function readHead() {
    const frame = renderer.xr.getFrame && renderer.xr.getFrame();
    const space = renderer.xr.getReferenceSpace && renderer.xr.getReferenceSpace();
    const pose = frame && space ? frame.getViewerPose(space) : null;
    if (!pose) return;
    const p = pose.transform.position;
    const o = pose.transform.orientation;
    st.head.set(p.x, p.y, p.z);
    st.headQ.set(o.x, o.y, o.z, o.w);
  }
  function headLocal(out) {
    return out.copy(st.head);
  }
  function headYawLocal() {
    _e.setFromQuaternion(st.headQ, "YXZ");
    return _e.y;
  }
  /** Puts the rig so the head is at world point `p`, facing `yaw` (the head's own turn counted out). */
  function placeHeadAt(p, yaw) {
    st.yaw = yaw - headYawLocal();
    rig.scale.setScalar(st.scale);
    rig.quaternion.setFromAxisAngle(_up, st.yaw);
    headLocal(_v).multiplyScalar(st.scale).applyQuaternion(rig.quaternion);
    rig.position.set(p.x - _v.x, p.y - _v.y, p.z - _v.z);
    rig.updateMatrixWorld(true);
  }
  /** ROOM view: the head where the game's camera is now, facing its way. */
  function recenterRoom() {
    const cam = getCamera();
    if (!cam) return;
    cam.updateMatrixWorld(true);
    cam.getWorldPosition(_v);
    const p = _v.clone();
    cam.getWorldQuaternion(_q);
    _e.setFromQuaternion(_q, "YXZ");
    placeHeadAt(p, _e.y);
  }
  function updateCarView(dt) {
    const car = getCar();
    if (!car) return;
    const L = Math.max(1e-4, getCarLength() || 0);
    const heading = getAngle() || 0;
    const k = (r) => 1 - Math.exp(-r * Math.min(dt, 0.1));
    if (st.fresh) {
      st.carYaw = heading;
    } else {
      let dy = heading - st.carYaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      st.carYaw += dy * k(S.carYawDamping);
    }
    car.getWorldPosition(_v);
    const target = new THREE.Vector3(_v.x - Math.sin(st.carYaw) * S.carDistance * L, _v.y + S.carHeight * L, _v.z - Math.cos(st.carYaw) * S.carDistance * L);
    if (st.fresh) st.pos.copy(target);
    else st.pos.lerp(target, k(S.carPosDamping));
    st.fresh = false;
    // The camera looks down its -z: facing the car's way is its heading + π.
    placeHeadAt(st.pos, st.carYaw + Math.PI);
  }
  function setView(v) {
    _view = v;
    st.fresh = true;
    if (v === XR_VIEW.ROOM) recenterRoom();
    notify();
  }

  // --- The controllers: a stick is the way to go (as the touch drive), into the level's own keys ---
  const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const DEG = Math.PI / 180;
  function duty(acc, amount) {
    if (amount >= S.fullDuty) return [acc, true];
    if (amount <= 0) return [acc, false];
    acc += amount;
    return acc >= 1 ? [acc - 1, true] : [acc, false];
  }
  function writeKeys(fwd, rev, left, right, brake) {
    const k = getKeys && getKeys();
    if (!k) return;
    k.forward = fwd;
    k.reverse = rev;
    k.left = left;
    k.right = right;
    k.brake = brake;
    st.drive.wrote = fwd || rev || left || right || brake;
  }
  function releaseKeys() {
    if (st.drive.wrote) writeKeys(false, false, false, false, false);
    st.drive.wrote = false;
    st.drive.reversing = false;
  }
  /** The head's turn in the world (the way you look, flat). */
  function viewYaw() {
    return st.yaw + headYawLocal();
  }
  function pollControllers() {
    const session = st.session;
    if (!session) return;
    let sx = 0, sy = 0, a = false, b = false, y = false;
    for (const src of session.inputSources) {
      const gp = src.gamepad;
      if (!gp) continue;
      const ax = gp.axes || [];
      const x = ax.length >= 4 ? ax[2] : ax[0] || 0;
      const z = ax.length >= 4 ? ax[3] : ax[1] || 0;
      if (Math.hypot(x, z) > Math.hypot(sx, sy)) {
        sx = x; // the stick pushed further of the two
        sy = z;
      }
      const btn = (i) => (gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0);
      if (src.handedness === "left") y = btn(5) > S.buttonOn;
      else if (src.handedness === "right") {
        a = btn(4) > S.buttonOn;
        b = btn(5) > S.buttonOn;
      }
    }
    if (b && !st.bWas) setView(_view === XR_VIEW.ROOM ? XR_VIEW.CAR : XR_VIEW.ROOM);
    st.bWas = b;
    if (y && !st.yWas) setView(XR_VIEW.ROOM);
    st.yWas = y;

    const D = st.drive;
    const push = Math.min(1, Math.hypot(sx, sy));
    const progress = Math.max(0, (push - S.stickDead) / (1 - S.stickDead));
    if (progress <= 0 || !getCar()) {
      D.dThrottle = D.dSteer = 0;
      D.reversing = false;
      if (D.wrote || a) writeKeys(false, false, false, false, a);
      return;
    }
    // The stick's way, as you look: up = ahead of you, right = to your right (the camera looks down its -z).
    const yaw = viewYaw();
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw); // ahead
    const rx = Math.cos(yaw), rz = -Math.sin(yaw); // right
    const dx = fx * -sy + rx * sx;
    const dz = fz * -sy + rz * sx;
    const target = Math.atan2(dx, dz); // the car's convention: forward = (sin, cos)
    const heading = getAngle() || 0;
    const delta = wrap(target - heading);
    const behind = Math.PI - Math.abs(delta); // 0 = straight behind the car
    D.reversing = behind < (S.reverseConeDeg + (D.reversing ? S.reverseHysteresisDeg : 0)) * DEG;
    const err = D.reversing ? wrap(target - (heading + Math.PI)) : delta;
    const steerAmount = Math.min(1, Math.abs(err) / (S.fullSteerDeg * DEG));
    const steerLeft = D.reversing ? err < 0 : err > 0; // as the touch drive: err > 0 → "left" turns the heading up
    let fwd, steer;
    [D.dThrottle, fwd] = duty(D.dThrottle, Math.pow(progress, S.speedCurve));
    [D.dSteer, steer] = duty(D.dSteer, steerAmount);
    writeKeys(fwd && !D.reversing, fwd && D.reversing, steer && steerLeft, steer && !steerLeft, a);
  }

  // --- What VR changes in the level (undone on the way out) ---
  /** Mirrors hidden (they'd need the scene drawn again for each eye; an old picture swims), glass made plain. */
  function adaptLevelForXr() {
    st.undo.length = 0;
    scene.traverse((o) => {
      if (o.isReflector) {
        st.undo.push(() => (o.visible = o.userData.__xrWasVisible));
        o.userData.__xrWasVisible = o.visible;
        o.userData.__xrHide = true;
      }
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      for (const m of mats) {
        if (!m || !(m.transmission > 0) || m.userData.__xrGlass) continue;
        const was = { transmission: m.transmission, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite };
        m.userData.__xrGlass = true;
        st.undo.push(() => {
          Object.assign(m, was);
          delete m.userData.__xrGlass;
          m.needsUpdate = true;
        });
        m.transmission = 0;
        m.transparent = true;
        m.opacity = Math.min(m.opacity, S.glassOpacity);
        m.depthWrite = false;
        m.needsUpdate = true;
      }
    });
  }
  /** Every frame: the mirrors stay hidden (the level may show them again). */
  function keepAdapted() {
    scene.traverse((o) => {
      if (o.userData.__xrHide) o.visible = false;
    });
  }
  function undoLevelAdapt() {
    scene.traverse((o) => {
      if (o.userData.__xrHide) delete o.userData.__xrHide;
    });
    for (let i = st.undo.length - 1; i >= 0; i--) st.undo[i]();
    st.undo.length = 0;
  }

  /**
   * The headset cameras see the game camera's layers too: three.js gives them only 0 and an eye's own (1 left,
   * 2 right), and the levels light and show things on others (the desk's shadow lights, the car lights' glow…).
   */
  function syncLayers(camXR, mask) {
    camXR.layers.mask = mask | 0b110;
    const cams = camXR.cameras || [];
    for (let i = 0; i < cams.length; i++) cams[i].layers.mask = (mask & ~0b110) | (1 << (i + 1));
  }

  /**
   * The headset camera's culling frustum (the two eyes' union), done again (three.js's own mixes the scaled and the
   * unscaled: its near plane landed ~1 m out in front, and everything nearer wasn't drawn). After unscaleEyes, so all
   * in world units.
   */
  const _pL = new THREE.Vector3();
  const _pR = new THREE.Vector3();
  function fixCullingFrustum(camXR) {
    const cams = camXR.cameras;
    if (!cams || cams.length < 2) return;
    const L = cams[0];
    const R = cams[1];
    _pL.setFromMatrixPosition(L.matrixWorld);
    _pR.setFromMatrixPosition(R.matrixWorld);
    const ipd = _pL.distanceTo(_pR); // world units
    const pl = L.projectionMatrix.elements;
    const pr = R.projectionMatrix.elements;
    const near = pl[14] / (pl[10] - 1);
    const far = pl[14] / (pl[10] + 1);
    const topFov = (pl[9] + 1) / pl[5];
    const bottomFov = (pl[9] - 1) / pl[5];
    const leftFov = (pl[8] - 1) / pl[0];
    const rightFov = (pr[8] + 1) / pr[0];
    const zOffset = ipd / (-leftFov + rightFov);
    const xOffset = zOffset * -leftFov;
    L.matrixWorld.decompose(camXR.position, camXR.quaternion, camXR.scale);
    camXR.translateX(xOffset);
    camXR.translateZ(zOffset);
    camXR.matrixWorld.compose(camXR.position, camXR.quaternion, camXR.scale);
    camXR.matrixWorldInverse.copy(camXR.matrixWorld).invert();
    const near2 = near + zOffset;
    const far2 = far + zOffset;
    const left2 = near * leftFov - xOffset;
    const right2 = near * rightFov + (ipd - xOffset);
    const top2 = ((topFov * far) / far2) * near2;
    const bottom2 = ((bottomFov * far) / far2) * near2;
    camXR.projectionMatrix.makePerspective(left2, right2, top2, bottom2, near2, far2);
    camXR.projectionMatrixInverse.copy(camXR.projectionMatrix).invert();
    camXR.near = near2;
    camXR.far = far2;
  }

  /**
   * The eyes' view without the rig's scale, their depth range in world units instead (the same picture). With the
   * scale in the view, everything the shaders work out in view space was in metres against the level's units: the
   * lights' reach (wrong colours), fog, and the particles' size (sparks, smoke, glow drawn as huge squares — heavy).
   */
  const _ep = new THREE.Vector3();
  const _eq = new THREE.Quaternion();
  const _es = new THREE.Vector3();
  function unscaleEyes(camXR) {
    const k = st.scale;
    for (const c of camXR.cameras || []) {
      c.matrixWorld.decompose(_ep, _eq, _es);
      _es.set(1, 1, 1);
      c.matrixWorld.compose(_ep, _eq, _es);
      c.matrixWorldInverse.copy(c.matrixWorld).invert();
      c.projectionMatrix.elements[14] *= k; // near and far × k (the rest of a projection is angles only)
      c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
      c.near = S.nearM * k;
      c.far = S.farM * k;
    }
  }

  /**
   * The headset's anti-aliasing: three.js gives the headset's frame 4× MSAA only when the level's canvas has it, and
   * then turns it off again when the headset hands over its own depth. Here: MSAA on (the GPU's own, nearly free
   * on a Quest), with three's own depth buffer (as when the headset says it ignores depth).
   */
  let _origSetRTT = null;
  function patchXrAntialias() {
    if (!(S.msaaSamples > 0) || !renderer.extensions.has("WEBGL_multisampled_render_to_texture")) return;
    _origSetRTT = renderer.setRenderTargetTextures;
    renderer.setRenderTargetTextures = function (rt, color, depth) {
      if (rt && rt.isXRRenderTarget) {
        rt.samples = S.msaaSamples;
        depth = undefined;
      }
      return _origSetRTT.call(this, rt, color, depth);
    };
  }
  function unpatchXrAntialias() {
    if (_origSetRTT) renderer.setRenderTargetTextures = _origSetRTT;
    _origSetRTT = null;
  }

  /** Shadows every S.shadowEvery frames (only when the level leaves them to update on their own). */
  const _shadow = { owned: false, n: 0 };
  function startShadowPacing() {
    _shadow.owned = S.shadowEvery > 1 && renderer.shadowMap.autoUpdate;
    _shadow.n = 0;
    if (_shadow.owned) renderer.shadowMap.autoUpdate = false;
  }
  function paceShadows() {
    if (!_shadow.owned) return;
    if (_shadow.n++ % S.shadowEvery === 0) renderer.shadowMap.needsUpdate = true;
  }
  function stopShadowPacing() {
    if (_shadow.owned) renderer.shadowMap.autoUpdate = true;
    _shadow.owned = false;
  }

  // --- Rendering in VR: only the level's scene, once a frame, from the rig's camera ---
  let _xrTarget = null;
  function patchedRender(sc, cam) {
    const rt = renderer.getRenderTarget();
    if (sc && sc.isMesh) return; // a post-processing pass (a full-screen quad): skipped in VR
    if (sc === scene) return; // the level's own passes (post-processing, screen feeds, mirrors): skipped in VR
    if (rt && !rt.isXRRenderTarget) {
      // another scene into a texture (a screen's picture): as it always is, not in stereo
      const xrOn = renderer.xr.enabled;
      renderer.xr.enabled = false;
      try {
        origRender(sc, cam);
      } finally {
        renderer.xr.enabled = xrOn;
      }
    }
  }
  function onXrFrame(t) {
    _xrTarget = renderer.getRenderTarget(); // the headset's (three sets it for this frame)
    _raf.flush(t); // the level's own frame (its game, its camera, its passes — those skipped)
    const dt = st.lastT != null ? (t - st.lastT) / 1000 : 0;
    st.lastT = t;
    readHead();
    pollControllers();
    if (_view === XR_VIEW.CAR) updateCarView(dt);
    else if (st.fresh) {
      st.fresh = false;
      recenterRoom();
    }
    if (!_xrTarget || !_xrTarget.isXRRenderTarget) return; // no pose this frame: nothing to draw
    const cam = getCamera();
    const mask = cam ? cam.layers.mask : 1;
    eye.layers.mask = mask;
    keepAdapted();
    renderer.setRenderTarget(_xrTarget);
    renderer.clear(true, true, true); // a clean frame each time (whatever the level left autoClear at)
    renderer.xr.updateCamera(eye); // the eyes from this frame's pose (auto update is off: the frustum is fixed after)
    const camXR = renderer.xr.getCamera();
    unscaleEyes(camXR);
    fixCullingFrustum(camXR);
    paceShadows();
    syncLayers(camXR, mask);
    origRender(scene, eye);
  }

  async function start(session) {
    measure();
    st.session = session;
    st.fresh = true;
    st.lastT = null;
    _view = XR_VIEW.ROOM;
    eye.near = S.nearM;
    eye.far = S.farM;
    rig.scale.setScalar(st.scale);
    adaptLevelForXr();
    renderer.xr.enabled = true;
    if (renderer.xr.setFramebufferScaleFactor) renderer.xr.setFramebufferScaleFactor(S.framebufferScale);
    renderer.xr.cameraAutoUpdate = false; // updated in onXrFrame, then its frustum fixed
    renderer.xr.setReferenceSpaceType("local-floor");
    patchXrAntialias();
    startShadowPacing();
    try {
      await renderer.xr.setSession(session);
    } catch (e) {
      unpatchXrAntialias();
      stopShadowPacing();
      throw e;
    }
    if (renderer.xr.setFoveation) renderer.xr.setFoveation(S.foveation);
    origRender = renderer.render.bind(renderer);
    renderer.render = patchedRender;
    _raf.toXr();
    _presenting = true;
    renderer.xr.setAnimationLoop(onXrFrame); // the headset's frames only (the renderer's own would add window frames)
    session.addEventListener("end", stop, { once: true });
    notify();
  }
  function stop() {
    if (!st.session) return;
    st.session = null;
    renderer.xr.setAnimationLoop(null);
    releaseKeys();
    if (origRender) renderer.render = origRender;
    origRender = null;
    renderer.xr.enabled = false;
    renderer.xr.cameraAutoUpdate = true;
    undoLevelAdapt();
    unpatchXrAntialias();
    stopShadowPacing();
    _presenting = false;
    _raf.fromXr();
    _view = XR_VIEW.ROOM;
    window.dispatchEvent(new Event("resize")); // the level's own size back
    notify();
  }

  const level = { isActive, start };
  _levels.add(level);
  notify();
  return {
    /** For checks (no VR needed): the level's scale and floor as VR would use them. */
    measure() {
      measure();
      return { unitsPerMetre: st.scale, floorY: st.floorY };
    },
  };
}
