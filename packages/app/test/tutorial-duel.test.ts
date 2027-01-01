import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { applyMove } from "@chessroyale/chess";
import { move } from "@chessroyale/chess/duel";
import { RANKED_1V1 } from "@chessroyale/core";
import en from "../src/tutorial/duel/words/en.json" with { type: "json" };
import { fill } from "../src/i18n/index.ts";
import { CHEAT_PATH, DuelDemo, LINES, MOVES, POINTS, duelVars, forced, moments } from "../src/tutorial/duel/demo.ts";
import { CASE_GAMES } from "../src/tutorial/duel/case-games.ts";
import { ClimbDemo, QUIET, RUNS } from "../src/tutorial/duel/climb.ts";
import { TutorialClock } from "../src/tutorial/clock.ts";
import { DUEL_OPENING, DUEL_STEPS } from "../src/tutorial/duel/steps.ts";

const read = (p: string) => readFileSync(new URL(`../src/${p}`, import.meta.url), "utf8");

describe("the 1 v 1 tutorial's match", () => {
  const at = moments();

  it("is played by the game's own rules, from the vote to checkmate", () => {
    expect(at.result.state.control).toBe("blitz-rapid");
    expect(at.mate.state.moves).toEqual([MOVES.e4, MOVES.e5, MOVES.bc4, MOVES.nc6, MOVES.qf3, MOVES.d5, MOVES.bxd5, MOVES.bc5, MOVES.mate]);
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

  it("the engine's three choices are moves they could make, and they play the third", () => {
    const { state, now } = at.qf3;
    for (const uci of LINES) expect(move(state, "b", uci, now + 1), uci).toMatchObject({ ok: true });
    expect(new Set(LINES).size).toBe(3);
    expect(at.third.state.moves.at(-1)).toBe(LINES[2]);
    // (The game itself goes on from before it.)
    expect(at.bc5.state.moves).not.toContain(LINES[2]);
  });

  it("every moment is one the screens can draw, its clock standing still, and nothing is paid", () => {
    const clock = new TutorialClock();
    const d = new DuelDemo({ clock, you: { name: "You" }, wait: async () => undefined, ahead: () => false, redraw: () => undefined, onLeave: () => undefined });
    const phases = POINTS.map((p) => (d.show(p), d.snapshot().phase));
    expect(phases).toEqual(["versus", "vote", "vote", "vote", "overlay", "overlay", ...Array(12).fill("play"), "over"]);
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

describe("the 1 v 1 tutorial's climb", () => {
  it("each run ends on the game we act on, and what he says of the careful one is so", () => {
    for (const { games } of Object.values(RUNS)) {
      expect(games.at(-1)!.found).toBe(1);
      for (const g of games.slice(0, -1)) expect(g.found).toBeLessThan(1);
    }
    // ("None of their first 10 games looks odd on its own.")
    expect(QUIET).toBeGreaterThan(1);
    expect(RUNS.careful.games.slice(0, QUIET).some((g) => g.odd)).toBe(false);
    expect(duelVars()).toMatchObject({ everyActed: 4, halfQuiet: 10, halfActed: 17 });
  });

  it("plays both climbs one board a game, and the second starts from dark boards", async () => {
    const seen: string[] = [];
    const d = new ClimbDemo({ wait: async () => undefined, redraw: () => void seen.push(`${d.run.id} ${d.at} ${d.over}${d.acted ? " acted" : ""}`) });
    await d.start(RUNS.open);
    await d.act();
    expect([d.at, d.over, d.acted]).toEqual([RUNS.open.games.length - 1, RUNS.open.games.length - 1, true]);
    await d.start(RUNS.careful);
    expect([d.run.id, d.at, d.over, d.off, d.acted, d.deep]).toEqual(["careful", 0, 0, false, false, false]);
    expect(seen).toContain("careful 0 -1");
    await d.climb(QUIET - 1);
    expect([d.at, d.deep]).toEqual([QUIET - 1, false]);
    await d.check();
    expect([d.at, d.deep, d.acted]).toEqual([RUNS.careful.games.length - 1, true, false]);
    await d.act();
    expect(d.acted).toBe(true);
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
    const page = [...new Set([...read("tutorial/duel/Case.tsx").matchAll(/\bw\("(\w+)"/g)].map((m) => m[1]!).concat(CASE_GAMES.map((g) => g.result)))].map((k) => `tutorial.duel.case.${k}`);
    const check = [...read("tutorial/duel/Check.tsx").matchAll(/"(tutorial\.duel\.check\.\w+)"/g)].map((m) => m[1]!);
    const climb = [...read("tutorial/duel/Climb.tsx").matchAll(/"(tutorial\.duel\.climb\.\w+)"/g)].map((m) => m[1]!);
    expect(Object.keys(en).sort()).toEqual([...said, ...page, ...check, ...climb].sort());
  });

  it("everything lit or tapped is named on a real screen", () => {
    const src = ["screens/Duel.tsx", "screens/duel-game.tsx", "components/DuelStage.tsx", "components/StageFrame.tsx", "components/DuelVote.tsx", "components/VoteFrame.tsx", "components/DuelRankPill.tsx", "components/MatchMenu.tsx", "components/ProfileParts.tsx", "components/EndScreen.tsx", "tutorial/duel/View.tsx", "tutorial/duel/Case.tsx", "tutorial/duel/Check.tsx"].map(read).join("\n");
    const names = DUEL_STEPS.flatMap((s) => [...(s.light ? [s.light].flat() : []), ...(s.only ? [s.only] : [])]);
    for (const name of new Set(names.filter((n) => !/^square:[a-h][1-8]$/.test(n)))) {
      const made = name.replace(/^vote-zone-.*/, "vote-zone-${z}").replace(/^duel-line-.*/, "duel-line-${l.id}");
      expect(src.includes(`"${made}"`) || src.includes(`\`${made}\``), name).toBe(true);
    }
  });
});
