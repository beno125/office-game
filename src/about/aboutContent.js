/**
 * The about page's content, one entry per scroll section, in order. Each section sets the scene behind its text
 * (blended between sections as you scroll):
 *   enter     how its text comes in (about.css): "slide" (sideways), "letters" (the heading's letters rising one by one),
 *             "wipe" (uncovered from its side), "rise" (lines up out of a mask), "words" (word by word out of a blur),
 *             "scale" (shrinking in to its place), "focus" (out of a big blur)
 *   look      accent / accent2 (the scene's light colours: the track shades between them), lights / wire / explode
 *             (the car's head, tail and roof lights; blueprint: dark with its edges drawn; its parts pulled apart)
 *   car       where the car sits on screen: { x, y } (share of the half width / height), scale
 *   track     the track the car drives on (aboutTrack.js): yaw (deg: the way it drives, 0 = toward you, 90 = to the
 *             right, 180 = away), tilt (deg: the track's surface turned toward you), speed (units/s), width,
 *             bend / hill (it bending away sideways / up beyond the car), bumps (0..1: sharp rises and drops the
 *             car rides over, its body on its springs), look [lanes, grid, liquid] (0..1 each)
 *   env       the surroundings of the track (aboutEnv.js): "gates", "pillars", "city", "orbs", "floor" (one or more)
 *   chase     the office's green hand chases the car down the track, its flame lit (aboutHand.js)
 *   hold      s the page waits in it (scrolling on down past it) until it has been shown this long (AboutPage.jsx)
 *   road      what waits by / on the track ahead as the section comes on screen (the rooms' order): "ducks" (three
 *             in a row beside it, their eyes following the car), "musa" (beside it, waving hello as the car goes by),
 *             "pyramid" (the kitchen's cup pyramid on it, for the car to drive through)
 *   drop      characters dropped onto the section's text (they land on it, dent its letters, fall when it goes)
 *   rockets   the car fires the meeting room's rockets at the section's heading
 */
const LOOK = { lights: 1, wire: 0, explode: 0 };
const TRACK = { tilt: 18, speed: 6, width: 5.2, bend: 0, hill: 0, bumps: 0 };

export const ABOUT_SECTIONS = [
  {
    id: "intro",
    enter: "letters",
    nav: "Intro",
    align: "left",
    look: { ...LOOK, accent: 0x8b5cff, accent2: 0x3dd5ff },
    car: { x: 0.45, y: -0.4, scale: 1 },
    track: { ...TRACK, yaw: -16, bend: -1, hill: 0.3, look: [1, 0, 0.6] },
    env: [],
    drop: ["duck"],
  },
  {
    id: "idea",
    hold: 13, // s: musa and the ducks going by, then Mister Spot dropping in and firing (the page waits for it, scrolling on)
    enter: "slide",
    nav: "The idea",
    align: "right",
    look: { ...LOOK, accent: 0x6d7bff, accent2: 0xff4fd8 },
    car: { x: -0.45, y: -0.82, scale: 0.9 }, // low: musa and the ducks pass under the text (was x -0.5, y -0.42, scale 1)
    track: { ...TRACK, yaw: 30, bend: 0.4, look: [0.7, 0.8, 0] }, // down the track: musa and the ducks (turned to you) left behind, getting smaller into the distance (yaw was 62: side on, they ran off the frame's side)
    env: [],
    road: ["ducks", "musa"],
    // then, as they're left behind out of the scene, Mister Spot drops in beside the track ahead (as musa), firing its
    // lasers at the car as it goes by (aboutSpot.js)
    spot: { ahead: 14, out: 2.6 },
  },
  {
    id: "worlds",
    hold: 8, // s: the swing round onto the cups, the crash in slow motion (was 6: the crash shot held longer now)
    enter: "rise",
    nav: "Rooms",
    align: "left",
    look: { ...LOOK, accent: 0xff8a3d, accent2: 0xff3d6e },
    // the cups and the crash in the middle of the screen, the text above them (car was x 0.5, y -0.45; yaw -16, bend -0.8)
    car: { x: 0, y: -0.5, scale: 0.95 },
    track: { ...TRACK, yaw: 80, tilt: 14, speed: 7, bend: -0.3, hill: 0.4, look: [0.4, 0, 1] }, // its right side (yaw was -4: now the crash's angle, swung onto just before the hit)
    env: [],
    road: ["pyramid"],
  },
  {
    id: "blender",
    hold: 2.5, // s: its wireframe coming up
    enter: "words",
    nav: "Blender",
    align: "right",
    look: { ...LOOK, accent: 0x3dd5ff, accent2: 0x8b5cff, lights: 0, wire: 1, explode: 0 },
    car: { x: -0.45, y: -0.2, scale: 1 },
    track: { ...TRACK, yaw: 16, tilt: 24, speed: 0, bend: 0.8, look: [0, 1, 0.15] },
    env: [],
  },
  {
    id: "three",
    hold: 6, // s: the rockets out of the launcher, through the heading, into the track
    enter: "slide",
    nav: "three.js",
    align: "left",
    look: { ...LOOK, accent: 0xff4fd8, accent2: 0x7a4dff },
    // seen from behind and above (the launcher on its back in view), driving off toward the text: it fires at it
    car: { x: 0.05, y: -0.5, scale: 0.68 }, // (x was 0.12) in the middle below the text (raised, about.css), further down the track (smaller): the track round it open for the hits and the balls' burst (was x 0.6, y -0.84, scale 0.78: cut off in the corner; before that 0.5, -0.66, 0.9)
    track: { ...TRACK, yaw: 140, tilt: 9, speed: 1.5, bend: 0.8, look: [1, 0, 0.5] }, // low, from behind and aside: the track running off into the distance, the rockets climbing away (was yaw 164, tilt 28: flat, from above)
    env: [],
    rockets: true,
  },
  {
    id: "stack",
    hold: 3, // s: the cards, the car over the bumps
    enter: "scale",
    nav: "Stack",
    align: "center",
    look: { ...LOOK, accent: 0x5cffb0, accent2: 0x3da5ff },
    balls: false, // the flying balls stay away (they hid the cards and the car)
    car: { x: 0, y: -0.6, scale: 0.6 }, // under the cards (they're up top; was y -0.86, under them)
    track: { ...TRACK, yaw: -72, tilt: 8, speed: 8, bend: 0, hill: 0, bumps: 1, look: [0.6, 0.4, 0.4] },
    env: [],
  },
  {
    id: "play",
    enter: "focus",
    nav: "Play",
    align: "center",
    // the hand's greens (its flame 0x59ff5f, its lightning): the track and its surroundings in them
    look: { ...LOOK, accent: 0x59ff5f, accent2: 0x14d94d }, // the hand's own greens (its walk's light 0x59ff5f, its flame's deep green): the background matched to it (were 0x3dff6e / 0x14d9a4, a teal)
    car: { x: 0, y: -0.12, scale: 0.85 },
    track: { ...TRACK, yaw: -128, tilt: 8, speed: 10, bend: 0, hill: 1.2, look: [1, 0, 1] }, // low, from behind the hand and aside: it big in front, lunging at the car, not hiding it (was yaw -64, tilt 16: from the side)
    env: [],
    chase: true,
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
