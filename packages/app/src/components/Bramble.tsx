import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import type { JSX } from "preact";
import { BRAMBLE_BEATS, bannerLeadMs, honeyBobs, honeyDueAt, legalMoves, pieceAt, sideToMove, withPiece } from "@chessroyale/chess";
import { t as say } from "../i18n/index.ts";
import { dockSay } from "../dock-lines.ts";
import { pieceWord, ultimate } from "../boss-words.ts";
import { drawAhead } from "../characters/drawn.ts";
import { pickLine } from "../characters/boss-beats.ts";
import { ACROSS_CLASS } from "../tablet-across.ts";
import { rejoinedAt } from "../characters/moo-state.ts";
import { bossKit, type BossKit } from "../characters/kits.ts";
import { BLOW_AT } from "../characters/bramble.ts";
import { SIDE_REACH } from "../characters/side-size.ts";
import { PIECE_OFF_AT, THINGS_BACK_AT, huntAt } from "../characters/bramble-hunt.ts";
import { WILD_REACH, type WildPage } from "../characters/bramble-wild.ts";
import { BRAMBLE_THINGS, BRAMBLE_WILD } from "../characters/bramble-circus-wild.ts";
import { HONEY_CELL } from "../characters/effects/bramble.ts";
import { combAnim, netAnim } from "../characters/effects/bramble-trap.ts";
import { EFFECTS } from "../characters/power-art.ts";
import { warmSounds, type SoundName } from "../sound.ts";
import type { BossView } from "../game.ts";
import { gardenNow, realMs } from "../garden-clock.ts";
import { CRITICAL, NORMAL, bossVoice } from "../speech.tsx";
import { reducedMotion } from "../crate-open/CrateOpenStage.tsx";
import {
  BLOW_WAIT_MS, BORN_MS, FLY_MS, HONEY_ON, HONEY_PIECE, HUNT, LEAVE_AT, TORN_MS,
  bubbleNow, combShown, firstSeen, honeyFill, noteBramble, resetBramble, type BrambleShow, type BubbleShow, type HoneyEnd,
} from "../bramble-show.ts";
import { BoardEffects, BossEffect, SpriteAnim, artSteps, sliceEachFrame, prewarmSprite, type BoardItem } from "./BossEffect.tsx";
import { drawnMirrored, figureBusy, figurePoint, playInPlace, stopInPlace } from "./BossCharacter.tsx";
import { InPlace, PIECE_WORD, onComputer, type BoardLayerProps, type BossUi, type Moment, type MomentProps, type MomentUi, type ShownProps } from "./PowerParts.tsx";
import { useWake } from "./Tiger.tsx";
import { Timed } from "./Timed.tsx";

/**
 * Bramble's, the honey bear's, powers on screen (his rules: packages/chess/src/bosses/bramble.ts; docs/decisions/2026-12-27-bramble-wired.md),
 * from the shared state and the battle's clock (bramble-show.ts), so everyone online sees the same:
 * - **The bubble** (BrambleLayer): due on the battle's clock, he dips and blows it where he stands; it bobs beside him, under his name.
 *   As your turn begins it floats over the board and pops, or lands and his piece is there (components/Board.tsx honeyFen). It holds
 *   nothing up, and one that will pop flies as one that will land.
 * - **The honeycomb** (`comb`, while he thinks, his move about to show): HONEYCOMB!, his sweep where he stands, and the cells spreading
 *   (CombLayer: under the pieces and every mark on the squares). Your king's cell is wiped; it dries as its turns run out, or early.
 * - **The catch** (`combSeal`, `combEat`, while he thinks): the comb rushes in on your piece, he puts his jar down and goes wild
 *   (bramble-wild.ts), eats it and comes back as himself; then his move. The board keeps the piece until his jaws take it (shownBoard).
 *   One he can't eat yet stays drawn in its honey, and is freed when he lets go.
 */

const B = BRAMBLE_BEATS;
type Orientation = "white" | "black";
type Point = { x: number; y: number };
const r4 = (v: number) => String(Math.round(v * 1e4) / 1e4);

/** His words for you: the dock's through a moment without a banner of its own, whole in the dock at 320 px (it has 105: these take 88, and 101 for a knight). */
export const BRAMBLE_WORDS = {
  get stuck() {
    return dockSay("boss.stuckInHoney");
  },
  ate: (piece: string | undefined) => dockSay("boss.heAte", { piece: pieceWord(piece) }),
};

/** A square's column and row on screen (0 at the top left). */
const cellOf = (square: string, o: Orientation) => {
  const [f, r] = [square.charCodeAt(0) - 97, Number(square[1]) - 1];
  return { col: o === "white" ? f : 7 - f, row: o === "white" ? 7 - r : r };
};

/** His cues gone wild and his things' (bramble-sounds.ts BRAMBLE_WILD_CUES, by name). */
const WILD_SOUNDS: Record<string, SoundName> = {
  wild: "brambleWild", slam: "brambleThud", roar: "brambleRoar", gallop: "brambleGallop", crunch: "brambleCrunch", thrash: "brambleGrowl",
  calm: "brambleHuff", sit: "brambleStep", lick: "brambleLick", take: "brambleSlosh", put: "brambleSlosh",
};

// ---------------- Where he stands ----------------

/** His figure's canvas as he's drawn now: in a phone's bar, beside a computer's board, or in his part of a shared floor. */
function figureOf(name: string): HTMLElement | null {
  const all = [".boss-bar .boss-char.place-bar .boss-char-sprite", ".boss-char.place-side .boss-char-sprite", `[data-boss="${name}"] .tw-fig`];
  for (const q of all) for (const el of document.querySelectorAll<HTMLElement>(q)) if (el.getBoundingClientRect().width > 0) return el;
  return null;
}
/** The words he and his bubble stay under on a phone (page px): his name, level, meter and status. */
function wordsBottom(): number {
  const bar = document.querySelector(".boss-bar");
  if (!bar) return 0;
  const words = [...bar.querySelectorAll(".boss-name > :not(.boss-passive), .boss-next")].map((e) => e.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
  return Math.max(bar.getBoundingClientRect().top, ...words.map((r) => r.bottom));
}
/** The board's own box (page px) and how many page px a layout px is (a transform on the screen). */
function boardBox(root: HTMLElement | null) {
  const board = root?.closest(".board-wrap")?.querySelector<HTMLElement>(".hb-board");
  const r = board?.getBoundingClientRect();
  return board && r?.width ? { left: r.left, top: r.top, size: r.width, zoom: r.width / (board.offsetWidth || r.width) } : null;
}

// ---------------- The bubble ----------------

/** The bubble's frame (effects/bramble.ts): a square is HONEY_CELL of its pixels, the piece's foot at `foot`, its middle half a square up. */
const FLY = EFFECTS.honeyFly.ch;
const BUBBLE_W = FLY.w / HONEY_CELL / 8;
/** From its middle to its frame's side (squares): its frame, room for its wobble and all, stays off the board. */
const HALF = (FLY.w - FLY.foot[0]) / HONEY_CELL;
const MIDDLE = { x: FLY.foot[0] / FLY.w, y: (FLY.foot[1] - HONEY_CELL / 2) / FLY.h };

/** Where it bobs, and the ring it leaves: each its middle in board units, and its size beside him against a square's. */
interface Beside {
  at: Point;
  ring: Point;
  scale: number;
}
/** The wild bear is at least this many squares long on the board: a tablet's bar is a phone's, its board twice the size (Dec 28). */
const WILD_SQUARES = 3;
const wildScale = (k: number, square: number) => Math.max(k, (square * WILD_SQUARES) / (WILD_REACH.nose + WILD_REACH.rump));
/** The wild bear keeps this far in from the page's sides (px). */
const EDGE = 6;
/** His words on a computer stand a tail's length over his head (speech-place.ts), which is his hat's top as he stands there (SIDE_REACH): that length (px). */
const WORDS_OVER = 16;
/** His longest line's box there (px): three rows, or more where his room is narrower (`--side-room`) than `ROOMY`, or on a sideways tablet, whose letters are larger. */
const wordsTall = (room: number) => (room < ROOMY || document.documentElement.classList.contains(ACROSS_CLASS) ? 104 : 68);
const ROOMY = 120;
/** Where it bobs without his figure on screen: over the board's top left. */
const NOWHERE: Beside = { at: { x: 0.1, y: -0.08 }, ring: { x: 0.1, y: -0.08 }, scale: 0.8 };

/**
 * The bubble's place beside him (board units): off his ring's side, under his name and the words with it on a phone, over the board's edge
 * nowhere; on a computer up over his wand, left of the board, clear of the words he says over his head.
 */
function besideHim(root: HTMLElement | null, kit: BossKit, name: string): Beside | null {
  const board = boardBox(root);
  const fig = figureOf(name);
  if (!board || !fig) return null;
  const k = fig.getBoundingClientRect().width / kit.ch.w;
  const ring = figurePoint(fig, kit.ch, BLOW_AT.x, BLOW_AT.y);
  const size = Math.min(HONEY_CELL * BLOW_AT.scale * k, board.size / 8);
  let at: Point;
  if (onComputer()) {
    const left = (root!.closest(".board-row")?.querySelector(".eval-bar") ?? root!.closest(".board-wrap"))!.getBoundingClientRect().left;
    const feet = figurePoint(fig, kit.ch, kit.ch.foot[0], kit.ch.foot[1]);
    const room = parseFloat(getComputedStyle(fig).getPropertyValue("--side-room")) || 220;
    at = { x: Math.min(ring.x, left - size * HALF), y: Math.max(size, feet.y - SIDE_REACH[kit.ch.id]![1] * k - WORDS_OVER - wordsTall(room) - size * 0.8) };
  } else at = { x: ring.x + size * 0.75, y: Math.max(Math.min(ring.y, board.top - size * 0.72), wordsBottom() + size * 0.55) };
  const units = (p: Point): Point => ({ x: (p.x - board.left) / board.size, y: (p.y - board.top) / board.size });
  return { at: units(at), ring: units(ring), scale: (size * 8) / board.size };
}

/** His dip and blow, his reactions and their lines: each once on this device. */
const acted = new Set<string>();
const once = (id: string): boolean => !acted.has(id) && !!acted.add(id);
const timers = new Map<string, number>();
function later(key: string, at: number, fn: () => void): void {
  clearTimeout(timers.get(key));
  timers.set(key, window.setTimeout(() => (timers.delete(key), fn()), Math.max(0, at - Date.now())));
}
const blowKey = (rec: BrambleShow, n: number) => `bramble:blow:${rec.key}:${n}`;

/** The bubble that's due: he blows it now, or it's just there (the page hidden, or he's been busy too long). Whether it's settled. */
function blow(kit: BossKit, rec: BrambleShow, name: string): boolean {
  const b = rec.bubble!;
  const now = Date.now();
  if (document.visibilityState === "hidden" || now - b.dueAt >= BLOW_WAIT_MS || reducedMotion()) {
    b.at = document.visibilityState === "hidden" ? -Infinity : now;
    return true;
  }
  if (figureBusy(kit.ch, now)) return false;
  playInPlace(blowKey(rec, b.n), ["dip", "blow"], now, undefined, name);
  b.at = now + LEAVE_AT;
  const id = `${rec.key}:blow:${b.n}`;
  if (once(id)) later(id, now + 300, () => bossVoice.say(pickLine(kit, "place", id), `${name}:${id}`, NORMAL));
  return true;
}

/** Its end: a bubble still in his breath goes now; his cheer or his wince as it ends, and his line. */
function actEnd(kit: BossKit, rec: BrambleShow, end: HoneyEnd, boss: BossView): void {
  const id = `${rec.key}:${end.key}`;
  const b = rec.bubble;
  // (The bubble that went, never the next one, which he may be blowing already.)
  if (b && b.n < (boss.powers?.bramble?.sent ?? 0) && b.at !== null && b.at > end.at) {
    b.at = end.at;
    later(`${id}:go`, end.at, () => stopInPlace(blowKey(rec, b.n)));
  }
  if (!once(`${id}:${end.at}`)) return;
  const beat = end.kind === "pop" ? "wince" : "cheer";
  const at = end.at + FLY_MS + (end.kind === "pop" ? 150 : HONEY_ON + 250);
  later(id, at, () => {
    if (!figureBusy(kit.ch)) playInPlace(`bramble:end:${id}`, [kit.anims[beat] ?? beat], Date.now(), undefined, boss.name);
    bossVoice.say(pickLine(kit, beat, id), `${boss.id}:${id}`, NORMAL);
  });
}

function Bubble({ show, home, orientation, id }: { show: BubbleShow; home: Beside; orientation: Orientation; id: string }) {
  const piece = HONEY_PIECE[show.shape];
  const cap = piece[0]!.toUpperCase() + piece.slice(1);
  const box = (middle: Point) => ({ "--x1": r4(middle.x - MIDDLE.x * BUBBLE_W), "--y1": r4(middle.y - MIDDLE.y * BUBBLE_W * (FLY.h / FLY.w)), "--bs": r4(BUBBLE_W) });
  const shift = (from: Point, to: Point) => ({ dx: r4((from.x - to.x) / BUBBLE_W), dy: r4(((from.y - to.y) / BUBBLE_W) * (FLY.w / FLY.h)) });
  const data = { "data-bubble": show.phase, "data-shape": show.shape };
  if (show.phase === "born" || show.phase === "bob") {
    const { dx, dy } = shift(home.ring, home.at);
    const at = show.phase === "born" ? show.since : null;
    return (
      <Timed key={`beside-${id}`} class={`bm-bubble${show.phase === "born" ? " bm-born" : ""}`} at={at} style={{ ...box(home.at), "--dx": dx, "--dy": dy, "--s0": r4(home.scale), ...(at === null ? {} : { animationDuration: `${BORN_MS}ms` }) }} {...data}>
        {show.phase === "born" ? <BossEffect name="honeyBorn" anim={`born${cap}`} since={show.since} id={id} /> : <BossEffect name="honeyFly" anim={`fly${cap}`} since={show.since} id={id} />}
      </Timed>
    );
  }
  const { col, row } = cellOf(show.square!, orientation);
  const middle = { x: (col + 0.5) / 8, y: (row + 0.5) / 8 };
  if (show.phase === "fly") {
    // (Down to the board first, then across it: on a phone never over his name or the words beside it.)
    const { dx, dy } = shift(home.at, middle);
    const over = shift({ x: 0, y: Math.max(home.at.y, 0.07) }, { x: 0, y: middle.y }).dy;
    const timing = { animationDuration: `${FLY_MS}ms` };
    return (
      <Timed key={`fly-${id}`} class="bm-bubble bm-fly" at={show.since} style={{ ...box(middle), "--dx": dx, ...timing }} data-square={show.square!} {...data}>
        <Timed class="bm-fly-in" at={show.since} style={{ "--dy": dy, "--dyo": over, "--s0": r4(home.scale), ...timing }}>
          <BossEffect name="honeyFly" anim={`fly${cap}`} since={show.since} id={id} />
        </Timed>
      </Timed>
    );
  }
  return (
    <span key={`${show.phase}-${id}`} class="bm-bubble" style={box(middle)} data-square={show.square!} {...data}>
      <BossEffect name={show.phase === "land" ? "honeyLand" : "honeyPop"} anim={`${show.phase}${cap}`} since={show.since} id={id} />
    </span>
  );
}

// ---------------- The honey on the board ----------------

/** How long the comb takes to reach its last cell from his corner: each starts a little after the one before it. */
const SPREAD_OVER = 330;

/** The comb under the pieces, the last move's, the selected and the legal moves' marks: one canvas for all its cells. */
function CombLayer({ boss, p, orientation, moments }: BoardLayerProps) {
  const now = Date.now();
  const rec = noteBramble(boss, now, gardenNow(), moments);
  const lay = moments.find((m) => m.kind === "comb") ?? null;
  const still = reducedMotion();
  const spreadAt = lay && now < lay.at + lay.ms ? lay.at + B.comb.spreadAt : null;
  const shown = combShown(p.bramble?.comb?.cells, rec, now, spreadAt).map((c) => ({ ...c, ...cellOf(c.square, orientation) }));
  const on = new Set(shown.filter((c) => c.anim !== "wipe").map((c) => `${c.col},${c.row}`));
  const items: BoardItem[] = [];
  for (const c of shown) {
    const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].reduce((m, [x, y], i) => m | (on.has(`${c.col + x!},${c.row + y!}`) ? 1 << i : 0), 0);
    const hold = combAnim("hold", corners);
    if (still) {
      if (c.anim === "hold" || c.anim === "spread") items.push({ square: c.square, name: "honeyComb", anim: hold, since: 0, quiet: true });
    } else if (c.anim === "hold") items.push({ square: c.square, name: "honeyComb", anim: hold, since: 0, quiet: true });
    else if (c.anim === "spread") {
      const since = c.since + Math.round(((c.col - 1 + c.row - 1) / 10) * SPREAD_OVER);
      if (now >= since) items.push({ square: c.square, name: "honeyComb", anim: combAnim("spread", corners), then: hold, since, quiet: items.length > 0 });
    } else items.push({ square: c.square, name: "honeyComb", anim: combAnim(c.anim, corners), then: undefined, since: c.since });
  }
  const cells = p.bramble?.comb?.cells ?? null;
  usePrewarmCatch(boss, lay ? null : cells, orientation);
  useWake([spreadAt, ...(rec?.gone ?? []).flatMap((g) => [g.at, g.at + 700])]);
  if (!items.length && !cells) return null;
  return <BoardEffects items={items} orientation={orientation} class="bm-comb" />;
}

type Draw = readonly [BossKit["ch"], readonly BossKit["ch"]["anims"][string][]];
/** These animations' parts, then their frames, a slice at a time. Returns a cancel. */
function drawnAhead(list: readonly Draw[], done?: () => void): () => void {
  const steps = list.flatMap(([ch, anims]) => artSteps([{ ...ch, anims: Object.fromEntries(anims.map((a, i) => [String(i), a])) }]));
  let stop = () => {};
  const next = (i: number) => {
    const d = list[i];
    if (d) stop = prewarmSprite(d[0], d[1].flatMap((a) => a.frames), undefined, () => next(i + 1));
    else done?.();
  };
  // (A slice every frame, as the frames themselves: with prewarmAnims' pauses his parts took ten seconds on a slow phone, into the hunt. Dec 29.)
  let i = 0;
  stop = sliceEachFrame(() => {
    const t0 = performance.now();
    while (i < steps.length && performance.now() - t0 < 7) {
      const step = steps[i++]!;
      const more = typeof step === "function" ? step() : null;
      if (more) steps.splice(i, 0, ...more);
    }
    if (i >= steps.length) (stop(), next(0));
  });
  return () => stop();
}

/** The wild bear, what he puts down and the honey round your piece are drawn: once a battle, from your first turn with the comb down. */
let wildDrawn: Promise<void> | null = null;
/** (Nothing stops it: his screen is mounted again at each turn, and a quick move left him to be drawn during the hunt. Dec 28.) */
function drawWild(): Promise<void> {
  warmSounds(Object.values(WILD_SOUNDS));
  if (drawAhead("bramble-wild") || !wildDrawn) {
    const all = (ch: BossKit["ch"]): Draw => [ch, Object.values(ch.anims)];
    wildDrawn = new Promise((done) => drawnAhead([all(BRAMBLE_WILD), all(EFFECTS.honeyLump.ch), all(BRAMBLE_THINGS)], done));
  }
  return wildDrawn;
}

/** The catch drawn while the comb lies there and you think, never as it's laid: him first, then the net for each cell a move of yours can land on. */
function usePrewarmCatch(boss: BossView, cells: readonly string[] | null, orientation: Orientation): void {
  const fen = boss.board.fen;
  const lies = !!cells?.length;
  const key = lies && sideToMove(fen) === boss.crowdSide ? `${fen}|${orientation}` : "";
  useEffect(() => {
    if (!key || reducedMotion()) return;
    const reach = [...new Set(legalMoves(fen).filter((m) => cells!.includes(m.slice(2, 4)) && pieceAt(fen, m.slice(0, 2))?.type !== "k").map((m) => m.slice(2, 4)))];
    const net = EFFECTS.honeyNet.ch;
    const nets = reach.map((sq) => cellOf(sq, orientation)).map(({ col, row }) => net.anims[netAnim(col, row)]!);
    let stop: (() => void) | null = null;
    let off = false;
    void drawWild().then(() => void (off || (stop = drawnAhead([[net, nets]]))));
    return () => {
      off = true;
      stop?.();
    };
  }, [key]);
}

/** The honey round a caught piece, in its frame of 1.5 squares with the square's foot at the frame's (effects/bramble-trap.ts). */
const LUMP = EFFECTS.honeyLump.ch;
const LUMP_W = LUMP.w / 32 / 8;
function lumpOn(square: string, orientation: Orientation, sprite: JSX.Element, key: string) {
  const { col, row } = cellOf(square, orientation);
  return (
    <span key={key} class="bm-bubble bm-lump" data-square={square} style={{ "--x1": r4((col + 0.5) / 8 - LUMP.foot[0] / 32 / 8), "--y1": r4((row + 1) / 8 - LUMP.foot[1] / 32 / 8), "--bs": r4(LUMP_W) }}>
      {sprite}
    </span>
  );
}

/** His layer over the board: the bubble beside him and over the board, the net closing on a piece, and the honey round it. */
function BrambleLayer({ boss, p, orientation, moments }: BoardLayerProps) {
  // (Its own clock, never the props' `now`: that is when the screen round it last drew, up to 200 ms ago on your turn.)
  const now = Date.now();
  const clock = gardenNow();
  const root = useRef<HTMLDivElement>(null);
  const [, bump] = useState(0);
  const kit = bossKit(boss.name);
  const v = p.bramble ?? null;
  const rec = noteBramble(boss, now, clock, moments);
  const bubble = bubbleNow(rec, v, now);
  // Where it bobs, measured as it's first drawn and as the window changes.
  const [home, setHome] = useState<Beside | null>(null);
  const out = !!bubble || !!rec?.bubble;
  useLayoutEffect(() => {
    if (!out || !kit) return;
    let frame = 0;
    let tries = 0;
    const measure = () => {
      const at = besideHim(root.current, kit, boss.id ?? "");
      if (at || ++tries > 10) setHome(at ?? NOWHERE);
      else frame = requestAnimationFrame(measure);
    };
    const again = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    measure();
    const ro = new ResizeObserver(again);
    for (const el of [root.current?.closest(".board-wrap"), document.querySelector(".boss-side .boss-char")]) if (el) ro.observe(el);
    addEventListener("resize", again);
    return () => {
      cancelAnimationFrame(frame);
      ro.disconnect();
      removeEventListener("resize", again);
    };
  }, [out]);
  const waiting = !!rec?.bubble && rec.bubble.at === null;
  useLayoutEffect(() => {
    if (!rec || !kit) return;
    if (rec.end) actEnd(kit, rec, rec.end, boss);
    if (waiting) (blow(kit, rec, boss.name), bump((n) => n + 1));
  }, [rec?.bubble?.n, waiting, rec?.end?.key, rec?.end?.at]);
  // (He was busy as it came due: asked again a few times a second, for BLOW_WAIT_MS at most.)
  useEffect(() => {
    if (!waiting || !rec || !kit) return;
    const id = setInterval(() => rec.bubble?.at === null && blow(kit, rec, boss.name) && bump((n) => n + 1), 250);
    return () => clearInterval(id);
  }, [waiting, rec?.key]);
  // His line as the whole comb dries with nobody caught.
  const dried = rec?.gone.find((g) => g.kind === "dry") ?? null;
  useEffect(() => {
    if (!dried || !kit || !rec) return;
    const id = `${rec.key}:${dried.key}`;
    if (once(id)) later(id, dried.at + 350, () => bossVoice.say(pickLine(kit, "dryUp", id), `${boss.id}:${id}`, NORMAL));
  }, [dried?.key]);

  const seal = moments.find((m) => m.kind === "combSeal") ?? null;
  const eat = moments.find((m) => m.kind === "combEat") ?? null;
  const still = reducedMotion();
  const parts: JSX.Element[] = [];
  const wake: (number | null)[] = [];
  if (bubble && home) parts.push(<Bubble key="bubble" show={bubble} home={home} orientation={orientation} id={`${rec!.key}:${bubble.since}`} />);
  // The honey on a caught piece: the net, the lump closing, then held until his jaws take it.
  const caught = seal?.square ?? eat?.square ?? v?.sealed ?? null;
  if (caught) {
    const closeAt = seal ? seal.at + B.net : 0;
    const offAt = eat ? eat.at + PIECE_OFF_AT : Infinity;
    const { col, row } = cellOf(caught, orientation);
    if (seal && now < closeAt && !still) parts.push(<div key="net" class="bm-net"><BossEffect name="honeyNet" anim={netAnim(col, row)} since={seal.at} id={seal.key} /></div>);
    else if (now < offAt) parts.push(lumpOn(caught, orientation, seal && now < closeAt + B.seal && !still ? <BossEffect name="honeyLump" anim="seal" since={closeAt} then="held" id={seal.key} /> : <BossEffect name="honeyLump" anim="held" since={0} id={caught} quiet />, "lump"));
    wake.push(closeAt, closeAt + B.seal, offAt);
  }
  for (const g of rec?.gone ?? [])
    if (g.kind === "torn" && now < g.at + TORN_MS) {
      parts.push(lumpOn(g.squares[0]!, orientation, now < g.at || still ? <BossEffect name="honeyLump" anim="held" since={0} quiet /> : <BossEffect name="honeyLump" anim="torn" since={g.at} id={g.key} />, `torn-${g.key}`));
      wake.push(g.at, g.at + TORN_MS);
    }
  // (The next bubble's time, on the battle's clock.)
  const due = v && !p.noAdd && !boss.result && !honeyBobs(v, clock) ? now + realMs(honeyDueAt(v.since, v.sent) - clock) + 30 : null;
  useWake([due, bubble?.next ?? null, rec?.bubble?.at ?? null, rec?.end ? rec.end.at : null, ...wake.filter((t) => t === null || Number.isFinite(t))]);
  return (
    <div class="tg-layer" ref={root} data-comb={v?.comb?.cells.length ?? 0} data-sealed={v?.sealed ?? ""}>
      {parts}
    </div>
  );
}

// ---------------- The hunt ----------------

/** What the hunt is drawn from, measured once as it begins and as the window changes: page px, turned into the layer's own as it's drawn. */
interface Ground {
  home: Point;
  mirrored: boolean;
  k: number;
  page: WildPage;
  board: { left: number; top: number; size: number; zoom: number };
}
function groundOf(root: HTMLElement | null, kit: BossKit, id: string): Ground | null {
  const board = boardBox(root);
  const fig = figureOf(id);
  if (!board) return null;
  const width = document.documentElement.clientWidth;
  const dock = document.querySelector(".boss-dock")?.getBoundingClientRect();
  const bar = document.querySelector(".boss-bar")?.getBoundingClientRect();
  const menu = document.querySelector(".gm-frame > .fd-side")?.getBoundingClientRect();
  const bottom = Math.max(board.top + board.size, dock && dock.width && dock.top > board.top ? dock.top : 0);
  // (EDGE px in from each side: a pixel in, he looked cut by it.)
  const page: WildPage = { left: (menu?.width && menu.left <= 0 ? menu.right : 0) + EDGE, right: width - EDGE, top: onComputer() ? (bar?.bottom ?? 0) : wordsBottom(), bottom };
  const k = fig ? fig.getBoundingClientRect().width / kit.ch.w : board.size / 8 / 36;
  const home = fig ? figurePoint(fig, kit.ch, kit.ch.foot[0], kit.ch.foot[1]) : { x: board.left + board.size / 8, y: board.top };
  return { home, mirrored: fig ? drawnMirrored(fig) : true, k, page, board };
}

/** The wild bear over everything, his things where he stood, and the piece in his jaws (`t`: ms into `combEat`). */
function Hunt({ boss, moment, t, orientation, kit }: { boss: BossView; moment: Moment; t: number; orientation: Orientation; kit: BossKit }) {
  const root = useRef<HTMLDivElement>(null);
  const [ground, setGround] = useState<Ground | null>(null);
  useLayoutEffect(() => {
    const measure = () => setGround(groundOf(root.current, kit, boss.id ?? ""));
    measure();
    addEventListener("resize", measure);
    return () => removeEventListener("resize", measure);
  }, []);
  const still = reducedMotion();
  let drawn: JSX.Element[] = [];
  let himself = false;
  if (ground) {
    const { board, k, home, page, mirrored } = ground;
    const { col, row } = cellOf(moment.square!, orientation);
    const sq = board.size / 8;
    const h = huntAt(t, home, { x: board.left + (col + 0.5) * sq, y: board.top + (row + 0.5) * sq }, k, page, still, wildScale(k, sq));
    himself = !!h.himself;
    /** A sprite with its foot at a page point, `s` page px a pixel, mirrored about its foot. */
    const put = (ch: { w: number; h: number; foot: readonly [number, number] }, at: Point, s: number, flip: boolean) => ({
      left: `${((at.x - board.left - ch.foot[0] * s) / board.zoom).toFixed(2)}px`,
      top: `${((at.y - board.top - ch.foot[1] * s) / board.zoom).toFixed(2)}px`,
      width: `${((ch.w * s) / board.zoom).toFixed(2)}px`,
      height: `${((ch.h * s) / board.zoom).toFixed(2)}px`,
      transformOrigin: `${(100 * ch.foot[0]) / ch.w}% 100%`,
      ...(flip ? { transform: "scaleX(-1)" } : {}),
    });
    const at0 = moment.at;
    if (!himself && t < THINGS_BACK_AT) drawn.push(<SpriteAnim key="things" ch={BRAMBLE_THINGS} anim="put" then="stand" since={at0} sounds={WILD_SOUNDS} id={`things:${moment.key}`} class="bm-fig" style={put(BRAMBLE_THINGS, home, k, mirrored)} />);
    if (h.prey) {
      // (The board's own size for the piece and its honey, its middle in the middle of his jaws.)
      const px = (v: number) => `${(v / board.zoom).toFixed(2)}px`;
      drawn.push(
        <span key="prey" class="bm-prey" data-square={moment.square} style={{ left: px(h.prey.x - board.left - sq / 2), top: px(h.prey.y - board.top - sq / 2), width: px(sq), height: px(sq), transform: `rotate(${h.prey.tilt.toFixed(1)}deg)` }}>
          {h.prey.torn === null && <piece class={`${boss.crowdSide === "w" ? "white" : "black"} ${PIECE_WORD[moment.shape ?? "p"]}`} />}
          {(!still || h.prey.torn === null) && <BossEffect name="honeyLump" anim={h.prey.torn === null ? "held" : "torn"} since={h.prey.torn === null ? 0 : at0 + h.prey.torn} id={moment.key} class="bm-prey-honey" />}
        </span>,
      );
    }
    if (!himself) drawn.push(<SpriteAnim key="wild" ch={BRAMBLE_WILD} anim={h.anim} since={at0 + h.since} sounds={WILD_SOUNDS} id={`wild:${moment.key}`} class="bm-fig bm-wild boss-moment" style={put(BRAMBLE_WILD, h, h.k, !h.left)} />);
  }
  return (
    <div class={`power-moment pm-hunt${himself ? " pm-stay" : ""}`} data-hunt={Math.round(t)}>
      <div class="hb-pieces bm-hunt" ref={root} aria-hidden="true">
        {drawn}
      </div>
    </div>
  );
}

// ---------------- His moments ----------------

const nothing = () => null;
/** (His turn first drawn just as this device rejoined: under way, so nothing plays.) */
const REJOIN_MS = 1500;

/**
 * His moments while he thinks: his honeycomb, with his move known and about to show, or the catch as your move landed. Each from when this
 * device first saw it (his thinking holds for it: brambleTurnMs, bossMoveMoment); one met just as it rejoined isn't played.
 */
export function brambleTurnMoments(boss: BossView, now = Date.now()): Moment[] {
  const p = boss.powers;
  if (boss.id !== "bramble" || !p) return [];
  const here = (kind: string) => p.events.find((e) => e.kind === kind && e.turn === p.turn);
  const seen = (kind: string) => firstSeen(boss, p.turn, kind, now, now - rejoinedAt() < REJOIN_MS);
  const key = (kind: string) => `bramble:${kind}:${p.turn}`;
  const out: Moment[] = [];
  const [seal, eat, comb] = [here("combSeal"), here("combEat"), here("comb")];
  let from = seal ? seen("combSeal") : eat ? seen("combEat") : 0;
  if (seal?.square) {
    out.push({ kind: "combSeal", key: key("combSeal"), at: from, ms: B.net + B.seal, square: seal.square });
    from += B.net + B.seal;
  }
  if (eat?.square) out.push({ kind: "combEat", key: key("combEat"), at: from, ms: HUNT.total, square: eat.square, ...(eat.shape ? { shape: eat.shape } : {}) });
  if (comb?.squares) {
    const lead = bannerLeadMs("comb");
    out.push({ kind: "comb", key: key("comb"), at: seen("comb") + lead, ms: B.comb.total, lead, squares: comb.squares });
  }
  return out.filter((m) => Number.isFinite(m.at));
}

/** The board while he hunts: the piece he'll eat on its square until his jaws take it, then gone at once. */
export function brambleBoard({ boss, moments, now, fen }: Pick<ShownProps, "boss" | "moments" | "now" | "fen">) {
  const eat = boss.id === "bramble" ? moments.find((m) => m.kind === "combEat") : undefined;
  if (!eat?.square || now >= eat.at + eat.ms) return null;
  if (now >= eat.at + PIECE_OFF_AT) return { fen, still: true };
  const back = withPiece(fen, eat.square, { color: boss.crowdSide, type: eat.shape ?? "p" });
  return { fen: back, evalFen: back };
}

const combMoment = ({ boss, moment, banner }: MomentProps) => (
  <div class="power-moment pm-stay pm-comb">
    {banner(say("boss.honeycomb"), say("boss.honeycombDoes"), "honey", B.comb.spreadAt)}
    <InPlace runKey={moment.key} anims={["sweep"]} since={moment.at} boss={boss.name} />
  </div>
);
/** He looks up from his jar as the net closes. */
const sealMoment = ({ boss, moment }: MomentProps) => (
  <div class="power-moment pm-stay pm-seal">
    <InPlace runKey={moment.key} anims={["notice"]} since={moment.at + 250} boss={boss.name} />
  </div>
);

const MOMENTS: Record<"honeyLand" | "honeyPop" | "comb" | "combSeal" | "combEat" | "combWipe" | "combDry", MomentUi> = {
  honeyLand: { order: 1, kit: "cheer", line: () => null, view: nothing },
  honeyPop: { order: 1, kit: "wince", line: () => null, view: nothing },
  comb: { order: 2, kit: "ultimate", lineAt: B.comb.spreadAt - 300, view: combMoment },
  combSeal: { order: 0, kit: "caught", lineAt: B.net, priority: () => CRITICAL, dock: () => BRAMBLE_WORDS.stuck, view: sealMoment },
  combEat: {
    order: 1,
    kit: "sorry",
    lineAt: HUNT.settle + 250,
    // (From when he has it: until then the dock says it's stuck.)
    dock: (m, t) => (t !== undefined && t < PIECE_OFF_AT ? BRAMBLE_WORDS.stuck : BRAMBLE_WORDS.ate(m.shape)),
    view: ({ boss, moment, t, orientation, kit }) => (kit ? <Hunt key={moment.key} boss={boss} moment={moment} t={t} orientation={orientation} kit={kit} /> : null),
  },
  combWipe: { order: 1, line: () => null, view: nothing },
  combDry: { order: 1, line: () => null, view: nothing },
};

/** His dip, blow, sweep and reactions drawn ahead as his battle starts, with the bubble and the comb. */
function prewarmBramble(kit: BossKit): void {
  if (!drawAhead("bramble")) return;
  const frames = (ch: { anims: BossKit["ch"]["anims"] }, names: readonly string[]) => names.flatMap((n) => ch.anims[n]?.frames ?? []);
  const { honeyBorn, honeyFly, honeyPop, honeyLand } = EFFECTS;
  const queue: (readonly [BossKit["ch"], readonly string[]])[] = [
    [kit.ch, ["dip", "blow", "cheer", "wince", "sweep", "notice"]],
    // (Any piece may be his first bubble's, a minute in; only a pawn lands.)
    ...["Pawn", "Rook", "Queen", "Knight", "Bishop"].flatMap((p) => [[honeyBorn.ch, [`born${p}`]], [honeyFly.ch, [`fly${p}`]], [honeyPop.ch, [`pop${p}`]]] as const),
    [honeyLand.ch, ["landPawn"]],
  ];
  const next = (i: number) => void (queue[i] && prewarmSprite(queue[i]![0], frames(queue[i]![0], queue[i]![1]), undefined, () => next(i + 1)));
  next(0);
}

/** How often his honey meter is drawn again (its width slides between: styles.css). */
const METER_MS = 500;
/**
 * His honey meter, under the rage meter and its size (Eric, Dec 28): it fills in the color of his honey toward his next bubble,
 * on the battle's clock (the first after 60 s, then one every 90 s: settings), and starts over as he dips his wand. It draws itself (the bar around it draws only now and then), and stops where
 * it is as the battle ends.
 */
function HoneyMeter({ boss }: { boss: BossView }) {
  const [, bump] = useState(0);
  const over = !!boss.result;
  const last = useRef(0);
  const on = !!boss.powers?.bramble && !boss.powers.noAdd;
  useEffect(() => {
    if (!on || over) return;
    const id = window.setInterval(() => bump((n) => n + 1), METER_MS);
    return () => clearInterval(id);
  }, [on, over]);
  // (No bubbles this battle, a tower floor led by another boss: no meter.)
  if (!on) return null;
  if (!over) last.current = honeyFill(boss, gardenNow());
  const pct = Math.round(last.current * 1000) / 10;
  return (
    <span class="honey-meter" role="meter" aria-label={say("boss.honeyPct", { pct: Math.round(pct) })} aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} title={say("boss.honeyTitle")}>
      <i style={{ width: `${pct}%` }} />
    </span>
  );
}

export const BRAMBLE_UI = {
  id: "bramble",
  ultimate: ultimate("boss.ultHoneycomb", "boss.afterYourMove"),
  moments: MOMENTS,
  bar: ({ boss }) => <HoneyMeter boss={boss} />,
  board: (p) => ({ under: <CombLayer {...p} />, over: <BrambleLayer {...p} /> }),
  turnMoments: (b) => brambleTurnMoments(b),
  shownBoard: (p) => brambleBoard(p),
  prewarm: (ch) => {
    const kit = ch.id === "bramble" ? bossKit(ch.name) : null;
    if (kit) prewarmBramble(kit);
  },
  reset: () => {
    resetBramble();
    acted.clear();
  },
} satisfies BossUi;
