import { describe, expect, it } from "vitest";
import { RANKED_1V1 } from "@chessroyale/core";
import {
  canAbort,
  duelRules,
  canMate,
  canOfferDraw,
  clockLeft,
  conductOf,
  declineDraw,
  duelStartsAt,
  firstMoveBy,
  move,
  newDuel,
  nextDeadline,
  offerDraw,
  pick,
  resign,
  scoreOf,
  tick,
  type Color,
  type DuelState,
} from "../src/duel/index.ts";

const VOTE = RANKED_1V1.voteSeconds * 1000;
/** From the vote's close to play: its result, then the countdown (Dec 13). */
const OVERLAY = RANKED_1V1.overlayMs + RANKED_1V1.countdownMs;
const FIRST = RANKED_1V1.firstMoveSeconds * 1000;

/** A game in play at `t` (the vote closed with these picks), its clocks as voted. */
function playing(w: "bullet" | "blitz" | "rapid" | null = "blitz", b: "bullet" | "blitz" | "rapid" | null = "blitz", testSeconds?: number): { s: DuelState; t: number } {
  let s = newDuel(0, { testSeconds });
  if (w) s = pick(s, "w", w, 100).state;
  if (b) s = pick(s, "b", b, 200).state;
  // (Both picks in: the vote closes a beat after the second, RANKED_1V1.voteBothPickedMs.)
  const t = s.voteEndsAt + OVERLAY;
  s = tick(s, t);
  expect(s.phase).toBe("play");
  return { s, t };
}

/** Plays moves in turn, `gap` ms apart (each must be legal). */
function play(s: DuelState, t: number, moves: string[], gap = 1000): { s: DuelState; t: number } {
  for (const m of moves) {
    t += gap;
    const c: Color = s.moves.length % 2 === 0 ? "w" : "b";
    const r = move(s, c, m, t);
    expect(r.ok, `${m} at ply ${s.moves.length}: ${r.ok ? "" : r.reason}`).toBe(true);
    s = r.state;
  }
  return { s, t };
}

describe("1 v 1: the vote and the start", () => {
  it("the vote: picks change until time's up, then the voted control's clocks, the overlay, then play", () => {
    let s = newDuel(1000);
    expect(s.phase).toBe("vote");
    expect(VOTE).toBe(10_000);
    expect(nextDeadline(s)).toBe(1000 + VOTE);
    s = pick(s, "w", "bullet", 2000).state;
    s = pick(s, "w", "rapid", 3000).state;
    // (One pick in: the vote keeps its whole time.)
    expect(nextDeadline(s)).toBe(1000 + VOTE);
    expect(pick(s, "b", "nonsense", 4100).ok).toBe(false);
    expect(tick(s, 1000 + VOTE - 1).phase).toBe("vote");
    s = tick(s, 1000 + VOTE);
    expect(s.phase).toBe("overlay");
    expect(s.control).toBe("rapid-10-0");
    expect(s.clocks).toEqual({ w: 600_000, b: 600_000 });
    expect(pick(s, "w", "bullet", 1000 + VOTE + 10).ok).toBe(false);
    expect(nextDeadline(s)).toBe(1000 + VOTE + OVERLAY);
    s = tick(s, 1000 + VOTE + OVERLAY);
    expect(s.phase).toBe("play");
    expect(s.turnAt).toBe(1000 + VOTE + OVERLAY);
  });

  it("both picked: the vote closes a beat later (Eric, Nov 25); a change in the beat counts and doesn't put the close back", () => {
    const BEAT = RANKED_1V1.voteBothPickedMs;
    let s = newDuel(1000);
    s = pick(s, "w", "rapid", 2000).state;
    s = pick(s, "b", "blitz", 4000).state;
    expect(s.voteEndsAt).toBe(4000 + BEAT);
    expect(nextDeadline(s)).toBe(4000 + BEAT);
    // Black changes its mind in the beat: it counts; the close stays.
    s = pick(s, "b", "bullet", 4000 + BEAT / 2).state;
    expect(s.voteEndsAt).toBe(4000 + BEAT);
    expect(tick(s, 4000 + BEAT - 1).phase).toBe("vote");
    s = tick(s, 4000 + BEAT);
    expect(s.phase).toBe("overlay");
    expect(s.control).toBe("blitz-rapid");
    expect(s.startsAt).toBe(4000 + BEAT + OVERLAY);
    expect(pick(s, "w", "bullet", 4000 + BEAT + 1).ok).toBe(false);
    // The second pick just before time's up: the vote's own end, never later.
    let late = pick(newDuel(0), "w", "rapid", 100).state;
    late = pick(late, "b", "rapid", VOTE - 200).state;
    expect(late.voteEndsAt).toBe(VOTE);
  });

  it("the vote's result, then a 5-second countdown, then play (Eric, Dec 13): no move before it, the first move window from its end; Abort in it is a dodge", () => {
    expect(RANKED_1V1.countdownMs).toBe(5_000);
    expect(duelStartsAt(1000)).toBe(1000 + RANKED_1V1.overlayMs + RANKED_1V1.countdownMs);
    let s = pick(newDuel(0), "w", "bullet", 100).state;
    s = pick(s, "b", "rapid", 200).state;
    const closes = s.voteEndsAt;
    s = tick(s, closes);
    expect(s.startsAt).toBe(closes + RANKED_1V1.overlayMs + RANKED_1V1.countdownMs);
    // Through the result and the whole countdown: still before play, no move taken, no first move due.
    for (const t of [closes + RANKED_1V1.overlayMs - 1, closes + RANKED_1V1.overlayMs, s.startsAt! - 1]) {
      const g = tick(s, t);
      expect(g.phase).toBe("overlay");
      expect(firstMoveBy(g)).toBeNull();
      expect(move(g, "w", "e2e4", t)).toMatchObject({ ok: false, reason: "phase" });
      expect(canAbort(g)).toBe(true);
    }
    expect(nextDeadline(s)).toBe(s.startsAt);
    const play = tick(s, s.startsAt!);
    expect(play.phase).toBe("play");
    expect(firstMoveBy(play)).toBe(s.startsAt! + FIRST);
    // Abort in the countdown: the game is called off, a dodge for the one who pressed it (both there), as in the vote.
    const aborted = resign(s, "b", s.startsAt! - 2000).state;
    expect(aborted.end).toMatchObject({ result: "aborted", reason: "abort", by: "b" });
    expect(conductOf(aborted.end!, aborted, { w: true, b: true })).toEqual({ b: "dodge" });
    // A rules set with no countdown starts right after the result.
    expect(tick(pick(newDuel(0), "w", "blitz", 10).state, VOTE, { ...duelRules(), countdownMs: 0 }).startsAt).toBe(VOTE + RANKED_1V1.overlayMs);
  });

  it("nobody picks: Blitz 5+3; one pick: it counts", () => {
    expect(tick(newDuel(0), VOTE).control).toBe("blitz-rapid");
    expect(tick(pick(newDuel(0), "b", "bullet", 10).state, VOTE).control).toBe("bullet");
  });

  it("no move before play", () => {
    const s = newDuel(0);
    expect(move(s, "w", "e2e4", 100)).toMatchObject({ ok: false, reason: "phase" });
    expect(move(tick(s, VOTE), "w", "e2e4", VOTE + 10)).toMatchObject({ ok: false, reason: "phase" });
  });
});

describe("1 v 1: first moves and the clocks", () => {
  it("first moves are untimed; the clocks start after Black's; the increment after each timed move", () => {
    let { s, t } = playing("blitz", "blitz");
    expect(firstMoveBy(s)).toBe(t + FIRST);
    ({ s, t } = play(s, t, ["e2e4"], 15_000));
    expect(s.clocks).toEqual({ w: 300_000, b: 300_000 });
    expect(firstMoveBy(s)).toBe(t + FIRST);
    ({ s, t } = play(s, t, ["e7e5"], 19_000));
    expect(s.clocks).toEqual({ w: 300_000, b: 300_000 });
    expect(firstMoveBy(s)).toBeNull();
    // White thinks 10 s: 10 s off, 3 s back.
    expect(clockLeft(s, "w", t + 4000)).toBe(296_000);
    expect(clockLeft(s, "b", t + 4000)).toBe(300_000);
    ({ s, t } = play(s, t, ["g1f3"], 10_000));
    expect(s.clocks).toEqual({ w: 293_000, b: 300_000 });
    expect(s.times).toEqual([15_000, 19_000, 10_000]);
  });

  it("Rapid 10+0 (Dec 28): nothing comes back after a move, and the clock runs out at ten minutes of a side's own thinking", () => {
    let { s, t } = playing("rapid", "rapid");
    ({ s, t } = play(s, t, ["e2e4", "e7e5"], 5000));
    ({ s, t } = play(s, t, ["g1f3", "b8c6"], 10_000));
    expect(s.clocks).toEqual({ w: 590_000, b: 590_000 });
    expect(nextDeadline(s)).toBe(t + 590_000);
    expect(tick(s, t + 589_999).phase).toBe("play");
    expect(tick(s, t + 590_000).end).toMatchObject({ result: "0-1", reason: "timeout", by: "w" });
  });

  it("a game begun before Dec 28 keeps its own clock (Rapid 10+5, Bullet 2+1): the increment it was voted at", () => {
    const { s: s0, t } = playing("rapid", "rapid");
    for (const [control, base, inc] of [["rapid", 600_000, 5000], ["bullet-blitz", 120_000, 1000]] as const) {
      const g = play({ ...s0, control, clocks: { w: base, b: base } }, t, ["e2e4", "e7e5", "g1f3"], 3000).s;
      expect(g.clocks, control).toEqual({ w: base - 3000 + inc, b: base });
      expect(g.control).toBe(control);
    }
  });

  it("a first move that doesn't come aborts: White's from the start, Black's from White's", () => {
    let { s, t } = playing();
    expect(nextDeadline(s)).toBe(t + FIRST);
    const late = tick(s, t + FIRST);
    expect(late.end).toEqual({ result: "aborted", reason: "no_first_move", by: "w", at: t + FIRST });
    expect(scoreOf(late, "w")).toBeNull();
    ({ s, t } = play(s, t, ["d2d4"], 5000));
    const blackLate = tick(s, t + FIRST + 1);
    expect(blackLate.end).toMatchObject({ result: "aborted", reason: "no_first_move", by: "b", at: t + FIRST });
    // A move after the deadline isn't played.
    expect(move(s, "b", "d7d5", t + FIRST + 5)).toMatchObject({ ok: false, reason: "over" });
  });

  it("flagging loses: the moment the clock reaches zero, and a move after it isn't played", () => {
    let { s, t } = playing("bullet", "bullet");
    ({ s, t } = play(s, t, ["e2e4", "e7e5"]));
    expect(nextDeadline(s)).toBe(t + 60_000);
    const flagged = move(s, "w", "g1f3", t + 60_001);
    expect(flagged).toMatchObject({ ok: false, reason: "over" });
    expect(flagged.state.end).toEqual({ result: "0-1", reason: "timeout", by: "w", at: t + 60_000 });
    expect(flagged.state.clocks.w).toBe(0);
    // Just in time is in time.
    expect(move(s, "w", "g1f3", t + 59_999).ok).toBe(true);
  });

  it("a flag is a draw when the side on time can't mate: a lone king, or a king with one knight or one bishop", () => {
    expect(canMate("8/8/8/8/8/8/8/K1k5 w - - 0 1", "b")).toBe(false);
    expect(canMate("8/8/8/8/8/8/n7/K1k5 w - - 0 1", "b")).toBe(false);
    expect(canMate("8/8/8/8/8/8/b7/K1k5 w - - 0 1", "b")).toBe(false);
    expect(canMate("8/8/8/8/8/8/bb6/K1k5 w - - 0 1", "b")).toBe(true);
    expect(canMate("8/8/8/8/8/8/p7/K1k5 w - - 0 1", "b")).toBe(true);
    expect(canMate("8/8/8/8/8/8/nn6/K1k5 w - - 0 1", "b")).toBe(true);
    expect(canMate("8/8/8/8/8/8/r7/K1k5 w - - 0 1", "b")).toBe(true);
    // A queen up, flagging against a lone king: a draw.
    let { s, t } = playing("bullet", "bullet");
    ({ s, t } = play(s, t, ["e2e4", "e7e5"]));
    s = { ...s, fen: "7k/8/8/8/8/8/8/QK6 w - - 0 1" };
    const end = tick(s, t + 60_000).end;
    expect(end).toMatchObject({ result: "1/2-1/2", reason: "timeout_vs_insufficient", by: "w" });
    // And against a king with a pawn left: a loss.
    s = { ...s, fen: "7k/7p/8/8/8/8/8/QK6 w - - 0 1" };
    expect(tick(s, t + 60_000).end).toMatchObject({ result: "0-1", reason: "timeout" });
  });

  it("a test's clock: its seconds for each side, no increment", () => {
    let { s, t } = playing("rapid", "rapid", 5);
    expect(s.clocks).toEqual({ w: 5000, b: 5000 });
    ({ s, t } = play(s, t, ["e2e4", "e7e5", "g1f3"]));
    expect(s.clocks.w).toBe(4000);
  });
});

describe("1 v 1: moves and endings", () => {
  it("only the side to move, only legal moves, promotions naming their piece", () => {
    const { s, t } = playing();
    expect(move(s, "b", "e7e5", t + 1)).toMatchObject({ ok: false, reason: "turn" });
    expect(move(s, "w", "e2e5", t + 1)).toMatchObject({ ok: false, reason: "illegal" });
    expect(move(s, "w", "e2e4q", t + 1)).toMatchObject({ ok: false, reason: "illegal" });
    expect(move(s, "w", 42, t + 1)).toMatchObject({ ok: false, reason: "illegal" });
    const promo = { ...s, fen: "8/P6k/8/8/8/8/8/K7 w - - 0 1" };
    expect(move(promo, "w", "a7a8", t + 1)).toMatchObject({ ok: false, reason: "illegal" });
    const r = move(promo, "w", "a7a8n", t + 1);
    expect(r.ok).toBe(true);
    expect(r.san).toBe("a8=N");
  });

  it("checkmate wins (the fool's mate)", () => {
    const { s } = play(...Object.values(playing()) as [DuelState, number], ["f2f3", "e7e5", "g2g4", "d8h4"]);
    expect(s.end).toMatchObject({ result: "0-1", reason: "checkmate", by: "w" });
    expect(s.sans.at(-1)).toBe("Qh4#");
    expect(scoreOf(s, "b")).toBe(1);
    expect(scoreOf(s, "w")).toBe(0);
  });

  it("threefold repetition draws by itself", () => {
    const { s } = play(...Object.values(playing()) as [DuelState, number], ["g1f3", "g8f6", "f3g1", "f6g8", "g1f3", "g8f6", "f3g1", "f6g8"]);
    expect(s.end).toMatchObject({ result: "1/2-1/2", reason: "repetition" });
    expect(s.moves).toHaveLength(8);
  });

  it("repetition counts positions, not boards: castling rights make a position different", () => {
    // The knights out and back, then the rooks to g1/g8 and back: the board as after 1.Nf3 Nf6, but with only the
    // queenside castling rights left. That board stood once with all rights (ply 2), so it's a new position.
    const { s: a, t: ta } = play(...(Object.values(playing()) as [DuelState, number]), ["g1f3", "g8f6", "h1g1", "h8g8", "g1h1", "g8h8", "f3g1", "f6g8", "g1f3", "g8f6"]);
    // (Counting boards alone, this would be the third time: a draw.)
    expect(a.end).toBeNull();
    const { s: b } = play(a, ta, ["f3g1", "f6g8", "g1f3", "g8f6"]);
    expect(b.end).toMatchObject({ reason: "repetition" });
    expect(b.moves).toHaveLength(14);
  });

  it("repetition counts positions, not boards: an en passant capture there makes a position different", () => {
    const base = playing().s;
    // White's e-pawn steps past Black's d4 pawn: e3 can be taken en passant, once. The same board with Black to move
    // later (the kings out and back, twice) is another position: its third time on the board is only its second as a
    // position, so the game goes on; the draw comes with the next position's third time.
    const s0: DuelState = { ...base, fen: "4k3/8/8/8/3p4/8/4P3/4K3 w - - 0 1", moves: ["e2e4", "e7e5"], reps: {}, clocks: { w: 60_000, b: 60_000 } };
    const { s: a, t: ta } = play(s0, base.turnAt, ["e2e4", "e8d8", "e1f1", "d8e8", "f1e1", "e8d8", "e1f1", "d8e8", "f1e1"]);
    expect(a.fen.split(" ")[3]).toBe("-");
    expect(a.end).toBeNull();
    const { s: b } = play(a, ta, ["e8d8"]);
    expect(b.end).toMatchObject({ reason: "repetition" });
  });

  it("stalemate, not enough material and the 50-move rule draw", () => {
    const base = playing().s;
    const s = { ...base, moves: ["e2e4", "e7e5"], turnAt: base.turnAt, clocks: { w: 60_000, b: 60_000 } };
    expect(move({ ...s, fen: "7k/5Q2/8/6K1/8/8/8/8 w - - 0 1" }, "w", "g5g6", base.turnAt + 1).state.end).toMatchObject({ reason: "stalemate" });
    // A rook against a knight goes on; the bishop taking the knight leaves too little to mate.
    expect(move({ ...s, fen: "7k/8/8/8/8/8/8/K5nR w - - 0 1" }, "w", "a1a2", base.turnAt + 1).state.end).toBeNull();
    expect(move({ ...s, fen: "7k/8/8/8/8/8/6n1/K4B2 w - - 0 1" }, "w", "f1g2", base.turnAt + 1).state.end).toMatchObject({ reason: "insufficient_material" });
    expect(move({ ...s, fen: "7k/8/8/8/8/8/8/K5R1 w - - 99 80" }, "w", "g1g2", base.turnAt + 1).state.end).toMatchObject({ reason: "fifty_moves" });
    // Mate on the hundredth half-move still wins.
    expect(move({ ...s, fen: "7k/8/6K1/8/8/8/8/R7 w - - 99 80" }, "w", "a1a8", base.turnAt + 1).state.end).toMatchObject({ reason: "checkmate", result: "1-0" });
  });
});

describe("1 v 1: resigning, aborting and draws", () => {
  it("before both first moves it's an abort (no result); after, resigning loses", () => {
    expect(canAbort(newDuel(0))).toBe(true);
    expect(resign(newDuel(0), "b", 100).state.end).toMatchObject({ result: "aborted", reason: "abort", by: "b" });
    let { s, t } = playing();
    ({ s, t } = play(s, t, ["e2e4"]));
    expect(canAbort(s)).toBe(true);
    expect(resign(s, "w", t).state.end).toMatchObject({ result: "aborted", reason: "abort", by: "w" });
    ({ s, t } = play(s, t, ["c7c5"]));
    expect(canAbort(s)).toBe(false);
    const r = resign(s, "b", t + 5);
    expect(r.state.end).toMatchObject({ result: "1-0", reason: "resign", by: "b", at: t + 5 });
    expect(resign(r.state, "w", t + 6)).toMatchObject({ ok: false, reason: "over" });
  });

  it("a draw offer: accepted is a draw; declined, its maker waits three moves; the receiver moving lets it lapse", () => {
    let { s, t } = playing();
    expect(canOfferDraw(s, "w")).toBe(false);
    ({ s, t } = play(s, t, ["e2e4", "e7e5"]));
    expect(canOfferDraw(s, "w")).toBe(true);
    s = offerDraw(s, "w", t).state;
    expect(s.drawOffer).toBe("w");
    expect(offerDraw(s, "w", t).ok).toBe(false);
    // Accepting: a draw by agreement.
    expect(offerDraw(s, "b", t + 1).state.end).toMatchObject({ result: "1/2-1/2", reason: "agreement" });
    // Declined: White offers again only after 3 more moves of its own.
    s = declineDraw(s, "b", t + 1).state;
    expect(s.drawOffer).toBeNull();
    expect(canOfferDraw(s, "w")).toBe(false);
    expect(canOfferDraw(s, "b")).toBe(true);
    ({ s, t } = play(s, t, ["g1f3", "b8c6", "f1c4", "g8f6"]));
    expect(canOfferDraw(s, "w")).toBe(false);
    ({ s, t } = play(s, t, ["d2d3", "f8c5"]));
    expect(canOfferDraw(s, "w")).toBe(true);
    // Offered, then White moves: it stands; Black moves: it lapses.
    s = offerDraw(s, "w", t).state;
    ({ s, t } = play(s, t, ["e1g1"]));
    expect(s.drawOffer).toBe("w");
    ({ s, t } = play(s, t, ["e8g8"]));
    expect(s.drawOffer).toBeNull();
    expect(canOfferDraw(s, "w")).toBe(false);
  });
});

describe("1 v 1: the clocks a finished game keeps", () => {
  // Blitz 5+3, both first moves made and White's second: Black to move, its clock at 5:00 as the turn began.
  const blackToMove = () => {
    const p = playing();
    return play(p.s, p.t, ["e2e4", "e7e5", "g1f3"]);
  };

  it("a resignation keeps the last turn's thinking off the side to move, whoever resigns", () => {
    const { s, t } = blackToMove();
    const white = s.clocks.w;
    for (const c of ["b", "w"] as const) {
      const end = resign(s, c, t + 120_000).state;
      expect(end.end!.reason).toBe("resign");
      expect(end.clocks).toEqual({ w: white, b: 180_000 });
      expect(clockLeft(end, "b", t + 500_000)).toBe(180_000);
    }
  });

  it("so does an agreed draw", () => {
    const { s, t } = blackToMove();
    const offered = offerDraw(s, "w", t + 1000).state;
    const end = offerDraw(offered, "b", t + 90_000).state;
    expect(end.end!.reason).toBe("agreement");
    expect(end.clocks).toEqual({ w: s.clocks.w, b: 210_000 });
  });

  it("before both first moves the clocks haven't run: an abort, a first move that never came and a cup game's resignation keep them whole", () => {
    const { s, t } = playing();
    expect(resign(s, "w", t + 5000).state.clocks).toEqual({ w: 300_000, b: 300_000 });
    const none = tick(s, t + FIRST + 5000);
    expect(none.end!.reason).toBe("no_first_move");
    expect(none.clocks).toEqual({ w: 300_000, b: 300_000 });
    const cup = newDuel(0, { fixed: "blitz", event: { drawFrom: 30 } });
    const at = tick(cup, 0).startsAt!;
    const quit = resign(cup, "w", at + 5000).state;
    expect(quit.end!.reason).toBe("resign");
    expect(quit.clocks.w).toBe(quit.clocks.b);
  });

  it("a mating move's own thinking comes off and its increment goes on; the mated side keeps its time", () => {
    const p = playing();
    const { s, t } = play(p.s, p.t, ["f2f3", "e7e5", "g2g4"]);
    const mate = move(s, "b", "d8h4", t + 10_000).state;
    expect(mate.end!.reason).toBe("checkmate");
    expect(mate.clocks).toEqual({ w: s.clocks.w, b: 293_000 });
  });

  it("a flag noticed late leaves zero, and the other side's clock as it was", () => {
    const { s, t } = blackToMove();
    expect(tick(s, t + 400_000).clocks).toEqual({ w: s.clocks.w, b: 0 });
  });
});

describe("1 v 1: who left early (ranked's leave rules, L1)", () => {
  const both = { w: true, b: true };
  const end = (reason: Parameters<typeof conductOf>[0]["reason"], by: Color | null, result: "aborted" | "1-0" | "0-1" | "1/2-1/2" = "aborted") => ({ result, reason, by, at: 0 });

  it("Abort during the vote or before both first moves: a dodge for the one who pressed it", () => {
    const { s, t } = playing();
    const r = resign(s, "b", t + 10);
    expect(r.state.end?.reason).toBe("abort");
    expect(conductOf(r.state.end!, r.state, both)).toEqual({ b: "dodge" });
    // During the vote too.
    const v = resign(newDuel(0), "w", 100);
    expect(conductOf(v.state.end!, v.state, both)).toEqual({ w: "dodge" });
  });
  it("Abort after the other player left: theirs (they left first)", () => {
    expect(conductOf(end("abort", "w"), newDuel(0), { w: true, b: false })).toEqual({ b: "dodge" });
    // Still waiting for the other to arrive (no game yet): the one who pressed it.
    expect(conductOf(end("abort", "w"), null, { w: true, b: false })).toEqual({ w: "dodge" });
  });
  it("no first move: a dodge for the side to move, or for whoever was gone; both gone: nobody", () => {
    const { s, t } = playing();
    const r = tick(s, t + FIRST);
    expect(r.end?.reason).toBe("no_first_move");
    expect(conductOf(r.end!, r, both)).toEqual({ w: "dodge" });
    expect(conductOf(r.end!, r, { w: false, b: true })).toEqual({ w: "dodge" });
    // White still there, Black gone (closed the app during the vote): Black's.
    expect(conductOf(r.end!, r, { w: true, b: false })).toEqual({ b: "dodge" });
    expect(conductOf(r.end!, r, { w: false, b: false })).toEqual({});
  });
  it("a no-show: the one who didn't come; nobody if neither did", () => {
    expect(conductOf(end("no_show", "b"), null, { w: true, b: false })).toEqual({ b: "dodge" });
    expect(conductOf(end("no_show", null), null, { w: false, b: false })).toEqual({});
    // One the server never told about the game (its code never reached them): nobody's.
    expect(conductOf(end("no_show", "b"), null, { w: true, b: false }, { knew: { w: true, b: false } })).toEqual({});
  });
  it("resigning before your 3rd move is a leave; from it, an honest loss", () => {
    let { s, t } = playing();
    ({ s, t } = play(s, t, ["e2e4", "e7e5", "g1f3", "b8c6"]));
    // White has made 2 moves, Black 2.
    const early = resign(s, "w", t + 10).state;
    expect(early.end?.reason).toBe("resign");
    expect(conductOf(early.end!, early, both)).toEqual({ w: "leave" });
    ({ s, t } = play(s, t, ["f1c4"]));
    // White 3 (a plain loss), Black still 2 (a leave).
    expect(conductOf(resign(s, "w", t + 10).state.end!, s, both)).toEqual({});
    expect(conductOf(resign(s, "b", t + 10).state.end!, s, both)).toEqual({ b: "leave" });
  });
  it("a flag while gone, the opponent there: a leave (abandoning); otherwise a plain loss", () => {
    expect(conductOf(end("timeout", "w", "0-1"), null, { w: false, b: true })).toEqual({ w: "leave" });
    expect(conductOf(end("timeout", "w", "0-1"), null, both)).toEqual({});
    expect(conductOf(end("timeout", "w", "0-1"), null, { w: false, b: false })).toEqual({});
    // A flag that's a draw (the other side can't mate): nobody.
    expect(conductOf(end("timeout_vs_insufficient", "w", "1/2-1/2"), null, { w: false, b: true })).toEqual({});
  });
  it("checkmate, draws and the rest: nobody", () => {
    for (const reason of ["checkmate", "stalemate", "repetition", "fifty_moves", "insufficient_material", "agreement"] as const) {
      expect(conductOf(end(reason, "w", "0-1"), null, { w: false, b: true })).toEqual({});
    }
  });
});

describe("a Weekly Cup game (DuelState.event: docs/areas/events.md)", () => {
  const T0 = 1_000_000;
  const R = duelRules();
  const cup = () => newDuel(T0, { fixed: "blitz", event: { drawFrom: 30 } });
  /** Into play (no vote: it closes as it opens, then the overlay). */
  const playing = () => tick(cup(), T0 + (R.overlayMs + R.countdownMs));

  it("no vote: Blitz 3+2 from the start, the overlay, then play", () => {
    const g = tick(cup(), T0);
    expect(g.phase).toBe("overlay");
    expect(g.control).toBe("blitz");
    expect(g.clocks).toEqual({ w: 180_000, b: 180_000 });
    expect(playing().phase).toBe("play");
  });
  it("a first move that doesn't come loses the game (a forfeit), White's and then Black's", () => {
    const w = tick(playing(), T0 + (R.overlayMs + R.countdownMs) + R.firstMoveMs);
    expect(w.end).toMatchObject({ result: "0-1", reason: "no_first_move", by: "w" });
    const afterE4 = move(playing(), "w", "e2e4", T0 + (R.overlayMs + R.countdownMs) + 1000).state;
    const b = tick(afterE4, T0 + (R.overlayMs + R.countdownMs) + 1000 + R.firstMoveMs);
    expect(b.end).toMatchObject({ result: "1-0", reason: "no_first_move", by: "b" });
  });
  it("no Abort: resigning before both first moves is a loss", () => {
    const g = playing();
    expect(canAbort(g)).toBe(false);
    expect(resign(g, "w", T0 + (R.overlayMs + R.countdownMs) + 10).state.end).toMatchObject({ result: "0-1", reason: "resign", by: "w" });
  });
  it("no draw offers before a side's 30th move", () => {
    let g = playing();
    let t = T0 + (R.overlayMs + R.countdownMs);
    const plies = ["g1f3", "g8f6", "f3g1", "f6g8"];
    for (let i = 0; i < 4; i++) g = move(g, i % 2 ? "b" : "w", plies[i], (t += 100)).state;
    expect(canOfferDraw(g, "w")).toBe(false);
    expect(offerDraw(g, "w", t).ok).toBe(false);
    expect(canOfferDraw({ ...g, event: { drawFrom: 2 } }, "w")).toBe(true);
  });
  it("a ranked game is as before: the vote, and a missed first move aborts", () => {
    const g = tick(newDuel(T0), T0 + R.voteMs + (R.overlayMs + R.countdownMs) + R.firstMoveMs);
    expect(g.end).toMatchObject({ result: "aborted", reason: "no_first_move" });
    expect(canAbort(tick(newDuel(T0), T0 + R.voteMs + (R.overlayMs + R.countdownMs)))).toBe(true);
  });
});
