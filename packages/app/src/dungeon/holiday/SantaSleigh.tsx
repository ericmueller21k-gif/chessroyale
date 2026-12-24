/**
 * Santa's Ultimate Sleigh Ride on the board (his ultimate; the rules: chess bosses/santa.ts, its beats SLEIGH_RIDE). Eric, Dec 18:
 * "it's got to have reindeer ... 2 reindeer next to each other that pull it", and Santa "grabbing the reins of the reindeer ... as
 * he's moving across the board". His two reindeer pull the empty sleigh in from the left along his side of the board and stop; he
 * jumps in and takes the reins; two of his pawns and one more of his pieces hop on; they gallop off the right edge, come back in a row
 * lower, and his riders drop off onto their new squares as the sleigh glides by. Then he is back in his spot and plays his move.
 *
 * The rules picked who rides and where they land before any of this (`powers.ride`); this only shows it. The board under it
 * (`rideBoard`) is the position before the ride, each rider off its square from the beat it hops and on its new one once it has
 * landed. A hat rides with its pawn (`hatsDuringRide`: SantaHats.tsx draws it on the board, this file on the pawn in the air and in its seat).
 *
 * The frame rate (Eric's rule: load it once, redraw nothing):
 * - Every drawing is made once and drawn ahead as his battle shows (`prewarmSleigh`): the sleigh, the team, the reins and his pose at
 *   the reins. While the ride plays only two small canvases change, a few times a second: the team's gallop and Santa.
 * - The sleigh, its team, the reins, Santa and his seated riders are one box (`ss-rig`) moved by one CSS animation a leg, on the
 *   compositor (`translate`). A rider in the air is one element with its own. Nothing is measured, and no style is written per frame.
 * - The screen draws again every frame, so everything here is built once per beat (`stageOf`) and handed back as it was until the
 *   next beat; an animation's delay is set once, from the moment its leg or its piece was first drawn (a delay set anew each frame
 *   retimes a running animation: Birdie.tsx `Timed`).
 */
import { t as say } from "../../i18n/index.ts";
import { dockSay } from "../../dock-lines.ts";
import { ultimate } from "../../boss-words.ts";
import type { ComponentChildren } from "preact";
import { useContext, useMemo, useState } from "preact/hooks";
import { SLEIGH_RIDE, withPiece, withoutPiece } from "@chessroyale/chess";
import type { RideResult, SantaHats } from "@chessroyale/core";
import { BoardTurn } from "../../board-view.ts";
import { SANTA } from "../../characters/santa.ts";
import { BossMoment, SpriteAnim, artSteps, prewarmSprite } from "../../components/BossEffect.tsx";
import { squareXY } from "../../components/GodKing.tsx";
import type { BossUi, Moment, MomentProps, ShownBoard } from "../../components/PowerParts.tsx";
import type { BossView } from "../../game.ts";
import { HatArt } from "./SantaHats.tsx";
import { TEAM } from "./santa-reindeer.ts";
import { REINS, RIG, SLEIGH } from "./santa-sleigh-art.ts";
import "./santa-sleigh.css";

type Orientation = "white" | "black";
const R = SLEIGH_RIDE;

// ---------------- Where the sleigh is ----------------

/** One pixel of the rig's drawings in % of the board: a square is RIG.perSquare of them, as in Eric's still. */
const P = 100 / (8 * RIG.perSquare);
/** The rig's width in % of the board. */
export const RIG_W = RIG.w * P;
/** Its left edge with the whole rig past the board's left edge, and past its right edge (% of the board). */
const OFF_LEFT = -(RIG_W + 2);
const OFF_RIGHT = 102;
/** Where it stops for him and his riders, and where its glide starts and ends (its left edge, % of the board). */
const STOP_X = 6.7;
const GLIDE_X = [4, 30] as const;
/** The ground under its runners, % down the board: the bottom of the third row on its first pass, of the fourth on its second. */
const GROUND_Y = [37.5, 50] as const;

/**
 * One leg of the ride: from `from` (ms into the moment) the rig moves from `x0` to `x1` (its left edge, % of the board) over `ms`
 * with `ease`, then holds there until the next leg; `ms` 0: it stands. `row`: which pass (GROUND_Y). `driven`: he is at the reins.
 */
export interface Leg {
  id: "in" | "stop" | "off" | "back" | "glide" | "out";
  from: number;
  ms: number;
  x0: number;
  x1: number;
  row: 0 | 1;
  ease: string;
}

/**
 * The ride's legs, in order. The second pass comes in fast, glides at an even pace while the riders drop (so a seat's place at a
 * drop is plain arithmetic: `rigX`), and leaves fast; the eases meet the glide's pace at both ends, so it never seems to stop.
 */
export const RIDE_LEGS: readonly Leg[] = [
  { id: "in", from: R.inAt, ms: R.stopAt - R.inAt, x0: OFF_LEFT, x1: STOP_X, row: 0, ease: "cubic-bezier(0.1, 0.7, 0.3, 1)" },
  { id: "stop", from: R.stopAt, ms: 0, x0: STOP_X, x1: STOP_X, row: 0, ease: "linear" },
  { id: "off", from: R.offAt, ms: R.goneAt - R.offAt, x0: STOP_X, x1: OFF_RIGHT, row: 0, ease: "cubic-bezier(0.5, 0, 0.9, 0.5)" },
  { id: "back", from: R.backAt, ms: R.glideAt - R.backAt, x0: OFF_LEFT, x1: GLIDE_X[0], row: 1, ease: "cubic-bezier(0.1, 0.6, 0.6, 0.94)" },
  { id: "glide", from: R.glideAt, ms: R.leaveAt - R.glideAt, x0: GLIDE_X[0], x1: GLIDE_X[1], row: 1, ease: "linear" },
  { id: "out", from: R.leaveAt, ms: R.outAt - R.leaveAt, x0: GLIDE_X[1], x1: OFF_RIGHT, row: 1, ease: "cubic-bezier(0.4, 0.13, 0.9, 0.55)" },
];

/** The leg at `t` ms into the moment; null before the sleigh comes in and once he is back in his spot. */
export function legAt(t: number): Leg | null {
  if (t < R.inAt || t >= R.homeAt) return null;
  let leg = RIDE_LEGS[0]!;
  for (const l of RIDE_LEGS) if (t >= l.from) leg = l;
  return leg;
}

/** The rig's left edge at `t` on a leg that stands or moves at an even pace (the stop, the glide), % of the board. */
export function rigX(leg: Leg, t: number): number {
  if (!leg.ms) return leg.x1;
  const u = Math.min(1, Math.max(0, (t - leg.from) / leg.ms));
  return leg.x0 + (leg.x1 - leg.x0) * u;
}

/** A seat's box on the board (its top-left corner, % of the board; a seat is a square's size) with the rig's left edge at `x` on pass `row`. */
export function seatOnBoard(i: number, x: number, row: 0 | 1): { x: number; y: number } {
  const [sx, sy] = RIG.seat(i);
  return { x: x + sx * P, y: GROUND_Y[row] - RIG.ground * P + sy * P };
}

/**
 * Where a rider's hop meets its seat: the seat's box lifted until its foot stands on the near side's rim (RIG.sunk). A rider in the air
 * is drawn over the whole rig, and a seated one behind its near side, which hides its foot. Met at the seat itself, a drop's first
 * frame drew that foot over the near side (the director's browser check, Dec 19). Nothing new is animated for it.
 */
export function seatInAir(i: number, x: number, row: 0 | 1): { x: number; y: number } {
  const at = seatOnBoard(i, x, row);
  return { x: at.x, y: at.y - RIG.sunk(i) * P };
}

// ---------------- Who rides, and when ----------------

/** A rider's beats (ms into the moment): it leaves its square at `hopAt`, sits from `seatAt`, leaves its seat at `dropAt`, stands on its new square from `landAt`. */
export interface Rider {
  /** Its seat (the order the rules list the riders in). */
  seat: number;
  from: string;
  to: string;
  piece: string;
  hopAt: number;
  seatAt: number;
  dropAt: number;
  landAt: number;
}

/**
 * The riders and their beats. They hop on in the rules' order; they drop off in the order the sleigh passes their squares, the one
 * furthest to your left first (`crowd`: your side, the one the board is seen from). One list for the drawing, for the board under
 * it and for the hats, from the battle's state alone, so the three never disagree.
 */
export function ridersOf(moves: RideResult["moves"], crowd: "w" | "b"): Rider[] {
  const col = (square: string) => (crowd === "w" ? square.charCodeAt(0) - 97 : 104 - square.charCodeAt(0));
  const order = moves.map((m, i) => ({ i, c: col(m.to) })).sort((a, b) => a.c - b.c || a.i - b.i);
  const beat = (list: readonly number[], n: number) => list[Math.min(n, list.length - 1)]!;
  return moves.map((m, i) => {
    const hopAt = beat(R.hopAt, i);
    const dropAt = beat(R.dropAt, order.findIndex((o) => o.i === i));
    return { seat: i, from: m.from, to: m.to, piece: m.piece, hopAt, seatAt: hopAt + R.hopMs, dropAt, landAt: dropAt + R.dropMs };
  });
}

/** Where a rider is at `t`: on its square, hopping on, in its seat, dropping off, or landed. */
export type RiderAt = "square" | "hop" | "seat" | "drop" | "landed";
export const riderAt = (r: Rider, t: number): RiderAt => (t < r.hopAt ? "square" : t < r.seatAt ? "hop" : t < r.dropAt ? "seat" : t < r.landAt ? "drop" : "landed");

/**
 * The board under the ride at `t` (ms into its moment): the position before it, each rider off its square from the beat it hops,
 * and on its new square once it has landed; `after` (the game's position) once they all have.
 */
export function rideBoard(ride: Pick<RideResult, "before" | "moves">, crowd: "w" | "b", t: number, after: string): string {
  const riders = ridersOf(ride.moves, crowd);
  const his = crowd === "w" ? "b" : "w";
  if (riders.every((r) => t >= r.landAt)) return after;
  let fen = ride.before;
  for (const r of riders) if (t >= r.hopAt) fen = withoutPiece(fen, r.from);
  for (const r of riders) if (t >= r.landAt) fen = withPiece(fen, r.to, { color: his, type: r.piece as "p" | "n" | "b" | "r" | "q" | "k" });
  return fen;
}

/**
 * His hats while the ride plays: the state has a hatted pawn that rode on its new square already; until that pawn has landed the
 * board shows it where it was (or not at all), so its hat is drawn there. Null: the hats as the state has them.
 */
export function hatsDuringRide(hats: SantaHats, ride: Pick<RideResult, "moves">, crowd: "w" | "b", t: number): SantaHats | null {
  const riders = ridersOf(ride.moves, crowd);
  const back = (square: string | null) => {
    const r = square ? riders.find((x) => x.to === square && x.piece === "p") : undefined;
    return r && t < r.landAt ? r.from : square;
  };
  const shown = { naughty: back(hats.naughty), nice: back(hats.nice) };
  return shown.naughty === hats.naughty && shown.nice === hats.nice ? null : shown;
}

/** The ride's moment among the turn's, once its banner is up (its `lead`); null: no ride is playing. */
const rideOf = (moments: readonly Moment[], now: number) => {
  const m = moments.find((x) => x.kind === "sleigh");
  return m && now >= m.at - (m.lead ?? 0) ? m : null;
};

/** (`hatsShown`, `shownBoard`: asked every frame of his ride. The last answer is handed back while what it says hasn't changed, so a frame makes no new object.) */
let hatsKept: { key: string; hats: SantaHats } | null = null;
let boardKept: { key: string; shown: ShownBoard } | null = null;

/** The hats to draw now (SantaHats.tsx santaDecor): the state's, or as `hatsDuringRide` has them while his ride plays. */
export function hatsShown(boss: Pick<BossView, "crowdSide" | "powers">, moments: readonly Moment[], now: number): SantaHats | null | undefined {
  const hats = boss.powers?.santa;
  const ride = boss.powers?.ride;
  const m = hats && ride ? rideOf(moments, now) : null;
  const during = m ? hatsDuringRide(hats!, ride!, boss.crowdSide, now - m.at) : null;
  if (!during) return hats;
  const key = `${during.naughty ?? ""}|${during.nice ?? ""}`;
  if (hatsKept?.key !== key) hatsKept = { key, hats: during };
  return hatsKept.hats;
}

/** What changes the picture, in one word: the leg, whether he is aboard, and where each rider is. Built again only when it changes. */
export function stageOf(t: number, riders: readonly Rider[]): string {
  const leg = legAt(t);
  return `${leg?.id ?? (t < R.inAt ? "wait" : "home")}:${t >= R.boardAt && t < R.homeAt ? "aboard" : "empty"}:${riders.map((r) => riderAt(r, t)).join(",")}`;
}

// ---------------- The drawing ----------------

const PIECE_CLASS: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };

/** A drawing's box inside the rig, from its place and size in the rig's pixels (never changes: made once). */
const box = (x: number, y: number, w: number, h: number): Record<string, string> => ({ left: `${(100 * x) / RIG.w}%`, top: `${(100 * y) / RIG.h}%`, width: `${(100 * w) / RIG.w}%`, height: `${(100 * h) / RIG.h}%` });
const SLEIGH_BOX = box(RIG.sleigh[0], RIG.sleigh[1], SLEIGH.w, SLEIGH.h);
const TEAM_BOX = box(RIG.team[0], RIG.team[1], TEAM.w, TEAM.h);
const REINS_BOX = box(0, 0, REINS.w, REINS.h);
const SANTA_BOX = box(RIG.santa[0] - SANTA.foot[0], RIG.santa[1] - SANTA.foot[1], SANTA.w, SANTA.h);
const SEAT_BOX = [0, 1, 2].map((i) => box(RIG.seat(i)[0], RIG.seat(i)[1], RIG.perSquare, RIG.perSquare));

/**
 * A rider in the air: one piece, moved from `from` to `to` (its box's top-left corner, % of the board) by one animation that starts
 * at `at` (Date.now's clock). Its delay is `at` less the moment it was first drawn, kept from then on.
 */
function Flyer({ at, ms, from, to, cls, how, children }: { at: number; ms: number; from: { x: number; y: number }; to: { x: number; y: number }; cls: string; how: "hop" | "drop"; children?: ComponentChildren }) {
  const [drawn] = useState(Date.now);
  // (Its own size is a square, an eighth of the board: the way to go in % of itself.)
  const style = { left: `${from.x.toFixed(3)}%`, top: `${from.y.toFixed(3)}%`, "--dx": `${((to.x - from.x) * 8).toFixed(2)}%`, "--dy": `${((to.y - from.y) * 8).toFixed(2)}%`, animationDuration: `${ms}ms`, animationDelay: `${at - drawn}ms` };
  return (
    <piece class={`ss-flyer ss-${how} ${cls}`} style={style}>
      {children}
    </piece>
  );
}

/** The Ultimate Sleigh Ride over the board, `moment.at` its clock's start. */
export function SleighRide({ boss, moment, now, orientation }: { boss: BossView; moment: Moment; now: number; orientation: Orientation }) {
  const ride = boss.powers?.ride ?? null;
  const turn = useContext(BoardTurn);
  const t = now - moment.at;
  const riders = useMemo(() => ridersOf(ride?.moves ?? [], boss.crowdSide), [ride, boss.crowdSide]);
  const leg = legAt(t);
  const stage = stageOf(t, riders);
  // (The leg's animation starts when the leg is first drawn: its delay is counted from then, once.)
  const legDrawn = useMemo(() => Date.now(), [moment.key, leg?.id]);
  const dark = boss.crowdSide === "w";
  const nice = boss.powers?.santa?.nice ?? null;
  return useMemo(() => {
    if (!ride) return null;
    const cls = (r: Rider) => `${dark ? "black" : "white"} ${PIECE_CLASS[r.piece] ?? "pawn"}`;
    // (The nice pawn's hat rides with it: the state has it on the pawn's new square already.)
    const hat = (r: Rider) => (r.piece === "p" && r.to === nice ? <HatArt kind="nice" dark={dark} /> : null);
    const onSquare = (square: string) => {
      const c = squareXY(square, orientation, turn);
      return { x: (c.x - 50) / 8, y: (c.y - 50) / 8 };
    };
    const aboard = t >= R.boardAt && t < R.homeAt;
    const moving = !!leg && leg.ms > 0;
    const stop = RIDE_LEGS[1]!;
    const glide = RIDE_LEGS[4]!;
    const toRig = (x: number) => `${((100 * x) / RIG_W).toFixed(2)}%`;
    // (The rig's two boxes, its far half with Santa and the seated riders and its near half, share one place and one animation a leg.)
    const rigStyle = !leg ? undefined : {
      top: `${(GROUND_Y[leg.row] - RIG.ground * P).toFixed(3)}%`,
      width: `${RIG_W.toFixed(3)}%`,
      aspectRatio: `${RIG.w} / ${RIG.h}`,
      "--x0": toRig(leg.x0),
      "--x1": toRig(leg.x1),
      animationName: moving ? `ss-${leg.id}` : "none",
      animationDuration: `${leg.ms}ms`,
      animationDelay: `${moment.at + leg.from - legDrawn}ms`,
      animationTimingFunction: leg.ease,
    };
    return (
      <div class="hb-pieces bb-layer ss-layer" aria-hidden="true" data-sleigh={stage} data-riders={riders.length}>
        {leg && (
          <div key="rig" class="ss-rig" data-leg={leg.id} style={rigStyle}>
            <SpriteAnim key="back" ch={SLEIGH} anim="back" since={0} still class="ss-part" style={SLEIGH_BOX} />
            {riders.map((r) => (riderAt(r, t) === "seat" ? <piece key={`seat-${r.seat}`} class={`ss-seat ${cls(r)}`} style={SEAT_BOX[r.seat]} data-from={r.from} data-to={r.to}>{hat(r)}</piece> : null))}
            {aboard && <BossMoment key="santa" boss={boss.name} anim="drive" since={moment.at + R.boardAt} class="ss-part ss-santa" style={SANTA_BOX} />}
          </div>
        )}
        {/* (Its near half: the same box under the same animation, over a rider dropping off, so a rider leaves the sleigh behind its near
            side and shows again below the runners, never drawn over the hull. The director's second browser check, Dec 19.) */}
        {leg && (
          <div key="near" class="ss-rig ss-near" style={rigStyle}>
            <SpriteAnim key="front" ch={SLEIGH} anim="front" since={0} still class="ss-part" style={SLEIGH_BOX} />
            {moving && <SpriteAnim key="spray" ch={SLEIGH} anim="spray" since={0} still class="ss-part ss-spray" style={SLEIGH_BOX} />}
            <SpriteAnim key="traces" ch={REINS} anim="traces" since={0} still class="ss-part" style={REINS_BOX} />
            <SpriteAnim key="team" ch={TEAM} anim={moving ? "gallop" : "stand"} since={moment.at + leg.from} still={!moving} class="ss-part ss-team" style={TEAM_BOX} />
            <SpriteAnim key="reins" ch={REINS} anim={`${aboard ? "held" : "loose"}${moving ? "Run" : "Stand"}`} since={0} still class="ss-part" style={REINS_BOX} />
          </div>
        )}
        {riders.map((r) => {
          const at = riderAt(r, t);
          if (at === "hop") return <Flyer key={`hop-${r.seat}`} how="hop" at={moment.at + r.hopAt} ms={R.hopMs} from={onSquare(r.from)} to={seatInAir(r.seat, stop.x1, 0)} cls={cls(r)}>{hat(r)}</Flyer>;
          if (at === "drop") return <Flyer key={`drop-${r.seat}`} how="drop" at={moment.at + r.dropAt} ms={R.dropMs} from={seatInAir(r.seat, rigX(glide, r.dropAt), 1)} to={onSquare(r.to)} cls={cls(r)}>{hat(r)}</Flyer>;
          return null;
        })}
      </div>
    );
    // (`t` is read only through `stage`, which names everything of it the picture depends on.)
  }, [ride, moment.key, stage, legDrawn, orientation, turn, dark, nice, boss.name]);
}

/** The ride's moment: its banner, then the sleigh. His figure stays in his spot until he jumps in, and is back there at the end. */
function sleighMoment({ boss, moment, now, t, orientation, banner }: MomentProps) {
  const stay = t < R.boardAt || t >= R.homeAt;
  return (
    <div class={`power-moment pm-sleigh${stay ? " pm-stay" : ""}`}>
      {banner(say("boss.sleighRide"), undefined, undefined, R.inAt)}
      <SleighRide boss={boss} moment={moment} now={now} orientation={orientation} />
    </div>
  );
}

const warmed = new Set<string>();
/**
 * The ride's drawings drawn ahead, a slice a frame, once his figure is up: his pose at the reins, then the sleigh, the team and
 * the reins (each made the first time it's read: sprite.ts lazyAnim), so the ride's first frame draws nothing new.
 */
export function prewarmSleigh(look?: string): void {
  const key = look ?? "";
  if (warmed.has(key)) return;
  warmed.add(key);
  const all = (ch: typeof SLEIGH) => Object.values(ch.anims).flatMap((a) => a.frames);
  prewarmSprite(SANTA, SANTA.anims.drive?.frames ?? [], look, () => prewarmSprite(SLEIGH, all(SLEIGH), undefined, () => prewarmSprite(TEAM, all(TEAM), undefined, () => prewarmSprite(REINS, all(REINS)))));
}

/** Santa's powers on screen. His rules: packages/chess/src/bosses/santa.ts. (His hats: SantaHats.tsx; his opening's scene: SantaMissing.tsx.) */
export const SANTA_UI = {
  id: "santa",
  // (His Sleigh Ride comes at the start of his turn, after your move.)
  ultimate: ultimate("boss.ultSleigh", "boss.afterYourMove"),
  moments: {
    // The Ultimate Sleigh Ride, at the start of his turn before his move: its own screen. He says his line as he takes the reins.
    // (Its banner is its name alone: what it did, in the dock.)
    sleigh: {
      order: 3,
      kit: "ultimate",
      lineAt: R.boardAt,
      // (Short enough for the dock's one line beside his name on a phone: "His riders get off on new squares." was cut at 390 px.)
      // (Only once it's true: from the first rider's landing, or with nobody aboard once the sleigh has gone. Before, it said "They
      // moved." as he dropped into the seat. The director's second browser check, Dec 19. No clock given: the line itself.)
      dock: (m, t) => (m.empty ? (t === undefined || t >= R.goneAt ? dockSay("boss.nobodyRode") : null) : t === undefined || t >= R.dropAt[0] + R.dropMs ? dockSay("boss.theyMoved") : null),
      own: (boss) => !!boss.powers?.ride && boss.powers.ride.at === boss.crowdMoves && boss.powers.events.some((e) => e.kind === "sleigh"),
      view: sleighMoment,
    },
    // (His hats as the first turn begins, Dec 21: nothing new to show, the hats being on since his intro; no animation, line or dock.)
    hats: { order: 0, view: () => null },
  },
  // (The board before the ride, less the riders in the air or aboard, then each on its new square as it lands; the eval bar keeps the
  // position before it until they all have.)
  shownBoard: ({ boss, moments, now, fen }) => {
    const ride = boss.powers?.ride;
    const m = ride ? rideOf(moments, now) : null;
    if (!ride || !m) return null;
    const shown = rideBoard(ride, boss.crowdSide, now - m.at, boss.board.fen);
    const evalFen = shown !== boss.board.fen ? (ride.before ?? fen) : null;
    const key = `${shown}|${evalFen ?? ""}`;
    if (boardKept?.key !== key) boardKept = { key, shown: evalFen === null ? { fen: shown, still: true } : { fen: shown, still: true, evalFen } };
    return boardKept.shown;
  },
  // (The sleigh's, the team's and the reins' drawings made with his own as his battle loads, then drawn ahead once his figure is up.)
  warm: () => artSteps([SLEIGH, TEAM, REINS]),
  prewarm: (ch) => {
    if (ch.id === "santa") prewarmSleigh();
  },
} satisfies BossUi;
