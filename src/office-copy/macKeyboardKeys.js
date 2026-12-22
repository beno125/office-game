/**
 * The Mac's keyboard in 3D (in place of the keyboard-image-2k.jpg photo that was on the flat `macKeyboard` quad):
 * every key a rounded, bevelled key cap at its place in the photo, and the legends (Latin, Hebrew, the symbols and
 * the F keys' icons) drawn on a canvas layer just above the key tops, as backlit white.
 *
 * Key places were measured on the photo (1200 × 484.6 px preview of it) and map onto the quad exactly as the photo
 * did (its left edge -> the quad's -x, its top row -> the quad's back, -z), so the layout is the same as before.
 */

/** The photo's preview size the key places are in (px). */
const PHOTO_W = 1200;
const PHOTO_H = 484.6;

export const MAC_KEYBOARD_KEYS = {
  keyHeight: 0.035, // key cap height above the quad (its top a little above the Mac's deck)
  bevel: 0.012, // the cap's rounded top edge
  corner: 0.07, // corner radius (quad units; a key is ~0.53 wide)
  inset: 0.004, // each key a hair smaller than its place in the photo (the gaps read clearly)
  keyColor: 0x1c1c1f,
  keyRoughness: 0.5,
  keyMetalness: 0.1,
  baseColor: 0x0b0c0f, // the quad under the keys: the gaps between them
  baseEmissive: 0x050d16, // a faint cool backlight in the gaps, as in the photo
  legendColor: 0xeef5ff, // the legends: backlit white, a little cool
  legendLift: 0.0015, // the legend layer above the key tops
  // The car's light trail: a key's legends dim, lit up while the car is on it (between its wheels), then fading out.
  legendDim: 0.12, // the legends' brightness with no car on them (× legendColor; was 0.3, 1 before: all lit)
  legendLit: 2.8, // … with the car on them (was 2.2; 1.25 before)
  glowRise: 0.08, // s (time constant): how fast a key lights up as the car comes onto it
  glowFade: 1.2, // s (time constant): how slowly it fades after (the trail: ~3.5 s to dark; was 0.55)
  glowReach: 0.22, // the footprint between the wheels, out past them by this share (the tyres and the body's overhang; was 0.12)
  glowSamples: 6, // points across and along it tested against the keys
  glowHeight: [-0.25, 1.2], // a wheel's centre this high over the key tops (quad units): on them, not flying over
  canvasW: 2048, // the legend canvas width (its height follows the quad's shape)
  font: '-apple-system, "SF Pro Text", "Helvetica Neue", Arial, "Arial Hebrew", sans-serif',
};

/** Rows: [y0, y1] and each key's [x0, x1] (photo preview px), then its legends. */
const ROWS = [
  { y: [3, 77], keys: [[5, 120], [128, 205], [213, 290], [296, 372], [382, 458], [465, 542], [549, 625], [632, 708], [716, 792], [799, 875], [882, 958], [965, 1040], [1047, 1115], [1122, 1193]] },
  { y: [86, 158], keys: [[5, 80], [86, 162], [169, 245], [253, 330], [338, 415], [424, 500], [509, 583], [592, 668], [676, 752], [757, 833], [840, 913], [920, 995], [1003, 1077], [1085, 1193]] },
  { y: [167, 238], keys: [[5, 120], [127, 204], [211, 288], [295, 372], [379, 455], [462, 540], [549, 622], [632, 707], [714, 790], [797, 872], [879, 955], [962, 1036], [1044, 1118], [1125, 1193]] },
  { y: [248, 320], keys: [[5, 142], [150, 226], [233, 310], [317, 392], [400, 476], [487, 560], [567, 645], [652, 727], [735, 810], [817, 893], [900, 975], [983, 1057], [1063, 1193]] },
  { y: [327, 400], keys: [[5, 185], [193, 270], [278, 353], [362, 437], [445, 520], [528, 605], [610, 687], [694, 770], [778, 853], [862, 937], [945, 1020], [1025, 1193]] },
  { y: [408, 480], keys: [[5, 82], [92, 168], [174, 251], [260, 355], [364, 776], [783, 868], [876, 950]] },
];
/** The arrow keys: [x0, x1, y0, y1] (left, up, down, right). */
const ARROWS = [[958, 1030, 444, 478], [1040, 1112, 408, 440], [1040, 1112, 444, 478], [1120, 1193, 444, 478]];

/*
 * Legends per key, in key-relative units (x, y: 0..1 across the key; size: photo px).
 * t: text, or i: an icon drawn as a path. a: "left" | "center" | "right".
 */
const L = (t, x, y, size, a = "center", extra = {}) => ({ t, x, y, size, a, ...extra });
const I = (i, x, y, size) => ({ i, x, y, size });
const FN = (icon, label) => [I(icon, 0.5, 0.36, 12), L(label, 0.5, 0.74, 8.5)];
const TWO = (top, bottom) => [L(top, 0.5, 0.34, 13), L(bottom, 0.5, 0.7, 19)];
const STACK = (top, bottom) => [L(top, 0.5, 0.34, 15), L(bottom, 0.5, 0.7, 15)];
const LETTER = (latin, hebrew) => [L(latin, 0.44, 0.45, 21), L(hebrew, 0.63, 0.7, 16)];
const BIG_LEFT = (label) => [L(label, 0.1, 0.78, 11.5, "left")];
const BIG_RIGHT = (label) => [L(label, 0.92, 0.78, 11.5, "right")];
const MOD = (sym, label) => [L(sym, 0.5, 0.33, 15), L(label, 0.5, 0.75, 11.5)];

const LEGENDS = [
  [
    BIG_LEFT("esc"),
    FN("sunSmall", "F1"),
    FN("sunBig", "F2"),
    FN("mission", "F3"),
    FN("search", "F4"),
    FN("mic", "F5"),
    FN("moon", "F6"),
    FN("rewind", "F7"),
    FN("playPause", "F8"),
    FN("forward", "F9"),
    FN("speaker0", "F10"),
    FN("speaker1", "F11"),
    FN("speaker3", "F12"),
    [I("touchId", 0.5, 0.5, 34)],
  ],
  [
    [L("~", 0.4, 0.3, 13), L("`", 0.36, 0.62, 13), L(";", 0.7, 0.5, 15)],
    TWO("!", "1"),
    TWO("@", "2"),
    TWO("#", "3"),
    TWO("$", "4"),
    TWO("%", "5"),
    TWO("^", "6"),
    TWO("&", "7"),
    TWO("*", "8"),
    TWO("(", "9"),
    TWO(")", "0"),
    TWO("—", "-"),
    TWO("+", "="),
    BIG_RIGHT("delete"),
  ],
  [
    BIG_LEFT("tab"),
    LETTER("Q", "/"),
    LETTER("W", "'"),
    LETTER("E", "ק"),
    LETTER("R", "ר"),
    LETTER("T", "א"),
    LETTER("Y", "ט"),
    LETTER("U", "ו"),
    LETTER("I", "ן"),
    LETTER("O", "ם"),
    LETTER("P", "פ"),
    STACK("{", "["),
    STACK("}", "]"),
    STACK("|", "\\"),
  ],
  [
    [I("dot", 0.1, 0.3, 5), L("caps lock", 0.08, 0.78, 11.5, "left")],
    LETTER("A", "ש"),
    LETTER("S", "ד"),
    LETTER("D", "ג"),
    [...LETTER("F", "כ"), I("bump", 0.44, 0.83, 14)],
    LETTER("G", "ע"),
    LETTER("H", "י"),
    [...LETTER("J", "ח"), I("bump", 0.44, 0.83, 14)],
    LETTER("K", "ל"),
    LETTER("L", "ך"),
    [L(":", 0.5, 0.32, 14), L(";", 0.38, 0.72, 15), L("ף", 0.64, 0.72, 15)],
    [L('"', 0.5, 0.32, 14), L("'", 0.38, 0.72, 15), L(",", 0.64, 0.72, 15)],
    BIG_RIGHT("return"),
  ],
  [
    BIG_LEFT("shift"),
    LETTER("Z", "ז"),
    LETTER("X", "ס"),
    LETTER("C", "ב"),
    LETTER("V", "ה"),
    LETTER("B", "נ"),
    LETTER("N", "מ"),
    LETTER("M", "צ"),
    [L("<", 0.5, 0.32, 14), L(",", 0.38, 0.72, 15), L("ת", 0.64, 0.72, 15)],
    [L(">", 0.5, 0.32, 14), L(".", 0.38, 0.72, 15), L("ץ", 0.64, 0.72, 15)],
    [L("?", 0.5, 0.32, 14), L("/", 0.38, 0.72, 15), L(".", 0.64, 0.72, 15)],
    BIG_RIGHT("shift"),
  ],
  [
    [L("fn", 0.85, 0.3, 11.5, "right"), I("globe", 0.2, 0.75, 10)],
    MOD("^", "control"),
    MOD("⌥", "option"),
    MOD("⌘", "command"),
    [],
    MOD("⌘", "command"),
    MOD("⌥", "option"),
  ],
];
const ARROW_LEGENDS = [[I("left", 0.5, 0.5, 7)], [I("up", 0.5, 0.5, 7)], [I("down", 0.5, 0.5, 7)], [I("right", 0.5, 0.5, 7)]];

/** Every key: its place (photo preview px) and its legends. */
function allKeys() {
  const keys = [];
  ROWS.forEach((row, r) => {
    row.keys.forEach(([x0, x1], k) => keys.push({ x0, x1, y0: row.y[0], y1: row.y[1], legends: LEGENDS[r][k] || [] }));
  });
  ARROWS.forEach(([x0, x1, y0, y1], k) => keys.push({ x0, x1, y0, y1, legends: ARROW_LEGENDS[k] }));
  return keys;
}

/** An icon (F keys, Touch ID, arrows…) centred at (cx, cy), `s` px across, as backlit lines / shapes. */
function drawIcon(c, name, cx, cy, s) {
  const lw = Math.max(1.2, s * 0.11);
  c.lineWidth = lw;
  c.lineCap = "round";
  c.lineJoin = "round";
  const tri = (x, y, w, h, dir) => {
    c.beginPath();
    if (dir === "left") {
      c.moveTo(x + w / 2, y - h / 2);
      c.lineTo(x - w / 2, y);
      c.lineTo(x + w / 2, y + h / 2);
    } else if (dir === "right") {
      c.moveTo(x - w / 2, y - h / 2);
      c.lineTo(x + w / 2, y);
      c.lineTo(x - w / 2, y + h / 2);
    } else if (dir === "up") {
      c.moveTo(x - w / 2, y + h / 2);
      c.lineTo(x, y - h / 2);
      c.lineTo(x + w / 2, y + h / 2);
    } else {
      c.moveTo(x - w / 2, y - h / 2);
      c.lineTo(x, y + h / 2);
      c.lineTo(x + w / 2, y - h / 2);
    }
    c.closePath();
  };
  const speaker = (x) => {
    c.beginPath();
    c.moveTo(x - s * 0.32, cy - s * 0.14);
    c.lineTo(x - s * 0.16, cy - s * 0.14);
    c.lineTo(x + s * 0.04, cy - s * 0.34);
    c.lineTo(x + s * 0.04, cy + s * 0.34);
    c.lineTo(x - s * 0.16, cy + s * 0.14);
    c.lineTo(x - s * 0.32, cy + s * 0.14);
    c.closePath();
    c.stroke();
  };
  switch (name) {
    case "sunSmall":
    case "sunBig": {
      const big = name === "sunBig";
      const r = s * (big ? 0.2 : 0.16);
      c.beginPath();
      c.arc(cx, cy, r, 0, Math.PI * 2);
      c.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const r0 = r + s * 0.1;
        const r1 = r + s * (big ? 0.24 : 0.17);
        c.beginPath();
        c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
        c.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
        c.stroke();
      }
      break;
    }
    case "mission":
      c.strokeRect(cx - s * 0.48, cy - s * 0.32, s * 0.38, s * 0.28);
      c.strokeRect(cx - s * 0.48, cy + s * 0.08, s * 0.38, s * 0.24);
      c.strokeRect(cx + s * 0.02, cy - s * 0.32, s * 0.46, s * 0.64);
      break;
    case "search":
      c.beginPath();
      c.arc(cx - s * 0.08, cy - s * 0.08, s * 0.24, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(cx + s * 0.1, cy + s * 0.1);
      c.lineTo(cx + s * 0.34, cy + s * 0.34);
      c.stroke();
      break;
    case "mic":
      c.beginPath();
      c.roundRect(cx - s * 0.13, cy - s * 0.45, s * 0.26, s * 0.5, s * 0.13);
      c.fill();
      c.beginPath();
      c.arc(cx, cy - s * 0.08, s * 0.26, 0.1 * Math.PI, 0.9 * Math.PI);
      c.stroke();
      c.beginPath();
      c.moveTo(cx, cy + s * 0.18);
      c.lineTo(cx, cy + s * 0.4);
      c.stroke();
      break;
    case "moon":
      c.beginPath();
      c.arc(cx, cy, s * 0.36, 0.5 * Math.PI, 1.85 * Math.PI);
      c.arc(cx + s * 0.16, cy - s * 0.08, s * 0.27, 1.75 * Math.PI, 0.62 * Math.PI, true);
      c.closePath();
      c.stroke();
      break;
    case "rewind":
      tri(cx - s * 0.2, cy, s * 0.36, s * 0.5, "left");
      c.stroke();
      tri(cx + s * 0.16, cy, s * 0.36, s * 0.5, "left");
      c.stroke();
      break;
    case "forward":
      tri(cx - s * 0.16, cy, s * 0.36, s * 0.5, "right");
      c.stroke();
      tri(cx + s * 0.2, cy, s * 0.36, s * 0.5, "right");
      c.stroke();
      break;
    case "playPause":
      tri(cx - s * 0.16, cy, s * 0.36, s * 0.5, "right");
      c.stroke();
      c.beginPath();
      c.moveTo(cx + s * 0.14, cy - s * 0.25);
      c.lineTo(cx + s * 0.14, cy + s * 0.25);
      c.moveTo(cx + s * 0.3, cy - s * 0.25);
      c.lineTo(cx + s * 0.3, cy + s * 0.25);
      c.stroke();
      break;
    case "speaker0":
      speaker(cx + s * 0.1);
      break;
    case "speaker1":
    case "speaker3": {
      speaker(cx - s * 0.05);
      const waves = name === "speaker1" ? 1 : 3;
      for (let w = 0; w < waves; w++) {
        c.beginPath();
        c.arc(cx - s * 0.02, cy, s * (0.16 + w * 0.12), -0.3 * Math.PI, 0.3 * Math.PI);
        c.stroke();
      }
      break;
    }
    case "touchId":
      c.lineWidth = Math.max(1, s * 0.03);
      c.globalAlpha *= 0.35; // a faint ring (the sensor), not lit
      c.beginPath();
      c.arc(cx, cy, s * 0.5, 0, Math.PI * 2);
      c.stroke();
      c.globalAlpha /= 0.35;
      break;
    case "dot":
      c.beginPath();
      c.arc(cx, cy, s * 0.5, 0, Math.PI * 2);
      c.fill();
      break;
    case "bump":
      c.lineWidth = Math.max(1.2, s * 0.12);
      c.beginPath();
      c.moveTo(cx - s * 0.5, cy);
      c.lineTo(cx + s * 0.5, cy);
      c.stroke();
      break;
    case "globe":
      c.lineWidth = Math.max(1, s * 0.09);
      c.beginPath();
      c.arc(cx, cy, s * 0.5, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.ellipse(cx, cy, s * 0.22, s * 0.5, 0, 0, Math.PI * 2);
      c.moveTo(cx - s * 0.5, cy);
      c.lineTo(cx + s * 0.5, cy);
      c.stroke();
      break;
    case "left":
    case "right":
    case "up":
    case "down":
      tri(cx, cy, s, s * 0.85, name);
      c.fill();
      break;
    default:
      break;
  }
}

/** The legend layer: every key's legends on a transparent canvas the quad's shape. */
function makeLegendCanvas(keys, quadW, quadD) {
  const P = MAC_KEYBOARD_KEYS;
  const W = P.canvasW;
  const H = Math.round(W * (quadD / quadW));
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d");
  const sx = W / PHOTO_W; // canvas px per photo px (across)
  const sy = H / PHOTO_H; // (down: the quad is a little wider than the photo, as the photo was stretched on it)
  c.fillStyle = "#ffffff";
  c.strokeStyle = "#ffffff";
  c.textBaseline = "middle";
  for (const k of keys) {
    for (const g of k.legends) {
      const x = (k.x0 + (k.x1 - k.x0) * g.x) * sx;
      const y = (k.y0 + (k.y1 - k.y0) * g.y) * sy;
      if (g.i) {
        drawIcon(c, g.i, x, y, g.size * sx);
        continue;
      }
      c.font = `500 ${Math.round(g.size * sx)}px ${P.font}`;
      c.textAlign = g.a;
      c.fillText(g.t, x, y);
    }
  }
  return canvas;
}

/** One key cap: a rounded rectangle w × d, extruded `h` up from y = 0 with a bevelled top edge. */
function keyCapGeometry(THREE, w, d) {
  const P = MAC_KEYBOARD_KEYS;
  const b = P.bevel;
  const hw = w / 2 - b;
  const hd = d / 2 - b;
  const r = Math.max(0.001, Math.min(P.corner - b, hw, hd));
  const s = new THREE.Shape();
  s.moveTo(-hw + r, -hd);
  s.lineTo(hw - r, -hd);
  s.quadraticCurveTo(hw, -hd, hw, -hd + r);
  s.lineTo(hw, hd - r);
  s.quadraticCurveTo(hw, hd, hw - r, hd);
  s.lineTo(-hw + r, hd);
  s.quadraticCurveTo(-hw, hd, -hw, hd - r);
  s.lineTo(-hw, -hd + r);
  s.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
  const g = new THREE.ExtrudeGeometry(s, {
    depth: P.keyHeight - 2 * b, // the bevel adds b below and above: keyHeight in all
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 2,
    curveSegments: 3,
  });
  g.rotateX(-Math.PI / 2); // extruded up (+y)
  g.translate(0, b, 0); // from y = 0 (its bottom bevel's edge) to keyHeight (its top)
  return g.index ? g.toNonIndexed() : g;
}

/**
 * Builds the keys and their legends on the `macKeyboard` quad (its local space: the quad at y = quadY, x ±halfW,
 * z from zBack to zFront) and gives the quad the dark material of the gaps. Returns { group, updateGlow(dt, wheels) }:
 * the legends dim, lit up under the car and fading behind it (a light trail).
 */
export function buildMacKeyboardKeys(THREE, node, { envMap = null } = {}) {
  const P = MAC_KEYBOARD_KEYS;
  const geo = node.geometry;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const quadW = bb.max.x - bb.min.x;
  const quadD = bb.max.z - bb.min.z;
  const quadY = bb.max.y;
  const toX = (px) => bb.min.x + (px / PHOTO_W) * quadW;
  const toZ = (py) => bb.min.z + (py / PHOTO_H) * quadD; // the photo's top row at the back (-z)

  const keys = allKeys();
  // One merged mesh for every cap (one draw call); caps of the same size share their geometry.
  const capCache = new Map();
  const positions = [];
  const normals = [];
  for (const k of keys) {
    const w = toX(k.x1) - toX(k.x0) - P.inset * 2;
    const d = toZ(k.y1) - toZ(k.y0) - P.inset * 2;
    const id = `${w.toFixed(4)}x${d.toFixed(4)}`;
    let cap = capCache.get(id);
    if (!cap) capCache.set(id, (cap = keyCapGeometry(THREE, w, d)));
    const cx = (toX(k.x0) + toX(k.x1)) / 2;
    const cz = (toZ(k.y0) + toZ(k.y1)) / 2;
    const p = cap.attributes.position.array;
    const n = cap.attributes.normal.array;
    for (let i = 0; i < p.length; i += 3) positions.push(p[i] + cx, p[i + 1] + quadY, p[i + 2] + cz);
    for (let i = 0; i < n.length; i++) normals.push(n[i]);
  }
  for (const g of capCache.values()) g.dispose();
  const capsGeo = new THREE.BufferGeometry();
  capsGeo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  capsGeo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  capsGeo.computeBoundingBox();
  capsGeo.computeBoundingSphere();
  const capsMat = new THREE.MeshStandardMaterial({
    color: P.keyColor,
    roughness: P.keyRoughness,
    metalness: P.keyMetalness,
  });
  if (envMap) capsMat.envMap = envMap;
  const caps = new THREE.Mesh(capsGeo, capsMat);
  caps.name = "macKeyboardKeys";

  const tex = new THREE.CanvasTexture(makeLegendCanvas(keys, quadW, quadD));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  // The legend layer: one quad per key (its part of the canvas), so each key has its own brightness (vertex colour).
  const topY = quadY + P.keyHeight + P.legendLift;
  const rects = keys.map((k) => ({ x0: toX(k.x0), x1: toX(k.x1), z0: toZ(k.y0), z1: toZ(k.y1) }));
  const lp = [];
  const luv = [];
  const lidx = [];
  keys.forEach((k, i) => {
    const r = rects[i];
    const u0 = k.x0 / PHOTO_W;
    const u1 = k.x1 / PHOTO_W;
    const v0 = 1 - k.y0 / PHOTO_H; // the canvas's top (the photo's top row) at the back
    const v1 = 1 - k.y1 / PHOTO_H;
    lp.push(r.x0, topY, r.z0, r.x1, topY, r.z0, r.x0, topY, r.z1, r.x1, topY, r.z1);
    luv.push(u0, v0, u1, v0, u0, v1, u1, v1);
    const b = i * 4;
    lidx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); // facing up
  });
  const legendGeo = new THREE.BufferGeometry();
  legendGeo.setAttribute("position", new THREE.Float32BufferAttribute(lp, 3));
  legendGeo.setAttribute("uv", new THREE.Float32BufferAttribute(luv, 2));
  const glowColors = new Float32Array(keys.length * 12).fill(P.legendDim);
  const glowAttr = new THREE.BufferAttribute(glowColors, 3);
  glowAttr.setUsage(THREE.DynamicDrawUsage);
  legendGeo.setAttribute("color", glowAttr);
  legendGeo.setIndex(lidx);
  legendGeo.computeVertexNormals();
  legendGeo.computeBoundingSphere();
  const legends = new THREE.Mesh(
    legendGeo,
    new THREE.MeshBasicMaterial({
      map: tex,
      color: P.legendColor,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  legends.name = "macKeyboardLegends";

  /** Each key's glow, 0 (dim) .. 1 (lit). */
  const glow = new Float32Array(keys.length);
  const onKey = new Uint8Array(keys.length);
  const wl = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let anyGlow = false;
  /**
   * Per frame: `wheels` the car's wheel centres in world space (front left, front right, rear left, rear right), or
   * null (no car): the keys between them light up, the others fade.
   */
  function updateGlow(dt, wheels) {
    onKey.fill(0);
    let touching = false;
    if (wheels) {
      let over = true;
      for (let w = 0; w < 4; w++) {
        node.worldToLocal(wl[w].copy(wheels[w]));
        const h = wl[w].y - (quadY + P.keyHeight);
        if (h < P.glowHeight[0] || h > P.glowHeight[1]) over = false;
      }
      if (over) {
        const n = P.glowSamples;
        const e = P.glowReach;
        for (let a = 0; a < n; a++) {
          const s0 = -e + ((1 + 2 * e) * a) / (n - 1); // across: left -> right
          for (let b = 0; b < n; b++) {
            const t0 = -e + ((1 + 2 * e) * b) / (n - 1); // along: front -> rear
            const fx = wl[0].x + (wl[1].x - wl[0].x) * s0;
            const fz = wl[0].z + (wl[1].z - wl[0].z) * s0;
            const rx = wl[2].x + (wl[3].x - wl[2].x) * s0;
            const rz = wl[2].z + (wl[3].z - wl[2].z) * s0;
            const x = fx + (rx - fx) * t0;
            const z = fz + (rz - fz) * t0;
            for (let i = 0; i < rects.length; i++) {
              const r = rects[i];
              if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) {
                onKey[i] = 1;
                touching = true;
              }
            }
          }
        }
      }
    }
    if (!touching && !anyGlow) return;
    const kUp = 1 - Math.exp(-dt / P.glowRise);
    const kDown = Math.exp(-dt / P.glowFade);
    anyGlow = false;
    for (let i = 0; i < glow.length; i++) {
      const g = onKey[i] ? glow[i] + (1 - glow[i]) * kUp : glow[i] * kDown < 0.002 ? 0 : glow[i] * kDown;
      if (g > 0) anyGlow = true;
      glow[i] = g;
      const v = P.legendDim + (P.legendLit - P.legendDim) * g;
      glowColors.fill(v, i * 12, i * 12 + 12);
    }
    glowAttr.needsUpdate = true;
  }

  node.material = new THREE.MeshStandardMaterial({
    color: P.baseColor,
    emissive: P.baseEmissive,
    roughness: 0.8,
    metalness: 0.1,
  });

  const group = new THREE.Group();
  group.name = "macKeyboard3d";
  group.add(caps, legends);
  node.add(group);
  return { group, updateGlow };
}
