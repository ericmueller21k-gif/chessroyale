import { useState } from "preact/hooks";
import { duelControl, rankView } from "@chessroyale/core";
import { applyMove, sanLineToUci } from "@chessroyale/chess";
import type { Color } from "@chessroyale/chess/duel";
import type { DuelCheckView } from "./checks.ts";
import type { DuelSession, DuelSide, DuelSnapshot } from "./duel.ts";

/**
 * The extra checks as scenes (Eric, Jan 1, 2027): a game where the whole check plays out by itself around your own taps, then two fast moves
 * each. `back`: 11 moves in, the board goes back 4 moves and you play them again for both sides. `jump`: 19 moves in, the board jumps to 3
 * earlier positions out of order, their move plays and you play the move you answered with. Drawings to decide from: every number here is a
 * first pick. The screen never says which move number it is: that would tell somebody where to look it up.
 */
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const SAN = "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Re8 Nf1 Be6".split(" ");
const LONG = "Be3 Bxb3 Qxb3 Bxe3 Rxe3 Rb8 Rd1 Qd7 Ng3 Qe6 Qa4 d5 exd5 Nxd5 Ree1 Rbd8".split(" ");
/** What they answer in the two fast moves. */
const THEIRS = { back: ["d8d7", "a8d8"], jump: ["d5b6", "e6g6"] };
/** The moves the board jumps to (yours, White's): each had several good moves to choose from. */
const SPOTS = [16, 8, 12];
const N = { back: 4, secondsEach: 3, secondsMore: 2, fast: 2, fastSeconds: 3, noticeMs: 3_000, fastNoticeMs: 2_000, startMs: 2_500, otherMs: 1_500, spotSeconds: 4, spotStillMs: 700, landMs: 700, replyMs: 1_200, wrongMs: 900, doneMs: 3_000 };
const COUNT = ["No", "One", "Two", "Three", "Four", "Five"];
const WORD = ["no", "one", "two", "three", "four", "five"];

function sceneCheck(kind: "back" | "jump", chat: DuelSession["chat"], you: DuelSide, them: DuelSide): DuelSession {
  const moves = sanLineToUci(kind === "jump" ? [...SAN, ...LONG] : SAN);
  const depth = moves.length;
  const fens = [START];
  for (const m of moves) fens.push(applyMove(fens.at(-1)!, m));
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((f) => f());
  let step: DuelCheckView["step"] | "play" = "play";
  let since = Date.now();
  let ply = moves.length;
  let result: ("done" | "missed")[] = [];
  /** A wrong move just made: the right one is played for you in a moment. */
  let wrong = false;
  /** The jump: which spot, and how far it is (the position, their move, yours played). */
  let spot = 0;
  let spotAt: "still" | "asked" | "played" = "still";
  let answered: { fen: string; move: string } | null = null;
  const clocks = { w: 214_000, b: 198_000 };
  let turnAt = Date.now();
  const go = (s: typeof step) => ((step = s), (since = Date.now()), tell());
  const later = (ms: number, f: () => void) => void setTimeout(f, ms);
  const live = (m: string) => (moves.push(m), fens.push(applyMove(fens.at(-1)!, m)), (ply = moves.length));
  const allBack = () => {
    go("wait");
    later(N.otherMs, () => {
      ply = moves.length;
      go("fastNotice");
      later(N.fastNoticeMs, () => go("fast"));
    });
  };
  const replay = (how: "done" | "missed") => {
    result = [...result, how];
    wrong = false;
    ply++;
    tell();
    if (ply === moves.length) later(500, allBack);
  };
  const outOfTime = () => {
    if (step !== "back" || ply >= moves.length) return;
    replay("missed");
    later(300, outOfTime);
  };
  const jumpTo = (i: number) => {
    if (i === SPOTS.length) return allBack();
    [spot, spotAt, answered, ply] = [i, "still", null, 2 * (SPOTS[i]! - 1) - 1];
    go("jump");
    later(N.spotStillMs, () => {
      [spotAt, ply] = ["asked", ply + 1];
      go("jump");
      later(N.spotSeconds * 1000, () => spot === i && spotAt === "asked" && spotOver("missed", i));
    });
  };
  const spotOver = (how: "done" | "missed", i: number) => {
    spotAt = "played";
    result = [...result, how];
    tell();
    later(N.landMs, () => jumpTo(i + 1));
  };
  later(N.startMs, () => {
    clocks.w -= Date.now() - turnAt;
    go("notice");
    later(N.noticeMs, () => {
      if (kind === "jump") return jumpTo(0);
      ply = moves.length - N.back;
      go("back");
      later((N.back * N.secondsEach + N.secondsMore) * 1000, outOfTime);
    });
  });
  const move = (m: string) => {
    if (step === "back" && !wrong && ply < moves.length) {
      if (m === moves[ply]) return replay("done");
      wrong = true;
      tell();
      later(N.wrongMs, () => replay("missed"));
    } else if (step === "jump" && spotAt === "asked") {
      // (Any legal move is taken, and nothing says right or wrong: a second good move isn't a mistake.)
      answered = { fen: applyMove(fens[ply]!, m), move: m };
      spotOver("done", spot);
    } else if (step === "fast" && moves.length % 2 === 0) {
      live(m);
      since = Date.now();
      tell();
      later(N.replyMs, () => {
        live(THEIRS[kind][(moves.length - depth - 1) / 2]!);
        since = Date.now();
        if (moves.length < depth + 2 * N.fast) return tell();
        turnAt = Date.now();
        go("done");
        later(N.doneMs, () => go("play"));
      });
    }
  };
  const check = (now: number): DuelCheckView | undefined => {
    if (step === "play" || step === "done") return undefined;
    const toMove: Color = ply % 2 ? "b" : "w";
    const left = (ms: number) => Math.max(0, (ms - (now - since)) / 1000);
    const side = toMove === "w" ? "White" : "Black";
    const again = step !== "fastNotice" && step !== "fast";
    const asked = step === "jump" && spotAt === "asked";
    const fastDone = moves.length - depth;
    const secs = asked ? left(N.spotSeconds * 1000) : step === "back" ? left((N.back * N.secondsEach + N.secondsMore) * 1000) : step === "fast" ? left(N.fastSeconds * 1000) : null;
    const gone = Math.ceil(fastDone / 2);
    return {
      step,
      count: step === "notice" ? Math.max(1, Math.ceil(left(N.noticeMs))) : null,
      earlier: step === "back" || step === "jump",
      fen: answered && step === "jump" ? answered.fen : step === "wait" ? fens.at(-1)! : fens[ply]!,
      lastMove: step === "jump" ? (answered?.move ?? (asked ? moves[ply - 1]! : null)) : step === "fast" && fastDone ? moves.at(-1)! : null,
      ply,
      yours: asked || (step === "back" && !wrong && ply < moves.length) || (step === "fast" && toMove === "w"),
      seconds: { w: asked || step === "back" || toMove === "w" ? secs : null, b: step === "fast" && toMove === "b" ? secs : null },
      line: step === "jump" ? "An earlier position" : step === "back" ? (wrong ? "Not that one" : ply < moves.length ? `${side}'s move` : "All done") : step === "fast" ? (toMove === "w" ? "Your move" : "Their move") : "Clocks stopped",
      title: !again ? "Fast moves" : kind === "jump" ? "Jump around" : "Play it back",
      words:
        kind === "jump" && step === "notice"
          ? `The board jumps to ${WORD[SPOTS.length]} earlier positions. Play your own moves again.`
          : step === "jump"
          ? "Play the move you played here."
          : step === "notice" || step === "back"
          ? wrong
            ? "We'll play the right move for you."
            : `Play the last ${WORD[N.back]} moves again, for both sides.`
          : step === "wait"
            ? `Waiting for ${them.name}…`
            : `${COUNT[N.fast]} fast moves each, with ${WORD[N.fastSeconds]} seconds for each.`,
      steps: again
        ? Array.from({ length: kind === "jump" ? SPOTS.length : N.back }, (_, i) => result[i] ?? ((step === "back" || step === "jump") && i === result.length ? "now" : "next"))
        : Array.from({ length: N.fast }, (_, i) => (i < gone ? "done" : step === "fast" && i === gone && toMove === "w" ? "now" : "next")),
    };
  };
  const control = duelControl("blitz-rapid");
  const snapshot = (): DuelSnapshot => {
    const now = Date.now();
    const shown = check(now);
    return {
      code: "SCENE", bot: false, you: "w", phase: "play", players: { w: you, b: them },
      versusAt: null, voteAt: null, voteEndsAt: null, picks: { w: null, b: null }, control: control.id,
      clock: { baseSeconds: control.baseSeconds, incrementSeconds: control.incrementSeconds }, startsAt: now - 300_000,
      fen: fens.at(-1)!, moves: [...moves], sans: [], lastMove: moves.at(-1)!,
      clocks: { ...clocks }, turnAt: shown ? now : turnAt, running: !shown, firstMoveBy: null, drawOffer: null,
      canOffer: { w: !shown, b: !shown }, connected: { w: true, b: true }, end: null, outcome: null, gone: null,
      ...(shown ? { check: shown } : {}),
      ...(step === "done" ? { checkOver: true } : {}),
    };
  };
  const noop = () => undefined;
  return { snapshot, subscribe: (f: () => void) => (listeners.add(f), () => void listeners.delete(f)), pick: noop, move, resign: noop, draw: noop, drawNo: noop, chat, dispose: noop } as unknown as DuelSession;
}

export function useSceneCheck(kind: "back" | "jump", chat: DuelSession["chat"], look: { w: DuelSide["look"]; b: DuelSide["look"] }, name: string): DuelSession {
  const [s] = useState(() =>
    sceneCheck(kind, chat, { uid: null, name, look: look.w, rank: rankView({ games: 40, ladder: 2_030 }) }, { uid: null, name: "Knightowl", look: look.b, rank: rankView({ games: 40, ladder: 2_052 }) }),
  );
  return s;
}
