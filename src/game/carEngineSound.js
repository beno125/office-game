/**
 * Car engine sound (Web Audio), built from four clips cut from one engine recording:
 *  - start: the engine cranking and catching, played once when gameplay begins;
 *  - idle:  a steady idle loop, sped up with the car's speed;
 *  - rev:   a high-revs loop, faded in as the car speeds up;
 *  - decel: revs falling, played when the gas is let go at speed.
 * Browsers only play sound after a click or key press, so the start waits for the first one.
 */

export const CAR_ENGINE_SOUND = {
  volume: 0.32, // master volume
  idleVolume: 0.75, // idle loop volume at a standstill
  idleRateTop: 1.7, // idle loop playback rate at top speed (1 = recorded pitch)
  revRateLow: 0.8, // rev loop playback rate where it starts to fade in
  revRateTop: 1.2, // rev loop playback rate at top speed
  revFrom: 0.12, // speed share (0..1 of max speed) where the rev loop starts fading in
  revFull: 0.75, // speed share where the rev loop is at full volume and the idle loop is quiet
  idleAtTop: 0.25, // idle loop volume left at top speed, under the rev loop
  // Gearbox: revs (0..1) climb with the speed through 4 gears and drop at each of the 3 upshifts; in top gear
  // they settle and stay steady. Revs never jump up while coasting (no downshift blips).
  gearEnds: [0.22, 0.45, 0.7, 1], // speed share (0..1 of max speed) where each gear ends
  gearRevs: [0, 0.88], // 1st gear: revs at its start and end
  shiftRevs: [0.48, 0.88], // 2nd and 3rd gears: revs right after the upshift and at the gear's end
  topRevs: [0.48, 0.8], // 4th (top) gear: revs after the upshift and at top speed
  gasLaunch: 0.35, // revs at least this in 1st gear while the gas is held, so pressing it revs up at once
  riseRate: 14, // how fast the revs follow when they rise (1/s): ~0.07 s, heard as instant
  shiftRate: 9, // how fast they drop at an upshift (1/s): a short, crisp drop
  fallRate: 2.2, // how fast they fall otherwise (1/s): the engine winds down
  revLayers: 2, // copies of the short rev loop, spread evenly over it, so its own swell is not heard repeating
  decelFrom: 0.45, // let go of the gas above this speed share to hear the revs-falling clip
  decelVolume: 0.7, // revs-falling clip volume
  decelGap: 1.2, // seconds before the revs-falling clip can play again
  reverseTop: 0.3, // in reverse: the engine revs no higher than this share (idle loop only, no rev loop or revs-falling clip)
  startVolume: 0.9, // engine start clip volume
  startToIdle: 1.9, // seconds into the start clip when the idle loop fades in
  fadeTime: 0.25, // seconds for the fade when the scene stops or resumes rendering
};

const CLIPS = ["start", "idle", "rev", "decel"];
/** Samples below this count as encoder padding, not sound, when finding a loop's ends. */
const LOOP_EDGE_SILENCE = 1e-4;

function smooth01(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** The first and last non-silent sample: AAC files carry padding that would gap a loop. */
function loopBounds(buffer) {
  const d = buffer.getChannelData(0);
  let a = 0;
  let b = d.length - 1;
  while (a < b && Math.abs(d[a]) < LOOP_EDGE_SILENCE) a++;
  while (b > a && Math.abs(d[b]) < LOOP_EDGE_SILENCE) b--;
  return [a / buffer.sampleRate, (b + 1) / buffer.sampleRate];
}

/**
 * @param {{ baseUrl: string, settings?: Partial<typeof CAR_ENGINE_SOUND> }} opts
 * baseUrl: folder holding engine-start.m4a, engine-idle.m4a, engine-rev.m4a, engine-decel.m4a.
 */
export function createCarEngineSound({ baseUrl, settings = {} }) {
  const S = { ...CAR_ENGINE_SOUND, ...settings };
  const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return { settings: S, update() {}, setActive() {}, dispose() {} };

  let ctx = null;
  let master = null;
  let buffers = null;
  let loading = null;
  let idle = null; // { src, gain }
  let rev = []; // copies of the rev loop, see revLayers
  let gear = 0; // current gear, 0..3
  let started = false; // the start clip has played (or is playing)
  let wantStart = false; // gameplay began: start the engine as soon as sound may play
  let active = true;
  let level = 0; // smoothed revs (0..1) driving pitch and the loop mix
  let prevGas = false;
  let decelReadyAt = 0;
  let disposed = false;

  function ensureContext() {
    if (ctx) return ctx;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = active ? S.volume : 0;
    master.connect(ctx.destination);
    loading = Promise.all(
      CLIPS.map((name) =>
        fetch(`${baseUrl}engine-${name}.m4a`)
          .then((r) => r.arrayBuffer())
          .then((ab) => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej))),
      ),
    )
      .then((list) => {
        buffers = {};
        CLIPS.forEach((name, i) => (buffers[name] = list[i]));
        tryStart();
      })
      .catch((e) => console.warn("Engine sound failed to load:", e));
    return ctx;
  }

  function playOnce(name, volume, when = ctx.currentTime) {
    const src = ctx.createBufferSource();
    src.buffer = buffers[name];
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(master);
    src.start(when);
    return { src, gain };
  }

  function startLoop(name, when, offsetShare = 0) {
    const src = ctx.createBufferSource();
    src.buffer = buffers[name];
    src.loop = true;
    const [a, b] = loopBounds(src.buffer);
    src.loopStart = a;
    src.loopEnd = b;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain).connect(master);
    src.start(when, a + (b - a) * offsetShare);
    return { src, gain };
  }

  function tryStart() {
    if (started || !wantStart || !buffers || !ctx || ctx.state !== "running") return;
    started = true;
    const t = ctx.currentTime + 0.02;
    playOnce("start", S.startVolume, t);
    idle = startLoop("idle", t + S.startToIdle);
    rev = [];
    for (let i = 0; i < S.revLayers; i++) rev.push(startLoop("rev", t + S.startToIdle, i / S.revLayers));
    // the idle loop fades in under the start clip's tail
    idle.gain.gain.setValueAtTime(0, t + S.startToIdle);
    idle.gain.gain.linearRampToValueAtTime(S.idleVolume, t + S.startToIdle + 0.6);
    idle._mixFrom = t + S.startToIdle + 0.6;
  }

  function unlock() {
    ensureContext();
    if (ctx.state !== "running" && active && !document.hidden) ctx.resume().then(tryStart, () => {});
    else tryStart();
  }
  const GESTURES = ["pointerdown", "keydown", "touchstart"];
  GESTURES.forEach((g) => window.addEventListener(g, unlock, { capture: true, passive: true }));

  function onVisibility() {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {});
    else if (active) ctx.resume().then(tryStart, () => {});
  }
  document.addEventListener("visibilitychange", onVisibility);

  /**
   * Call every frame.
   * @param {number} dt seconds
   * @param {number} speedShare |speed| / max speed, 0..1
   * @param {boolean} gas the forward or reverse key is held
   * @param {boolean} playing gameplay has begun (the intro is over)
   * @param {boolean} [reversing] the car is driving (or about to drive) backwards
   */
  function update(dt, speedShare, gas, playing, reversing = false) {
    if (disposed) return;
    if (playing && !wantStart) {
      wantStart = true;
      if (ctx) tryStart();
    }
    if (!started || !idle) return;
    const v = Math.min(1, Math.max(0, speedShare));
    const ends = S.gearEnds;
    let g = 0;
    while (g < ends.length - 1 && v > ends[g]) g++;
    const shifted = g > gear; // an upshift: revs drop
    if (g > gear || gas) gear = g; // coasting keeps the higher gear, so the revs only wind down
    const from = gear > 0 ? ends[gear - 1] : 0;
    const k = Math.min(1, (v - from) / (ends[gear] - from));
    const [r0, r1] = gear === 0 ? S.gearRevs : gear === ends.length - 1 ? S.topRevs : S.shiftRevs;
    let target = Math.max(0, r0 + (r1 - r0) * k);
    if (gear === 0 && gas) target = Math.max(target, S.gasLaunch);
    if (reversing) target = Math.min(S.reverseTop, Math.max(v, gas ? S.gasLaunch : 0));
    const rate = target > level ? S.riseRate : shifted || level - target > 0.2 ? S.shiftRate : S.fallRate;
    level += (target - level) * (1 - Math.exp(-rate * Math.min(dt, 0.1)));

    const now = ctx.currentTime;
    if (prevGas && !gas && !reversing && speedShare > S.decelFrom && now >= decelReadyAt) {
      playOnce("decel", S.decelVolume * smooth01(S.decelFrom, 1, speedShare + 0.3));
      decelReadyAt = now + S.decelGap;
    }
    prevGas = gas;

    const revMix = reversing ? 0 : smooth01(S.revFrom, S.revFull, level);
    const idleRate = 1 + (S.idleRateTop - 1) * level;
    const revRate = S.revRateLow + (S.revRateTop - S.revRateLow) * smooth01(S.revFrom, 1, level);
    const tc = 0.02; // smoothing time constant for the audio params (s), just enough to avoid clicks
    idle.src.playbackRate.setTargetAtTime(idleRate, now, tc);
    const revGain = revMix / Math.sqrt(rev.length); // the copies add up to one loop's loudness
    for (const r of rev) {
      r.src.playbackRate.setTargetAtTime(revRate, now, tc);
      r.gain.gain.setTargetAtTime(revGain, now, tc);
    }
    if (now >= idle._mixFrom) {
      idle.gain.gain.setTargetAtTime(S.idleVolume * (1 - (1 - S.idleAtTop) * revMix), now, tc);
    }
  }

  /** Fades the engine out (scene hidden) or back in. */
  function setActive(on) {
    active = Boolean(on);
    if (!ctx) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(active ? S.volume : 0, now + S.fadeTime);
    if (active && !document.hidden) ctx.resume().then(tryStart, () => {});
  }

  function dispose() {
    disposed = true;
    GESTURES.forEach((g) => window.removeEventListener(g, unlock, { capture: true }));
    document.removeEventListener("visibilitychange", onVisibility);
    if (ctx) ctx.close().catch(() => {});
  }

  return { settings: S, update, setActive, dispose };
}
