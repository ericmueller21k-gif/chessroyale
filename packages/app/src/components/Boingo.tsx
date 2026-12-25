import { t as say } from "../i18n/index.ts";
import { pieceWord, ultimate } from "../boss-words.ts";
import type { JSX } from "preact";
import { useContext } from "preact/hooks";
import { drawAhead } from "../characters/drawn.ts";
import type { BossKit } from "../characters/kits.ts";
import { EFFECTS, animLength, cueAt } from "../characters/power-art.ts";
import { BossFace } from "./BossCharacter.tsx";
import { BossEffect, BossMoment, SpriteAnim, prewarm } from "./BossEffect.tsx";
import { onResetBeats } from "./boss-figure.ts";
import { funhouseAngle, pieceAt, withPiece, type BoardAngle } from "@chessroyale/chess";
import { BOSS_POWERS } from "@chessroyale/core";
import { BoardTurn, type QuarterTurn } from "../board-view.ts";
import type { PieceDecor } from "../board/types.ts";
import type { BossView } from "../game.ts";
import { Flight, PIECE_WORD, hash, onSquare, type BossUi, type Moment, type MomentProps } from "./PowerParts.tsx";
import { notTwice } from "../characters/said.ts";

/**
 * Boingo's powers on screen: the pie (Eric, Nov 12: his throw, the pie in the face of one of your pieces, two pieces of it
 * splitting off onto the two squares diagonally behind it, the pies there while they last; the piece's splat mark, a
 * small cream smear drawn with the piece; a second splat's freeze, the piece buried in his pie's cream: Eric, Nov 20) and the funhouse (he pogos onto the
 * board, it spins and flips, he speaks, he plays the crowd's move, he bounces off). His rules:
 * packages/chess/src/bosses/boingo.ts.
 */

/**
 * The pie's beats (ms into its moment): the banner (gone as he throws), then his throw and the pie's flight from his side
 * (`flyAt`), the pie in the piece's face (`hitAt`: the splash, its splat mark, a second splat's cream heaping up from `iceAt`), two
 * pieces of it splitting off (`splitAt`) and landing on the two squares behind (`landAt`: the splat, then the pie).
 */
export const PIE = { flyAt: 1450, hitAt: 1800, iceAt: 1900, splitAt: 1880, landAt: 2160 } as const;

// ---------------- The funhouse's beats (ms into its moment) ----------------

/**
 * The funhouse as it comes, on a screen of its own (the crowd's turn about to begin): the banner first; then Boingo
 * drops onto the board (his kit's `funhouse`: he lands, springs into a spin, and the board turns upside down with him at
 * its `flip` cue), his joke, the crowd's move he plays for it (Eric, Oct 12: "the forced move is the joke"), and he
 * bounces off. Then he replies with his own move.
 */
export const FUNHOUSE = { clownAt: 1300, flipMs: 700, lineAt: 2700, moveAt: 3500, exitAt: 4500 } as const;
/** Each later step of the funhouse (the board turns again as a crowd turn begins): its banner, then the turn. */
export const SPIN = { spinAt: 1300, spinMs: 700, lineAt: 1300 } as const;

/** When the board starts its spin (ms into the funhouse's moment): on the funhouse animation's `flip` cue. */
export function funhouseFlipAt(kit: BossKit | null): number {
  const a = kit?.ch.anims.funhouse;
  return FUNHOUSE.clownAt + ((a && cueAt(a, "flip")) ?? 620);
}

/** How a step turns the board: a quarter turn clockwise or anticlockwise, or a half turn. */
export type Spin = "cw" | "ccw" | "half";
export const spinOf = (from: BoardAngle, to: BoardAngle): Spin | null => {
  const d = (to - from + 360) % 360;
  return d === 90 ? "cw" : d === 270 ? "ccw" : d === 180 ? "half" : null;
};

/**
 * The board's angle as a boss screen shows it, and its spin while it turns: the funhouse's moment (or a later step's)
 * shows the board as it was until its spin, turns it (a CSS turn of the board in its own plane, the pieces going round
 * with it for a moment), then shows it at its new angle, drawn untransformed (the board's squares are placed then).
 * Without one, the angle the battle's powers say. `turn`: the crowd turn the powers are set for.
 */
export function funhouseView(moments: readonly Moment[], now: number, powers: { funhouse: { turn: number; side: 90 | 270 } | null; angle?: BoardAngle; flipped: boolean; turn: number } | null | undefined, kit: BossKit | null): { angle: BoardAngle; spin: Spin | null } {
  const angle: BoardAngle = powers?.angle ?? (powers?.flipped ? 180 : 0);
  const m = moments.find((x) => x.kind === "funhouse" || x.kind === "spin");
  if (!m || !powers) return { angle, spin: null };
  const from: BoardAngle = m.kind === "funhouse" ? 0 : funhouseAngle(powers.funhouse, powers.turn - 1);
  const spinAt = m.at + (m.kind === "funhouse" ? funhouseFlipAt(kit) : SPIN.spinAt);
  const ms = m.kind === "funhouse" ? FUNHOUSE.flipMs : SPIN.spinMs;
  if (now < spinAt) return { angle: from, spin: null };
  if (now < spinAt + ms) return { angle: from, spin: spinOf(from, angle) };
  return { angle, spin: null };
}

/** The board's orientation and quarter turn for an angle, from the crowd's side. */
export function angleView(angle: BoardAngle, side: "w" | "b"): { orientation: "white" | "black"; turn: QuarterTurn } {
  const own = side === "w" ? "white" : "black";
  const other = side === "w" ? "black" : "white";
  return { orientation: angle === 180 ? other : own, turn: angle === 90 || angle === 270 ? angle : 0 };
}

/**
 * Boingo's joke as he plays the crowd's move in his funhouse: one of these, picked from the battle's seed (the event's
 * `pick`; never the one it said last), so every screen in a lobby hears the same one.
 */
export const FUNHOUSE_LINES = [
  "Oops! Did I just play for you? Hee hee!",
  "Whoopsie, my hand slipped... on YOUR piece!",
  "Honk honk! I'll drive this one!",
  "Your move? I made it for you. You're welcome!",
];
export function funhouseLine(m: Pick<Moment, "key" | "pick">): string {
  // (By the event's pick, never the one his funhouse said last: it can come twice a battle. said.ts `notTwice`.)
  return notTwice(FUNHOUSE_LINES, m.key, m.pick ?? hash(m.key));
}
/** His line as the board turns again (round to a side, or back the right way up). */
export const SPIN_LINES = ["Wheee! Round we go!", "Dizzy yet? Honk!", "Hold on tight! Hee hee!"];

/**
 * His tower's verdict on screen (Dec 14; `stackResult`, a screen of its own after the pieces come back): its banner, then (a piece to take)
 * his throw, the pie in that piece's face and the piece gone as it hits (shownBoard keeps it on the board until then). The top: one of his
 * own pawns, with his disbelief.
 */
export const STACK_RESULT = { flyAt: PIE.flyAt, hitAt: PIE.hitAt } as const;

/**
 * His line on the tower's verdict (Eric, Dec 14: at the top "he says something about how he can't believe it"): the top, safe, or by what
 * he took, a pawn of yours, a stronger piece, or nothing he could take (the review of #1413, L2: a line never says other than its banner).
 */
export const STACK_LINES = {
  top: ["No way! Nobody gets to the top!", "You topped MY tower? I can't believe it!", "Impossible! Did you practice this?"],
  safe: ["So close! Lucky for you.", "Almost to the top. Not bad!", "Hmph. Nothing for me this time."],
  pawn: ["Wobble wobble! I'll take a pawn for that.", "Timber! That pawn is mine.", "Down it goes, and so does a pawn!"],
  piece: ["Did you even try? I'll take a big one!", "Crash! That's a juicy piece for me.", "Hee hee! That tower fell flat!"],
  none: ["Rats! There's nothing I can grab.", "It fell, and I get nothing? Phooey!", "Lucky you! I can't take a thing."],
} as const;

/** What a height did, as the verdict's moment reads it (core stackOutcome's, from the event's height). */
const outcomeOf = (height: number): "top" | "safe" | "pawn" | "piece" =>
  height >= BOSS_POWERS.boingoStack.widths.length ? "top" : height >= BOSS_POWERS.boingoStack.safeFrom ? "safe" : height >= BOSS_POWERS.boingoStack.pawnFrom ? "pawn" : "piece";

/** Which of his lines a verdict gets: the top or safe by its height; below that, by the piece he took (`shape`), or none taken. */
const linesFor = (m: Pick<Moment, "height" | "shape">): keyof typeof STACK_LINES => {
  const o = outcomeOf(m.height ?? 0);
  return o === "top" || o === "safe" ? o : !m.shape ? "none" : m.shape === "p" ? "pawn" : "piece";
};

/** His line on the verdict, picked by the moment's key (the same on every screen). */
export function stackLine(m: Pick<Moment, "key" | "height" | "shape">): string {
  const lines = STACK_LINES[linesFor(m)];
  return notTwice(lines, m.key, hash(m.key));
}

/** The verdict's banner: its word, and what it does to the board. */
export function stackBanner(m: Pick<Moment, "height" | "square" | "shape">): { title: string; sub: string } {
  const o = outcomeOf(m.height ?? 0);
  const word = m.shape && PIECE_WORD[m.shape] ? pieceWord(m.shape) : undefined;
  if (o === "top") return { title: say("boss.stackTop"), sub: say(word ? "boss.stackTopPawn" : "boss.stackTopNone") };
  if (o === "safe") return { title: say("boss.stackClose"), sub: say("boss.nothingHappens") };
  return { title: say(o === "pawn" ? "boss.stackWobble" : "boss.stackTimber"), sub: word ? say("boss.stackTakes", { piece: word }) : say("boss.stackTakesNone") };
}

function stackMoment({ moment, t, orientation, banner, cast }: MomentProps) {
  const b = stackBanner(moment);
  const sq = moment.square;
  return (
    <div class="power-moment pm-stack">
      {banner(b.title, b.sub, "fun", STACK_RESULT.flyAt)}
      {sq && cast("throw", STACK_RESULT.flyAt)}
      {sq && t >= STACK_RESULT.flyAt && t < STACK_RESULT.hitAt && <Flight name="pieFly" square={sq} orientation={orientation} since={moment.at + STACK_RESULT.flyAt} ms={STACK_RESULT.hitAt - STACK_RESULT.flyAt} />}
      {sq && t >= STACK_RESULT.hitAt && t < STACK_RESULT.hitAt + 260 && <FaceSplash square={sq} orientation={orientation} since={moment.at + STACK_RESULT.hitAt} />}
    </div>
  );
}

/** The throw froze its piece (its second splat): the piece the pie hit is the one frozen from this turn. */
const pieFroze = (boss: Pick<BossView, "powers">, m: Pick<Moment, "square">): boolean => !!m.square && boss.powers?.frozen?.square === m.square && boss.powers.frozen.until === boss.powers.turn;

/** The pie in the piece's face, side on from his side (the king attack's art, `hitHL`), with its splat. */
function FaceSplash({ square, orientation, since }: { square: string; orientation: "white" | "black"; since: number }) {
  const fx = EFFECTS.pieFace;
  return (
    <span class="pw-pie pw-pie-face" style={onSquare(square, orientation, useContext(BoardTurn))}>
      <SpriteAnim ch={fx.ch} anim="hitHL" since={since} sounds={fx.sounds} id={`face-${square}`} />
    </span>
  );
}

/**
 * The pie's banner line, naming the piece hit (Eric, Nov 20: a freeze on a piece's second splat came as a surprise, the first
 * having said nothing of it): frozen; one splat short of a freeze, said so; else just the splat. Undefined: no piece there.
 */
export function pieLine(boss: Pick<BossView, "powers" | "board">, m: Pick<Moment, "square">, toFreeze: number = BOSS_POWERS.pieSplatsToFreeze): string | undefined {
  const piece = m.square ? pieceAt(boss.board.fen, m.square) : null;
  if (!piece) return undefined;
  const words = { piece: pieceWord(piece.type) };
  if (pieFroze(boss, m)) return say("boss.pieFrozen", words);
  const n = boss.powers?.splats?.find((x) => x.square === m.square)?.n ?? 0;
  return n > 0 && n === toFreeze - 1 ? say("boss.pieOneMore", words) : say("boss.pieOn", words);
}

function pieMoment({ boss, moment, t, orientation, banner, cast }: MomentProps) {
  const sq = moment.square;
  return (
    <div class="power-moment pm-pie">
      {banner(say("boss.pie"), pieLine(boss, moment), "", PIE.flyAt)}
      {cast("throw", PIE.flyAt)}
      {sq && t >= PIE.flyAt && t < PIE.hitAt && <Flight name="pieFly" square={sq} orientation={orientation} since={moment.at + PIE.flyAt} ms={PIE.hitAt - PIE.flyAt} />}
      {sq && t >= PIE.hitAt && t < PIE.hitAt + 260 && <FaceSplash square={sq} orientation={orientation} since={moment.at + PIE.hitAt} />}
      {sq &&
        t >= PIE.splitAt &&
        t < PIE.landAt &&
        (moment.squares ?? []).map((to) => <Flight key={to} name="pieFly" anim="fly" square={to} fromSquare={sq} bit orientation={orientation} since={moment.at + PIE.splitAt} ms={PIE.landAt - PIE.splitAt} />)}
    </div>
  );
}

/**
 * The splat marks on your pieces (a small cream smear drawn with each piece, so it slides with it), as a board decor. During
 * the pie's moment (Boss.tsx passes its moments): the new mark comes as the pie hits, and a mark the throw turned into a
 * freeze stays until then. Null when there's none to draw.
 */
export function boingoDecor(boss: (Pick<BossView, "id" | "crowdSide" | "powers">) | null | undefined, moments: readonly Moment[] = [], now = 0): PieceDecor | undefined {
  const p = boss?.id === "clown" ? boss.powers : null;
  if (!p) return undefined;
  const pie = moments.find((m) => m.kind === "pie");
  const before = !!pie?.square && now < pie.at + PIE.hitAt;
  const marks = (p.splats ?? []).filter((m) => !(before && m.square === pie!.square)).map((m) => `${m.square}${m.piece}`);
  if (before && pieFroze(boss!, pie!) && p.frozen) marks.push(p.frozen.square);
  if (!marks.length) return undefined;
  const side = boss!.crowdSide;
  return {
    key: `splat:${marks.join(",")}`,
    of: (square, code) => (code[0] === side && marks.some((m) => m.slice(0, 2) === square && (m.length === 2 || m[2] === code[1])) ? { cls: "pw-splatted", kids: <i class="pw-splat-mark" /> } : null),
  };
}

function funhouseMoment({ boss, moment, t, banner, anim: kitAnim }: MomentProps) {
  // (His line, as he lands on the board, is in his text box: FUNHOUSE.lineAt, said into his voice.)
  return (
    <div class="power-moment pm-funhouse">
      {banner(say("boss.funhouse"), say("boss.upsideDown"), "fun")}
      {t >= FUNHOUSE.clownAt && (
        <span class={`pm-pogo${t >= FUNHOUSE.exitAt ? " out" : ""}`}>
          {kitAnim() ? <BossMoment boss={boss.name} anim={kitAnim()!} since={moment.at + FUNHOUSE.clownAt} then="idle" /> : <BossFace boss={boss} />}
        </span>
      )}
    </div>
  );
}

/** A later step: the board turns again (round to a side, or back the right way up). */
function spinMoment({ boss, banner }: MomentProps) {
  const p = boss.powers;
  const to: BoardAngle = p?.angle ?? 0;
  const from = funhouseAngle(p?.funhouse ?? null, (p?.turn ?? 0) - 1);
  const s = spinOf(from, to);
  const sub = say(to === 0 ? "boss.rightWayUp" : s === "half" ? "boss.otherSide" : s === "cw" ? "boss.quarterRight" : "boss.quarterLeft");
  return <div class="power-moment pm-spin">{banner(say(to === 0 ? "boss.backAgain" : "boss.spin"), sub, "fun", SPIN.spinAt)}</div>;
}

// ---------------- A piece his pie froze: buried in cream ----------------

/** The freeze each battle last showed (by the battle's start), so the cream can slide off as it wears off. */
const lastFrozen = new Map<string, { square: string; until: number }>();
/** When this device first saw a freeze worn off (by battle, square and turn): its cream slides off from then. */
const slideSeen = new Map<string, number>();
// (A new battle forgets both.)
onResetBeats(() => {
  lastFrozen.clear();
  slideSeen.clear();
});
/** How long the cream takes to slide off (pieFreeze's slide; it ends empty). */
const SLIDE_MS = () => animLength(EFFECTS.pieFreeze.ch.anims.slide!);

/**
 * The freeze that wore off as this crowd turn began, sliding off its piece now: its square and when it began (this device
 * first saw the freeze gone, as Ginger's melts). Null once it's done, when there's none, or when its piece is gone (taken).
 */
export function pieThaw(boss: Pick<BossView, "startMove" | "crowdSide">, p: Pick<NonNullable<BossView["powers"]>, "frozen" | "turn">, board: string, now: number): { square: string; at: number } | null {
  const battle = `${boss.startMove}`;
  if (p.frozen) {
    lastFrozen.set(battle, { square: p.frozen.square, until: p.frozen.until });
    return null;
  }
  const was = lastFrozen.get(battle);
  if (!was || p.turn !== was.until + 1 || pieceAt(board, was.square)?.color !== boss.crowdSide) return null;
  const key = `${battle}:${was.square}:${was.until}`;
  const at = slideSeen.get(key) ?? (slideSeen.set(key, now), now);
  if (slideSeen.size > 20) slideSeen.delete(slideSeen.keys().next().value!);
  return now < at + SLIDE_MS() ? { square: was.square, at } : null;
}

/** The cream's frames drawn ahead (its heap, the loop and the slide), a slice a frame, as his battle starts. */
export function prewarmBoingo(): void {
  if (!drawAhead("boingo")) return;
  prewarm("pieFreeze", Object.entries(EFFECTS.pieFreeze.ch.anims).flatMap(([a, an]) => an.frames.map((_, i) => [a, i] as const)));
}

export const BOINGO_UI = {
  id: "clown",
  // (His ultimates take turns, Dec 14: the warning names the one it brings.)
  ultimate: Object.assign(ultimate("boss.ultFunhouse"), { in: (boss: BossView) => (boss.powers?.boingoUlt === "stack" ? ultimate("boss.ultTower") : null) }),
  moments: {
    // (The pies on the two squares behind as the split pieces land; a second splat's cream heaping up just after the hit.)
    pie: { order: 0, kit: "power", appearAt: (m, square) => (m.squares?.includes(square) ? m.at + PIE.landAt : m.square === square ? m.at + PIE.iceAt : undefined), view: pieMoment },
    // The funhouse has a screen of its own, after the move he plays for the crowd: the board turns upside down and the
    // move lands. Then each later step turns it again as a crowd turn begins.
    funhouse: {
      order: 3,
      kit: "ultimate",
      line: (_kit, m) => funhouseLine(m),
      lineAt: FUNHOUSE.lineAt,
      own: (boss) => !!boss.powers?.funhouse?.move && boss.powers.funhouse.turn === boss.crowdMoves && boss.powers.events.some((e) => e.kind === "funhouse"),
      view: funhouseMoment,
    },
    stackResult: {
      order: 3,
      kit: "ultimate",
      line: (_kit, m) => stackLine(m),
      lineAt: STACK_RESULT.flyAt,
      own: (boss) => !!boss.powers?.stack?.done && boss.powers.stack.turn === boss.crowdMoves + 1 && boss.powers.events.some((e) => e.kind === "stackResult"),
      view: stackMoment,
    },
    spin: {
      order: 3,
      kit: "ultimate",
      line: (_kit, m) => notTwice(SPIN_LINES, m.key, hash(m.key)),
      lineAt: SPIN.lineAt,
      view: spinMoment,
    },
  },
  // The pies on their squares (pieSplat: the splat, then the pie; one splat sound for the pair), and a frozen piece buried in
  // cream (pieFreeze: it heaps up as the second splat lands, wobbles and drips while it lasts, and slides off as the freeze
  // wears off), in eighths of the board's own size, where the board shows them however it's turned.
  board: ({ boss, p, board, orientation, now, appearAt, turn }) => {
    const pies = p.pies ?? (p.pie ? [p.pie] : []);
    const fx = EFFECTS.pieFreeze;
    const thaw = pieThaw(boss, p, board, now);
    const cream = (sq: string, anim: JSX.Element, state = "") => (
      <span key={`cream-${sq}`} class={`pw-pie-freeze${state}`} style={onSquare(sq, orientation, turn)} data-square={sq}>
        {anim}
      </span>
    );
    return {
      over: [
        ...pies.map(
          ({ square }, i) =>
            now >= appearAt(square) && (
              <span key={`pie-${square}`} class="pw-pie" style={onSquare(square, orientation, turn)} data-square={square}>
                <BossEffect name="pieSplat" since={appearAt(square)} id={square} quiet={i > 0} />
              </span>
            ),
        ),
        ...p.iced
          .filter((sq) => pieceAt(board, sq)?.color === boss.crowdSide && now >= appearAt(sq))
          .map((sq) => cream(sq, <SpriteAnim ch={fx.ch} anim={fx.start!} then={fx.loop} since={appearAt(sq)} sounds={fx.sounds} id={sq} />)),
        thaw && cream(thaw.square, <SpriteAnim ch={fx.ch} anim={fx.end!} since={thaw.at} sounds={fx.sounds} id={`${thaw.square}:${thaw.at}`} />, " sliding"),
      ],
    };
  },
  // (His freeze, a piece his pie splatted twice: the cream heaping up, its loop and its slide.)
  // (His tower's verdict: the piece it takes stays on the board through the pieces' return and until his pie hits it.)
  shownBoard: ({ boss, moments, now, fen }) => {
    const st = boss.powers?.stack;
    const done = st?.done;
    if (!done?.square || !done.piece || !done.side || st!.turn !== boss.crowdMoves + 1 || pieceAt(fen, done.square)) return null;
    const m = moments.find((x) => x.kind === "stackResult");
    if (m && now >= m.at + STACK_RESULT.hitAt) return null;
    return { fen: withPiece(fen, done.square, { color: done.side, type: done.piece }), still: true };
  },
  prewarm: (ch) => {
    if (ch.id === "clown") prewarmBoingo();
  },
} satisfies BossUi;
