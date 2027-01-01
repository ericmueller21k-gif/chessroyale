import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { setFlagsFromString } from "node:v8";
import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { FAIRPLAY } from "@chessroyale/core";
import { keeper, usedTag, type Row } from "../scripts/anticheat-people/find.ts";
import { KEPT, climb, keepBack, sides } from "../scripts/anticheat-people/plan.ts";
import { clocksOf, sampled, type GameRec } from "../scripts/anticheat-real/common.ts";
import { Reader } from "../scripts/anticheat-real/scan.ts";
import { Sealed, makeKeys, unseal } from "../scripts/anticheat-real/seal.ts";

const row = (i: number, rating: number, tc = "180+2"): Row => [1000 + i * 3600, tc, rating, 1500, 1, 0, 0, i, 0, 60, i];

describe("the case reader's people", () => {
  it("never keeps a player the earlier runs could have drawn", () => {
    const names = Array.from({ length: 4000 }, (_, i) => `made-up-${i}`);
    const keep = keeper(new Set(names));
    expect(names.filter((n) => sampled(n) && keep(n))).toEqual([]);
    expect(names.some(keep)).toBe(true);
    expect(usedTag("Made-Up-1")).toBe(usedTag("made-up-1"));
  });

  it("gives a game the same place whoever is kept", () => {
    const pgn = (w: string, n: number) => `[Event "x"]\n[Site "https://lichess.org/aaaaaaa${n}"]\n[White "${w}"]\n[Black "z"]\n[Result "1-0"]\n[UTCDate "2026.06.01"]\n[UTCTime "00:00:00"]\n[WhiteElo "1500"]\n[BlackElo "1500"]\n[TimeControl "180+2"]\n\n${Array.from({ length: 20 }, (_, i) => `${Math.floor(i / 2) + 1}.${i % 2 ? ".." : ""} a${i % 2 ? 6 : 3} { [%clk 0:03:00] }`).join(" ")} 1-0\n\n`;
    const places = (who: string[]) => {
      const out: number[] = [];
      const r = new Reader((_rec, _at, seen) => out.push(seen), false, true, (n) => who.includes(n));
      r.feed(pgn("a", 1) + pgn("b", 2) + pgn("c", 3));
      r.flush();
      return out;
    };
    expect(places(["a", "b", "c"])).toEqual([0, 1, 2]);
    expect(places(["c"])).toEqual([2]);
  });

  it("keeps a game without the whole text it was cut from", () => {
    setFlagsFromString("--expose-gc");
    const gc = runInNewContext("gc") as () => void;
    const heap = () => (gc(), process.memoryUsage().heapUsed / 1e6);
    const moves = Array.from({ length: 20 }, (_, i) => `${Math.floor(i / 2) + 1}.${i % 2 ? ".." : ""} a3 { [%clk 0:03:00] }`).join(" ");
    const kept: GameRec[] = [];
    const before = heap();
    for (let i = 0; i < 40; i++) {
      const r = new Reader((rec) => kept.push(rec), false, true, () => true);
      r.feed(`[Event "x"]\n[Site "https://lichess.org/aaaaaa${i + 10}"]\n[White "a-made-up-long-name-${i}"]\n[Black "another-made-up-name"]\n[Result "1-0"]\n[UTCDate "2026.06.01"]\n[UTCTime "00:00:00"]\n[WhiteElo "1500"]\n[BlackElo "1500"]\n[TimeControl "180+2"]\n[Termination "A longer reason than most"]\n\n${moves} 1-0\n\n${"x".repeat(3_000_000)}\n`);
      r.flush();
    }
    expect(kept.length).toBe(40);
    expect(kept[3]![3]).toBe("a-made-up-long-name-3");
    // (40 texts of 3 MB: 120 MB when each kept game holds on to its own.)
    expect(heap() - before).toBeLessThan(30);
  });

  it("reads each clock's rating against its own 50 games before, and a climber at the top of their rating too", () => {
    const A = FAIRPLAY.duel.human.anchor;
    const rows = Array.from({ length: 80 }, (_, i) => row(i, i < 50 ? 1500 : 1500 + A.growth + 100));
    rows.splice(10, 0, row(9.5, 1900, "600+0"));
    expect(climb(rows)).toBe(51);
    const out = sides({ p: 7, rows, from: 0, isNew: false }, 0, 81).map((x) => x.s);
    expect(out[10]).toMatchObject({ speed: "rapid", rating: 1900, then: null });
    expect(out[50]!.then).toBeNull();
    expect(out[51]).toMatchObject({ n: 51, then: 1500 });
    expect(out[51]!.top).toBeGreaterThan(out[51]!.level);
    for (const s of out) expect(s.lv).toContain(s.level);
    // (An improver's games are counted from the climb, and still read against the games before it.)
    expect(sides({ p: 7, rows, from: 51, isNew: false }, 0, 30)[0]!.s).toMatchObject({ n: 0, day: 0, then: 1500 });
  });

  it("keeps the same unmarked choose players back from every other part", () => {
    const all = Array.from({ length: 2000 }, (_, i) => ({ p: (i * 7919) % 100_003, set: i % 2 ? "choose" : "learn", mark: { mark: i % 41 === 1 ? "marked" : "clean" } }));
    const [kept, rest] = [keepBack(all, ["kept"]), keepBack(all, ["learn", "choose"])];
    expect(kept.length).toBe(KEPT);
    expect(kept.every((x) => x.set === "choose" && x.mark.mark === "clean")).toBe(true);
    expect(kept.filter((x) => rest.includes(x))).toEqual([]);
    expect(rest.length).toBe(all.length - KEPT);
  });

  it("gives no increment to a side that gave it up for half the clock", () => {
    const rec = (clk: number[]) => ["", 0, "180+2", "", "", 1500, 1500, "", "", 1, "", "", clk, null] as GameRec;
    // (White plays on 90 s with no increment: a move that takes no time leaves the clock as it was. Black has the whole clock.)
    expect(clocksOf(rec([90, 180, 90, 181, 85, 180]))).toEqual({ clock: [90, 180, 90, 180, 90, 181], think: [0, 0, 0, 1000, 5000, 3000] });
    expect(clocksOf(rec([180, 180, 182, 181]))).toEqual({ clock: [180, 180, 180, 180], think: [0, 0, 0, 1000] });
  });

  it("a sealed line opens for its own key alone", () => {
    const [a, b] = [mkdtempSync(tmpdir() + "/a-") + "/", mkdtempSync(tmpdir() + "/b-") + "/"];
    new Sealed(a + "x.sealed", makeKeys(a)).line("hello");
    makeKeys(b);
    expect(unseal(a + "x.sealed", a + "key.pem")).toEqual(["hello"]);
    expect(readFileSync(a + "x.sealed", "utf8")).not.toContain("hello");
    expect(() => unseal(a + "x.sealed", b + "key.pem")).toThrow();
  });
});
