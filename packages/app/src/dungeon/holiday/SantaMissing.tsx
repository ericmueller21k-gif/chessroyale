/**
 * Santa's missing piece, the scene in his intro after his card and before "START!" (Eric's brief, Dec 17; Dec 20: "He's supposed to
 * replace the pawn with it"). One of his own pawns, a random one, is missing as the match begins. First the board shows its square empty
 * and marked while he looks about and asks where it went; then he swings his bag round, reaches in, pulls out a knight or a bishop and
 * throws it onto that square, and says it looks right to him. The rules picked the pawn and the piece before the first move
 * (packages/chess/src/bosses/santa.ts, `missingPiece`); this only shows it, on its clock (SANTA_MISSING), from `since`.
 *
 * He plays it where he stands, in a phone's bar or beside a computer's board (`InPlace`, `pm-stay`), never on the board: stepped up to
 * the board's top corner as a cast stands a boss on a phone, his big figure covered his own back ranks, the missing pawn's square among
 * them (Eric, Dec 20: "he was kind of like blocking it when he fetched his other piece"). The piece flies from his hand there.
 *
 * The frame rate: nothing here is drawn or measured per frame. His bag animation is one of his kit's (characters/santa.ts), drawn
 * ahead with the rest of them when his battle shows (BossCharacter); his hand is measured once, as the piece is first drawn; the mark
 * and the flying piece are one element each, moved by one CSS animation (santa-missing.css); his lines go to his voice once each.
 */
import { useContext, useLayoutEffect, useRef, useState } from "preact/hooks";
import { SANTA_MISSING, pieceAt, withoutPiece } from "@chessroyale/chess";
import { SPEECH } from "@chessroyale/core";
import { BoardTurn } from "../../board-view.ts";
import { notTwice } from "../../characters/said.ts";
import { SANTA, SANTA_HELD } from "../../characters/santa.ts";
import { bodyOf } from "../../characters/stand.ts";
import { figurePoint } from "../../components/BossCharacter.tsx";
import { squareXY } from "../../components/GodKing.tsx";
import { InPlace, flightFrom, hash, onComputer, onSquare } from "../../components/PowerParts.tsx";
import type { BossView } from "../../game.ts";
import { CRITICAL, bossVoice, typeMs } from "../../speech.tsx";
import { SANTA_MISSING_LINES } from "./santa-lines.ts";
import "./santa-missing.css";

type Missing = NonNullable<BossView["missing"]>;

/**
 * Where his hand is on the board (in eighths of the board's size, as squareXY: a square's middle is 50 + 100 × its column), from where
 * his figure stands on this screen (a phone's bar or a computer's side). Null where no figure of his shows: the corner's old point then.
 */
function handOnBoard(root: Element | null): { x: number; y: number } | null {
  const board = root?.closest(".board-wrap")?.querySelector<HTMLElement>(".hb-board");
  const b = board?.getBoundingClientRect();
  if (!b?.width) return null;
  for (const el of document.querySelectorAll<HTMLElement>(".boss-char:not(.place-results) .boss-char-sprite")) {
    if (el.getBoundingClientRect().width < 1) continue;
    const at = figurePoint(el, SANTA, SANTA_HELD.x, SANTA_HELD.y);
    return { x: (800 * (at.x - b.left)) / b.width, y: (800 * (at.y - b.top)) / b.width };
  }
  return null;
}

/** How far across his frame his drawing reaches in the scene (frame px, every frame of both bag animations). Measured once. */
let sceneReach: { x0: number; x1: number } | null = null;
function reachInScene(): { x0: number; x1: number } {
  if (!sceneReach) {
    let [x0, x1] = [SANTA.w, -1];
    for (const a of ["missingKnight", "missingBishop"])
      for (const f of SANTA.anims[a]!.frames) {
        const b = bodyOf(SANTA, f);
        [x0, x1] = [Math.min(x0, b.x0), Math.max(x1, b.x1)];
      }
    sceneReach = { x0, x1: x1 + 1 };
  }
  return sceneReach;
}
/** The gap kept between his drawing and the board's edge while he steps back (px). */
const SIDE_GAP = 4;

/**
 * How far his figure beside a computer's board steps back from it for the scene (px, 0: none), so that nothing he draws in it (his bag
 * swung round to his front, his throwing arm) lies over the board or the eval bar beside it. At rest his place may lie a little over the
 * board's edge (Eric, Nov 4: fine for a boss's moves), but this scene must leave the board clear (Eric, Dec 20). Measured once, as the
 * scene first draws, from his figure as it stands.
 */
function stepBack(screen: Element | null): number {
  const sprite = screen?.querySelector<HTMLElement>(".boss-char.place-side .boss-char-sprite");
  const wrap = screen?.querySelector(".board-row .board-wrap")?.getBoundingClientRect();
  if (!sprite || !wrap?.width || sprite.getBoundingClientRect().width < 1) return 0;
  const bar = screen!.querySelector(".board-row > .eval-bar")?.getBoundingClientRect();
  const edge = Math.min(wrap.left, bar?.width ? bar.left : Infinity);
  const { x0, x1 } = reachInScene();
  const right = Math.max(figurePoint(sprite, SANTA, x0, 0).x, figurePoint(sprite, SANTA, x1, 0).x);
  return Math.max(0, Math.ceil(right + SIDE_GAP - edge));
}

/**
 * The thrown piece, from his hand to its square. `at`: when the throw starts (ms, the wall clock). Its animation's delay is counted
 * from its first draw and kept, and so is where it leaves from (his hand, measured then): the boss screen redraws every frame, and a
 * delay worked out again on each draw restarts the lob's clock, so the piece lands early and jumps back (the director's review, Dec 19;
 * Birdie's bug of Nov 23; `Flyer` in SantaSleigh.tsx keeps its own the same way).
 */
function Thrown({ at, to, piece }: { at: number; to: { x: number; y: number }; piece: string }) {
  const [drawn] = useState(Date.now);
  const ref = useRef<HTMLSpanElement>(null);
  const [from, setFrom] = useState<{ x: number; y: number } | null>(null);
  // (Measured before the first paint, so its first frame is already at his hand.)
  useLayoutEffect(() => setFrom(handOnBoard(ref.current) ?? flightFrom()), []);
  const pct = (v: number) => `${(v - 50) / 8}%`;
  const f = from ?? flightFrom();
  return (
    <span ref={ref} class="pw-flight sm-piece hb-pieces" aria-hidden="true" style={{ left: pct(f.x), top: pct(f.y), "--fx": pct(to.x), "--fy": pct(to.y), visibility: from ? "visible" : "hidden", animationDuration: `${SANTA_MISSING.flyMs}ms`, animationDelay: `${at - drawn}ms` }}>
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

/**
 * The scene, from `since`: his bag animation where he stands (InPlace), the missing pawn's square marked until the piece lands on it,
 * the piece flying from his hand to that square, and his two lines.
 */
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
  // (On a computer he steps back from the board's edge for the scene, if his bag would reach over it: styles.css reads `--sm-back`.)
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!m || !onComputer()) return;
    const screen = root.current?.closest<HTMLElement>(".screen");
    const back = stepBack(screen ?? null);
    if (!screen || !back) return;
    screen.style.setProperty("--sm-back", `${back}px`);
    return () => screen.style.removeProperty("--sm-back");
  }, [!!m]);
  if (!m) return null;
  const his = boss.crowdSide === "w" ? "black" : "white";
  const flying = t >= SANTA_MISSING.throwAt && t < SANTA_MISSING.landAt;
  const stage = t < SANTA_MISSING.bagAt ? "ask" : t < SANTA_MISSING.throwAt ? "bag" : flying ? "fly" : "landed";
  return (
    <div ref={root} class="power-moment pm-stay pm-missing" data-piece={m.piece} data-square={m.square} data-stage={stage}>
      <InPlace runKey={`${sceneKey(boss, m)}:cast`} anims={[m.piece === "n" ? "missingKnight" : "missingBishop"]} since={since} boss={boss.name} />
      {t < SANTA_MISSING.landAt && (
        <span class="sm-empty hb-pieces" data-square={m.square} style={onSquare(m.square, orientation, turn)}>
          <piece class={`${his} pawn`} />
        </span>
      )}
      {flying && <Thrown at={since + SANTA_MISSING.throwAt} to={squareXY(m.square, orientation, turn)} piece={`${his} ${WORD[m.piece]}`} />}
    </div>
  );
}
