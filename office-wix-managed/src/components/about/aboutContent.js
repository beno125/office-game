/**
 * The about page's content, one entry per scroll section, in order. Each section sets the scene behind its text
 * (blended between sections as you scroll):
 *   tunnel    the endless tunnel the camera flies through: "spiral" (turning polygon rings of glowing beams),
 *             "arches" (a corridor of arches) or "shaft" (walls of blocks, some lit)
 *   look      accent (the scene's light colour), twist (the tunnel turning, rad/s), flow (it streaming toward you,
 *             0..1), lights / wire / explode (the car's head, tail and roof lights; blueprint: dark with its edges
 *             drawn; its parts pulled apart, 0..1 each)
 *   cloud     the ball particles' swarm: { x, y } its centre (share of the screen's half width / height),
 *             `size` its spread (share of the screen's half height), `swirl` its turning (0..1)
 *   car       the car: { x, y } on screen (share of the half width / height), yaw (deg, 0 = facing you, -90 = facing
 *             left), tilt (deg, its roof toward you), roll (deg), scale
 *   drop      characters from the game's rooms dropped onto this section's text as it comes on screen (in the rooms'
 *             order: the office's duck and musa, the kitchen's cups); `pyramid` the kitchen's cup pyramid stacked on
 *             its heading for the car to drive through; `rockets` the car fires the meeting room's rockets at it
 */
const LOOK = { twist: 0.08, flow: 0.25, lights: 1, wire: 0, explode: 0 };

export const ABOUT_SECTIONS = [
  {
    id: "intro",
    nav: "Intro",
    align: "left",
    tunnel: "spiral",
    look: { ...LOOK, accent: 0x8b5cff, twist: 0.12 },
    cloud: { x: 0.42, y: 0.12, size: 0.95, swirl: 0.6 },
    car: { x: 0.45, y: -0.42, yaw: 32, tilt: 14, roll: 0, scale: 1 },
    drop: ["duck"],
  },
  {
    id: "idea",
    nav: "The idea",
    align: "right",
    tunnel: "arches",
    look: { ...LOOK, accent: 0x6d7bff, flow: 0.6 },
    cloud: { x: -0.5, y: 0.25, size: 0.6, swirl: 0.35 },
    car: { x: -0.5, y: -0.38, yaw: 90, tilt: 9, roll: 0, scale: 1 },
    drop: ["musa", "duck", "duck"],
  },
  {
    id: "worlds",
    nav: "Rooms",
    align: "left",
    tunnel: "shaft",
    look: { ...LOOK, accent: 0xff8a3d, twist: 0.03, flow: 0.15 },
    cloud: { x: 0.55, y: -0.1, size: 0.7, swirl: 0.25 },
    // it drives along the top of the heading into the cups (its run: aboutProps.js)
    car: { x: 0.6, y: -0.3, yaw: -90, tilt: 10, roll: 0, scale: 0.62 },
    pyramid: true,
  },
  {
    id: "blender",
    nav: "Blender",
    align: "right",
    tunnel: "spiral",
    look: { ...LOOK, accent: 0x3dd5ff, twist: -0.05, flow: 0.12, lights: 0, wire: 1, explode: 1 },
    cloud: { x: -0.45, y: 0.0, size: 0.85, swirl: 0.15 },
    car: { x: -0.45, y: -0.15, yaw: 215, tilt: 24, roll: 0, scale: 1 },
  },
  {
    id: "three",
    nav: "three.js",
    align: "left",
    tunnel: "shaft",
    look: { ...LOOK, accent: 0xff4fd8, twist: 0.05, flow: 0.4 },
    cloud: { x: 0.5, y: 0.2, size: 0.75, swirl: 0.5 },
    // facing the text, its wheels level with the heading: it fires at it
    car: { x: 0.62, y: -0.15, yaw: -70, tilt: 0, roll: 0, scale: 0.8 },
    rockets: true,
  },
  {
    id: "stack",
    nav: "Stack",
    align: "center",
    tunnel: "arches",
    look: { ...LOOK, accent: 0x5cffb0, twist: 0.02, flow: 0.2 },
    cloud: { x: 0, y: 0, size: 1.15, swirl: 0.3 },
    car: { x: 0, y: -0.8, yaw: 0, tilt: 18, roll: 0, scale: 0.55 },
    drop: ["cup", "duck", "cup", "cup", "duck", "cup"],
  },
  {
    id: "play",
    nav: "Play",
    align: "center",
    tunnel: "spiral",
    look: { ...LOOK, accent: 0x8b5cff, twist: 0.1, flow: 0.5 },
    cloud: { x: 0, y: 0.15, size: 0.9, swirl: 0.7 },
    car: { x: 0, y: 0.1, yaw: 180, tilt: 10, roll: 0, scale: 0.9 },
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
