// The Dice Block mockup's overlay (throwaway; notes/briefs/dice-block.md, step 1). Injected into the real app's Boss alone battle by
// shoot.mjs: the God King's menu with "Your items", the cube (CSS 3D transforms only, no canvas loop), its landing, a piece dropping
// onto its square, the boss move's reel, and one reaction bubble. Real art: the game's piece SVGs and the bosses' portraits, read
// through Vite. Nothing here is the game's code.
const { portraitPixels, portraitOf } = await import("/src/characters/portraits.ts");

const GOLD = "#e8b84a";
const CHAR = "#2b2730";
const css = `
.db-layer{position:fixed;inset:0;pointer-events:none;z-index:9000}
.db-stage{position:absolute;perspective:900px}
.db-bob{position:absolute;inset:0;animation:db-bob 1.5s ease-in-out infinite}
.db-tilt{position:absolute;inset:0;transform-style:preserve-3d;transform:rotateX(-16deg) rotateY(22deg)}
.db-cube{position:absolute;inset:0;transform-style:preserve-3d}
.db-face{position:absolute;inset:0;background:${CHAR};border:calc(var(--c)*.06) solid ${GOLD};border-radius:calc(var(--c)*.1);
  box-shadow:inset 0 0 0 calc(var(--c)*.035) #8a5d1c, inset 0 calc(var(--c)*.08) 0 rgba(255,255,255,.07);backface-visibility:hidden;
  display:grid;place-items:center;overflow:hidden}
.db-face img{width:66%;height:66%;image-rendering:pixelated;grid-area:1/1}
.db-face .q{width:46%;height:62%;image-rendering:pixelated;grid-area:1/1;transition:opacity .25s}
.db-face .ic{opacity:0;transition:opacity .25s}
.db-cube.shown .db-face .q{opacity:0}.db-cube.shown .db-face .ic{opacity:1}
.db-face.off .ic{filter:grayscale(1) brightness(.55)}.db-face.off{border-color:#6b6460}
.db-face .glow{position:absolute;inset:0;background:radial-gradient(circle,rgba(255,226,140,.55),rgba(255,200,80,0) 70%);opacity:0;grid-area:1/1}
.db-face.lit .glow{animation:db-glow 1.2s ease-out forwards}
.db-shadow{position:absolute;border-radius:50%;background:radial-gradient(closest-side,rgba(0,0,0,.45),rgba(0,0,0,0));animation:db-shadow 1.5s ease-in-out infinite}
.db-burst{position:absolute;border-radius:50%;background:radial-gradient(circle,rgba(255,224,130,.75),rgba(255,190,60,0) 65%);opacity:0;transform:scale(.3)}
.db-burst.go{animation:db-burst .7s ease-out forwards}
.db-ribbon{position:absolute;transform:translate(-50%,0);background:${CHAR};color:${GOLD};border:2px solid ${GOLD};border-radius:8px;
  font:700 var(--rf) system-ui,sans-serif;padding:.25em .8em;white-space:nowrap;opacity:0;transition:opacity .2s}
.db-ribbon.on{opacity:1}
.db-drop{position:absolute;opacity:0}
.db-mark{position:absolute;background:rgba(255,214,90,.45);opacity:0;transition:opacity .25s}
.db-ice{position:absolute;background:linear-gradient(135deg,rgba(190,235,255,.75),rgba(120,190,240,.55));border:2px solid rgba(235,250,255,.9);border-radius:4px;opacity:0;transform:scale(.6);transition:opacity .3s,transform .3s}
.db-ice.on{opacity:1;transform:none}
.db-reel{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);background:${CHAR};border:3px solid ${GOLD};border-radius:14px;padding:10px 0 12px;
  box-shadow:0 10px 40px rgba(0,0,0,.55);opacity:0;transition:opacity .25s;text-align:center;color:#f4ead2;font-family:system-ui,sans-serif}
.db-reel.on{opacity:1}
.db-reel h3{margin:0 0 8px;font:700 15px system-ui;color:${GOLD};letter-spacing:.06em;text-transform:uppercase}
.db-win{position:relative;overflow:hidden;height:var(--ch);margin:0 12px;border-radius:8px;background:#1b181f}
.db-strip{position:absolute;left:0;top:0;display:flex;gap:var(--gap);will-change:transform}
.db-card{flex:none;width:var(--cw);height:var(--ch);background:#38323f;border:2px solid #5b5162;border-radius:8px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;box-sizing:border-box}
.db-card img{width:44%;image-rendering:pixelated}
.db-card b{font:700 11px/1.1 system-ui;color:#f4ead2;padding:0 3px}
.db-card i{font:600 9px system-ui;font-style:normal;padding:1px 6px;border-radius:6px;color:#1b181f}
.db-card.win{border-color:${GOLD};background:#4a3f2a}
.db-notch{position:absolute;left:50%;top:-2px;bottom:-2px;width:3px;margin-left:-1.5px;background:${GOLD};box-shadow:0 0 8px ${GOLD}}
.db-say{margin:10px 14px 0;font:600 14px/1.3 system-ui;opacity:0;transition:opacity .25s}.db-say.on{opacity:1}
.db-bubble{position:absolute;background:#fff;color:#1b181f;border-radius:12px;padding:8px 12px;font:600 14px/1.25 system-ui;max-width:220px;
  box-shadow:0 3px 10px rgba(0,0,0,.35);opacity:0;transform:scale(.85);transform-origin:bottom center;transition:opacity .2s,transform .2s}
.db-bubble.on{opacity:1;transform:none}
.db-sep{height:2px;margin:6px 8px;background:rgba(232,184,74,.55)}
.db-head{font-family:inherit;font-size:.62em;letter-spacing:.06em;text-transform:uppercase;color:${GOLD};text-align:center;margin:2px 0 6px}
.db-mini{display:inline-block;width:1.15em;height:1.15em;vertical-align:-.2em;margin-right:.45em;background:${CHAR};border:2px solid ${GOLD};border-radius:3px;box-sizing:border-box;
  font-family:inherit;font-size:.8em;color:${GOLD};text-align:center;line-height:1.05em}
@keyframes db-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(calc(var(--c)*-.09))}}
@keyframes db-shadow{0%,100%{transform:scale(1);opacity:.9}50%{transform:scale(.82);opacity:.6}}
@keyframes db-glow{0%{opacity:0}25%{opacity:1}100%{opacity:.55}}
@keyframes db-burst{0%{opacity:0;transform:scale(.3)}30%{opacity:1}100%{opacity:0;transform:scale(1.6)}}
`;
const style = document.createElement("style");
style.textContent = css;
document.head.appendChild(style);

// ---------------- Art ----------------

/** A piece SVG of the game's own set as crisp pixel art (drawn once at 18 px, alpha cut at half). */
async function pixelPiece(code) {
  const img = new Image();
  img.src = `/src/board/pieces/hunchess/${code}.svg`;
  await img.decode();
  const n = 18;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const x = c.getContext("2d");
  x.drawImage(img, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] > 110 ? 255 : 0;
  x.putImageData(d, 0, 0);
  return c.toDataURL();
}

/** A boss's portrait face (the game's portraits, his face window). */
function bossFace(name) {
  const p = portraitOf(name);
  const px = p && portraitPixels(name);
  if (!px) return "";
  const [fx, fy, fw, fh] = p.face;
  const c = document.createElement("canvas");
  c.width = fw;
  c.height = fh;
  const x = c.getContext("2d");
  const all = new ImageData(new Uint8ClampedArray(px), p.w, p.h);
  const t = document.createElement("canvas");
  t.width = p.w;
  t.height = p.h;
  t.getContext("2d").putImageData(all, 0, 0);
  x.drawImage(t, fx, fy, fw, fh, 0, 0, fw, fh);
  return c.toDataURL();
}

/** The ? the faces show while it tumbles: pixel art, gold with a dark edge. */
function question() {
  const rows = ["..####..", ".##..##.", ".##..##.", ".....##.", "....##..", "...##...", "...##...", "........", "...##...", "...##..."];
  const c = document.createElement("canvas");
  c.width = 8;
  c.height = 10;
  const x = c.getContext("2d");
  x.fillStyle = GOLD;
  rows.forEach((r, y) => [...r].forEach((ch, i) => ch === "#" && x.fillRect(i, y, 1, 1)));
  return c.toDataURL();
}

// ---------------- Geometry ----------------

const board = () => document.querySelector(".hb-board").getBoundingClientRect();
/** A square's box on screen (the crowd at the bottom). */
function squareBox(sq, crowd) {
  const b = board();
  const s = b.width / 8;
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]);
  const col = crowd === "w" ? f : 7 - f;
  const row = crowd === "w" ? 8 - r : r - 1;
  return { x: b.left + col * s, y: b.top + row * s, s };
}

// ---------------- The cube ----------------

/** Where each face sits on the cube, and the cube's turn that brings it to the front. */
const FACES = [
  { id: "pawn", at: "rotateY(0deg)", show: [0, 0] },
  { id: "boss", at: "rotateY(90deg)", show: [0, -90] },
  { id: "knight", at: "rotateY(180deg)", show: [0, -180] },
  { id: "bishop", at: "rotateY(-90deg)", show: [0, 90] },
  { id: "rook", at: "rotateX(90deg)", show: [-90, 0] },
  { id: "queen", at: "rotateX(-90deg)", show: [90, 0] },
];

/** A cubic-bezier easing as a function (for the ticks' times). */
function bezier(x1, y1, x2, y2) {
  const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
  const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
  const X = (t) => ((ax * t + bx) * t + cx) * t;
  const Y = (t) => ((ay * t + by) * t + cy) * t;
  return (x) => {
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      X(m) < x ? (lo = m) : (hi = m);
    }
    return Y((lo + hi) / 2);
  };
}
const EASE = [0.12, 0.55, 0.22, 1];
const TUMBLE_MS = 2500;

let audio = null;
function ticks(totalDeg) {
  try {
    audio ??= new AudioContext();
  } catch {
    return;
  }
  const e = bezier(...EASE);
  const t0 = audio.currentTime + 0.02;
  let next = 90;
  for (let i = 1; i <= 400 && next < totalDeg; i++) {
    const u = i / 400;
    if (e(u) * totalDeg >= next) {
      const at = t0 + (u * TUMBLE_MS) / 1000;
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = 1700;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.18, at + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.04);
      o.connect(g).connect(audio.destination);
      o.start(at);
      o.stop(at + 0.05);
      next += 90;
    }
  }
}

export async function setup({ crowd, bossOnFace, off = [], pool = [] }) {
  const layer = document.createElement("div");
  layer.className = "db-layer";
  document.body.appendChild(layer);
  const art = {
    pawn: await pixelPiece(`${crowd}p`),
    knight: await pixelPiece(`${crowd}n`),
    bishop: await pixelPiece(`${crowd}b`),
    rook: await pixelPiece(`${crowd}r`),
    queen: await pixelPiece(`${crowd}q`),
    boss: bossFace(bossOnFace),
  };
  const q = question();
  for (const p of pool) p.face = bossFace(p.kit);
  window.__db = { layer, art, q, crowd, off, pool };
  return true;
}

function el(tag, cls, parent, styleText = "") {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (styleText) e.style.cssText = styleText;
  parent.appendChild(e);
  return e;
}

/** The cube over the board's center: appears, bobs, tumbles, lands on `face`. Returns its parts. */
export function roll(face, { land = false } = {}) {
  const { layer, art, q, off } = window.__db;
  const b = board();
  const s = b.width / 8;
  const size = Math.round(s * 1.7);
  const cx = b.left + b.width / 2;
  const cy = b.top + b.height / 2 - s * 0.35;
  const shadow = el("div", "db-shadow", layer, `left:${cx - size * 0.6}px;top:${b.top + b.height / 2 + size * 0.55}px;width:${size * 1.2}px;height:${size * 0.32}px;--c:${size}px`);
  const burst = el("div", "db-burst", layer, `left:${cx - size * 1.1}px;top:${cy - size * 1.1}px;width:${size * 2.2}px;height:${size * 2.2}px`);
  const stage = el("div", "db-stage", layer, `left:${cx - size / 2}px;top:${cy - size / 2}px;width:${size}px;height:${size}px;--c:${size}px`);
  const bob = el("div", "db-bob", stage);
  const tilt = el("div", "db-tilt", bob);
  const cube = el("div", "db-cube", tilt);
  const faces = {};
  for (const f of FACES) {
    const d = el("div", `db-face${off.includes(f.id) ? " off" : ""}`, cube, `transform:${f.at} translateZ(${size / 2}px)`);
    el("img", "q", d).src = q;
    el("img", "ic", d).src = art[f.id];
    el("div", "glow", d);
    faces[f.id] = d;
  }
  const ribbon = el("div", "db-ribbon", layer, `left:${cx}px;top:${cy + size * 0.95}px;--rf:${Math.max(14, Math.round(s * 0.36))}px`);
  const target = FACES.find((f) => f.id === face).show;
  const turnsX = 720, turnsY = 1080;
  const endX = target[0] + turnsX, endY = target[1] + turnsY;
  // Appear: a pop from nothing (transform only).
  stage.animate([{ transform: "scale(0)" }, { transform: "scale(1.12)", offset: 0.7 }, { transform: "scale(1)" }], { duration: land ? 0 : 320, easing: "ease-out", fill: "both" });
  const tumble = cube.animate([{ transform: "rotateX(0deg) rotateY(0deg)" }, { transform: `rotateX(${endX}deg) rotateY(${endY}deg)` }], {
    duration: TUMBLE_MS,
    delay: land ? 0 : 350,
    easing: `cubic-bezier(${EASE.join(",")})`,
    fill: "both",
  });
  const parts = { stage, cube, faces, ribbon, burst, shadow, size, cx, cy, s, tumble };
  if (!land) ticks(Math.abs(endY));
  // As it slows, the ?s give way to the faces.
  const reveal = () => cube.classList.add("shown");
  const landed = () => {
    stage.animate([{ transform: "scale(1)" }, { transform: "scale(1.1,0.9)" }, { transform: "scale(1)" }], { duration: 220, easing: "ease-out" });
    faces[face].classList.add("lit");
    burst.classList.add("go");
    ribbon.textContent = { pawn: "Pawn!", boss: "Boss move!", knight: "Knight!", bishop: "Bishop!", rook: "Rook!", queen: "Queen!" }[face];
    ribbon.classList.add("on");
  };
  if (land) {
    tumble.finish();
    reveal();
    landed();
    return parts;
  }
  setTimeout(reveal, 350 + TUMBLE_MS * 0.72);
  setTimeout(landed, 350 + TUMBLE_MS);
  return parts;
}

/** A piece drops from the cube onto `sq` (the item landing's fall: 450 ms, then a thump). */
export function drop(parts, kind, sq, line) {
  const { layer, crowd } = window.__db;
  const box = squareBox(sq, crowd);
  const mark = el("div", "db-mark", layer, `left:${box.x}px;top:${box.y}px;width:${box.s}px;height:${box.s}px`);
  mark.style.opacity = "1";
  // The cube shrinks away as the piece leaves it.
  parts.stage.animate([{ transform: "scale(1)", opacity: 1 }, { transform: "scale(0.2)", opacity: 0 }], { duration: 380, easing: "ease-in", fill: "forwards" });
  parts.shadow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, fill: "forwards" });
  parts.ribbon.classList.remove("on");
  const img = el("img", "db-drop", layer, `left:${box.x}px;top:${box.y}px;width:${box.s}px;height:${box.s}px`);
  img.src = `/src/board/pieces/hunchess/${crowd}${kind}.svg`;
  const fromX = parts.cx - box.x - box.s / 2;
  const fromY = parts.cy - box.y - box.s / 2;
  img.animate(
    [
      { transform: `translate(${fromX}px,${fromY}px) scale(.6)`, opacity: 0 },
      { transform: `translate(${fromX * 0.5}px,${Math.min(fromY, 0) - box.s * 1.4}px) scale(1.05)`, opacity: 1, offset: 0.45 },
      { transform: "translate(0,0) scale(1.08,.9)", opacity: 1, offset: 0.9 },
      { transform: "translate(0,0) scale(1)", opacity: 1 },
    ],
    { duration: 650, delay: 250, easing: "ease-in", fill: "forwards" },
  );
  setTimeout(() => say(line), 1300);
}

/** The boss move: the reel in the middle of the screen, every move in the pool in a fast shuffle, stopping on `pick`. */
export function reel(parts, pickId, effect) {
  const { layer, pool } = window.__db;
  parts.stage.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
  parts.shadow.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: "forwards" });
  parts.ribbon.classList.remove("on");
  const vw = innerWidth;
  const width = Math.min(vw - 24, 560);
  const cw = Math.round(Math.min(96, (width - 24) / 4.2));
  const ch = Math.round(cw * 1.1);
  const gap = 6;
  const box = el("div", "db-reel", layer, `width:${width}px;--cw:${cw}px;--ch:${ch}px;--gap:${gap}px`);
  el("h3", "", box).textContent = "Boss move";
  const win = el("div", "db-win", box);
  const strip = el("div", "db-strip", win);
  const TIER = { weak: ["Weak", "#9fd3a2"], decent: ["Decent", "#8fc3f0"], strong: ["Strong", "#f0b36a"], ult: ["Ultimate", "#ff7b7b"] };
  const turns = 2;
  const cards = [];
  for (let t = 0; t <= turns; t++)
    for (const p of pool) {
      const c = el("div", "db-card", strip);
      el("img", "", c).src = p.face;
      el("b", "", c).textContent = p.name;
      const tag = el("i", "", c);
      tag.textContent = TIER[p.tier][0];
      tag.style.background = TIER[p.tier][1];
      cards.push({ c, p });
    }
  el("div", "db-notch", win);
  const sayEl = el("div", "db-say", box);
  sayEl.textContent = effect.words;
  requestAnimationFrame(() => box.classList.add("on"));
  const idx = pool.findIndex((p) => p.id === pickId);
  const stopAt = turns * pool.length + idx;
  const winW = width - 24;
  const x = (i) => -(i * (cw + gap)) + winW / 2 - cw / 2;
  // The Carrot Patch's spin, sped up: an ease-out cubic over 2.6 s (carrot-race.ts reelAt).
  strip.animate([{ transform: `translateX(${x(0)}px)` }, { transform: `translateX(${x(stopAt)}px)` }], { duration: 2600, delay: 250, easing: "cubic-bezier(.33,1,.68,1)", fill: "both" });
  setTimeout(() => {
    cards[stopAt].c.classList.add("win");
    sayEl.classList.add("on");
  }, 2900);
  setTimeout(() => {
    box.classList.remove("on");
    effect.show?.();
  }, 4300);
  setTimeout(() => say(effect.line), 4700);
}

/** The ice on his piece's square (the Freeze's look, drawn as a block over the square). */
export function ice(sq) {
  const { layer, crowd } = window.__db;
  const b = squareBox(sq, crowd);
  const d = el("div", "db-ice", layer, `left:${b.x + 2}px;top:${b.y + 2}px;width:${b.s - 4}px;height:${b.s - 4}px`);
  requestAnimationFrame(() => d.classList.add("on"));
}

/** One reaction bubble from the boss (the shared lines' category for the result). */
export function say(text) {
  if (!text) return;
  const { layer } = window.__db;
  // His figure: the biggest drawing inside a boss's box, off the board (a phone's is in his bar, a computer's beside the board).
  const figs = [...document.querySelectorAll("canvas, img")]
    .filter((e) => e.closest('[class*="boss"]') && !e.closest('.hb-board, .db-layer, [class*="gk-"], [class*="dock"], [class*="king"]'))
    .map((e) => e.getBoundingClientRect())
    .filter((r) => r.width > 20)
    .sort((a, b) => b.width * b.height - a.width * a.height);
  const b = board();
  let left = b.left + b.width / 2 - 110;
  let top = b.top + 8;
  const r = figs[0];
  if (r) {
    const right = r.right + 230 < innerWidth;
    left = right ? r.right - Math.min(20, r.width * 0.15) : Math.max(8, r.left + r.width / 2 - 110);
    top = right ? r.top + Math.min(r.height * 0.1, 30) : Math.max(8, r.top - 50);
  }
  const d = el("div", "db-bubble", layer, `left:${left}px;top:${top}px`);
  d.textContent = text;
  requestAnimationFrame(() => d.classList.add("on"));
}

/** The God King's menu, his commands then a line and "Your items" (added into the real menu as it opens). */
export function menuItems({ live = true, note } = {}) {
  const m = document.querySelector(".gk-command");
  if (!m || m.querySelector(".db-sep")) return !!m;
  el("div", "db-sep", m);
  el("div", "db-head", m).textContent = "Your items";
  const row = el("button", `gk-command-item db-roll`, m);
  row.type = "button";
  row.disabled = !live;
  const label = el("span", "gk-command-label", row);
  const mini = el("span", "db-mini", label);
  mini.textContent = "?";
  label.append("Roll");
  el("span", "gk-command-note", row).textContent = note ?? (live ? "Dice Block. Doesn't use your turn." : "Dice Block. Wait for your turn.");
  const pawn = el("button", "gk-command-item", m);
  pawn.type = "button";
  pawn.disabled = true;
  el("span", "gk-command-label", pawn).textContent = "Extra Pawn";
  el("span", "gk-command-note", pawn).textContent = "Lands by itself when you're down a pawn.";
  return true;
}

/** The Roll row pressed: the cursor on it, then the menu closes (the mockup closes it by hiding it). */
export function pressRoll() {
  const m = document.querySelector(".gk-command");
  const r = m?.querySelector(".db-roll");
  m?.querySelectorAll(".gk-command-item").forEach((x) => x.classList.remove("at"));
  r?.classList.add("at");
}
export function closeMenu() {
  const m = document.querySelector(".gk-command");
  if (m) m.style.visibility = "hidden";
}

/** Frame times while something plays: every rAF gap for `ms`, and the long tasks. */
export function frames(ms) {
  return new Promise((res) => {
    const gaps = [];
    const longs = [];
    let obs = null;
    try {
      obs = new PerformanceObserver((l) => l.getEntries().forEach((e) => longs.push(Math.round(e.duration))));
      obs.observe({ type: "longtask", buffered: false });
    } catch {}
    let last = performance.now();
    const t0 = last;
    const tick = (now) => {
      gaps.push(now - last);
      last = now;
      if (now - t0 < ms) requestAnimationFrame(tick);
      else {
        obs?.disconnect();
        res({ gaps, longs });
      }
    };
    requestAnimationFrame(tick);
  });
}
