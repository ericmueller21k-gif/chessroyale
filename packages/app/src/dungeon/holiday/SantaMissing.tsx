/**
 * Santa's missing piece, the scene in his intro after his card and before "START!" (Eric's brief, Dec 17: one of his own pawns, a
 * random one, is missing as the match begins; he says so, swings his bag round, reaches in, pulls out a random knight or bishop and
 * throws it onto a random empty square, then says it looks right to him). The rules picked the pawn, the piece and the square before
 * the first move (packages/chess/src/bosses/santa.ts, `missingPiece`); this only shows it, on its clock (SANTA_MISSING), from `since`.
 *
 * The frame rate: nothing here is drawn or measured per frame. His bag animation is one of his kit's (characters/santa.ts), drawn
 * ahead with the rest of them when his battle shows (BossCharacter); the flying piece is the board's own piece art in one element,
 * moved by one CSS animation (santa-missing.css); his lines go to his voice once each.
 */
import { useContext, useLayoutEffect, useState } from "preact/hooks";
import { SANTA_MISSING, pieceAt, withoutPiece } from "@chessroyale/chess";
import { SPEECH } from "@chessroyale/core";
import { BoardTurn } from "../../board-view.ts";
import { notTwice } from "../../characters/said.ts";
import { squareXY } from "../../components/GodKing.tsx";
import { Cast, flightFrom, hash } from "../../components/PowerParts.tsx";
import type { BossView } from "../../game.ts";
import { CRITICAL, bossVoice, typeMs } from "../../speech.tsx";
import { SANTA_MISSING_LINES } from "./santa-lines.ts";
import "./santa-missing.css";

type Missing = NonNullable<BossView["missing"]>;

/**
 * The thrown piece, from his hand to its square. `at`: when the throw starts (ms, the wall clock). Its animation's delay is counted
 * from its first draw and kept: the boss screen redraws every frame, and a delay worked out again on each draw restarts the lob's
 * clock, so the piece lands early and jumps back (the director's review, Dec 19; Birdie's bug of Nov 23; `Flyer` in SantaSleigh.tsx
 * keeps its own the same way).
 */
function Thrown({ at, left, top, fx, fy, piece }: { at: number; left: string; top: string; fx: string; fy: string; piece: string }) {
  const [drawn] = useState(Date.now);
  return (
    <span class="pw-flight sm-piece hb-pieces" aria-hidden="true" style={{ left, top, "--fx": fx, "--fy": fy, animationDuration: `${SANTA_MISSING.flyMs}ms`, animationDelay: `${at - drawn}ms` }}>
      <piece class={piece} />
    </span>
  );
}

/** The scene's own key for a battle: its pawn, piece and square differ from one battle to the next, so his lines do too. */
const sceneKey = (boss: Pick<BossView, "id" | "startMove">, m: Missing) => `${boss.id}:${boss.startMove}:missing:${m.pawn}${m.piece}${m.square}`;

/** What he asks as he sees the pawn is gone, and what he says once the piece has landed (with its second part, if it has one). */
export function missingLines(boss: Pick<BossView, "id" | "startMove">, m: Missing): { ask: string; verdict: string; then: string | null } {
  const key = sceneKey(boss, m);
  const ask = notTwice(SANTA_MISSING_LINES.ask, `${key}:ask`, hash(`${key}:ask`));
  const verdict = notTwice(SANTA_MISSING_LINES.verdict, `${key}:verdict`, hash(`${key}:verdict`));
  return { ask, verdict, then: SANTA_MISSING_LINES.then[verdict] ?? null };
}

/** How long his question stays once typed, so that it has faded as his verdict comes (never under a moment's reading). */
export const askHoldMs = (ask: string) => Math.max(500, SANTA_MISSING.verdictAt - SANTA_MISSING.askAt - typeMs(ask) - SPEECH.fadeMs - 80);
/** How long the first part of a verdict in two parts stays once typed: a short read, then its second part. */
const PART_HOLD_MS = 1100;

/** The piece he threw hasn't landed yet, `t` ms into the scene (before the scene, and while the intro's first frame is held: below 0). */
export const missingInAir = (t: number) => t < SANTA_MISSING.landAt;

/**
 * The intro's board until the piece lands: the same position without the piece he throws (the rules put it on the board before the
 * first move). Only while his piece is the one on that square, so a game replayed from further in is shown as it was played.
 */
export function boardBeforeLanding(fen: string, m: Missing, his: "w" | "b"): string {
  const there = pieceAt(fen, m.square);
  return there && there.color === his && there.type === m.piece ? withoutPiece(fen, m.square) : fen;
}

const WORD = { n: "knight", b: "bishop" } as const;

/** The scene, from `since`: his bag animation where he casts (Cast), the piece flying from his hand to its square, and his two lines. */
export function SantaMissing({ boss, since, now, orientation }: { boss: BossView; since: number; now: number; orientation: "white" | "black" }) {
  const m = boss.missing;
  const turn = useContext(BoardTurn);
  const t = now - since;
  const asked = !!m && t >= SANTA_MISSING.askAt;
  const landed = !!m && t >= SANTA_MISSING.verdictAt;
  useLayoutEffect(() => {
    if (!m || !asked) return;
    const { ask } = missingLines(boss, m);
    bossVoice.say(ask, `${sceneKey(boss, m)}:ask`, CRITICAL, Date.now(), askHoldMs(ask));
  }, [asked]);
  useLayoutEffect(() => {
    if (!m || !landed) return;
    const { verdict, then } = missingLines(boss, m);
    const key = sceneKey(boss, m);
    bossVoice.say(verdict, `${key}:verdict`, CRITICAL, Date.now(), then ? PART_HOLD_MS : undefined);
    if (then) bossVoice.sayKept(then, `${key}:then`, CRITICAL);
  }, [landed]);
  if (!m) return null;
  const his = boss.crowdSide === "w" ? "black" : "white";
  const flying = t >= SANTA_MISSING.throwAt && t < SANTA_MISSING.landAt;
  const from = flightFrom();
  const to = squareXY(m.square, orientation, turn);
  const pct = (v: number) => `${(v - 50) / 8}%`;
  return (
    <div class="power-moment pm-missing" data-piece={m.piece} data-square={m.square} data-stage={t < SANTA_MISSING.throwAt ? "bag" : flying ? "fly" : "landed"}>
      <Cast boss={boss.name} anim={m.piece === "n" ? "missingKnight" : "missingBishop"} since={since} now={now} runKey={`${sceneKey(boss, m)}:cast`} toward={[m.square]} orientation={orientation} />
      {flying && <Thrown at={since + SANTA_MISSING.throwAt} left={pct(from.x)} top={pct(from.y)} fx={pct(to.x)} fy={pct(to.y)} piece={`${his} ${WORD[m.piece]}`} />}
    </div>
  );
}
