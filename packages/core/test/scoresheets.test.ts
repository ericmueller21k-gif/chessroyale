import { describe, expect, it } from "vitest";
import {
  ADMIN_COPY_PREFIX,
  etchingWhat,
  CRATE_RIDES,
  CRATE_SLOT,
  FORGE_CRATE_ID,
  MYTHIC_CRATE,
  forgeCrateItems,
  itemDef,
  rollForgeCrate,
  ETCHINGS,
  ETCH_TIERS,
  HUNCHESS_RIDES,
  TRACKERS,
  TRADES,
  WEEKLY_CUP,
  WELCOME_CRATE_ID,
  copyTradeableAt,
  crateEtchingOddsLine,
  emptyStats,
  etchPops,
  bestCount,
  roundPassed,
  etchingNow,
  addMove,
  etchingChance,
  etchingCounts,
  forgeBlock,
  forgeable,
  gameCounts,
  gameEtchings,
  gameStats,
  isGrand,
  mulberry32,
  placeForge,
  planForge,
  rollCrateEtching,
  rollEtching,
  rollForgeTier,
  slotsUsed,
  tierChance,
  tierEtchings,
  type EtchMove,
  type SlotEtching,
} from "../src/index.ts";

const DAY = 86_400_000;

describe("the catalogue (the design, Dec 16)", () => {
  it("has the 18 singles, the 30 'X taken with Y' by the brief's spread, and the 4 Transcendent, each with a unique id and a name", () => {
    expect(ETCHINGS).toHaveLength(52);
    expect(new Set(ETCHINGS.map((e) => e.id)).size).toBe(52);
    expect(new Set(ETCHINGS.map((e) => e.name)).size).toBe(52);
    const singles = ETCHINGS.filter((e) => e.stat.kind !== "takenWith" && e.stat.kind !== "grand");
    expect(singles).toHaveLength(18);
    const count = (tier: string, kind: string) => ETCHINGS.filter((e) => e.tier === tier && (kind === "takenWith" ? e.stat.kind === "takenWith" : e.stat.kind !== "takenWith")).length;
    // Singles: Silver 6, Gold 7, Platinum 5; "taken with": Silver 13, Gold 11, Platinum 6.
    expect([count("silver", "single"), count("gold", "single"), count("platinum", "single")]).toEqual([6, 7, 5]);
    expect([count("silver", "takenWith"), count("gold", "takenWith"), count("platinum", "takenWith")]).toEqual([13, 11, 6]);
    expect(tierEtchings("transcendent").map((e) => e.name)).toEqual(["Queen's Guard", "Rook's Rampart", "Knight Errant", "Bishop's Mitre"]);
    expect(ETCHINGS.find((e) => e.id === "rooks-by-knight")!.name).toBe("Rooks taken with a knight");
    expect(ETCHINGS.find((e) => e.id === "queens-by-king")!.name).toBe("Queens taken with the king");
  });
  it("every pair of a piece taken (pawn to queen) and a piece taking (pawn to king) is one 'taken with', once", () => {
    const pairs = ETCHINGS.flatMap((e) => (e.stat.kind === "takenWith" ? [`${e.stat.taken}:${e.stat.by}`] : []));
    expect(new Set(pairs).size).toBe(30);
  });
  it("each says what it counts in one short line (the Forge's reveal, Eric, Dec 17)", () => {
    expect(etchingWhat(ETCHINGS.find((e) => e.id === "knights")!.stat)).toBe("Counts the knights you take while wearing it.");
    for (const e of ETCHINGS) expect(etchingWhat(e.stat).length, e.id).toBeLessThanOrEqual(52);
  });
});

describe("forgeable (one test per exclusion, then the tier rule)", () => {
  const copy = { id: "abc123", crate: "winter-1" };
  it("a Legendary or Mythic item from a crate can be forged", () => {
    expect(forgeable("candy-cane", copy)).toBe(true);
    expect(forgeable("fire-ice-crown", copy)).toBe(true);
  });
  it("an admin copy can't (never stored)", () => {
    expect(forgeBlock("candy-cane", { id: `${ADMIN_COPY_PREFIX}candy-cane`, crate: "" })).toBe("admin");
  });
  it("a resident's copy can't", () => {
    expect(forgeBlock("candy-cane", { ...copy, resident: true })).toBe("resident");
  });
  it("the Welcome Crate's items can't (its crate)", () => {
    expect(forgeBlock("balloon-pup", { id: "x1", crate: WELCOME_CRATE_ID })).toBe("welcome");
  });
  it("a HunChess (gold) ride can't, wherever it came from", () => {
    expect(forgeBlock(HUNCHESS_RIDES[0]!.id, { id: "x2", crate: "admin-grant" })).toBe("welcome");
  });
  it("the Weekly Cup chest's item can't", () => {
    expect(forgeBlock("balloon-pup", { id: "x3", crate: WEEKLY_CUP.chestCrate })).toBe("cup");
  });
  it("a Common to Epic item can't (the tier rule)", () => {
    expect(forgeBlock("santa-hat", copy)).toBe("tier");
    expect(forgeBlock("snowman", copy)).toBe("tier");
  });
  it("riders and boss rides can (all Mythic), and a top-spin win counts as one", () => {
    expect(forgeable("shopping-cart", { id: "r1", crate: "boss-tiger" })).toBe(true);
    expect(forgeable("balloon-pup", { id: "r2", crate: "boss-tiger" })).toBe(true);
    expect(forgeBlock("santa-hat", { ...copy, fischer: true })).toBeNull();
  });
  it("an unknown item can't", () => {
    expect(forgeable("no-such-item", copy)).toBe(false);
  });
});

describe("rolls", () => {
  it("a forge's tier follows TRACKERS.tierOdds over many seeded rolls", () => {
    const rng = mulberry32(7);
    const n = 100_000;
    const got: Record<string, number> = {};
    for (let i = 0; i < n; i++) {
      const t = rollForgeTier(rng);
      got[t] = (got[t] ?? 0) + 1;
    }
    for (const t of ETCH_TIERS) expect(Math.abs(got[t]! / n - tierChance(t))).toBeLessThan(0.006);
    expect(tierChance("transcendent")).toBe(0.02);
  });
  it("an etching is even within its tier and never one the copy already has", () => {
    const rng = mulberry32(3);
    const pool = tierEtchings("platinum").map((e) => e.id);
    const exclude = pool.slice(0, 3);
    const seen = new Set<string>();
    for (let i = 0; i < 2000; i++) {
      const e = rollEtching(rng, "platinum", exclude)!;
      expect(exclude).not.toContain(e);
      expect(pool).toContain(e);
      seen.add(e);
    }
    expect(seen.size).toBe(pool.length - 3);
    expect(rollEtching(rng, "transcendent", tierEtchings("transcendent").map((e) => e.id))).toBeNull();
  });
  it("a crate etching comes about TRACKERS.crateChance of the time on a forgeable item, never on another", () => {
    const rng = mulberry32(11);
    let got = 0;
    const n = 40_000;
    for (let i = 0; i < n; i++) if (rollCrateEtching(rng, "fire-ice-crown", { id: "c", crate: "winter-1" })) got++;
    expect(Math.abs(got / n - TRACKERS.crateChance)).toBeLessThan(0.01);
    for (let i = 0; i < 2000; i++) expect(rollCrateEtching(rng, "santa-hat", { id: "c", crate: "winter-1" })).toBeNull();
    for (let i = 0; i < 2000; i++) expect(rollCrateEtching(rng, "balloon-pup", { id: "c", crate: WELCOME_CRATE_ID })).toBeNull();
  });
  it("each etching's chance adds up to 1, and the odds line comes from the settings", () => {
    expect(ETCHINGS.reduce((s, e) => s + etchingChance(e.id), 0)).toBeCloseTo(1, 9);
    expect(crateEtchingOddsLine()).toBe(
      "Legendary and Mythic items, riders and top-spin items have a 25% chance of coming with an etching: Silver 60%, Gold 28%, Platinum 10%, Transcendent 2%.",
    );
  });
});

describe("slots (Eric, Dec 16)", () => {
  const e = (id: string, etching: string, slot: number): SlotEtching => ({ id, etching, slot });
  const crate = e("c", "wins", CRATE_SLOT);
  it("a single goes into a free forged slot, then the second", () => {
    expect(planForge([], "silver")).toEqual({ kind: "free", slot: 1 });
    expect(planForge([crate], "gold")).toEqual({ kind: "free", slot: 1 });
    expect(planForge([crate, e("a", "pawns", 1)], "gold")).toEqual({ kind: "free", slot: 2 });
    expect(planForge([e("b", "pawns", 2)], "gold")).toEqual({ kind: "free", slot: 1 });
  });
  it("on a full item (two forged singles) the player names which to replace; the crate's is never offered", () => {
    const on = [crate, e("a", "pawns", 1), e("b", "rooks", 2)];
    expect(planForge(on, "platinum")).toEqual({ kind: "pick", options: ["a", "b"] });
    expect(placeForge(on, "platinum", [])).toEqual({ ok: false, why: "pick" });
    expect(placeForge(on, "platinum", ["b"])).toEqual({ ok: true, slot: 2, replaces: ["b"] });
    expect(placeForge(on, "platinum", ["c"])).toEqual({ ok: false, why: "changed" });
    expect(placeForge(on, "platinum", ["a", "b"])).toEqual({ ok: false, why: "changed" });
  });
  it("a Transcendent takes all three slots: it replaces both forged singles (or one), and goes on an empty item freely", () => {
    expect(planForge([crate], "transcendent")).toEqual({ kind: "free", slot: 1 });
    const on = [crate, e("a", "pawns", 1), e("b", "rooks", 2)];
    expect(planForge(on, "transcendent")).toEqual({ kind: "replace", replaces: ["a", "b"], slot: 1 });
    expect(placeForge(on, "transcendent", ["b", "a"])).toEqual({ ok: true, slot: 1, replaces: ["a", "b"] });
    expect(placeForge(on, "transcendent", ["a"])).toEqual({ ok: false, why: "changed" });
    // (A name repeated can't stand in for one the plan replaces: the review of #1441, L2.)
    expect(placeForge(on, "transcendent", ["a", "a"])).toEqual({ ok: false, why: "changed" });
    expect(placeForge([e("t", "queens-guard", 1)], "silver", ["t", "t"])).toEqual({ ok: false, why: "changed" });
    expect(placeForge([e("b", "rooks", 2)], "transcendent", ["b"])).toEqual({ ok: true, slot: 1, replaces: ["b"] });
  });
  it("a single over a forged Transcendent replaces it; a Transcendent over one replaces it", () => {
    const on = [crate, e("t", "queens-guard", 1)];
    expect(planForge(on, "silver")).toEqual({ kind: "replace", replaces: ["t"], slot: 1 });
    expect(placeForge(on, "silver", [])).toEqual({ ok: false, why: "changed" });
    expect(placeForge(on, "silver", ["t"])).toEqual({ ok: true, slot: 1, replaces: ["t"] });
    expect(planForge(on, "transcendent")).toEqual({ kind: "replace", replaces: ["t"], slot: 1 });
  });
  it("a free slot takes no replace list (a made-up one is refused)", () => {
    expect(placeForge([crate], "gold", ["c"])).toEqual({ ok: false, why: "changed" });
  });
  it("the crate's etching makes 4/3 possible with a forged Transcendent", () => {
    expect(slotsUsed([crate, e("t", "queens-guard", 1)])).toBe(4);
    expect(slotsUsed([crate, e("a", "pawns", 1), e("b", "rooks", 2)])).toBe(3);
    expect(slotsUsed([e("t", "queens-guard", 1)])).toBe(3);
    // (A crate's Transcendent still counts one: it's the item's own.)
    expect(slotsUsed([e("c", "knight-errant", CRATE_SLOT), e("a", "pawns", 1)])).toBe(2);
    expect(isGrand("knight-errant")).toBe(true);
  });
});

describe("counting from moves", () => {
  const m = (x: EtchMove) => x;
  it("captures by what was taken and what took it, en passant, promotions and underpromotions, checks by piece, mates", () => {
    const s = gameStats(
      [
        m({ piece: "n", captured: "r" }),
        m({ piece: "p", captured: "p", enPassant: true }),
        m({ piece: "p", captured: "n", promotion: "q", checkers: ["q"] }),
        m({ piece: "p", promotion: "n" }),
        m({ piece: "k", captured: "q" }),
        m({ piece: "k", castle: true, checkers: ["r"] }),
        m({ piece: "b", checkers: ["b", "q"], mate: true }),
      ],
      { won: true },
    );
    expect(s.taken).toEqual({ pawn: 1, knight: 1, bishop: 0, rook: 1, queen: 1 });
    expect(s.by).toEqual({ pawn: 2, knight: 1, bishop: 0, rook: 0, queen: 0, king: 1 });
    expect(s.takenWith).toEqual({ "rook:knight": 1, "pawn:pawn": 1, "knight:pawn": 1, "queen:king": 1 });
    expect(s.moves).toEqual({ pawn: 3, knight: 1, bishop: 1, rook: 1, queen: 0, king: 2 });
    expect(s.checks).toEqual({ pawn: 0, knight: 0, bishop: 1, rook: 1, queen: 2, king: 0 });
    expect([s.enPassant, s.promotions, s.underpromotions, s.mates, s.wins, s.bosses]).toEqual([1, 2, 1, 1, 1, 0]);
    const add = gameEtchings(s);
    expect(add["pieces"]).toEqual({ count: 4, moves: 0, checks: 0 });
    expect(add["rooks-by-knight"]).toEqual({ count: 1, moves: 0, checks: 0 });
    expect(add["queens-by-king"]).toEqual({ count: 1, moves: 0, checks: 0 });
    expect(add["queens-guard"]).toEqual({ count: 0, moves: 0, checks: 2 });
    expect(add["rooks-rampart"]).toEqual({ count: 0, moves: 1, checks: 1 });
    expect(add["knight-errant"]).toEqual({ count: 1, moves: 1, checks: 0 });
    expect(add["by-king"]).toEqual({ count: 1, moves: 0, checks: 0 });
    expect(add["underpromotions"]).toEqual({ count: 1, moves: 0, checks: 0 });
    expect(add["bosses"]).toBeUndefined();
  });
  it("a boss beaten counts only Bosses beaten; nothing counts nothing", () => {
    expect(etchingCounts("bosses", gameStats([], { bossBeaten: true }))).toEqual({ count: 1, moves: 0, checks: 0 });
    expect(gameEtchings(emptyStats())).toEqual({});
    expect(etchingCounts("no-such", emptyStats())).toEqual({ count: 0, moves: 0, checks: 0 });
  });
});

describe("which games count", () => {
  it("only server-recorded games against people, not private, not on one device's word, not banned; the lock counts (no tell)", () => {
    const ok = { serverRecorded: true, againstPeople: true };
    expect(gameCounts(ok)).toBe(true);
    expect(gameCounts({ ...ok, serverRecorded: false })).toBe(false);
    expect(gameCounts({ ...ok, againstPeople: false })).toBe(false);
    expect(gameCounts({ ...ok, privateLobby: true })).toBe(false);
    expect(gameCounts({ ...ok, oneDevice: true })).toBe(false);
    expect(gameCounts({ ...ok, banned: true })).toBe(false);
  });
});

describe("trades: a forged copy waits, a no-trade copy never goes (copyTradeableAt)", () => {
  const base = { id: "i1", def: "candy-cane", crate: "winter-1", createdAt: 1_000, gotAt: null };
  it("waits TRACKERS.forgedTradeDays from its last forge, the longer of that and any other wait", () => {
    expect(copyTradeableAt(base, [])).toBe(0);
    expect(copyTradeableAt({ ...base, forgedAt: 5 * DAY }, [])).toBe(5 * DAY + TRACKERS.forgedTradeDays * DAY);
    expect(copyTradeableAt({ ...base, gotAt: 50 * DAY, forgedAt: 5 * DAY }, [])).toBe(50 * DAY + TRADES.receivedDays * DAY);
    expect(copyTradeableAt({ ...base, forgedAt: null }, [500])).toBe(500 + TRADES.boughtDays * DAY);
  });
  it("a copy marked no_trade is never tradeable", () => {
    expect(copyTradeableAt({ ...base, noTrade: true }, [])).toBeNull();
  });
});

describe("the Forge Crate (the Item Forger quest's, part 4)", () => {
  it("holds every forgeable Legendary and Mythic item the crates give, never a ride, a Welcome item or the Mythic Crate's secret prize", () => {
    const pool = forgeCrateItems();
    expect(pool.length).toBeGreaterThan(5);
    for (const def of pool) {
      const d = itemDef(def)!;
      expect(["legendary", "mythic"]).toContain(d.tier);
      expect(d.slot).not.toBe("ride");
      expect(CRATE_RIDES).not.toContain(def);
      expect(forgeable(def, { id: "x", crate: FORGE_CRATE_ID, fischer: false })).toBe(true);
    }
    expect(pool).not.toContain(MYTHIC_CRATE.prizes![0]!.item);
    expect(new Set(pool).size).toBe(pool.length);
    // (Every Legendary and Mythic of the crates is in it but the secret prize and rides.)
    expect(MYTHIC_CRATE.items.filter((d) => !pool.includes(d)).every((d) => d === MYTHIC_CRATE.prizes![0]!.item || itemDef(d)!.slot === "ride")).toBe(true);
  });
  it("its roll: one of them evenly, a color (and a second for a two-color item), a purity and a seed; never the top spin", () => {
    const pool = forgeCrateItems();
    const seen = new Map<string, number>();
    const rng = mulberry32(7);
    for (let i = 0; i < pool.length * 400; i++) {
      const r = rollForgeCrate(rng);
      expect(r.fischer).toBe(false);
      expect(r.blemish).toBeGreaterThanOrEqual(0);
      expect(!!r.color2).toBe(itemDef(r.def)!.colors === 2);
      seen.set(r.def, (seen.get(r.def) ?? 0) + 1);
    }
    expect([...seen.keys()].sort()).toEqual([...pool].sort());
    for (const n of seen.values()) expect(n).toBeGreaterThan(300);
    expect(rollForgeCrate(() => 0).def).toBe(pool[0]);
    expect(rollForgeCrate(() => 0.9999).def).toBe(pool[pool.length - 1]);
  });
});

describe("a 1 v 1's pops (part 3): what a move adds to a worn etching, with its total now", () => {
  const worn = (etching: string, count = 0, moves = 0, checks = 0) => ({ slot: "head" as const, etching, tier: "silver" as const, count, moves, checks });
  const play = (list: Parameters<typeof addMove>[1][]) => list.reduce((s, m) => addMove(s, m), emptyStats());
  it("a capture pops each etching it adds to, in the order worn, with the count when the game began plus this game's", () => {
    const on = [worn("rooks", 1235), worn("pieces", 40), worn("knights", 7)];
    const first = { piece: "b" as const, captured: "r" as const };
    expect(etchPops(on, first, play([first]))).toEqual([
      { slot: "head", etching: "rooks", tier: "silver", words: "ROOKS TAKEN", total: 1236, round: false },
      { slot: "head", etching: "pieces", tier: "silver", words: "PIECES TAKEN", total: 41, round: false },
    ]);
  });
  it("once a game (Dec 30): the next move that adds to it is quiet, and one that hadn't popped yet still does", () => {
    const on = [worn("rooks", 1235), worn("pieces", 40), worn("knights", 7)];
    const [first, second, third] = [{ piece: "b" as const, captured: "r" as const }, { piece: "q" as const, captured: "r" as const }, { piece: "q" as const, captured: "n" as const }];
    expect(etchPops(on, second, play([first, second]))).toEqual([]);
    expect(etchPops(on, third, play([first, second, third])).map((p) => [p.etching, p.total])).toEqual([["knights", 8]]);
    const guard = [worn("queens-guard", 318, 4102, 655)];
    const check = { piece: "q" as const, checkers: ["q"] as const };
    expect(etchPops(guard, second, play([check, second]))).toEqual([]);
  });
  it("a round number always pops, marked and ahead of the others, whichever pop of the game it is", () => {
    const take = { piece: "p" as const, captured: "p" as const };
    expect(etchPops([worn("pieces", 40), worn("pawns", 499)], take, play([take])).map((p) => [p.etching, p.total, p.round])).toEqual([["pawns", 500, true], ["pieces", 41, false]]);
    expect(etchPops([worn("pawns", 1997)], take, play([take, take, take])).map((p) => [p.total, p.round])).toEqual([[2000, true]]);
    expect(etchPops([worn("pawns", 1998)], take, play([take, take, take]))).toEqual([]);
  });
  it("a plain move pops nothing; a win and a boss aren't moves", () => {
    expect(etchPops([worn("rooks", 5), worn("wins", 3), worn("bosses", 1)], { piece: "p" }, play([{ piece: "p" }]))).toEqual([]);
  });
  it("a Transcendent pops for its piece's capture or check, never a plain move; a capture with check pops its captures", () => {
    const guard = [worn("queens-guard", 318, 4102, 655)];
    expect(etchPops(guard, { piece: "q" }, play([{ piece: "q" }]))).toEqual([]);
    const check = { piece: "q" as const, checkers: ["q"] as const };
    expect(etchPops(guard, check, play([check]))).toEqual([{ slot: "head", etching: "queens-guard", tier: "silver", words: "QUEEN'S GUARD CHECKS", total: 656, round: false }]);
    const both = { piece: "q" as const, captured: "n" as const, checkers: ["q"] as const };
    expect(etchPops(guard, both, play([both]))).toEqual([{ slot: "head", etching: "queens-guard", tier: "silver", words: "QUEEN'S GUARD CAPTURES", total: 319, round: false }]);
  });
  it("the tap view's counts: the game's start plus this game's moves (a Transcendent's three)", () => {
    expect(etchingNow(worn("queens-guard", 318, 4102, 655), play([{ piece: "q" }, { piece: "q", captured: "p", checkers: ["q"] }]))).toEqual({ count: 319, moves: 4104, checks: 656 });
    expect(etchingNow(worn("no-such-etching", 9), play([{ piece: "q", captured: "p" }]))).toEqual({ count: 9, moves: 0, checks: 0 });
  });
});

describe("round numbers and the end page's best count (Dec 30)", () => {
  it("100, 500, then every 1,000: the highest passed or reached; none between, none at 0", () => {
    const passed = (from: number, to: number) => roundPassed(from, to);
    expect([passed(0, 0), passed(0, 99), passed(99, 100), passed(100, 101), passed(498, 503), passed(999, 1000), passed(1000, 1999), passed(1999, 2001), passed(90, 1001)]).toEqual([null, null, 100, null, 500, 1000, null, 2000, 1000]);
  });
  const of = (tier: "silver" | "gold" | "platinum" | "transcendent", count: number, plus: number, more: { moves?: number; checks?: number } = {}) => ({
    e: { tier, count, moves: 4000 + (more.moves ?? 0), checks: 600 + (more.checks ?? 0) },
    plus: { count: plus, moves: more.moves ?? 0, checks: more.checks ?? 0 },
  });
  it("the one that grew most, then the rarer, then the bigger; a round number before all", () => {
    const [pawns, rooks, queens, passed] = [of("silver", 2087, 3), of("gold", 1235, 2), of("platinum", 12, 2), of("silver", 100, 1)];
    expect(bestCount([rooks, pawns, queens])).toEqual({ e: pawns.e, of: "count", total: 2087, plus: 3, round: null });
    expect(bestCount([rooks, queens])!.e).toBe(queens.e);
    expect(bestCount([pawns, passed])).toMatchObject({ e: passed.e, round: 100 });
    expect(bestCount([])).toBeNull();
  });
  it("a Transcendent by its captures, else its checks; its moves only when nothing else grew", () => {
    const rooks = of("gold", 1235, 1);
    expect(bestCount([of("transcendent", 318, 2, { moves: 14, checks: 5 })])).toMatchObject({ of: "count", total: 318, plus: 2 });
    expect(bestCount([of("transcendent", 318, 0, { moves: 14, checks: 2 })])).toMatchObject({ of: "checks", total: 602, plus: 2 });
    const walked = of("transcendent", 318, 0, { moves: 14 });
    expect(bestCount([walked, rooks])!.e).toBe(rooks.e);
    expect(bestCount([walked])).toMatchObject({ of: "moves", total: 4014, plus: 14, round: null });
  });
});
