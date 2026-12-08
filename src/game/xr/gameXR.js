/**
 * VR on a Meta Quest (WebXR, immersive-vr), for every level. Only in the Quest's browser: anywhere else (desktop,
 * phones, tablets) nothing here runs and the game is exactly as it is — no button, no wrapper, no change.
 *
 * In the headset the level is shown at full size (a real room: its table at a real table's height) and you look
 * round with your head. Two views, the player's choice (B on the right controller switches):
 *   ROOM  where the game's camera is when you go in (its height, its way), standing still: the default
 *   CAR   behind the car, low, moving and turning with it (like the chase camera, "2")
 * Y (left controller) puts you back where the game's camera is now, facing its way; the right stick turns you
 * (in steps, ROOM view).
 *
 * Driving with the controllers: the left stick (forward / back / steer), or the right trigger forward and the left
 * trigger back; A brakes. They press the level's own keys (arrows, Space), so each level drives as it always does.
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
  farM: 400,
  // CAR view: behind the car, as the chase camera ("2"), in its length; a little softer (in a headset).
  carDistance: 2.35, // behind (× its length)
  carHeight: 0.85, // eye height above the car's base (× its length)
  carPosDamping: 20, // per second
  carYawDamping: 6, // per second
  // Controllers.
  stickDead: 0.4, // a stick counts as pushed past this
  triggerOn: 0.35, // a trigger counts as pressed past this
  snapTurnDeg: 30, // the right stick's turn step (ROOM view)
  snapTurnOn: 0.7, // …pushed past this
  snapTurnOff: 0.3, // …and back under this before the next step
  foveation: 1, // fixed foveation (0..1: more = faster, blurrier edges)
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
 *   getTableY()     the table top's height (world)
 *   getRoot()       the level's model (its lowest point: the floor)
 *   isActive()      the level is the one shown
 *   getUnitsPerMetre()  optional: the level's own scale (when its table isn't a table's height off its floor)
 */
export function createGameXR({ THREE, renderer, scene, getCamera, getCar, getAngle, getCarLength, getTableY, getRoot, isActive, getUnitsPerMetre = null, settings = GAME_XR }) {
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
    keys: {}, // the level's keys held by the controllers
    head: new THREE.Vector3(0, 1.2, 0), // the head in the rig (metres: the headset's own floor space), this frame
    headQ: new THREE.Quaternion(),
    snapReady: true,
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

  // --- The controllers press the level's own keys ---
  function setKey(code, on) {
    if (!!st.keys[code] === on) return;
    st.keys[code] = on;
    const key = code === "Space" ? " " : code;
    document.dispatchEvent(new KeyboardEvent(on ? "keydown" : "keyup", { code, key, bubbles: true, cancelable: true }));
  }
  function releaseKeys() {
    for (const code of Object.keys(st.keys)) setKey(code, false);
  }
  function pollControllers() {
    const session = st.session;
    if (!session) return;
    let lx = 0, ly = 0, rx = 0, lt = 0, rt = 0, a = false, b = false, y = false;
    for (const src of session.inputSources) {
      const gp = src.gamepad;
      if (!gp) continue;
      const ax = gp.axes || [];
      const sx = ax.length >= 4 ? ax[2] : ax[0] || 0;
      const sy = ax.length >= 4 ? ax[3] : ax[1] || 0;
      const btn = (i) => (gp.buttons[i] ? gp.buttons[i].value || (gp.buttons[i].pressed ? 1 : 0) : 0);
      if (src.handedness === "left") {
        lx = sx;
        ly = sy;
        lt = btn(0);
        y = btn(5) > 0.5;
      } else if (src.handedness === "right") {
        rx = sx;
        rt = btn(0);
        a = btn(4) > 0.5;
        b = btn(5) > 0.5;
      }
    }
    setKey("ArrowUp", ly < -S.stickDead || rt > S.triggerOn);
    setKey("ArrowDown", ly > S.stickDead || lt > S.triggerOn);
    setKey("ArrowLeft", lx < -S.stickDead);
    setKey("ArrowRight", lx > S.stickDead);
    setKey("Space", a);
    if (b && !st.bWas) setView(_view === XR_VIEW.ROOM ? XR_VIEW.CAR : XR_VIEW.ROOM);
    st.bWas = b;
    if (y && !st.yWas) setView(XR_VIEW.ROOM);
    st.yWas = y;
    // Turning in steps (ROOM view), round the head.
    if (_view === XR_VIEW.ROOM) {
      if (st.snapReady && Math.abs(rx) > S.snapTurnOn) {
        st.snapReady = false;
        const head = rig.localToWorld(headLocal(_v.clone()));
        const yaw = st.yaw + headYawLocal();
        placeHeadAt(head, yaw - Math.sign(rx) * THREE.MathUtils.degToRad(S.snapTurnDeg));
      } else if (Math.abs(rx) < S.snapTurnOff) st.snapReady = true;
    }
  }

  /**
   * The headset camera's culling frustum (the two eyes' union), done again in one unit. three.js works it out with
   * the eyes' distance in world units but the eyes' own projection in theirs: with the rig scaled (the level's units
   * per metre) its near plane landed ~1 m out in front, and everything nearer (most of a desk) wasn't drawn.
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
    const k = st.scale;
    const ipdW = _pL.distanceTo(_pR); // world
    const ipd = ipdW / k; // the eyes' own (metres)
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
    camXR.translateX(xOffset * k); // a translation isn't scaled: in world units
    camXR.translateZ(zOffset * k);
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
    if (cam) eye.layers.mask = cam.layers.mask;
    renderer.setRenderTarget(_xrTarget);
    renderer.xr.updateCamera(eye); // the eyes from this frame's pose (auto update is off: the frustum is fixed after)
    fixCullingFrustum(renderer.xr.getCamera());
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
    renderer.xr.enabled = true;
    renderer.xr.cameraAutoUpdate = false; // updated in onXrFrame, then its frustum fixed
    renderer.xr.setReferenceSpaceType("local-floor");
    await renderer.xr.setSession(session);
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
