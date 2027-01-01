import { useState } from "preact/hooks";
import { duelControl, rankView } from "@chessroyale/core";
import { applyMove, sanLineToUci } from "@chessroyale/chess";
import type { Color } from "@chessroyale/chess/duel";
import type { DuelCheckView } from "./checks.ts";
import type { DuelSession, DuelSide, DuelSnapshot } from "./duel.ts";

/**
 * The extra check as a scene (Eric, Jan 1, 2027): a game 11 moves in, where the whole check plays out by itself around your own taps. The board
 * goes back 4 moves, you play them again for both sides, then two fast moves each. A drawing to decide from: every number here is a first pick.
 */
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const SAN = "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Re8 Nf1 Be6".split(" ");
/** What they answer in the fast moves, and after them. */
const THEIRS = ["d8d7", "a8d8"];
const N = { back: 4, secondsEach: 3, secondsMore: 2, fast: 2, fastSeconds: 3, noticeMs: 3_000, fastNoticeMs: 2_000, startMs: 2_500, otherMs: 1_500, replyMs: 1_200, wrongMs: 900, doneMs: 3_000 };
const COUNT = ["No", "One", "Two", "Three", "Four", "Five"];
const WORD = ["no", "one", "two", "three", "four", "five"];

function sceneCheck(chat: DuelSession["chat"], you: DuelSide, them: DuelSide): DuelSession {
  const moves = sanLineToUci(SAN);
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
  const clocks = { w: 214_000, b: 198_000 };
  let turnAt = Date.now();
  const go = (s: typeof step) => ((step = s), (since = Date.now()), tell());
  const later = (ms: number, f: () => void) => void setTimeout(f, ms);
  const live = (m: string) => (moves.push(m), fens.push(applyMove(fens.at(-1)!, m)), (ply = moves.length));
  const allBack = () => {
    go("wait");
    later(N.otherMs, () => {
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
  later(N.startMs, () => {
    clocks.w -= Date.now() - turnAt;
    go("notice");
    later(N.noticeMs, () => {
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
    } else if (step === "fast" && moves.length % 2 === 0) {
      live(m);
      since = Date.now();
      tell();
      later(N.replyMs, () => {
        live(THEIRS[(moves.length - SAN.length - 1) / 2]!);
        since = Date.now();
        if (moves.length < SAN.length + 2 * N.fast) return tell();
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
    const again = step === "notice" || step === "back" || step === "wait";
    const fastDone = moves.length - SAN.length;
    const secs = step === "back" ? left((N.back * N.secondsEach + N.secondsMore) * 1000) : step === "fast" ? left(N.fastSeconds * 1000) : null;
    const gone = Math.ceil(fastDone / 2);
    return {
      step,
      count: step === "notice" ? Math.max(1, Math.ceil(left(N.noticeMs))) : null,
      fen: fens[ply]!,
      lastMove: step === "fast" && fastDone ? moves.at(-1)! : null,
      ply,
      yours: (step === "back" && !wrong && ply < moves.length) || (step === "fast" && toMove === "w"),
      seconds: { w: step === "back" || toMove === "w" ? secs : null, b: step === "fast" && toMove === "b" ? secs : null },
      line: step === "back" ? (wrong ? "Not that one" : ply < moves.length ? `${side}'s move` : "All done") : step === "fast" ? (toMove === "w" ? "Your move" : "Their move") : "Clocks stopped",
      title: again ? "Play it back" : "Fast moves",
      words:
        step === "notice" || step === "back"
          ? wrong
            ? "We'll play the right move for you."
            : `Play the last ${WORD[N.back]} moves again, for both sides.`
          : step === "wait"
            ? `Waiting for ${them.name}…`
            : `${COUNT[N.fast]} fast moves each, with ${WORD[N.fastSeconds]} seconds for each.`,
      steps: again
        ? Array.from({ length: N.back }, (_, i) => result[i] ?? (step === "back" && i === result.length ? "now" : "next"))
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

export function useSceneCheck(chat: DuelSession["chat"], look: { w: DuelSide["look"]; b: DuelSide["look"] }, name: string): DuelSession {
  const [s] = useState(() =>
    sceneCheck(chat, { uid: null, name, look: look.w, rank: rankView({ games: 40, ladder: 2_030 }) }, { uid: null, name: "Knightowl", look: look.b, rank: rankView({ games: 40, ladder: 2_052 }) }),
  );
  return s;
}
