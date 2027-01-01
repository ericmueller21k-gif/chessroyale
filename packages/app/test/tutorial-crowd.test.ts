import { readFileSync, readdirSync } from "node:fs";
import { fill } from "../src/i18n/index.ts";
import { applyMove, legalMoves } from "@chessroyale/chess";
import { CROWD_SETTINGS, DEFAULT_SETTINGS, MODE_RANKS, RANKED_1V1, crowdRankOf, ladderRating, newModeRecord, placeLadder, pregameVotes } from "@chessroyale/core";
import { Chess } from "chess.js";
import { beforeAll, describe, expect, it } from "vitest";
import { TutorialClock } from "../src/tutorial/clock.ts";
import type { CrowdDemo } from "../src/tutorial/crowd/demo.ts";
import GAME from "../src/tutorial/crowd/game.json" with { type: "json" };
import { part } from "../src/tutorial/crowd/index.tsx";
import { Runner, linesOf, litNames } from "../src/tutorial/runner.ts";
import type { Step, TutorialContext } from "../src/tutorial/types.ts";

/** The 50 v 50's tutorial, its whole script played with no screen and no waiting. */
const WORDS = JSON.parse(readFileSync(new URL("../src/tutorial/crowd/words/en.json", import.meta.url), "utf8")) as Record<string, string>;
const names = (s: Step<CrowdDemo>) => [...litNames(s as unknown as Step<never>), ...(s.only ? [s.only] : [])];
const settle = () => new Promise((r) => setTimeout(r, 0));

describe("the 50 v 50's tutorial", () => {
  const said: { step: string; text: string }[] = [];
  const at: Record<string, { place: number; phase: string; alive: number; moves: string[]; score?: number }> = {};
  let demo: CrowdDemo;
  let fire = { name: "", n: 0 };

  beforeAll(async () => {
    const ctx: TutorialContext = { you: { name: "You" }, reduced: false, clock: new TutorialClock(), pawn: { flyTo: async () => undefined, off: () => undefined }, wait: async () => undefined, ahead: () => false, unseen: () => false, redraw: () => undefined, onLeave: () => undefined };
    // (`bringUp` looks for the end screen, which isn't drawn here.)
    Object.assign(globalThis, { document: globalThis.document ?? { querySelector: () => null } });
    demo = part.open(ctx);
    const run = new Runner(part, demo, { changed: () => undefined, now: () => 0, typeMs: () => 0, dark: async () => undefined });
    await run.start();
    for (let i = 0; run.state.kind !== "done" && i < 5000; i++) {
      const { state, step } = run;
      if (state.kind === "line") {
        if (step!.id === "streak") fire = demo.onFire;
        at[step!.id] ??= { place: demo.teamPlace, phase: demo.phase.kind, alive: demo.runner.alive().length, moves: [...demo.runner.boards.values()][0]!.history, score: demo.moves.at(-1)?.roundScore };
        if (state.line && !state.said) {
          const [key, vars] = typeof state.line === "string" ? [state.line, {} as Record<string, string | number>] : [state.line.k, state.line.vars];
          said.push({ step: step!.id, text: fill(WORDS[key] ?? `NO ${key}`, vars) });
        }
        run.tap(true);
      }
      await settle();
    }
    expect(run.state.kind).toBe("done");
  });

  it("plays White's game to a checkmate you give, finishing 1st", () => {
    expect(at.board).toMatchObject({ phase: "play", alive: 100 });
    expect(at.final).toMatchObject({ phase: "play", alive: 2, place: 1 });
    expect(demo.phase).toMatchObject({ kind: "results", placement: 1, youWon: true, gameWinner: "w" });
  });

  it("starts from the usual position, and your first pick is 1. e4", () => {
    expect([demo.settings.crowdStart, demo.settings.openingMoves]).toEqual(["normal", 0]);
    expect(at.board!.moves).toEqual([]);
    expect([part.steps.find((s) => s.id === "pick")!.only, part.steps.find((s) => s.id === "pick-to")!.only]).toEqual(["square:e2", "square:e4"]);
    expect(at.black!.moves).toEqual(["e2e4"]);
  });

  it("explains the score where your pick earned some, then the list moves you up by it", () => {
    expect(at.score!.score).toBeGreaterThan(0);
    expect([at["list-you"]!.place, at.moved!.place]).toEqual([17, 5]);
    expect(said.find((s) => s.step === "moved")!.text).toBe("That pick just moved you up 12 places.");
    expect(at.line!.place).toBe(at.moved!.place);
  });

  it("the player he shows with the flame is on a streak that pays, at the list's top", () => {
    expect(fire).toEqual({ name: "Zugzwang Zoe", n: 9 });
    expect(fire.n).toBeGreaterThanOrEqual(CROWD_SETTINGS.crowdScoring!.streakFrom);
    expect(said.filter((s) => s.step === "streak").map((s) => s.text)).toEqual([
      "The flame on Zugzwang Zoe means 9 strong moves in a row, each one the best move or close to it.",
      "3 or more in a row earns a little extra on every move. On a Normal start, the count begins after 5 picks.",
    ]);
  });

  it("the last move is the only mate there is, and the best one by the review", () => {
    const fen = GAME.played.split(" ").slice(0, -1).reduce(applyMove, new Chess().fen());
    const last = GAME.played.split(" ").at(-1)!;
    expect(legalMoves(fen).filter((m) => new Chess(applyMove(fen, m)).isCheckmate())).toEqual([last]);
    expect(GAME.scores.at(-1)!.startsWith(`${last}1000 `)).toBe(true);
  });

  it("is safe at the first cut, as the lines say, with nobody tied at the line", () => {
    const { keep } = CROWD_SETTINGS.crowdCuts![0]!;
    expect(at.line!.place).toBeLessThan(keep / 2);
    expect(demo.cut).toEqual({ out: 2 * (50 - keep), left: keep });
  });

  it("the power-up's first move is the one you're told to take", async () => {
    const step = part.steps.find((s) => s.id === "power-pick-to")!;
    expect(step.only).toBe("square:f3");
    expect(at["power-shown"]!.moves.length).toBe(26);
    expect(GAME.scores[26]!.startsWith("d1f3")).toBe(true);
    expect(said.find((s) => s.step === "power-shown")!.text).toContain("the 3 best moves");
  });

  it("the rank's example: this game's own places, three of Black's who gained and one of White's cut at the first cut who lost", () => {
    const rows = demo.rankExample;
    expect(rows.map((r) => [r.player.name, r.player.team, r.player.placement, r.player.outAtMove, r.points])).toEqual([
      ["Scotch Scotty", "b", 2, null, 20],
      ["Modern Molly", "b", 16, 33, 15],
      ["Rookery Rory", "b", 27, 26, 12],
      ["Tempo Tess", "w", 91, CROWD_SETTINGS.crowdCuts![0]!.after, -16],
    ]);
    expect(said.filter((s) => s.step.startsWith("rank")).map((s) => s.text)).toEqual([
      "Your rank comes from how well you pick and how long you last, so you can gain points even when your team loses.",
      "These three on Black lost the game, but they all gained points because they picked well.",
      "Tempo Tess was on the winning team, but got cut early and lost points.",
      "This game was only practice, so it doesn't change your XP or your rank.",
    ]);
  });

  it("the example's rank points are the server's own math over this match, everybody settled at one rank", () => {
    const { players } = demo.runner.state;
    // (The match keeps a person's points a move at each cut: yours are the same as the ones the demo keeps for everybody.)
    expect(demo.windows.get("you")).toEqual(players.find((p) => p.id === "you")!.perMoveAt);
    const start = newModeRecord("crowd");
    const ladder = placeLadder(start.rating);
    expect(Math.abs(ladderRating(ladder) - start.rating)).toBeLessThan(1);
    const record = { ...start, rd: RANKED_1V1.rating.minRd, games: MODE_RANKS.crowd.placements, ladder, peak: ladder };
    const all = players.map((p) => ({ id: p.id, record, party: null, place: p.placement!, perMoveAt: demo.windows.get(p.id)!, left: false }));
    for (const r of demo.rankExample) expect(crowdRankOf(r.player.id, record, all, 0)!.change.points, r.player.name).toBe(r.points);
  });

  it("every line has its words, every number in it is filled, and every word is used", () => {
    expect(said.filter((s) => /NO |[{}]|undefined|NaN/.test(s.text))).toEqual([]);
    const used = new Set(part.steps.flatMap((s) => linesOf(s as unknown as Step<never>).map((l) => (typeof l === "string" ? l : l.k))));
    // (`ex.`: the example's own card.)
    const card = readFileSync(new URL("../src/tutorial/crowd/RankExample.tsx", import.meta.url), "utf8");
    for (const k of ["title", "tag"]) if (card.includes(`"tutorial.crowd.ex.${k}"`)) used.add(`tutorial.crowd.ex.${k}`);
    if (card.includes("`tutorial.crowd.ex.${side}`")) for (const side of ["b", "w"]) used.add(`tutorial.crowd.ex.${side}`);
    expect(Object.keys(WORDS).filter((k) => !used.has(k))).toEqual([]);
  });

  it("every name it lights is on a real screen", () => {
    const src = new URL("../src/", import.meta.url);
    const files = ["screens/", "components/"].flatMap((d) => readdirSync(new URL(d, src)).filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(new URL(d + f, src), "utf8")));
    const code = [...files, readFileSync(new URL("tutorial/crowd/RankExample.tsx", src), "utf8")].join("\n");
    const options = new Set(pregameVotes({ ...DEFAULT_SETTINGS, ...CROWD_SETTINGS }).flatMap((v) => v.options.map((o) => o.id)));
    // (Made as they're drawn: a vote's zones and cards by their option, and the two bars by their kind.)
    const has = (n: string) => new RegExp(`(data-tut|tut)=(\\{[^}]*)?"([^"]* )?${n}[ "]`).test(code) || (/^vote-(zone|card)-/.test(n) && options.has(n.slice(10)) && (code.includes(`data-tut={\`${n.slice(0, 10)}\${o.id}\`}`))) || (["xp", "rp"].includes(n) && code.includes("data-tut={kind}")) || (/^rank-ex-[bw]$/.test(n) && code.includes("data-tut={`rank-ex-${side}`}"));
    expect([...new Set(part.steps.flatMap(names))].filter((n) => !n.startsWith("square:") && !has(n))).toEqual([]);
  });
});
