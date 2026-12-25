import { t as say } from "../i18n/index.ts";
import { dockSay, dockTold } from "../dock-lines.ts";
import { pieceWord, ultimate } from "../boss-words.ts";
import { CYCLONE_SCENE, SOUL_SCENE, STORM_SCENE, STRANGER_FX, WELL_SCENE, applyMove, finisherOf, pieceAt, stormOn, withPiece, type Finisher } from "@chessroyale/chess";
import { BOSS_POWERS } from "@chessroyale/core";
import { useLayoutEffect, useRef } from "preact/hooks";
import { drawAhead } from "../characters/drawn.ts";
import { EFFECTS, animLength, cueAt } from "../characters/power-art.ts";
import { SOUL_HOLD, SOUL_ON_BLADE, SOUL_POSES, STRANGER, STRANGER_HOP, STRANGER_SOUNDS, WELL_HAND, alongBlade, soulPoint, soulStabPoint, swordsOf, type Pt as FramePt, type SoulSide, type SoulStab } from "../characters/stranger.ts";
import { STRANGER_BLADE_FALL_LINES, STRANGER_BLADE_LINES, STRANGER_CYCLONE_LINES, STRANGER_POOF_LINES, STRANGER_WELL_LINES } from "../characters/stranger-lines.ts";
import cycloneUrl from "../characters/stranger-cyclone.webp?url";
import poofUrl from "../characters/stranger-poof.webp?url";
import riftUrl from "../characters/stranger-rift.webp?url";
import stormUrl from "../characters/stranger-storm.webp?url";
import wellOrbUrl from "../characters/stranger-well-orb.webp?url";
import wellRippleUrl from "../characters/stranger-well-ripple.webp?url";
import wellUrl from "../characters/stranger-well.webp?url";
import type { BossView } from "../game.ts";
import { dipMusic, undipMusic } from "../music.ts";
import { figureRestBox } from "./BossCharacter.tsx";
import { BoardEffects, BossMoment, SpriteAnim, onEachFrame, prewarm, type BoardItem } from "./BossEffect.tsx";
import { FREEZE } from "./Ginger.tsx";
import { BURN, FireBurn } from "./Grex.tsx";
import { squareXY } from "./GodKing.tsx";
import { Flight, PIECE_WORD, SoundAt, hash, onComputer, onSquare, type BossUi, type Moment, type MomentProps } from "./PowerParts.tsx";
import { STORM_SHORT } from "../refused.ts";
import { CRITICAL } from "../speech.tsx";
import { notTwice } from "../characters/said.ts";
import { Timed } from "./Timed.tsx";

/**
 * The Stranger's powers on screen (his rules: packages/chess/src/bosses/stranger.ts). Reused, not new (Eric, Oct 14: simple beats
 * flashy): his Frostfire strike is Ginger's freeze on the piece (the banner, the ice bolt, the ice forming and shimmering through the
 * frozen turn), and its tile is Grex's fire tile, ablaze with its countdown on the flee turn, then Grex's burn as the crowd's move lands.
 * His own cast and swords are the characters lane's (claude/stranger-art); until they land, the shared cast.
 * His finisher (Eric, Nov 27): his move that takes a piece of yours that isn't a pawn shows first as his hop onto the board beside it and
 * one of four finishers on it (the flame strike, the ice and its shatter, the clean cut, the frostfire); as it kills the piece his own
 * slides onto its square (Eric, Nov 27: "have it capture the moment he kills it"), then his hop back; his move, held till then, shows
 * the board as it already is (strangerTurnMoments, strangerBoard).
 */

function strikeMoment({ boss, moment, t, orientation, banner, cast }: MomentProps) {
  const piece = moment.square ? pieceAt(boss.board.fen, moment.square) : null;
  return (
    <div class="power-moment pm-freeze pm-frostfire">
      {banner(say("boss.frostfire"), piece ? say("boss.frozenThenBurns", { piece: pieceWord(piece.type) }) : undefined, "cold", FREEZE.boltAt)}
      {cast("frostfire", FREEZE.boltAt)}
      {moment.square && t >= FREEZE.boltAt && t < FREEZE.iceAt && <Flight name="iceBolt" square={moment.square} orientation={orientation} since={moment.at + FREEZE.boltAt} ms={FREEZE.iceAt - FREEZE.boltAt} aim />}
      {moment.square && t >= FREEZE.iceAt - 60 && t < FREEZE.iceAt + 900 && <Timed class="pw-frost" at={moment.at + FREEZE.iceAt - 60} style={onSquare(moment.square, orientation)} />}
    </div>
  );
}

/**
 * His Frostfire's burn on its tile, for Grex's burn art: your piece burning up, or the fire fizzling under a piece it spared (a king, his
 * own: his pieces never burn, Nov 29), or the tile burning out empty.
 */
export const frostfireBurnt = (m: Pick<Moment, "square" | "shape" | "fizzled">) =>
  m.square ? [{ square: m.square, ...(m.shape && !m.fizzled?.length ? { piece: m.shape } : {}), ...(m.fizzled?.length ? { fizzled: true } : {}) }] : [];

function burnMoment({ moment, now, orientation }: MomentProps) {
  if (!moment.square) return null;
  const burnt = frostfireBurnt(moment);
  return (
    <div class="power-moment pm-frostfire-burn">
      {/* (Quiet: Grex's tile and burn art, but his own burn sound plays, from his figure: Grex's poof and fizz are Grex's.) */}
      <FireBurn burnt={burnt} since={moment.at} now={now} orientation={orientation} quiet />
    </div>
  );
}

// ---------------- His finisher (Eric, Nov 27) ----------------

type Pt = { x: number; y: number };
type Orientation = "white" | "black";
const r2 = (n: number) => Math.round(n * 100) / 100;
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
/** A square's middle, in % of the board. */
const centreOf = (square: string, o: Orientation): Pt => {
  const { x, y } = squareXY(square, o);
  return { x: x / 8, y: y / 8 };
};
export const arc = (a: Pt, b: Pt, h: number, u: number): Pt => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - h * 4 * u * (1 - u) });
/** His hop's height (% of the board): HOP_H, lower on a phone where it would rise above his corner (the highest he's proven on screen at). */
const HOP_H = 14;
/**
 * The hop's height between his corner and where he stands (`computer`: his corner at the board's bottom, every stand above it). On a phone
 * the corner is his highest place at rest (the bar above the board), so the arc never rises above it: its rise over the corner is at most
 * 0 when the height is at most a quarter of the drop (arc's y at u minus the corner's = drop u - 4hu(1 - u) >= 0 for every u).
 */
export const hopHeight = (corner: Pt, stand: Pt, computer: boolean): number => (computer ? HOP_H : Math.min(HOP_H, Math.max(0, stand.y - corner.y) / 4));

/** His box on the board (% of its width): 128 frame px, his body about 2.4 squares tall. */
const FIG_W = 38;
const PX = FIG_W / STRANGER.w;
/**
 * His corner of the board, where he hops from and back to (his feet), his box inside the board's left edge: on a phone its top left (his
 * place in the bar above it), on a computer its bottom left (his place beside it; the board's top is near the window's there).
 */
export const cornerOf = (computer: boolean): Pt => ({ x: FIG_W / 2 + 1, y: computer ? 97 : 6 });
/**
 * His drawing's reach above his feet (sprite px, his crown and aura), so his head never rises more than `headRoom` % above the board: a
 * little on a phone (the bar is above it), none on a computer.
 */
export const UP = 110;

/**
 * His place at rest, measured (Eric, Nov 27: "he kind of hops down, and it almost looked like his size shrunk a bit"): his feet (% of the
 * board) and his box's width (% of it) where his own figure stands, in a phone's bar above the board or beside a computer's. His hop
 * starts and ends exactly there, at that size, and he grows to his size on the board (FIG_W) through the jump and back, so the hand-off
 * between his figure and the moment's is never seen. Measured once a moment, from his figure at rest (.claude/LESSONS.md: a layout is
 * measured from settled state); where there's none to measure (a test), his corner of the board at his board size.
 */
export type Stand = Pt & { w: number };
const homes = new Map<string, Stand>();
export function homeOf(computer: boolean, key = ""): Stand {
  const fallback: Stand = { ...cornerOf(computer), w: FIG_W };
  if (typeof document === "undefined") return fallback;
  const id = `${key}:${window.innerWidth}x${window.innerHeight}`;
  const had = homes.get(id);
  if (had) return had;
  // (The board's own box: what the moment's figure is placed in.)
  const board = (document.querySelector(".board-wrap .hb-board") ?? document.querySelector(".board-wrap .power-board"))?.getBoundingClientRect();
  const sprite = [...document.querySelectorAll(".boss-char.ch-stranger .boss-char-sprite")].find((el) => el.getBoundingClientRect().width > 0);
  if (!board?.width || !sprite) return fallback;
  const b = figureRestBox(sprite, STRANGER, false);
  const k = b.width / STRANGER.w;
  // (His frame's box whole on the screen: his own figure's may hang half a pixel off a phone's edge, its clear margin; the moment's
  // box never does, moved in by that much. Eric, Nov 4: sprites always on screen.)
  const left = Math.max(0.1, b.left);
  const top = Math.max(0.1, b.top);
  const home: Stand = { x: r2(((left + STRANGER.foot[0] * k - board.left) / board.width) * 100), y: r2(((top + STRANGER.foot[1] * k - board.top) / board.width) * 100), w: r2((b.width / board.width) * 100) };
  homes.set(id, home);
  if (homes.size > 8) homes.delete(homes.keys().next().value!);
  return home;
}
/** His feet and size `u` of the way through a hop from `a` to `b` (its arc `h` high): his size eases between the two as he flies. */
export const fly = (a: Stand, b: Stand, h: number, u: number): Stand => ({ ...arc(a, b, h, u), w: a.w + (b.w - a.w) * u * u * (3 - 2 * u) });
/**
 * His figure's box for his feet and size there (% of the board): his board-size box with his feet on the spot, scaled about his feet
 * (a transform: no layout as he flies, and his box's own size never changes).
 */
const FOOT = { x: STRANGER.foot[0] / STRANGER.w, y: STRANGER.foot[1] / STRANGER.h };
const figBox = (at: Stand) => {
  const h = (FIG_W * STRANGER.h) / STRANGER.w;
  return { left: `${r2(at.x - FIG_W * FOOT.x)}%`, top: `${r2(at.y - h * FOOT.y)}%`, width: `${FIG_W}%`, aspectRatio: `${STRANGER.w} / ${STRANGER.h}`, transformOrigin: `${r2(FOOT.x * 100)}% ${r2(FOOT.y * 100)}%`, scale: String(Math.round((at.w / FIG_W) * 10000) / 10000) };
};
/**
 * His figure's light on the board while the storm's shade is on (`shaded`): his own figure in his place is under the shade, so the
 * moment's dims to match as it comes home (`away`: 0 in his place, 1 on the board), and the hand-off isn't a flash.
 */
const figLight = (shaded: boolean, away: number): Record<string, string> => (shaded && away < 1 ? { filter: `drop-shadow(0 0.8cqw 0 rgba(0, 0, 0, 0.3)) brightness(${r2(1 - STORM_ART.dim * (1 - clamp01(away)))})` } : {});

/**
 * Where he stands to strike a piece: beside it, a square and a bit toward the board's middle, his feet on its square's bottom edge (lower
 * where the piece is near the top of the board, so his head stays on the screen).
 */
export function finisherStand(square: string, o: Orientation, computer = false): Pt {
  const c = centreOf(square, o);
  return { x: c.x + (c.x < 50 ? 1 : -1) * 14, y: Math.max(c.y + 6.25, UP * PX - (computer ? 0 : 8)) };
}

/**
 * A finisher's beats (ms into the moment, STRANGER_FX.finisher in all): he hops onto the board (`landAt`), plays the finisher's animation
 * from `finAt` (`fin_<kind>`), its board art on the piece from its cue (`hitAt`; the ice's shatter at `shatterAt`, the frostfire's
 * ignition at `igniteAt`), the piece gone from `goneAt` (the board shows it without the piece from then until his move shows), then he
 * hops back to his corner (`backAt`, down by `homeAt`). Pure: from the art's cues.
 */
/**
 * How long before his held move shows he's home at least (ms): online each device starts the finisher as it hears of it, so a late one
 * still sees him land before the move arrives (a unit test checks every finisher; review of #1002).
 */
export const FINISHER_MARGIN_MS = 400;
export interface FinishTimeline {
  kind: Finisher;
  landAt: number;
  finAt: number;
  hitAt: number;
  /** The ice's shatter, the frostfire's ignition (0 for the others). */
  shatterAt: number;
  igniteAt: number;
  goneAt: number;
  backAt: number;
  homeAt: number;
  ms: number;
}
export function finishTimeline(kind: Finisher): FinishTimeline {
  const anim = STRANGER.anims[`fin_${kind}`]!;
  const finAt = STRANGER_HOP.ms;
  const cue = (c: string) => finAt + (cueAt(anim, c) ?? 0);
  const backAt = finAt + animLength(anim);
  const base = { kind, landAt: STRANGER_HOP.landAt, finAt, backAt, homeAt: backAt + STRANGER_HOP.landAt, ms: STRANGER_FX.finisher, shatterAt: 0, igniteAt: 0 };
  if (kind === "flame") return { ...base, hitAt: cue("slash"), goneAt: cue("slash") + BURN.goneAt };
  if (kind === "ice") return { ...base, hitAt: cue("tips"), shatterAt: cue("slash"), goneAt: cue("slash") + 60 };
  if (kind === "cut") return { ...base, hitAt: cue("slash"), goneAt: cue("slash") + 40 };
  const igniteAt = cue("cast") + 700;
  return { ...base, hitAt: cue("cast"), igniteAt, goneAt: igniteAt + (cueAt(EFFECTS.strangerSquare.ch.anims.ignite!, "burn") ?? 0) + BURN.goneAt };
}

/** The finisher's board art on the piece at `t` ms into the moment (`since`: the moment's start), on one canvas. */
function finishItems(tl: FinishTimeline, square: string, piece: string, at: number, t: number): BoardItem[] {
  const sq = (name: BoardItem["name"], anim: string, since: number, then?: string, quiet = false): BoardItem => ({ square, name, anim, since: at + since, ...(then ? { then } : {}), ...(quiet ? { quiet } : {}) });
  const burnFor = (since: number): BoardItem[] => (t >= since && t < since + BURN.ms ? [sq("pieceBurn", piece, since, undefined, true)] : []);
  const fireOut = (from: number) => (t >= from && t < from + 400 ? [sq("strangerSquare", "burnOut", from)] : []);
  if (t < tl.hitAt) return [];
  switch (tl.kind) {
    case "flame": {
      const out = tl.hitAt + 900;
      return [...(t < out ? [sq("strangerSquare", "blaze", tl.hitAt, "burn")] : fireOut(out)), ...burnFor(tl.hitAt)];
    }
    case "ice":
      return t < tl.shatterAt ? [sq("strangerSquare", "strike", tl.hitAt, "frozen")] : t < tl.shatterAt + 500 ? [sq("strangerSquare", "shatter", tl.shatterAt)] : [];
    case "cut":
      return t < tl.hitAt + 400 ? [sq("strangerSquare", "cutLine", tl.hitAt)] : [];
    case "frostfire": {
      const out = tl.igniteAt + 1100;
      const fire = t < tl.igniteAt ? [sq("strangerSquare", "strike", tl.hitAt, "frozen")] : t < out ? [sq("strangerSquare", "ignite", tl.igniteAt, "burn")] : fireOut(out);
      return [...fire, ...burnFor(tl.goneAt - BURN.goneAt)];
    }
  }
}

/** The clean cut's two halves of the piece (drawn as the board draws pieces), sliding apart along the cut and fading. */
function Halves({ code, at, u }: { code: string; at: Pt; u: number }) {
  const d = 3.2 * u;
  const style = (sx: number, sy: number, clip: string) => ({ left: `${r2(at.x - 6.25 + sx * d)}%`, top: `${r2(at.y - 6.25 + sy * d + u * u * 3)}%`, clipPath: clip, opacity: String(r2(1 - clamp01((u - 0.5) * 2))) });
  return (
    <>
      <piece class={`pg-piece sg-half ${code}`} style={style(-1, -1, "polygon(0 0, 100% 0, 0 100%)")} />
      <piece class={`pg-piece sg-half ${code}`} style={style(1, 1, "polygon(100% 0, 100% 100%, 0 100%)")} />
    </>
  );
}
const COLOR = { w: "white", b: "black" } as const;
const HALVES_MS = 650;

/** His finisher's moment: the hop onto the board beside your piece, the finisher on it, the piece gone, the hop back. */
function finisherMoment({ boss, moment, now, t, orientation }: MomentProps) {
  const square = moment.square;
  const piece = moment.shape ?? "n";
  if (!square) return null;
  const kind = finisherOf(moment.pick);
  const tl = finishTimeline(kind);
  const computer = onComputer();
  const CORNER = homeOf(computer, moment.key);
  const stand: Stand = { ...finisherStand(square, orientation, computer), w: FIG_W };
  const flight = STRANGER_HOP.landAt - STRANGER_HOP.upAt;
  const rise = hopHeight(CORNER, stand, computer);
  const flown = (from: number) => clamp01((t - from - STRANGER_HOP.upAt) / flight);
  const going = t >= tl.backAt;
  const feet = going ? fly(stand, CORNER, rise, flown(tl.backAt)) : fly(CORNER, stand, rise, flown(0));
  const anim = going ? { anim: "hop", since: tl.backAt } : t < tl.finAt ? { anim: "hop", since: 0 } : { anim: `fin_${kind}`, since: tl.finAt };
  // (Through his storm's turns the page round the board is shaded, his own figure with it.)
  const light = figLight(!!boss.powers && stormOn(boss.powers.stranger, boss.powers.turn), going ? 1 - flown(tl.backAt) : flown(0));
  const airborne = (t >= STRANGER_HOP.upAt && t < tl.landAt) || (t >= tl.backAt + STRANGER_HOP.upAt && t < tl.homeAt);
  const items = finishItems(tl, square, piece, moment.at, t);
  const c = centreOf(square, orientation);
  const cutU = kind === "cut" ? (t - tl.goneAt) / HALVES_MS : -1;
  return (
    <div class="power-moment pm-finisher" data-finisher={kind} data-square={square} data-stage={t < tl.landAt ? "hop" : t < tl.goneAt ? "strike" : t < tl.backAt ? "gone" : "back"}>
      {items.length > 0 && <BoardEffects items={items} orientation={orientation} class="pw-fire-board" />}
      <div class="hb-pieces pg-layer" aria-hidden="true">
        {airborne && !going && <span class="pg-shadow" style={{ left: `${r2(stand.x)}%`, top: `${r2(stand.y)}%`, width: "14%", height: "4%" }} />}
        {cutU >= 0 && cutU < 1 && <Halves code={`${COLOR[boss.crowdSide]} ${PIECE_WORD[piece] ?? "knight"}`} at={c} u={cutU} />}
        <span class="pg-pig sg-fig" style={{ ...figBox(feet), ...light }} data-anim={anim.anim}>
          <BossMoment key={`${moment.key}:${anim.anim}:${anim.since}`} boss={boss.name} anim={anim.anim} since={moment.at + anim.since} then="idle" />
        </span>
      </div>
    </div>
  );
}

/**
 * His finisher's board art drawn ahead, a slice each animation frame (prewarm), from when his battle shows: his square's fire and ice
 * and a piece burning, so none of it stalls a slow phone the first time it shows (.claude/LESSONS.md: "A stall the first time an effect
 * shows"). His own figure's animations, the finishers' too, are drawn ahead with his kit's (BossCharacter).
 */
export function prewarmStranger(): void {
  if (!drawAhead("stranger")) return;
  const fx = (n: keyof typeof EFFECTS) => Object.entries(EFFECTS[n].ch.anims).flatMap(([a, an]) => an.frames.map((_, i) => [a, i] as const));
  prewarm("strangerSquare", fx("strangerSquare"));
  prewarm("pieceBurn", fx("pieceBurn"));
  // (His storm's: Grex's fire tile on its marks, Ginger's ice on the pieces it freezes.)
  prewarm("fireTile", fx("fireTile"));
  prewarm("iceOverlay", fx("iceOverlay"));
  // (His storm's ring and rift: their sheets fetched and decoded now, not at boot and not as the storm begins.)
  sheetOf("storm");
  sheetOf("rift");
}

/** When this device first saw each finisher (it plays from then), by battle, turn and square. */
const turnSeen = new Map<string, number>();

/**
 * His finisher while he still thinks (strangerBattle.finisher: his move takes a piece of yours that isn't a pawn, known, about to show):
 * this turn's, from when this device first saw it (his block, where a piece of his was just lost, played in his thinking before it:
 * strangerTurnMs); his move shows after it (the server holds it, solo waits).
 */
export function strangerTurnMoments(boss: BossView, now = Date.now()): Moment[] {
  const p = boss.powers;
  if (boss.id !== "stranger" || !p) return [];
  const seen = (key: string) => {
    let at = turnSeen.get(key);
    if (at === undefined) {
      turnSeen.set(key, (at = now));
      if (turnSeen.size > 20) turnSeen.delete(turnSeen.keys().next().value!);
    }
    return at;
  };
  // (The burns as your move landed, his Frostfire's tile or his storm's marks: at once, as his thinking begins; strangerTurnMs gives
  // them their time in it.)
  const burns = p.events
    .filter((e) => (e.kind === "frostfireBurn" || e.kind === "stormBurn") && e.turn === p.turn)
    .map((e) => {
      const key = `${boss.id}:${boss.startMove}:${p.turn}:${e.kind}`;
      return { kind: e.kind, key, at: seen(key), ms: STRANGER_FX[e.kind as "frostfireBurn" | "stormBurn"], ...(e.square ? { square: e.square } : {}), ...(e.squares ? { squares: e.squares } : {}), ...(e.fizzled ? { fizzled: e.fizzled } : {}), ...(e.shape ? { shape: e.shape } : {}) } satisfies Moment;
    });
  const finishers = p.events
    .filter((e) => e.kind === "finisher" && e.turn === p.turn && e.square)
    .map((e) => {
      const key = `${boss.id}:${boss.startMove}:${p.turn}:finisher:${e.square}`;
      return { kind: "finisher", key, at: seen(key), ms: STRANGER_FX.finisher, square: e.square!, ...(e.shape ? { shape: e.shape } : {}), ...(e.pick !== undefined ? { pick: e.pick } : {}), ...(e.move ? { move: e.move } : {}) } satisfies Moment;
    });
  // (His Cyclone as your move landed: a fake you took, its poof and his line; or the real one you took, the fakes left vanishing. At
  // once, as his thinking begins; strangerTurnMs gives them their time in it.)
  const cyclone = p.events
    .filter((e) => (e.kind === "cyclonePoof" || e.kind === "cycloneGone") && e.turn === p.turn)
    .map((e) => {
      const key = `${boss.id}:${boss.startMove}:${p.turn}:${e.kind}`;
      return { kind: e.kind, key, at: seen(key), ms: STRANGER_FX[e.kind as "cyclonePoof" | "cycloneGone"], ...(e.square ? { square: e.square } : {}), ...(e.squares ? { squares: e.squares } : {}), ...(e.shape ? { shape: e.shape } : {}), ...(e.pick !== undefined ? { pick: e.pick } : {}) } satisfies Moment;
    });
  return [...burns, ...cyclone, ...finishers];
}

/**
 * The board while his finisher plays (Eric, Nov 27: "have it capture the moment he kills it"): from its `goneAt` (its board art took your
 * piece) his move on it (the moment's `move`), his piece sliding onto the square as any move slides, the move marked; until then the
 * board as it is, held still. When his held move shows, the board already matches it, so nothing moves twice. Null: no finisher now.
 */
export function strangerBoard(boss: Pick<BossView, "id">, moments: readonly Moment[], now: number, fen: string, orientation: Orientation = "white"): { fen: string; still: boolean; lastMove?: string; evalFen?: string } | null {
  if (boss.id !== "stranger") return null;
  // (His storm's scene: the pieces his landing nudges aside are drawn by the scene from their nudge to their way back; the board draws
  // the rest, held still, so nothing moves twice. Your king can be among them, so the eval bar keeps the game's position. As the scene ends they're on their squares, and the board draws them again.)
  const scene = moments.find((x) => x.kind === "storm");
  if (scene && now >= scene.at + STORM_SCENE.nudgeAt && now < scene.at + STORM_SCENE.healAt + STORM_SCENE.healMs) return { fen: withoutSquares(fen, nudged(fen, orientation).map((n) => n.square)), still: true };
  const m = moments.find((x) => x.kind === "finisher");
  if (!m?.square) return null;
  if (now < m.at + finishTimeline(finisherOf(m.pick)).goneAt) return { fen, still: true };
  const after = m.move ? played(fen, m.move) : null;
  return after ? { fen: after, still: false, lastMove: m.move, evalFen: after } : { fen, still: true };
}
/** `fen`'s placement with `squares` emptied (a drawing only: never played, nor read by chess.js). */
function withoutSquares(fen: string, squares: readonly string[]): string {
  if (!squares.length) return fen;
  const [place, ...rest] = fen.split(" ");
  const rows = place!.split("/").map((row) => [...row].flatMap((ch) => (/\d/.test(ch) ? Array<string>(Number(ch)).fill("1") : [ch])));
  for (const sq of squares) rows[8 - Number(sq[1])]![sq.charCodeAt(0) - 97] = "1";
  const packed = rows.map((r) => r.join("").replace(/1+/g, (ones) => String(ones.length))).join("/");
  return [packed, ...rest].join(" ");
}

/** `fen` with `move` played, or null when it can't be (a stale event); the last one kept, as the board draws it every frame. */
let last: { fen: string; move: string; after: string | null } | null = null;
function played(fen: string, move: string): string | null {
  if (last?.fen === fen && last.move === move) return last.after;
  let after: string | null = null;
  try {
    after = applyMove(fen, move);
  } catch {
    after = null;
  }
  last = { fen, move, after };
  return after;
}

// ---------------- His storm (Eric, Nov 27: the Storm of Two Worlds) ----------------

const ease = (u: number) => 1 - (1 - clamp01(u)) ** 2;
const lerp = (a: number, b: number, u: number) => a + (b - a) * clamp01(u);

/**
 * The storm's art (Eric, Nov 27: "a realistic blend of shards of fire and ice tornado ... it should be a fairly quick loop ... like a GIF
 * basically"; then "a bit more Game Boy Advance style, but still keep the details"): drawn once, offline (scripts/storm-art: render.py,
 * rift.py, pack.py), and only played back here. Nothing is drawn per particle: a frame is a few image draws on one small canvas.
 *
 * The ring's sheet (`stranger-storm.webp`): `frames` frames, `cols` a row, each a fire cell then an ice cell (`cell` x `px`); the fire cell
 * is the frame's left `cell` pixels, the ice cell its right `cell`; the still frost is the ice cell of one more frame after the last.
 * `margin`: how far past the board the ring's frame reaches each side (a share of the board; the CSS's 12%). `see`: the storm's own
 * opacity over what it overlaps; `dim`: how much darker everything but the board is through the storm (the page's shade: Eric, Nov 27,
 * "everything should get a little dulled, so it's more of a focus on the board"), eased in over `dimIn` ms and out over `dimOut` (all
 * three in the CSS too, here for the record and his figure's match); `steps`: the build's steps (the ring gathers in that many).
 */
export const STORM_ART = { px: 250, cell: 170, frames: 36, cols: 6, fps: 12, margin: 0.12, see: 0.88, dim: 0.5, dimIn: 1200, dimOut: 800, steps: 48 } as const;
/**
 * The rift's sheet (`stranger-rift.webp`, `cols` frames a row of `px` x `px`): each heal stage's loop (`loop` frames at `loopFps`), then
 * the opening's frames (`openA` from the fire sword's slam, `openB` from the ice sword's, at `openFps`), ending on stage 1. `see`: its
 * opacity on the board (the CSS's; Eric, Nov 27: "the crack is too distracting, so make it 50% opacity").
 */
export const RIFT_ART = { px: 202, cols: 8, stages: 3, loop: 4, loopFps: 6, openA: 9, openB: 10, openFps: 12, see: 0.5 } as const;

/** A sheet, fetched and decoded ahead as his battle shows (prewarmStranger): `src` once it can be drawn; `dead` once released. */
type Sheet = { src: CanvasImageSource | null; dead?: boolean };
const sheets: { storm?: Sheet; rift?: Sheet; well?: Sheet; ripple?: Sheet } = {};
const SHEET_URLS = { storm: stormUrl, rift: riftUrl, well: wellUrl, ripple: wellRippleUrl } as const;
function sheetOf(which: "storm" | "rift" | "well" | "ripple"): Sheet {
  const had = sheets[which];
  if (had) return had;
  const sheet: Sheet = { src: null };
  sheets[which] = sheet;
  if (typeof Image === "undefined") return sheet;
  const img = new Image();
  const ready = () => {
    if (sheet.dead) return;
    sheet.src = img;
    // (Kept decoded, so no frame's draw waits on a decode.)
    if (typeof createImageBitmap === "function")
      createImageBitmap(img).then(
        (b) => (sheet.dead ? b.close() : (sheet.src = b)),
        () => undefined,
      );
  };
  img.onload = ready;
  img.src = SHEET_URLS[which];
  return sheet;
}

/**
 * The sheets let go once his battle's screen has closed (BossCharacter): about 19.5 MB decoded, so they don't stay for the rest of the
 * session (review of #1023). A later battle of his fetches them again. Not at once: the match's screens are drawn again every phase,
 * his figure with them, and letting go then dropped the ring and the rift for a frame at every turn of the storm and decoded both
 * sheets again (Nov 27). `keepStranger` (his figure drawn again) calls it off; `RELEASE_MS` with no figure of his, and they go.
 */
export const RELEASE_MS = 3000;
let letGo: ReturnType<typeof setTimeout> | undefined;
export function keepStranger(): void {
  clearTimeout(letGo);
}
export function releaseStranger(now = false): void {
  clearTimeout(letGo);
  const go = () => {
    dropShade(true);
    for (const k of ["storm", "rift", "well", "ripple"] as const) {
      const s = sheets[k];
      if (!s) continue;
      s.dead = true;
      if (typeof ImageBitmap !== "undefined" && s.src instanceof ImageBitmap) s.src.close();
      s.src = null;
      delete sheets[k];
    }
  };
  if (now) go();
  else letGo = setTimeout(go, RELEASE_MS);
}

/**
 * How strong the storm is at `now`: `fire` and `ice`, how much of each element's ring has gathered (0 none, 1 whole); `chaos`, the
 * charge's wild layer. During its opening scene (`scene`: the moment's start, its own clock) the fire gathers from the fire sword's slam
 * and the ice from the ice sword's, from nothing, both whole by his grip (Eric, Nov 27: "It should have a startup animation where it
 * builds more and more"); the charge builds to the full swirl and eases back as he leaves; through its turns, steady.
 */
export function stormLevel(scene: number | null, now: number): { fire: number; ice: number; chaos: number } {
  if (scene === null) return { fire: 1, ice: 1, chaos: 0 };
  const t = now - scene;
  const S = STORM_SCENE;
  const rise = (from: number) => clamp01((t - from) / (S.gripAt - from));
  const chaos = t < S.gripAt ? 0 : t < S.fullAt ? ease((t - S.gripAt) / (S.fullAt - S.gripAt)) : t < S.pullAt ? 1 : 1 - ease((t - S.pullAt) / (S.leapAt - S.pullAt));
  return { fire: rise(S.fireAt), ice: rise(S.iceAt), chaos };
}

/**
 * How the ring gathers (Eric, Nov 27: "the tornado around the board kind of just appeared at once ... It should have a startup animation
 * where it builds more and more"): when each pixel of the ring's canvas joins it, as a share of its element's build (0-254 of 255).
 * Each element runs round the board the way the storm turns, from where its fissure points: the fire from the bottom-left corner up the
 * left side and across the top, the ice from the top-right corner down the right side and along the bottom. A pixel joins sooner the
 * nearer it is to its element's start (`along`) and to the board's edge (`off`: the ring is a thin line there first, then thickens),
 * and by a little noise (`rough`: soft blobs and an ordered dither, so its front is a few wisps, never a clean line). `ice`: which
 * element a pixel is (by the corner-to-corner diagonal). Made once (62,500 pixels), pure.
 */
export const RING_BUILD = { along: 0.5, off: 0.3, rough: 0.2 } as const;
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;
let ringArrival: { at: Uint8Array; ice: Uint8Array } | null = null;
export function ringArrivals(): { at: Uint8Array; ice: Uint8Array } {
  if (ringArrival) return ringArrival;
  const n = STORM_ART.px;
  const at = new Uint8Array(n * n);
  const ice = new Uint8Array(n * n);
  // (The board's edge in the canvas: `margin` of the board past it each side.)
  const lo = (n * STORM_ART.margin) / (1 + 2 * STORM_ART.margin);
  const hi = n - lo;
  // (Soft blobs: a small lattice of fixed pseudo-random values, smoothed between.)
  const cell = 14;
  const lattice = (ix: number, iy: number) => {
    const v = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453;
    return v - Math.floor(v);
  };
  const blob = (x: number, y: number) => {
    const fx = x / cell;
    const fy = y / cell;
    const ix = Math.floor(fx);
    const iy = Math.floor(fy);
    const ux = fx - ix;
    const uy = fy - iy;
    const sx = ux * ux * (3 - 2 * ux);
    const sy = uy * uy * (3 - 2 * uy);
    return lerp(lerp(lattice(ix, iy), lattice(ix + 1, iy), sx), lerp(lattice(ix, iy + 1), lattice(ix + 1, iy + 1), sx), sy);
  };
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      // (Clockwise from the bottom-left corner, in half turns: 0-1 the fire's side, 1-2 the ice's.)
      const deg = (Math.atan2(n / 2 - (y + 0.5), x + 0.5 - n / 2) * 180) / Math.PI;
      const turn = (((225 - deg) % 360) + 360) % 360;
      const icy = turn >= 180;
      const along = (icy ? turn - 180 : turn) / 180;
      // (How far from the board's edge line, inside or out, as a share of the margin.)
      const dx = Math.max(lo - x, 0, x - hi);
      const dy = Math.max(lo - y, 0, y - hi);
      const out = Math.hypot(dx, dy);
      const inside = out > 0 ? 0 : Math.min(x - lo, hi - x, y - lo, hi - y);
      const off = clamp01((out > 0 ? out : inside) / lo);
      const rough = 0.6 * blob(x, y) + 0.4 * (BAYER[(y % 4) * 4 + (x % 4)]! / 15);
      const i = y * n + x;
      ice[i] = icy ? 1 : 0;
      at[i] = Math.min(254, Math.round(254 * (RING_BUILD.along * along + RING_BUILD.off * off + RING_BUILD.rough * rough)));
    }
  ringArrival = { at, ice };
  return ringArrival;
}
/** The build's step for how much of an element has gathered (0 to STORM_ART.steps): the ring changes only as a step does. */
export const buildStep = (gathered: number): number => Math.round(clamp01(gathered) * STORM_ART.steps);
/** The build's mask for the two elements' steps, on its own small canvas (made on first use): a pixel shows once its element has gathered past its arrival. */
let maskCv: { cv: HTMLCanvasElement; g: CanvasRenderingContext2D; img: ImageData; key: string } | null = null;
function ringMask(fire: number, ice: number): HTMLCanvasElement | null {
  const n = STORM_ART.px;
  if (!maskCv) {
    const cv = document.createElement("canvas");
    cv.width = cv.height = n;
    const g = cv.getContext("2d");
    if (!g) return null;
    maskCv = { cv, g, img: g.createImageData(n, n), key: "" };
  }
  const key = `${fire}:${ice}`;
  if (maskCv.key !== key) {
    maskCv.key = key;
    const { at, ice: icy } = ringArrivals();
    const f = (fire / STORM_ART.steps) * 255;
    const c = (ice / STORM_ART.steps) * 255;
    const d = maskCv.img.data;
    for (let i = 0; i < at.length; i++) d[i * 4 + 3] = at[i]! < (icy[i] ? c : f) ? 255 : 0;
    maskCv.g.putImageData(maskCv.img, 0, 0);
  }
  return maskCv.cv;
}

/** The ring's frame at `now` (the clock alone; twice as fast through the thick of the charge). */
export const ringFrame = (now: number, chaos: number): number => Math.floor((now / 1000) * STORM_ART.fps * (chaos > 0.5 ? 2 : 1)) % STORM_ART.frames;

/**
 * One frame of the ring: the frost, then each element's cell in its place, the turn's own element (`lead`) whole and doubled (a second
 * copy half a loop on) with the other fainter behind it; through the charge both doubled.
 */
function paintRing(g: CanvasRenderingContext2D, img: CanvasImageSource, now: number, level: { fire: number; ice: number; chaos: number }, lead: "fire" | "ice" | null): void {
  const A = STORM_ART;
  g.clearRect(0, 0, A.px, A.px);
  const f = ringFrame(now, level.chaos);
  const far = (f + A.frames / 2) % A.frames;
  const cell = (i: number, ice: boolean, alpha: number) => {
    if (alpha <= 0.01) return;
    g.globalAlpha = Math.min(1, alpha);
    g.drawImage(img, (i % A.cols) * 2 * A.cell + (ice ? A.cell : 0), Math.floor(i / A.cols) * A.px, A.cell, A.px, ice ? A.px - A.cell : 0, 0, A.cell, A.px);
  };
  // (What has gathered shows nearly whole from the start, a little fainter while it's young: the build is the mask's, below.)
  const shown = (el: "fire" | "ice") => (level[el] <= 0 ? 0 : lerp(0.6, 1, level[el]));
  const own = (el: "fire" | "ice") => (lead === null ? 0.9 : lead === el ? 1 : 0.8) * shown(el);
  const twice = (el: "fire" | "ice") => Math.max(lead === el ? 0.6 : 0, 0.6 * level.chaos) * shown(el);
  cell(A.frames, true, shown("ice") * (lead === "fire" ? 0.75 : 1));
  for (const el of lead === "fire" ? (["ice", "fire"] as const) : (["fire", "ice"] as const)) {
    cell(far, el === "ice", twice(el));
    cell(f, el === "ice", own(el));
  }
  g.globalAlpha = 1;
  // (While it gathers: only the pixels that have joined it.)
  if (level.fire < 1 || level.ice < 1) {
    const mask = ringMask(buildStep(level.fire), buildStep(level.ice));
    if (mask) {
      g.globalCompositeOperation = "destination-in";
      g.drawImage(mask, 0, 0);
      g.globalCompositeOperation = "source-over";
    }
  }
}

/**
 * What the storm's canvases last drew (the tests' read: the ring's frame, the rift's sheet frame, -1 nothing yet; `strength`, how much
 * of the ring has gathered, 0 to 1; `sceneT`, the opening scene's time they last drew at, null outside it). `by`: which canvas wrote
 * each, so one taken away as its screen is drawn again never clears what the new one drew. (`sceneT`: they and his sprite draw on the
 * frame loop's clock, read after the screen's own each frame, so on a busy phone the rift opens with his slam a frame before the
 * scene's `data-stage` turns to "swords".)
 */
const drawn = { ring: -1, rift: -1, strength: 0, sceneT: null as number | null, by: { ring: null as object | null, rift: null as object | null } };
if (typeof window !== "undefined") (window as unknown as { __stormArt?: typeof drawn }).__stormArt = drawn;

/**
 * The storm's shade (Eric, Nov 27: "I had said dimming everything, and it still isn't dark. Even the scoreboard underneath ...
 * everything should get a little dulled, so it's more of a focus on the board during those 3 turns"): one see-through layer over the
 * whole page (STORM_ART.dim), the board and everything drawn on it raised above it (styles.css `.sg-shade`, `.sg-shading`), never
 * taking a tap. One element on the page, not the screen's: the match's screens are drawn again every phase, and it must neither blink
 * nor fade in again. It follows the ring: on while the ring draws (`keepShade`, each frame), eased out once the ring has been gone a
 * moment (the storm over, or its screen closed).
 */
const shade = { el: null as HTMLElement | null, on: false, at: 0, seen: false, watch: 0 as unknown as ReturnType<typeof setInterval>, out: 0 as unknown as ReturnType<typeof setTimeout> };
const SHADE_GONE_MS = 400;
function keepShade(now: number): void {
  shade.at = now;
  if (shade.on || typeof document === "undefined") return;
  shade.on = true;
  clearTimeout(shade.out);
  if (!shade.el) {
    shade.el = document.createElement("div");
    shade.el.className = "sg-shade";
    shade.el.setAttribute("aria-hidden", "true");
    document.body.appendChild(shade.el);
    // (Its first style read, so it eases in from clear.)
    void shade.el.offsetWidth;
  }
  document.documentElement.classList.add("sg-shading");
  shade.el.classList.add("on");
  // (A hidden tab stops the frame loop, not the watch: the ring counts as drawn until the tab's back, so the shade never re-fades in.)
  if (!shade.seen) document.addEventListener("visibilitychange", () => (shade.at = Date.now()));
  shade.seen = true;
  shade.watch = setInterval(() => (document.hidden ? (shade.at = Date.now()) : Date.now() - shade.at > SHADE_GONE_MS && dropShade(false)), 200);
}
/** The shade off: eased out, then taken away (`now`: at once, as his battle's screen closes). */
function dropShade(now: boolean): void {
  clearInterval(shade.watch);
  clearTimeout(shade.out);
  shade.on = false;
  const el = shade.el;
  if (!el) return;
  el.classList.remove("on");
  const gone = () => {
    if (shade.on) return;
    el.remove();
    if (shade.el === el) shade.el = null;
    document.documentElement.classList.remove("sg-shading");
  };
  if (now) gone();
  else shade.out = setTimeout(gone, STORM_ART.dimOut + 50);
}

/**
 * The storm's ring round the board (Eric: "he shrouds around the board ... this fire and ice storm around the board, and it even can kind
 * of move onto the board a little bit"): fire up the left and across the top, frost wind, shards and icicles down the right and along the
 * bottom. One small canvas, scaled up as pixels, a frame of its sheet blitted from the clock alone on the shared frame loop (a screen
 * drawn again carries on where it was; nothing kept). `scene`: its opening scene's start (it gathers through it), or null (steady);
 * `lead`: the turn's element.
 */
function StormRing({ scene, lead }: { scene: number | null; lead: "fire" | "ice" | null }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const at = useRef({ scene, lead });
  at.current = { scene, lead };
  useLayoutEffect(() => {
    const g = cv.current?.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    // (The sheet read each draw, not kept: released, it's fetched again rather than left blank.)
    // (Through the storm's turns the picture changes only with its frame (12 a second) or the turn's element: drawn then alone, not every
    // frame. In the opening scene its strength changes every frame, so it's drawn every frame there. Review of #1023.)
    // In its opening scene its strength changes, so it's drawn as its frame, its build's step or the charge's strength does.
    let last = "";
    const me = {};
    const draw = () => {
      const now = Date.now();
      const { scene, lead } = at.current;
      drawn.sceneT = scene === null ? null : now - scene;
      // (The page's shade with it: from the first sword in its opening scene, and through its turns.)
      if (scene === null || now >= scene + STORM_SCENE.fireAt) keepShade(now);
      const sheet = sheetOf("storm");
      if (!sheet.src) return;
      const level = stormLevel(scene, now);
      const f = ringFrame(now, level.chaos);
      const key = scene === null ? `${f}:${lead}` : `${f}:${buildStep(level.fire)}:${buildStep(level.ice)}:${Math.round(level.chaos * 20)}`;
      if (key === last) return;
      last = key;
      paintRing(g, sheet.src, now, level, lead);
      drawn.by.ring = me;
      drawn.ring = level.fire > 0 ? f : -1;
      drawn.strength = r2((level.fire + level.ice) / 2);
    };
    draw();
    const stop = onEachFrame(draw);
    return () => {
      stop();
      if (drawn.by.ring !== me) return;
      drawn.ring = -1;
      drawn.strength = 0;
      drawn.sceneT = null;
    };
  }, []);
  return <canvas ref={cv} class="sg-storm" width={STORM_ART.px} height={STORM_ART.px} aria-hidden="true" data-storm={scene === null ? "on" : "scene"} />;
}

/**
 * The rift's frame in its sheet at `now`, or -1 (nothing). In the opening scene (`scene`: its start): nothing until the fire sword's
 * slam, then the opening's frames (the lava fissure tearing out, held; from the ice sword's slam, the ice fissure), then stage 1's
 * loop on the scene's clock. Through the storm's turns: `stage`'s loop (0 whole, then closing each turn), by the clock.
 */
export function riftFrame(scene: number | null, stage: number, now: number): number {
  const R = RIFT_ART;
  const S = STORM_SCENE;
  if (scene !== null) {
    const t = now - scene;
    if (t < S.fireAt) return -1;
    const open = R.stages * R.loop;
    if (t < S.iceAt) return open + Math.min(R.openA - 1, Math.floor(((t - S.fireAt) * R.openFps) / 1000));
    const b = Math.floor(((t - S.iceAt) * R.openFps) / 1000);
    return b < R.openB ? open + R.openA + b : Math.floor(((t - S.fireAt) * R.loopFps) / 1000) % R.loop;
  }
  return stage < 0 || stage >= R.stages ? -1 : stage * R.loop + (Math.floor((now * R.loopFps) / 1000) % R.loop);
}

/**
 * The rift his storm tears in the board (Eric, Nov 27: "like somebody ripped open the board"): one impact between his swords, a lava
 * fissure to the lower left, an ice fissure to the upper right, under the pieces. It opens with the swords in the opening scene, stays
 * through the storm's turns and heals a little each turn (`stage`), gone with the storm. One small canvas, drawn only when its frame
 * changes.
 */
function StormRift({ scene, stage }: { scene: number | null; stage: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const at = useRef({ scene, stage });
  at.current = { scene, stage };
  useLayoutEffect(() => {
    const g = cv.current?.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    const R = RIFT_ART;
    let shown = -2;
    const me = {};
    const draw = () => {
      const sheet = sheetOf("rift");
      if (!sheet.src) return;
      const now = Date.now();
      const { scene } = at.current;
      drawn.sceneT = scene === null ? null : now - scene;
      const f = riftFrame(scene, at.current.stage, now);
      if (f === shown) return;
      shown = f;
      drawn.by.rift = me;
      drawn.rift = f;
      g.clearRect(0, 0, R.px, R.px);
      if (f >= 0) g.drawImage(sheet.src, (f % R.cols) * R.px, Math.floor(f / R.cols) * R.px, R.px, R.px, 0, 0, R.px, R.px);
    };
    draw();
    const stop = onEachFrame(draw);
    return () => {
      stop();
      if (drawn.by.rift !== me) return;
      drawn.rift = -1;
      drawn.sceneT = null;
    };
  }, []);
  return <canvas ref={cv} class="sg-rift" width={RIFT_ART.px} height={RIFT_ART.px} aria-hidden="true" data-stage={stage} />;
}

/** Where he stands for the storm's scene (% of the board): his feet a little below its middle, his head on it. */
const STORM_STAND: Stand = { x: 50, y: 56, w: FIG_W };
/** His swords' points in the board as they go in (% of the board): either side of his feet, at the ground line. */
const swordPoints = (): { fire: Pt; ice: Pt } => {
  const dx = (FIG_W * 12) / STRANGER.w;
  return { fire: { x: STORM_STAND.x - dx, y: STORM_STAND.y }, ice: { x: STORM_STAND.x + dx, y: STORM_STAND.y } };
};

/** The swords' ripples in the board (one SVG in % of the board): rings out from each sword's point from its slam, faster through the charge. */
function Ripples({ t }: { t: number }) {
  const S = STORM_SCENE;
  const pts = swordPoints();
  const charge = t >= S.gripAt && t < S.pullAt;
  const period = charge ? lerp(700, 280, (t - S.gripAt) / (S.fullAt - S.gripAt)) : 700;
  const rings = (from: number, at: Pt, cls: string) => {
    if (t < from || t >= S.pullAt + 400) return [];
    return [0, 1, 2].flatMap((k) => {
      const age = (t - from - k * (period / 3)) % period;
      if (age < 0 || t - from < k * (period / 3)) return [];
      const u = age / period;
      return [<circle key={`${cls}${k}`} class={cls} cx={at.x} cy={at.y} r={r2(2 + u * 30)} style={{ opacity: String(r2((1 - u) * 0.8)) }} />];
    });
  };
  // (Each stab's own two big ripples, Eric, Nov 28: out from the sword's point to the board's edge, cut there, one a beat behind the other.)
  const big = (from: number, at: Pt, cls: string) =>
    [0, 1].flatMap((k) => {
      const u = (t - from - k * THROW.rippleGap) / THROW.rippleMs;
      if (u < 0 || u >= 1) return [];
      const reach = Math.max(Math.hypot(at.x, at.y), Math.hypot(100 - at.x, at.y), Math.hypot(at.x, 100 - at.y), Math.hypot(100 - at.x, 100 - at.y));
      return [<circle key={`big-${cls}${k}`} class={`${cls} sg-big`} cx={at.x} cy={at.y} r={r2(3 + ease(u) * (reach - 3))} style={{ opacity: String(r2((1 - u) * 0.9)), strokeWidth: String(r2(2.2 - 1.4 * u)) }} />];
    });
  return (
    <svg class="sg-cracks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <clipPath id="sg-board-clip">
        <rect x="0" y="0" width="100" height="100" />
      </clipPath>
      {rings(S.fireAt, pts.fire, "sg-ripple sg-fire")}
      {rings(S.iceAt, pts.ice, "sg-ripple sg-ice")}
      <g clip-path="url(#sg-board-clip)">
        {big(S.fireAt, pts.fire, "sg-ripple sg-fire")}
        {big(S.iceAt, pts.ice, "sg-ripple sg-ice")}
      </g>
    </svg>
  );
}

/**
 * The pieces his storm throws (Eric, Nov 28: "the pieces in the center 5x5 fly back hard a little on the first stab, are blasted to the
 * board's edge on the second, reset when he jumps away"; drawn only: the position never changes): every piece within `reach` of the
 * point between his swords (% of the board: about two and a half squares, the middle five by five). As he lands, those nearest are
 * shoved aside a little (`land`); the first stab knocks each back `knock` (less the further out it stands) with a small bounce and a
 * tilt; the second blasts it along its line from him to the board's edge (`edge`: an edge square's middle; pieces on one line land one
 * behind another, `queue` apart), tumbling `turns` on the way, a hop high `hop`, a bounce off the edge; as he leaps away each flies home.
 * A thrown piece trails two ghosts while it moves (`trailMs` apart). `rippleMs`, `rippleGap`: each stab's two big ripples.
 */
export const THROW = { reach: 36, land: 6.5, knock: 10, knockMs: 320, blastMs: 560, edge: 6.25, queue: 8, turns: 1.5, hop: 7, trailMs: 45, rippleMs: 950, rippleGap: 170 } as const;
export interface Thrown {
  square: string;
  code: string;
  /** Its way out from him (a unit), and how far it goes at each beat (% of the board): the landing's shove, the knock, the edge. */
  ux: number;
  uy: number;
  shove: number;
  knock: number;
  far: number;
  /** Which way it tumbles (1 or -1). */
  spin: number;
}
let thrownMemo: { key: string; list: Thrown[] } | null = null;
export function nudged(fen: string, o: Orientation): Thrown[] {
  const key = `${fen.split(" ")[0]}:${o}`;
  if (thrownMemo?.key === key) return thrownMemo.list;
  const from: Pt = { x: STORM_STAND.x, y: STORM_STAND.y - 3 };
  const out: (Thrown & { d: number })[] = [];
  for (const f of "abcdefgh")
    for (let r = 1; r <= 8; r++) {
      const square = `${f}${r}`;
      const pc = pieceAt(fen, square);
      if (!pc) continue;
      const c = centreOf(square, o);
      let vx = c.x - from.x;
      let vy = c.y - from.y;
      const d = Math.hypot(vx, vy);
      if (d > THROW.reach) continue;
      // (Right on the spot: out to one side.)
      if (d < 1) [vx, vy] = [f.charCodeAt(0) % 2 ? 1 : -1, 0];
      const n = Math.max(1, Math.hypot(vx, vy));
      const ux = vx / n;
      const uy = vy / n;
      // (Along its line to the box of the edge squares' middles.)
      const E = THROW.edge;
      const tx = ux > 0 ? (100 - E - from.x) / ux : ux < 0 ? (E - from.x) / ux : Infinity;
      const ty = uy > 0 ? (100 - E - from.y) / uy : uy < 0 ? (E - from.y) / uy : Infinity;
      out.push({ square, code: `${COLOR[pc.color as "w" | "b"]} ${PIECE_WORD[pc.type] ?? "pawn"}`, ux, uy, shove: Math.max(0, (24 - d) / 24) * THROW.land, knock: THROW.knock * (1 - (0.5 * d) / THROW.reach), far: Math.max(0, Math.min(tx, ty) - d), spin: (f.charCodeAt(0) + r) % 2 ? 1 : -1, d });
    }
  // (Those on one line from him: the furthest out reaches the edge, each nearer one stops a little short of the one before.)
  for (const a of out) {
    const ahead = out.filter((b) => b !== a && b.d > a.d && a.ux * b.ux + a.uy * b.uy > 0.985).length;
    a.far = Math.max(a.knock, a.far - ahead * THROW.queue);
  }
  thrownMemo = { key, list: out.map(({ d: _d, ...n }) => n) };
  return thrownMemo.list;
}
const backOut = (u: number) => 1 + 2.2 * (clamp01(u) - 1) ** 3 + 1.2 * (clamp01(u) - 1) ** 2;
/**
 * Where a thrown piece is at `t` (the scene's clock): how far out along its line (% of the board), how high its hop lifts it, and its
 * turn (degrees). On its square until his landing; shoved as he lands; knocked back at the fire sword's slam; blasted to the edge at the
 * ice sword's; home again from his leap away (STORM_SCENE.healAt, healMs). Pure.
 */
export function thrownAt(n: Thrown, t: number): { out: number; up: number; turn: number; moving: boolean } {
  const S = STORM_SCENE;
  const T = THROW;
  const tilt = 14 * n.spin;
  const edgeTurn = n.spin * (360 * Math.floor(T.turns) + 22);
  if (t < S.nudgeAt) return { out: 0, up: 0, turn: 0, moving: false };
  if (t < S.fireAt) return { out: n.shove * ease((t - S.nudgeAt) / S.nudgeMs), up: 0, turn: 0, moving: false };
  if (t < S.iceAt) {
    const u = (t - S.fireAt) / T.knockMs;
    return { out: n.shove + n.knock * backOut(u), up: u < 1 ? Math.sin(Math.PI * clamp01(u)) * 2.5 : 0, turn: tilt * backOut(u), moving: u < 1 };
  }
  const start = n.shove + n.knock;
  if (t < S.healAt) {
    const u = clamp01((t - S.iceAt) / T.blastMs);
    // (Out fast, off the edge a little and back: a bounce.)
    const fly = 1 - (1 - Math.min(1, u / 0.72)) ** 2.4;
    const bounce = u > 0.72 ? Math.sin(((u - 0.72) / 0.28) * Math.PI) * 3 : 0;
    return { out: start + (n.far - start) * fly - bounce, up: Math.sin(Math.PI * Math.min(1, u / 0.72)) * T.hop * (u < 0.72 ? 1 : 0), turn: tilt + (edgeTurn - tilt) * (1 - (1 - u) ** 2), moving: u < 1 };
  }
  const u = clamp01((t - S.healAt) / S.healMs);
  const back = u * u * (3 - 2 * u);
  if (u >= 1) return { out: 0, up: 0, turn: 0, moving: false };
  return { out: n.far * (1 - back), up: Math.sin(Math.PI * u) * T.hop * 0.6, turn: n.spin * 22 * (1 - back), moving: true };
}
/** A thrown piece's style there: its square's place, moved out along its line and lifted, turned about its middle. */
const thrownStyle = (n: Thrown, o: Orientation, t: number) => {
  const c = centreOf(n.square, o);
  const at = thrownAt(n, t);
  return { left: `${r2(c.x - 6.25 + n.ux * at.out)}%`, top: `${r2(c.y - 6.25 + n.uy * at.out - at.up)}%`, ...(at.turn ? { rotate: `${r2(at.turn)}deg` } : {}) };
};

/**
 * The storm's opening scene (STORM_SCENE): his leap from his place to the board's middle, the pieces there nudged aside; his swords out,
 * the fire sword then the ice sword slammed in, the board torn open from each (the rift, drawn by the board layer under the pieces) and
 * rippling its color as the storm gathers round the board (the ring, the board layer's too); his grip on both hilts, his red and blue
 * aura, the charge building to the full swirl; then the swords pulled out, his leap back and the pieces sliding back to their squares.
 * The rift stays for the storm's turns.
 */
function stormMoment({ boss, moment, t, orientation }: MomentProps) {
  const S = STORM_SCENE;
  const computer = onComputer();
  const CORNER = homeOf(computer, moment.key);
  const flight = STRANGER_HOP.landAt - STRANGER_HOP.upAt;
  const rise = hopHeight(CORNER, STORM_STAND, computer);
  const flown = (from: number) => clamp01((t - from - STRANGER_HOP.upAt) / flight);
  const going = t >= S.leapAt;
  const feet = going ? fly(STORM_STAND, CORNER, rise, flown(S.leapAt)) : fly(CORNER, STORM_STAND, rise, flown(0));
  // (Through its banner, before its own clock: he stands in his place, breathing, never held in his hop's first frame.)
  const waiting = Date.now() < moment.at;
  const anim = waiting
    ? { anim: "idle", since: 0 }
    : going
      ? { anim: "hop", since: S.leapAt }
      : t < STRANGER_HOP.ms
        ? { anim: "hop", since: 0 }
        : t < S.gripAt
          ? { anim: "stormPlant", since: STRANGER_HOP.ms }
          : t < S.pullAt
            ? { anim: "stormCharge", since: S.gripAt }
            : { anim: "stormPull", since: S.pullAt };
  // (The page's shade is on from the first sword: his figure dims into it as he comes home, where his own stands under it.)
  const light = figLight(t >= S.fireAt, going ? 1 - flown(S.leapAt) : 1);
  const airborne = (t >= STRANGER_HOP.upAt && t < STRANGER_HOP.landAt) || (t >= S.leapAt + STRANGER_HOP.upAt && t < S.leapAt + STRANGER_HOP.landAt);
  const stage = t < S.landAt ? "leap" : t < S.fireAt ? "draw" : t < S.gripAt ? "swords" : t < S.pullAt ? "charge" : t < S.leapAt ? "pull" : t < S.homeAt ? "back" : "heal";
  return (
    <div class="power-moment pm-storm" data-stage={stage}>
      <div class="hb-pieces pg-layer" aria-hidden="true">
        <Ripples t={t} />
        {/* (The thrown pieces, off the board's own drawing until they're home: strangerBoard. Each one's trail while it flies: two
            fainter copies, where it was a moment ago.) */}
        {t >= S.nudgeAt &&
          t < S.healAt + S.healMs &&
          nudged(boss.board.fen, orientation).flatMap((n) => [
            ...(t >= S.fireAt && thrownAt(n, t).moving ? [2, 1].map((k) => <piece key={`${n.square}-trail${k}`} class={`pg-piece sg-nudge sg-trail ${n.code}`} style={{ ...thrownStyle(n, orientation, t - k * THROW.trailMs), opacity: String(0.14 * (3 - k)) }} />) : []),
            <piece key={n.square} class={`pg-piece sg-nudge ${n.code}`} data-square={n.square} style={thrownStyle(n, orientation, t)} />,
          ])}
        {airborne && !going && <span class="pg-shadow" style={{ left: `${r2(STORM_STAND.x)}%`, top: `${r2(STORM_STAND.y)}%`, width: "14%", height: "4%" }} />}
        <span class={`pg-pig sg-fig${t >= S.gripAt && t < S.pullAt ? " sg-charge" : ""}`} style={{ ...figBox(feet), ...light }} data-anim={anim.anim}>
          <BossMoment key={`${moment.key}:${anim.anim}:${anim.since}`} boss={boss.name} anim={anim.anim} since={waiting ? 0 : moment.at + anim.since} then={anim.anim === "stormCharge" || waiting ? undefined : "idle"} />
        </span>
      </div>
    </div>
  );
}

/** The storm's scene's banner and figure (its view) come with its moment; this is its whole view. */
function stormView(p: MomentProps) {
  return (
    <>
      {/* (Up through the moment's lead alone, its whole length: gone as his leap begins, never over his landing.) */}
      {p.banner(say("boss.storm"), say("boss.stormWhat"), "storm", 1)}
      {stormMoment(p)}
    </>
  );
}

/** An ice turn's start: a cold burst on each piece the storm freezes (the ice itself is the board layer's, Ginger's), one after another. */
const ICE_STEP = 45;
const iceFrom = (m: Moment, square: string): number | undefined => {
  const i = m.squares?.indexOf(square) ?? -1;
  return i < 0 ? undefined : m.at + 200 + i * ICE_STEP;
};
function stormIceMoment({ moment, t, orientation }: MomentProps) {
  return (
    <div class="power-moment pm-stay pm-storm-ice">
      {(moment.squares ?? []).map((sq, i) => {
        const at = 200 + i * ICE_STEP;
        return t >= at - 60 && t < at + 900 ? <Timed key={sq} class="pw-frost" at={moment.at + at - 60} style={onSquare(sq, orientation)} /> : null;
      })}
    </div>
  );
}
/** A fire turn's start: each marked square bursts alight (its tile is the board layer's, Grex's), one after another. */
const FIRE_STEP = 160;
const fireFrom = (m: Moment, square: string): number | undefined => {
  const i = m.squares?.indexOf(square) ?? -1;
  return i < 0 ? undefined : m.at + 250 + i * FIRE_STEP;
};
function stormFireMoment({ moment, t, orientation }: MomentProps) {
  const items: BoardItem[] = (moment.squares ?? []).flatMap((square, i) => (t >= 250 + i * FIRE_STEP && t < 250 + i * FIRE_STEP + 500 ? [{ square, name: "strangerSquare" as const, anim: "ignite", since: moment.at + 250 + i * FIRE_STEP }] : []));
  return <div class="power-moment pm-stay pm-storm-fire">{items.length > 0 && <BoardEffects items={items} orientation={orientation} class="pw-fire-board" />}</div>;
}
/** A fire turn's burn as your move lands: Grex's burn on each marked square (his own burn sound, quiet: Grex's poof is Grex's). */
function stormBurnMoment({ boss, moment, now, orientation }: MomentProps) {
  const sc = boss.powers?.stranger?.scorch;
  const burnt = (sc?.burnt ?? []).map((b) => ({ square: b.square, ...(b.piece && !b.spared ? { piece: b.piece } : {}), ...(b.spared ? { fizzled: true } : {}) }));
  return (
    <div class="power-moment pm-stay pm-storm-burn">
      <FireBurn burnt={burnt} since={moment.at} now={now} orientation={orientation} quiet />
    </div>
  );
}

/**
 * The storm's opening scene on this screen: `at`, its start (its own clock) while it plays, for the ring and the board (null: not
 * playing); `ahead`: it's still to come (its moment is this screen's, its banner not yet up). Nothing of the storm shows then: the
 * storm's turn has begun in the rules as his move shows, a moment before its scene (Eric, Nov 27: "it showed the tornado before he even
 * initiated anything ... for a split second around the board").
 */
export const sceneOf = (moments: readonly Pick<Moment, "kind" | "at" | "ms" | "lead">[], now: number): { at: number | null; ahead: boolean } => {
  const m = moments.find((x) => x.kind === "storm");
  if (!m) return { at: null, ahead: false };
  const from = m.at - (m.lead ?? 0);
  return { at: now >= from && now < m.at + m.ms ? m.at : null, ahead: now < from };
};

// ---------------- His other ultimate: Gravity Well (Eric, Dec 10) ----------------

/** Gravity Well came at the start of this turn of his (its moment plays on its own screen). */
export const wellNow = (boss: Pick<BossView, "crowdMoves" | "powers">): boolean =>
  !!boss.powers?.stranger?.well && boss.powers.stranger.well.at === boss.crowdMoves && boss.powers.events.some((e) => e.kind === "gravity");

/**
 * The well's art (Eric, Dec 10: "matching the same sort of ... graphical quality of where his other ult is"): drawn once, offline
 * (scripts/well-art/render.py), in the storm's pixel size, palette style and dithering, and only played back here.
 *
 * The dome's sheet (`stranger-well.webp`, `cols` frames a row of `w` x `h`): `open` frames (the beams shoot up out of the board one
 * after another and the bubble swells from the middle to the whole board), `loop` frames (it spins), `fade` frames (it goes from the
 * board up to its tip), all at `fps`. Its frame is the board, `margin` of it past the left, right and bottom, and `top` above (the
 * CSS's 12% and 20%); `see`: its opacity over what it covers (the CSS's). The orb's sheet (`stranger-well-orb.webp`, one row of
 * `orb.px` cells): `orb.loop` frames of it in the air (at `orb.fps`), then `orb.sink` frames of it forcing its way into the board
 * (over WELL_SCENE.sinkMs), the last one the lit pit it leaves until the dome's light covers it (`orb.pitMs` after the beams begin).
 * The ripple's sheet (`stranger-well-ripple.webp`, `ripple.cols` frames a row, each `ripple.px` square, the board's size): `ripple.frames`
 * frames of one ring running out from the board's center to its corners, in the dome's own texture (Eric, Dec 10, on the first cut's
 * plain rings: "not like a solid purple when they pulse out ... a little character or texture"); `ripple.inMs`: how long a ring drawn
 * in to the center with a push of his hands takes (the same frames, backward).
 */
export const WELL_ART = { w: 250, h: 266, cols: 6, fps: 12, open: 14, loop: 12, fade: 10, margin: 0.12, top: 0.2, see: 0.9, orb: { px: 48, loop: 4, sink: 8, fps: 12, pitMs: 500 }, ripple: { px: 202, cols: 6, frames: 12, inMs: 520 } } as const;

/**
 * The dome's frame in its sheet at `t` ms into the scene, or -1 (nothing): the opening from the beams' start, then its loop (from the
 * scene's clock, so the fade's first frame follows a loop's last), then the fade.
 */
export function wellFrame(t: number): number {
  const A = WELL_ART;
  const S = WELL_SCENE;
  if (t < S.beamsAt) return -1;
  if (t >= S.fadeAt) {
    const g = Math.floor(((t - S.fadeAt) * A.fps) / 1000);
    return g < A.fade ? A.open + A.loop + g : -1;
  }
  const f = Math.floor(((t - S.beamsAt) * A.fps) / 1000);
  return f < A.open ? f : A.open + ((f - A.open) % A.loop);
}

/**
 * The pull (Eric, Dec 10: "you can see the pieces starting to budge a little bit, and then they get pulled in harder"): each push of
 * his hands lurches the pieces to its share of the way (`steps`, a little past it by `lurch`, over `pulseMs`), and they slip back
 * `slip` before the next; the final squeeze takes them the rest of the way in WELL_SCENE.landMs. `tremble`: how far they shiver while
 * held (% of the board); `glowMs`, `squeezeGlowMs`: how long the dome's color pulse lasts after a push and after the squeeze;
 * `trailMs`: a pulled piece's two ghosts while it moves, as the storm's thrown pieces'.
 */
export const WELL_PULL = { steps: [0.1, 0.24, 0.42], lurch: 0.06, pulseMs: 380, slip: 0.03, tremble: 0.35, glowMs: 450, squeezeGlowMs: 800, trailMs: 45 } as const;
/** How far along its way a pulled piece is at `t` ms into the scene (0 its old square, 1 its new), and whether it's on the move. Pure. */
export function wellPullAt(t: number): { u: number; moving: boolean; held: boolean } {
  const S = WELL_SCENE;
  const P = WELL_PULL;
  if (t < S.pulses[0]) return { u: 0, moving: false, held: false };
  const rest = (k: number) => P.steps[k]! - P.slip;
  if (t >= S.squeezeAt) {
    const x = clamp01((t - S.squeezeAt) / S.landMs);
    const from = rest(P.steps.length - 1);
    // (Slow off the mark, then hard: dragged, then let go of.)
    return { u: from + (1 - from) * x ** 2.4, moving: x < 1, held: false };
  }
  let k = 0;
  while (k + 1 < S.pulses.length && t >= S.pulses[k + 1]!) k++;
  const from = k ? rest(k - 1) : 0;
  const to = P.steps[k]!;
  const x = (t - S.pulses[k]!) / P.pulseMs;
  if (x < 0.55) return { u: from + (to + P.lurch - from) * ease(x / 0.55), moving: true, held: true };
  if (x < 1) return { u: to + P.lurch * (1 - ease((x - 0.55) / 0.45)), moving: true, held: true };
  const next = S.pulses[k + 1] ?? S.squeezeAt;
  return { u: to - P.slip * clamp01((t - S.pulses[k]! - P.pulseMs) / (next - S.pulses[k]! - P.pulseMs)), moving: false, held: true };
}
/** The dome's color pulse at `t` (0 none; 1 a push's; up to 2 at the squeeze): bright as his hands push, then easing off. */
export function wellGlow(t: number): number {
  const S = WELL_SCENE;
  const after = (at: number, ms: number, top: number) => (t >= at && t < at + ms ? top * (1 - (t - at) / ms) ** 1.5 : 0);
  return Math.max(after(S.squeezeAt, WELL_PULL.squeezeGlowMs, 2), ...S.pulses.map((at) => after(at, WELL_PULL.glowMs, 1)));
}

/**
 * The board while Gravity Well plays: the position before it, held still, until his first push; from then to the pieces' landing the
 * same without the pulled pieces, which the scene draws on their way (wellView); then the board as it is, with them on their new
 * squares. Null: no well playing, nothing moved, or they've landed.
 */
export function wellBoard(well: { before: string; moves: readonly { from: string }[] } | null | undefined, moments: readonly Pick<Moment, "kind" | "at">[], now: number): { fen: string; still: boolean; evalFen: string } | null {
  const m = moments.find((x) => x.kind === "gravity");
  if (!well?.moves.length || !m || now >= m.at + WELL_SCENE.squeezeAt + WELL_SCENE.landMs) return null;
  if (now < m.at + WELL_SCENE.pulses[0]) return { fen: well.before, still: true, evalFen: well.before };
  return { fen: withoutSquares(well.before, well.moves.map((x) => x.from)), still: true, evalFen: well.before };
}

/** What the well's canvases last drew (the tests' read: the dome's sheet frame, -1 nothing; its color pulse; how many ripples). */
const wellDrawn = { frame: -1, glow: 0, ripples: 0, by: null as object | null, rippleBy: null as object | null };
if (typeof window !== "undefined") (window as unknown as { __wellArt?: typeof wellDrawn }).__wellArt = wellDrawn;

/**
 * The dome over the board (Eric, Dec 10: "these purple things are shooting out from different directions, and then it starts forming
 * this bubble ... you could see inside of this bubble a bit ... a spherical spinning"): one small canvas, scaled up as pixels, a frame
 * of its sheet blitted from the scene's clock on the shared frame loop, drawn again only as its frame or its pulse changes. Its color
 * pulse with each push of his hands is the same frame added over itself (no new art). The page's shade is the storm's, on while the
 * dome is whole and off as its fade begins, so it's gone before his own figure stands in his place again.
 */
function WellDome({ at }: { at: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const since = useRef(at);
  since.current = at;
  useLayoutEffect(() => {
    const g = cv.current?.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    const A = WELL_ART;
    let last = "";
    const me = {};
    const draw = () => {
      const now = Date.now();
      const t = now - since.current;
      if (t >= WELL_SCENE.beamsAt && t < WELL_SCENE.fadeAt) keepShade(now);
      const sheet = sheetOf("well");
      if (!sheet.src) return;
      const f = wellFrame(t);
      const glow = f < 0 ? 0 : Math.round(wellGlow(t) * 8) / 8;
      const key = `${f}:${glow}`;
      if (key === last) return;
      last = key;
      wellDrawn.by = me;
      wellDrawn.frame = f;
      wellDrawn.glow = glow;
      g.clearRect(0, 0, A.w, A.h);
      if (f < 0) return;
      const blit = (alpha: number, mode: GlobalCompositeOperation) => {
        g.globalAlpha = Math.min(1, alpha);
        g.globalCompositeOperation = mode;
        g.drawImage(sheet.src!, (f % A.cols) * A.w, Math.floor(f / A.cols) * A.h, A.w, A.h, 0, 0, A.w, A.h);
      };
      blit(1, "source-over");
      if (glow > 0) blit(glow * 0.7, "lighter");
      if (glow > 1) blit((glow - 1) * 0.7, "lighter");
      g.globalAlpha = 1;
      g.globalCompositeOperation = "source-over";
    };
    draw();
    const stop = onEachFrame(draw);
    return () => {
      stop();
      if (wellDrawn.by !== me) return;
      wellDrawn.frame = -1;
      wellDrawn.glow = 0;
    };
  }, []);
  return <canvas ref={cv} class="sg-well" width={WELL_ART.w} height={WELL_ART.h} aria-hidden="true" />;
}

/**
 * The ripples' frames at `t` ms into the scene, each its sheet's frame: one ring out from the board's center at each of
 * WELL_SCENE.ripples (over THROW.rippleMs, the storm's), and one drawn in to it with each push of his hands (two at the squeeze, a beat
 * apart), the same frames backward. Pure.
 */
export function wellRipplesAt(t: number): number[] {
  const S = WELL_SCENE;
  const R = WELL_ART.ripple;
  const out = S.ripples.flatMap((at) => {
    const u = (t - at) / THROW.rippleMs;
    return u < 0 || u >= 1 ? [] : [Math.floor(u * R.frames)];
  });
  const pulls = [...S.pulses.map((at) => ({ at, n: 1 })), { at: S.squeezeAt, n: 2 }].flatMap(({ at, n }) =>
    Array.from({ length: n }, (_, i) => i).flatMap((i) => {
      const u = (t - at - i * THROW.rippleGap) / R.inMs;
      return u < 0 || u >= 1 ? [] : [R.frames - 1 - Math.floor(u * R.frames)];
    }),
  );
  return [...out, ...pulls];
}

/**
 * The well's ripples in the board: one small canvas the board's size, scaled up as pixels, each ring a frame of its sheet, drawn again
 * only as a frame changes. Cut by the board's edge, as the storm's big ripples are.
 */
function WellRipples({ at }: { at: number }) {
  const cv = useRef<HTMLCanvasElement>(null);
  const since = useRef(at);
  since.current = at;
  useLayoutEffect(() => {
    const g = cv.current?.getContext("2d");
    if (!g) return;
    g.imageSmoothingEnabled = false;
    const R = WELL_ART.ripple;
    let last = "";
    const me = {};
    const draw = () => {
      const sheet = sheetOf("ripple");
      if (!sheet.src) return;
      const frames = wellRipplesAt(Date.now() - since.current);
      const key = frames.join(",");
      if (key === last) return;
      last = key;
      wellDrawn.rippleBy = me;
      wellDrawn.ripples = frames.length;
      g.clearRect(0, 0, R.px, R.px);
      for (const f of frames) g.drawImage(sheet.src, (f % R.cols) * R.px, Math.floor(f / R.cols) * R.px, R.px, R.px, 0, 0, R.px, R.px);
    };
    draw();
    const stop = onEachFrame(draw);
    return () => {
      stop();
      if (wellDrawn.rippleBy === me) wellDrawn.ripples = 0;
    };
  }, []);
  return <canvas ref={cv} class="sg-well-ripples" width={WELL_ART.ripple.px} height={WELL_ART.ripple.px} aria-hidden="true" />;
}

/** The orb's cell of its sheet at a place on the board (% of it), its box the storm's pixel size. */
const ORB_W = (WELL_ART.orb.px / WELL_ART.w) * (1 + 2 * WELL_ART.margin) * 100;
const ORB_CELLS = WELL_ART.orb.loop + WELL_ART.orb.sink;
const orbStyle = (at: Pt, cell: number, opacity = 1) => ({
  left: `${r2(at.x - ORB_W / 2)}%`,
  top: `${r2(at.y - ORB_W / 2)}%`,
  width: `${r2(ORB_W)}%`,
  backgroundImage: `url(${wellOrbUrl})`,
  backgroundSize: `${ORB_CELLS * 100}% 100%`,
  backgroundPosition: `${r2((cell / (ORB_CELLS - 1)) * 100)}% 0`,
  ...(opacity < 1 ? { opacity: String(opacity) } : {}),
});
/** How high the orb's lob rises over its straight way (% of the board): lower on a phone, where he stands above the board. */
const lobHeight = (computer: boolean) => (computer ? 16 : 7);
/**
 * The orb (Eric, Dec 10: "a tiny little glowing purple orb, and he lobs it ... underhand, and it goes into the center of the board ...
 * it forces its way inside of the board"): from his hand (`hand`, % of the board) along a lob to the board's exact center, two fainter
 * copies behind it; there its sinking frames; then the lit pit, until the dome's light is over it.
 */
function WellOrb({ t, hand, computer }: { t: number; hand: Pt; computer: boolean }) {
  const S = WELL_SCENE;
  const O = WELL_ART.orb;
  if (t < S.tossAt || t >= S.beamsAt + O.pitMs) return null;
  if (t >= S.sinkAt) {
    const cell = O.loop + Math.min(O.sink - 1, Math.floor(((t - S.sinkAt) / S.sinkMs) * O.sink));
    return <span class="sg-orb" data-orb="sink" style={orbStyle({ x: 50, y: 50 }, cell)} />;
  }
  const at = (ms: number) => arc(hand, { x: 50, y: 50 }, lobHeight(computer), clamp01((ms - S.tossAt) / (S.sinkAt - S.tossAt)));
  const cell = Math.floor((t * O.fps) / 1000) % O.loop;
  return (
    <>
      {[2, 1].map((k) => (t - k * 50 > S.tossAt ? <span key={k} class="sg-orb" style={orbStyle(at(t - k * 50), cell, 0.18 * (3 - k))} /> : null))}
      <span class="sg-orb" data-orb="fly" style={orbStyle(at(t), cell)} />
    </>
  );
}

/** A pulled piece's place at `t`: along its way from its old square to its new, shivering while the well holds it. */
const pulledStyle = (m: { from: string; to: string }, i: number, o: Orientation, t: number) => {
  const a = centreOf(m.from, o);
  const b = centreOf(m.to, o);
  const at = wellPullAt(t);
  const shiver = at.held && !at.moving ? WELL_PULL.tremble * Math.sin(t / 23 + i * 1.9) : 0;
  return { left: `${r2(a.x + (b.x - a.x) * at.u - 6.25 + shiver)}%`, top: `${r2(a.y + (b.y - a.y) * at.u - 6.25)}%` };
};

/**
 * The pulled pieces on their way, off the board's own drawing from his first push until they land (wellBoard), under the dome as the
 * board's own pieces are (the board layer's, so they don't change shade as they land). Each one's trail while it moves: two fainter
 * copies, where it was a moment ago.
 */
function WellPulled({ moves, t, orientation }: { moves: readonly { from: string; to: string; piece: string; side: "w" | "b" }[]; t: number; orientation: Orientation }) {
  const moving = wellPullAt(t).moving;
  return (
    <div class="hb-pieces pg-layer sg-under-dome" aria-hidden="true">
      {moves.flatMap((m, i) => {
        const code = `${COLOR[m.side]} ${PIECE_WORD[m.piece] ?? "pawn"}`;
        return [
          ...(moving ? [2, 1].map((n) => <piece key={`${m.from}-trail${n}`} class={`pg-piece sg-nudge sg-trail ${code}`} style={{ ...pulledStyle(m, i, orientation, t - n * WELL_PULL.trailMs), opacity: String(0.14 * (3 - n)) }} />) : []),
          <piece key={m.from} class={`pg-piece sg-nudge sg-pulled ${code}`} data-from={m.from} data-to={m.to} style={pulledStyle(m, i, orientation, t)} />,
        ];
      })}
    </div>
  );
}

/** His animation at `t` ms into the well's scene (characters/stranger.ts, by WELL_SCENE's beats), and when it began. */
export function wellAnim(t: number): { anim: string; since: number } {
  const S = WELL_SCENE;
  if (t >= S.squeezeAt) return { anim: "wellSqueeze", since: S.squeezeAt };
  for (let k = S.pulses.length - 1; k >= 0; k--) if (t >= S.pulses[k]!) return { anim: `wellPush${k + 1}`, since: S.pulses[k]! };
  return t >= S.handsAt ? { anim: "wellWide", since: S.handsAt } : { anim: "wellToss", since: 0 };
}

/**
 * Gravity Well's music dip (Eric, Dec 13: "fade the music to about 50% during it"): the music drops while the scene is on, and comes back as
 * it ends, or at once as the moment unmounts, so the music never stays low (music.ts dipMusic).
 */
function WellMusic() {
  useLayoutEffect(() => {
    dipMusic(BOSS_POWERS.stranger.wellMusicDip);
    return () => undipMusic();
  }, []);
  return null;
}

/**
 * Gravity Well's scene (WELL_SCENE): its banner (up through the moment's lead, as his storm's), then, where he stands (Eric, Dec 10:
 * "he doesn't need to move from his starting position": the boss bar on a phone, his place left of the board on a computer; the
 * moment's own figure exactly over his, at his size there: homeOf), the orb lit in his hand and lobbed underhand to the board's
 * center, forcing its way in; the ripples; the beams and the dome (the board layer's: WellDome); his hands out wide, pushed in with
 * each pulse as the pulled pieces budge, then together as they land; the dome's fade.
 */
function wellView({ boss, moment, t, now, orientation, banner }: MomentProps) {
  const S = WELL_SCENE;
  const computer = onComputer();
  const home = homeOf(computer, moment.key);
  const k = home.w / STRANGER.w;
  const hand: Pt = { x: home.x + (WELL_HAND[0] - STRANGER.foot[0]) * k, y: home.y + (WELL_HAND[1] - STRANGER.foot[1]) * k };
  // (Through its banner, before its own clock: he stands in his place, breathing.)
  const waiting = Date.now() < moment.at;
  const anim = waiting ? { anim: "idle", since: 0 } : wellAnim(t);
  const stage = waiting ? "banner" : t < S.sinkAt ? "lob" : t < S.beamsAt ? "ripples" : t < S.domeAt ? "beams" : t < S.pulses[0] ? "dome" : t < S.squeezeAt ? "pull" : t < S.fadeAt ? "squeeze" : t < S.fadeAt + S.fadeMs ? "fade" : "done";
  return (
    <div class="power-moment pm-gravity" data-stage={stage}>
      <WellMusic />
      {banner(say("boss.gravity"), say("boss.gravityWhat"), "storm", 1)}
      {/* (Its sounds off his own frames: the orb through the board, each ripple, the beams' rise into the dome, the fade. His frames' cues
          play the rest: the orb's toss, each push, the squeeze.) */}
      {!waiting && <SoundAt id={`${moment.key}:sink`} at={moment.at + S.sinkAt} now={now} sound={STRANGER_SOUNDS.wellSink!} />}
      {!waiting && S.ripples.map((at, k) => <SoundAt key={k} id={`${moment.key}:ripple${k}`} at={moment.at + at} now={now} sound={STRANGER_SOUNDS.wellRipple!} />)}
      {!waiting && <SoundAt id={`${moment.key}:beams`} at={moment.at + S.beamsAt} now={now} sound={STRANGER_SOUNDS.wellBeams!} />}
      {!waiting && <SoundAt id={`${moment.key}:fade`} at={moment.at + S.fadeAt} now={now} sound={STRANGER_SOUNDS.wellFade!} />}
      <div class="hb-pieces pg-layer" aria-hidden="true">
        {!waiting && t >= S.ripples[0] && t < S.squeezeAt + 1000 && <WellRipples at={moment.at} />}
        {!waiting && <WellOrb t={t} hand={hand} computer={computer} />}
        <span class="pg-pig sg-fig sg-well-fig" style={figBox(home)} data-anim={anim.anim}>
          <BossMoment key={`${moment.key}:${anim.anim}:${anim.since}`} boss={boss.name} anim={anim.anim} since={waiting ? 0 : moment.at + anim.since} then={waiting || anim.anim !== "wellToss" ? (anim.anim === "wellSqueeze" ? "idle" : undefined) : "think"} />
        </span>
      </div>
    </div>
  );
}

// ---------------- His third ultimate: Soul Blade (Eric, Dec 13) ----------------

/**
 * Where he stands to stab his own piece on a square whose middle is `c` (% of the board): beside it, toward the board's middle (the piece
 * on our left of him, his fire blade's, when it's on the board's left half), at the first of his stabs that keeps his head within `room`
 * above the board and his feet on it: down into it at his knee, up at his head (the board's top ranks), or low at his feet (its bottom
 * rank). His feet (% of the board) at his board size, so his blade's point is in the piece. Pure.
 */
export function soulPlace(c: Pt, room: number): { side: SoulSide; stab: SoulStab; feet: Pt } {
  const side: SoulSide = c.x < 50 ? "L" : "R";
  const at = (stab: SoulStab): Pt => {
    const pt = soulPoint(soulStabPoint(stab), side);
    return { x: r2(c.x - (pt[0] - STRANGER.foot[0]) * PX), y: r2(c.y - (pt[1] - STRANGER.foot[1]) * PX) };
  };
  for (const stab of ["down", "up", "low"] as const) {
    const feet = at(stab);
    if (feet.y - UP * PX >= -room && feet.y <= 100.5) return { side, stab, feet };
  }
  return { side, stab: "low", feet: at("low") };
}

/** His animation at `t` ms into Soul Blade's scene (characters/stranger.ts, by SOUL_SCENE's beats), and when it began. */
export function soulAnim(t: number, side: SoulSide, stab: SoulStab): { anim: string; since: number } {
  const S = SOUL_SCENE;
  const combo = S.leapAt + S.leapMs + 110;
  if (t >= S.backAt) return { anim: "hop", since: S.backAt };
  if (t >= combo) return { anim: "soulCombo", since: combo };
  if (t >= S.leapAt) return { anim: "soulLeap", since: S.leapAt };
  if (t >= S.chargeAt) return { anim: `soulBlaze${side}`, since: S.chargeAt };
  if (t >= S.absorbAt) return { anim: `soulAbsorb${side}`, since: S.absorbAt };
  if (t >= S.tearAt) return { anim: `soulTear${side}`, since: S.tearAt };
  if (t >= S.stab2At - 150) return { anim: `soulSkewer${side}`, since: S.stab2At - 150 };
  if (t >= S.stabAt - 120) return { anim: `soulStab${side}_${stab}`, since: S.stabAt - 120 };
  if (t >= S.drawAt) return { anim: "soulDraw", since: S.drawAt };
  return { anim: "hop", since: 0 };
}

/** A point of his frame (frame px) on the board (%), his feet at `feet` and his size there. */
const onBoard = (feet: Stand, pt: FramePt): Pt => {
  const k = PX * (feet.w / FIG_W);
  return { x: feet.x + (pt[0] - STRANGER.foot[0]) * k, y: feet.y + (pt[1] - STRANGER.foot[1]) * k };
};

/**
 * The board while Soul Blade plays: the position before it, held still, until his first blade goes into his piece; then without his piece
 * (the scene draws it on his blades from then); without your rook too from his landing beside it (the scene draws it under his combo); and
 * the board as it is from his heavy strike, both gone. Null: none playing.
 */
export function soulBoard(blade: { before: string; minor: string; rook: string } | null | undefined, moments: readonly Pick<Moment, "kind" | "at">[], now: number): { fen: string; still: boolean; evalFen: string } | null {
  const m = moments.find((x) => x.kind === "soulblade");
  const S = SOUL_SCENE;
  if (!blade || !m || now >= m.at + S.heavyAt) return null;
  const gone = [...(now >= m.at + S.stabAt ? [blade.minor] : []), ...(now >= m.at + S.leapAt + S.leapMs ? [blade.rook] : [])];
  return { fen: withoutSquares(blade.before, gone), still: true, evalFen: blade.before };
}

/** The tear's line down the middle of a piece: each half a drawing of its own, the board's piece cut along it. */
const TEAR = ["52% 0", "46% 16%", "56% 33%", "45% 51%", "55% 68%", "47% 85%", "52% 100%"] as const;
const HALF_CLIP = {
  left: `polygon(0 0, ${TEAR.join(", ")}, 0 100%)`,
  right: `polygon(${[...TEAR].reverse().join(", ")}, 100% 100%, 100% 0)`,
} as const;
/**
 * The rook's shards: each a piece of its drawing, which way it flies (`dx`, `dy`: % of the board at the end, before it falls a little) and
 * how far it turns. They burst up and out and fall back within about half a square, so none leaves the board at its edge.
 */
const SHARDS = [
  { clip: "polygon(0 0, 45% 0, 40% 40%, 0 50%)", dx: -5, dy: -6, turn: -40 },
  { clip: "polygon(45% 0, 100% 0, 100% 45%, 55% 38%)", dx: 5, dy: -6.5, turn: 35 },
  { clip: "polygon(0 50%, 40% 40%, 50% 70%, 0 100%)", dx: -6.5, dy: -2, turn: -70 },
  { clip: "polygon(55% 38%, 100% 45%, 100% 100%, 60% 72%)", dx: 6.5, dy: -2.5, turn: 60 },
  { clip: "polygon(40% 40%, 55% 38%, 60% 72%, 50% 70%)", dx: 0.5, dy: -8, turn: 120 },
  { clip: "polygon(0 100%, 50% 70%, 60% 72%, 100% 100%)", dx: -1, dy: -1, turn: -25 },
] as const;
const SHATTER_MS = 650;
/** A shard's middle at `u` of its flight from the rook's middle `c`, kept inside the board. */
const shardAt = (c: Pt, sh: (typeof SHARDS)[number], u: number): Pt => ({ x: Math.max(4, Math.min(96, c.x + sh.dx * ease(u))), y: Math.max(4, Math.min(96, c.y + sh.dy * ease(u) + 4 * u * u)) });
/** Each hit's streak across the rook (deg) and the way it knocks the rook (% of the board): the X, the sweep, the rising cut. */
const HIT_LOOK = [
  { deg: 45, knock: 1 },
  { deg: -8, knock: 1.2 },
  { deg: -50, knock: 1 },
] as const;
const HIT_MS = 170;

/** A piece's drawing at `at` (its middle, % of the board), at `k` of a square's size; `extra`: its clip, its look. */
const pieceStyle = (at: Pt, k: number, extra: Record<string, string> = {}) => ({ left: `${r2(at.x - 6.25)}%`, top: `${r2(at.y - 6.25)}%`, scale: String(r2(k)), ...extra });

/**
 * Soul Blade's scene (SOUL_SCENE; Eric, Dec 13): its banner (up through the moment's lead), then his hop from his place to his own piece
 * (soulPlace: beside it, his near blade's side), his draw, his first blade into it, the piece lifted off the board before him on it, his
 * other blade into it, the two pulled apart and the piece torn in two (each half the board's drawing of it, cut along the tear), each half
 * on its blade drawn into it as light, the blades blazing; his leap across the board to your rook, his combo (three quick hits, a streak
 * and a knock on the rook each, then the heavy two-blade strike), the rook shattering, his sheathe and his hop home.
 */
function soulView({ boss, moment, t, now, orientation, banner }: MomentProps) {
  const S = SOUL_SCENE;
  const blade = boss.powers?.stranger?.blade;
  const [minor, rook] = moment.squares ?? (blade ? [blade.minor, blade.rook] : []);
  const piece = (moment.shape ?? blade?.piece) === "n" ? "n" : "b";
  const head = banner(say("boss.soulBlade"), say("boss.soulTrade", { piece: pieceWord(piece) }), "storm", 1);
  if (!minor || !rook) return <div class="power-moment pm-soulblade">{head}</div>;
  const computer = onComputer();
  const home = homeOf(computer, moment.key);
  const place = soulPlace(centreOf(minor, orientation), roomAbove(moment.key));
  const stand: Stand = { ...place.feet, w: FIG_W };
  const by: Stand = { ...finisherStand(rook, orientation, computer), w: FIG_W };
  const waiting = Date.now() < moment.at;
  const flight = STRANGER_HOP.landAt - STRANGER_HOP.upAt;
  const flown = (start: number, ms = flight) => clamp01((t - start - STRANGER_HOP.upAt) / ms);
  // (His leap across the board: higher than a hop, never his head over the board's top.)
  const leapRise = Math.max(0, Math.min(16, Math.min(stand.y, by.y) - UP * PX - 2));
  const feet = waiting
    ? home
    : t >= S.backAt
      ? fly(by, home, hopHeight(home, by, computer), flown(S.backAt))
      : t >= S.leapAt
        ? fly(stand, by, leapRise, flown(S.leapAt, S.leapMs - STRANGER_HOP.upAt))
        : fly(home, stand, hopHeight(home, stand, computer), flown(0));
  const anim = waiting ? { anim: "idle", since: 0 } : soulAnim(t, place.side, place.stab);
  const stage = waiting
    ? "banner"
    : t < S.landAt
      ? "hop"
      : t < S.stabAt
        ? "draw"
        : t < S.liftAt
          ? "stab"
          : t < S.stab2At
            ? "lift"
            : t < S.tearAt
              ? "skewer"
              : t < S.absorbAt
                ? "tear"
                : t < S.chargeAt
                  ? "absorb"
                  : t < S.leapAt
                    ? "charge"
                    : t < S.hits[0]!
                      ? "leap"
                      : t < S.heavyAt
                        ? "combo"
                        : t < S.backAt
                          ? "shatter"
                          : t < S.homeAt
                            ? "back"
                            : "done";
  const his = boss.crowdSide === "w" ? "b" : "w";
  const minorCode = `${COLOR[his]} ${PIECE_WORD[piece]}`;
  const rookCode = `${COLOR[boss.crowdSide]} rook`;
  const sq = centreOf(minor, orientation);
  const held = onBoard(stand, soulPoint(SOUL_HOLD, place.side));
  const jolt = (at: number, by: number) => (t >= at && t < at + 140 ? by * Math.sin(((t - at) / 140) * Math.PI * 3) * (1 - (t - at) / 140) : 0);
  // His piece whole: on its square as his blade goes in, swung up before him, held there as his other blade goes in.
  const whole: Pt | null = waiting || t < S.stabAt || t >= S.tearAt ? null : t < S.liftAt ? { x: sq.x + jolt(S.stabAt, 0.9), y: sq.y } : t < S.liftAt + S.liftMs ? { x: lerp(sq.x, held.x, ease((t - S.liftAt) / S.liftMs)), y: lerp(sq.y, held.y, ease((t - S.liftAt) / S.liftMs)) - 4 * Math.sin(Math.PI * clamp01((t - S.liftAt) / S.liftMs)) } : { x: held.x + jolt(S.stab2At, 0.8), y: held.y };
  // Its two halves: pulled apart onto the blades' points, then drawn down each blade as light into its guard.
  const halves = (["fire", "ice"] as const).map((kind) => {
    if (waiting || t < S.tearAt || t >= S.absorbAt + S.absorbMs) return null;
    const pose = t < S.absorbAt ? SOUL_POSES.tear : SOUL_POSES.absorb;
    const sw = swordsOf(pose)[kind]!;
    const u = t < S.absorbAt ? 0 : clamp01((t - S.absorbAt) / S.absorbMs);
    const end = onBoard(stand, alongBlade(sw.at, sw.deg, lerp(SOUL_ON_BLADE, 7, ease(u))));
    const pull = clamp01((t - S.tearAt) / S.tearMs);
    const at = t < S.absorbAt ? { x: lerp(held.x, end.x, ease(pull)), y: lerp(held.y, end.y, ease(pull)) } : end;
    // (Lit from the tear on, so each half reads as his against the pieces behind it.)
    return { kind, at, k: lerp(0.85, 0.3, u), glow: 0.3 + 0.7 * u, gone: clamp01((u - 0.55) / 0.45) };
  });
  // The light running down each blade into its guard as its half goes in.
  const motes =
    !waiting && t >= S.absorbAt && t < S.absorbAt + S.absorbMs + 250
      ? (["fire", "ice"] as const).flatMap((kind) => {
          const sw = swordsOf(SOUL_POSES.absorb)[kind]!;
          return [0, 1, 2, 3, 4].map((i) => {
            const u = ((t - S.absorbAt) / 420 + i / 5) % 1;
            const fade = clamp01((S.absorbAt + S.absorbMs + 250 - t) / 250);
            return { kind, i, at: onBoard(stand, alongBlade(sw.at, sw.deg, lerp(SOUL_ON_BLADE + 4, 5, u))), o: r2(Math.sin(Math.PI * u) * fade) };
          });
        })
      : [];
  // Your rook under his combo: knocked by each hit and flashing white, until the heavy strike shatters it.
  const rk = centreOf(rook, orientation);
  const away = Math.sign(rk.x - by.x) || 1;
  const comboOn = !waiting && t >= S.leapAt + S.leapMs && t < S.heavyAt;
  const hitNow = S.hits.findIndex((h) => t >= h && t < h + HIT_MS);
  const knock = S.hits.reduce((n, h, i) => n + jolt(h, HIT_LOOK[i]!.knock * away), 0);
  const shatter = !waiting && t >= S.heavyAt && t < S.heavyAt + SHATTER_MS ? (t - S.heavyAt) / SHATTER_MS : -1;
  const flashAt = (at: number, ms: number) => (t >= at && t < at + ms ? 1 - (t - at) / ms : 0);
  const stabFlash = Math.max(flashAt(S.stabAt, 220), flashAt(S.stab2At, 220));
  return (
    <div class="power-moment pm-soulblade" data-stage={stage} data-square={minor} data-rook={rook} data-side={place.side} data-stab={place.stab}>
      <WellMusic />
      {head}
      {!waiting && <SoundAt id={`${moment.key}:shatter`} at={moment.at + S.heavyAt + 40} now={now} sound={STRANGER_SOUNDS.bladeShatter!} />}
      <div class="hb-pieces pg-layer" aria-hidden="true">
        {whole && <piece class={`pg-piece sg-soul ${minorCode}`} data-piece="whole" style={pieceStyle(whole, 1)} />}
        {stabFlash > 0 && whole && <span class="sg-burst sg-burst-soul" style={{ left: `${r2(whole.x - 7)}%`, top: `${r2(whole.y - 7)}%`, width: "14%", opacity: String(r2(stabFlash)), scale: String(r2(1.4 - 0.6 * stabFlash)) }} />}
        {halves.map((h) =>
          h ? (
            <piece
              key={h.kind}
              class={`pg-piece sg-soul sg-soul-half sg-soul-${h.kind} ${minorCode}`}
              data-piece={h.kind === "fire" ? "left" : "right"}
              style={pieceStyle(h.at, h.k, { clipPath: h.kind === "fire" ? HALF_CLIP.left : HALF_CLIP.right, opacity: String(r2(1 - h.gone)), filter: `brightness(${r2(1 + 2.2 * h.glow)}) drop-shadow(0 0 ${r2(0.4 + 1.6 * h.glow)}cqw ${h.kind === "fire" ? "#ffb04a" : "#8fe6ff"})` })}
            />
          ) : null,
        )}
        {motes.map((m) => (m.o > 0 ? <span key={`${m.kind}${m.i}`} class={`sg-mote sg-mote-${m.kind}`} style={{ left: `${r2(m.at.x)}%`, top: `${r2(m.at.y)}%`, opacity: String(m.o) }} /> : null))}
        {comboOn && <piece class={`pg-piece sg-soul ${rookCode}`} data-piece="rook" style={pieceStyle({ x: rk.x + knock, y: rk.y }, 1, hitNow >= 0 ? { filter: `brightness(${r2(1 + 2.5 * flashAt(S.hits[hitNow]!, HIT_MS))})` } : {})} />}
        {comboOn && hitNow >= 0 && <span class="sg-streak" style={{ left: `${r2(rk.x - 10)}%`, top: `${r2(rk.y - 0.6)}%`, rotate: `${HIT_LOOK[hitNow]!.deg}deg`, opacity: String(r2(flashAt(S.hits[hitNow]!, HIT_MS))) }} />}
        {shatter >= 0 &&
          SHARDS.map((sh, i) => (
            <piece
              key={i}
              class={`pg-piece sg-soul sg-shard ${rookCode}`}
              style={pieceStyle(shardAt(rk, sh, shatter), 1, { clipPath: sh.clip, rotate: `${r2(sh.turn * shatter)}deg`, opacity: String(r2(1 - shatter * shatter)) })}
            />
          ))}
        {shatter >= 0 && <span class="sg-burst sg-burst-heavy" style={{ left: `${r2(rk.x - 11)}%`, top: `${r2(rk.y - 11)}%`, width: "22%", opacity: String(r2(1 - shatter)), scale: String(r2(0.5 + shatter)) }} />}
        <span class="pg-pig sg-fig" style={figBox(feet)} data-anim={anim.anim}>
          <BossMoment key={`${moment.key}:${anim.anim}:${anim.since}`} boss={boss.name} anim={anim.anim} since={waiting ? 0 : moment.at + anim.since} then="idle" />
        </span>
      </div>
    </div>
  );
}

/**
 * His lines for Soul Blade (STRANGER_BLADE_LINES as he lands by his piece, STRANGER_BLADE_FALL_LINES as your rook falls): by the event's
 * pick from the seed, the same on every screen, and never the same one twice running on this device (Eric, Dec 13: "every boss needs
 * multiple lines for ults and stuff, because otherwise it gets stale"): a pick that was this device's last for that set takes the next one.
 * Kept by the moment's key, so a moment said again keeps its line.
 */
const soulSaid = new Map<string, string>();
const soulLast: Record<string, number> = {};
export function soulLine(set: readonly string[], name: string, m: Pick<Moment, "pick" | "key">): string {
  const key = `${name}:${m.key}`;
  const had = soulSaid.get(key);
  if (had) return had;
  let i = (m.pick ?? hash(m.key)) % set.length;
  if (soulLast[name] === i) i = (i + 1) % set.length;
  soulLast[name] = i;
  soulSaid.set(key, set[i]!);
  if (soulSaid.size > 20) soulSaid.delete(soulSaid.keys().next().value!);
  return set[i]!;
}

// ---------------- His other passive: the Cyclone (Eric, Dec 13) ----------------

/**
 * The Cyclone's art (Eric, Dec 13: "turns into a green lightning twister ... debris while he's spinning"), drawn once, offline, in the
 * storm's pixel size and style (`python3 scripts/cyclone-art/render.py <dir> pack packages/app/src/characters`), and only played back
 * here. The twister's sheet (`stranger-cyclone.webp`, `cols` frames a row of `w` x `h`): `open` frames (it rises out of the square), a
 * `loop` (it spins, its lightning flickering), `close` frames (it winds down into the square), all at `fps`; its foot (`footX`, `footY`
 * in its frame) on the square. The poof's (`stranger-poof.webp`, one row of `poof.px` cells): `poof.frames` at `poof.fps`. A board is
 * `board` px of their pixels.
 */
export const CYCLONE_ART = { w: 72, h: 100, cols: 9, fps: 12, open: 8, loop: 12, close: 7, footX: 36, footY: 88, board: 250 / 1.24, poof: { px: 48, frames: 9, fps: 18 } } as const;
const TW_ROWS = Math.ceil((CYCLONE_ART.open + CYCLONE_ART.loop + CYCLONE_ART.close) / CYCLONE_ART.cols);

/**
 * The twister's frame in its sheet at `t` ms into the scene (CYCLONE_SCENE), or -1 (none): its rise from his spin, its loop from the
 * scene's clock (so its wind-down's first frame follows a loop's last), its wind-down from `windAt`.
 */
export function twisterFrame(t: number): number {
  const A = CYCLONE_ART;
  const S = CYCLONE_SCENE;
  if (t < S.spinAt) return -1;
  if (t >= S.windAt) {
    const g = Math.floor(((t - S.windAt) * A.fps) / 1000);
    return g < A.close ? A.open + A.loop + g : -1;
  }
  const f = Math.floor(((t - S.spinAt) * A.fps) / 1000);
  return f < A.open ? f : A.open + ((f - A.open) % A.loop);
}

/**
 * His spin (Eric: "starts spinning on the square"): how far round he has turned at `t` (turns), faster and faster from `spinAt` until
 * the twister hides him at `twisterAt` (1 to 6 turns a second), and slowing to a stop as it winds down (from `windAt`, over SPIN_DOWN).
 */
const SPIN_DOWN = 500;
export function spinTurns(t: number): number {
  const S = CYCLONE_SCENE;
  const up = (S.twisterAt - S.spinAt) / 1000;
  const turns = (u: number, d: number, v0: number, v1: number) => d * (v0 * u + ((v1 - v0) * u * u) / 2);
  const spun = (at: number) => turns(clamp01((at - S.spinAt) / (up * 1000)), up, 1, 6) + Math.max(0, (at - S.twisterAt) / 1000) * 6;
  if (t < S.spinAt) return 0;
  if (t < S.windAt) return spun(t);
  return spun(S.windAt) + turns(clamp01((t - S.windAt) / SPIN_DOWN), SPIN_DOWN / 1000, 6, 0);
}

/**
 * The room above the board (% of its width) up to the boss bar's bottom edge where the bar is above it (so the twister never covers his
 * name or the moves left: the review of #1401, S2), else up to the window's top (little on a computer, whose board's top is near the
 * window's), measured once a moment from the boxes, less a margin. Where there's none to measure (a test): a phone's.
 */
const rooms = new Map<string, number>();
function roomAbove(key: string): number {
  if (typeof document === "undefined") return 26;
  const id = `${key}:${window.innerWidth}x${window.innerHeight}`;
  const had = rooms.get(id);
  if (had !== undefined) return had;
  const board = (document.querySelector(".board-wrap .hb-board") ?? document.querySelector(".board-wrap .power-board"))?.getBoundingClientRect();
  const bar = document.querySelector(".boss-bar")?.getBoundingClientRect();
  const top = board && bar?.height && bar.bottom <= board.top ? bar.bottom : 0;
  const room = board?.width ? Math.max(0, ((board.top - top) / board.width) * 100 - 1) : 26;
  rooms.set(id, room);
  if (rooms.size > 8) rooms.delete(rooms.keys().next().value!);
  return room;
}

/**
 * The twister's foot and its scale (and his), for the piece on a square whose middle is `c` (% of the board): on the square, drawn
 * smaller near the board's top so his head and the twister's top stay within the room above it (`room`), down to CY_MIN; past that,
 * stood only as far down the square's file as it must be (a computer's top rank), the pieces still flying out to their own squares.
 */
const CY_MIN = 0.6;
const CY_NEED = (CYCLONE_ART.footY / CYCLONE_ART.board) * 100;
export function cyclonePlace(c: Pt, room: number): { foot: Pt; k: number } {
  const y = c.y + 2;
  const k = Math.max(CY_MIN, Math.min(1, (y + room) / CY_NEED));
  return { foot: { x: c.x, y: Math.max(y, CY_NEED * k - room) }, k };
}

/** The twister on its square at `t` (its foot `foot`, % of the board; `k` its scale): one frame of its sheet. */
function Twister({ t, foot, k }: { t: number; foot: Pt; k: number }) {
  const A = CYCLONE_ART;
  const f = twisterFrame(t);
  if (f < 0) return null;
  const w = (A.w / A.board) * 100 * k;
  const h = (A.h / A.board) * 100 * k;
  const col = f % A.cols;
  const row = Math.floor(f / A.cols);
  return (
    <span
      class="sg-twister"
      data-frame={f}
      style={{
        left: `${r2(foot.x - (A.footX / A.w) * w)}%`,
        top: `${r2(foot.y - (A.footY / A.h) * h)}%`,
        width: `${r2(w)}%`,
        height: `${r2(h)}%`,
        backgroundImage: `url(${cycloneUrl})`,
        backgroundSize: `${A.cols * 100}% ${TW_ROWS * 100}%`,
        backgroundPosition: `${r2((col / (A.cols - 1)) * 100)}% ${r2((row / (TW_ROWS - 1)) * 100)}%`,
      }}
    />
  );
}

/** A poof on `square` from `at` (wall clock): its sheet's frames, then nothing. Its size: a square and a half or so. */
function Poof({ square, at, now, orientation }: { square: string; at: number; now: number; orientation: Orientation }) {
  const P = CYCLONE_ART.poof;
  const f = Math.floor(((now - at) * P.fps) / 1000);
  if (f < 0 || f >= P.frames) return null;
  const c = centreOf(square, orientation);
  const w = (P.px / CYCLONE_ART.board) * 100;
  return <span class="sg-poof" data-square={square} data-frame={f} style={{ left: `${r2(c.x - w / 2)}%`, top: `${r2(c.y - w / 2)}%`, width: `${r2(w)}%`, backgroundImage: `url(${poofUrl})`, backgroundSize: `${P.frames * 100}% 100%`, backgroundPosition: `${r2((f / (P.frames - 1)) * 100)}% 0` }} />;
}

/** The poof's peak (ms after it begins): the piece under it is gone from the board from then. */
export const POOF_PEAK = 150;

/** The Cyclone's sheets, fetched once a battle that brings it shows (so its first frame is never an empty box). */
let cycloneWarm = false;
function warmCyclone(): void {
  if (cycloneWarm || typeof Image === "undefined") return;
  cycloneWarm = true;
  for (const url of [cycloneUrl, poofUrl]) new Image().src = url;
}

/** Where the three pieces fly from: the twister's middle (`foot`, % of the board; `k` its scale). */
const twisterMiddle = (foot: Pt, k: number): Pt => ({ x: foot.x, y: foot.y - ((CYCLONE_ART.footY / CYCLONE_ART.board) * 100 * k) / 2 });

/** A flung piece's place and look at `t` ms into the scene: out of the twister's middle on an arc to its square, materializing. */
const flungStyle = (from: Pt, square: string, i: number, o: Orientation, t: number) => {
  const S = CYCLONE_SCENE;
  const u = clamp01((t - S.splitAt - i * 70) / (S.flyMs - 140));
  const to = centreOf(square, o);
  const at = arc(from, to, 9, ease(u));
  return { left: `${r2(at.x - 6.25)}%`, top: `${r2(at.y - 6.25)}%`, opacity: String(r2(clamp01(u * 3))), scale: String(r2(0.4 + 0.6 * clamp01(u * 1.6))) };
};

/**
 * The Cyclone's scene (CYCLONE_SCENE; Eric, Dec 13: "he jumps behind the piece, starts spinning on the square where the piece was, turns
 * into a green lightning twister ... the pieces materialize from the twister and get put into the new spots"): its banner (up through
 * the moment's lead, as his storm's); his hop from his place to just behind the piece (the finisher's hop); his spin, faster and faster,
 * as the twister rises out of the square round him and takes the piece in (the board without it from then: cycloneBoard); the three
 * pieces flung out of it onto their squares, each materializing; the twister winding down, his spin slowing to a stop, and his hop home.
 * Nothing tells which piece is real: all three are drawn the same, and the board's own drawing takes each back as it lands.
 */
function cycloneView({ boss, moment, t, now, orientation, banner }: MomentProps) {
  const S = CYCLONE_SCENE;
  const cy = boss.powers?.stranger?.cyclone;
  const from = moment.square ?? cy?.from;
  const landed = moment.squares ?? cy?.landed ?? [];
  // (Its banner whatever else is known: the scene needs the piece's square.)
  if (!from) return <div class="power-moment pm-cyclone">{banner(say("boss.cyclone"), say("boss.cycloneWhat"), "storm", 1)}</div>;
  warmCyclone();
  const computer = onComputer();
  const home = homeOf(computer, moment.key);
  const c = centreOf(from, orientation);
  const { foot, k } = cyclonePlace(c, roomAbove(moment.key));
  const stand: Stand = { x: foot.x, y: foot.y - 3.5, w: FIG_W * k };
  const waiting = Date.now() < moment.at;
  const flight = STRANGER_HOP.landAt - STRANGER_HOP.upAt;
  const rise = hopHeight(home, stand, computer);
  const flown = (start: number) => clamp01((t - start - STRANGER_HOP.upAt) / flight);
  const going = t >= S.backAt;
  const feet = waiting ? home : going ? fly(stand, home, rise, flown(S.backAt)) : fly(home, stand, rise, flown(0));
  const anim = waiting ? { anim: "idle", since: 0 } : going ? { anim: "hop", since: S.backAt } : t < S.spinAt ? { anim: "hop", since: 0 } : { anim: "idle", since: S.spinAt };
  // (His spin: his figure turning on the spot (its width the cosine of how far round he is), gone into the twister, back as it winds down.)
  const spinning = !waiting && t >= S.spinAt && t < S.backAt;
  const turn = Math.cos(2 * Math.PI * spinTurns(t));
  const seen = !spinning ? 1 : t < S.windAt ? 1 - clamp01((t - (S.twisterAt - 250)) / 250) : clamp01((t - S.windAt - 150) / 300);
  const box = figBox(feet);
  const sx = spinning ? Math.sign(turn || 1) * Math.max(0.08, Math.abs(turn)) : 1;
  const scale = Number(box.scale);
  const stage = waiting ? "banner" : t < S.landAt ? "hop" : t < S.twisterAt ? "spin" : t < S.splitAt ? "twister" : t < S.splitAt + S.flyMs ? "split" : t < S.backAt ? "wind" : t < S.homeAt ? "back" : "done";
  const mid = twisterMiddle(foot, k);
  const flying = !waiting && t >= S.splitAt && t < S.splitAt + S.flyMs;
  const code = `${COLOR[boss.crowdSide === "w" ? "b" : "w"]} ${PIECE_WORD[moment.shape ?? cy?.piece ?? "q"] ?? "queen"}`;
  return (
    <div class="power-moment pm-cyclone" data-stage={stage} data-square={from}>
      {banner(say("boss.cyclone"), say("boss.cycloneWhat"), "storm", 1)}
      {!waiting && <SoundAt id={`${moment.key}:spin`} at={moment.at + S.spinAt} now={now} sound={STRANGER_SOUNDS.cycloneSpin!} />}
      {!waiting && <SoundAt id={`${moment.key}:crackle`} at={moment.at + S.twisterAt} now={now} sound={STRANGER_SOUNDS.cycloneCrackle!} />}
      {!waiting && <SoundAt id={`${moment.key}:crackle2`} at={moment.at + S.twisterAt + 750} now={now} sound={STRANGER_SOUNDS.cycloneCrackle!} />}
      {!waiting && <SoundAt id={`${moment.key}:split`} at={moment.at + S.splitAt} now={now} sound={STRANGER_SOUNDS.cycloneSplit!} />}
      {!waiting && <SoundAt id={`${moment.key}:wind`} at={moment.at + S.windAt} now={now} sound={STRANGER_SOUNDS.cycloneWind!} />}
      <div class="hb-pieces pg-layer" aria-hidden="true">
        {/* (The piece on its square until the twister takes it in is the board's own drawing: cycloneBoard.) */}
        {!waiting && <Twister t={t} foot={foot} k={k} />}
        {flying && landed.map((sq, i) => <piece key={sq} class={`pg-piece sg-flung ${code}`} data-to={sq} style={flungStyle(mid, sq, i, orientation, t)} />)}
        {/* (Always drawn, see-through while the twister hides him: a computer's own figure beside the board hides only while a moment draws
            his: styles.css, `.boss-moment`.) */}
        <span class="pg-pig sg-fig" style={{ ...box, ...(spinning ? { scale: `${r2(scale * sx)} ${r2(scale)}`, opacity: String(r2(seen)) } : {}) }} data-anim={anim.anim}>
          <BossMoment key={`${moment.key}:${anim.anim}:${anim.since}`} boss={boss.name} anim={anim.anim} since={waiting ? 0 : moment.at + anim.since} then="idle" />
        </span>
      </div>
    </div>
  );
}

/** His line as the three pieces fly out (`STRANGER_CYCLONE_LINES`), picked by the moment's key, the same everywhere. */
const cycloneLine = (_kit: unknown, m: Pick<Moment, "key">): string => notTwice(STRANGER_CYCLONE_LINES, m.key, hash(m.key));
/** His line as a fake you took vanishes (`STRANGER_POOF_LINES`), by the event's pick from the seed (never the one said last), the same everywhere. */
const poofLine = (_kit: unknown, m: Pick<Moment, "pick" | "key">): string => notTwice(STRANGER_POOF_LINES, m.key, m.pick ?? hash(m.key));

/** A fake of his Cyclone you took: it vanishes in a green poof where your piece took it, with its own sound. */
function cyclonePoofView({ moment, now, orientation }: MomentProps) {
  if (!moment.square) return null;
  warmCyclone();
  return (
    <div class="power-moment pm-stay pm-cyclone-poof" data-square={moment.square}>
      <SoundAt id={`${moment.key}:poof`} at={moment.at} now={now} sound={STRANGER_SOUNDS.cyclonePoof!} />
      <div class="hb-pieces pg-layer" aria-hidden="true">
        <Poof square={moment.square} at={moment.at} now={now} orientation={orientation} />
      </div>
    </div>
  );
}

/** His Cyclone's fakes left vanish: a poof on each, one a moment after the other (the board shows them until each poof's peak: cycloneBoard). */
const GONE_STEP = 90;
function cycloneGoneView({ moment, now, orientation }: MomentProps) {
  const squares = moment.squares ?? [];
  warmCyclone();
  return (
    <div class="power-moment pm-stay pm-cyclone-gone" data-squares={squares.join(" ")}>
      <SoundAt id={`${moment.key}:poof`} at={moment.at} now={now} sound={STRANGER_SOUNDS.cyclonePoof!} />
      <div class="hb-pieces pg-layer" aria-hidden="true">
        {squares.map((sq, i) => (
          <Poof key={sq} square={sq} at={moment.at + i * GONE_STEP} now={now} orientation={orientation} />
        ))}
      </div>
    </div>
  );
}

/**
 * The board while the Cyclone plays: the position before it (the piece on its own square alone) until the twister takes it in; then
 * without any of the three until they land; then the board as it is. While its fakes vanish (cycloneGone): each still on its square
 * until its poof's peak, his move's screen before it too. Null: neither playing.
 */
export function cycloneBoard(boss: Pick<BossView, "crowdSide" | "powers">, moments: readonly Pick<Moment, "kind" | "at" | "squares" | "square" | "shape">[], now: number, fen: string): { fen: string; still: boolean; evalFen?: string } | null {
  const m = moments.find((x) => x.kind === "cyclone");
  if (m) {
    const landed = m.squares ?? boss.powers?.stranger?.cyclone?.landed ?? [];
    const own = m.square ?? landed[0];
    if (landed.length && own && now < m.at + CYCLONE_SCENE.splitAt + CYCLONE_SCENE.flyMs) {
      const before = withoutSquares(fen, landed.filter((sq) => sq !== own));
      return { fen: now < m.at + CYCLONE_SCENE.twisterAt ? before : withoutSquares(fen, landed), still: true, evalFen: before };
    }
  }
  const g = moments.find((x) => x.kind === "cycloneGone");
  const his = boss.crowdSide === "w" ? "b" : "w";
  if (g?.squares?.length && g.shape) {
    const left = g.squares.filter((sq, i) => now < g.at + i * GONE_STEP + POOF_PEAK && !pieceAt(fen, sq));
    if (left.length) return { fen: left.reduce((f, sq) => withPiece(f, sq, { color: his, type: g.shape! }), fen), still: false };
  }
  return null;
}

/** His line as his hands go out (his own, for this move; `STRANGER_WELL_LINES`), picked by the moment's key, the same everywhere. */
const wellLine = (_kit: unknown, m: Pick<Moment, "key">): string => notTwice(STRANGER_WELL_LINES, m.key, hash(m.key));

export const STRANGER_UI = {
  id: "stranger",
  // (When his ultimate in play is Gravity Well or Soul Blade, at the start of his turn: its name and when it comes. The view's `ult` is the
  // next to come, so on a tower floor with two (Dec 14) the warning names the second once the first is over; the storm: the default.)
  ultimate: Object.assign(ultimate("boss.ultStorm"), {
    in: (boss: BossView) => {
      const ult = boss.powers?.stranger?.ult;
      return ult === "gravity" ? ultimate("boss.ultGravity", "boss.afterYourMove") : ult === "soulblade" ? ultimate("boss.ultSoul", "boss.afterYourMove") : null;
    },
  }),
  moments: {
    frostfire: { order: 0, kit: "power", appearAt: (m, square) => (m.square === square ? m.at + FREEZE.iceAt : undefined), view: strikeMoment },
    frostfireBurn: { order: 0, kit: "power", dock: (m) => (m.fizzled?.length ? dockSay("boss.fireSpared") : dockSay(m.shape ? "boss.squareBurnt" : "boss.squareBurntEmpty")), view: burnMoment },
    // (His finisher, while he still thinks: strangerTurnMoments. No banner: his move is an ordinary capture.)
    finisher: { order: 2, dock: (m) => dockSay("boss.falls", { piece: pieceWord(m.shape ?? "n") }), view: finisherMoment },
    // His storm: its opening scene (his banner, his leap, the swords in the board), then each of its turns as it begins, and a fire
    // turn's burn as your move lands.
    storm: { order: 1, kit: "ultimate", lineAt: STORM_SCENE.fireAt, view: stormView },
    // (The dock's words after his name, short enough to be whole on a 360 px phone: refused.ts STORM_SHORT; through your turn, STORM_LINES.)
    stormIce: { order: 2, appearAt: iceFrom, dock: (m) => (m.squares?.length ? dockTold(STORM_SHORT.ice) : dockSay("boss.stormSwirls")), view: stormIceMoment },
    stormFire: { order: 2, appearAt: fireFrom, dock: (m) => (m.squares?.length ? dockTold(STORM_SHORT.fire) : dockSay("boss.stormSwirls")), view: stormFireMoment },
    stormBurn: { order: 0, dock: (m) => dockSay(m.fizzled?.length ? "boss.pieceSpared" : "boss.marksBurnt"), view: stormBurnMoment },
    // Gravity Well, at the start of his turn before his move: its own screen (as the Big Bounce's).
    // (No `kit`: his ultimate's animation is his storm's leap off his place; here he stays where he stands (Eric: "he doesn't need to
    // move from his starting position") and its scene plays his own poses (wellAnim). His line as his hands go out; an ultimate's,
    // so it cuts in. The dock's words whole on a 360 px phone, as STORM_SHORT's.)
    gravity: { order: 3, dock: () => dockSay("boss.pulledIn"), own: (boss) => wellNow(boss), line: wellLine, lineAt: WELL_SCENE.handsAt, priority: () => CRITICAL, view: wellView },
    // Soul Blade, at the start of his turn before his move (no `kit`: its scene draws his hops and his blades).
    soulblade: {
      order: 3,
      dock: () => dockSay("boss.rookTraded"),
      line: (_kit, m) => soulLine(STRANGER_BLADE_LINES, "begin", m),
      lineAt: SOUL_SCENE.landAt,
      lineLater: { at: SOUL_SCENE.heavyAt, line: (_kit, m) => soulLine(STRANGER_BLADE_FALL_LINES, "fall", m) },
      priority: () => CRITICAL,
      view: soulView,
    },
    // His Cyclone, at the start of his turn before his move (no `kit`: its scene draws his hop and his spin, as his finisher's does); his
    // line as the pieces fly out. A fake you took, at the start of his turn, his line with its poof; the fakes vanishing.
    cyclone: { order: 3, dock: () => dockSay("boss.oneReal"), line: cycloneLine, lineAt: CYCLONE_SCENE.splitAt, view: cycloneView },
    cyclonePoof: { order: 0, dock: () => dockSay("boss.fake"), line: poofLine, lineAt: POOF_PEAK, view: cyclonePoofView },
    cycloneGone: { order: 1, dock: () => dockSay("boss.fakesFade"), view: cycloneGoneView },
  },
  // The frozen piece's ice (the characters' iceOverlay, as Ginger's freeze), and on the flee turn its tile ablaze, its countdown 1.
  board: ({ boss, p, board, orientation, now, appearAt, moments }) => {
    const crowd = (sq: string) => pieceAt(board, sq)?.color === boss.crowdSide;
    const iced = p.iced.filter(crowd);
    const fx = EFFECTS.iceOverlay;
    const st = p.stranger?.strike ?? null;
    const flee = st && p.turn > st.frozenUntil && p.turn <= st.burnAt ? st.square : null;
    // (His storm: its ring and its rift while its turns run (and through its opening scene), a soft dim round the board, and a fire
    // turn's marked squares ablaze.)
    const { at: scene, ahead } = sceneOf(moments, now);
    // (Gravity Well's dome, from its beams to the end of its fade; its sheet fetched as a battle that brings it shows.)
    if (p.stranger?.passive === "cyclone") warmCyclone();
    if (p.stranger?.ult === "gravity" && !p.stranger.well) {
      sheetOf("well");
      sheetOf("ripple");
    }
    const wellAt = moments.find((x) => x.kind === "gravity")?.at;
    const pulling = wellAt !== undefined && !!p.stranger?.well?.moves.length && now >= wellAt + WELL_SCENE.pulses[0] && now < wellAt + WELL_SCENE.squeezeAt + WELL_SCENE.landMs;
    const dome = wellAt !== undefined && !boss.result && now >= wellAt + WELL_SCENE.beamsAt && now < wellAt + WELL_SCENE.fadeAt + WELL_SCENE.fadeMs;
    const storm = !ahead && !boss.result && (scene !== null || (!!p.stranger?.storm && stormOn(p.stranger, p.turn)));
    const pick = p.stranger?.pick;
    const lead = scene === null && pick?.turn === p.turn ? pick.kind : null;
    // (The rift heals a little each turn of the storm: whole on its first.)
    const stage = p.stranger?.storm ? Math.max(0, p.turn - p.stranger.storm.at) : 0;
    // (Burnt as your move landed: the marks go, and the burn's moment plays on their squares.)
    const burnt = p.stranger?.scorch?.at === pick?.turn;
    const marks = pick?.kind === "fire" && pick.turn === p.turn && !burnt ? pick.squares.filter((sq) => now >= appearAt(sq)) : [];
    return {
      under: storm ? <StormRift scene={scene} stage={stage} /> : undefined,
      over: (
        <>
          {storm && <StormRing scene={scene} lead={lead} />}
          {pulling && <WellPulled moves={p.stranger!.well!.moves} t={now - wellAt} orientation={orientation} />}
          {dome && <WellDome at={wellAt} />}
          {marks.length > 0 && <BoardEffects items={marks.map((square) => ({ square, name: "fireTile" as const, anim: "stage3", since: 0 }))} orientation={orientation} class="pw-fire-board" />}
          {marks.map((sq) => (
            <span key={`storm-${sq}`} class="pw-fire stage-3 pw-storm-fire" style={onSquare(sq, orientation)} data-square={sq} data-stage={3}>
              <b class="pw-count">1</b>
            </span>
          ))}
          {flee && <BoardEffects items={[{ square: flee, name: "fireTile", anim: "stage3", since: 0 }]} orientation={orientation} class="pw-fire-board" />}
          {flee && (
            <span key={`frostfire-${flee}`} class="pw-fire stage-3 pw-frostfire" style={onSquare(flee, orientation)} data-square={flee} data-stage={3}>
              <b class="pw-count">1</b>
            </span>
          )}
          {iced.map((sq) => {
            const t = appearAt(sq);
            if (now < t) return null;
            return (
              <span key={`ice-${sq}`} class="pw-ice" style={onSquare(sq, orientation)} data-square={sq}>
                <SpriteAnim ch={fx.ch} anim={fx.start!} then={fx.loop} since={t} sounds={fx.sounds} id={sq} />
              </span>
            );
          })}
        </>
      ),
    };
  },
  turnMoments: (b) => strangerTurnMoments(b),
  // (His finisher, while he thinks: his move on the board from the moment it kills your piece, until his move shows; his storm's scene:
  // the pieces it nudges aside off the board. Under everyone's board.)
  shownBoard: ({ boss, moments, now, fen, orientation }) => {
    // (Gravity Well: the position before it until its pieces land.)
    const well = wellBoard(boss.powers?.stranger?.well, moments, now);
    if (well) return well;
    // (Soul Blade: the position before it, his piece gone as his blade goes in, your rook as he lands by it, until his heavy strike.)
    const soul = soulBoard(boss.powers?.stranger?.blade, moments, now);
    if (soul) return soul;
    // (The Cyclone: the position before it until the twister takes the piece, then none of the three until they land; its fakes until
    // their poofs.)
    const cy = cycloneBoard(boss, moments, now, fen);
    if (cy) return cy;
    const shown = strangerBoard(boss, moments, now, fen, orientation);
    return shown ? { ...shown, under: true } : null;
  },
  // (His finisher's board art: his square's fire and ice, a piece burning.)
  prewarm: (ch) => {
    if (ch.id === "stranger") prewarmStranger();
  },
} satisfies BossUi;
