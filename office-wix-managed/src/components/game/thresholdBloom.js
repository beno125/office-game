/**
 * Shared selective bloom by threshold (office and kitchen): one UnrealBloomPass
 * in the scene's existing composer, at a reduced resolution, with a high
 * threshold on the HDR (half-float, before tone mapping) image. Only parts
 * made brighter than the threshold glow (emissive intensity above it), so the
 * rest of the scene isn't blurred or brightened, and nothing renders twice.
 */
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

/**
 * Bloom look: strength, blur radius (0..1), HDR threshold (on a pixel's
 * brightest colour channel, so a red light counts as fully as a white one),
 * the soft edge above it, and the bloom's resolution vs. the screen.
 */
export const BLOOM_SETTINGS = { strength: 0.22, radius: 0.55, threshold: 12, softness: 2, resolutionScale: 0.5 };
/**
 * Per-material bloom weight (for parts that should glow softly without being
 * pushed above the threshold, e.g. the video screens): such a material writes
 * BASE + weight into the HDR image's alpha, and the bloom adds that share of
 * its colour. Opaque surfaces write alpha 1 (additive effects stay well below
 * BASE), so only marked materials are affected.
 */
export const BLOOM_WEIGHT_ALPHA_BASE = 4;
/**
 * Bloom group marker (addBloomGroup): a material of the group writes
 * GROUP_BASE + weight into the HDR image's alpha. The main bloom ignores these
 * pixels (alpha at or above it), so the group glows only in its own pass.
 */
export const BLOOM_GROUP_ALPHA_BASE = 8;
/** Emissive intensity for parts that should glow (comfortably above the threshold). */
/**
 * The cars' headlights (frontLights): a bloom of their own (addBloomGroup: only their pixels feed it), so the glow has
 * the lit part's own shape on screen. `strength` in play (the office only; the other levels have none in play),
 * `introStrength` during every level's intro (stronger). `radius` (0 tight .. 1 wide), where it starts (`threshold`,
 * brightest channel, HDR) and its soft `knee` above it; at `resolutionScale` of the frame (the pass halves it once more;
 * was 0.5: blotchy). The lamps are also drawn into a multisampled coverage image (addMesh + getCamera), so the glow is
 * smooth and still as the car and camera move (was from their own few pixels: a flickering blotch).
 */
export const HEADLIGHT_BLOOM = { strength: 0.6, introStrength: 2, radius: 0.3, threshold: 1, knee: 2, resolutionScale: 1 };
export const BLOOM_EMISSIVE = {
  /** The car's light bar (lightBar1 and its copies), in its own red. */
  lightBar: 18,
};

/**
 * Adds the bloom pass right after `afterPass` in `composer`.
 * @returns {{ pass: UnrealBloomPass, setEnabled(on: boolean): void }}
 */
export function addThresholdBloom({ THREE, composer, afterPass, settings = BLOOM_SETTINGS }) {
  const scale = settings.resolutionScale ?? 0.5;
  const size = new THREE.Vector2();
  composer.renderer.getDrawingBufferSize(size);
  const pass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(2, size.x * scale), Math.max(2, size.y * scale)),
    settings.strength,
    settings.radius,
    settings.threshold,
  );
  // Threshold on the brightest channel (the stock pass uses luminance, which
  // counts red at ~20%: a red light bar would need a far higher glow than white).
  pass.highPassUniforms.smoothWidth.value = settings.softness ?? 1;
  pass.materialHighPassFilter.fragmentShader = `
    uniform sampler2D tDiffuse;
    uniform vec3 defaultColor;
    uniform float defaultOpacity;
    uniform float luminosityThreshold;
    uniform float smoothWidth;
    varying vec2 vUv;
    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      float v = max(texel.r, max(texel.g, texel.b));
      float alpha = smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, v);
      // Marked materials (alpha above the base) add their own share.
      // (A bloom group's pixels, alpha >= the group base, glow in the group's own pass instead.)
      float weighted = texel.a < ${BLOOM_GROUP_ALPHA_BASE.toFixed(1)} ? clamp(texel.a - ${BLOOM_WEIGHT_ALPHA_BASE.toFixed(1)}, 0.0, 1.0) : 0.0;
      alpha = max(alpha, weighted);
      gl_FragColor = mix(vec4(defaultColor.rgb, defaultOpacity), vec4(texel.rgb, 1.0), alpha);
    }
  `;
  pass.materialHighPassFilter.needsUpdate = true;
  // The composer resizes passes to the full buffer; keep the bloom at its reduced size.
  const setSize = pass.setSize.bind(pass);
  pass.setSize = (w, h) => setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)));
  const passes = composer.passes;
  const at = passes.indexOf(afterPass);
  composer.insertPass(pass, at >= 0 ? at + 1 : 1);
  return {
    pass,
    setEnabled(on) {
      pass.enabled = !!on;
    },
  };
}

/**
 * A bloom of its own for a chosen set of materials (selective: nothing else
 * feeds it), with its own strength, radius and soft threshold. One more
 * UnrealBloomPass (a 5-level mip chain of separable Gaussian blurs on
 * linear-filtered half-float targets, resized with the composer), added after
 * `afterPass`. Mark the materials with `mark(material, weight)`. Their pixels
 * glow by weight × smoothstep(threshold, threshold + knee, brightest channel),
 * so the glow starts softly instead of at a hard cut.
 * Made for small, thin emitters (strip lights): the pass halves its given
 * resolution internally, so `resolutionScale` 1 (the default) starts the glow
 * at half the screen; the bright parts are picked with a 4 × 4 tent filter (no
 * single-tap sampling: a thin strip would alias into broken blocks), and
 * `radius` near 1 weights the wide, soft blur levels most.
 *
 * Stable glow for thin emitters (`addMesh(mesh)`, with `getCamera`): a strip
 * only 1–3 pixels wide covers a different set of pixels every time the camera
 * moves, so a glow grown from the scene's own pixels crawls and pulses. Such
 * meshes are also drawn (plain white, same geometry and world matrix) into a
 * 4× multisampled coverage image right before the bloom: that gives their
 * true, smooth on-screen coverage. The glow takes its strength from it, and
 * its colour (their average) and visibility from the scene's own group pixels
 * nearby (an 8 × 8 block of the full-size image), so whatever hides a strip
 * still hides its glow.
 * @returns {{ pass: UnrealBloomPass, mark(material, weight?): void, addMesh(mesh, weight?): void, setThreshold(threshold, knee): void }}
 */
export function addBloomGroup({ THREE, composer, afterPass, settings, getCamera = null }) {
  const scale = settings.resolutionScale ?? 1;
  const size = new THREE.Vector2();
  composer.renderer.getDrawingBufferSize(size);
  const pass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(2, size.x * scale), Math.max(2, size.y * scale)),
    settings.strength,
    settings.radius,
    settings.threshold,
  );
  // The coverage image (multisampled, resolved to a linear-filtered texture) and the meshes drawn into it.
  const coverageTarget = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), {
    samples: settings.coverageSamples ?? 4,
    depthBuffer: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
  });
  const coverageScene = new THREE.Scene();
  const coverageMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, toneMapped: false });
  const sources = []; // { mesh, proxy }
  const BASE = BLOOM_GROUP_ALPHA_BASE.toFixed(1);
  pass.highPassUniforms.smoothWidth.value = settings.knee ?? 0.5;
  pass.materialHighPassFilter.fragmentShader = `
    uniform sampler2D tDiffuse;
    uniform sampler2D uCoverage;
    uniform float uUseCoverage;
    uniform vec3 defaultColor;
    uniform float defaultOpacity;
    uniform float luminosityThreshold;
    uniform float smoothWidth;
    uniform vec2 uSrcTexel; // one pixel of the full-size image
    varying vec2 vUv;
    float maxc(vec3 c) { return max(c.r, max(c.g, c.b)); }
    // One pixel's glow (the group's own pixels only: alpha at or above the group base).
    vec3 glowAt(vec2 uv) {
      vec4 texel = texture2D(tDiffuse, uv);
      float weight = texel.a >= ${BASE} ? clamp(texel.a - ${BASE}, 0.0, 1.0) : 0.0;
      return texel.rgb * weight * smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, maxc(texel.rgb));
    }
    void main() {
      if (uUseCoverage > 0.5) {
        // Colour and visibility: the average of the group's pixels in the 8 × 8 full-size block around this texel
        // (exact pixel centres); none = hidden here.
        vec2 base = floor(vUv / uSrcTexel) - 4.0;
        vec3 sum = vec3(0.0);
        float count = 0.0;
        float weight = 0.0;
        for (int j = 0; j < 8; j++) {
          for (int i = 0; i < 8; i++) {
            vec4 t = texture2D(tDiffuse, (base + vec2(float(i), float(j)) + 0.5) * uSrcTexel);
            if (t.a >= ${BASE}) {
              sum += t.rgb;
              count += 1.0;
              weight = max(weight, clamp(t.a - ${BASE}, 0.0, 1.0));
            }
          }
        }
        vec3 col = count > 0.0 ? sum / count : vec3(0.0);
        // Strength: the smooth (multisampled) coverage, through the same 4 × 4 tent.
        float cov = 0.25 * (
          texture2D(uCoverage, vUv + uSrcTexel * vec2(-1.0, -1.0)).r + texture2D(uCoverage, vUv + uSrcTexel * vec2(1.0, -1.0)).r +
          texture2D(uCoverage, vUv + uSrcTexel * vec2(-1.0, 1.0)).r + texture2D(uCoverage, vUv + uSrcTexel * vec2(1.0, 1.0)).r);
        gl_FragColor = vec4(col * weight * cov * smoothstep(luminosityThreshold, luminosityThreshold + smoothWidth, maxc(col)), 1.0);
        return;
      }
      // 4 bilinear taps one pixel off the centre on each diagonal: a smooth 4 × 4 tent over the full-size pixels.
      vec3 c = 0.25 * (
        glowAt(vUv + uSrcTexel * vec2(-1.0, -1.0)) + glowAt(vUv + uSrcTexel * vec2(1.0, -1.0)) +
        glowAt(vUv + uSrcTexel * vec2(-1.0, 1.0)) + glowAt(vUv + uSrcTexel * vec2(1.0, 1.0)));
      gl_FragColor = vec4(c, 1.0);
    }
  `;
  pass.highPassUniforms.uSrcTexel = { value: new THREE.Vector2(1 / Math.max(1, size.x), 1 / Math.max(1, size.y)) };
  pass.highPassUniforms.uCoverage = { value: coverageTarget.texture };
  pass.highPassUniforms.uUseCoverage = { value: 0 };
  pass.materialHighPassFilter.uniforms = pass.highPassUniforms;
  pass.materialHighPassFilter.needsUpdate = true;
  const setSize = pass.setSize.bind(pass);
  pass.setSize = (w, h) => {
    pass.highPassUniforms.uSrcTexel.value.set(1 / Math.max(1, w), 1 / Math.max(1, h));
    coverageTarget.setSize(Math.max(1, w), Math.max(1, h));
    setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)));
  };
  // Right before the bloom: the meshes' coverage, seen by the same camera as the scene.
  const _clear = new THREE.Color();
  const render = pass.render.bind(pass);
  pass.render = (renderer, writeBuffer, readBuffer, deltaTime, maskActive) => {
    const cam = getCamera ? getCamera() : null;
    const useCoverage = sources.length > 0 && !!cam;
    pass.highPassUniforms.uUseCoverage.value = useCoverage ? 1 : 0;
    if (useCoverage) {
      for (const s of sources) {
        s.proxy.visible = s.mesh.visible && !!s.mesh.parent;
        s.proxy.matrix.copy(s.mesh.matrixWorld);
        s.proxy.matrixWorldNeedsUpdate = true;
      }
      const prevTarget = renderer.getRenderTarget();
      const prevAutoClear = renderer.autoClear;
      renderer.getClearColor(_clear);
      const prevAlpha = renderer.getClearAlpha();
      renderer.autoClear = false;
      renderer.setRenderTarget(coverageTarget);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, false, false);
      renderer.render(coverageScene, cam);
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(_clear, prevAlpha);
      renderer.autoClear = prevAutoClear;
    }
    render(renderer, writeBuffer, readBuffer, deltaTime, maskActive);
  };
  const passes = composer.passes;
  const at = passes.indexOf(afterPass);
  composer.insertPass(pass, at >= 0 ? at + 1 : 1);
  const group = {
    pass,
    mark(material, weight = 1) {
      if (!material) return;
      const u = (material.userData.bloomGroupWeight = { value: weight });
      appendFragment(
        material,
        "bloomGroup",
        "uniform float uBloomGroupWeight;\n",
        `gl_FragColor.a = ${BASE} + clamp(uBloomGroupWeight, 0.0, 1.0);`,
        { uBloomGroupWeight: u },
      );
    },
    /** A thin emitter: its material is marked, and the mesh is drawn into the coverage image (stable glow). */
    addMesh(mesh, weight = 1) {
      if (!mesh || sources.some((s) => s.mesh === mesh)) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) group.mark(m, weight);
      const proxy = new THREE.Mesh(mesh.geometry, coverageMat);
      proxy.matrixAutoUpdate = false;
      proxy.frustumCulled = mesh.frustumCulled;
      coverageScene.add(proxy);
      sources.push({ mesh, proxy });
    },
    /** Forget the meshes (the level is being torn down). */
    clearMeshes() {
      for (const s of sources) coverageScene.remove(s.proxy);
      sources.length = 0;
    },
    setThreshold(threshold, knee) {
      pass.threshold = threshold;
      pass.highPassUniforms.luminosityThreshold.value = threshold;
      pass.highPassUniforms.smoothWidth.value = knee;
    },
  };
  return group;
}

const _bloomPatched = new WeakSet();
/**
 * Appends `code` at the end of a material's fragment shader, after any earlier
 * patch (`declare` goes before main). Tracked per material (a clone copies
 * userData but not the hook).
 */
function appendFragment(material, key, declare, code, uniforms) {
  if (!material || _bloomPatched.has(material)) return;
  _bloomPatched.add(material);
  const prev = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey;
  material.onBeforeCompile = function (shader, renderer) {
    if (prev) prev.call(this, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = declare + shader.fragmentShader.replace(/}\s*$/, code + "\n}");
  };
  material.customProgramCacheKey = function () {
    return (prevKey ? prevKey.call(this) : "") + "|" + key;
  };
  material.needsUpdate = true;
}

/**
 * Soft bloom from an opaque material's own colour (`weight`: 0..1 share of its
 * colour), without raising its brightness: the part glows a little and looks
 * the same itself. Calling it again only changes the weight.
 */
export function setBloomWeight(material, weight) {
  if (!material) return;
  if (material.userData.bloomWeight && _bloomPatched.has(material)) {
    material.userData.bloomWeight.value = weight;
    return;
  }
  const u = (material.userData.bloomWeight = { value: weight });
  appendFragment(
    material,
    "bloomWeight",
    "uniform float uBloomWeight;\n",
    `gl_FragColor.a = ${BLOOM_WEIGHT_ALPHA_BASE.toFixed(1)} + clamp(uBloomWeight, 0.0, 1.0);`,
    { uBloomWeight: u },
  );
}

/**
 * Keeps a surface's HDR output just under the bloom threshold, per channel, so
 * it looks the same after tone mapping (anything this bright is already fully
 * saturated). For glossy surfaces whose sharp highlights (e.g. a car lamp's spot
 * light on the table) would otherwise bloom.
 */
export function keepBelowBloomThreshold(material, settings = BLOOM_SETTINGS) {
  const max = (settings.threshold * 0.9).toFixed(2);
  appendFragment(material, "bloomGuard" + max, "", `gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(${max}));`, {});
}
