/**
 * The about page's text as something the scene can touch: headings split into letters ([data-letters]) and
 * paragraphs into words ([data-words]), each on a spring back to its place, so a rocket's blast throws them out and
 * a character landing on a heading dents it; and the boxes the scene's physics stands things on ([data-phys]: a
 * heading or paragraph one box per line of it, anything else its own box). Screen pixels throughout.
 */
export const ABOUT_TEXT = {
  spring: 90, // the pull back to its place (1/s²)
  damping: 9, // 1/s
  spin: 0.9, // a thrown piece's spin (rad/s per px/s of its throw, scaled down below)
  maxSpeed: 2600, // px/s
  rest: 0.05, // px: settled below this (and still)
};

/** Wrap the text nodes under `el` in spans: a span per word (white-space kept between), letters inside if `letters`. */
function split(el, letters) {
  if (el.dataset.split) return [];
  el.dataset.split = "1";
  const pieces = [];
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 1) {
        walk(child);
        continue;
      }
      if (child.nodeType !== 3) continue;
      const frag = document.createDocumentFragment();
      for (const part of child.textContent.split(/(\s+)/)) {
        if (!part) continue;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(part));
          continue;
        }
        const word = document.createElement("span");
        word.className = "about-word";
        if (letters) {
          for (const ch of part) {
            const l = document.createElement("span");
            l.className = "about-letter";
            l.textContent = ch;
            l.style.setProperty("--i", pieces.length); // its place in its element (the entrances' stagger)
            word.appendChild(l);
            pieces.push(l);
          }
        } else {
          word.textContent = part;
          word.style.setProperty("--i", pieces.length);
          pieces.push(word);
        }
        frag.appendChild(word);
      }
      child.replaceWith(frag);
    }
  };
  walk(el);
  return pieces;
}

export function createAboutText(root, T = ABOUT_TEXT) {
  const pieces = [];
  const add = (els, letters) =>
    els.forEach((el) => split(el, letters).forEach((p) => pieces.push({ el: p, x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, live: false })));
  add(root.querySelectorAll("[data-letters]"), true);
  add(root.querySelectorAll("[data-words]"), false);
  const moving = new Set();
  const byEl = new Map(pieces.map((p) => [p.el, p]));
  const physEls = [...root.querySelectorAll("[data-phys]")].map((el) => ({
    el,
    section: el.closest(".about-section"),
    lines: el.matches("[data-letters],[data-words]"),
  }));

  /** Throw the pieces within `radius` px of (px, py) out from it; `down` dents them downward instead. */
  function impulse(px, py, radius, strength, down = false) {
    for (const p of pieces) {
      const r = p.el.getBoundingClientRect();
      if (r.width === 0 || r.bottom < 0 || r.top > window.innerHeight) continue;
      const cx = r.left + r.width / 2 - p.x;
      const cy = r.top + r.height / 2 - p.y;
      const dx = cx - px;
      const dy = cy - py;
      const d = Math.hypot(dx, dy);
      if (d > radius) continue;
      const k = strength * Math.pow(1 - d / radius, 1.4);
      if (down) {
        p.vy += k;
        p.vr += (Math.random() - 0.5) * k * 0.004;
      } else {
        const n = Math.max(d, 1);
        p.vx += (dx / n) * k + (Math.random() - 0.5) * k * 0.3;
        p.vy += (dy / n) * k - k * 0.35;
        p.vr += (Math.random() - 0.5) * k * T.spin * 0.012;
      }
      p.vx = Math.max(-T.maxSpeed, Math.min(T.maxSpeed, p.vx));
      p.vy = Math.max(-T.maxSpeed, Math.min(T.maxSpeed, p.vy));
      p.live = true;
      moving.add(p);
    }
  }

  function tick(dt) {
    if (!moving.size) return;
    const h = Math.min(dt, 1 / 30);
    for (const p of moving) {
      p.vx += (-T.spring * p.x - T.damping * p.vx) * h;
      p.vy += (-T.spring * p.y - T.damping * p.vy) * h;
      p.vr += (-T.spring * p.r - T.damping * p.vr) * h;
      p.x += p.vx * h;
      p.y += p.vy * h;
      p.r += p.vr * h;
      if (Math.abs(p.x) + Math.abs(p.y) < T.rest && Math.abs(p.vx) + Math.abs(p.vy) < T.rest * 10 && Math.abs(p.r) < 0.002) {
        p.x = p.y = p.r = p.vx = p.vy = p.vr = 0;
        p.el.style.transform = "";
        moving.delete(p);
        continue;
      }
      p.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) rotate(${p.r.toFixed(3)}rad)`;
    }
  }

  /** The element's lines (its text's boxes merged per line), without the pieces' own throw. */
  function lineRects(el) {
    const kids = el.querySelectorAll(".about-letter, .about-word");
    const lines = [];
    for (const k of kids) {
      if (k.classList.contains("about-word") && k.querySelector(".about-letter")) continue;
      const r = k.getBoundingClientRect();
      if (!r.width) continue;
      const p = byEl.get(k);
      const left = r.left - (p ? p.x : 0);
      const top = r.top - (p ? p.y : 0);
      const line = lines.find((l) => Math.abs(l.top - top) < r.height * 0.5);
      if (line) {
        line.left = Math.min(line.left, left);
        line.right = Math.max(line.right, left + r.width);
        line.bottom = Math.max(line.bottom, top + r.height);
      } else lines.push({ left, top, right: left + r.width, bottom: top + r.height });
    }
    return lines;
  }

  /**
   * The boxes to stand things on now: [{ key, left, top, right, bottom, section, heading }] for each [data-phys]
   * whose section is on screen (its --v over `minV`).
   */
  function boxes(minV = 0.55) {
    const out = [];
    for (const p of physEls) {
      const v = parseFloat(p.section?.style.getPropertyValue("--v") || "0");
      if (v < minV) continue;
      const heading = /^H[12]$/.test(p.el.tagName);
      if (p.lines) {
        // a heading's letters are thinner than their line box: its glyphs' top and baseline, roughly
        lineRects(p.el).forEach((r, i) => {
          const h = r.bottom - r.top;
          const top = heading ? r.top + h * 0.2 : r.top + h * 0.15;
          const bottom = heading ? r.bottom - h * 0.12 : r.bottom - h * 0.15;
          out.push({ key: `${physEls.indexOf(p)}:${i}`, left: r.left, top, right: r.right, bottom, section: p.section, heading, line: i });
        });
      } else {
        const r = p.el.getBoundingClientRect();
        if (r.width && r.height) out.push({ key: `${physEls.indexOf(p)}`, left: r.left, top: r.top, right: r.right, bottom: r.bottom, section: p.section, heading: false, line: 0 });
      }
    }
    return out;
  }

  return { impulse, tick, boxes, lineRects };
}
