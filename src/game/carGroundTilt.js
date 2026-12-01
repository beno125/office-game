/**
 * Car ground under each wheel, and the tilt it gives (shared by the scenes): a wheel stands on the highest
 * driveable surface under it; past a surface's edge it rests on the edge, so it rolls smoothly over a step and
 * never floats beside one. The four wheel heights give the car's pitch (nose up +) and roll (right side up +).
 */

/**
 * A wheel of radius `r` whose centre is `out` past an edge rests on that edge: its bottom sits this much below
 * the top (0 over the top, `r` a radius away), so a wheel rolls smoothly over a step's edge.
 */
export function wheelEdgeDrop(r, out) {
  if (out <= 0) return 0;
  return r - Math.sqrt(Math.max(0, r * r - out * out));
}

/**
 * The height a wheel at (x, z), radius `r`, gets from a driveable box `{ x, z, halfX, halfZ, top, yaw }` (its
 * centre, half sizes on the table plane, top height and turn about up), or -Infinity when the wheel is not on it.
 */
export function boxWheelSurfaceY(box, x, z, r) {
  let dx = x - box.x;
  let dz = z - box.z;
  if (box.yaw) {
    const c = Math.cos(box.yaw);
    const s = Math.sin(box.yaw);
    const lx = dx * c - dz * s;
    dz = dx * s + dz * c;
    dx = lx;
  }
  const ox = Math.max(0, Math.abs(dx) - box.halfX);
  const oz = Math.max(0, Math.abs(dz) - box.halfZ);
  const out = Math.hypot(ox, oz);
  if (out >= r) return -Infinity;
  return box.top - wheelEdgeDrop(r, out);
}

/**
 * Pitch and roll (radians, each within ±`maxTilt`) and the mean height of the ground under the four wheels
 * `surf` [FL, FR, RL, RR]; `lf` / `lr`: the wheels' distance from the centre, forward and sideways.
 */
export function carGroundAngles(surf, lf, lr, maxTilt, out) {
  const front = (surf[0] + surf[1]) * 0.5;
  const rear = (surf[2] + surf[3]) * 0.5;
  const left = (surf[0] + surf[2]) * 0.5;
  const right = (surf[1] + surf[3]) * 0.5;
  out.pitch = Math.max(-maxTilt, Math.min(maxTilt, Math.atan2(front - rear, 2 * lf)));
  out.roll = Math.max(-maxTilt, Math.min(maxTilt, Math.atan2(right - left, 2 * lr)));
  out.meanY = (surf[0] + surf[1] + surf[2] + surf[3]) * 0.25;
  return out;
}
