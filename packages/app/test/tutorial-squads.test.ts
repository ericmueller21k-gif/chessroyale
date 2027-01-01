import { describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { coin, squadsRng } from "@chessroyale/chess/squads";
import { SQUADS } from "@chessroyale/core";
import { DemoSquads } from "../src/tutorial/squads/client.ts";
import { DEMO_SEED, FINAL_GAME, PAIRS_PICKS, PAIRS_PLAYED, RELAY_GAMES } from "../src/tutorial/squads/games.ts";
import { YOU } from "../src/tutorial/squads/server.ts";
import { TutorialClock } from "../src/tutorial/clock.ts";
import { Runner, litNames, linesOf } from "../src/tutorial/runner.ts";
import { SquadsDemo } from "../src/tutorial/squads/demo.ts";
import { SQUADS_OPENING, SQUADS_STEPS } from "../src/tutorial/squads/steps.ts";
import type { Line, Step, TutorialContext, TutorialPart } from "../src/tutorial/types.ts";
import words from "../src/tutorial/squads/words/en.json";
import { dutyOf, myBoards, standingsOrder } from "../src/squads-view.ts";

/** A demo on a clock the test holds. */
function demo() {
  const c = new DemoSquads();
  const s = c.stage;
  /** You play your scripted move, then the half ends. */
  const move = () => {
    const key = s.live!.m.key;
    const mv = s.yourMove()!;
    c.choose(key, mv);
    if (s.live!.m.format !== "relay") c.lock(key);
    expect(c.matches.get(key)!.visible[YOU]).toBe(mv);
    s.endHalf();
    return mv;
  };
  const votes = () => {
    for (const i of [0, 1, 2]) {
      s.openVote(i);
      c.castVote(s.voteOption(i));
      s.othersVote(1000);
      s.closeVote();
    }
    s.drawBracket();
  };
  return { c, s, move, votes };
}

describe("the Squads tutorial's stand-in lobby", () => {
  it("its games are legal and end in mate; its coins fall as the script says", () => {
    for (const g of [...RELAY_GAMES, FINAL_GAME]) {
      const chess = new Chess();
      for (const m of g) chess.move({ from: m.slice(0, 2), to: m.slice(2, 4) });
      expect(chess.isCheckmate()).toBe(true);
    }
    PAIRS_PICKS.forEach((plies, board) =>
      plies.forEach(([a, b], ply) => {
        const flip = coin(squadsRng(DEMO_SEED, "r1m0", ply >> 1, ply % 2 ? "b" : "w", board, "coin"));
        expect([a, b][flip], `board ${board + 1}, ply ${ply}`).toBe(PAIRS_PLAYED[board]![ply]);
      }),
    );
  });

  it("the whole lesson on the app's own client: the votes, Relay won 2–1, Pairs' coin and token, the final won 3 votes of 4", () => {
    const { c, s, move, votes } = demo();
    expect(c.lobby!.phase).toBe("filled");
    expect(c.lobby!.players).toHaveLength(SQUADS.squadCount * SQUADS.squadSize);
    expect(new Set(c.lobby!.players.map((p) => p.name)).size).toBe(c.lobby!.players.length);

    votes();
    expect(c.lobby!.rules).toMatchObject({ mode: "classic", start: "standard", clock: { id: SQUADS.clockDefault } });

    // Relay: you open board 3, then carry on board 1, where a teammate began.
    s.openMatch(0);
    expect(c.matches.get("r0m0")!.state).toBe("break");
    s.startHalf();
    expect(myBoards(c.matches.get("r0m0")!, YOU)!.you).toBe(2);
    expect(move()).toBe("e2e4");
    s.startHalf();
    expect(dutyOf(c.matches.get("r0m0")!, YOU)).toBeNull();
    s.endHalf();
    s.startHalf();
    expect(myBoards(c.matches.get("r0m0")!, YOU)!.you).toBe(0);
    expect(c.matches.get("r0m0")!.boards[0]!.moves).toEqual(["e2e4", "e7e5"]);
    expect(move()).toBe("g1f3");

    // Ahead to the last board, 1–1.
    c.skipTo((x) => (x.startHalf(), x.playTo(8, "w")));
    const last = c.matches.get("r0m0")!;
    expect(last.boards.map((b) => b.result?.winner ?? null)).toEqual(["b", "b", null]);
    expect(Math.min(...last.banks)).toBeGreaterThan(30_000);
    expect(move()).toBe("c3d5");
    expect(c.matches.get("r0m0")!.result).toMatchObject({ winner: 0, points: [2, 1] });
    s.endMatch();
    expect(c.lobby!.bracket.filter((b) => b.round === 0).every((b) => b.winner !== null)).toBe(true);
    expect(c.lobby!.squads[1]!.placement).toBe(5);

    // Pairs: your partner's e4 wins the coin; the same move on board 2 burns a token.
    s.openMatch(1);
    expect(c.lobby!.bracket.find((b) => b.key === "r1m0")!.squads).toEqual([0, 2]);
    s.startHalf();
    s.partnersPick();
    expect(Object.values(c.matches.get("r1m0")!.visible)).toEqual(["e2e4"]);
    expect(move()).toBe("d2d4");
    expect(c.matches.get("r1m0")!.boards[0]!.moves).toEqual(["e2e4"]);
    s.startHalf();
    s.playTo(1, "b");
    s.partnersPick();
    expect(move()).toBe("d8d5");
    expect(c.matches.get("r1m0")!.tokens).toEqual([SQUADS.tokens.perMatch - 1, SQUADS.tokens.perMatch]);

    // The final.
    c.skipTo((x) => {
      x.endMatch({ winner: 0, points: [2, 0] });
      x.openMatch(2);
    });
    expect([...c.matches.keys()]).toEqual(["r2m0"]);
    expect(c.matches.get("r2m0")!.sides.map((x) => x.squadId)).toEqual([0, 4]);
    c.skipTo((x) => (x.startHalf(), x.playTo(11, "w")));
    s.partnersPick();
    expect(move()).toBe("h3h7");
    const vote = c.matches.get("r2m0")!.last!.events.find((e) => e.kind === "vote")!;
    expect(vote).toMatchObject({ move: "h3h7", tally: [{ votes: 3 }, { votes: 1 }] });
    s.endMatch();
    expect(standingsOrder(c.lobby!)[0]).toBe(0);
    expect(c.lobby!.squads[0]!.placement).toBe(1);
  });

  it("a move the lesson didn't light is refused and changes nothing", () => {
    const { c, s, votes } = demo();
    votes();
    s.openMatch(0);
    s.startHalf();
    c.choose("r0m0", "d2d4");
    expect(c.matches.get("r0m0")!.visible[YOU]).toBeUndefined();
    expect(c.note).toBeNull();
  });

  it("holding on a step as long as you like never costs a move", () => {
    let now = Date.now();
    const c = new DemoSquads(() => now);
    c.skipTo((x) => (x.openVote(0), x.closeVote(), x.drawBracket(), x.openMatch(0), x.startHalf()));
    now += 600_000;
    c.choose("r0m0", "e2e4");
    c.stage.endHalf();
    expect(c.matches.get("r0m0")!.boards[2]!.moves).toEqual(["e2e4"]);
  });
});

describe("the Squads tutorial's steps", () => {
  const files = import.meta.glob("../src/{components,screens}/*.tsx", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
  const screens = Object.values(files).join("\n");
  const names = SQUADS_STEPS.flatMap((s) => [...litNames(s as Step<never>), ...(s.only ? [s.only] : [])]).map((n) => n.replace(/^square:[a-h][1-8]@/, ""));

  it("light only what the real screens mark", () => {
    // (A mark with a value in it, `vote-zone-${…}`, is found by its start.)
    for (const n of new Set(names)) {
      const stem = /^(vote-zone-|vote-card-|sq-bracket-)/.exec(n)?.[0];
      expect(screens.includes(stem ? `data-tut={\`${stem}` : `data-tut="${n}"`) || new RegExp(`data-tut=\\{[^}]*"${n}"`).test(screens) || screens.includes(`row(mine, "${n}")`) || screens.includes(`<Board tut="${n}"`), n).toBe(true);
    }
  });

  it("say lines that exist, each with the values it names, and leave none over", () => {
    const said = new Set([...SQUADS_OPENING, ...SQUADS_STEPS.flatMap((s) => linesOf(s as Step<never>))].map(keyOf));
    expect([...said].sort()).toEqual(Object.keys(words).sort());
  });

  const keyOf = (l: Line) => (typeof l === "string" ? l : l.k);

  /** Plays every step up to and with `id`, as `&at=` does, on a clock that stands still. */
  async function at(id: string): Promise<SquadsDemo> {
    let now = 1_000_000;
    const ctx = { you: { name: "You" }, reduced: false, clock: new TutorialClock(() => {}, () => now), pawn: { flyTo: async () => {}, off() {} }, wait: async () => {}, ahead: () => false, unseen: () => false, redraw() {}, onLeave() {} } satisfies TutorialContext;
    const d = new SquadsDemo(ctx);
    const part = { id: "squads", open: () => d, steps: SQUADS_STEPS, View: () => null as never } satisfies TutorialPart<SquadsDemo>;
    const runner = new Runner(part, d, { changed() {}, now: () => now, typeMs: () => 0, failed: (e) => { throw e; }, dark: async () => {} });
    await runner.start(id);
    expect(runner.step?.id).toBe(id);
    expect(ctx.clock.held).toBe(true);
    return d;
  }
  const line = (d: SquadsDemo, id: string) => {
    const s = SQUADS_STEPS.find((x) => x.id === id)!;
    const text = [s.say as string | string[]].flat().map((k) => (words as Record<string, string>)[k]!).join(" ");
    return text.replace(/\{(\w+)\}/g, (_, v: string) => String(s.vars!(d)[v]));
  };

  it("light the move the script plays, on the board that asks for it", async () => {
    for (const s of SQUADS_STEPS) {
      const square = /^square:(..)@sq-board$/.exec(s.only ?? "")?.[1];
      const to = s.id.endsWith("-to");
      if (square) expect((await at(s.id)).stage.yourMove()!.slice(to ? 2 : 0, to ? 4 : 2), s.id).toBe(square);
    }
  });

  it("say what happened: who started your next board, and whose move the coin played", async () => {
    const next = await at("next-board");
    expect(line(next, "next-board")).toContain(next.client.nameOf(next.client.matches.get("r0m0")!.boards[0]!.by![0]![0]!));
    const coin = await at("coin");
    const e = coin.client.matches.get("r1m0")!.last!.events.find((x) => x.kind === "pair")!;
    if (e.kind !== "pair") throw new Error("no pair");
    expect(line(coin, "coin")).toContain(coin.client.nameOf(e.players[e.coin!]!));
  });

  it("fill every value a line names (none is left as {name})", async () => {
    const beam = SQUADS_OPENING[0] as Exclude<Line, string>;
    expect((words as Record<string, string>)[beam.k]).toContain("{size}");
    expect(beam.vars).toEqual({ size: SQUADS.squadSize });
    for (const s of SQUADS_STEPS) if (s.vars) expect(line(await at(s.id), s.id), s.id).not.toMatch(/[{}]|undefined/);
    for (const s of SQUADS_STEPS) if (!s.vars) for (const key of linesOf(s as Step<never>).map(keyOf)) expect((words as Record<string, string>)[key], key).not.toContain("{");
  });
});
