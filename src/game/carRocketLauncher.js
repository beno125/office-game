/**
 * The rocket launcher on the car model (car-game20.glb, from car-game-20.gltf): a base, its screws and an axis
 * fixed to the car, and a turning top carrying three rockets (body, wings, nozzle each). It belongs to the meeting
 * room only (meetingRoomRockets.js); every other scene (and the meeting room's rival cars) takes it off the model
 * with stripCarRocketLauncher() as soon as the model is in, before anything measures, lights or clones the car.
 * (The names are the model's own, "rockectBody" included.)
 */
export const CAR_ROCKET_LAUNCHER = {
  /** Fixed to the car, never turning. */
  staticParts: ["rocketCarBase", "rocketCarScrews", "rocketCarAxis"],
  /** The axis the top and the rockets turn about. */
  axis: "rocketCarAxis",
  /** Turns (with the rockets) about the axis. */
  top: "rocketCarTop",
  /** Fired in this order: 1, 2, 3. */
  rockets: [
    { body: "rockectBody1", wings: "rocketWings1", nozzle: "rocketFireOut1" },
    { body: "rockectBody2", wings: "rocketWings2", nozzle: "rocketFireOut2" },
    { body: "rockectBody3", wings: "rocketWings3", nozzle: "rocketFireOut3" },
  ],
};

/** Every launcher part's name. */
export const CAR_ROCKET_LAUNCHER_PARTS = [
  ...CAR_ROCKET_LAUNCHER.staticParts,
  CAR_ROCKET_LAUNCHER.top,
  ...CAR_ROCKET_LAUNCHER.rockets.flatMap((r) => [r.body, r.wings, r.nozzle]),
];

/** The launcher's parts in `root`, by name (missing ones left out). */
export function findCarRocketLauncherParts(root) {
  const out = {};
  if (!root) return out;
  const want = new Set(CAR_ROCKET_LAUNCHER_PARTS);
  root.traverse((o) => {
    if (want.has(o.name) && !out[o.name]) out[o.name] = o;
  });
  return out;
}

/**
 * Takes the launcher off a car model (hidden and gone: not drawn, not in its bounds, not in any lookup);
 * returns how many parts it took off.
 */
export function stripCarRocketLauncher(root) {
  const parts = findCarRocketLauncherParts(root);
  let n = 0;
  for (const name in parts) {
    const o = parts[name];
    if (o.parent) {
      o.parent.remove(o);
      n++;
    }
  }
  return n;
}
