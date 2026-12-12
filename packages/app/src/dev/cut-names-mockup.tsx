import { render } from "preact";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import "../board/pieces.css";
import "../styles.css";
import { GavelPiece } from "../components/Gavel.tsx";
import { Avatar } from "../components/Items.tsx";
import { pawnLook } from "../looks.ts";
import { gameBus, play, unlockAudio } from "../sound.ts";

/**
 * Dev only: a mockup of the 50 v 50 cut's names (Eric, Dec 12), `/cut-names-mockup.html` on `npm run dev`. Fake players, real speed.
 * The banner, the gavel and the pawn grid are today's cut screen (Crowd.tsx `CrowdCut`); what's new is under "You're through":
 *   1. the gavel taps once (today's slam, at 1.5 s);
 *   2. the pawns going out fade one by one, each with the move click, and as each fades its name drops onto a pile: small slabs with
 *      a little depth, laid like bricks, in a box whose size is fixed for the screen (nothing under or around it moves);
 *   3. once every name is on the pile, the gavel taps again;
 *   4. one angled slash: every slab is cut along the same angle at once, its text turns red, the screen pulses red once (a damage
 *      pulse) and the stack shakes; the upper-left half of each falls away to the left, the lower-right half to the right, fading;
 *   5. "You're through" (or "You're out") stays until the break ends.
 * `?case=1|10|32` the cut's size (32, the biggest the game makes: 50 to 34 a side); the 10 has your name in it (you're out).
 * `?at=<ms>` freezes the sequence at that moment (stills); `?auto=1` plays without the tap; `?theme=light`.
 */
const q = new URLSearchParams(location.search);
const CASE = Number(q.get("case") ?? 32);
const AT = q.get("at") === null ? null : Number(q.get("at"));
document.documentElement.dataset.theme = q.get("theme") === "light" ? "light" : "dark";

/** The timing (ms from the cut screen opening). Would be settings (`CUT_NAMES` in settings.ts) in the real build. */
export const CUT_NAMES = {
  /** Today's slam (Crowd.tsx GAVEL_AT). */
  firstTap: 1500,
  /** The first pawn fades and its name drops this long after the screen opens. */
  dropsFrom: 1800,
  /** The step between two names, at most; a big cut shares `dropsWithin` between its names, so 32 names take 2.4 s. */
  stepMax: 180,
  dropsWithin: 2400,
  /** One name's drop onto the pile, and when in it the slab lands (the click). */
  dropMs: 320,
  landAt: 0.7,
  /** The second tap, after the last name lands; the slash, after that tap. */
  retapAfter: 350,
  slashAfter: 300,
  /** The halves falling away. */
  fallMs: 900,
  /** The gavel's sound leads its strike (Crowd.tsx: GAVEL_AT - 120). */
  soundLead: 120,
  /** The break: `stageBreakSeconds` (10 in 50 v 50). */
  breakMs: 10_000,
};

export function cutTimeline(n: number) {
  const c = CUT_NAMES;
  const step = n > 1 ? Math.min(c.stepMax, c.dropsWithin / (n - 1)) : 0;
  const drop = (i: number) => Math.round(c.dropsFrom + i * step);
  const landed = drop(Math.max(0, n - 1)) + c.dropMs;
  const tap2 = landed + c.retapAfter;
  const slash = tap2 + c.slashAfter;
  return { step, drop, tap2, slash, end: slash + c.fallMs };
}

// ---- Fake players (invented handles, nobody real) ----
const WORDS = [
  "SwiftRook", "QuietPawn42", "FianchettoFan", "EnPassantPro", "LuckyKnight7", "TempoThief", "ForkMaster", "GambitGoblin",
  "SilentBishop", "CastleCrasher", "BlitzBadger", "PinnedPiece", "RookLift", "DoubledPawns", "KingWalker", "MateIn3",
  "BackRankBlues", "HangingQueen", "OutpostOwl", "PawnStorm88", "QueenSacrificeEnjoyer", "ZugzwangZebra", "OpenFile", "TrebleCheck",
  "BishopPair", "SmotheredMate", "KnightRider9", "DarkSquares", "LightSquares", "PassedPawn", "SkewerSkunk", "DiscoveredCheck",
  "StalemateSam", "CheckmateCat", "PromotionPal", "TacticalToad", "EndgameEel", "OppositionOtter", "TriangulateTom", "HypermodernHen",
];
type P = { id: string; name: string; team: "w" | "b"; isYou: boolean; gone: boolean; cut: boolean; order: number };

function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

/** 100 players, 50 a side, the case's earlier cuts gone, `n` cut now (half from each side), your name in the 10. */
function players(n: number): { seats: P[]; cut: P[]; header: string; msg: string; youOut: boolean } {
  const r = rng(n * 7919 + 3);
  const all: P[] = [];
  for (const team of ["w", "b"] as const)
    for (let i = 0; i < 50; i++) all.push({ id: `${team}${String(i).padStart(2, "0")}`, name: "", team, isYou: false, gone: false, cut: false, order: -1 });
  const you = all[7]!;
  you.isYou = true;
  // Still in before this cut, a side: 50 (the first cut), 15 (the 10's cut, to 10 v 10), 5 and 6 (a 1-out cut, ties going through).
  const before = n === 32 ? [50, 50] : n === 10 ? [15, 15] : [5, 6];
  const outNow = n === 32 ? [16, 16] : n === 10 ? [5, 5] : [1, 0];
  const pick = (list: P[], k: number) => {
    const pool = [...list];
    const out: P[] = [];
    while (out.length < k && pool.length) out.push(pool.splice(Math.floor(r() * pool.length), 1)[0]!);
    return out;
  };
  const cut: P[][] = [];
  (["w", "b"] as const).forEach((team, s) => {
    const side = all.filter((p) => p.team === team);
    // You stay in, except in the 10's cut, where you go out.
    const others = side.filter((p) => !p.isYou);
    const still = team === "w" ? [you, ...pick(others, before[s]! - 1)] : pick(others, before[s]!);
    for (const p of side) p.gone = !still.includes(p);
    const going = n === 10 && team === "w" ? [you, ...pick(still.filter((p) => !p.isYou), outNow[s]! - 1)] : pick(still.filter((p) => !p.isYou), outNow[s]!);
    for (const p of going) p.cut = true;
    // (In seat order, so the fades sweep the grid.)
    cut.push(going.sort((a, b) => (a.id < b.id ? -1 : 1)));
  });
  // The names drop in turn, a side each; yours 4th in the 10's.
  const order: P[] = [];
  for (let i = 0; i < Math.max(cut[0]!.length, cut[1]!.length); i++) order.push(...[cut[0]![i], cut[1]![i]].filter((p): p is P => !!p));
  if (n === 10) {
    order.splice(order.indexOf(you), 1);
    order.splice(3, 0, you);
  }
  // (Every name on the pile its own: the ones going out are named first.)
  let w = Math.floor(r() * WORDS.length);
  for (const p of [...order, ...all.filter((p) => !order.includes(p))]) p.name = p.isYou ? "You" : WORDS[w++ % WORDS.length]!;
  // The long handle in every case, to see it shortened.
  const long = order.find((p) => !p.isYou && p.team === "b") ?? order.find((p) => !p.isYou);
  if (long) long.name = "QueenSacrificeEnjoyer";
  order.forEach((p, i) => (p.order = i));
  // Seats as the game's: rows of ten, five of White's then five of Black's.
  const W = all.filter((p) => p.team === "w");
  const B = all.filter((p) => p.team === "b");
  const seats: P[] = [];
  for (let row = 0; row < 10; row++) seats.push(...W.slice(row * 5, row * 5 + 5), ...B.slice(row * 5, row * 5 + 5));
  const header = `${n} out · ${n === 32 ? "34 v 34" : n === 10 ? "10 v 10" : "4 v 4"} next`;
  const youOut = n === 10;
  const msg = youOut ? "You're out, in 24th place." : `You're through to the ${n === 32 ? "34 v 34" : n === 10 ? "10 v 10" : "4 v 4"}.`;
  return { seats, cut: order, header, msg, youOut };
}

// ---- The pile ----
const TILE_H = 21;
const GAP = 4;
/**
 * Where each name lies on the pile, in a box w × h: rows from the bottom, laid like bricks (a full row, then one less, set half a slab
 * in), the last row centered; slabs as wide as fits (84 to 112 px) at as few a row as the box allows. A box too short for the names
 * even at the narrowest slab (60 px) overlaps the rows (each covers the top edge of the one below: a pile seen from the front).
 */
function pile(n: number, boxW: number, boxH: number) {
  const w = Math.min(boxW, 520);
  const width = (cols: number) => Math.min(112, (w - GAP * (cols - 1)) / cols);
  const rowsFor = (cols: number) => {
    let rows = 0;
    for (let left = n; left > 0; rows++) left -= rows % 2 ? cols - 1 : cols;
    return rows;
  };
  const rise = TILE_H + 2;
  const fits = (cols: number) => (rowsFor(cols) - 1) * rise + TILE_H <= boxH;
  let cols = 2;
  while (width(cols + 1) >= 84) cols++;
  while (!fits(cols) && width(cols + 1) >= 60) cols++;
  const rows = rowsFor(cols);
  const step = fits(cols) ? rise : Math.max(10, (boxH - TILE_H) / Math.max(1, rows - 1));
  const tw = width(cols);
  const spots: { x: number; y: number; rot: number }[] = [];
  let i = 0;
  for (let row = 0; i < n; row++) {
    const inRow = Math.min(row % 2 ? cols - 1 : cols, n - i);
    for (let k = 0; k < inRow; k++, i++) {
      // A little untidiness: up to 1.5° and 2 px, the same every time.
      const h = (i * 2654435761) >>> 0;
      spots.push({ x: boxW / 2 + (k - (inRow - 1) / 2) * (tw + GAP) - tw / 2 + ((h % 5) - 2), y: boxH - TILE_H - row * step, rot: (((h >>> 4) % 7) - 3) * 0.5 });
    }
  }
  // The cut's angle: each slab is cut from 85% down its left edge to 15% down its right.
  const angle = (-Math.atan2(0.7 * TILE_H, tw) * 180) / Math.PI;
  // The big stroke: corner to corner across the pile itself (at least as steep as the slabs' cut), a little past each end.
  const x0 = Math.min(...spots.map((s) => s.x));
  const x1 = Math.max(...spots.map((s) => s.x)) + tw;
  const y0 = Math.min(...spots.map((s) => s.y));
  const y1 = Math.max(...spots.map((s) => s.y)) + TILE_H;
  const streak = {
    cx: (x0 + x1) / 2,
    cy: (y0 + y1) / 2,
    len: Math.hypot(x1 - x0, y1 - y0) * 1.08,
    angle: Math.min(angle, (-Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI),
  };
  return { tw, spots, angle, streak, overlap: step < rise };
}

function Stack({ cut, tl }: { cut: P[]; tl: ReturnType<typeof cutTimeline> }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => setSize({ w: el.clientWidth, h: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const p = size && pile(cut.length, size.w, size.h);
  return (
    <div class="cn-stack" ref={box} aria-label="Going out">
      {p &&
        cut.map((pl, i) => {
          const s = p.spots[i]!;
          const face = (cls: string) => (
            <div class={`cn-tile ${cls}${pl.isYou ? " you" : ""}`}>
              <i class={`cn-dot ${pl.team}`} />
              <span>{pl.name}</span>
            </div>
          );
          return (
            <div
              key={pl.id}
              class="cn-slab"
              style={`left:${s.x}px;top:${s.y}px;width:${p.tw}px;rotate:${s.rot}deg;--drop:${tl.drop(i)}ms;--cut:${p.angle}deg;z-index:${i + 1}`}
            >
              {face("whole")}
              {face("half a")}
              {face("half b")}
            </div>
          );
        })}
      {p && <div class="cn-streak" style={`left:${p.streak.cx - p.streak.len / 2}px;top:${p.streak.cy}px;width:${p.streak.len}px;rotate:${p.streak.angle}deg`} />}
    </div>
  );
}

function Cut({ n, at, onDone }: { n: number; at: number | null; onDone?: () => void }) {
  const data = useMemo(() => players(n), [n]);
  const tl = useMemo(() => cutTimeline(n), [n]);
  const [start] = useState(() => {
    // (When the cut screen opened, on the wall clock: the videos line their sound up by it.)
    (window as unknown as { __cutStart: number }).__cutStart = Date.now();
    return performance.now();
  });
  const [now, setNow] = useState(() => performance.now());
  const t = at ?? now - start;
  useEffect(() => {
    if (at !== null) return;
    let raf = 0;
    const tick = () => {
      setNow(performance.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const c = CUT_NAMES;
    const timers = [
      setTimeout(() => play("gavel"), c.firstTap - c.soundLead),
      ...data.cut.map((_, i) => setTimeout(() => play("move"), tl.drop(i) + c.dropMs * c.landAt)),
      setTimeout(() => play("gavel"), tl.tap2 - c.soundLead),
      setTimeout(() => play("gkSlash"), tl.slash - 60),
      setTimeout(() => onDone?.(), c.breakMs),
    ];
    return () => {
      cancelAnimationFrame(raf);
      timers.forEach(clearTimeout);
    };
  }, []);
  const slammed = t >= CUT_NAMES.firstTap;
  // The second tap: the gavel lifts again (260 ms) and strikes as the first did.
  const retap = t >= tl.tap2 - 260;
  const order = new Map(data.cut.map((p) => [p.id, p.order]));
  const left = Math.max(0, Math.ceil((CUT_NAMES.breakMs - t) / 1000));
  return (
    <div
      class={`screen crowd-cut judge cn-run${slammed ? " slammed" : ""}${retap ? " cn-retap" : ""}${at !== null ? " frozen" : ""}`}
      style={`--at:${at ?? 0}ms;--slash:${tl.slash}ms`}
    >
      <div class="cut-head">
        <span class="cut-badge">CUT</span>
        <span>{data.header}</span>
      </div>
      <div class="judge-stage">
        <GavelPiece slam={slammed} />
      </div>
      <div class="pawn-grid" role="img" aria-label={data.header}>
        {data.seats.map((p) => {
          const o = order.get(p.id);
          const state = o !== undefined ? " doomed cn-going" : p.gone ? " gone" : "";
          return (
            <span key={p.id} class={`grid-pawn${state}${p.isYou ? " you" : ""}`} style={o !== undefined ? `--d:${tl.drop(o)}ms` : ""} title={p.name}>
              <Avatar look={pawnLook({ id: p.id, isYou: p.isYou, isBot: !p.isYou, name: p.name }).look} side={p.team} />
            </span>
          );
        })}
      </div>
      {/* (The verdict's line is there from the first frame, empty until the tap: nothing under it moves.) */}
      <p class={`cn-verdict ${data.youOut ? "out-msg" : "safe-msg"}`} style={slammed ? "" : "visibility:hidden"}>
        {data.msg}
      </p>
      <Stack cut={data.cut} tl={tl} />
      <p class="muted small cut-timer">Next round in {left}…</p>
      <div class="cn-pulse" />
    </div>
  );
}

function App() {
  const [run, setRun] = useState<number | null>(AT !== null || q.get("auto") === "1" ? 1 : null);
  const go = () => {
    unlockAudio();
    setRun((r) => (r ?? 0) + 1);
  };
  if (run === null)
    return (
      <div class="screen center cn-start" onClick={go}>
        <h1>The cut's names</h1>
        <p class="muted">A mockup at real speed, with sound. Tap to play.</p>
        <p class="cn-cases">
          {[1, 10, 32].map((c) => (
            <a key={c} href={`?case=${c}`} class={c === CASE ? "on" : ""} onClick={(e) => e.stopPropagation()}>
              {c} out
            </a>
          ))}
        </p>
        <button type="button" class="btn btn-primary cn-play">
          Play the cut
        </button>
      </div>
    );
  return (
    <div style="display:contents" onClick={() => AT === null && go()}>
      <Cut key={run} n={CASE} at={AT} />
    </div>
  );
}

// For the videos: the game's sound bus, to record what the page plays (scripts' cut-names-video.mjs).
(window as unknown as { __cnAudio: unknown }).__cnAudio = { gameBus, unlockAudio };

const style = document.createElement("style");
style.textContent = `
.cn-start { gap: 18px; }
.cn-start h1 { margin: 0; font-size: 26px; }
.cn-cases { display: flex; gap: 10px; justify-content: center; }
.cn-cases a { padding: 8px 14px; border-radius: 10px; background: var(--surface); text-decoration: none; font-weight: 700; }
.cn-cases a.on { background: var(--accent); color: var(--accent-text); }
.cn-play { align-self: center; width: auto; padding: 12px 28px; }

/* The cut screen, as the game's, held to the window (nothing scrolls). */
.crowd-cut.cn-run { height: var(--app-h); min-height: 0; overflow: hidden; position: relative; }
.cn-verdict { margin: 0; flex: none; }
.cn-run .cut-timer { margin: 0; flex: none; }

/* The pawns going out: each pulses red until its turn, then fades as today's cut-now does, one at a time. */
.cn-run .grid-pawn.cn-going {
  animation: doomed 0.5s ease-in-out infinite alternate, cn-pawn-out 420ms ease-out calc(var(--d) - var(--at)) forwards;
}
@keyframes cn-pawn-out {
  0% { opacity: 1; filter: drop-shadow(0 0 6px #ef4444) brightness(1.3); transform: scale(1.08); }
  100% { opacity: 0.18; filter: grayscale(1); transform: translateY(3px) scale(0.92); }
}

/* The gavel's second tap: it lifts again, then strikes as the first did (gavel-slam's curve). */
.cn-retap .gavel-piece.slam .gavel-swing { animation: cn-retap 640ms both; }
@keyframes cn-retap {
  0% { transform: rotate(0deg); animation-timing-function: ease-out; }
  40% { transform: rotate(-38deg); animation-timing-function: cubic-bezier(0.6, 0, 1, 1); }
  73% { transform: rotate(14deg); }
  85% { transform: rotate(8deg); }
  100% { transform: rotate(0deg); }
}

/* The pile's room: what the screen has left, up to 220 px (on a tall screen the pile stays under the verdict), fixed from the first
   frame; the names never push anything. */
.cn-stack {
  position: relative;
  flex: 1 1 0;
  min-height: 0;
  max-height: 220px;
  width: 100%;
  animation: judge-shake 260ms ease-out calc(var(--slash) - var(--at));
}
.cn-slab {
  position: absolute;
  height: ${TILE_H}px;
  opacity: 0;
  animation: cn-drop ${CUT_NAMES.dropMs}ms calc(var(--drop) - var(--at)) both;
}
@keyframes cn-drop {
  0% { opacity: 0; transform: translateY(-28px) scale(1.06); animation-timing-function: cubic-bezier(0.5, 0, 1, 1); }
  ${CUT_NAMES.landAt * 100}% { opacity: 1; transform: translateY(0) scale(1.03, 0.94); }
  85% { transform: translateY(-2px); }
  100% { opacity: 1; transform: none; }
}
/* A slab: a small block in the game's own surfaces, a lit top edge and a darker foot for its depth, a dot for its side. */
.cn-tile {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 5px 0 5px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, var(--text) 16%, transparent);
  border-bottom: 3px solid color-mix(in srgb, var(--surface) 45%, #000);
  background: linear-gradient(180deg, color-mix(in srgb, var(--surface-2) 88%, #fff), var(--surface));
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
  color: var(--text);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: -0.01em;
  line-height: 1;
}
.cn-tile span { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.cn-tile.you {
  border-color: var(--accent);
  border-bottom-color: color-mix(in srgb, var(--accent) 55%, #000);
  background: linear-gradient(180deg, color-mix(in srgb, var(--accent) 34%, var(--surface-2)), color-mix(in srgb, var(--accent) 16%, var(--surface)));
  font-weight: 900;
}
.cn-dot { flex: none; width: 7px; height: 7px; border-radius: 50%; }
.cn-dot.w { background: #f4f4f4; box-shadow: 0 0 0 1px #000; }
.cn-dot.b { background: #15161a; box-shadow: 0 0 0 1px #9aa2b1; }

/* The slash: the whole slab goes, its two halves (cut along --cut) show, red, and fall away to either side. */
.cn-tile.whole { animation: cn-gone 1ms calc(var(--slash) - var(--at)) forwards; }
@keyframes cn-gone { to { visibility: hidden; } }
.cn-tile.half {
  visibility: hidden;
  color: #ff4d4d;
  border-color: rgba(255, 77, 77, 0.75);
  border-bottom-color: #5a1216;
  background: linear-gradient(180deg, color-mix(in srgb, #ff4d4d 26%, var(--surface-2)), color-mix(in srgb, #ff4d4d 12%, var(--surface)));
}
.cn-tile.half .cn-dot { box-shadow: 0 0 0 1px #ff4d4d; }
.cn-tile.a { clip-path: polygon(0 0, 100% 0, 100% 15%, 0 85%); animation: cn-fall-a ${CUT_NAMES.fallMs}ms calc(var(--slash) - var(--at)) forwards; }
.cn-tile.b { clip-path: polygon(0 85%, 100% 15%, 100% 100%, 0 100%); animation: cn-fall-b ${CUT_NAMES.fallMs}ms calc(var(--slash) - var(--at)) forwards; }
@keyframes cn-fall-a {
  0% { visibility: visible; transform: none; filter: brightness(2.2); }
  14% { transform: translate(-5px, -3px) rotate(-3deg); filter: none; animation-timing-function: cubic-bezier(0.45, 0, 0.9, 0.5); }
  65% { opacity: 1; }
  100% { visibility: visible; opacity: 0; transform: translate(-48px, 70px) rotate(-26deg); }
}
@keyframes cn-fall-b {
  0% { visibility: visible; transform: none; filter: brightness(2.2); }
  14% { transform: translate(5px, 3px) rotate(3deg); filter: none; animation-timing-function: cubic-bezier(0.45, 0, 0.9, 0.5); }
  65% { opacity: 1; }
  100% { visibility: visible; opacity: 0; transform: translate(48px, 80px) rotate(22deg); }
}
/* The cut's line on each slab, a flash along it as the slash passes. */
.cn-slab::after {
  content: "";
  position: absolute;
  left: -6%;
  right: -6%;
  top: 50%;
  height: 2px;
  margin-top: -1px;
  rotate: var(--cut);
  background: #fff;
  box-shadow: 0 0 6px 1px #ff3b3b;
  opacity: 0;
  animation: cn-line 260ms ease-out calc(var(--slash) - 40ms - var(--at)) forwards;
}
@keyframes cn-line {
  0% { opacity: 1; clip-path: inset(0 100% 0 0); }
  40% { opacity: 1; clip-path: inset(0 0 0 0); }
  100% { opacity: 0; clip-path: inset(0 0 0 0); }
}
/* The one big stroke across the whole pile (the boss level's lv-slash, larger). */
.cn-streak {
  position: absolute;
  height: 4px;
  margin-top: -2px;
  z-index: 200;
  pointer-events: none;
  border-radius: 2px;
  background: linear-gradient(90deg, transparent, #fff 18%, #fff 82%, transparent);
  box-shadow: 0 0 12px 3px rgba(255, 45, 45, 0.85), 0 0 3px #fff;
  opacity: 0;
  animation: cn-streak 300ms ease-out calc(var(--slash) - 80ms - var(--at)) forwards;
}
@keyframes cn-streak {
  0% { opacity: 1; clip-path: inset(0 100% 0 0); }
  45% { opacity: 1; clip-path: inset(0 0 0 0); }
  100% { opacity: 0; clip-path: inset(0 0 0 100%); }
}
/* The damage pulse: once, red from the screen's edges. */
.cn-pulse {
  position: fixed;
  inset: 0;
  z-index: 300;
  pointer-events: none;
  opacity: 0;
  box-shadow: inset 0 0 64px 6px rgba(255, 30, 30, 0.55);
  animation: cn-pulse 560ms ease-out calc(var(--slash) - var(--at)) forwards;
}
@keyframes cn-pulse {
  0% { opacity: 0; }
  16% { opacity: 1; }
  100% { opacity: 0; }
}

/* A still (?at=): every animation held at that moment; the gavel at rest. */
.frozen *, .frozen *::after { animation-play-state: paused !important; }
.frozen .gavel-piece, .frozen .gavel-swing { animation: none !important; }
@media (prefers-reduced-motion: reduce) {
  .cn-slab, .cn-tile.a, .cn-tile.b, .cn-stack, .cn-pulse, .cn-streak, .cn-slab::after { animation-duration: 1ms !important; }
}
`;
document.head.append(style);
render(<App />, document.getElementById("app")!);
