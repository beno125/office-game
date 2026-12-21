/**
 * Car engine sound (Web Audio), built from four clips cut from one engine recording:
 *  - start: the engine cranking and catching, played once when gameplay begins;
 *  - idle:  a steady idle loop, sped up with the car's speed;
 *  - rev:   high revs, faded in as the car speeds up: short overlapping grains from random spots of two steady
 *           stretches, so no loop is heard repeating;
 *  - decel: revs falling, played when the gas is let go at speed.
 * Plus tyre squeals on sharp turns (tire-squeal-1..3.m4a): a random squeal's onset, then segments of the three
 * squeals' steady parts chained with cross-fades for as long as the turn lasts, faded out when it ends.
 * And gum hits: a short plastic click (gum-hit.wav) per gum impact, by its strength; and bottle hits: one of
 * eight metal-can flicks (bottle-hit-1..8.m4a), at random, per impact of the bottle; and the bottle rolling
 * (bottle-roll.m4a): its onset, then cross-faded segments of its steady part while it rolls; and the hand's green
 * flame (hand-fire.m4a): the fire catching when it lights, then its steady burning while it shows.
 * Browsers only play sound after a click or key press, so the start waits for the first one.
 */

import { isSoundMuted, onSoundMutedChange } from "./soundMute.js";

export const CAR_ENGINE_SOUND = {
  volume: 0.32, // master volume
  engineVolume: 0.75, // the engine (start, idle, revs, revs falling) under the master, apart from the other sounds
  idleVolume: 0.75, // idle loop volume at a standstill
  idleRateTop: 1.7, // idle loop playback rate at top speed (1 = recorded pitch)
  revRateLow: 0.8, // high-revs playback rate where they start to fade in
  revRateTop: 1.5, // high-revs playback rate at top speed
  revLoudTop: 0.4, // the high revs grow this much louder toward top speed (from revLoudFrom revs)
  revLoudFrom: 0.6, // revs where the high revs start growing louder
  revFrom: 0.12, // revs (0..1) where the high-revs layer starts fading in
  revFull: 0.75, // revs where the high-revs layer is at full volume and the idle loop is quiet
  idleAtTop: 0.25, // idle loop volume left at top speed, under the high-revs layer
  // Gearbox: revs (0..1) climb with the speed through 4 gears and drop at each of the 3 upshifts; in top gear
  // they settle and stay steady. Revs never jump up while coasting (no downshift blips).
  gearEnds: [0.22, 0.45, 0.7, 1], // speed share (0..1 of max speed) where each gear ends
  gearRevs: [0, 0.88], // 1st gear: revs at its start and end
  shiftRevs: [0.48, 0.88], // 2nd and 3rd gears: revs right after the upshift and at the gear's end
  topRevs: [0.5, 1], // 4th (top) gear: revs after the upshift and at top speed (the engine's peak)
  gasLaunch: 0.35, // revs at least this in 1st gear while the gas is held, so pressing it revs up at once
  riseRate: 14, // how fast the revs follow when they rise (1/s): ~0.07 s, heard as instant
  shiftRate: 16, // how fast they drop at an upshift (1/s): a short, crisp drop
  shiftDip: 1, // at an upshift the engine's loudness eases to this share (1 = no dip: the shift is the rev drop alone)
  shiftDipIn: 0.05, // seconds into the dip, while the revs drop
  shiftDipHold: 0.05, // seconds held at the dip
  shiftDipOut: 0.25, // seconds back to full loudness, as the revs pull up again
  fallRate: 2.2, // how fast they fall otherwise (1/s): the engine winds down
  grainLength: 0.11, // seconds per high-revs grain; they overlap by half, with equal-power fades
  grainJitter: 0.15, // each grain's spacing varies by up to this share, so no rhythm is heard
  decelFrom: 0.45, // let go of the gas above this speed share to hear the revs-falling clip
  decelVolume: 0.7, // revs-falling clip volume
  decelGap: 1.2, // seconds before the revs-falling clip can play again
  // Reverse: one gear (no upshifts or revs-falling clip); the revs climb with the speed, the high revs held lower.
  reverseRevs: [0.2, 0.85], // revs when the gas is pressed at a standstill, and at full reverse speed
  reverseRevMix: 0.6, // the high-revs layer's share at most in reverse (1 = as going forward)
  reverseTopSpeed: 0.5, // the car's top reverse speed as a share of its max speed
  // Slow motion (the ramp jump): the engine slows with the game, its pitch dropping and its sound muffled.
  slowMoPitch: 0.45, // pitch share at the slowest slow motion (1 = unchanged)
  slowMoMuffle: 500, // Hz: the low-pass cutoff at the slowest slow motion (none at normal speed)
  slowMoFloor: 0.08, // the game's slowest time scale, where those apply in full
  // Tyre squeals: `turn` (0..1, from the scene: how hard it steers at speed) starts one past squealOn; it lasts
  // while the turn stays above squealOff.
  squealOn: 0.5, // turn amount that starts a squeal
  squealOff: 0.4, // turn amount below which the squeal fades out (the turn is ending)
  squealVolume: 0.55, // squeal volume at the hardest turn
  squealMinVolume: 0.35, // share of squealVolume at squealOn
  squealFade: 0.25, // seconds for a squeal to fade out when the turn ends
  squealOnset: 0.6, // seconds of the opening squeal played before the steady segments take over
  squealSegment: [0.22, 0.34], // seconds per steady segment (random in this range)
  squealCrossfade: 0.1, // seconds each segment fades into the next
  squealPitch: 0.03, // each segment's pitch varies by up to this share, at random
  // Gum hits: `gumHit(strength)` (0..1, from the scene: the impact's speed) plays the plastic click.
  gumHitVolume: 1, // click volume at full strength
  gumHitCurve: 0.8, // volume = strength ^ this: soft taps a little quieter than hard hits
  gumHitRandomVolume: [0.5, 1], // each click's volume is also scaled by a random share in this range
  gumHitPitch: [0.85, 1.25], // random playback rate range, so a pile does not click on one note
  gumHitPitchBySize: 0.15, // harder hits a little lower (rate drops by up to this share)
  gumHitMaxPerSec: 90, // at most this many clicks a second, so a spill sounds like a cascade, not noise
  // Bottle hits: `bottleHit(strength)` (0..1, from the scene) plays a random can flick (not the last one).
  bottleHitVolume: 1.25, // flick volume at full strength
  bottleHitCurve: 0.8, // volume = strength ^ this
  bottleHitRandomVolume: [0.6, 1], // and a random share in this range
  bottleHitPitch: [0.92, 1.08], // random playback rate range
  bottleHitGap: 0.05, // seconds between flicks at least (one bump can touch several faces at once)
  // Bottle rolling: `updateRoll(roll)` (0..1, from the scene: how fast it rolls on a surface, 0 when not).
  rollOn: 0.08, // roll amount that starts the sound
  rollOff: 0.04, // below this it fades out
  rollVolume: 1.1, // volume at full roll
  rollMinVolume: 0.3, // share of rollVolume at rollOn
  rollRate: [0.85, 1.15], // playback rate from a slow to a full roll
  rollFade: 0.2, // seconds to fade out when it stops rolling
  rollAttack: 0.05, // s: the roll amount rises this fast…
  rollRelease: 0.35, // …and falls this slowly, so a bounce off the desk does not cut the sound
  rollOnset: 0.9, // seconds of the clip's start played first (the roll setting in)
  rollSegment: [0.45, 0.7], // seconds per steady segment (random in this range)
  rollCrossfade: 0.15, // seconds each segment fades into the next
  // The hand's green flame: `igniteFire()` when it lights, `updateFire(level)` (0..1, how strongly it shows).
  fireVolume: 0.7, // volume of the burning at full flame (the catching burst plays at its own, louder level)
  fireBurstVolume: 0.8, // volume of the catching burst
  fireOn: 0.05, // flame level that starts the burning sound (when it shows without lighting, say)
  fireOff: 0.02, // below this it fades out
  fireFade: 0.35, // seconds to fade out when the flame goes
  fireSegment: [1.2, 2.2], // seconds per burning segment (random in this range)
  fireCrossfade: 0.3, // seconds each segment fades into the next
  startVolume: 0.9, // engine start clip volume
  startToIdle: 1.9, // seconds into the start clip when the idle loop fades in
  fadeTime: 0.25, // seconds for the fade when the scene stops or resumes rendering
};

const CLIPS = ["start", "idle", "rev", "decel"];
const SQUEAL_CLIPS = ["tire-squeal-1", "tire-squeal-2", "tire-squeal-3"];
const BOTTLE_HIT_CLIPS = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `bottle-hit-${i}.m4a`);
const BOTTLE_ROLL_FILE = "bottle-roll.m4a";
const HAND_FIRE_FILE = "hand-fire.m4a";
/** hand-fire.m4a: the burst (0 to FIRE_BURST_LEN s, the fire catching) and the steady burning after it. */
const FIRE_BURST_LEN = 1.6;
/** Where the burst becomes audible in the clip (s): the near-silent lead before it is skipped, so it is not late. */
const FIRE_BURST_FROM = 0.1;
const FIRE_STEADY = [1.4, 12.7];
/** Seconds after an ignite in which a still-dark flame (its fade just starting) does not stop the burning. */
const FIRE_LIGHT_GRACE = 0.5;
/** The roll clip's steady part (seconds into it): it swells in before and fades out after. */
const ROLL_STEADY = [0.5, 3.0];
/** The gum-hit click: 46 ms, kept as WAV (AAC's start padding would delay so short a sound). */
const GUM_HIT_FILE = "gum-hit.wav";
/**
 * A rocket hitting its target (meeting room only: loaded when createCarEngineSound gets rocketHit): a slow-motion
 * gunshot, its first second cut off (127846__garyq__slow-mo-gunshot.wav, 7.54 -> 6.54 s).
 */
const ROCKET_HIT_FILE = "rocket-hit.m4a";
/** Its volume (into the master, so the sound's own volume and mute apply too). */
const ROCKET_HIT_VOLUME = 0.8;
/** A rocket launching, as its motor lights (441500__lilmati__rocket-02.wav, whole, 3.75 s); loaded with rocketHit. */
const ROCKET_LAUNCH_FILE = "rocket-launch.m4a";
const ROCKET_LAUNCH_VOLUME = 0.3; // (was 0.6)
/**
 * The meeting room's electric cable while it's active (loaded with rocketHit): a looped hum with pops, from
 * 466477__bethanyjodenton__jacobs-ladder-electricity.wav without its dead parts (its quiet lead-in 0-1.55 s, a
 * drop at 19.05-19.28 s and its end), crossfaded into a seamless 19.1 s loop.
 */
const CABLE_SPARK_FILE = "cable-spark.m4a";
const CABLE_SPARK_VOLUME = 0.9; // at full activity (the clip itself is quiet, ~-33 dB)
const CABLE_SPARK_FADE = 0.12; // seconds the volume takes to follow the cable's activity
/**
 * A car electrocuted by the cable (meeting room, loaded with rocketHit): 160421__bigkahuna360__electrical-shock-zap.wav
 * from 0.55 s (its rising whistle before cut off, a 10 ms fade in) to 3.4 s (its silent end cut off): 2.85 s; the
 * car's shock lasts 3 s (CAR_HIT_SPARK_DURATION).
 */
const CAR_SHOCK_FILE = "car-shock.m4a";
const CAR_SHOCK_VOLUME = 0.55;
/**
 * Two cars crashing into each other, or a car into the kitchen's rails: 332056__qubodup__fast-collision.flac whole
 * (0.31 s, the hit at its very start). Louder the harder the hit; a little higher or lower each time.
 */
const CAR_CRASH_FILE = "car-collision.m4a";
const CAR_CRASH_VOLUME = 0.7; // at full strength …
const CAR_CRASH_MIN_SHARE = 0.3; // … the lightest counted hit this share of it
const CAR_CRASH_PITCH = [0.9, 1.1]; // its playback rate (at random)
const CAR_CRASH_GAP = 0.08; // s at least between two (one contact over a few steps: one sound)
/**
 * A plastic cup knocked off the kitchen's cup pyramid hitting something: 401773__oztrum__plastic-cup-dropping.wav from
 * its first clack (0.02 s: the silence before it cut, a 3 ms fade in) to 0.48 s (its quiet tail cut, a 60 ms fade
 * out): 0.46 s, mono. Many at once in a collapse: a little apart, each its own pitch and loudness.
 */
const CUP_HIT_FILE = "cup-hit.m4a";
const CUP_HIT_VOLUME = 0.55; // at full strength …
const CUP_HIT_CURVE = 0.7; // … strength ^ this (soft hits still heard)
const CUP_HIT_PITCH = [0.85, 1.2]; // its playback rate (at random: small and big cups, different knocks)
const CUP_HIT_RANDOM_VOLUME = [0.7, 1]; // × this (at random)
const CUP_HIT_GAP = 0.035; // s at least between two (a collapse: a clatter, not one wall of sound)
/**
 * The office hand's push, its slow motion only (loaded with handSlowMo): 431129__teddy1282__monster-sounds.m4a with
 * its dead stretches cut (6.3-6.95, 10.3-10.7, 13.5-14.95, 20.75-22.4, 24.75-26.2 s and the end from 29.5 s; 30 ms
 * joins, a 150 ms fade at its end): 23.75 s of growls, from its start as the slow motion begins, faded out as it ends.
 * Not slowed with the slow motion (already a slow, deep sound).
 */
const HAND_SLOWMO_FILE = "hand-slowmo-monster.m4a";
const HAND_SLOWMO_VOLUME = 0.7;
const HAND_SLOWMO_FADE_IN = 0.08; // s
const HAND_SLOWMO_FADE_OUT = 0.5; // s, as the slow motion ends
/**
 * The office hand's walk (loaded with handSlowMo): two layers from their starts as it starts walking, faded out as it
 * ends: freesound_community-jump-scare_7 (its first 20 s, a building drone; a 1 s fade at the end) and
 * luminewave-true-evil-short-version (whole, 15.7 s). Not slowed with the slow motion.
 */
const HAND_WALK_SOUNDS = [
  { file: "hand-walk-scare.m4a", volume: 0.6 },
  { file: "hand-walk-evil.m4a", volume: 0.6 },
];
const HAND_WALK_SOUND_FADE_IN = 0.05; // s
const HAND_WALK_SOUND_FADE_OUT = 0.8; // s, as the walk ends
/**
 * The office's ramp jump, as its slow motion begins (loaded with rampSlowMoBoom): kalsstockmedia-intense-cinematic-boom-3
 * cut to its first 3.5 s (the hit and its tail; a 0.4 s fade at the end). Not slowed with the slow motion.
 */
const RAMP_SLOWMO_BOOM_FILE = "ramp-slowmo-boom.m4a";
const RAMP_SLOWMO_BOOM_VOLUME = 0.8;
/**
 * … and through all of its slow motion (loaded with rampSlowMoBoom too): brvhrtz-heartbeat-02, its first 8 s (8 beats,
 * one a second, the first at 0; saturated louder: tanh, drive 3, ~1.5× its RMS): looped, from its start as the slow motion begins, faded out as it ends. Not slowed.
 */
const RAMP_HEARTBEAT_FILE = "ramp-slowmo-heartbeat.m4a";
const RAMP_HEARTBEAT_VOLUME = 1; // (was 0.7)
const RAMP_HEARTBEAT_FADE_IN = 0.03; // s
const RAMP_HEARTBEAT_FADE_OUT = 0.4; // s, as the slow motion ends
/**
 * Stage music, by the `music` option's name (loaded for that stage only). The scene says where in the track it should
 * be (in its intro: in step with its countdown, so `loopFrom` comes as the game starts); from `loopEnd` it crossfades
 * (`loopXfade` s) back to `loopFrom`.
 * - kitchen: magpiemusic-action-race-rock-music-513682.mp3 without its silent last 1.6 s (124.5 s); loopFrom 22 s, the
 *   race part (at the green light); loopEnd 121 s, before the outro fades.
 * - meetingRoom: mrclaps-sport-rock-action-sport-rock-487146.mp3 to 117 s (its silent end cut), its first 0.42 s (the
 *   lead-in before its first hit) replaced by 8 s of its build-up (0.42-8.42 s: four bars from that hit, 120 BPM) so it
 *   plays from the intro's very start on the beat (124.58 s; the original's times + 7.58 s); loopFrom 24 s, the hit
 *   after its break (16.42 s of the original: at GO, on the beat); loopEnd 123.08 s, before its last hit rings out.
 */
const STAGE_MUSIC = {
  kitchen: { file: "kitchen-race-music.m4a", volume: 0.55, loopFrom: 22, loopEnd: 121, loopXfade: 1.2 },
  meetingRoom: { file: "meeting-room-music.m4a", volume: 0.55, loopFrom: 24, loopEnd: 123.08, loopXfade: 1 },
};
const RACE_MUSIC_RESYNC = 0.3; // s off from where the scene wants it: jumps there (a hitch); less: caught up smoothly …
const RACE_MUSIC_CATCH_UP = 0.6; // … its speed changed by this × the s it's off (per s) …
const RACE_MUSIC_RATE_MAX = 0.03; // … at most ± this share (a hardly heard pitch change) …
const RACE_MUSIC_DEAD_BAND = 0.01; // … from this many s off (in step: normal speed)
const RACE_MUSIC_RATE_EASE = 4; // per s: how fast its speed follows (no sudden pitch steps)
const RACE_MUSIC_RESYNC_XFADE = 0.12; // s, that jump's crossfade
const RACE_MUSIC_RESYNC_GAP = 2; // s at least between two such jumps (not a stutter if the clocks keep drifting), but for a forced one
const RACE_MUSIC_FADE_IN = 0.05; // s, as it starts
const RACE_MUSIC_FADE_OUT = 0.6; // s, as it stops
/** Seconds the launch sound fades out over when its rocket hits (cut there, not left to ring on). */
const ROCKET_LAUNCH_CUT_FADE = 0.06;
/** The steady, loud part of each squeal clip (seconds into it), where the sustained squeal takes its segments. */
const SQUEAL_STEADY = [
  [0.35, 0.78],
  [0.35, 0.78],
  [0.4, 0.83],
];
/**
 * The steady stretches in engine-rev.m4a (seconds into the file) that grains are taken from, and the rate that
 * matches each one's pitch to the first: 25.55-26.05 s of the recording (~190 Hz) and 30.0-30.45 s (~183 Hz).
 */
const REV_GRAIN_SPANS = [
  { from: 0.05, to: 0.55, rate: 1 },
  { from: 0.75, to: 1.2, rate: 1.04 },
];
/** The low-pass cutoff when not muffled (Hz): above hearing, so it changes nothing. */
const MUFFLE_OPEN = 20000;
/** How far ahead grains are scheduled (s): covers a slow frame. */
const GRAIN_LOOKAHEAD = 0.08;
/** A grain may play this much more of the file than at its starting pitch, so a pitch rise while it plays leaves no gap. */
const GRAIN_TAKE_SPARE = 1.4;
/** The equal-power fade in and out of each grain. */
const GRAIN_CURVE = new Float32Array(33).map((_, i) => Math.sin((Math.PI * i) / 32));
/** Samples below this count as encoder padding, not sound, when finding a loop's ends. */
const LOOP_EDGE_SILENCE = 1e-4;

/** RMS of a buffer's first channel between two times (s). */
function rmsOf(buffer, from, to) {
  const d = buffer.getChannelData(0);
  const a = Math.max(0, Math.floor(from * buffer.sampleRate));
  const b = Math.min(d.length, Math.floor(to * buffer.sampleRate));
  let e = 0;
  for (let i = a; i < b; i++) e += d[i] * d[i];
  return Math.sqrt(e / Math.max(1, b - a)) || 1;
}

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
 * How hard the tyres squeal on a turn (0..1, for updateSqueal): the steer share (of the scene's max steer) times
 * how fast the car goes, eased in from `speedFrom` to `speedFull` (shares of its max speed); 0 in the air. The
 * office's own (OFFICE_TIRE_SQUEAL) has the same values.
 */
export const TIRE_SQUEAL_SPEED = { speedFrom: 0.35, speedFull: 0.8 };
export function tireSquealTurn(steerShare, speedShare, inAir) {
  if (inAir) return 0;
  const T = TIRE_SQUEAL_SPEED;
  const t = Math.min(1, Math.max(0, (speedShare - T.speedFrom) / (T.speedFull - T.speedFrom)));
  return Math.min(1, Math.abs(steerShare)) * t * t * (3 - 2 * t);
}
/**
 * The other cars' sounds (the race's / arena's rivals): the same sounds as the player's car, at this share of its
 * volume, so the player's own car stays in front.
 */
export const RIVAL_CAR_SOUND = { volumeShare: 0.55 };
/** A rival car's sound (createCarEngineSound, quieter by RIVAL_CAR_SOUND.volumeShare). */
export function createRivalCarSound(baseUrl) {
  return createCarEngineSound({ baseUrl, settings: { volume: CAR_ENGINE_SOUND.volume * RIVAL_CAR_SOUND.volumeShare } });
}
/** Whether the engine plays reverse: moving backward, or the reverse key held from (almost) a standstill. */
export function engineReversing(speed, keys) {
  return speed < -0.04 || (keys.reverse && !keys.forward && speed <= 0.3);
}

/**
 * One audio context for every car's sound on the page (a browser allows only a few), and each clip fetched and
 * decoded once for all of them. The context closes when the last car's sound is disposed.
 */
let sharedCtx = null;
let sharedUsers = 0;
const sharedClips = new Map(); // url -> Promise<AudioBuffer>
function sharedContext(AC) {
  if (!sharedCtx || sharedCtx.state === "closed") {
    sharedCtx = new AC();
    sharedClips.clear();
  }
  return sharedCtx;
}
function sharedClip(ctx, url) {
  let p = sharedClips.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => r.arrayBuffer())
      .then((ab) => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)));
    sharedClips.set(url, p);
  }
  return p;
}

/**
 * @param {{ baseUrl: string, settings?: Partial<typeof CAR_ENGINE_SOUND> }} opts
 * baseUrl: folder holding engine-start.m4a, engine-idle.m4a, engine-rev.m4a, engine-decel.m4a.
 */
export function createCarEngineSound({ baseUrl, settings = {}, rocketHit: withRocketHit = false, handSlowMo: withHandSlowMo = false, rampSlowMoBoom: withRampSlowMoBoom = false, music: musicName = null }) {
  const S = { ...CAR_ENGINE_SOUND, ...settings };
  const AC = typeof window !== "undefined" && (window.AudioContext || window.webkitAudioContext);
  if (!AC)
    return {
      settings: S,
      update() {},
      updateSqueal() {},
      gumHit() {},
      bottleHit() {},
      updateRoll() {},
      igniteFire() {},
      updateFire() {},
      rocketHit() {},
      rocketLaunch() {},
      updateCableSpark() {},
      carShock() {},
      carCrash() {},
      cupHit() {},
      updateHandSlowMo() {},
      updateHandWalk() {},
      rampSlowMoBoom() {},
      updateRampHeartbeat() {},
      updateMusic() {},
      setActive() {},
      dispose() {},
    };

  let ctx = null;
  let master = null;
  let drive = null; // the idle and high-revs layers' gain, dipped at each upshift
  let muffle = null; // low-pass on the idle and high-revs layers, closed in slow motion
  let buffers = null;
  let loading = null;
  let idle = null; // { src, gain }
  let revBus = null; // the high-revs layer's gain; grains play into it
  let revRate = 1; // current high-revs playback rate
  let nextGrainAt = 0; // context time of the next grain
  const grains = new Set(); // grains playing or scheduled: their pitch follows the revs
  let gear = 0; // current gear, 0..3
  let started = false; // the start clip has played (or is playing)
  let wantStart = false; // gameplay began: start the engine as soon as sound may play
  let active = true;
  let level = 0; // smoothed revs (0..1) driving pitch and the loop mix
  let prevGas = false;
  let decelReadyAt = 0;
  let disposed = false;
  let squealBuffers = null;
  let gumHitBuffer = null;
  let rocketHitBuffer = null;
  let rocketLaunchBuffer = null;
  let cableSparkBuffer = null;
  let carShockBuffer = null;
  let carCrashBuffer = null;
  let cupHitBuffer = null;
  let handSlowMoBuffer = null;
  let rampSlowMoBoomBuffer = null;
  let rampHeartbeatBuffer = null;
  let rampHeartbeat = null; // { src, gain } while it plays
  let handSlowMo = null; // { src, gain } while it plays
  const handWalkBuffers = HAND_WALK_SOUNDS.map(() => null);
  let handWalkLayers = null; // [{ src, gain }] while it plays
  const musicTrack = (musicName && STAGE_MUSIC[musicName]) || null;
  let musicBuffer = null;
  let music = null; // { src, gain, offset, at } while it plays: started `offset` s into the track at context time `at`
  let musicJumpAt = -1e9; // context time of its last jump to where the scene wants it
  let cupHitAt = -1e9;
  let carCrashLast = -1e9;
  let cableSpark = null; // { src, gain } while its loop plays
  let cableSparkQuietSince = -1; // context time its level went to 0 (the loop stops a moment after)
  let bottleHitBuffers = null;
  let rollBuffer = null;
  let rollSteadyRms = 1; // the steady part's loudness: each segment is matched to it
  let rollBus = null; // the roll's gain (follows the roll); null when silent
  let rollSegs = []; // its segments playing or scheduled
  let rollNextAt = 0; // context time when the next segment starts
  let rollLevel = 0; // the smoothed roll amount
  let fireBuffer = null;
  let fireSteadyRms = 1;
  let fireBus = null; // the burning's gain (follows the flame); null when silent
  let fireSegs = [];
  let fireNextAt = 0;
  let fireLitAt = -1; // context time of the last ignite: the flame is still fading in for a moment after
  let rollAt = 0; // context time of the last updateRoll
  let bottleHitLast = -1; // index of the last flick, so the next one differs
  let bottleHitAt = 0; // context time of the last flick
  let gumHitTokens = 0; // clicks allowed right now (refilled at gumHitMaxPerSec)
  let gumHitTokensAt = 0; // context time of the last refill
  let squealBus = null; // the squeal's gain (follows the turn); null when no squeal plays
  let squealSegs = []; // its segments playing or scheduled
  let squealNextAt = 0; // context time when the next segment starts
  let squealLast = -1; // index of the last clip used, so the next one differs
  let slowPitch = 1; // pitch share in slow motion (1 = normal)

  function ensureContext() {
    if (ctx) return ctx;
    ctx = sharedContext(AC);
    sharedUsers++;
    master = ctx.createGain();
    master.gain.value = active && !isSoundMuted() ? S.volume : 0;
    master.connect(ctx.destination);
    muffle = ctx.createBiquadFilter();
    muffle.type = "lowpass";
    muffle.frequency.value = MUFFLE_OPEN;
    muffle.Q.value = 0.7;
    muffle.connect(master);
    drive = ctx.createGain();
    drive.gain.value = S.engineVolume;
    drive.connect(muffle);
    const files = [
      ...CLIPS.map((name) => `engine-${name}.m4a`),
      ...SQUEAL_CLIPS.map((f) => `${f}.m4a`),
      GUM_HIT_FILE,
      ...BOTTLE_HIT_CLIPS,
      BOTTLE_ROLL_FILE,
      HAND_FIRE_FILE,
    ];
    loading = Promise.all(files.map((file) => sharedClip(ctx, `${baseUrl}${file}`)))
      .then((list) => {
        buffers = {};
        CLIPS.forEach((name, i) => (buffers[name] = list[i]));
        squealBuffers = list.slice(CLIPS.length, CLIPS.length + SQUEAL_CLIPS.length);
        const gumAt = CLIPS.length + SQUEAL_CLIPS.length;
        gumHitBuffer = list[gumAt];
        bottleHitBuffers = list.slice(gumAt + 1, gumAt + 1 + BOTTLE_HIT_CLIPS.length);
        rollBuffer = list[list.length - 2];
        fireBuffer = list[list.length - 1];
        fireSteadyRms = rmsOf(fireBuffer, FIRE_STEADY[0], FIRE_STEADY[1]);
        rollSteadyRms = rmsOf(rollBuffer, ROLL_STEADY[0], ROLL_STEADY[1]);
        tryStart();
      })
      .catch((e) => console.warn("Engine sound failed to load:", e));
    sharedClip(ctx, `${baseUrl}${CUP_HIT_FILE}`)
      .then((b) => (cupHitBuffer = b))
      .catch((e) => console.warn("Cup hit sound failed to load:", e));
    sharedClip(ctx, `${baseUrl}${CAR_CRASH_FILE}`)
      .then((b) => (carCrashBuffer = b))
      .catch((e) => console.warn("Car crash sound failed to load:", e));
    if (withHandSlowMo) {
      sharedClip(ctx, `${baseUrl}${HAND_SLOWMO_FILE}`)
        .then((b) => (handSlowMoBuffer = b))
        .catch((e) => console.warn("Hand slow motion sound failed to load:", e));
      HAND_WALK_SOUNDS.forEach(({ file }, i) =>
        sharedClip(ctx, `${baseUrl}${file}`)
          .then((b) => (handWalkBuffers[i] = b))
          .catch((e) => console.warn("Hand walk sound failed to load:", e)),
      );
    }
    if (withRampSlowMoBoom) {
      sharedClip(ctx, `${baseUrl}${RAMP_SLOWMO_BOOM_FILE}`)
        .then((b) => (rampSlowMoBoomBuffer = b))
        .catch((e) => console.warn("Ramp slow motion boom failed to load:", e));
      sharedClip(ctx, `${baseUrl}${RAMP_HEARTBEAT_FILE}`)
        .then((b) => (rampHeartbeatBuffer = b))
        .catch((e) => console.warn("Ramp slow motion heartbeat failed to load:", e));
    }
    if (musicTrack) {
      sharedClip(ctx, `${baseUrl}${musicTrack.file}`)
        .then((b) => (musicBuffer = b))
        .catch((e) => console.warn("Race music failed to load:", e));
    }
    if (withRocketHit) {
      sharedClip(ctx, `${baseUrl}${ROCKET_HIT_FILE}`)
        .then((b) => (rocketHitBuffer = b))
        .catch((e) => console.warn("Rocket hit sound failed to load:", e));
      sharedClip(ctx, `${baseUrl}${ROCKET_LAUNCH_FILE}`)
        .then((b) => (rocketLaunchBuffer = b))
        .catch((e) => console.warn("Rocket launch sound failed to load:", e));
      sharedClip(ctx, `${baseUrl}${CABLE_SPARK_FILE}`)
        .then((b) => (cableSparkBuffer = b))
        .catch((e) => console.warn("Cable spark sound failed to load:", e));
      sharedClip(ctx, `${baseUrl}${CAR_SHOCK_FILE}`)
        .then((b) => (carShockBuffer = b))
        .catch((e) => console.warn("Car shock sound failed to load:", e));
    }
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

  function startLoop(name, when) {
    const src = ctx.createBufferSource();
    src.buffer = buffers[name];
    src.loop = true;
    const [a, b] = loopBounds(src.buffer);
    src.loopStart = a;
    src.loopEnd = b;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    src.connect(gain).connect(drive);
    src.start(when, a);
    return { src, gain };
  }

  function tryStart() {
    if (started || !wantStart || !buffers || !ctx || ctx.state !== "running") return;
    started = true;
    const t = ctx.currentTime + 0.02;
    playOnce("start", S.startVolume * S.engineVolume, t);
    idle = startLoop("idle", t + S.startToIdle);
    revBus = ctx.createGain();
    revBus.gain.value = 0;
    revBus.connect(drive);
    nextGrainAt = t + S.startToIdle;
    // the idle loop fades in under the start clip's tail
    idle.gain.gain.setValueAtTime(0, t + S.startToIdle);
    idle.gain.gain.linearRampToValueAtTime(S.idleVolume, t + S.startToIdle + 0.6);
    idle._mixFrom = t + S.startToIdle + 0.6;
  }

  /** Schedules high-revs grains up to the lookahead: each from a random spot of a random steady stretch. */
  function scheduleGrains(now) {
    if (nextGrainAt < now) nextGrainAt = now + 0.01; // after a pause (hidden tab, slow frame)
    const len = S.grainLength;
    while (nextGrainAt < now + GRAIN_LOOKAHEAD) {
      const span = REV_GRAIN_SPANS[(Math.random() * REV_GRAIN_SPANS.length) | 0];
      const rate = revRate * span.rate;
      const take = len * rate * GRAIN_TAKE_SPARE; // seconds of the file one grain may play (its fade ends it on time)
      const offset = span.from + Math.random() * Math.max(0, span.to - span.from - take);
      const src = ctx.createBufferSource();
      src.buffer = buffers.rev;
      src.playbackRate.value = rate;
      const env = ctx.createGain();
      env.gain.value = 0;
      env.gain.setValueCurveAtTime(GRAIN_CURVE, nextGrainAt, len);
      src.connect(env).connect(revBus);
      src.start(nextGrainAt, offset, take);
      const grain = { src, rate: span.rate };
      grains.add(grain);
      src.onended = () => {
        env.disconnect();
        grains.delete(grain);
      };
      nextGrainAt += (len / 2) * (1 + (Math.random() * 2 - 1) * S.grainJitter);
    }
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
   * @param {number} [timeScale] the game's time scale (1 = normal, lower in slow motion)
   */
  function update(dt, speedShare, gas, playing, reversing = false, timeScale = 1) {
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
    const shifted = g > gear && !reversing; // an upshift: revs drop
    if (reversing) gear = 0; // reverse has one gear
    else if (g > gear || gas) gear = g; // coasting keeps the higher gear, so the revs only wind down
    const from = gear > 0 ? ends[gear - 1] : 0;
    const k = Math.min(1, (v - from) / (ends[gear] - from));
    const [r0, r1] = gear === 0 ? S.gearRevs : gear === ends.length - 1 ? S.topRevs : S.shiftRevs;
    let target = Math.max(0, r0 + (r1 - r0) * k);
    if (gear === 0 && gas) target = Math.max(target, S.gasLaunch);
    if (reversing) {
      const [b0, b1] = S.reverseRevs;
      const kr = Math.min(1, v / S.reverseTopSpeed);
      target = Math.max(gas ? b0 : 0, b0 + (b1 - b0) * kr);
      if (!gas && v < 0.02) target = 0;
    }
    const rate = target > level ? S.riseRate : shifted || level - target > 0.2 ? S.shiftRate : S.fallRate;
    level += (target - level) * (1 - Math.exp(-rate * Math.min(dt, 0.1)));

    const now = ctx.currentTime;
    if (shifted) {
      const d = drive.gain;
      d.cancelScheduledValues(now);
      d.setValueAtTime(d.value, now);
      d.linearRampToValueAtTime(S.engineVolume * S.shiftDip, now + S.shiftDipIn);
      d.setValueAtTime(S.engineVolume * S.shiftDip, now + S.shiftDipIn + S.shiftDipHold);
      d.linearRampToValueAtTime(S.engineVolume, now + S.shiftDipIn + S.shiftDipHold + S.shiftDipOut);
    }
    if (prevGas && !gas && !reversing && speedShare > S.decelFrom && now >= decelReadyAt) {
      playOnce("decel", S.decelVolume * S.engineVolume * smooth01(S.decelFrom, 1, speedShare + 0.3));
      decelReadyAt = now + S.decelGap;
    }
    prevGas = gas;

    const revMix = smooth01(S.revFrom, S.revFull, level) * (reversing ? S.reverseRevMix : 1);
    const slow = smooth01(1, S.slowMoFloor, Math.min(1, timeScale)); // 0 at normal speed, 1 at the slowest
    slowPitch = 1 - (1 - S.slowMoPitch) * slow;
    const idleRate = (1 + (S.idleRateTop - 1) * level) * slowPitch;
    revRate = (S.revRateLow + (S.revRateTop - S.revRateLow) * smooth01(S.revFrom, 1, level)) * slowPitch;
    const tc = 0.02; // smoothing time constant for the audio params (s), just enough to avoid clicks
    // the cutoff moves on a log scale, so the muffling is heard evenly as it closes
    muffle.frequency.setTargetAtTime(MUFFLE_OPEN * Math.pow(S.slowMoMuffle / MUFFLE_OPEN, slow), now, tc);
    idle.src.playbackRate.setTargetAtTime(idleRate, now, tc);
    revBus.gain.setTargetAtTime(revMix * (1 + S.revLoudTop * smooth01(S.revLoudFrom, 1, level)), now, tc);
    for (const gr of grains) gr.src.playbackRate.setTargetAtTime(revRate * gr.rate, now, tc); // in step with the idle loop
    if (revMix > 0.001 || revBus.gain.value > 0.001) scheduleGrains(now);
    else nextGrainAt = 0; // silent: no grains
    if (now >= idle._mixFrom) {
      idle.gain.gain.setTargetAtTime(S.idleVolume * (1 - (1 - S.idleAtTop) * revMix), now, tc);
    }
  }

  /** Fades the engine out (scene hidden) or back in. */
  function setActive(on) {
    active = Boolean(on);
    fadeMaster();
    if (ctx && active && !document.hidden) ctx.resume().then(tryStart, () => {});
  }

  /** Fades all of it to the volume it should have now: silent when the scene is hidden or the sound is muted. */
  function fadeMaster() {
    if (!ctx) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(master.gain.value, now);
    master.gain.linearRampToValueAtTime(active && !isSoundMuted() ? S.volume : 0, now + S.fadeTime);
  }
  const stopMuteWatch = onSoundMutedChange(fadeMaster);

  function pickSquealClip() {
    let i = (Math.random() * SQUEAL_CLIPS.length) | 0;
    if (i === squealLast) i = (i + 1 + ((Math.random() * (SQUEAL_CLIPS.length - 1)) | 0)) % SQUEAL_CLIPS.length;
    squealLast = i;
    return i;
  }

  /** One squeal segment into the bus: `offset`..+`len` s of clip `i`, faded in (unless the onset) and out. */
  function squealSegment(i, offset, len, at, fadeIn) {
    const xf = S.squealCrossfade;
    const rate = (1 + (Math.random() * 2 - 1) * S.squealPitch) * slowPitch;
    const src = ctx.createBufferSource();
    src.buffer = squealBuffers[i];
    src.playbackRate.value = rate;
    const env = ctx.createGain();
    const dur = len / rate; // seconds it plays
    env.gain.setValueAtTime(fadeIn ? 0 : 1, at);
    if (fadeIn) env.gain.linearRampToValueAtTime(1, at + xf);
    env.gain.setValueAtTime(1, at + dur - xf);
    env.gain.linearRampToValueAtTime(0, at + dur);
    src.connect(env).connect(squealBus);
    src.start(at, offset, len);
    const seg = { src };
    squealSegs.push(seg);
    src.onended = () => {
      env.disconnect();
      squealSegs = squealSegs.filter((x) => x !== seg);
    };
    return at + dur - xf; // when the next one should start
  }

  function stopSqueal(now) {
    if (!squealBus) return;
    const g = squealBus.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + S.squealFade);
    for (const seg of squealSegs) seg.src.stop(now + S.squealFade + 0.02);
    const bus = squealBus;
    setTimeout(() => bus.disconnect(), (S.squealFade + 0.1) * 1000);
    squealBus = null;
    squealSegs = [];
  }

  /**
   * Call every frame with how hard the car turns: 0 = straight or slow, 1 = full steer at speed (0 in the air).
   * Past squealOn the squeal starts (a random clip's onset) and keeps going, chaining random segments of the
   * clips' steady parts, its volume following the turn; below squealOff it fades out.
   */
  function updateSqueal(turn) {
    if (disposed || !started || !squealBuffers || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const vol = (t) => S.squealVolume * (S.squealMinVolume + (1 - S.squealMinVolume) * smooth01(S.squealOn, 1, t));
    if (!squealBus) {
      if (turn < S.squealOn) return;
      squealBus = ctx.createGain();
      squealBus.gain.value = vol(turn);
      squealBus.connect(muffle);
      squealNextAt = squealSegment(pickSquealClip(), 0, S.squealOnset, now, false);
      return;
    }
    if (turn < S.squealOff) {
      stopSqueal(now);
      return;
    }
    squealBus.gain.setTargetAtTime(vol(turn), now, 0.05);
    if (squealNextAt < now) squealNextAt = now; // after a pause (hidden tab)
    while (squealNextAt < now + GRAIN_LOOKAHEAD) {
      const i = pickSquealClip();
      const [a, b] = SQUEAL_STEADY[i];
      const [l0, l1] = S.squealSegment;
      const len = Math.min(b - a, l0 + Math.random() * (l1 - l0));
      squealNextAt = squealSegment(i, a + Math.random() * (b - a - len), len, squealNextAt, true);
    }
  }

  /**
   * One gum impact: `strength` 0..1 (the scene maps the impact speed), `volumeScale` for quieter hits (behind
   * glass, say). Dropped past gumHitMaxPerSec.
   */
  function gumHit(strength, volumeScale = 1) {
    if (disposed || !gumHitBuffer || !ctx || ctx.state !== "running" || !active) return;
    const st = Math.min(1, Math.max(0, strength));
    if (st <= 0) return;
    const now = ctx.currentTime;
    gumHitTokens = Math.min(S.gumHitMaxPerSec * 0.1, gumHitTokens + (now - gumHitTokensAt) * S.gumHitMaxPerSec);
    gumHitTokensAt = now;
    if (gumHitTokens < 1) return;
    gumHitTokens -= 1;
    const [p0, p1] = S.gumHitPitch;
    const src = ctx.createBufferSource();
    src.buffer = gumHitBuffer;
    src.playbackRate.value = (p0 + Math.random() * (p1 - p0)) * (1 - S.gumHitPitchBySize * st) * slowPitch;
    const gain = ctx.createGain();
    const [v0, v1] = S.gumHitRandomVolume;
    gain.gain.value = S.gumHitVolume * Math.pow(st, S.gumHitCurve) * volumeScale * (v0 + Math.random() * (v1 - v0));
    src.connect(gain).connect(muffle);
    src.start(now);
    src.onended = () => gain.disconnect();
  }

  /** A whole clip, once, into the master (several may overlap); returns { src, gain }, or null if not played. */
  function playRocketClip(buffer, volume) {
    if (disposed || !buffer || !ctx || ctx.state !== "running" || !active) return null;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(master);
    src.start(ctx.currentTime);
    src.onended = () => gain.disconnect();
    return { src, gain };
  }
  /** The hand's walk (on: it's walking now): its layers from their starts as it starts, faded out as it ends. */
  function updateHandWalk(on) {
    if (disposed || !ctx) return;
    const now = ctx.currentTime;
    if (on && !handWalkLayers) {
      if (handWalkBuffers.some((b) => !b) || ctx.state !== "running" || !active) return;
      handWalkLayers = HAND_WALK_SOUNDS.map(({ volume }, i) => {
        const src = ctx.createBufferSource();
        src.buffer = handWalkBuffers[i];
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(volume, now + HAND_WALK_SOUND_FADE_IN);
        src.connect(gain).connect(master);
        src.start(now);
        src.onended = () => gain.disconnect();
        return { src, gain };
      });
    } else if (!on && handWalkLayers) {
      for (const { src, gain } of handWalkLayers) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + HAND_WALK_SOUND_FADE_OUT);
        try {
          src.stop(now + HAND_WALK_SOUND_FADE_OUT + 0.02);
        } catch (e) {
          /* already stopped */
        }
      }
      handWalkLayers = null;
    }
  }
  /** The ramp jump's slow motion beginning: the boom, once. */
  function rampSlowMoBoom() {
    playRocketClip(rampSlowMoBoomBuffer, RAMP_SLOWMO_BOOM_VOLUME);
  }
  /** The ramp jump's slow motion (on: it's slowed now): the heartbeat, looped from its start, faded out as it ends. */
  function updateRampHeartbeat(on) {
    if (disposed || !ctx) return;
    const now = ctx.currentTime;
    if (on && !rampHeartbeat) {
      if (!rampHeartbeatBuffer || ctx.state !== "running" || !active) return;
      const src = ctx.createBufferSource();
      src.buffer = rampHeartbeatBuffer;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(RAMP_HEARTBEAT_VOLUME, now + RAMP_HEARTBEAT_FADE_IN);
      src.connect(gain).connect(master);
      src.start(now);
      src.onended = () => gain.disconnect();
      rampHeartbeat = { src, gain };
    } else if (!on && rampHeartbeat) {
      const { src, gain } = rampHeartbeat;
      rampHeartbeat = null;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + RAMP_HEARTBEAT_FADE_OUT);
      try {
        src.stop(now + RAMP_HEARTBEAT_FADE_OUT + 0.02);
      } catch (e) {
        /* already stopped */
      }
    }
  }
  /** A rocket hitting its target. */
  function rocketHit(volumeScale = 1) {
    playRocketClip(rocketHitBuffer, ROCKET_HIT_VOLUME * volumeScale);
  }
  /** A car electrocuted by the cable. */
  function carShock(volumeScale = 1) {
    playRocketClip(carShockBuffer, CAR_SHOCK_VOLUME * volumeScale);
  }
  /** A pyramid cup hitting something: strength 0..1 (how hard). */
  function cupHit(strength) {
    if (disposed || !cupHitBuffer || !ctx || ctx.state !== "running" || !active) return;
    const st = Math.min(1, Math.max(0, strength));
    if (st <= 0) return;
    const now = ctx.currentTime;
    if (now - cupHitAt < CUP_HIT_GAP) return;
    cupHitAt = now;
    const src = ctx.createBufferSource();
    src.buffer = cupHitBuffer;
    src.playbackRate.value = (CUP_HIT_PITCH[0] + Math.random() * (CUP_HIT_PITCH[1] - CUP_HIT_PITCH[0])) * slowPitch;
    const gain = ctx.createGain();
    const rv = CUP_HIT_RANDOM_VOLUME[0] + Math.random() * (CUP_HIT_RANDOM_VOLUME[1] - CUP_HIT_RANDOM_VOLUME[0]);
    gain.gain.value = CUP_HIT_VOLUME * Math.pow(st, CUP_HIT_CURVE) * rv;
    src.connect(gain).connect(muffle);
    src.start(now);
    src.onended = () => gain.disconnect();
  }
  /** A crash (car into car, or into a rail): strength 0..1 (how hard). */
  function carCrash(strength = 1) {
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - carCrashLast < CAR_CRASH_GAP) return;
    const k = Math.min(1, Math.max(0, strength));
    const p = playRocketClip(carCrashBuffer, CAR_CRASH_VOLUME * (CAR_CRASH_MIN_SHARE + (1 - CAR_CRASH_MIN_SHARE) * k));
    if (!p) return;
    carCrashLast = now;
    p.src.playbackRate.value = CAR_CRASH_PITCH[0] + Math.random() * (CAR_CRASH_PITCH[1] - CAR_CRASH_PITCH[0]);
  }
  /** A rocket launching (its flight starting); returns a stop() that cuts it (a short fade) as the rocket hits. */
  function rocketLaunch(volumeScale = 1) {
    const p = playRocketClip(rocketLaunchBuffer, ROCKET_LAUNCH_VOLUME * volumeScale);
    if (!p) return () => {};
    let stopped = false;
    return () => {
      if (stopped || !ctx) return;
      stopped = true;
      const now = ctx.currentTime;
      try {
        p.gain.gain.cancelScheduledValues(now);
        p.gain.gain.setValueAtTime(p.gain.gain.value, now);
        p.gain.gain.linearRampToValueAtTime(0, now + ROCKET_LAUNCH_CUT_FADE);
        p.src.stop(now + ROCKET_LAUNCH_CUT_FADE + 0.01);
      } catch (e) {
        /* already ended */
      }
    };
  }

  /**
   * The electric cable's hum, each frame: `level` 0..1 (0 = the cable at rest). Its loop starts when it's active,
   * its volume follows the level, and it stops a moment after it's back at rest.
   */
  function updateCableSpark(level) {
    if (disposed || !cableSparkBuffer || !ctx || ctx.state !== "running") return;
    const lv = Math.min(1, Math.max(0, level || 0));
    const now = ctx.currentTime;
    if (lv > 0.001 && !cableSpark) {
      const src = ctx.createBufferSource();
      src.buffer = cableSparkBuffer;
      src.loop = true;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(gain).connect(master);
      src.start(now, Math.random() * cableSparkBuffer.duration); // from anywhere in it: not the same start each time
      cableSpark = { src, gain };
    }
    if (!cableSpark) return;
    cableSpark.gain.gain.setTargetAtTime(CABLE_SPARK_VOLUME * lv, now, CABLE_SPARK_FADE / 3);
    if (lv > 0.001) cableSparkQuietSince = -1;
    else if (cableSparkQuietSince < 0) cableSparkQuietSince = now;
    else if (now - cableSparkQuietSince > CABLE_SPARK_FADE * 3) {
      const { src, gain } = cableSpark;
      cableSpark = null;
      cableSparkQuietSince = -1;
      try {
        src.stop();
      } catch (e) {
        /* already stopped */
      }
      src.onended = () => gain.disconnect();
    }
  }

  /** The hand's slow motion (on: it's slowed now): its sound from the start as it begins, faded out as it ends. */
  function updateHandSlowMo(on) {
    if (disposed || !ctx) return;
    const now = ctx.currentTime;
    if (on && !handSlowMo) {
      if (!handSlowMoBuffer || ctx.state !== "running" || !active) return;
      const src = ctx.createBufferSource();
      src.buffer = handSlowMoBuffer;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(HAND_SLOWMO_VOLUME, now + HAND_SLOWMO_FADE_IN);
      src.connect(gain).connect(master);
      src.start(now);
      const h = { src, gain };
      src.onended = () => {
        gain.disconnect();
        if (handSlowMo === h) handSlowMo = null;
      };
      handSlowMo = h;
    } else if (!on && handSlowMo) {
      const { src, gain } = handSlowMo;
      handSlowMo = null;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(gain.gain.value, now);
      gain.gain.linearRampToValueAtTime(0, now + HAND_SLOWMO_FADE_OUT);
      try {
        src.stop(now + HAND_SLOWMO_FADE_OUT + 0.02);
      } catch (e) {
        /* already stopped */
      }
    }
  }

  /** The race music from `pos` s into the track, faded in over `fadeIn` s. */
  function startMusic(pos, fadeIn) {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = musicBuffer;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(musicTrack.volume, now + fadeIn);
    src.connect(gain).connect(master);
    const offset = Math.max(0, Math.min(pos, musicBuffer.duration - 0.05));
    src.start(now, offset);
    const m = { src, gain, pos: offset, at: now, rate: 1 }; // pos: s into the track at context time `at`
    src.onended = () => {
      gain.disconnect();
      if (music === m) music = null;
    };
    music = m;
  }
  function fadeOutMusic(m, sec) {
    const now = ctx.currentTime;
    m.gain.gain.cancelScheduledValues(now);
    m.gain.gain.setValueAtTime(m.gain.gain.value, now);
    m.gain.gain.linearRampToValueAtTime(0, now + sec);
    try {
      m.src.stop(now + sec + 0.02);
    } catch (e) {
      /* already stopped */
    }
  }
  /**
   * Per frame: `want` a number = where in the track (s) it should be now (started there; caught up by its speed when a
   * little off; jumped there when off by more than RACE_MUSIC_RESYNC, at most once per RACE_MUSIC_RESYNC_GAP unless
   * `force`); true = keep playing as it
   * is (from the loop's start if not playing yet); null / false = faded out.
   */
  function updateMusic(want, force = false) {
    if (disposed || !ctx) return;
    if (typeof want !== "number" && !want) {
      if (music) fadeOutMusic(music, RACE_MUSIC_FADE_OUT);
      music = null;
      return;
    }
    if (!musicBuffer || ctx.state !== "running") return;
    const target = typeof want === "number" ? want : null;
    if (!music) {
      if (active) startMusic(target ?? musicTrack.loopFrom, RACE_MUSIC_FADE_IN);
      return;
    }
    const now = ctx.currentTime;
    music.pos += (now - music.at) * music.rate;
    music.at = now;
    const at = music.pos;
    // In step with the scene: a little faster or slower until caught up (normal speed while it just plays on).
    const off = target === null ? 0 : target - at;
    const aim =
      Math.abs(off) <= RACE_MUSIC_DEAD_BAND
        ? 1
        : 1 + Math.max(-RACE_MUSIC_RATE_MAX, Math.min(RACE_MUSIC_RATE_MAX, off * RACE_MUSIC_CATCH_UP));
    const rate = music.rate + (aim - music.rate) * Math.min(1, RACE_MUSIC_RATE_EASE * (now - (music.rateAt ?? now)));
    music.rateAt = now;
    if (Math.abs(rate - music.rate) > 1e-5) {
      music.rate = rate;
      music.src.playbackRate.setValueAtTime(rate, now);
    }
    if (target !== null && Math.abs(at - target) > RACE_MUSIC_RESYNC && (force || now - musicJumpAt >= RACE_MUSIC_RESYNC_GAP)) {
      musicJumpAt = now;
      fadeOutMusic(music, RACE_MUSIC_RESYNC_XFADE);
      startMusic(target, RACE_MUSIC_RESYNC_XFADE);
    } else if (at >= musicTrack.loopEnd - musicTrack.loopXfade) {
      fadeOutMusic(music, musicTrack.loopXfade);
      startMusic(musicTrack.loopFrom, musicTrack.loopXfade);
    }
  }

  /** One bottle impact: `strength` 0..1 (the scene maps the impact speed); a random flick, not the last one. */
  function bottleHit(strength) {
    if (disposed || !bottleHitBuffers || !ctx || ctx.state !== "running" || !active) return;
    const st = Math.min(1, Math.max(0, strength));
    if (st <= 0) return;
    const now = ctx.currentTime;
    if (now - bottleHitAt < S.bottleHitGap) return;
    bottleHitAt = now;
    const n = bottleHitBuffers.length;
    let i = (Math.random() * n) | 0;
    if (i === bottleHitLast) i = (i + 1 + ((Math.random() * (n - 1)) | 0)) % n;
    bottleHitLast = i;
    const [p0, p1] = S.bottleHitPitch;
    const [v0, v1] = S.bottleHitRandomVolume;
    const src = ctx.createBufferSource();
    src.buffer = bottleHitBuffers[i];
    src.playbackRate.value = (p0 + Math.random() * (p1 - p0)) * slowPitch;
    const gain = ctx.createGain();
    gain.gain.value = S.bottleHitVolume * Math.pow(st, S.bottleHitCurve) * (v0 + Math.random() * (v1 - v0));
    src.connect(gain).connect(muffle);
    src.start(now);
    src.onended = () => gain.disconnect();
  }

  /** One roll segment into the bus: `offset`..+`len` s of the clip at `rate`, matched in loudness, faded. */
  function rollSegment(offset, len, at, rate, fadeIn, level) {
    const xf = S.rollCrossfade;
    const src = ctx.createBufferSource();
    src.buffer = rollBuffer;
    src.playbackRate.value = rate;
    const env = ctx.createGain();
    const dur = len / rate;
    env.gain.setValueAtTime(fadeIn ? 0 : level, at);
    if (fadeIn) env.gain.linearRampToValueAtTime(level, at + xf);
    env.gain.setValueAtTime(level, at + dur - xf);
    env.gain.linearRampToValueAtTime(0, at + dur);
    src.connect(env).connect(rollBus);
    src.start(at, offset, len);
    const seg = { src };
    rollSegs.push(seg);
    src.onended = () => {
      env.disconnect();
      rollSegs = rollSegs.filter((x) => x !== seg);
    };
    return at + dur - xf;
  }

  function stopRoll(now) {
    if (!rollBus) return;
    const g = rollBus.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + S.rollFade);
    for (const seg of rollSegs) seg.src.stop(now + S.rollFade + 0.02);
    const bus = rollBus;
    setTimeout(() => bus.disconnect(), (S.rollFade + 0.1) * 1000);
    rollBus = null;
    rollSegs = [];
  }

  /**
   * Call every frame with how fast the bottle rolls (0..1; 0 when it is not rolling on a surface). Past rollOn the
   * clip's onset plays, then random segments of its steady part, each matched in loudness, cross-faded, for as
   * long as it rolls; the volume and pitch follow the roll; below rollOff it fades out.
   */
  function updateRoll(roll) {
    if (disposed || !rollBuffer || !ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const dt = Math.min(0.1, Math.max(0, now - rollAt));
    rollAt = now;
    const target = Math.min(1, Math.max(0, roll));
    const tau = target > rollLevel ? S.rollAttack : S.rollRelease;
    rollLevel += (target - rollLevel) * (1 - Math.exp(-dt / tau));
    const r = rollLevel;
    const vol = S.rollVolume * (S.rollMinVolume + (1 - S.rollMinVolume) * smooth01(S.rollOn, 1, r));
    const rate = (S.rollRate[0] + (S.rollRate[1] - S.rollRate[0]) * r) * slowPitch;
    if (!rollBus) {
      if (r < S.rollOn) return;
      rollBus = ctx.createGain();
      rollBus.gain.value = vol;
      rollBus.connect(muffle);
      rollNextAt = rollSegment(0, S.rollOnset, now, rate, false, 1);
      return;
    }
    if (r < S.rollOff) {
      stopRoll(now);
      return;
    }
    rollBus.gain.setTargetAtTime(vol, now, 0.08);
    for (const seg of rollSegs) seg.src.playbackRate.setTargetAtTime(rate, now, 0.08);
    if (rollNextAt < now) rollNextAt = now;
    while (rollNextAt < now + GRAIN_LOOKAHEAD) {
      const [a, b] = ROLL_STEADY;
      const [l0, l1] = S.rollSegment;
      const len = l0 + Math.random() * (l1 - l0);
      const off = a + Math.random() * (b - a - len);
      const level = Math.min(2, rollSteadyRms / rmsOf(rollBuffer, off, off + len)); // even loudness
      rollNextAt = rollSegment(off, len, rollNextAt, rate, true, level);
    }
  }

  /** One burning segment into the fire bus, matched in loudness to the steady part, cross-faded. */
  function fireSegment(offset, len, at, fadeIn, level) {
    const xf = S.fireCrossfade;
    const src = ctx.createBufferSource();
    src.buffer = fireBuffer;
    src.playbackRate.value = slowPitch;
    const env = ctx.createGain();
    const dur = len / slowPitch;
    env.gain.setValueAtTime(fadeIn ? 0 : level, at);
    if (fadeIn) env.gain.linearRampToValueAtTime(level, at + xf);
    env.gain.setValueAtTime(level, at + dur - xf);
    env.gain.linearRampToValueAtTime(0, at + dur);
    src.connect(env).connect(fireBus);
    src.start(at, offset, len);
    const seg = { src };
    fireSegs.push(seg);
    src.onended = () => {
      env.disconnect();
      fireSegs = fireSegs.filter((x) => x !== seg);
    };
    return at + dur - xf;
  }

  function ensureFireBus(vol) {
    if (fireBus) return false;
    fireBus = ctx.createGain();
    fireBus.gain.value = vol;
    fireBus.connect(muffle);
    return true;
  }

  /** The flame lights: the fire-catching burst, then the burning goes on (updateFire keeps it going). */
  function igniteFire() {
    if (disposed || !fireBuffer || !ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    if (fireBus) stopFire(now, 0.06); // a fresh catch over the old burning
    // the burst at its own level, straight out (not through the burning's gain, which fades in with the flame)
    const xf = S.fireCrossfade;
    const src = ctx.createBufferSource();
    src.buffer = fireBuffer;
    src.playbackRate.value = slowPitch;
    const env = ctx.createGain();
    const dur = (FIRE_BURST_LEN - FIRE_BURST_FROM) / slowPitch;
    env.gain.setValueAtTime(S.fireBurstVolume, now);
    env.gain.setValueAtTime(S.fireBurstVolume, now + dur - xf);
    env.gain.linearRampToValueAtTime(0, now + dur);
    src.connect(env).connect(muffle);
    src.start(now, FIRE_BURST_FROM, FIRE_BURST_LEN - FIRE_BURST_FROM);
    src.onended = () => env.disconnect();
    // the burning takes over as the burst ends
    ensureFireBus(S.fireVolume);
    fireNextAt = now + dur - xf;
    fireLitAt = now;
  }

  function stopFire(now, fade = S.fireFade) {
    if (!fireBus) return;
    const g = fireBus.gain;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(0, now + fade);
    for (const seg of fireSegs) seg.src.stop(now + fade + 0.02);
    const bus = fireBus;
    setTimeout(() => bus.disconnect(), (fade + 0.1) * 1000);
    fireBus = null;
    fireSegs = [];
  }

  /** Call every frame with how strongly the flame shows (0..1): the burning follows it, and fades out with it. */
  function updateFire(level) {
    if (disposed || !fireBuffer || !ctx || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const l = Math.min(1, Math.max(0, level));
    if (!fireBus) {
      if (l < S.fireOn) return;
      ensureFireBus(S.fireVolume * l); // showing without a catch: the burning fades in
      fireNextAt = now;
    } else if (l < S.fireOff && now - fireLitAt > FIRE_LIGHT_GRACE) {
      stopFire(now);
      return;
    }
    fireBus.gain.setTargetAtTime(S.fireVolume * Math.max(l, S.fireOn), now, 0.08);
    if (fireNextAt < now) fireNextAt = now;
    while (fireNextAt < now + GRAIN_LOOKAHEAD) {
      const [a, b] = FIRE_STEADY;
      const [l0, l1] = S.fireSegment;
      const len = l0 + Math.random() * (l1 - l0);
      const off = a + Math.random() * (b - a - len);
      const lv = Math.min(2, fireSteadyRms / rmsOf(fireBuffer, off, off + len));
      fireNextAt = fireSegment(off, len, fireNextAt, true, lv);
    }
  }

  function dispose() {
    disposed = true;
    stopMuteWatch();
    GESTURES.forEach((g) => window.removeEventListener(g, unlock, { capture: true }));
    document.removeEventListener("visibilitychange", onVisibility);
    if (!ctx) return;
    master.disconnect();
    // the shared context closes with the last car's sound
    if (--sharedUsers <= 0 && ctx === sharedCtx) {
      ctx.close().catch(() => {});
      sharedCtx = null;
      sharedClips.clear();
    }
  }

  // A stage with music: its sound starts with the page where the browser allows it (each stage is its own page load:
  // without this, nothing plays until a click or key on it, so its intro would be silent), else at the first gesture.
  if (musicTrack) unlock();

  return {
    settings: S,
    update,
    updateSqueal,
    gumHit,
    bottleHit,
    updateRoll,
    igniteFire,
    updateFire,
    rocketHit,
    rocketLaunch,
    updateCableSpark,
    carShock,
    carCrash,
    cupHit,
    updateHandSlowMo,
    updateHandWalk,
    rampSlowMoBoom,
    updateRampHeartbeat,
    updateMusic,
    setActive,
    dispose,
  };
}
