/**
 * The about page's content, one entry per scroll section, in order. Each section sets the scene behind its text
 * (blended between sections as you scroll):
 *   look      accent / accent2 (the scene's light colours: the track shades between them), lights / wire / explode
 *             (the car's head, tail and roof lights; blueprint: dark with its edges drawn; its parts pulled apart)
 *   car       where the car sits on screen: { x, y } (share of the half width / height), scale
 *   track     the track the car drives on (aboutTrack.js): yaw (deg: the way it drives, 0 = toward you, 90 = to the
 *             right, 180 = away), tilt (deg: the track's surface turned toward you), speed (units/s), width,
 *             bend / hill (it bending away sideways / up beyond the car), look [lanes, grid, liquid] (0..1 each)
 *   cloud     the balls' swarm: { x, y } its centre (share of the half width / height), size (share of the half
 *             height), swirl (0..1)
 *   env       the surroundings of the track (aboutEnv.js): "gates", "pillars", "city", "orbs", "floor" (one or more)
 *   chase     the office's green hand chases the car down the track, its flame lit (aboutHand.js)
 *   road      what waits on the track ahead for the car to run into, as the section comes on screen (the rooms'
 *             order): "ducks", "musa" (the office's), "pyramid" (the kitchen's cup pyramid)
 *   drop      characters dropped onto the section's text (they land on it, dent its letters, fall when it goes)
 *   rockets   the car fires the meeting room's rockets at the section's heading
 */
const LOOK = { lights: 1, wire: 0, explode: 0 };
const TRACK = { tilt: 18, speed: 6, width: 5.2, bend: 0, hill: 0 };

export const ABOUT_SECTIONS = [
  {
    id: "intro",
    nav: "Intro",
    align: "left",
    look: { ...LOOK, accent: 0x8b5cff, accent2: 0x3dd5ff },
    car: { x: 0.45, y: -0.4, scale: 1 },
    track: { ...TRACK, yaw: 40, bend: 1.2, hill: 0.3, look: [1, 0, 0.6] },
    env: ["orbs"],
    cloud: { x: 0.35, y: 0.25, size: 0.9, swirl: 0.4 },
    drop: ["duck"],
  },
  {
    id: "idea",
    nav: "The idea",
    align: "right",
    look: { ...LOOK, accent: 0x6d7bff, accent2: 0xff4fd8 },
    car: { x: -0.5, y: -0.42, scale: 1 },
    track: { ...TRACK, yaw: 62, bend: -1.2, look: [0.7, 0.8, 0] },
    env: ["gates"],
    cloud: { x: -0.5, y: 0.3, size: 0.6, swirl: 0.3 },
    road: ["ducks", "musa"],
  },
  {
    id: "worlds",
    nav: "Rooms",
    align: "left",
    look: { ...LOOK, accent: 0xff8a3d, accent2: 0xff3d6e },
    car: { x: 0.5, y: -0.45, scale: 0.95 },
    track: { ...TRACK, yaw: 18, tilt: 20, speed: 7, bend: 1, hill: 0.4, look: [0.4, 0, 1] },
    env: ["city"],
    cloud: { x: 0.55, y: 0.2, size: 0.6, swirl: 0.25 },
    road: ["pyramid"],
  },
  {
    id: "blender",
    nav: "Blender",
    align: "right",
    look: { ...LOOK, accent: 0x3dd5ff, accent2: 0x8b5cff, lights: 0, wire: 1, explode: 0 },
    car: { x: -0.45, y: -0.2, scale: 1 },
    track: { ...TRACK, yaw: -22, tilt: 24, speed: 0, bend: 0.6, look: [0, 1, 0.15] },
    env: ["floor"],
    cloud: { x: -0.4, y: 0.1, size: 0.8, swirl: 0.15 },
  },
  {
    id: "three",
    nav: "three.js",
    align: "left",
    look: { ...LOOK, accent: 0xff4fd8, accent2: 0x7a4dff },
    // facing the text, its wheels level with the heading: it fires at it
    car: { x: 0.62, y: -0.15, scale: 0.8 },
    track: { ...TRACK, yaw: -72, tilt: 16, speed: 1.5, bend: -0.8, look: [1, 0, 0.5] },
    env: ["pillars"],
    cloud: { x: 0.5, y: 0.3, size: 0.7, swirl: 0.45 },
    rockets: true,
  },
  {
    id: "stack",
    nav: "Stack",
    align: "center",
    look: { ...LOOK, accent: 0x5cffb0, accent2: 0x3da5ff },
    car: { x: 0, y: -0.8, scale: 0.6 },
    track: { ...TRACK, yaw: -42, tilt: 22, speed: 8, bend: 0.5, hill: 0.6, look: [0.6, 0.4, 0.4] },
    env: ["gates", "floor"],
    cloud: { x: 0, y: 0.1, size: 1.1, swirl: 0.3 },
  },
  {
    id: "play",
    nav: "Play",
    align: "center",
    look: { ...LOOK, accent: 0x8b5cff, accent2: 0xff4fd8 },
    car: { x: 0, y: -0.12, scale: 0.85 },
    track: { ...TRACK, yaw: -38, tilt: 18, speed: 10, bend: 0, hill: 0.9, look: [1, 0, 1] },
    env: ["orbs", "pillars"],
    chase: true,
    cloud: { x: 0, y: 0.25, size: 0.9, swirl: 0.6 },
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
