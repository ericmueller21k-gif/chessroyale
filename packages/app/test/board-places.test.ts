import { beforeEach, describe, expect, it, vi } from "vitest";
import { BOARD_SKINS, RANDOM_BOARD, randomBoard } from "@chessroyale/core";

/**
 * A board for White and a board for Black (Eric, Dec 30: "select a default board for W and B, and then can also set ? for either or both
 * which randomly does a board they own"): each place's own, today's pick on both, "?" from the game's id (every board as likely, the same
 * after a reload), and what a page knows before the account answers.
 */
let stored: Map<string, string>;
/** A page's load: what it stored stays, everything in memory is gone. */
async function page() {
  vi.resetModules();
  return import("../src/prefs.ts");
}
beforeEach(() => {
  stored = new Map();
  vi.stubGlobal("localStorage", { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => void stored.set(k, v), removeItem: (k: string) => void stored.delete(k) });
});

describe("the two places", () => {
  it("the free board a device had is both colors'; a pick for one leaves the other's, after a reload too", async () => {
    stored.set("brc.boardColors", "green");
    let p = await page();
    expect([p.boardPick("w"), p.boardPick("b")]).toEqual(["green", "green"]);
    p.setBoardColors("gold", ["w"]);
    expect([p.boardPick("w"), p.boardPick("b")]).toEqual(["gold", "green"]);
    p = await page();
    expect([p.boardPick("w"), p.boardPick("b")]).toEqual(["gold", "green"]);
    p.setBoardColors("classic");
    expect([p.boardPick("w"), p.boardPick("b")]).toEqual(["classic", "classic"]);
    expect([...stored.keys()]).toEqual(["brc.boardColors"]);
  });

  it("the account's win, each in its own place, and are there on the next page before the account answers; signed out, the device's again", async () => {
    let p = await page();
    p.setBoardColors("green");
    p.setAccountBoards({ w: "walnut", b: null, owned: ["walnut"] });
    expect([p.boardPick("w"), p.boardPick("b")]).toEqual(["walnut", "green"]);
    p = await page();
    expect([p.boardColorsShown("w", "G"), p.boardColorsShown("b", "G")]).toEqual(["walnut", "green"]);
    p.setAccountBoards(null);
    expect([p.boardPick("w"), p.boardPick("b")]).toEqual(["green", "green"]);
  });

  it("damaged or unknown boards kept on the device are left out", async () => {
    for (const junk of ["{", "7", JSON.stringify({ w: "nope", b: 3, owned: ["x", null, "walnut"] })]) {
      stored.set("brc.accountBoards", junk);
      const p = await page();
      expect([p.boardPick("w"), p.boardPick("b")]).toEqual(["classic", "classic"]);
    }
  });
});

describe('"?"', () => {
  it("one board for a whole game: drawn again, a reload before and after the account answers, and a board won meanwhile", async () => {
    const owned = ["walnut", "slate", "christmas"];
    for (let g = 0; g < 40; g++) {
      const game = `GAME${g}`;
      stored.clear();
      let p = await page();
      p.setAccountBoards({ w: RANDOM_BOARD, b: RANDOM_BOARD, owned });
      const first = p.boardColorsShown("w", game);
      expect(["classic", "green", "gold", ...owned]).toContain(first);
      p.setAccountBoards({ w: RANDOM_BOARD, b: RANDOM_BOARD, owned: [...owned, "snow", "peppermint"] });
      expect(p.boardColorsShown("w", game)).toBe(first);
      p.setAccountBoards({ w: RANDOM_BOARD, b: RANDOM_BOARD, owned });
      // (From the game's id alone, as on a device that kept nothing of it.)
      stored.delete("brc.boardsDrawn");
      p = await page();
      expect(p.boardColorsShown("w", game)).toBe(first);
      p.setAccountBoards({ w: RANDOM_BOARD, b: RANDOM_BOARD, owned: [...owned].reverse() });
      expect(p.boardColorsShown("w", game)).toBe(first);
    }
  }, 30_000);

  it("a game's board is kept on the device: a reload after boards won shows it still; one you no longer own is let go; the last few games only, junk left out", async () => {
    const few = { w: RANDOM_BOARD, b: RANDOM_BOARD, owned: ["walnut"] };
    let p = await page();
    p.setAccountBoards(few);
    // (A game that draws Walnut, and another board with every board won.)
    const game = Array.from({ length: 200 }, (_, i) => `K${i}`).find((g) => randomBoard(g, "w", ["classic", "green", "gold", "walnut"]) === "walnut" && randomBoard(g, "w", ["classic", "green", "gold", ...BOARD_SKINS.map((b) => b.id)]) !== "walnut")!;
    expect(p.boardColorsShown("w", game)).toBe("walnut");
    p = await page();
    expect(p.boardColorsShown("w", game)).toBe("walnut");
    p.setAccountBoards({ ...few, owned: BOARD_SKINS.map((b) => b.id) });
    expect(p.boardColorsShown("w", game)).toBe("walnut");
    p.setAccountBoards({ ...few, owned: ["slate"] });
    expect(p.boardColorsShown("w", game)).not.toBe("walnut");
    // (Twelve later games, and it's let go: never a list that grows.)
    p.setAccountBoards(few);
    for (let i = 0; i < 12; i++) p.boardColorsShown("w", `LATER${i}`);
    expect((JSON.parse(stored.get("brc.boardsDrawn")!) as [string, string][]).map(([k]) => k)).toEqual(Array.from({ length: 12 }, (_, i) => `LATER${i}|w`));
    p = await page();
    p.setAccountBoards({ ...few, owned: [] });
    expect(p.boardColorsShown("w", game)).not.toBe("walnut");
    for (const junk of ["{", "7", JSON.stringify([["J|w", "nope"], ["J|w"], null, 3])]) {
      stored.set("brc.boardsDrawn", junk);
      const q = await page();
      expect(["classic", "green", "gold"]).toContain(q.boardColorsShown("w", "J"));
    }
  });

  it("with no account: one of the free three", async () => {
    const p = await page();
    p.setBoardColors(RANDOM_BOARD, ["b"]);
    expect(p.boardPick("w")).toBe("classic");
    const seen = new Set(Array.from({ length: 60 }, (_, i) => p.boardColorsShown("b", `G${i}`)));
    expect([...seen].sort()).toEqual(["classic", "gold", "green"]);
  });

  it("every board you own is as likely as another, for codes as alike as games' are, and White's and Black's are drawn apart", () => {
    const owned = ["classic", "green", "gold", ...BOARD_SKINS.slice(0, 5).map((b) => b.id)];
    const n = 16_000;
    for (const side of ["w", "b"] as const) {
      const seen = new Map<string, number>();
      for (let i = 0; i < n; i++) {
        const id = randomBoard(`AB${i.toString(36).toUpperCase().padStart(3, "0")}`, side, owned);
        seen.set(id, (seen.get(id) ?? 0) + 1);
      }
      for (const id of owned) expect(Math.abs((seen.get(id) ?? 0) / n - 1 / owned.length), `${side} ${id}`).toBeLessThan(0.012);
    }
    const same = Array.from({ length: 4000 }, (_, i) => randomBoard(`G${i}`, "w", owned) === randomBoard(`G${i}`, "b", owned)).filter(Boolean).length;
    expect(Math.abs(same / 4000 - 1 / owned.length)).toBeLessThan(0.03);
  });
});

describe("whose board a match's is", () => {
  it("your team's color; against a boss the crowd's, however he turns the board; the side at the bottom in Classic; its id the code or the kept game's", async () => {
    const { playedMatch } = await import("../src/board/played.ts");
    const of = (team: "w" | "b" | undefined, boss: object | null, ids: object) => playedMatch({ standings: () => [{ isYou: true, team }], boss, ...ids } as never);
    expect(of("b", null, { code: "ABCDE" })).toEqual({ game: "ABCDE", side: "b" });
    expect(of(undefined, { crowdSide: "b", powers: { flipped: true } }, { gameId: "kept" })).toEqual({ game: "kept", side: "b" });
    expect(of(undefined, null, { code: "ABCDE" }).side).toBeNull();
    expect(of("b", null, { code: "ABCDE" })).toBe(of("b", null, { code: "ABCDE" }));
  });
});
