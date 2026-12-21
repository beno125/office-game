/**
 * The about page's content, one entry per scroll section, in order. Each `shot` is where the 3D scene goes while
 * that section is on screen (aboutScene.js blends between them as you scroll):
 *   az / el   camera azimuth / elevation around the car (degrees; az 0 = in front of it, 180 = behind)
 *   dist      camera distance, in car lengths
 *   side      where the car sits across the screen (-1 left .. 1 right), so it clears the text
 *   accent    the scene's light colour (rim lights, floor grid, dust)
 *   lights    head / tail lights on (0..1)
 *   speed     the floor and dust streaming by, the wheels turning (0..1)
 *   wire      blueprint: the car dark with its edges drawn in the accent (0..1)
 *   explode   the car's parts pulled apart (0..1)
 *   rocket    the meeting room's rocket launcher on the roof (0..1)
 * `pin` sections are taller (in screen heights) with their text held in place while you scroll through them.
 */
export const ABOUT_SECTIONS = [
  {
    id: "intro",
    nav: "Intro",
    align: "left",
    shot: { az: 35, el: 12, dist: 3.28, side: 0.72, accent: 0x8b5cff, lights: 1, speed: 0, wire: 0, explode: 0, rocket: 0 },
  },
  {
    id: "idea",
    nav: "The idea",
    align: "right",
    shot: { az: 90, el: 5, dist: 3.66, side: -0.72, accent: 0x8b5cff, lights: 1, speed: 1, wire: 0, explode: 0, rocket: 0 },
  },
  {
    id: "worlds",
    nav: "Worlds",
    align: "left",
    pin: 3,
    shot: { az: 145, el: 16, dist: 3.36, side: 0.72, accent: 0x8b5cff, lights: 1, speed: 0.35, wire: 0, explode: 0, rocket: 0 },
  },
  {
    id: "blender",
    nav: "Blender",
    align: "right",
    shot: { az: 215, el: 26, dist: 3.8, side: -0.72, accent: 0x3dd5ff, lights: 0, speed: 0, wire: 1, explode: 1, rocket: 0 },
  },
  {
    id: "three",
    nav: "three.js",
    align: "left",
    shot: { az: 290, el: 9, dist: 2.83, side: 0.72, accent: 0xff4fd8, lights: 1, speed: 0.15, wire: 0, explode: 0, rocket: 0 },
  },
  {
    id: "sound",
    nav: "Sound",
    align: "right",
    shot: { az: 180, el: 8, dist: 3.1, side: -0.72, accent: 0xff5a3d, lights: 1, speed: 0, wire: 0, explode: 0, rocket: 0 },
  },
  {
    id: "stack",
    nav: "Stack",
    align: "center",
    shot: { az: 225, el: 68, dist: 3.45, side: 0, accent: 0x5cffb0, lights: 1, speed: 0, wire: 0, explode: 0, rocket: 0 },
  },
  {
    id: "claude",
    nav: "Claude Code",
    align: "left",
    shot: { az: 300, el: 18, dist: 3.19, side: 0.72, accent: 0xd97757, lights: 1, speed: 0, wire: 0, explode: 0, rocket: 0 },
  },
  {
    id: "play",
    nav: "Play",
    align: "center",
    shot: { az: 360, el: 7, dist: 2.7, side: 0, accent: 0x8b5cff, lights: 1, speed: 0, wire: 0, explode: 0, rocket: 0 },
  },
];

/** The worlds section: one at a time as you scroll through it (the scene takes on its colour). */
export const ABOUT_WORLDS = [
  {
    name: "The Office",
    accent: 0x8b5cff,
    text: "A desk at night. Jump the notebook ramp into slow motion, light up the keyboard, and keep clear of the creeping green hand.",
  },
  {
    name: "The Kitchen",
    accent: 0xff8a3d,
    text: "A countertop race. Wait for the green light, then tear past bottles and cups across the counter.",
  },
  {
    name: "The Meeting Room",
    accent: 0x3da5ff,
    text: "The lights go out, the screen goes dark mode, and every car gets a rocket launcher. Ready, set, go.",
    rocket: true,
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

/** The Claude Code section's figures. */
export const ABOUT_STATS = [
  { value: "440+", label: "commits" },
  { value: "75k", label: "lines of code" },
  { value: "31", label: "sounds" },
  { value: "3", label: "worlds" },
];
