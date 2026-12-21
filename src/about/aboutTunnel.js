/**
 * The about page's world behind the text: an endless tunnel the camera flies through as you scroll, in three builds
 * that hand over from one to the next (aboutContent.js: each section's `tunnel`), and a swarm of shaded balls
 * drifting in front of it, pushed by the mouse and by the rockets' blasts.
 *   spiral   polygon rings of steel beams turning one after the other, glowing bars on their edges, a light at the end
 *   arches   a corridor of pale arches over a dark floor printed with rings, a neon line inside each arch
 *   shaft    walls of blocks of every size, some of them lit
 * The camera sits at the origin looking down -Z (the tunnel's axis); `travel` streams the tunnel toward it.
 * World units (the text's plane is ABOUT_SCENE.planeDist in front of the camera).
 */
export const ABOUT_TUNNEL = {
  length: 150, // the tunnel's repeat (its pieces recycled past the camera)
  near: 6, // … from this far behind the camera
  spiral: { sides: 8, radius: 8.6, spacing: 5, step: 0.13, beam: 0.13, glow: 0.05 },
  arches: { spacing: 7, halfWidth: 8.8, floor: -5.4, springAt: 1.6, pillar: 1.1, tube: 0.5 },
  shaft: { half: 7.4, blocks: 900, lit: 130, depth: [0.2, 2.2], across: [0.3, 2.4], along: [0.4, 4.5] },
  open: 0.9, // a build fading out opens outward by this share of its size
  balls: {
    count: 1500, // (half on small screens)
    glowing: 40, // of them, bright (blooming)
    size: [0.012, 0.1], // radius range (most small)
    depth: 0.75, // the swarm's depth as a share of its spread
    spring: 3.2, // back to its place after a push (1/s²) …
    damping: 1.8, // … (1/s)
    mouseRadius: 1.9, // the mouse pushes balls this near (world units, at the swarm's depth) …
    mousePush: 7, // … this hard
    tint: 0.12, // the accent's share in their colour
    spreadShare: 0.42, // a ball's place: a normal spread of this share of the swarm's size
  },
};

const smooth = (t) => t * t * (3 - 2 * t);

function gauss() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function createAboutTunnel(THREE, scene, T = ABOUT_TUNNEL) {
  const L = T.length;
  const zOf = (base, travel) => {
    const zz = (((base + travel) % L) + L) % L;
    return -L + T.near + zz;
  };
  const o = new THREE.Object3D();
  const tunnel = new THREE.Group();
  scene.add(tunnel);
  const accentMats = [];

  // ---- spiral
  const SP = T.spiral;
  const spRings = Math.round(L / SP.spacing);
  const steel = new THREE.MeshStandardMaterial({ color: 0x8d929c, metalness: 0.85, roughness: 0.32, transparent: true });
  const spGlowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  accentMats.push(spGlowMat);
  const box = new THREE.BoxGeometry(1, 1, 1);
  const spBeams = new THREE.InstancedMesh(box, steel, spRings * SP.sides * 2);
  const spGlow = new THREE.InstancedMesh(box, spGlowMat, spRings * SP.sides);
  for (let i = 0; i < spGlow.count; i++) {
    const ring = Math.floor(i / SP.sides);
    const b = ring % 3 === 0 ? 1.6 : 0.35 + Math.random() * 0.4;
    spGlow.setColorAt(i, new THREE.Color(b, b, b));
  }
  const coreTex = (() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.25, "rgba(255,255,255,0.45)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  })();
  const coreMat = new THREE.SpriteMaterial({ map: coreTex, color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  accentMats.push(coreMat);
  const core = new THREE.Sprite(coreMat);
  core.position.set(0, 0, -L * 0.62);
  core.scale.setScalar(34);
  const spiral = new THREE.Group();
  spiral.add(spBeams, spGlow, core);
  tunnel.add(spiral);
  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const _x = new THREE.Vector3(1, 0, 0);
  const _d = new THREE.Vector3();
  function updateSpiral(w, travel, twist) {
    const R = SP.radius * (1 + (1 - w) * T.open);
    const edge = 2 * R * Math.sin(Math.PI / SP.sides);
    let n = 0;
    for (let k = 0; k < spRings; k++) {
      const z = zOf(k * SP.spacing, travel);
      // the ring's own turn: a twist down the tunnel (by its place in it, so it doesn't jump as rings recycle)
      const a0 = twist + ((z - T.near) / SP.spacing) * SP.step;
      const a1 = a0 + SP.step;
      for (let j = 0; j < SP.sides; j++) {
        const t0 = a0 + (j / SP.sides) * Math.PI * 2;
        const t1 = a0 + ((j + 1) / SP.sides) * Math.PI * 2;
        _a.set(Math.cos(t0) * R, Math.sin(t0) * R, z);
        _b.set(Math.cos(t1) * R, Math.sin(t1) * R, z);
        // the ring's edge
        o.position.copy(_a).add(_b).multiplyScalar(0.5);
        o.quaternion.setFromUnitVectors(_x, _d.copy(_b).sub(_a).normalize());
        o.scale.set(edge, SP.beam, SP.beam * 1.6);
        o.updateMatrix();
        spBeams.setMatrixAt(n, o.matrix);
        o.scale.set(edge * 0.98, SP.glow, SP.glow);
        o.position.multiplyScalar(0.985);
        o.position.z = z;
        o.updateMatrix();
        spGlow.setMatrixAt(k * SP.sides + j, o.matrix);
        n++;
        // a strut on to the next ring's next corner
        const t2 = a1 + ((j + 1) / SP.sides) * Math.PI * 2;
        _b.set(Math.cos(t2) * R, Math.sin(t2) * R, z - SP.spacing);
        const len = _a.distanceTo(_b);
        o.position.copy(_a).add(_b).multiplyScalar(0.5);
        o.quaternion.setFromUnitVectors(_x, _b.sub(_a).normalize());
        o.scale.set(len, SP.beam * 0.7, SP.beam * 0.7);
        o.updateMatrix();
        spBeams.setMatrixAt(n, o.matrix);
        n++;
      }
    }
    spBeams.instanceMatrix.needsUpdate = true;
    spGlow.instanceMatrix.needsUpdate = true;
    steel.opacity = smooth(w);
    spGlowMat.opacity = smooth(w);
    coreMat.opacity = smooth(w) * 0.9;
  }

  // ---- arches
  const AR = T.arches;
  const arCount = Math.round(L / AR.spacing);
  const pale = new THREE.MeshStandardMaterial({ color: 0x6f7380, roughness: 0.8, metalness: 0.05, envMapIntensity: 0.3, transparent: true });
  const pillarH = AR.springAt - AR.floor;
  const pillars = new THREE.InstancedMesh(box, pale, arCount * 2);
  const archTops = new THREE.InstancedMesh(new THREE.TorusGeometry(1, AR.tube, 10, 40, Math.PI), pale, arCount);
  const neonMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  accentMats.push(neonMat);
  const neon = new THREE.InstancedMesh(new THREE.TorusGeometry(1, 0.035, 6, 48, Math.PI), neonMat, arCount);
  const floorMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: { uAccent: { value: new THREE.Color() }, uFlow: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vW;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uAccent; uniform float uFlow; uniform float uAlpha;
      varying vec3 vW;
      float ring(vec2 p, vec2 c, float r, float w) { float d = abs(length(p - c) - r); return 1.0 - smoothstep(w, w + 0.06, d); }
      void main() {
        vec2 p = vec2(vW.x, vW.z + uFlow);
        vec2 cell = floor(p / 7.0);
        vec2 f = mod(p, 7.0);
        float h = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        float r = ring(f, vec2(3.5 + (h - 0.5) * 2.0, 3.5), 1.4 + h * 1.6, 0.16) + ring(f, vec2(3.5, 3.5 + (h - 0.5) * 2.0), 0.6 + h * 0.6, 0.08) * 0.6;
        float fade = exp(-abs(vW.z) * 0.022);
        vec3 col = vec3(0.025, 0.027, 0.035) + mix(vec3(0.75), uAccent, 0.55) * r * 0.55;
        gl_FragColor = vec4(col, uAlpha * (0.94 * fade + r * 0.06 * fade));
      }`,
  });
  accentMats.push({ color: floorMat.uniforms.uAccent.value });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(AR.halfWidth * 2 + 4, L), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, AR.floor, -L / 2 + T.near);
  const arches = new THREE.Group();
  arches.add(pillars, archTops, neon, floor);
  tunnel.add(arches);
  function updateArches(w, travel, twist, flow) {
    const s = 1 + (1 - w) * T.open;
    const W = AR.halfWidth * s;
    for (let k = 0; k < arCount; k++) {
      const z = zOf(k * AR.spacing, travel);
      for (let side = 0; side < 2; side++) {
        o.position.set((side ? 1 : -1) * W, AR.floor * s + pillarH * s * 0.5, z);
        o.quaternion.identity();
        o.scale.set(AR.pillar, pillarH * s, AR.pillar);
        o.updateMatrix();
        pillars.setMatrixAt(k * 2 + side, o.matrix);
      }
      o.position.set(0, AR.springAt * s, z);
      o.scale.set(W, W, 1);
      o.updateMatrix();
      archTops.setMatrixAt(k, o.matrix);
      o.scale.set(W - AR.tube * 1.15, W - AR.tube * 1.15, 1);
      o.position.z = z + AR.tube * 0.9;
      o.updateMatrix();
      neon.setMatrixAt(k, o.matrix);
    }
    pillars.instanceMatrix.needsUpdate = true;
    archTops.instanceMatrix.needsUpdate = true;
    neon.instanceMatrix.needsUpdate = true;
    floor.position.y = AR.floor * s;
    floorMat.uniforms.uFlow.value = travel;
    floorMat.uniforms.uAlpha.value = smooth(w);
    pale.opacity = smooth(w);
    neonMat.opacity = smooth(w) * 0.9;
    arches.rotation.z = twist * 0.15;
  }

  // ---- shaft
  const SH = T.shaft;
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c1f26, metalness: 0.55, roughness: 0.45, transparent: true });
  const litMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false });
  const blocks = new THREE.InstancedMesh(box, dark, SH.blocks);
  const lit = new THREE.InstancedMesh(box, litMat, SH.lit);
  const rnd = (r) => r[0] + Math.random() * (r[1] - r[0]);
  const mkBlock = () => ({ wall: (Math.random() * 4) | 0, u: (Math.random() * 2 - 1) * SH.half, z: Math.random() * L, d: rnd(SH.depth), a: rnd(SH.across), l: rnd(SH.along) });
  const blockData = Array.from({ length: SH.blocks }, mkBlock);
  const litData = Array.from({ length: SH.lit }, () => ({ ...mkBlock(), d: rnd([0.3, 1.4]), a: rnd([0.15, 0.6]), l: rnd([0.15, 1.2]) }));
  const litPalette = [null, 0xffffff, 0x5cffd0, 0xff4a4a, null, 0xffffff];
  const litBase = litData.map(() => litPalette[(Math.random() * litPalette.length) | 0]);
  const shaft = new THREE.Group();
  shaft.add(blocks, lit);
  tunnel.add(shaft);
  const _c = new THREE.Color();
  function placeBlock(mesh, i, b, s, travel) {
    const H = SH.half * s;
    const z = zOf(b.z, travel);
    const inward = H - b.d / 2;
    const u = b.u * s;
    if (b.wall === 0) o.position.set(-inward, u, z), o.scale.set(b.d, b.a, b.l);
    else if (b.wall === 1) o.position.set(inward, u, z), o.scale.set(b.d, b.a, b.l);
    else if (b.wall === 2) o.position.set(u, -inward, z), o.scale.set(b.a, b.d, b.l);
    else o.position.set(u, inward, z), o.scale.set(b.a, b.d, b.l);
    o.quaternion.identity();
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  }
  function updateShaft(w, travel, twist, flow, accent) {
    const s = 1 + (1 - w) * T.open;
    blockData.forEach((b, i) => placeBlock(blocks, i, b, s, travel));
    litData.forEach((b, i) => {
      placeBlock(lit, i, b, s, travel);
      _c.set(litBase[i] == null ? accent : litBase[i]).multiplyScalar(1.2 + Math.sin(travel * 0.3 + i) * 0.5);
      lit.setColorAt(i, _c);
    });
    blocks.instanceMatrix.needsUpdate = true;
    lit.instanceMatrix.needsUpdate = true;
    lit.instanceColor.needsUpdate = true;
    dark.opacity = smooth(w);
    litMat.opacity = smooth(w);
    shaft.rotation.z = twist * 0.25;
  }

  const builds = { spiral: { group: spiral, update: updateSpiral }, arches: { group: arches, update: updateArches }, shaft: { group: shaft, update: updateShaft } };

  // ---- the balls
  const B = T.balls;
  const small = window.innerWidth < 760;
  const count = small ? Math.round(B.count / 2) : B.count;
  const glowN = Math.min(B.glowing, count);
  const ballGeo = new THREE.IcosahedronGeometry(1, 2);
  const ballMat = new THREE.MeshStandardMaterial({ color: 0x9a9ea8, roughness: 0.5, metalness: 0.1, envMapIntensity: 0.35 });
  const glowBallMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const balls = new THREE.InstancedMesh(ballGeo, ballMat, count - glowN);
  const glowBalls = new THREE.InstancedMesh(ballGeo, glowBallMat, glowN);
  balls.frustumCulled = glowBalls.frustumCulled = false;
  scene.add(balls, glowBalls);
  const ball = Array.from({ length: count }, (_, i) => {
    const glow = i >= count - glowN;
    const r = B.size[0] + Math.pow(Math.random(), glow ? 1.2 : 3.2) * (B.size[1] - B.size[0]);
    return {
      hx: gauss() * B.spreadShare,
      hy: gauss() * B.spreadShare,
      hz: Math.max(-2.2, Math.min(2.2, gauss())) * B.spreadShare * B.depth,
      r: glow ? r * 1.3 : r,
      sp: 0.4 + Math.random() * 0.9, // its own pace round the swarm
      ph: Math.random() * Math.PI * 2,
      dx: 0,
      dy: 0,
      dz: 0,
      vx: 0,
      vy: 0,
      vz: 0,
    };
  });
  const glowColor = new THREE.Color();
  const mouseW = new THREE.Vector3(1e6, 0, 0);
  let swirlAngle = 0;

  return {
    /**
     * `weights`: build name → 0..1; `travel` how far the tunnel has streamed; `twist` its turn (rad); `cloud` the swarm:
     * { x, y, z, spread, swirl } in world units; `accent` a Color.
     */
    update(weights, travel, twist, cloud, accent, dt, t) {
      for (const m of accentMats) m.color.copy(accent);
      for (const [name, b] of Object.entries(builds)) {
        const w = weights[name] || 0;
        b.group.visible = w > 0.004;
        if (b.group.visible) b.update(w, travel, twist, 0, accent);
      }
      // the swarm: each ball round its place in it, turning about the swarm's axis, pushed and springing back
      ballMat.color.setRGB(0.42, 0.43, 0.46).lerp(accent, B.tint);
      glowBallMat.color.copy(glowColor.setRGB(1.3, 1.3, 1.35).lerp(accent, 0.25));
      swirlAngle += dt * (0.05 + cloud.swirl * 0.35);
      const S = cloud.spread;
      const h = Math.min(dt, 1 / 30);
      for (let i = 0; i < count; i++) {
        const p = ball[i];
        const a = swirlAngle * p.sp + p.ph * 0.1;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        const wob = Math.sin(t * 0.6 * p.sp + p.ph) * 0.05;
        let x = (p.hx * ca - p.hz * sa) * S;
        let z = (p.hx * sa + p.hz * ca) * S;
        let y = (p.hy + wob) * S;
        x += cloud.x;
        y += cloud.y;
        z += cloud.z;
        // the mouse
        const mx = x + p.dx - mouseW.x;
        const my = y + p.dy - mouseW.y;
        const md = Math.hypot(mx, my);
        if (md < B.mouseRadius) {
          const k = (1 - md / B.mouseRadius) * B.mousePush * h;
          p.vx += (mx / (md + 1e-3)) * k * 6;
          p.vy += (my / (md + 1e-3)) * k * 6;
        }
        p.vx += (-B.spring * p.dx - B.damping * p.vx) * h;
        p.vy += (-B.spring * p.dy - B.damping * p.vy) * h;
        p.vz += (-B.spring * p.dz - B.damping * p.vz) * h;
        p.dx += p.vx * h;
        p.dy += p.vy * h;
        p.dz += p.vz * h;
        o.position.set(x + p.dx, y + p.dy, z + p.dz);
        o.quaternion.identity();
        o.scale.setScalar(p.r);
        o.updateMatrix();
        if (i < count - glowN) balls.setMatrixAt(i, o.matrix);
        else glowBalls.setMatrixAt(i - (count - glowN), o.matrix);
      }
      balls.instanceMatrix.needsUpdate = true;
      glowBalls.instanceMatrix.needsUpdate = true;
    },
    /** The mouse on the swarm's plane (world), or null. */
    setMouse(v) {
      if (v) mouseW.copy(v);
      else mouseW.set(1e6, 0, 0);
    },
    /** A blast at `point` (world): balls within `radius` thrown out from it. */
    blast(point, radius, strength, cloud) {
      const S = cloud.spread;
      for (const p of ball) {
        const x = p.hx * S + cloud.x + p.dx - point.x;
        const y = p.hy * S + cloud.y + p.dy - point.y;
        const z = p.hz * S + cloud.z + p.dz - point.z;
        const d = Math.hypot(x, y, z);
        if (d > radius) continue;
        const k = strength * (1 - d / radius) / (d + 0.3);
        p.vx += x * k;
        p.vy += y * k;
        p.vz += z * k;
      }
    },
    tunnel,
  };
}
