import { afterEach, describe, expect, it } from "vitest";
import { BRAMBLE_BEATS, START_FEN } from "@chessroyale/chess";
import { huntAt, huntLengths, PIECE_OFF_AT } from "../src/characters/bramble-hunt.ts";
import { WILD_REACH } from "../src/characters/bramble-wild.ts";
import { BORN_MS, bubbleNow, combShown, DRY_MS, FLY_MS, honeyFen, honeyFill, HONEY_ON, HUNT, LAND_MS, noteBramble, POP_MS, popSquare, resetBramble, SPREAD_MS, WIPE_MS } from "../src/bramble-show.ts";

/** Bramble's bubbles, comb and hunt on a screen (bramble-show.ts; docs/decisions/2026-12-27-bramble-wired.md). */
const T = 1_000_000;
const LANDED = "rnbqkbnr/pppppppp/8/3p4/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 2";
type Ev = { kind: string; turn: number; shape?: string; square?: string; squares?: string[] };
/** His view: `sent` bubbles gone, the clock past the next one's time (`due`), his events. */
const boss = (o: { sent?: number; last?: { shape: "p"; square: string | null; at: number } | null; events?: Ev[]; fen?: string; noAdd?: boolean; sealed?: string | null }) =>
  ({
    id: "bramble",
    startMove: 1,
    board: { fen: o.fen ?? START_FEN, generation: 0 },
    powers: { turn: 1, noAdd: o.noAdd, events: o.events ?? [], bramble: { since: 0, sent: o.sent ?? 0, shape: "p", last: o.last ?? null, comb: null, sealed: o.sealed ?? null, bobbing: true } },
  }) as unknown as Parameters<typeof noteBramble>[0];
const CLOCK = 10 * 60_000;
const look = (b: ReturnType<typeof boss>, now: number) => {
  const rec = noteBramble(b, now, CLOCK);
  return { rec, bubble: bubbleNow(rec, b.powers!.bramble as never, now) };
};
afterEach(resetBramble);

describe("Bramble's bubble", () => {
  it("is just there for someone joining late, and never drawn where he adds no pieces", () => {
    expect(look(boss({}), T).bubble).toMatchObject({ phase: "bob" });
    resetBramble();
    expect(look(boss({ noAdd: true }), T).bubble).toBeNull();
  });

  it("flies the same way to a landing and a pop, then ends as it does; a landed piece shows once it touches", () => {
    const run = (kind: "honeyLand" | "honeyPop") => {
      resetBramble();
      look(boss({}), T);
      const land = kind === "honeyLand";
      const b = boss({ sent: 1, last: { shape: "p", square: land ? "d5" : null, at: 0 }, fen: land ? LANDED : START_FEN, events: [{ kind, turn: 1, shape: "p", ...(land ? { square: "d5" } : {}) }] });
      const out: string[] = [];
      for (let t = 0; t < FLY_MS + LAND_MS; t += 50) out.push(look(b, T + 100 + t).bubble?.phase ?? "none");
      return out;
    };
    const flying = Math.ceil(FLY_MS / 50);
    const land = run("honeyLand");
    expect(honeyFen(LANDED, T + 100 + FLY_MS + HONEY_ON - 1)).not.toBe(LANDED);
    expect(honeyFen(LANDED, T + 100 + FLY_MS + HONEY_ON)).toBe(LANDED);
    const pop = run("honeyPop");
    expect(land.slice(0, flying)).toEqual(Array(flying).fill("fly"));
    expect(pop.slice(0, flying)).toEqual(land.slice(0, flying));
    expect(land[flying]).toBe("land");
    expect(pop[flying]).toBe("pop");
    expect(pop[flying + Math.ceil(POP_MS / 50)]).not.toBe("pop");
  });

  it("isn't played again after a reload", () => {
    const b = boss({ sent: 1, last: { shape: "p", square: "d5", at: 0 }, fen: LANDED, events: [{ kind: "honeyLand", turn: 1, shape: "p", square: "d5" }] });
    expect(look(b, T).rec!.end).toBeNull();
    expect(honeyFen(LANDED, T)).toBe(LANDED);
  });

  it("blows none while his honey is on the board: the next comes once it's gone", () => {
    const honey = (comb: unknown, sealed: string | null) => {
      const b = boss({ sealed });
      (b.powers!.bramble as unknown as { comb: unknown }).comb = comb;
      return b;
    };
    expect(look(honey({ cells: ["d4"], left: 3 }, null), T).bubble).toBeNull();
    expect(look(honey(null, "d4"), T + 10).bubble).toBeNull();
    expect(look(honey(null, null), T + 20).rec!.bubble).toMatchObject({ n: 0 });
  });

  it("pops over an empty square, the same one on every device", () => {
    for (let i = 0; i < 40; i++) {
      const sq = popSquare(LANDED, `k${i}`);
      expect(sq).toMatch(/^[b-g][3-6]$/);
      expect(popSquare(LANDED, `k${i}`)).toBe(sq);
      expect(sq).not.toBe("d5");
    }
    expect(BORN_MS).toBeLessThan(FLY_MS);
  });
});

describe("Bramble's honey meter", () => {
  const MIN = 60_000;
  it("fills over a minute to his first bubble and 90 seconds to each after it, starts over as he blows, and stays full while the next one can't come yet", () => {
    // (Blown on a visible page: `look` leaves it due, his figure's part sets when it leaves the ring.)
    const b = boss({});
    noteBramble(b, T, 0);
    expect([0, MIN / 4, MIN / 2, MIN - 1].map((c) => Math.round(honeyFill(b, c) * 100))).toEqual([0, 25, 50, 100]);
    const rec = noteBramble(b, T, MIN)!;
    expect(rec.bubble).toMatchObject({ n: 0, at: null });
    expect(honeyFill(b, MIN + 500)).toBe(1);
    rec.bubble!.at = T + 4000;
    expect(honeyFill(b, MIN)).toBe(0);
    expect(honeyFill(b, MIN * 1.75)).toBe(0.5);
    // A long think: the first bubble still beside him as the second is due.
    expect(honeyFill(b, MIN * 2.6)).toBe(1);
    // It flies as your turn begins; the meter goes on from where it was, and never past full.
    const gone = boss({ sent: 1, last: { shape: "p", square: null, at: 0 }, events: [{ kind: "honeyPop", turn: 1, shape: "p" }] });
    noteBramble(gone, T + 100, MIN * 1.6);
    expect(honeyFill(gone, MIN * 1.6)).toBeCloseTo(0.4);
    expect(honeyFill(gone, MIN * 9)).toBe(1);
  });
});

describe("Bramble's honeycomb", () => {
  it("shows nothing before its sweep, spreads, then holds; is just there for someone joining", () => {
    const cells = ["b2", "d4"];
    expect(combShown(cells, null, T - 1, T)).toEqual([]);
    expect(combShown(cells, null, T, T).map((c) => c.anim)).toEqual(["spread", "spread"]);
    expect(combShown(cells, null, T + SPREAD_MS, T).map((c) => c.anim)).toEqual(["hold", "hold"]);
    expect(combShown(cells, null, T, null).map((c) => c.anim)).toEqual(["hold", "hold"]);
  });

  it("wipes your king's cell and dries the rest, once each; honey off a piece he never got to isn't the comb drying", () => {
    look(boss({}), T);
    look(boss({ events: [{ kind: "combWipe", turn: 1, square: "e2" }, { kind: "combDry", turn: 1, squares: ["b2"] }] }), T);
    const { rec } = look(boss({ events: [{ kind: "combWipe", turn: 1, square: "e2" }, { kind: "combDry", turn: 1, squares: ["b2"] }] }), T + 10);
    expect(combShown(null, rec, T + 10, null).map((c) => `${c.square} ${c.anim}`)).toEqual(["e2 wipe", "b2 dry"]);
    expect(combShown(null, rec, T + WIPE_MS, null).map((c) => c.square)).toEqual(["b2"]);
    expect(combShown(null, rec, T + DRY_MS, null)).toEqual([]);
    resetBramble();
    look(boss({ sealed: "e4" }), T);
    const freed = look(boss({ events: [{ kind: "combDry", turn: 1, squares: ["e4"] }] }), T).rec!;
    expect(freed.gone.map((g) => g.kind)).toEqual(["torn"]);
    expect(combShown(null, freed, T, null)).toEqual([]);
  });
});

describe("Bramble's hunt", () => {
  it("lasts as long as its art", () => {
    const l = huntLengths();
    expect(l.turn).toBe(BRAMBLE_BEATS.turn);
    expect([l.bite, l.reach]).toEqual([BRAMBLE_BEATS.bite, BRAMBLE_BEATS.bite]);
    expect(l.calm).toBe(HUNT.total - HUNT.calm - BRAMBLE_BEATS.back);
    expect(HUNT.total).toBe(BRAMBLE_BEATS.turn + BRAMBLE_BEATS.run + BRAMBLE_BEATS.bite + BRAMBLE_BEATS.back + BRAMBLE_BEATS.calm);
  });

  it("moves without a jump, on the page's floor, and has the piece only from the bite", () => {
    const page = { left: 0, right: 390, top: 100, bottom: 700 };
    const home = { x: 60, y: 90 };
    for (const at of [{ x: 30, y: 220 }, { x: 360, y: 220 }, { x: 30, y: 560 }, { x: 360, y: 560 }])
      for (let t = 0, last = huntAt(0, home, at, 1, page); t <= HUNT.total; t += 16) {
        const h = huntAt(t, home, at, 1, page);
        expect(Math.hypot(h.x - last.x, h.y - last.y), `${JSON.stringify(at)} at ${t}`).toBeLessThan(40);
        expect(h.y + WILD_REACH.down).toBeLessThanOrEqual(page.bottom + 0.01);
        expect(!!h.prey && t < PIECE_OFF_AT).toBe(false);
        last = h;
      }
    // Reduced motion: two stills, then himself.
    // (On a tablet, whose bar is a phone's: he grows in his leap down and is his own size again as he's back. Dec 28.)
    const grown = (t: number) => huntAt(t, home, { x: 200, y: 400 }, 1, page, false, 1.5).k;
    expect([0, HUNT.run, HUNT.bite, HUNT.calm, HUNT.back, HUNT.total].map(grown)).toEqual([1, 1.5, 1.5, 1.5, 1.5, 1]);
    const still = [0, HUNT.bite, HUNT.calm].map((t) => huntAt(t, home, { x: 200, y: 400 }, 1, page, true));
    expect(still.map((h) => [h.anim, !!h.himself])).toEqual([["stillChange", false], ["stillBite", false], ["stillBite", true]]);
  });
});
