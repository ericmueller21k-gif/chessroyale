import { describe, expect, it } from "vitest";
import { TOWN_AFK, TOWN_MAP, TOWN_TABLES, stoolSquare } from "@chessroyale/core";
import { HERE_LIMITS, TownHere, type HereBeat } from "../src/town-here.ts";
import { readBeat, readLimits, townHereResponse } from "../src/town-here-api.ts";
import { createGuest, createSession, ensureSchema, signInWithIdentity } from "../src/accounts.ts";
import { memoryDb } from "./memory-db.ts";
import { TownChat } from "../src/town-chat.ts";

const S = 1000;
const at = (c: number, r: number, idleMs = 0, hidden = false, shop: string | null = null): HereBeat => ({ c, r, idleMs, hidden, shop });

describe("who's in the town square (town-here.ts): the server drops an away pawn itself (Eric, Nov 7)", () => {
  it("the numbers are TOWN_AFK's: zzz at 60 s, out at 300 s idle and 300 s hidden (Eric, on #542), silent from 20 s", () => {
    expect(HERE_LIMITS).toEqual({ zzzMs: 60 * S, bootMs: 300 * S, hiddenBootMs: 300 * S, silentMs: 20 * S });
  });

  it("everyone else in the room, with their zzz; not you, not another room's, not someone in a shop", () => {
    const h = new TownHere();
    h.beat("ann", "Ann", "town", at(1, 2), 0);
    h.beat("bo", "Bo", "town", at(3, 4, 70 * S), 0);
    h.beat("cy", "Cy", "other", at(5, 6), 0);
    h.beat("di", "Di", "town", at(7, 8, 0, false, "babur"), 0);
    expect(h.view("town", 0, "ann")).toEqual([{ id: "bo", name: "Bo", c: 3, r: 4, zzz: true, pawn: "white" }]);
    expect(h.view("town", 0, "bo")).toEqual([{ id: "ann", name: "Ann", c: 1, r: 2, zzz: false, pawn: "white" }]);
  });

  it("the zzz from the idle time a beat says, and gone the beat after an input", () => {
    const h = new TownHere();
    h.beat("bo", "Bo", "town", at(3, 4, 50 * S), 0);
    expect(h.view("town", 9 * S, null)[0]!.zzz).toBe(false);
    expect(h.view("town", 10 * S, null)[0]!.zzz).toBe(true);
    h.beat("bo", "Bo", "town", at(3, 5, 0), 11 * S);
    expect(h.view("town", 11 * S, null)[0]).toEqual({ id: "bo", name: "Bo", c: 3, r: 5, zzz: false, pawn: "white" });
  });

  it("no input for 5 minutes: dropped for everyone, beats or not", () => {
    const h = new TownHere();
    for (let t = 0; t < 300 * S; t += 5 * S) h.beat("bo", "Bo", "town", at(3, 4, t), t);
    expect(h.view("town", 299 * S, null)).toHaveLength(1);
    expect(h.view("town", 300 * S, null)).toEqual([]);
    expect(h.has("bo")).toBe(false);
  });

  it("in the background 5 minutes (the beat it sent as it hid): dropped, though it sends nothing more", () => {
    const h = new TownHere();
    h.beat("bo", "Bo", "town", at(3, 4, 0, true), 0);
    expect(h.view("town", 299 * S, null)).toHaveLength(1);
    expect(h.sweep(300 * S)).toEqual(["bo"]);
  });

  it("a device gone silent counts as in the background from its last beat (a phone hid without a word)", () => {
    const h = new TownHere();
    h.beat("bo", "Bo", "town", at(3, 4), 0);
    expect(h.sweep(19 * S)).toEqual([]);
    expect(h.sweep(299 * S)).toEqual([]);
    expect(h.sweep(300 * S)).toEqual(["bo"]);
  });

  it("back from the background: the clock is the beat's again", () => {
    const h = new TownHere();
    h.beat("bo", "Bo", "town", at(3, 4, 0, true), 0);
    h.beat("bo", "Bo", "town", at(3, 4, 0, false), 250 * S);
    expect(h.sweep(260 * S)).toEqual([]);
    // (A second hidden beat keeps when it first hid.)
    h.beat("bo", "Bo", "town", at(3, 4, 0, true), 262 * S);
    h.beat("bo", "Bo", "town", at(3, 4, 0, true), 264 * S);
    expect(h.sweep(561 * S)).toEqual([]);
    expect(h.sweep(562 * S)).toEqual(["bo"]);
  });

  it("a beat after being dropped brings the pawn back; a leave takes it out at once", () => {
    const h = new TownHere();
    h.beat("bo", "Bo", "town", at(3, 4, 0, true), 0);
    h.sweep(300 * S);
    h.beat("bo", "Bo", "town", at(3, 4), 301 * S);
    expect(h.view("town", 301 * S, null)).toHaveLength(1);
    h.leave("bo");
    expect(h.view("town", 301 * S, null)).toEqual([]);
  });

  it("a test's own limits (test switches only, read by the API) drop by them", () => {
    const h = new TownHere();
    const L = readLimits({ zzz: 2, boot: 5, hidden: 4 })!;
    expect(L).toEqual({ zzzMs: 2 * S, bootMs: 5 * S, hiddenBootMs: 4 * S, silentMs: 20 * S });
    h.beat("bo", "Bo", "t", at(3, 4, 0), 0, L);
    expect(h.view("t", 2 * S, null)[0]!.zzz).toBe(true);
    expect(h.view("t", 5 * S, null)).toEqual([]);
    h.beat("cy", "Cy", "t", at(3, 4, 0, true), 0, L);
    expect(h.sweep(4 * S)).toEqual(["cy"]);
    expect(readLimits(null)).toBeUndefined();
    expect(readLimits({ zzz: 0, boot: "x" })).toEqual(HERE_LIMITS);
  });

  it("a player's default pawn color goes with them in the town (Eric, Nov 7): black, or white (the default) when none is said", () => {
    const h = new TownHere();
    h.beat("bo", "Bo", "town", at(3, 4), 0, undefined, null, "black");
    h.beat("cy", "Cy", "town", at(5, 6), 0, undefined, null, "white");
    h.beat("di", "Di", "town", at(7, 8), 0);
    expect(h.view("town", 0, null).map((o) => [o.id, o.pawn])).toEqual([
      ["bo", "black"],
      ["cy", "white"],
      ["di", "white"],
    ]);
  });

  it("what each one wears goes with them (Eric, on #542); a guest watching gets the looks and no names", () => {
    const h = new TownHere();
    const look = { head: { def: "beanie", color: "red", blemish: 0, seed: 1 } };
    h.beat("bo", "Bo", "town", at(3, 4), 0, undefined, look);
    h.beat("cy", "Cy", "town", at(5, 6), 0);
    expect(h.view("town", 0, null)).toEqual([
      { id: "bo", name: "Bo", c: 3, r: 4, zzz: false, pawn: "white", look },
      { id: "cy", name: "Cy", c: 5, r: 6, zzz: false, pawn: "white" },
    ]);
    expect(h.view("town", 0, null, undefined, false).map((o) => [o.name, o.look ?? null])).toEqual([
      ["", look],
      ["", null],
    ]);
  });

  it("a beat's fields are checked: whole squares, a sane idle time, a shop's id", () => {
    expect(readBeat({ c: 3, r: 4, idleMs: 12, hidden: true, shop: "babur" })).toEqual({ c: 3, r: 4, idleMs: 12, hidden: true, shop: "babur" });
    expect(readBeat({ c: 3.5, r: 4 })).toBeNull();
    expect(readBeat({ c: "3", r: 4 })).toBeNull();
    expect(readBeat({ c: 3, r: 4, idleMs: -5, shop: "<b>" })).toEqual({ c: 3, r: 4, idleMs: 0, hidden: false, shop: null });
    expect(readBeat({ c: 3, r: 4, idleMs: 1e12 })!.idleMs).toBe(86_400_000);
  });

  it("a beat says whether the pawn has just come in (new, past its limit, or from another room): the town chat's \"entered\" line (Nov 12)", () => {
    const h = new TownHere();
    expect(h.beat("ann", "Ann", "town", at(1, 2), 0)).toBe(true);
    expect(h.beat("ann", "Ann", "town", at(1, 3), 5 * S)).toBe(false);
    expect(h.beat("ann", "Ann", "other", at(1, 3), 10 * S)).toBe(true);
    h.leave("ann");
    expect(h.beat("ann", "Ann", "other", at(1, 3), 11 * S)).toBe(true);
    // Silent past its limit (a hidden phone): back, it has come in again.
    expect(h.beat("ann", "Ann", "other", at(1, 3), 11 * S + 330 * S)).toBe(true);
  });

  it("back from a Battle Tower floor (Eric, Nov 22: \"it never says anything in the chat when you're going in and out of the different floors\"): never come in, however long the floor; the next real arrival still has", () => {
    const h = new TownHere();
    const chat = new TownChat();
    const ann = { id: "ann", name: "Ann" };
    expect(chat.arrive(ann, 0, h.beat("ann", "Ann", "town", at(1, 2), 0))).not.toBeNull();
    // Into the tower's lobby, up to a floor (the town left for its match: a leave), a 10-minute floor, back into the floor room.
    h.beat("ann", "Ann", "town", at(1, 2, 0, false, "tower"), 30 * S);
    h.leave("ann");
    const back = 30 * S + 10 * 60 * S;
    expect(h.beat("ann", "Ann", "town", { ...at(4, 4, 0, false, "tower"), floor: true }, back)).toBe(false);
    expect(chat.arrive(ann, back, false)).toBeNull();
    expect(readBeat({ c: 4, r: 4, shop: "tower", floor: true })).toEqual({ c: 4, r: 4, idleMs: 0, hidden: false, shop: "tower", floor: true });
    expect(readBeat({ c: 4, r: 4, floor: "yes" })).toEqual({ c: 4, r: 4, idleMs: 0, hidden: false, shop: null });
    // Home and back an hour later, a real arrival: the line.
    h.leave("ann");
    expect(chat.arrive(ann, back + 60 * 60 * S, h.beat("ann", "Ann", "town", at(1, 2), back + 60 * 60 * S))).toMatchObject({ text: "Ann has entered the town.", sys: "enter" });
  });
});

describe("the town audit, S1 (Dec 4): a beat's square and seat are checked against the map, and over 100 a device is sent those nearest it", () => {
  it("a square off the map isn't a beat (it took 0 to 999 either way)", () => {
    const last = { c: TOWN_MAP.cols - 1, r: TOWN_MAP.rows - 1 };
    expect(readBeat({ ...last, idleMs: 0, hidden: false })).toMatchObject(last);
    expect(readBeat({ c: 0, r: 0 })).toMatchObject({ c: 0, r: 0 });
    for (const bad of [{ c: 999, r: 999 }, { c: TOWN_MAP.cols, r: 5 }, { c: 5, r: TOWN_MAP.rows }, { c: -1, r: 5 }, { c: 5, r: -1 }]) expect(readBeat(bad), JSON.stringify(bad)).toBeNull();
    // (The doubled test town, twice as wide, only where the route passes its width: the test switches.)
    expect(readBeat({ c: 2 * TOWN_MAP.cols - 1, r: 5 }, 2 * TOWN_MAP.cols)).toMatchObject({ c: 2 * TOWN_MAP.cols - 1 });
    expect(readBeat({ c: 2 * TOWN_MAP.cols, r: 5 }, 2 * TOWN_MAP.cols)).toBeNull();
  });

  it("the route refuses it (400), so nothing off the map reaches the town; the doubled width only with the test switches", async () => {
    const { sql } = memoryDb();
    await ensureSchema(sql);
    const guest = await createGuest(sql, Date.now(), "Ann");
    const ann = await signInWithIdentity(sql, guest.user, "email", "ann@example.com", {}, Date.now());
    const token = await createSession(sql, ann.id, Date.now());
    const seen: (HereBeat | null)[] = [];
    const hub = { townHere: async (_id: string, _name: string, _room: string, beat: HereBeat | null) => (seen.push(beat), { others: [], tables: [] }), townWatch: async () => ({ others: [], tables: [] }) };
    const post = (body: object, testSwitches = false) =>
      townHereResponse(new Request("https://hunchess.test/api/town/here", { method: "POST", body: JSON.stringify(body) }), sql, hub, { token, testSwitches, admin: () => false }, Date.now());
    const off = await post({ c: 999, r: 999, idleMs: 0, hidden: false });
    expect(off.status).toBe(400);
    expect(await off.json()).toEqual({ message: "Not a beat." });
    expect((await post({ c: TOWN_MAP.cols, r: 3, idleMs: 0, hidden: false })).status).toBe(400);
    expect(seen).toEqual([]);
    expect((await post({ c: TOWN_MAP.cols, r: 3, idleMs: 0, hidden: false }, true)).status).toBe(200);
    expect((await post({ c: 22, r: 25, idleMs: 0, hidden: false, seat: [3, 0] })).status).toBe(200);
    expect(seen).toMatchObject([{ c: TOWN_MAP.cols, r: 3 }, { c: 22, r: 25 }]);
    expect(seen.some((b) => !!b?.seat)).toBe(false);
  });

  it("a seat is kept only when its stool is the square the pawn stands on (it was the device's word alone)", () => {
    expect(TOWN_TABLES.parkTables).toBe(TOWN_MAP.tables.length);
    for (const [table, [c, r]] of TOWN_MAP.tables.entries()) {
      expect(stoolSquare(table, 0)).toEqual({ c: c - 1, r });
      expect(stoolSquare(table, 1)).toEqual({ c: c + 1, r });
      expect(readBeat({ c: c - 1, r, seat: [table, 0] })).toMatchObject({ seat: { table, stool: 0 } });
      expect(readBeat({ c: c + 1, r, seat: [table, 1] })).toMatchObject({ seat: { table, stool: 1 } });
      // The other stool, the table's own square, a square away: the beat stands, without the seat.
      for (const b of [{ c: c + 1, r, seat: [table, 0] }, { c, r, seat: [table, 0] }, { c: c - 1, r: r + 1, seat: [table, 0] }]) {
        const beat = readBeat(b)!;
        expect(beat).toMatchObject({ c: b.c, r: b.r });
        expect("seat" in beat, JSON.stringify(b)).toBe(false);
      }
    }
    // The audit's case: "seat [3, 0]" while standing at (22, 25).
    expect("seat" in readBeat({ c: 22, r: 25, seat: [3, 0] })!).toBe(false);
    expect(stoolSquare(TOWN_MAP.tables.length, 0)).toBeNull();
    // (No seat inside a shop, as before.)
    const [c, r] = TOWN_MAP.tables[0]!;
    expect("seat" in readBeat({ c: c - 1, r, seat: [0, 0], shop: "babur" })!).toBe(false);
  });

  it("the review of #1231, S-5: over 100, a device is sent those nearest its pawn, so accounts beating faster push nobody out of its view", () => {
    const h = new TownHere();
    const max = TOWN_AFK.maxShown;
    // 60 real players in the park beat every 5 s; 100 scripted accounts along the top of the map beat once a second. (By the newest
    // beat, a real player's view held none of the other 59.)
    const real = Array.from({ length: 60 }, (_, i) => `real${i}`);
    const bots = Array.from({ length: max }, (_, i) => `bot${i}`);
    let seen = 0;
    let views = 0;
    for (let s = 0, t = 1_000_000; s < 60; s++, t += S) {
      real.forEach((id, i) => i % 5 === s % 5 && h.beat(id, id, "town", at(20 + (i % 10), 20 + Math.floor(i / 10)), t + i));
      bots.forEach((id, i) => h.beat(id, id, "town", at(1 + (i % 50), 1 + Math.floor(i / 50)), t + 500 + i));
      if (s < 10) continue;
      const view = h.view("town", t + 900, "real0");
      expect(view).toHaveLength(max);
      seen += view.filter((o) => o.id.startsWith("real")).length;
      views++;
    }
    expect(seen / views).toBe(59);
    // Nearest first, by the larger of the columns and the rows apart: the three beside real0, and the last is a bot.
    const view = h.view("town", 1_060_000, "real0");
    expect(view.slice(0, 3).map((o) => o.id).sort()).toEqual(["real1", "real10", "real11"]);
    expect(view.at(-1)!.id).toMatch(/^bot/);
  });

  it("an account takes a place in your view only by standing nearer to you than the player it hides; at 100 or fewer, everyone shows", () => {
    const h = new TownHere();
    const max = TOWN_AFK.maxShown;
    h.beat("me", "Me", "town", at(10, 10), 0);
    h.beat("friend", "Friend", "town", at(12, 10), 0);
    // 100 accounts three squares away, beating later and more often: the friend, two away, stays in view.
    for (let n = 1; n <= 3; n++) for (let k = 0; k < max; k++) h.beat(`bot${k}`, "B", "town", at(13, 10), n);
    expect(h.view("town", 3, "me").map((o) => o.id)).toContain("friend");
    // Standing one square away, they fill it.
    for (let k = 0; k < max; k++) h.beat(`bot${k}`, "B", "town", at(11, 10), 4);
    expect(h.view("town", 4, "me").map((o) => o.id)).not.toContain("friend");
    // Under the limit nothing is chosen: everyone shows, in the beats' order.
    for (let k = 1; k < max; k++) h.leave(`bot${k}`);
    expect(h.view("town", 4, "me").map((o) => o.id)).toEqual(["friend", "bot0"]);
  });

  it("a viewer with no pawn (a guest watching) is sent the 100 whose beat is newest: pawns parked first don't hold every place", () => {
    const h = new TownHere();
    const max = TOWN_AFK.maxShown;
    // The parked accounts come in first and beat once a minute; the real players come later and beat every 5 s.
    for (let k = 0; k < max; k++) h.beat(`parked${k}`, "P", "town", at(1, 1), 0);
    for (let k = 0; k < 30; k++) h.beat(`real${k}`, "R", "town", at(2 + k, 2), 1000);
    const ids = (now: number) => h.view("town", now, "me").map((o) => o.id);
    // Every real player shows, with the newest of the parked.
    expect(ids(1000)).toHaveLength(max);
    expect(ids(1000).filter((id) => id.startsWith("real"))).toHaveLength(30);
    // A beat is news: one who beats again moves ahead of those who haven't.
    h.beat("parked0", "P", "town", at(1, 1), 2000);
    expect(ids(2000)).toContain("parked0");
    expect(ids(2000)).not.toContain("parked1");
    expect(ids(2000).filter((id) => id.startsWith("real"))).toHaveLength(30);
    expect(ids(2000).at(-1)).toBe("parked0");
    // Under the limit, everyone shows, as before.
    const few = new TownHere();
    few.beat("a", "A", "town", at(1, 1), 0);
    few.beat("b", "B", "town", at(1, 2), 0);
    few.beat("a", "A", "town", at(1, 3), 5);
    expect(few.view("town", 5, null).map((o) => o.id).sort()).toEqual(["a", "b"]);
  });

  it("where a friend's Visit goes: their square, a shop's door while they're in it; nowhere once they've left or are past their limit", () => {
    const h = new TownHere();
    h.beat("bo", "Bo", "town", at(12, 30), 0);
    expect(h.placeOf("bo", 1000)).toEqual({ c: 12, r: 30 });
    h.beat("bo", "Bo", "town", at(20, 9, 0, false, "ginger"), 2000);
    expect(h.placeOf("bo", 2000)).toEqual({ c: 20, r: 9 });
    expect(h.placeOf("bo", 2000 + TOWN_AFK.bootAfterSec * 1000)).toBeUndefined();
    h.leave("bo");
    expect(h.placeOf("bo", 2000)).toBeUndefined();
    expect(h.placeOf("ann", 2000)).toBeUndefined();
  });
});
