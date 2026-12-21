/**
 * The about page's "hold to rev" sound: the game's own engine clips (engine-start, engine-idle, engine-rev), started
 * on the first press only (a user gesture), the revs rising while held and falling back when let go; the idle stops
 * a while after the last release.
 */
export const ABOUT_ENGINE = {
  files: { start: "engine-start.m4a", idle: "engine-idle.m4a", rev: "engine-rev.m4a" },
  volume: { start: 0.6, idle: 0.35, rev: 0.6 },
  revRate: [0.75, 1.55], // the rev layer's playback rate let go .. held
  rise: 0.35, // s (time constant) up while held
  fall: 0.5, // s down when let go
  idleOffAfter: 2.2, // s after the last release
};

export function createAboutEngine() {
  const E = ABOUT_ENGINE;
  const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
  let ctx = null;
  let buffers = null;
  let idle = null;
  let rev = null;
  let offTimer = 0;
  let disposed = false;

  async function load() {
    const base = `${import.meta.env.BASE_URL}audio/`;
    const get = async (f) => ctx.decodeAudioData(await (await fetch(base + f)).arrayBuffer());
    const [start, idleB, revB] = await Promise.all([get(E.files.start), get(E.files.idle), get(E.files.rev)]);
    buffers = { start, idle: idleB, rev: revB };
  }

  function loop(buffer, volume) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(ctx.destination);
    src.start();
    return { src, gain };
  }

  function stopLoops() {
    const now = ctx.currentTime;
    for (const l of [idle, rev]) {
      if (!l) continue;
      l.gain.gain.setTargetAtTime(0, now, 0.15);
      l.src.stop(now + 0.8);
    }
    idle = rev = null;
  }

  return {
    async press() {
      if (!AC || disposed) return;
      clearTimeout(offTimer);
      if (!ctx) {
        ctx = new AC();
        await load().catch((e) => console.warn("About engine sound failed to load:", e));
      }
      if (ctx.state !== "running") await ctx.resume();
      if (!buffers || disposed) return;
      const now = ctx.currentTime;
      if (!idle) {
        const s = ctx.createBufferSource();
        s.buffer = buffers.start;
        const g = ctx.createGain();
        g.gain.value = E.volume.start;
        s.connect(g).connect(ctx.destination);
        s.start();
        idle = loop(buffers.idle, E.volume.idle);
        rev = loop(buffers.rev, 0);
        rev.src.playbackRate.value = E.revRate[0];
      }
      rev.gain.gain.setTargetAtTime(E.volume.rev, now, E.rise);
      rev.src.playbackRate.setTargetAtTime(E.revRate[1], now, E.rise);
    },
    release() {
      if (!ctx || !rev) return;
      const now = ctx.currentTime;
      rev.gain.gain.setTargetAtTime(0, now, E.fall);
      rev.src.playbackRate.setTargetAtTime(E.revRate[0], now, E.fall);
      clearTimeout(offTimer);
      offTimer = setTimeout(() => ctx && stopLoops(), E.idleOffAfter * 1000);
    },
    dispose() {
      disposed = true;
      clearTimeout(offTimer);
      if (ctx) ctx.close();
    },
  };
}
