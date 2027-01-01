import { useState } from "preact/hooks";
import { duelControl, rankView } from "@chessroyale/core";
import { START_FEN, applyMove, sanLineToUci } from "@chessroyale/chess";
import { madeUpSpots, popularSpots } from "./checks-openings.ts";
import { CHECK_TRY, DuelChecks, type CheckGame } from "./checks-run.ts";
import type { DuelSession, DuelSide, DuelSnapshot } from "./duel.ts";

/**
 * The extra checks as scenes (Eric, Jan 1, 2027): the real check (checks-run.ts) over a game that answers by itself. `back`: 11 moves in, the
 * board goes back 4 moves. `jump`: 19 moves in, the board jumps to 3 earlier positions. `open`: the same game, with two openings of your own (made up) and a popular one.
 */
const SAN = "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a6 Bb3 Ba7 h3 h6 Nbd2 Re8 Nf1 Be6".split(" ");
const LONG = "Be3 Bxb3 Qxb3 Bxe3 Rxe3 Rb8 Rd1 Qd7 Ng3 Qe6 Qa4 d5 exd5 Nxd5 Ree1 Rbd8".split(" ");
/** What they answer in the two fast moves. */
const THEIRS = { back: ["d8d7", "a8d8"], jump: ["d5b6", "e6g6"], open: ["d5b6", "e6g6"] };
/** Your 16th, 8th and 12th moves: each had several good moves to choose from. */
const SPOTS = [30, 14, 22];
const OPENINGS = () => [...["London System", "Queen's Gambit Declined"].map((n) => madeUpSpots().find((s) => s.name === n)!), popularSpots().find((s) => s.name === "Sicilian Defense, Najdorf")!];

function sceneCheck(kind: "back" | "jump" | "open", chat: DuelSession["chat"], you: DuelSide, them: DuelSide): DuelSession {
  const moves = sanLineToUci(kind !== "back" ? [...SAN, ...LONG] : SAN);
  let fen = moves.reduce(applyMove, START_FEN);
  const theirs = [...THEIRS[kind]];
  const listeners = new Set<() => void>();
  const tell = () => listeners.forEach((f) => f());
  const clocks = { w: 214_000, b: 198_000 };
  let turnAt = Date.now();
  let held = false;
  const control = duelControl("blitz-rapid");
  const play = (m: string) => {
    fen = applyMove(fen, m);
    moves.push(m);
    tell();
  };
  const game: CheckGame = {
    snapshot: () => {
      const now = Date.now();
      return {
        code: "SCENE", bot: false, you: "w", phase: "play", players: { w: you, b: them },
        versusAt: null, voteAt: null, voteEndsAt: null, picks: { w: null, b: null }, control: control.id,
        clock: { baseSeconds: control.baseSeconds, incrementSeconds: control.incrementSeconds }, startsAt: now - 300_000,
        fen, moves: [...moves], sans: [], lastMove: moves.at(-1)!,
        clocks: { ...clocks }, turnAt: held ? now : turnAt, running: !held, firstMoveBy: null, drawOffer: null,
        canOffer: { w: !held, b: !held }, connected: { w: true, b: true }, end: null, outcome: null, gone: null,
      } as DuelSnapshot;
    },
    subscribe: (f) => (listeners.add(f), () => void listeners.delete(f)),
    move: (m) => {
      const answer = theirs.shift();
      if (!answer) return;
      play(m);
      setTimeout(() => play(answer), 1_200);
    },
    hold: () => {
      if (!held) clocks.w -= Date.now() - turnAt;
      held = true;
      tell();
    },
    release: (cost = 0) => {
      clocks.w -= cost;
      [held, turnAt] = [false, Date.now()];
      tell();
    },
  };
  const check = new DuelChecks(game, { ...CHECK_TRY, kind, from: null, startMs: [2_500, 2_500] }, undefined, undefined, SPOTS, OPENINGS);
  check.start();
  const noop = () => undefined;
  return {
    snapshot: () => {
      const view = check.view(Date.now());
      return { ...game.snapshot(), ...(view ? { check: view } : {}), ...(check.over() ? { checkOver: true } : {}) };
    },
    subscribe: (f: () => void) => {
      const off = [game.subscribe(f), check.subscribe(f)];
      return () => off.forEach((x) => x());
    },
    move: (m: string) => void check.move(m),
    pick: noop, resign: noop, draw: noop, drawNo: noop, chat, dispose: () => check.dispose(),
  } as unknown as DuelSession;
}

export function useSceneCheck(kind: "back" | "jump" | "open", chat: DuelSession["chat"], look: { w: DuelSide["look"]; b: DuelSide["look"] }, name: string): DuelSession {
  const [s] = useState(() =>
    sceneCheck(kind, chat, { uid: null, name, look: look.w, rank: rankView({ games: 40, ladder: 2_030 }) }, { uid: null, name: "Knightowl", look: look.b, rank: rankView({ games: 40, ladder: 2_052 }) }),
  );
  return s;
}
