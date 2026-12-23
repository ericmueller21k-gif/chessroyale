import { useLayoutEffect, useMemo, useRef } from "preact/hooks";
import { DICE_BEATS, diceHeldSquares, inCheck, pieceAt, withoutPiece } from "@chessroyale/chess";
import { BOSS_ROSTER, DICE_FACES, DICE_ITEM, DICE_MOVES, DICE_PIECE, TOWER_SHOP, bossDef, diceFaceBoss, diceMove, isDiceFace, isDiceMove, type DiceFace, type DiceMoveId, type DiceRoll } from "@chessroyale/core";
import type { BossView, GameView } from "../game.ts";
import { reelAt } from "../carrot-race.ts";
import { partsOf } from "../boss-side.ts";
import { portraitOf } from "../characters/portraits.ts";
import { play } from "../sound.ts";
import type { PieceDecor } from "../board/types.ts";
import { BossPortrait } from "./BossPortrait.tsx";
import { squareXY } from "./GodKing.tsx";
import { PIECE_WORD, SoundAt, type Moment, type MomentProps, type MomentUi, type ShownBoard } from "./PowerParts.tsx";
import { reactionLine, type ReactionKind } from "./dice-lines.ts";
import { CastPlay, castBoard, editLandMs, usePrewarmCast } from "./DiceCast.tsx";
import "./dice.css";

/**
 * The Dice Block on screen (Eric, Dec 6; docs/decisions/2026-12-06-dice-block.md; chess tower-dice.ts lands it). The mockup's motion is
 * the spec (mockups/dice-block on claude/dice-block-mockup); everything moves by CSS transforms and opacity, nothing in a canvas loop:
 *
 * - **The hover** (DiceHover): as you tap Roll, the cube pops in over the board's middle, half a square up, with a soft shadow, and bobs
 *   while the roll is weighed (the step's engines). Every face shows what's on it (Eric, Dec 6: no question marks); a face that couldn't
 *   land is greyed.
 * - **Its moment** ("dice" for a piece, "diceCast" for a boss move: a screen of its own as your turn begins again): a hop, then the tumble
 *   (Eric, Dec 9: fast and even, about a quarter turn a note of its spin, then a smooth second's slowdown: SPIN), its spin's steady notes
 *   until it lands; it lands with a squash, the face lights, a gold burst, and a
 *   ribbon says what came up. A piece: the cube goes and the piece falls onto its square (the item landing's drop and thump). A boss move:
 *   the cube goes and the reel opens in the board's middle (the Carrot Patch's spin, every move in the pool on a card: its boss's face and
 *   its name, the ultimates gold), stops on the move drawn, says what it does, then the move shows on the board.
 * - **The move cast** (DiceCast.tsx, Dec 9): from the reel's end, the move played on the board as its own boss plays it, and a hold's
 *   marks (Ginger's ice, Moo's beam, Chandy's dizzy stars) on his pieces for as long as it holds (PowerBoard's DiceHolds).
 * - **The God King's menu's row** (diceRow): Roll, or greyed with why.
 * - **The boss's line**: one of the shared reaction lines (dice-lines.ts), as the result shows.
 */

const B = DICE_BEATS;
const r2 = (v: number) => Math.round(v * 100) / 100;
const COLOR = { w: "white", b: "black" } as const;
type Orientation = "white" | "black";

/** What the ribbon says as a face lands. */
export const FACE_WORD: Record<DiceFace, string> = { pawn: "Pawn!", knight: "Knight!", bishop: "Bishop!", rook: "Rook!", queen: "Queen!", boss: "Boss move!" };

/** A count of his pieces in words, as a sentence begins ("Two", "Three", …); 1 or none: null (the piece's own name is said instead). */
const COUNT_WORD = ["", "", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"] as const;
const countWord = (n: number): string | null => (n >= 2 ? (COUNT_WORD[n] ?? String(n)) : null);

/**
 * What a boss move does for you, said under the reel as it stops: `piece`, the piece it caught or moved (the first); `n`, how many it
 * caught (a hold's: the review of #1305, m3, so the Flurry holding three never says five).
 */
export const MOVE_LINE: Record<DiceMoveId, (piece: string, n: number) => string> = {
  freeze: (p) => `His ${p} is frozen for his next two moves.`,
  moonbeam: (p) => `Moonlight holds his ${p} for his next move.`,
  rapidFire: (p, n) => (countWord(n) ? `${countWord(n)} of his pieces are dizzy for his next move.` : `His ${p} is dizzy for his next move.`),
  superFreeze: (p, n) => (countWord(n) ? "The ice holds his pieces for his next move." : `The ice holds his ${p} for his next move.`),
  flurry: (p, n) => (countWord(n) ? `${countWord(n)} of his pieces can't move on his next move.` : `His ${p} can't move on his next move.`),
  drag: (p) => `His ${p} is dragged one square.`,
  leapfrog: () => "Your pawn hops over his.",
  tusks: () => "Two of your pawns fuse into a bishop.",
  gnaw: () => "One of his pawns gets eaten.",
};

/**
 * The dock's short words for what a roll did (the dock's one line, whole at the smallest phone: no more than 25 characters; the reel's
 * longer line says the rest). `n`: how many pieces it caught, as MOVE_LINE's.
 */
export const MOVE_DOCK: Record<DiceMoveId, (piece: string, n: number) => string> = {
  freeze: (p) => `His ${p} is frozen.`,
  moonbeam: (p) => `His ${p} is moonlit.`,
  rapidFire: (p, n) => (countWord(n) ? `${countWord(n)} pieces are dizzy.` : `His ${p} is dizzy.`),
  superFreeze: (p, n) => (countWord(n) ? "His pieces are frozen." : `His ${p} is frozen.`),
  flurry: (p, n) => (countWord(n) ? `${countWord(n)} pieces are stunned.` : `His ${p} is stunned.`),
  drag: (p) => `His ${p} is dragged.`,
  leapfrog: () => "Your pawn hops over his.",
  tusks: () => "A bishop for two pawns.",
  gnaw: () => "His pawn is eaten.",
};

/** The piece word a roll's result names: the piece dropped, the bishop fused, or his first piece caught or dragged (`fen`: the board). */
export function rollPiece(roll: Pick<DiceRoll, "face" | "move" | "done">, fen: string): string {
  const piece = isDiceFace(roll.face) ? DICE_PIECE[roll.face] : null;
  if (piece) return PIECE_WORD[piece]!;
  if (roll.move === "tusks") return "bishop";
  const code = roll.done?.pieces?.[0];
  if (code) return PIECE_WORD[code[1]!] ?? "piece";
  const sq = roll.done?.square;
  const type = sq && fen ? pieceAt(fen, sq)?.type : undefined;
  return (type && PIECE_WORD[type]) ?? "piece";
}

/** What a landed roll means for you, in words: the reel's line under it, or (`short`) the dock's. */
export function rollWords(roll: DiceRoll, fen: string, short = false): string {
  if (isDiceMove(roll.move)) return (short ? MOVE_DOCK : MOVE_LINE)[roll.move](rollPiece(roll, fen), roll.done?.squares?.length ?? 0);
  const piece = isDiceFace(roll.face) ? DICE_PIECE[roll.face] : null;
  return piece ? `A ${PIECE_WORD[piece]} joins your side.` : "";
}

// ---------------- The cube ----------------

/** Where each face sits on the cube (its own turn), and the cube's turn that brings it to the front ([x, y] degrees). */
const FACE_AT: Record<DiceFace, string> = { pawn: "rotateY(0deg)", boss: "rotateY(90deg)", knight: "rotateY(180deg)", bishop: "rotateY(-90deg)", rook: "rotateX(90deg)", queen: "rotateX(-90deg)" };
const SHOW: Record<DiceFace, [number, number]> = { pawn: [0, 0], boss: [0, -90], knight: [0, -180], bishop: [0, 90], rook: [-90, 0], queen: [90, 0] };
/**
 * The tumble (Eric, Dec 9: "spin faster, like way faster, and then it can halt over like the same amount of time ... like 1 second quick
 * slowdown to stop"): an even spin, a quarter turn every step of its sound on the faster axis (TOWER_SHOP.dice.sound.stepMs), then a smooth
 * slowdown of `slowMs` to rest, within the tumble's own time (B.tumbleMs). Whole turns on each axis, the slower two thirds of the faster's
 * (the mockup's two and three), so it always rests on its face: 6 and 9 at stepMs 50.
 */
const SPIN = (() => {
  const slowMs = 1000;
  const evenMs = B.tumbleMs - slowMs;
  // (The slowdown, an ease-out cubic, starts at the even spin's speed and travels a third of what that speed would in its time.)
  const y = Math.max(1, Math.round((0.25 / TOWER_SHOP.dice.sound.stepMs) * (evenMs + slowMs / 3)));
  return { slowMs, evenMs, turns: { x: Math.max(1, Math.round((y * 2) / 3)), y } };
})();
/** An ease-out cubic: fast, slowing to a stop. */
const easeOut = (u: number) => 1 - (1 - Math.max(0, Math.min(1, u))) ** 3;
/**
 * How far through its turn the tumble is at `ms` into it (0 to 1): even, then slowing for SPIN.slowMs with no jump in speed, resting at 1;
 * and how much of the slowdown has gone (0 to 1), which the tilt eases out by.
 */
function spinAt(ms: number): { u: number; slow: number } {
  const { evenMs, slowMs } = SPIN;
  const all = evenMs + slowMs / 3;
  if (ms <= 0) return { u: 0, slow: 0 };
  if (ms < evenMs) return { u: ms / all, slow: 0 };
  const s = Math.min(1, (ms - evenMs) / slowMs);
  return { u: s >= 1 ? 1 : (evenMs + (slowMs / 3) * easeOut(s)) / all, slow: easeOut(s) };
}

/** The bosses with a portrait, never a dungeon's minion or its own boss: the boss face's picture is one of them (core diceFaceBoss). */
let withFaces: string[] | null = null;
const faceBosses = (): string[] => (withFaces ??= BOSS_ROSTER.filter((b) => !b.minion && !b.dungeon && !!portraitOf(b.name)).map((b) => b.id));

/** A small, stable hash (FNV-1a). */
const hash = (s: string) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** The cube's six faces: each its piece (your color) or a boss's face, greyed where it couldn't land, the lit one glowing. */
function Faces({ side, can, faceBoss, lit }: { side: "w" | "b"; can: readonly string[]; faceBoss: string | null; lit: DiceFace | null }) {
  const def = faceBoss ? bossDef(faceBoss) : null;
  return (
    <>
      {DICE_FACES.map((f) => {
        const piece = DICE_PIECE[f];
        return (
          <span key={f} class={`db-face${can.includes(f) ? "" : " off"}${lit === f ? " lit" : ""}`} style={{ transform: `${FACE_AT[f]} translateZ(calc(var(--db-c) / 2))` }} data-face={f}>
            {piece ? (
              <span class="hb-pieces db-pc">
                <piece class={`${COLOR[side]} ${PIECE_WORD[piece]}`} />
              </span>
            ) : def ? (
              <BossPortrait boss={def} class="db-portrait" label="" />
            ) : (
              <span class="db-pc db-star">★</span>
            )}
          </span>
        );
      })}
    </>
  );
}

/** The cube's tilt toward you in the air (degrees, [x, y]): seen a little from above and the side, so it reads as a cube while it bobs and tumbles. */
const TILT = [-16, 22] as const;

/**
 * The cube on its stand over the board's middle: its shadow, its bob (`bob`), its turn (`rot`, degrees), a squash (`squash`), and how much
 * of its tilt it has (`tilt`, 1 in the air to 0 landed: Eric, Dec 9, "should be one side flat face up", so the face it lands on rests
 * square to you, the others edge on).
 */
function Cube(p: { side: "w" | "b"; can: readonly string[]; faceBoss: string | null; lit: DiceFace | null; rot: [number, number]; scale?: number; squash?: number; tilt?: number; bob: boolean; fade?: number; cls?: string }) {
  const sq = p.squash ?? 0;
  const k = p.tilt ?? 1;
  return (
    <div class={`db-stage${p.bob ? " bobbing" : ""}${p.cls ? ` ${p.cls}` : ""}`} aria-hidden="true" style={p.fade !== undefined ? { opacity: String(r2(p.fade)) } : undefined}>
      <span class="db-shadow" />
      <div class="db-lift" style={{ transform: `scale(${r2((p.scale ?? 1) * (1 + sq * 0.08))}, ${r2((p.scale ?? 1) * (1 - sq * 0.1))})` }}>
        <div class="db-bob">
          <div class="db-tilt" style={{ transform: `rotateX(${r2(TILT[0] * k)}deg) rotateY(${r2(TILT[1] * k)}deg)` }}>
            <div class="db-cube" style={{ transform: `rotateX(${r2(p.rot[0])}deg) rotateY(${r2(p.rot[1])}deg)` }}>
              <Faces side={p.side} can={p.can} faceBoss={p.faceBoss} lit={p.lit} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Your Dice Block's play on this floor (the view's towerItems), or null: you carry none. `holder`: solo's "you", or your account. */
export const dicePlay = (boss: Pick<BossView, "towerItems"> | null | undefined, holder: string | null) => boss?.towerItems?.find((i) => i.item === DICE_ITEM && i.holder === holder) ?? null;

/** A roll rolled but not landed yet (being weighed), anyone's, or null. */
const pendingRoll = (boss: Pick<BossView, "towerItems">) => boss.towerItems?.find((i) => i.item === DICE_ITEM && i.roll && !i.roll.done) ?? null;

/** The boss face's picture for a holder's Dice Block on this floor: one boss, the same on every screen (cosmetic). */
const faceBossOf = (boss: Pick<BossView, "startMove">, holder: string) => diceFaceBoss(hash(`${holder}:${boss.startMove}`), faceBosses());

/**
 * The cube hovering while a roll is weighed (the step's engines; online, the host's): over the board's middle, popping in, then bobbing.
 * Nothing once its moment plays or when no roll is pending.
 */
export function DiceHover({ boss, moments }: { boss: BossView; moments: readonly Moment[] }) {
  const p = pendingRoll(boss);
  // (A boss move's effects made ahead while it's weighed, tumbles and reels: its cast never stalls a phone on its first frame.)
  usePrewarmCast(p?.roll?.move);
  if (!p?.roll || moments.some((m) => m.kind === "dice" || m.kind === "diceCast")) return null;
  return <Cube side={boss.crowdSide} can={p.roll.can.faces} faceBoss={faceBossOf(boss, p.holder)} lit={null} rot={[0, 0]} bob cls="popping" />;
}

// ---------------- The moments ----------------

/**
 * The cube's turn at `t` into its moment: a hop, then the tumble to the face drawn (SPIN: fast and even, then slowing), settling at landAt,
 * its tilt going as it slows (none from landAt: the face drawn flat to you, every face's turn a whole number of quarter turns from its
 * place, SHOW).
 */
function cubeAt(t: number, face: DiceFace): { rot: [number, number]; scale: number; squash: number; tilt: number } {
  const [sx, sy] = SHOW[face];
  const { u, slow } = spinAt(t - B.popMs);
  const rot: [number, number] = [u * (sx - 360 * SPIN.turns.x), u * (sy - 360 * SPIN.turns.y)];
  // (A little hop as it starts, and a squash as it lands.)
  const hop = t < B.popMs ? Math.sin((t / B.popMs) * Math.PI) * 0.12 : 0;
  const land = t >= B.landAt && t < B.landAt + 260 ? Math.sin(((t - B.landAt) / 260) * Math.PI) : 0;
  return { rot, scale: 1 + hop, squash: land, tilt: 1 - slow };
}

/**
 * The dice's spin (Eric, Dec 9: "an alternating, like infinitely playing sound"; sound.ts `diceSpin`): its next note every
 * TOWER_SHOP.dice.sound.stepMs from `from` until `until` (ms into the moment), steady, never slowing. A frame that skips steps plays one.
 */
function useSpin(t: number, from: number, until: number) {
  const last = useRef(-1);
  const k = t >= from && t < until ? Math.floor((t - from) / TOWER_SHOP.dice.sound.stepMs) : -1;
  useLayoutEffect(() => {
    if (k > last.current) {
      last.current = k;
      play("diceSpin");
    }
  }, [k]);
}

/** The cube through its moment: hop, tumble, land (the burst and the ribbon), then gone by `goneAt` ms (shrinking away). */
function CubeMoment({ boss, moment, t, roll, goneAt }: { boss: BossView; moment: Moment; t: number; roll: DiceRoll; goneAt: number }) {
  const face = isDiceFace(roll.face) ? roll.face : "pawn";
  const c = cubeAt(t, face);
  // (Its spin until just before it lands, then its three notes as it does: sound.ts diceSpin, diceLand.)
  useSpin(t, B.popMs, B.landAt - 60);
  const holder = boss.towerItems?.find((i) => i.roll === roll || (i.roll?.at === roll.at && i.roll.face === roll.face))?.holder ?? "you";
  const landed = t >= B.landAt;
  const fade = t < goneAt ? 1 : Math.max(0, 1 - (t - goneAt) / 250);
  if (fade <= 0) return null;
  return (
    <>
      {landed && <span class="db-burst" aria-hidden="true" />}
      <Cube side={boss.crowdSide} can={roll.can.faces} faceBoss={faceBossOf(boss, holder)} lit={landed ? face : null} rot={c.rot} scale={c.scale * (t < goneAt ? 1 : 0.6 + 0.4 * fade)} squash={c.squash} tilt={c.tilt} bob={false} fade={fade} />
      {landed && (
        <span class="db-ribbon" data-dice-face={face} aria-hidden="true">
          {FACE_WORD[face]}
        </span>
      )}
      <SoundAt id={`${moment.key}:${boss.startMove}:land`} at={moment.at + B.landAt} now={moment.at + t} sound="diceLand" />
    </>
  );
}

/** The roll a moment landed (its event's, else the view's). */
const rollOf = (boss: BossView, m: Moment): DiceRoll | null => m.dice ?? boss.towerItems?.find((i) => i.roll?.done)?.roll ?? null;

/** A piece face: the cube, then the piece falling onto its square (the item landing's drop) with a thump. */
function pieceMoment({ boss, moment, now, t, orientation }: MomentProps) {
  const roll = rollOf(boss, moment);
  if (!roll) return null;
  const square = roll.done?.square ?? moment.square;
  const piece = moment.shape ?? DICE_PIECE[isDiceFace(roll.face) ? roll.face : "pawn"] ?? "p";
  const { x, y } = square ? squareXY(square, orientation) : { x: 0, y: 0 };
  const fall = t - B.dropAt;
  const u = Math.min(1, Math.max(0, fall / B.fallMs));
  return (
    <div class="power-moment pm-dice pm-stay" data-dice={roll.face}>
      <CubeMoment boss={boss} moment={moment} t={t} roll={roll} goneAt={B.dropAt - 150} />
      {square && fall >= 0 && fall < B.fallMs && (
        <div class="hb-pieces al-layer" aria-hidden="true" data-item-drop="air">
          <piece
            class={`al-piece ${COLOR[boss.crowdSide]} ${PIECE_WORD[piece] ?? "pawn"}`}
            style={{ left: `${r2(x / 8 - 6.25)}%`, top: `${r2(y / 8 - 6.25 - 45 * (1 - u * u))}%`, scale: String(r2(0.7 + 0.3 * u)), opacity: String(r2(Math.min(1, u * 3))) }}
            data-square={square}
          />
        </div>
      )}
      {square && <SoundAt id={`${moment.key}:${boss.startMove}:drop:${square}`} at={moment.at + B.dropAt + B.fallMs} now={now} sound="alfilThump" />}
    </div>
  );
}

/** The reel's strip: every move in the pool, in the pool's order, round and round; and where it stops (the second time round). */
const REEL_TURNS = 2;
function reelPlan(move: DiceMoveId): { strip: DiceMoveId[]; travel: number } {
  const at = DICE_MOVES.indexOf(move);
  const travel = (REEL_TURNS - 1) * DICE_MOVES.length + Math.max(0, at);
  return { strip: Array.from({ length: travel + 5 }, (_, i) => DICE_MOVES[i % DICE_MOVES.length]!), travel };
}

/** One card of the reel: the move's boss's face and its name; an ultimate's card gold, a strong one's blue, a decent one's green. */
function MoveCard({ move, won }: { move: DiceMoveId; won: boolean }) {
  const d = diceMove(move);
  const def = bossDef(d.boss);
  return (
    <span class={`hp-card db-card t-${d.tier}${won ? " won" : ""}`} data-move={move}>
      {def && <BossPortrait boss={def} class="db-card-face" label="" />}
      <b class="db-card-name">{d.name}</b>
    </span>
  );
}

/** The reel: every move in the pool sliding past the gold line, slowing to a stop on the move drawn (the Carrot Patch's, sped up). */
function DiceReel({ moment, t, move, words }: { moment: Moment; t: number; move: DiceMoveId; words: string }) {
  const { strip, travel } = useMemo(() => reelPlan(move), [move]);
  const done = t >= B.stopAt;
  const cards = useMemo(() => strip.map((m, i) => <MoveCard key={i} move={m} won={done && i === travel} />), [strip, travel, done]);
  const pos = reelAt(travel, (t - B.reelAt) / (B.stopAt - B.reelAt));
  // (The dice's spin goes on while the reel spins, and its three notes as it stops on the move.)
  useSpin(t, B.reelAt, B.stopAt - 60);
  const fade = t < B.castAt - 250 ? 1 : Math.max(0, (B.castAt - t) / 250);
  return (
    <div class={`hp-reel db-reel${done ? " stopped" : ""}`} aria-hidden="true" data-reel={done ? move : "spin"} style={{ opacity: String(r2(fade)) }}>
      <div class="hp-reel-label db-reel-label">Boss move</div>
      <div class="hp-reel-window">
        <div class="hp-reel-row" style={{ transform: `translateX(calc(${r2(-pos)} * var(--hp-step)))` }}>
          {cards}
        </div>
        <span class="hp-reel-line" />
      </div>
      <p class={`db-say${done ? " on" : ""}`} data-dice-line={done ? "" : undefined}>
        {words}
      </p>
      <SoundAt id={`${moment.key}:stop`} at={moment.at + B.stopAt} now={moment.at + t} sound="diceLand" />
    </div>
  );
}

/**
 * A boss move: the cube, then the reel, then the move played on the board as its boss plays it (DiceCast.tsx), an edit's squares glowing
 * as it lands.
 */
function castMoment({ boss, moment, now, t, orientation }: MomentProps) {
  const roll = rollOf(boss, moment);
  if (!roll || !isDiceMove(roll.move)) return null;
  const words = rollWords(roll, boss.board.fen);
  const edit = !diceMove(roll.move).hold;
  const glow = edit && t >= B.castAt + editLandMs(roll.move) ? [roll.done?.square, roll.done?.from, ...(roll.done?.squares ?? [])].filter((s): s is string => !!s) : [];
  return (
    <div class="power-moment pm-dice pm-stay" data-dice="boss" data-dice-move={roll.move}>
      {t < B.reelAt + 300 && <CubeMoment boss={boss} moment={moment} t={t} roll={roll} goneAt={B.reelAt} />}
      {t >= B.reelAt && t < B.castAt && <DiceReel moment={moment} t={t} move={roll.move} words={words} />}
      {t >= B.castAt && <CastPlay roll={roll} fen={boss.board.fen} t={t - B.castAt} at={moment.at + B.castAt} now={now} orientation={orientation} side={boss.crowdSide} id={`${moment.key}:${boss.startMove}`} />}
      {glow.length > 0 && (
        <div class="db-glows" aria-hidden="true">
          {[...new Set(glow)].map((sq) => {
            const { x, y } = squareXY(sq, orientation);
            return <span key={sq} class="db-glow" style={{ left: `${r2(x / 8 - 6.25)}%`, top: `${r2(y / 8 - 6.25)}%` }} />;
          })}
        </div>
      )}
    </div>
  );
}

/** The reaction category for a roll's result (dice-lines.ts). */
function reactionOf(roll: DiceRoll): ReactionKind {
  if (!isDiceMove(roll.move)) return "piece";
  const h = diceMove(roll.move).hold;
  if (roll.move === "tusks") return "piece";
  return h ? (h.kind === "frozen" ? "frozen" : "stunned") : "general";
}

/** The boss's line as the result shows: the shared reaction lines, by the result's category. */
const diceLine = (_kit: unknown, m: Pick<Moment, "key" | "dice">) => (m.dice ? reactionLine(reactionOf(m.dice), m.key, rollPiece(m.dice, "")) : null);

/** A Dice Block's moment plays on a screen of its own as the turn begins again: the last event is one, landed on this turn. */
const ownDice = (kind: "dice" | "diceCast") => (boss: BossView) => boss.powers?.events.at(-1)?.kind === kind && !!boss.towerItems?.some((i) => i.roll?.done && i.roll.at === boss.crowdMoves);

/** The piece face's moment (BossPowers.tsx MOMENT_UI). */
export const DICE_MOMENT: MomentUi = {
  order: 5,
  own: ownDice("dice"),
  line: diceLine as MomentUi["line"],
  lineAt: B.dropAt + B.fallMs + 250,
  view: pieceMoment,
};
/** The boss move's moment (BossPowers.tsx MOMENT_UI). */
export const DICE_CAST_MOMENT: MomentUi = {
  order: 5,
  own: ownDice("diceCast"),
  line: diceLine as MomentUi["line"],
  lineAt: B.castAt + 350,
  view: castMoment,
};

/** What the dock says during a Dice Block's moment: rolling, then what came of it; null: none playing. */
export function diceDockLine(boss: BossView, moment: Moment | null): string | null {
  if (!moment || (moment.kind !== "dice" && moment.kind !== "diceCast")) return pendingRoll(boss) ? "Rolling the Dice Block…" : null;
  const roll = rollOf(boss, moment);
  const t = Date.now() - moment.at;
  if (!roll || t < B.landAt) return "Rolling the Dice Block…";
  if (moment.kind === "diceCast" && t < B.stopAt) return FACE_WORD.boss;
  return rollWords(roll, boss.board.fen, true);
}

// ---------------- The board during its moment ----------------

/** `fen` with `code` (a FEN letter) on `sq`. */
function putPiece(fen: string, sq: string, code: string): string {
  const [place, ...rest] = fen.split(" ");
  const rows = place!.split("/").map((r) => [...r].flatMap((c) => (c >= "1" && c <= "8" ? Array<string>(Number(c)).fill("") : [c])));
  rows[8 - Number(sq[1])]![sq.charCodeAt(0) - 97] = code;
  const out = rows.map((r) => r.reduce((s, c) => (c ? s + c : s.replace(/(\d?)$/, (d) => String(Number(d || 0) + 1))), "")).join("/");
  return [out, ...rest].join(" ");
}

/** The position before an edit landed (`fen`: after it), from what it did: the board as it stood until its moment shows it. */
function beforeEdit(fen: string, roll: DiceRoll, crowd: "w" | "b"): string {
  const d = roll.done;
  if (!d) return fen;
  const letter = (side: "w" | "b", t: string) => (side === "w" ? t.toUpperCase() : t);
  const his = crowd === "w" ? "b" : "w";
  if (roll.move === "tusks") return (d.squares ?? []).reduce((f, sq) => putPiece(f, sq, letter(crowd, "p")), fen);
  if (roll.move === "gnaw" && d.square) return putPiece(fen, d.square, letter(his, "p"));
  if ((roll.move === "leapfrog" || roll.move === "drag") && d.square && d.from) {
    const p = pieceAt(fen, d.square);
    return p ? putPiece(withoutPiece(fen, d.square), d.from, letter(p.color, p.type)) : fen;
  }
  return fen;
}

/**
 * What the board shows during a Dice Block's moment (BossPowers.tsx shownBoardOf, with the piece items'): a piece face's board without its
 * piece until it lands; an edit's board as it stood until the move plays (castAt), then without its pieces in the air until they land
 * (DiceCast.tsx castBoard). Null: none playing.
 */
export function diceShownBoard(boss: BossView, moments: readonly Moment[], now: number, fen: string): ShownBoard | null {
  const m = moments.find((x) => (x.kind === "dice" || x.kind === "diceCast") && now < x.at + x.ms);
  const roll = m ? rollOf(boss, m) : null;
  if (!m || !roll?.done) return null;
  if (m.kind === "dice") return roll.done.square && now < m.at + B.dropAt + B.fallMs ? { fen: withoutPiece(fen, roll.done.square), evalFen: withoutPiece(fen, roll.done.square), still: true, under: true } : { fen, still: true, under: true };
  if (isDiceMove(roll.move) && !diceMove(roll.move).hold && now < m.at + B.castAt + editLandMs(roll.move)) {
    const before = beforeEdit(fen, roll, boss.crowdSide);
    return { fen: now < m.at + B.castAt ? before : castBoard(roll, before, fen, now - m.at - B.castAt), evalFen: before, still: true, under: true };
  }
  return { fen, still: true, under: true };
}

// ---------------- His held pieces ----------------

/** The squares a boss on the side hides now (Hollow's dark, Smudgy's hidden rook): the ice never shows on one. */
const hiddenOf = (boss: BossView): Set<string> =>
  new Set(partsOf(boss).flatMap((b) => [...(b.powers?.dark ?? []).map((d) => d.square), ...(b.powers?.camo?.square ? [b.powers.camo.square] : [])]));

/**
 * Which of his pieces a hold has now (BossPowers.tsx battleDecor): each (chess diceHeldSquares) marked `db-held db-<kind>`, from the moment
 * the move is cast (castAt) for as long as the hold lasts. Its look is its boss's own, drawn over the board (DiceCast.tsx DiceHolds: Ginger's
 * ice, Moo's beam, Chandy's dizzy stars), not here.
 */
export function diceDecor(boss: BossView | null | undefined, moments: readonly Moment[], now: number): PieceDecor | undefined {
  // (A roll that landed, or a Freeze item's hold (v2, Dec 7): both read through diceHeldSquares.)
  if (!boss?.towerItems?.some((i) => i.roll?.done || i.hold)) return undefined;
  const held = diceHeldSquares(boss.towerItems, boss.crowdMoves, boss.board.fen, boss.board.history, hiddenOf(boss));
  if (!held.length) return undefined;
  const cast = moments.find((m) => m.kind === "diceCast" && now < m.at + B.castAt);
  if (cast) return undefined;
  const by = new Map(held.map((h) => [h.square, h.kind]));
  return {
    key: `dice:${held.map((h) => `${h.square}${h.kind}`).join()}`,
    of: (square) => {
      const kind = by.get(square);
      return kind ? { cls: `db-held db-${kind}`, kids: null } : null;
    },
  };
}

// ---------------- The God King's menu ----------------

/** Your Dice Block's row in the God King's menu, or null: you carry none on this floor. `state` "roll": live. */
export interface DiceRow {
  state: "roll" | "used" | "check" | "turn" | "nothing";
  note: string;
}

/**
 * Your Dice Block's row now (nothing hidden: greyed with why): live on your turn; "Used" once rolled; never in check; greyed when nothing
 * on it can land now (the view's `nothing`, the runner's diceRollable: the review of #1305, m4). `holder`: solo's "you", or your account.
 */
export function diceRow(match: GameView, holder: string | null): DiceRow | null {
  const mine = dicePlay(match.boss, holder);
  if (!mine || mine.gone) return null;
  // (The refilling test switch, Eric's preview: live again once the last roll has landed, on your next turn (chess diceRefusal).)
  if (mine.roll && match.settings?.towerUnlimitedTest) {
    if (!mine.roll.done || mine.roll.at >= (match.boss?.crowdMoves ?? 0)) return { state: "used", note: "Dice Block. Roll again next turn." };
  } else if (mine.roll) return { state: "used", note: "Dice Block. Used on this floor." };
  if (match.phase.kind !== "play") return { state: "turn", note: "Dice Block. Wait for your turn." };
  if (inCheck(match.phase.board.fen)) return { state: "check", note: "Dice Block. Not while you're in check." };
  if (mine.nothing) return { state: "nothing", note: "Dice Block. Nothing can land now." };
  return { state: "roll", note: "Dice Block. Doesn't use your turn." };
}
