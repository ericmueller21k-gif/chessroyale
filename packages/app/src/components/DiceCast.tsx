import { useEffect, useLayoutEffect } from "preact/hooks";
import { DICE_BEATS, MOO_BEATS, PULL, diceHeldSquares, pieceAt, withoutPiece } from "@chessroyale/chess";
import { diceMove, isDiceMove, type DiceMoveId, type DiceRoll } from "@chessroyale/core";
import { EFFECTS, type EffectName } from "../characters/power-art.ts";
import type { BossView } from "../game.ts";
import { partsOf } from "../boss-side.ts";
import { BoardEffects, SpriteAnim, prewarm, type BoardItem } from "./BossEffect.tsx";
import { squareXY } from "./GodKing.tsx";
import { prewarmGinger } from "./Ginger.tsx";
import { Beams, scorchItems } from "./Moo.tsx";
import { Flight, PIECE_WORD, SoundAt, onSquare, type Moment } from "./PowerParts.tsx";
import { useFrameNow } from "./Countdown.tsx";
import { freezeLine } from "./dice-lines.ts";
import { kingVoice } from "../godKing.ts";
import { CRITICAL, bossVoice } from "../speech.tsx";

/**
 * A boss move the Dice Block cast for you, played on the board as its boss plays it (Eric, Dec 9: "it rolled a boss move, the cow ray,
 * no animation nothing happened"; docs/decisions/2026-12-09-dice-cast-on-board.md). From the cast's beat (DICE_BEATS.castAt, the reel
 * gone) each move shows with its own boss's pieces, never a stand-in:
 *
 * - **Freeze, Super Freeze** (Ginger's): his ice bolt flies to the piece (the block's middle), a cold burst, and his ice forms over each
 *   piece it holds and stays while it holds.
 * - **Moonbeam, Moonbeam Flurry** (Moo's): his beam falls on each piece (the flurry's 120 ms apart), hits, and holds over it as the
 *   stunned mark, the crescent burned in under it.
 * - **Rapid Fire** (Chandy's): his three rounds hit, 150 ms apart, and the dizzy stars spin over each piece.
 * - **Leapfrog** (Chub & Chirp's): your pawn takes off, arcs over his and lands beyond.
 * - **Lasso Drag** (Wrangler's): his piece is hauled one square, his tug's slide.
 * - **Tusks** (Alfil's fusion): your two pawns rise to the board's middle, a flash, and the bishop drops onto its square with his thump.
 * - **Gnaw** (Timber's): his buck teeth gnaw their way down the file to the pawn, gone in a burst of splinters.
 *
 * Only the casting boss's own figure isn't there: he isn't on this floor (the reel's card shows whose move it is). Everything fits the
 * cast's own window (castAt to cast, 1.4 s), so the moment's length, which the runner times the turn by, doesn't change; a hold's mark
 * then stays drawn by the board layer (DiceHolds) for as long as it holds.
 */

/** Each move's beats, in ms from the cast's start (DICE_BEATS.castAt). */
export const CAST = {
  /** Ginger's ice bolt's flight (FREEZE.iceAt - FREEZE.boltAt), then his ice forming. */
  boltMs: 260,
  /** Chandy's rounds, this far apart (his RAPID_STAGGER). */
  rapidStagger: 150,
  /** The hop: takeoff, then 330 ms in the air (HOPPER_BEATS.hop's liftAt to landAt), 11% of the board high at its top. */
  hop: { liftAt: 150, landAt: 480, lift: 11 },
  /** Wrangler's tug: the piece slides one square (PULL.slideMs). */
  drag: { slideAt: 150, landAt: 150 + PULL.slideMs },
  /** Alfil's fusion (ALFIL_BEATS.fuse, sped up to fit): the pawns rise until `flashAt`, the flash, the bishop drops from `dropAt` to `landAt`. */
  fuse: { flashAt: 500, flashMs: 450, dropAt: 620, landAt: 1000 },
  /** Timber's teeth: down the file until `eatAt` (TIMBER_ANIM.gnawEatAt), the splinters after. */
  gnaw: { eatAt: 750, splinterMs: 520 },
} as const;

/** When an edit's board shows its result (ms from the cast's start): the board as it stood, its moving pieces in the air, until then. */
export function editLandMs(move: DiceMoveId): number {
  return move === "leapfrog" ? CAST.hop.landAt : move === "drag" ? CAST.drag.landAt : move === "tusks" ? CAST.fuse.landAt : move === "gnaw" ? CAST.gnaw.eatAt : 0;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
const clamp01 = (u: number) => Math.max(0, Math.min(1, u));
/** Alfil's and Wrangler's ease (smoothstep). */
const ease = (u: number) => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
const COLOR = { w: "white", b: "black" } as const;
type Orientation = "white" | "black";
type Pt = { x: number; y: number };

/** A square's middle in % of the board. */
const centre = (sq: string, o: Orientation): Pt => {
  const { x, y } = squareXY(sq, o);
  return { x: x / 8, y: y / 8 };
};

/** A piece over the board (rising, flying, sliding, dropping), in % of the board: drawn as the board draws pieces (the piece items' drop's). */
function AirPiece({ cls, at, square, scale = 1 }: { cls: string; at: Pt; square: string; scale?: number }) {
  return <piece class={`al-piece ${cls}`} style={{ left: `${r2(at.x - 6.25)}%`, top: `${r2(at.y - 6.25)}%`, scale: String(r2(scale)) }} data-square={square} />;
}

/** The square in the middle of a Super Freeze's pieces: its ice bolt's aim. */
function middleOf(squares: readonly string[]): string {
  const f = Math.round(squares.reduce((s, q) => s + q.charCodeAt(0) - 97, 0) / squares.length);
  const r = Math.round(squares.reduce((s, q) => s + Number(q[1]), 0) / squares.length);
  return `${"abcdefgh"[f]}${r}`;
}

/**
 * The move cast on the board during the moment (`t`: ms from the cast's start; `at`: when it started, wall clock): the flights and bursts
 * of a hold (its marks are the board layer's, DiceHolds), and an edit's pieces on their way. `fen`: the board as it lands; `side`: yours.
 */
export function CastPlay({ roll, fen, t, at, now, orientation, side, id }: { roll: DiceRoll; fen: string; t: number; at: number; now: number; orientation: Orientation; side: "w" | "b"; id: string }) {
  if (!isDiceMove(roll.move) || t < 0) return null;
  const move = roll.move;
  const d = roll.done;
  const his = side === "w" ? "b" : "w";
  const h = diceMove(move).hold;
  if (h) {
    if (h.kind !== "frozen" || !d?.squares?.length) return null;
    // (Ginger's freeze: his ice bolt to the piece with his crackle, a cold burst as it hits; the ice itself is DiceHolds'.)
    const aim = move === "superFreeze" ? middleOf(d.squares) : d.squares[0]!;
    return (
      <>
        <SoundAt id={`${id}:bolt`} at={at} now={now} sound="gingerCrackle" />
        {t < CAST.boltMs && <Flight name="iceBolt" square={aim} orientation={orientation} since={at} ms={CAST.boltMs} aim />}
        {t >= CAST.boltMs - 60 &&
          t < CAST.boltMs + 900 &&
          d.squares.map((sq) => <span key={sq} class="pw-frost" style={{ ...onSquare(sq, orientation), animationDelay: `${CAST.boltMs - 60 - t}ms` }} />)}
      </>
    );
  }
  if (!d) return null;
  if (move === "leapfrog" && d.from && d.square) {
    const u = clamp01((t - CAST.hop.liftAt) / (CAST.hop.landAt - CAST.hop.liftAt));
    const a = centre(d.from, orientation);
    const b = centre(d.square, orientation);
    return t >= CAST.hop.liftAt && t < CAST.hop.landAt ? (
      <div class="hb-pieces al-layer" aria-hidden="true" data-cast="leapfrog">
        <AirPiece cls={`${COLOR[side]} pawn`} square={d.square} at={{ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - CAST.hop.lift * Math.sin(Math.PI * u) }} scale={1 + 0.18 * Math.sin(Math.PI * u)} />
      </div>
    ) : null;
  }
  if (move === "drag" && d.from && d.square) {
    const u = ease((t - CAST.drag.slideAt) / (CAST.drag.landAt - CAST.drag.slideAt));
    const a = centre(d.from, orientation);
    const b = centre(d.square, orientation);
    const type = pieceAt(fen, d.square)?.type;
    return t >= CAST.drag.slideAt && t < CAST.drag.landAt ? (
      <div class="hb-pieces al-layer" aria-hidden="true" data-cast="drag">
        <AirPiece cls={`${COLOR[his]} ${PIECE_WORD[type ?? ""] ?? "knight"}`} square={d.square} at={{ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }} />
      </div>
    ) : null;
  }
  if (move === "tusks" && d.square && d.squares?.length) {
    const f = CAST.fuse;
    const mid: Pt = { x: 50, y: 50 };
    const u = clamp01(t / f.flashAt);
    const k = ease(u);
    const tf = t - f.flashAt;
    const v = clamp01((t - f.dropAt) / (f.landAt - f.dropAt));
    const to = centre(d.square, orientation);
    return (
      <div class="hb-pieces al-layer" aria-hidden="true" data-cast="tusks">
        {t < f.flashAt &&
          d.squares.map((sq) => {
            const s = centre(sq, orientation);
            return <AirPiece key={sq} cls={`${COLOR[side]} pawn al-glowing`} square={sq} at={{ x: s.x + (mid.x - s.x) * k, y: s.y + (mid.y - s.y) * k - 9 * Math.sin(Math.PI * u) }} scale={1 - 0.3 * k} />;
          })}
        {tf >= 0 && tf < f.flashMs && <span class="al-flash" style={{ scale: String(r2(0.3 + 1.2 * Math.sqrt(tf / f.flashMs))), opacity: String(r2(tf < 120 ? 1 : 1 - (tf - 120) / (f.flashMs - 120))) }} />}
        {t >= f.dropAt && t < f.landAt && <AirPiece cls={`${COLOR[side]} bishop`} square={d.square} at={{ x: mid.x + (to.x - mid.x) * v, y: mid.y + (to.y - mid.y) * v * v - 6 * Math.sin(Math.PI * Math.min(1, v * 1.4)) }} scale={1.25 - 0.25 * v} />}
        <SoundAt id={`${id}:tusks`} at={at + f.landAt} now={now} sound="alfilThump" />
      </div>
    );
  }
  if (move === "gnaw" && d.square) {
    const g = CAST.gnaw;
    const { x, y } = squareXY(d.square, orientation);
    const col = (x - 50) / 100;
    const row = (y - 50) / 100;
    // (Timber's teeth: from the board's edge on his side (the top, as you see it) down the pawn's file to it; his splinters as it goes.)
    if (t < g.eatAt) return <span class="tb-teeth" data-square={d.square} style={{ "--x0": String(col / 8), "--y0": String(-1 / 8), "--x1": String(col / 8), "--y1": String(row / 8), animationDuration: `${g.eatAt}ms`, animationDelay: `${-t}ms` }} />;
    if (t < g.eatAt + g.splinterMs) return <span class="tb-splinters" data-square={d.square} style={{ ...onSquare(d.square, orientation), animationDelay: `${g.eatAt - t}ms` }} />;
  }
  return null;
}

/**
 * The board while an edit plays (`before`: as it stood; `after`: as it lands; `t` from the cast's start): as it stood until its pieces
 * leave, without them while they're in the air, then as it lands. A hold leaves the board as it is.
 */
export function castBoard(roll: DiceRoll, before: string, after: string, t: number): string {
  const move = isDiceMove(roll.move) ? roll.move : null;
  const d = roll.done;
  if (!move || !d || diceMove(move).hold) return after;
  if (t >= editLandMs(move)) return after;
  if ((move === "leapfrog" || move === "drag") && d.from) return t >= (move === "leapfrog" ? CAST.hop.liftAt : CAST.drag.slideAt) ? withoutPiece(before, d.from) : before;
  if (move === "tusks" && d.squares) return d.squares.reduce((f, sq) => withoutPiece(f, sq), before);
  return before;
}

// ---------------- His held pieces ----------------

/** The squares a boss on the side hides now (Hollow's dark, Smudgy's hidden rook): no hold's mark shows on one. */
const hiddenOf = (boss: BossView): Set<string> =>
  new Set(partsOf(boss).flatMap((b) => [...(b.powers?.dark ?? []).map((d) => d.square), ...(b.powers?.camo?.square ? [b.powers.camo.square] : [])]));

/** When this device first saw each Freeze item's hold (it has no moment of its own: its arrival plays from then), a battle's few. */
const freezeSeen = new Map<string, number>();

/**
 * A Freeze item's hold that landed this turn (no move since: its `ply`), and when this device first saw it; null: none. Its square, and
 * its piece's word.
 */
function freshFreeze(boss: BossView): { key: string; square: string; piece: string; at: number } | null {
  const it = boss.towerItems?.find((i) => i.item === "freeze" && i.used && i.hold?.squares.length);
  if (!it?.hold || boss.board.history.length !== it.hold.ply) return null;
  const square = it.hold.squares[0]!;
  const key = `${boss.startMove}:${it.hold.ply}:${square}`;
  let at = freezeSeen.get(key);
  if (at === undefined) {
    freezeSeen.set(key, (at = Date.now()));
    if (freezeSeen.size > 20) freezeSeen.delete(freezeSeen.keys().next().value!);
  }
  return { key, square, piece: PIECE_WORD[it.hold.pieces?.[0]?.[1] ?? ""] ?? "piece", at };
}

/**
 * The holds' marks on his pieces, as each hold's own boss leaves them (PowerBoard, over the board): Ginger's ice, Moo's beam over the
 * piece and the crescent burned in under it, Chandy's dizzy stars, on each piece a hold has now (chess diceHeldSquares: a Dice Block's
 * roll, or a Freeze item's hold). In a cast's moment each forms as its move lands on it (CAST); a Freeze item's, as this device first sees
 * it land (Eric, Dec 9: "it should have made the freeze noise"): Ginger's bolt with his crackle, the burst, his ice forming, and the God
 * King's line or the boss's naming the piece. On any other screen it's simply there.
 */
export function DiceHolds({ boss, moments, now: given, orientation }: { boss: BossView; moments: readonly Moment[]; now: number; orientation: Orientation }) {
  // (A Freeze item carried: Ginger's bolt and ice made ahead, as a rolled Freeze's are.)
  usePrewarmCast(boss.towerItems?.some((i) => i.item === "freeze") ? "freeze" : undefined);
  const fresh = freshFreeze(boss);
  // (Its arrival drawn every frame on a screen that doesn't otherwise redraw: the play screen.)
  useFrameNow(!!fresh && Date.now() < fresh.at + CAST.boltMs + 1000);
  const now = Math.max(given, Date.now());
  useLayoutEffect(() => {
    if (!fresh) return;
    const line = freezeLine(fresh.key, fresh.piece);
    // (The God King's in his own bubble; the boss's in the boss in focus's, keyed by his id as his power lines are: useMomentSpeech.
    // Critical, so it cuts in on a remark once that's read; kept, so behind a critical line (his opening line, up to 7.5 s) it waits
    // its turn instead of being dropped as stale: always said while the ice is on (main red, Dec 11).)
    if (line.by === "king") kingVoice.sayKept(line.text, `freeze-item:${fresh.key}`, CRITICAL);
    else bossVoice.sayKept(line.text, `${boss.id}:${boss.startMove}:freeze-item:${fresh.key}`, CRITICAL);
  }, [fresh?.key]);
  if (!boss.towerItems?.some((i) => i.roll?.done || i.hold)) return null;
  const held = diceHeldSquares(boss.towerItems, boss.crowdMoves, boss.board.fen, boss.board.history, hiddenOf(boss));
  if (!held.length) return null;
  const m = moments.find((x) => x.kind === "diceCast" && x.dice?.done);
  // (The cast's start, wall clock; 0: no cast on this screen, the marks simply there.)
  const castStart = m ? m.at + DICE_BEATS.castAt : 0;
  // (A square this cast's move holds, in its own kind: a Moonbeam on a piece a Freeze item iced leaves the ice as it was.)
  const castKind = m?.dice && isDiceMove(m.dice.move) ? diceMove(m.dice.move).hold?.kind : undefined;
  const cast = (sq: string, kind: string) => !!castKind && castKind === kind && !!m!.dice!.done!.squares?.includes(sq);
  const ice = held.filter((h) => h.kind === "frozen");
  const beams = held.filter((h) => h.kind === "stunned");
  const dizzy = held.filter((h) => h.kind === "dizzy");
  const fx = EFFECTS.iceOverlay;
  // (Moo's beams: his flurry's timing when the flurry cast them, else his Moonbeam's; the beam falling at the cast's start.)
  const flurry = beams.some((b) => b.move === "flurry");
  const beamKind = flurry ? "flurry" : "moonbeam";
  const beamMoment = castStart && beams.some((b) => cast(b.square, "stunned")) ? ({ kind: beamKind, at: castStart - (flurry ? MOO_BEATS.flurry.beamAt : MOO_BEATS.moonbeam.beamAt) } as Pick<Moment, "kind" | "at">) : null;
  const scorch = beams.length ? scorchItems(beams.map((b) => b.square), beamMoment, 0, now) : [];
  const stars: BoardItem[] = [];
  dizzy.forEach((h, i) => {
    const since = cast(h.square, "dizzy") ? castStart + i * CAST.rapidStagger : 0;
    if (since && now < since) return;
    stars.push(since ? { square: h.square, name: "chandyDizzy", anim: "hit", then: "dizzy", since, quiet: i > 0 } : { square: h.square, name: "chandyDizzy", anim: "dizzy", since: 0, quiet: true });
  });
  // (Each ice's forming: from the cast's bolt, or a Freeze item's, as this device first saw it.)
  const iceAt = (sq: string) => (cast(sq, "frozen") ? castStart + CAST.boltMs : fresh?.square === sq ? fresh.at + CAST.boltMs : 0);
  const bolt = fresh && !cast(fresh.square, "frozen") ? fresh : null;
  return (
    <>
      {scorch.length > 0 && <BoardEffects items={scorch} orientation={orientation} class="pw-shadow-board mo-scorch" />}
      <div class="power-board db-holds" aria-hidden="true" data-held={held.map((h) => `${h.square}:${h.kind}`).join(",")}>
        {bolt && (
          <>
            <SoundAt id={`freeze-item:${bolt.key}:bolt`} at={bolt.at} now={now} sound="gingerCrackle" />
            {now < bolt.at + CAST.boltMs && <Flight name="iceBolt" square={bolt.square} orientation={orientation} since={bolt.at} ms={CAST.boltMs} aim />}
            {now >= bolt.at + CAST.boltMs - 60 && now < bolt.at + CAST.boltMs + 900 && <span class="pw-frost" style={{ ...onSquare(bolt.square, orientation), animationDelay: `${bolt.at + CAST.boltMs - 60 - now}ms` }} />}
          </>
        )}
        {ice.map((h, i) => {
          const at = iceAt(h.square);
          if (at && now < at) return null;
          return (
            <span key={`ice-${h.square}`} class="pw-ice" style={onSquare(h.square, orientation)} data-square={h.square}>
              {at ? <SpriteAnim ch={fx.ch} anim={fx.start!} then={fx.loop} since={at} sounds={i === 0 ? fx.sounds : {}} id={`dice-ice-${h.square}`} /> : <SpriteAnim ch={fx.ch} anim={fx.loop!} since={0} id={`dice-ice-${h.square}`} />}
            </span>
          );
        })}
        {beams.length > 0 && <Beams squares={beams.map((b) => b.square)} moment={beamMoment} fadeAt={0} orientation={orientation} now={now} boss={{ id: "dice", startMove: boss.startMove }} />}
        {stars.length > 0 && <BoardEffects items={stars} orientation={orientation} class="pw-fire-board ch-over" />}
      </div>
    </>
  );
}

// ---------------- Made ahead ----------------

/** Each hold's effects, made ahead once a roll lands on it (LESSONS: "A stall the first time an effect shows"). */
const CAST_FX: Partial<Record<DiceMoveId, readonly EffectName[]>> = {
  freeze: ["iceBolt"],
  superFreeze: ["iceBolt"],
  moonbeam: ["moonbeam", "moonScorch"],
  flurry: ["moonbeam", "moonScorch"],
  rapidFire: ["chandyDizzy"],
};
const warmed = new Set<string>();
/** The rolled move's effects made a slice a frame while the cube is weighed, tumbles and reels (seconds before the cast), once each. */
export function usePrewarmCast(move: string | undefined) {
  useEffect(() => {
    if (!isDiceMove(move)) return;
    if (diceMove(move).hold?.kind === "frozen") prewarmGinger();
    for (const n of CAST_FX[move] ?? []) {
      if (warmed.has(n)) continue;
      warmed.add(n);
      prewarm(n, Object.entries(EFFECTS[n].ch.anims).flatMap(([a, an]) => an.frames.map((_, i) => [a, i] as const)));
    }
  }, [move]);
}
