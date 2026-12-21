/**
 * The about page's content, one entry per scroll section, in order. Each section has a `stage` (the set built
 * round the car while it's on screen: aboutScene.js's stages) and a `shot` (where the camera and the look go;
 * blended between sections as you scroll):
 *   az / el   camera azimuth / elevation around the car (degrees; az 0 = in front of it, 180 = behind)
 *   dist      camera distance, in car lengths
 *   side      where the car sits across the screen (-1 left .. 1 right), so it clears the text
 *   accent    the scene's light colour (rim lights, floor grid, particles)
 *   lights    head / tail / roof lights on (0..1)
 *   speed     the track streaming by and the wheels turning (0..1)
 *   wire      blueprint: the car dark with its edges drawn in the accent (0..1)
 *   explode   the car's parts pulled apart (0..1)
 *   rocket    the meeting room's rocket launcher on the roof (0..1)
 *   dust / sparks / streaks   the particles: drifting motes, rising sparks, speed streaks (0..1 each)
 * `pin` sections are taller (in screen heights) with their text held in place while you scroll through them.
 */
const SHOT = { lights: 1, speed: 0, wire: 0, explode: 0, rocket: 0, dust: 0, sparks: 0, streaks: 0 };

export const ABOUT_SECTIONS = [
  {
    id: "intro",
    nav: "Intro",
    align: "left",
    stage: "turntable",
    shot: { ...SHOT, az: 35, el: 12, dist: 3.28, side: 0.72, accent: 0x8b5cff, sparks: 1 },
  },
  {
    id: "idea",
    nav: "The idea",
    align: "right",
    stage: "road",
    shot: { ...SHOT, az: 90, el: 5, dist: 3.66, side: -0.72, accent: 0x8b5cff, speed: 1, streaks: 1 },
  },
  {
    id: "worlds",
    nav: "Worlds",
    align: "left",
    pin: 3,
    stage: "worlds",
    // its camera and colour come from the world on screen (ABOUT_WORLDS)
    shot: { ...SHOT, az: 35, el: 14, dist: 3.5, side: 0.72, accent: 0x8b5cff, dust: 0.7 },
  },
  {
    id: "blender",
    nav: "Blender",
    align: "right",
    stage: "blueprint",
    shot: { ...SHOT, az: 215, el: 26, dist: 3.8, side: -0.72, accent: 0x3dd5ff, lights: 0, wire: 1, explode: 1, dust: 0.35 },
  },
  {
    id: "three",
    nav: "three.js",
    align: "left",
    stage: "tunnel",
    shot: { ...SHOT, az: 300, el: 9, dist: 2.83, side: 0.72, accent: 0xff4fd8, speed: 0.85, streaks: 0.8 },
  },
  {
    id: "stack",
    nav: "Stack",
    align: "center",
    stage: "orbit",
    shot: { ...SHOT, az: 225, el: 68, dist: 3.45, side: 0, accent: 0x5cffb0, dust: 0.5 },
  },
  {
    id: "play",
    nav: "Play",
    align: "center",
    stage: "road",
    shot: { ...SHOT, az: 360, el: 7, dist: 2.7, side: 0, accent: 0x8b5cff, sparks: 0.5 },
  },
];

/**
 * The worlds section: one at a time as you scroll through it. Each brings its colour, its camera (`shot`, over the
 * section's) and its set: the office's hand walking round the car with the duck and musa, the kitchen's cup pyramid
 * the car drives through, the meeting room's rockets fired at targets ahead.
 */
export const ABOUT_WORLDS = [
  {
    name: "The Office",
    accent: 0x8b5cff,
    shot: { az: 35, el: 16, dist: 3.9, rocket: 0, dust: 0.7, sparks: 0 },
    text: "A desk at night. Jump the notebook ramp into slow motion, light up the keyboard, and keep clear of the creeping green hand.",
  },
  {
    name: "The Kitchen",
    accent: 0xff8a3d,
    shot: { az: 158, el: 15, dist: 3.5, rocket: 0, dust: 0.4, sparks: 0 },
    text: "A countertop race. Wait for the green light, then tear past bottles and cups across the counter.",
  },
  {
    name: "The Meeting Room",
    accent: 0x3da5ff,
    shot: { az: 200, el: 30, dist: 3.9, rocket: 1, dust: 0, sparks: 0.8 },
    text: "The lights go out, the screen goes dark mode, and every car gets a rocket launcher. Ready, set, go.",
  },
];

/** The stack section's cards (hovering one tints the scene in its colour). */
export const ABOUT_STACK = [
  { name: "three.js", role: "Real-time 3D in WebGL: PBR materials, bloom, custom shaders", accent: 0xff4fd8 },
  { name: "Blender", role: "Modeling, texturing and baking the car and the rooms", accent: 0x3dd5ff },
  { name: "React", role: "The game shell, menus, intros and transitions", accent: 0x61dafb },
  { name: "cannon-es", role: "Physics: the car, ramps, bottles and falling props", accent: 0xffd23d },
  { name: "Web Audio API", role: "A live engine with gears, tyre squeal, music on the beat", accent: 0xff5a3d },
  { name: "WebXR", role: "Drive it in VR on a headset", accent: 0x9b8cff },
  { name: "Vite", role: "Dev server and builds", accent: 0xb07cff },
  { name: "Astro + Wix", role: "Pages, routing and hosting on Wix Headless", accent: 0x5cffb0 },
  { name: "Claude Code", role: "AI pair programming, from first commit to this page", accent: 0xd97757 },
];
