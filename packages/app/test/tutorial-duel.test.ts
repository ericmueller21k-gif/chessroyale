import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyMove } from "@chessroyale/chess";
import { move } from "@chessroyale/chess/duel";
import { RANKED_1V1 } from "@chessroyale/core";
import en from "../src/tutorial/duel/words/en.json" with { type: "json" };
import { fill } from "../src/i18n/index.ts";
import { CHEAT_PATH, DuelDemo, MOVES, POINTS, duelVars, forced, moments } from "../src/tutorial/duel/demo.ts";
import { TutorialClock } from "../src/tutorial/clock.ts";
import { DUEL_OPENING, DUEL_STEPS } from "../src/tutorial/duel/steps.ts";

const read = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

describe("the 1 v 1 tutorial's match", () => {
  const at = moments();

  it("is played by the game's own rules, from the vote to checkmate", () => {
    expect(at.result.state.control).toBe("blitz-rapid");
    expect(at.mate.state.moves).toEqual([MOVES.e4, MOVES.e5, MOVES.bc4, MOVES.nc6, MOVES.qf3, MOVES.bc5, MOVES.mate]);
    expect(at.mate.state.end).toMatchObject({ result: "1-0", reason: "checkmate" });
    expect(at.bc5.state.drawOffer).toBe("b");
    expect(at.declined.state.drawOffer).toBeNull();
  });

  it("your clock goes up by the added seconds as your bishop lands", () => {
    const left = (p: "e5" | "bc4") => at[p].state.clocks.w - (p === "e5" ? at.e5.now - at.e5.state.turnAt : 0);
    expect(left("bc4") - left("e5")).toBe(Number(duelVars().added) * 1000);
  });

  it("the impossible move is one the rules refuse: a rook, on a diagonal, through three pieces, taking your queen", () => {
    const { state, now } = at.cheat;
    expect(move(state, "b", MOVES.cheat, now)).toMatchObject({ ok: false, reason: "illegal" });
    const piece = (fen: string, sq: string) => fen.split(" ")[0]!.split("/")[8 - Number(sq[1])]!.replace(/\d/g, (d) => ".".repeat(Number(d)))[sq.charCodeAt(0) - 97];
    expect(CHEAT_PATH.map((sq) => piece(state.fen, sq)).join("")).toBe("rpn.PQ");
    const after = forced(state.fen, MOVES.cheat);
    expect(CHEAT_PATH.map((sq) => piece(after, sq)).join("")).toBe(".pn.Pr");
    // (Nothing else on the board changed.)
    expect(forced(applyMove(at.play.state.fen, "e2e4"), "e4e2").split(" ")[0]).toBe(at.play.state.fen.split(" ")[0]);
  });

  it("every moment is one the screens can draw, its clock standing still, and nothing is paid", () => {
    const clock = new TutorialClock();
    const d = new DuelDemo({ clock, you: { name: "You" }, wait: async () => undefined, redraw: () => undefined, onLeave: () => undefined });
    const phases = POINTS.map((p) => (d.show(p), d.snapshot().phase));
    expect(phases).toEqual(["versus", "vote", "vote", "vote", "overlay", "overlay", ...Array(9).fill("play"), "over"]);
    d.show("play");
    const s = d.snapshot();
    expect(Math.ceil((s.firstMoveBy! - clock.now()) / 1000)).toBe(RANKED_1V1.firstMoveSeconds);
    d.show("mate");
    const o = d.snapshot().outcome!;
    expect(o.coins).toBe(0);
    expect(o.xp).toBeUndefined();
    expect(o.change!.points).toBeGreaterThan(0);
    d.dispose();
  });
});

describe("the 1 v 1 tutorial's steps", () => {
  it("each has its own id, and its lines are in en.json, short, with every placeholder filled", () => {
    expect(new Set(DUEL_STEPS.map((s) => s.id)).size).toBe(DUEL_STEPS.length);
    const said = [...DUEL_OPENING, ...DUEL_STEPS.flatMap((s) => s.say ?? [])].map(String);
    for (const key of said) {
      const line = fill((en as Record<string, string>)[key] ?? "", duelVars());
      expect(line, key).not.toBe("");
      expect(line, key).not.toMatch(/[{}]/);
      expect(line.length, `${key}: ${line}`).toBeLessThanOrEqual(92);
    }
    expect(Object.keys(en).sort()).toEqual([...said].sort());
  });

  it("everything lit or tapped is named on a real screen", () => {
    const src = ["screens/Duel.tsx", "components/DuelStage.tsx", "components/DuelVote.tsx", "components/DuelRankPill.tsx", "components/MatchMenu.tsx", "components/ProfileParts.tsx", "components/EndScreen.tsx", "tutorial/duel/View.tsx"].map(read).join("\n");
    const names = DUEL_STEPS.flatMap((s) => [...(s.light ? [s.light].flat() : []), ...(s.only ? [s.only] : [])]);
    for (const name of new Set(names.filter((n) => !/^square:[a-h][1-8]$/.test(n)))) {
      const made = name.replace(/^vote-zone-.*/, "vote-zone-${z}").replace(/^duel-line-.*/, "duel-line-${l.id}");
      expect(src.includes(`"${made}"`) || src.includes(`\`${made}\``), name).toBe(true);
    }
  });
});
