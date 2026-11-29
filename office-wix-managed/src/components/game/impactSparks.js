/**
 * Metal sparks for car hits (the kitchen's rail sparks, as a module): a pool of glowing points with short
 * streaks behind them, launched from a contact point off a surface (nx, nz) and back against the travel
 * (bx, bz), falling, bouncing once on the ground and fading (white / yellow core → orange), plus one flash
 * light for strong hits. The light is in the scene from the start (at intensity 0), so a hit never changes
 * the scene's light count (that would recompile every material).
 *
 * Settings are in world units (see IMPACT_SPARKS_KITCHEN for the kitchen's scale; `scaleImpactSparks`
 * makes a set for a scene whose cars are `size` times as big and `speed` times as fast).
 */

/** The kitchen's rail sparks (world units of the kitchen, its car ~2.9 long, top speed 17). */
export const IMPACT_SPARKS_KITCHEN = {
  max: 420, // pool size (the oldest is reused beyond it)
  impactThreshold: 1.5, // closing speed (units/s) below which a hit doesn't spark …
  impactFull: 12, // … and the speed for the full burst
  burstMin: 4,
  burstMax: 36,
  scrapeThreshold: 2, // sliding speed (units/s) below which a scrape doesn't spark …
  scrapeFull: 14, // … and the speed for the full rate
  scrapeRate: 124, // sparks/s at full
  speedMin: 1.7, // spark speed, soft / full contact (× a random 0.55–1)
  speedMax: 6.6,
  dirWall: 0.7, // direction mix: off the surface, back against the travel, up; plus a random spread
  dirBack: 0.9,
  dirUp: 0.55,
  spread: 0.57,
  life: [0.19, 0.44], // s
  farShare: 0.3, // these fly faster and live longer (arc much farther)
  farSpeed: [1.5, 2.4],
  farLife: [1.8, 2.8],
  upShare: 0.35, // these fly up, tilted from straight up by upAngle (degrees)
  upAngle: [8, 40],
  upSpeed: [0.9, 1.4],
  gravity: 16,
  bounce: 0.3, // on the ground: share of the vertical speed kept (sideways × 0.6)
  size: 0.125, // head size (world units at 1 unit away)
  streak: 0.035, // streak length (× velocity, s)
  colorHot: 0xfff6d8,
  colorMid: 0xffc24a,
  colorEnd: 0xff6a1a,
  brightness: 12.2, // HDR (over a bloom threshold of 12 the young sparks glow)
  streakBrightness: 0.3,
  flashFrom: 0.45, // hit strength (0–1) the flash starts from
  flashIntensity: 25,
  flashRange: 5.5,
  flashTime: 0.12,
  flashColor: 0xffb35a,
};

/** The kitchen's sparks for cars `size` times as big and `speed` times as fast (thresholds follow the speed). */
export function scaleImpactSparks(size, speed, base = IMPACT_SPARKS_KITCHEN) {
  return {
    ...base,
    impactThreshold: base.impactThreshold * speed,
    impactFull: base.impactFull * speed,
    scrapeThreshold: base.scrapeThreshold * speed,
    scrapeFull: base.scrapeFull * speed,
    speedMin: base.speedMin * size,
    speedMax: base.speedMax * size,
    gravity: base.gravity * size,
    size: base.size * size,
    flashRange: base.flashRange * size,
    flashIntensity: base.flashIntensity * size * size, // same brightness at the scaled distance
  };
}

/** A round soft glow (the sparks' heads). */
function glowTexture(THREE) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.55)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * @param {object} o
 * @param o.THREE
 * @param o.scene        where the sparks and the flash light go
 * @param o.settings     IMPACT_SPARKS_KITCHEN or a scaled copy
 * @param o.groundY      () => the ground height the sparks bounce on
 */
export function createImpactSparks({ THREE, scene, settings, groundY }) {
  const S = settings;
  const N = S.max;
  const pos = new Float32Array(N * 3);
  const vel = new Float32Array(N * 3);
  const age = new Float32Array(N).fill(1);
  const life = new Float32Array(N).fill(1);
  let next = 0;
  const headGeo = new THREE.BufferGeometry();
  const headPos = new Float32Array(N * 3);
  const headCol = new Float32Array(N * 3);
  headGeo.setAttribute("position", new THREE.BufferAttribute(headPos, 3).setUsage(THREE.DynamicDrawUsage));
  headGeo.setAttribute("color", new THREE.BufferAttribute(headCol, 3).setUsage(THREE.DynamicDrawUsage));
  const lineGeo = new THREE.BufferGeometry();
  const linePos = new Float32Array(N * 6);
  const lineCol = new Float32Array(N * 6);
  lineGeo.setAttribute("position", new THREE.BufferAttribute(linePos, 3).setUsage(THREE.DynamicDrawUsage));
  lineGeo.setAttribute("color", new THREE.BufferAttribute(lineCol, 3).setUsage(THREE.DynamicDrawUsage));
  const tex = glowTexture(THREE);
  const heads = new THREE.Points(
    headGeo,
    new THREE.PointsMaterial({
      size: S.size,
      sizeAttenuation: true,
      map: tex,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  const lines = new THREE.LineSegments(
    lineGeo,
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  );
  for (const o of [heads, lines]) {
    o.frustumCulled = false;
    o.renderOrder = 6;
    o.visible = false;
    o.name = "impactSparks";
    scene.add(o);
  }
  const flash = new THREE.PointLight(S.flashColor, 0, S.flashRange, 2);
  flash.name = "impactSparksFlash";
  scene.add(flash);
  const cHot = new THREE.Color(S.colorHot), cMid = new THREE.Color(S.colorMid), cEnd = new THREE.Color(S.colorEnd), col = new THREE.Color();
  const rr = (r) => r[0] + (r[1] - r[0]) * Math.random();

  /** `count` sparks at (x, y, z): off the surface (nx, nz), back against the travel (bx, bz), at strength 0–1. */
  function emit(x, y, z, nx, nz, bx, bz, count, strength) {
    const speed = S.speedMin + (S.speedMax - S.speedMin) * strength;
    for (let k = 0; k < count; k++) {
      const i = next;
      next = (next + 1) % N;
      let dx, dy, dz;
      let speedMul = 1, lifeMul = 1;
      if (Math.random() < S.upShare) {
        const tilt = THREE.MathUtils.degToRad(rr(S.upAngle));
        const hx = nx * S.dirWall + bx * S.dirBack + (Math.random() * 2 - 1) * S.spread;
        const hz = nz * S.dirWall + bz * S.dirBack + (Math.random() * 2 - 1) * S.spread;
        const hl = Math.hypot(hx, hz) || 1;
        dx = (hx / hl) * Math.sin(tilt);
        dy = Math.cos(tilt);
        dz = (hz / hl) * Math.sin(tilt);
        speedMul = rr(S.upSpeed);
      } else {
        dx = nx * S.dirWall + bx * S.dirBack + (Math.random() * 2 - 1) * S.spread;
        dy = S.dirUp + (Math.random() * 2 - 1) * S.spread * 0.8;
        dz = nz * S.dirWall + bz * S.dirBack + (Math.random() * 2 - 1) * S.spread;
      }
      if (Math.random() < S.farShare) {
        speedMul *= rr(S.farSpeed);
        lifeMul = rr(S.farLife);
      }
      const l = Math.hypot(dx, dy, dz) || 1;
      const v = (speed * speedMul * (0.55 + 0.45 * Math.random())) / l;
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      vel[i * 3] = dx * v;
      vel[i * 3 + 1] = dy * v;
      vel[i * 3 + 2] = dz * v;
      age[i] = 0;
      life[i] = rr(S.life) * lifeMul;
    }
  }
  /** The flash light at (x, y, z) for a hit of `strength` (from S.flashFrom). */
  function flashAt(x, y, z, strength) {
    if (strength < S.flashFrom) return;
    flash.position.set(x, y, z);
    flash.intensity = Math.max(flash.intensity, S.flashIntensity * strength);
  }
  /** Every frame: move, fade and draw the sparks; the flash fades. */
  function update(dt) {
    if (flash.intensity > 0.01) flash.intensity *= Math.exp(-dt / S.flashTime);
    else flash.intensity = 0;
    const floorY = groundY();
    let alive = 0;
    for (let i = 0; i < N; i++) {
      const k = i * 3, k6 = i * 6;
      if (age[i] >= life[i]) {
        headCol[k] = headCol[k + 1] = headCol[k + 2] = 0;
        for (let j = 0; j < 6; j++) lineCol[k6 + j] = 0;
        continue;
      }
      age[i] += dt;
      vel[k + 1] -= S.gravity * dt;
      pos[k] += vel[k] * dt;
      pos[k + 1] += vel[k + 1] * dt;
      pos[k + 2] += vel[k + 2] * dt;
      if (pos[k + 1] < floorY && vel[k + 1] < 0) {
        pos[k + 1] = floorY;
        vel[k + 1] *= -S.bounce;
        vel[k] *= 0.6;
        vel[k + 2] *= 0.6;
      }
      const t = Math.min(1, age[i] / life[i]);
      if (t < 0.35) col.copy(cHot).lerp(cMid, t / 0.35);
      else col.copy(cMid).lerp(cEnd, (t - 0.35) / 0.65);
      const fade = (1 - t) * (1 - t) * S.brightness;
      headPos[k] = pos[k];
      headPos[k + 1] = pos[k + 1];
      headPos[k + 2] = pos[k + 2];
      headCol[k] = col.r * fade;
      headCol[k + 1] = col.g * fade;
      headCol[k + 2] = col.b * fade;
      linePos[k6] = pos[k];
      linePos[k6 + 1] = pos[k + 1];
      linePos[k6 + 2] = pos[k + 2];
      linePos[k6 + 3] = pos[k] - vel[k] * S.streak;
      linePos[k6 + 4] = pos[k + 1] - vel[k + 1] * S.streak;
      linePos[k6 + 5] = pos[k + 2] - vel[k + 2] * S.streak;
      const sf = fade * S.streakBrightness;
      lineCol[k6] = col.r * sf;
      lineCol[k6 + 1] = col.g * sf;
      lineCol[k6 + 2] = col.b * sf;
      lineCol[k6 + 3] = lineCol[k6 + 4] = lineCol[k6 + 5] = 0;
      alive++;
    }
    const on = alive > 0;
    heads.visible = lines.visible = on;
    if (on) {
      headGeo.attributes.position.needsUpdate = true;
      headGeo.attributes.color.needsUpdate = true;
      lineGeo.attributes.position.needsUpdate = true;
      lineGeo.attributes.color.needsUpdate = true;
    }
    return alive;
  }
  function dispose() {
    for (const o of [heads, lines, flash]) o.removeFromParent();
    headGeo.dispose();
    lineGeo.dispose();
    heads.material.dispose();
    lines.material.dispose();
    tex.dispose();
  }
  return { settings: S, emit, flashAt, update, dispose };
}

/**
 * Car-to-car contacts (from a solveCarBump result `r`: contact px / pz, normal nx / nz, hitSpeed): a burst on
 * a hit (at most one per pair every `cooldown` s while they push), a stream while they slide along each other,
 * out to both sides of the contact and back against the cars' mean travel (mvx, mvz). `pair` keeps the pair's
 * state between steps; call `endStep(now)` after each step's contacts.
 */
export function createCarContactSparks(sparks, { cooldown = 0.12 } = {}) {
  const pairs = new Map();
  let clock = 0;
  function contact(key, r, y, relVx, relVz, mvx, mvz, dt) {
    const S = sparks.settings;
    let st = pairs.get(key);
    if (!st) pairs.set(key, (st = { touching: false, last: -1, acc: 0, seen: -1 }));
    const first = !st.touching;
    st.touching = true;
    st.seen = clock;
    const tx = -r.nz, tz = r.nx;
    const ml = Math.hypot(mvx, mvz) || 1;
    const bx = -mvx / ml, bz = -mvz / ml;
    const emit = (count, strength) => {
      const half = Math.ceil(count / 2);
      sparks.emit(r.px, y, r.pz, tx, tz, bx, bz, half, strength);
      sparks.emit(r.px, y, r.pz, -tx, -tz, bx, bz, count - half, strength);
    };
    let hit = 0;
    if (r.hitSpeed > S.impactThreshold && (first || clock - st.last > cooldown)) {
      st.last = clock;
      hit = Math.min(1, (r.hitSpeed - S.impactThreshold) / Math.max(1e-4, S.impactFull - S.impactThreshold));
      emit(Math.round(S.burstMin + (S.burstMax - S.burstMin) * hit), hit);
      sparks.flashAt(r.px, y + S.size * 2, r.pz, hit);
    }
    const slide = Math.abs(relVx * tx + relVz * tz);
    if (slide <= S.scrapeThreshold) {
      st.acc = 0;
      return hit;
    }
    const strength = Math.min(1, (slide - S.scrapeThreshold) / Math.max(1e-4, S.scrapeFull - S.scrapeThreshold));
    st.acc += S.scrapeRate * strength * dt;
    const n = Math.floor(st.acc);
    if (n > 0) {
      st.acc -= n;
      emit(n, strength);
    }
    return hit;
  }
  /** After a step's contacts: pairs not touching any more start a new hit next time. */
  function endStep(dt) {
    for (const st of pairs.values()) if (st.seen !== clock) st.touching = false;
    clock += dt;
  }
  return { contact, endStep };
}
