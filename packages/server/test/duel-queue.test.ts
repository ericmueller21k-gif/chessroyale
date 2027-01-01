import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPACITY, RANKED_1V1, RESIDENTS, TOWN_TABLES, rankView } from "@chessroyale/core";
import type { DuelPlayerView } from "@chessroyale/chess/duel";
import { Matchmaker, type DuelPlayAnswer } from "../src/matchmaker.ts";
import { PAIR_BY_RATING, QueueCore, queueName, type QueueConfig } from "../src/queue.ts";
import { lineBandOf, profilesFor } from "../../../scripts/residents/profiles.ts";

/**
 * Ranked 1 v 1's queue (queue.ts PAIR_BY_RATING, the Matchmaker's duel mode): pairs by the hidden rating with the
 * range widening as they wait, an account in line once, Cancel, "still looking" answers, and each pair's own game.
 */

const cfg = (patch: Partial<QueueConfig> = {}): QueueConfig => ({ admitPerSecond: 300, admitBurst: 600, ticketTtlMs: 15_000, placedKeepMs: 60_000, retryMs: 3_000, maxPlayers: 20_000, ...patch });
const T0 = 1_800_000_000_000;
let ids = 0;
const nextId = () => `t${++ids}`;
const info = (uid: string, rating: number, rd?: number) => ({ uid, rating, ...(rd === undefined ? {} : { rd }), player: { uid, name: uid, look: null, rank: rankView(null) } satisfies DuelPlayerView });

describe("pairing in the queue (PAIR_BY_RATING)", () => {
  // (Each search's own time past joinAfterMs, none here but where a test says: it's drawn with Math.random.)
  beforeEach(() => void vi.spyOn(Math, "random").mockReturnValue(0));
  afterEach(() => void vi.restoreAllMocks());

  it("close ratings pair at once; far ones only once the range has widened; the rest keep their place", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const a = q.enqueue(null, T0, info("a", 1500));
    const b = q.enqueue(null, T0, info("b", 1800));
    expect(q.admit(T0, 0, PAIR_BY_RATING)).toEqual([]);
    expect(q.waiting).toBe(2);
    // (They keep asking, as the app does: a ticket nobody asks about expires.)
    q.enqueue(a.id, T0 + 12_000);
    q.enqueue(b.id, T0 + 12_000);
    // 300 apart: in range after (300 - 100) / 10 = 20 s.
    expect(q.admit(T0 + 19_000, 0, PAIR_BY_RATING)).toEqual([]);
    const groups = q.admit(T0 + 20_000, 0, PAIR_BY_RATING);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.tickets.map((t) => t.info?.uid)).toEqual(["a", "b"]);
    expect(q.waiting).toBe(0);
  });

  it("a search held while fair play reads their last game meets nobody until then, and its wait counts on", () => {
    const q = new QueueCore(cfg({ ticketTtlMs: 60_000 }), T0, nextId);
    q.enqueue(null, T0, { ...info("a", 1500), holdUntil: T0 + 30_000 });
    q.enqueue(null, T0, info("b", 1750));
    expect(q.admit(T0 + 29_000, 0, PAIR_BY_RATING)).toEqual([]);
    // (250 apart: in range after 15 s, which passed while it was held.)
    expect(q.admit(T0 + 30_000, 0, PAIR_BY_RATING)).toHaveLength(1);
  });

  it("uncertain ratings (each ticket's rd) meet sooner: 300 apart with deviations near 300 pair at once", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    q.enqueue(null, T0, info("a", 1500, 290));
    q.enqueue(null, T0, info("b", 1800, 60));
    expect(q.admit(T0, 0, PAIR_BY_RATING)).toHaveLength(1);
  });

  it("an account is in line once: a second press (another tab) is the same ticket, never paired with itself", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const t1 = q.enqueue(null, T0, info("a", 1500));
    const t2 = q.enqueue(null, T0 + 10, info("a", 1500));
    expect(t2.id).toBe(t1.id);
    expect(q.waiting).toBe(1);
    expect(q.admit(T0 + 600_000, 0, PAIR_BY_RATING)).toEqual([]);
  });

  it("Cancel takes the ticket out of line (a paired one answers its game)", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const t = q.enqueue(null, T0, info("a", 1500));
    expect(q.cancel(t.id)).toBeUndefined();
    expect(q.waiting).toBe(0);
    const u = q.enqueue(null, T0, info("b", 1500));
    q.place([u], "GAMEX", T0);
    expect(q.cancel(u.id)).toBe("GAMEX");
  });

  it("a ticket being seated is known (an ask waits for it) until it's placed, put back or forgotten", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const a = q.enqueue(null, T0, info("a", 1500));
    const b = q.enqueue(null, T0, info("b", 1500));
    const [g] = q.admit(T0, 0, PAIR_BY_RATING);
    expect(g!.tickets).toHaveLength(2);
    expect(q.known(a.id)).toBe(true);
    // An ask meanwhile is that ticket, not a new one in line.
    expect(q.enqueue(a.id, T0 + 1).id).toBe(a.id);
    expect(q.waiting).toBe(0);
    q.place([g!.tickets[0]!], "ABCDE", T0 + 2);
    expect(q.placedIn(g!.tickets[0]!.id)).toBe("ABCDE");
    q.putBack([g!.tickets[1]!]);
    expect(q.waiting).toBe(1);
    q.enqueue(null, T0, info("c", 1500));
    const [h] = q.admit(T0 + 3, 0, PAIR_BY_RATING);
    expect(h!.tickets.map((t) => t.id)).toContain(b.id);
    q.forget(h!.tickets);
    expect(h!.tickets.some((t) => q.known(t.id))).toBe(false);
  });

  it("putBack: only tickets still being seated go back, in order (one placed keeps its seat; one back in line or dropped is left)", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const [a, b, c, d] = ["a", "b", "c", "d"].map((u, i) => q.enqueue(null, T0 + i, info(u, 1500)));
    const groups = q.admit(T0 + 10, 0, PAIR_BY_RATING);
    expect(groups.map((g) => g.tickets.map((t) => t.info?.uid))).toEqual([
      ["a", "b"],
      ["c", "d"],
    ]);
    q.place([a!], "GAME1", T0 + 11);
    q.forget([d!]);
    q.putBack(groups.flatMap((g) => g.tickets));
    // (Again: already in line, so nothing changes.)
    q.putBack([b!, c!]);
    expect(q.waiting).toBe(2);
    expect([q.position(b!.id), q.position(c!.id)]).toEqual([1, 2]);
    expect(q.placedIn(a!.id)).toBe("GAME1");
    expect(q.position(a!.id)).toBe(0);
    expect(q.known(d!.id)).toBe(false);
  });

  it("an account's first ask while its ticket is being seated (its other device) is that ticket: never a second one to pair", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const a = q.enqueue(null, T0, { ...info("a", 1500), device: "phone" });
    q.enqueue(null, T0, info("b", 1500));
    const [g] = q.admit(T0, 0, PAIR_BY_RATING);
    expect(q.enqueue(null, T0 + 1, { ...info("a", 1500), device: "computer" }).id).toBe(a.id);
    expect(q.waiting).toBe(0);
    // The seating fails: one ticket for the account back in line, not two.
    q.putBack(g!.tickets);
    expect(q.enqueue(null, T0 + 2, { ...info("a", 1500), device: "computer" }).id).toBe(a.id);
    expect(q.waiting).toBe(2);
  });

  it("a ticket without its player is never paired (and two accounts on one device never meet)", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    q.enqueue(null, T0, info("a", 1500));
    q.enqueue(null, T0, { uid: "b", rating: 1500 });
    q.enqueue(null, T0, { rating: 1500 });
    expect(q.admit(T0, 0, PAIR_BY_RATING)).toEqual([]);
    const d = new QueueCore(cfg(), T0, nextId);
    d.enqueue(null, T0, { ...info("a", 1500), device: "dev1" });
    d.enqueue(null, T0, { ...info("b", 1500), device: "dev1" });
    expect(d.admit(T0, 0, PAIR_BY_RATING)).toEqual([]);
    d.enqueue(null, T0, { ...info("c", 1500), device: "dev2" });
    expect(d.admit(T0, 0, PAIR_BY_RATING)).toHaveLength(1);
  });

  it("ranked's delayed queue (L1): a ticket with `notBefore` waits for it, keeping its place; then it pairs as usual, its wait counted from then (Dec 3)", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const a = q.enqueue(null, T0, { ...info("a", 1500), notBefore: T0 + 120_000 });
    const b = q.enqueue(null, T0, info("b", 1500));
    expect(q.admit(T0, 0, PAIR_BY_RATING)).toEqual([]);
    // A third player, not delayed, pairs with b meanwhile.
    q.enqueue(null, T0 + 1000, info("c", 1500));
    expect(q.admit(T0 + 1000, 0, PAIR_BY_RATING)[0]!.tickets.map((t) => t.info?.uid)).toEqual(["b", "c"]);
    const d = q.enqueue(null, T0 + 60_000, info("d", 1500));
    for (const t of [a, d]) q.enqueue(t.id, T0 + 110_000);
    expect(q.admit(T0 + 119_999, 0, PAIR_BY_RATING)).toEqual([]);
    // (d has waited longer: a's wait counts from its delay's end, the ranked audit's section 2.)
    expect(q.admit(T0 + 120_000, 0, PAIR_BY_RATING)[0]!.tickets.map((t) => t.info?.uid)).toEqual(["d", "a"]);
    expect(b).toBeTruthy();
  });

  it("ranked's leave rules read again (L1): a lockout takes a ticket made before it out of line; the delayed queue holds it once, never pushed on", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const a = q.enqueue(null, T0, info("a", 1500));
    // Only the account's own ticket.
    expect(q.restrict(a.id, "someone", { drop: true, notBefore: null })).toBe(false);
    expect(q.waiting).toBe(1);
    expect(q.restrict(a.id, "a", { drop: true, notBefore: null })).toBe(true);
    expect(q.waiting).toBe(0);
    expect(q.known(a.id)).toBe(false);
    const b = q.enqueue(null, T0, info("b", 1500));
    q.restrict(b.id, "b", { drop: false, notBefore: T0 + 120_000 });
    q.restrict(b.id, "b", { drop: false, notBefore: T0 + 999_000 });
    expect(b.info?.notBefore).toBe(T0 + 120_000);
    q.enqueue(null, T0, info("c", 1500));
    expect(q.admit(T0 + 1000, 0, PAIR_BY_RATING)).toEqual([]);
    // A placed ticket keeps its game.
    const p = new QueueCore(cfg(), T0, nextId);
    const d = p.enqueue(null, T0, info("d", 1500));
    p.enqueue(null, T0, info("e", 1500));
    const [g] = p.admit(T0, 0, PAIR_BY_RATING);
    p.place(g!.tickets, "GAMED", T0);
    expect(p.restrict(d.id, "d", { drop: true, notBefore: null })).toBe(false);
    expect(p.placedIn(d.id)).toBe("GAMED");
  });

  it("a placement is delivered once: the first ask answered with its code (ranked's leave rules: a no-show is charged only then)", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const a = q.enqueue(null, T0, info("a", 1500));
    expect(q.deliver(a.id)).toBeNull();
    q.place([a], "GAMEA", T0);
    expect(q.deliver(a.id)).toEqual({ code: "GAMEA", uid: "a" });
    expect(q.deliver(a.id)).toBeNull();
  });

  it("HunChess AntiCheat's silent pool (Dec 2): a pooled player meets only the pooled or a resident; never anyone else", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    q.enqueue(null, T0, { ...info("p1", 1500), pool: true });
    q.enqueue(null, T0, info("h1", 1500));
    // (A pooled player and an honest one, the same rating: never paired.)
    expect(q.admit(T0, 0, PAIR_BY_RATING)).toEqual([]);
    expect(q.waiting).toBe(2);
    // (Two pooled players in line meet each other, as any two players do; the honest ones each other.)
    q.enqueue(null, T0 + 1_000, { ...info("p2", 1550), pool: true });
    q.enqueue(null, T0 + 1_000, info("h2", 1500));
    const both = q.admit(T0 + 1_000, 0, PAIR_BY_RATING);
    expect(both.map((g) => g.tickets.map((t) => t.info?.uid))).toEqual([["p1", "p2"], ["h1", "h2"]]);
  });

  it("each search's wait for a resident is its own, joinAfterMs to joinSpreadMs more, kept while it lasts (a phone asleep for a moment too)", () => {
    const { joinAfterMs, joinSpreadMs } = RESIDENTS.duel;
    for (const pool of [false, true]) for (const draw of [0.25, 0.75]) {
      vi.mocked(Math.random).mockReturnValueOnce(draw);
      const q = new QueueCore(cfg({ ticketTtlMs: 15_000 }), T0, nextId);
      const one = { ...info("p", 1500), search: { tab: "t", n: 1 }, ...(pool ? { pool: true } : {}) };
      let p = q.enqueue(null, T0, one);
      let r = q.enqueue(null, T0, { ...info("r", 1500), resident: true });
      const before = JSON.stringify(p);
      expect(q.admit(T0, 0, PAIR_BY_RATING)).toEqual([]);
      expect(JSON.stringify(p)).toBe(before);
      // (Asleep past its time in line, then back.)
      q.expire(T0 + 16_000);
      const at = (ms: number) => {
        p = q.enqueue(p.id, T0 + ms, one);
        r = q.enqueue(r.id, T0 + ms, { ...info("r", 1500), resident: true });
        return q.admit(T0 + ms, 0, PAIR_BY_RATING).length;
      };
      const due = joinAfterMs + draw * joinSpreadMs;
      for (const ms of [17_000, joinAfterMs, due - 1]) expect(at(ms), `${draw} at ${ms}`).toBe(0);
      expect(at(due), `${draw}`).toBe(1);
    }
  });

  it("people first (Eric, Dec 29): a resident takes a person's game only once they've waited joinAfterMs, pooled or not; two people, or two residents, meet at once", () => {
    const wait = RESIDENTS.duel.joinAfterMs;
    expect(wait).toBe(60_000);
    for (const pool of [false, true]) {
      const q = new QueueCore(cfg(), T0, nextId);
      const p = q.enqueue(null, T0, { ...info("p3", 1500), ...(pool ? { pool: true } : {}) });
      const r = q.enqueue(null, T0, { ...info("r3", 1500), resident: true });
      for (const ms of [0, 5_000, 30_000, wait - 1]) {
        for (const t of [p, r]) q.enqueue(t.id, T0 + ms);
        expect(q.admit(T0 + ms, 0, PAIR_BY_RATING), `${pool ? "pooled" : "honest"} at ${ms} ms`).toEqual([]);
      }
      for (const t of [p, r]) q.enqueue(t.id, T0 + wait);
      expect(q.admit(T0 + wait, 0, PAIR_BY_RATING).map((g) => g.tickets.map((t) => t.info?.uid)), pool ? "pooled" : "honest").toEqual([["p3", "r3"]]);
    }
    // (The person's own wait counts, not the resident's: one long in line still waits for someone who just came.)
    const late = new QueueCore(cfg(), T0, nextId);
    const old = late.enqueue(null, T0, { ...info("old", 1500), resident: true });
    late.enqueue(null, T0 + wait, info("new", 1500));
    late.enqueue(old.id, T0 + wait);
    expect(late.admit(T0 + wait, 0, PAIR_BY_RATING)).toEqual([]);
    // (Another person in range goes first, however long the resident has been there.)
    late.enqueue(null, T0 + wait + 1, info("new2", 1560));
    expect(late.admit(T0 + wait + 1, 0, PAIR_BY_RATING).map((g) => g.tickets.map((t) => t.info?.uid))).toEqual([["new", "new2"]]);
    const two = new QueueCore(cfg(), T0, nextId);
    for (const id of ["ra", "rb"]) two.enqueue(null, T0, { ...info(id, 1500), resident: true });
    expect(two.admit(T0, 0, PAIR_BY_RATING)).toHaveLength(1);
  });

  it("the minute ends early as someone they'd have met comes, never for one out of range; nothing of it is on the ticket", () => {
    const line = (other: number) => {
      const q = new QueueCore(cfg(), T0, nextId);
      const p = q.enqueue(null, T0, { ...info("p", 1500), pool: true });
      const r = q.enqueue(null, T0, { ...info("r", 1500), resident: true });
      q.enqueue(null, T0 + 5_000, info("h", other));
      for (const t of [p, r]) q.enqueue(t.id, T0 + 5_000);
      return { q, p, r, groups: q.admit(T0 + 5_000, 0, PAIR_BY_RATING).map((g) => g.tickets.map((t) => t.info?.uid)) };
    };
    expect(line(1520).groups).toEqual([["p", "r"]]);
    expect(line(2500).groups).toEqual([]);
    // (Noted for good: the other one gone since, a resident may still come. And nothing of it is on the ticket.)
    const q = new QueueCore(cfg(), T0, nextId);
    const p = q.enqueue(null, T0, { ...info("p", 1500), pool: true });
    const h = q.enqueue(null, T0, info("h", 1500));
    const before = JSON.stringify(p);
    expect(q.admit(T0, 0, PAIR_BY_RATING)).toEqual([]);
    expect(JSON.stringify(p)).toBe(before);
    q.cancel(h.id);
    q.enqueue(p.id, T0 + 8_000);
    q.enqueue(null, T0 + 8_000, { ...info("r", 1500), resident: true });
    expect(q.admit(T0 + 8_000, 0, PAIR_BY_RATING).map((g) => g.tickets.map((t) => t.info?.uid))).toEqual([["p", "r"]]);
  });

  it("a search whose ticket left the line without a Cancel goes on with its wait; a Cancel, a new search, the app opened again, a lockout or a minute away starts afresh", () => {
    const one = { search: { tab: "t", n: 1 } };
    const asleep = () => {
      const q = new QueueCore(cfg(), T0, nextId);
      const t = q.enqueue(null, T0, { ...info("a", 1500), ...one });
      q.enqueue(t.id, T0 + 40_000);
      q.expire(T0 + 56_000);
      expect(q.inLine(t.id)).toBeUndefined();
      return { q, t };
    };
    const back = asleep();
    expect(back.q.enqueue(back.t.id, T0 + 56_000, { ...info("a", 1500), ...one }).at).toBe(T0);
    const cancelled = asleep();
    cancelled.q.cancel(cancelled.t.id);
    expect(cancelled.q.enqueue(null, T0 + 57_000, info("a", 1500)).at).toBe(T0 + 57_000);
    const next = asleep();
    expect(next.q.enqueue(null, T0 + 57_000, { ...info("a", 1500), search: { tab: "t", n: 2 } }).at).toBe(T0 + 57_000);
    const reopened = asleep();
    expect(reopened.q.enqueue(null, T0 + 57_000, { ...info("a", 1500), search: { tab: "u", n: 1 } }).at).toBe(T0 + 57_000);
    const away = asleep();
    expect(away.q.enqueue(away.t.id, T0 + 117_000, { ...info("a", 1500), ...one }).at).toBe(T0 + 117_000);
    // (Ranked's delay is never counted as waiting: from its end, or from now while it lasts.)
    for (const [ends, at] of [[30_000, 30_000], [90_000, 56_000]] as const) {
      const q = new QueueCore(cfg(), T0, nextId);
      const t = q.enqueue(null, T0, { ...info("d", 1500), ...one, notBefore: T0 + ends });
      q.enqueue(t.id, T0 + 40_000);
      q.expire(T0 + 56_000);
      expect(q.enqueue(t.id, T0 + 56_000, { ...info("d", 1500), ...one }).at).toBe(T0 + at);
    }
    // (And a minute that had ended early stays ended, for the same line only.)
    for (const pool of [true, false]) {
      const q3 = new QueueCore(cfg(), T0, nextId);
      const m = q3.enqueue(null, T0, { ...info("m", 1500), ...one, pool: true });
      q3.enqueue(null, T0, info("h", 1500));
      q3.admit(T0, 0, PAIR_BY_RATING);
      q3.expire(T0 + 16_000);
      q3.enqueue(m.id, T0 + 17_000, { ...info("m", 1500), ...one, ...(pool ? { pool } : {}) });
      q3.enqueue(null, T0 + 17_000, { ...info("r", 1500), resident: true });
      expect(q3.admit(T0 + 17_000, 0, PAIR_BY_RATING).map((g) => g.tickets.map((t) => t.info?.uid))).toEqual(pool ? [["m", "r"]] : []);
    }
    for (const drop of [false, true]) {
      const q = new QueueCore(cfg(), T0, nextId);
      const t = q.enqueue(null, T0, info("a", 1500));
      expect(q.restrict(t.id, "a", { drop, notBefore: null, pool: true }, T0 + 50_000)).toBe(true);
      expect(q.enqueue(t.id, T0 + 50_000, { ...info("a", 1500), pool: true }).at).toBe(drop ? T0 + 50_000 : T0);
    }
  });

  it("a pooled new account still meets a resident in a busy queue: after joinAfterMs, whatever else the resident could do (residentTakes; the review of #1143, P4; #1139's delta 2 review)", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    // A pooled account with 3 rated games (new) waits its minute; then a resident and an established player join, all near one rating: the
    // resident could meet the established player, its own kind, but takes the pooled one (who can meet nobody else).
    const fresh = q.enqueue(null, T0, { ...info("fresh", 1500), games: 3, pool: true });
    const late = T0 + RESIDENTS.duel.joinAfterMs;
    // (Its app asks again, as it does every few seconds: the ticket stays in line.)
    q.enqueue(fresh.id, late);
    q.enqueue(null, late, { ...info("rez", 1510), games: 400, resident: true });
    q.enqueue(null, late, { ...info("est", 1505), games: 60 });
    const pairs = q.admit(late, 0, PAIR_BY_RATING);
    expect(pairs.map((g) => g.tickets.map((t) => t.info?.uid))).toEqual([["fresh", "rez"]]);
    // (A resident takes a new account as anyone does: across kinds only when neither has their own kind in range, after crossAfterMs.)
    const q2 = new QueueCore(cfg(), T0, nextId);
    q2.enqueue(null, T0, { ...info("newbie", 1500), games: 2 });
    q2.enqueue(null, T0, { ...info("rez2", 1500), games: 400, resident: true });
    expect(q2.admit(T0, 0, PAIR_BY_RATING)).toEqual([]);
  });

  it("an honest and a pooled new account, each alone with a resident, pair at joinAfterMs (a minute; crossAfterMs is over by then) and not before: the pool's search is as long as anyone's (#1139's delta 2 review)", () => {
    const cross = RESIDENTS.duel.joinAfterMs;
    expect(RANKED_1V1.newAccounts.crossAfterMs).toBeLessThan(cross);
    for (const pool of [false, true]) {
      const q = new QueueCore(cfg(), T0, nextId);
      const n = q.enqueue(null, T0, { ...info("newbie", 1500), games: 3, ...(pool ? { pool: true } : {}) });
      const r = q.enqueue(null, T0, { ...info("rez", 1510), games: 400, resident: true });
      for (const at of [T0, T0 + cross / 2, T0 + cross - 1]) {
        // (Both apps ask again every few seconds, as they do: the tickets stay in line.)
        q.enqueue(n.id, at);
        q.enqueue(r.id, at);
        expect(q.admit(at, 0, PAIR_BY_RATING), `${pool ? "pooled" : "honest"} at ${at - T0} ms`).toEqual([]);
      }
      q.enqueue(n.id, T0 + cross);
      q.enqueue(r.id, T0 + cross);
      expect(q.admit(T0 + cross, 0, PAIR_BY_RATING).map((g) => g.tickets.map((t) => t.info?.uid)), pool ? "pooled" : "honest").toEqual([["newbie", "rez"]]);
    }
  });

  it("the residents' spread (Dec 2): a pooled ticket at 2,600 meets the resident the gate holds for its band as soon as anyone may meet one (joinAfterMs), as at 1,200", () => {
    // (Residents' tickets settled, as a pooled player's: rd 60. The line holds one resident of each band first: scripts/residents nextInLine.)
    const most = RESIDENTS.duel.joinAfterMs;
    const roster = Array.from({ length: RESIDENTS.accounts }, (_, i) => ({ name: `Test${i}`, seed: `test-seed-${i}` }));
    const residents = profilesFor(roster, RESIDENTS.accounts);
    const waitFor = (pooled: number, resident: number): number => {
      const q = new QueueCore(cfg(), T0, nextId);
      const p = q.enqueue(null, T0, { ...info("pooled", pooled, 60), pool: true });
      const r = q.enqueue(null, T0, { ...info("rez", resident, 60), resident: true });
      for (let ms = 0; ms <= 120_000; ms += 1_000) {
        q.enqueue(p.id, T0 + ms);
        q.enqueue(r.id, T0 + ms);
        if (q.admit(T0 + ms, 0, PAIR_BY_RATING).length) return ms;
      }
      return Infinity;
    };
    for (const rating of [2600, 1200]) {
      const band = residents.filter((x) => lineBandOf(x.rating) === lineBandOf(rating));
      expect(band.length, `residents in ${rating}'s band`).toBeGreaterThanOrEqual(10);
      // (At 1,200 the residents near it, as before the spread.)
      const near = rating === 1200 ? band.filter((x) => Math.abs(x.rating - rating) <= 100) : band;
      expect(near.length).toBeGreaterThan(0);
      for (const x of near) expect(waitFor(rating, x.rating), `pooled ${rating}, resident ${x.rating}`).toBe(most);
    }
  });

  it("the silent pool read again on each ask: a ticket made before the account was pooled (or released) is dropped, so the next ask makes one as it is now", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const a = q.enqueue(null, T0, info("a", 1500));
    expect(q.restrict(a.id, "a", { drop: false, notBefore: null, pool: false })).toBe(false);
    expect(q.restrict(a.id, "a", { drop: false, notBefore: null, pool: true })).toBe(true);
    expect(q.known(a.id)).toBe(false);
    const b = q.enqueue(null, T0, { ...info("b", 1500), pool: true });
    expect(q.restrict(b.id, "b", { drop: false, notBefore: null })).toBe(false);
    expect(q.restrict(b.id, "b", { drop: false, notBefore: null, pool: false })).toBe(true);
  });

  it("its own queue name", () => {
    expect(queueName("ranked1v1", "default")).toBe("ranked1v1-default");
    expect(queueName("ranked1v1", "default", "e2e-1")).toBe("ranked1v1-default-e2e-1");
  });
});

/**
 * Games by code: each create succeeds unless its code is taken. The first `throws` creates throw instead, as a call to
 * an object that's being reset does.
 */
function duels(throws = 0) {
  const made = new Map<string, { w: DuelPlayerView; b: DuelPlayerView; testSeconds: number | null }>();
  const D = {
    made,
    ns: {} as unknown,
    calls: 0,
    told: [] as string[],
    over: new Set<string>(),
    phase: new Map<string, string>(),
    townTold: [] as string[][],
    /** Each `status()` waits for the next of these, while any are left (a game slow to answer). */
    statusGates: [] as Promise<void>[],
  };
  D.ns = {
    idFromName: (name: string) => name,
    get: (code: string) => ({
      async delivered(uid: string) {
        D.told.push(`${code}:${uid}`);
      },
      async townSeated(told: string[] = []) {
        D.told.push(`${code}:town`);
        D.townTold.push(told);
        return made.has(code);
      },
      async status() {
        const gate = D.statusGates.shift();
        if (gate) await gate;
        return made.has(code) ? { phase: D.over.has(code) ? "over" : (D.phase.get(code) ?? "play") } : null;
      },
      async create(c: string, players: { w: DuelPlayerView; b: DuelPlayerView }, opts: { testSeconds?: number | null }) {
        if (++D.calls <= throws) throw new Error("Durable Object reset because its code was updated.");
        if (made.has(c)) return false;
        made.set(c, { ...players, testSeconds: opts.testSeconds ?? null });
        return true;
      },
    }),
  };
  return D;
}

class TestMatchmaker extends Matchmaker {
  constructor(ctx: DurableObjectState, env: never, q?: QueueCore) {
    super(ctx, env);
    this.holdMs = 60;
    if (q) this.q = q;
  }
  /** How long an ask waits for its seat from now on. */
  hold(ms: number) {
    this.holdMs = ms;
  }
}

/** `store`: the object's storage, kept across instances as Cloudflare keeps it across an eviction or a deploy. */
function matchmaker(ns: unknown, q?: QueueCore, store = new Map<string, unknown>()) {
  const ctx = {
    storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, v), delete: async (k: string) => store.delete(k), list: async ({ prefix }: { prefix: string }) => new Map([...store].filter(([k]) => k.startsWith(prefix))) },
    blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn(),
  };
  return new TestMatchmaker(ctx as unknown as DurableObjectState, { DUELS: ns } as never, q);
}

const ticketOf = (a: DuelPlayAnswer) => ("ticket" in a ? a.ticket! : "");
/** The constructor's storage read done (a new instance, as after an eviction). */
const started = () => new Promise((r) => setTimeout(r, 0));

/** An ask of a tab's `n`th search. */
const nth = (uid: string, n: number, tab = "tab-one") => ({ ...info(uid, 1500), search: { tab, n } });

describe("a search canceled and begun again at once (Dec 23): the late cancel is the old search's alone", () => {
  it("in line: the new search has its own ticket, last in line, and the old one's cancel does nothing to it, whichever comes first", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const old = q.enqueue(null, T0, nth("a", 1));
    q.enqueue(null, T0, info("far", 3000));
    const again = q.enqueue(null, T0 + 1000, nth("a", 2));
    expect(again.id).not.toBe(old.id);
    expect(again.at).toBe(T0 + 1000);
    expect([q.waiting, q.position(again.id)]).toEqual([2, 2]);
    expect(q.cancel(old.id, { tab: "tab-one", n: 1 })).toBeUndefined();
    expect(q.position(again.id)).toBe(2);
    // The old ask overtaken by the new one: the new search's ticket stays, and stays the new search's.
    expect(q.enqueue(null, T0 + 1100, nth("a", 1)).id).toBe(again.id);
    q.cancel(again.id, { tab: "tab-one", n: 1 });
    expect(q.position(again.id)).toBe(2);
    q.cancel(again.id, { tab: "tab-one", n: 2 });
    expect(q.position(again.id)).toBe(0);
  });

  it("being seated as the new search begins: the pair's game is the new one's, and its own cancel still answers it", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const a = q.enqueue(null, T0, nth("a", 1));
    const b = q.enqueue(null, T0, nth("b", 1, "tab-two"));
    const [group] = q.admit(T0, 0, PAIR_BY_RATING);
    expect(q.enqueue(null, T0 + 10, nth("a", 2)).id).toBe(a.id);
    q.place(group!.tickets, "GAMEX", T0 + 20);
    expect(q.cancel(a.id, { tab: "tab-one", n: 1 })).toBeUndefined();
    expect(q.cancel(a.id, { tab: "tab-one", n: 2 })).toBe("GAMEX");
    expect(q.cancel(b.id, { tab: "tab-two", n: 1 })).toBe("GAMEX");
  });

  it("answered with the account's open game (Auto chess): that game is the new search's", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    const a = q.enqueue(null, T0, nth("a", 1));
    q.place([a], "GAMEX", T0);
    q.joinPlaying("a", "OTHER", { tab: "tab-one", n: 2 });
    expect(q.cancel(a.id, { tab: "tab-one", n: 1 })).toBe("GAMEX");
    q.joinPlaying("a", "GAMEX", { tab: "tab-one", n: 2 });
    expect(q.cancel(a.id, { tab: "tab-one", n: 1 })).toBeUndefined();
  });

  it("a cancel that names no search (an app from before), or another tab's or device's, takes the ticket out of line as ever", () => {
    for (const cancel of [undefined, { tab: "tab-two", n: 1 }]) {
      const q = new QueueCore(cfg(), T0, nextId);
      q.cancel(q.enqueue(null, T0, nth("a", 3)).id, cancel);
      expect(q.waiting).toBe(0);
    }
    const q = new QueueCore(cfg(), T0, nextId);
    const t = q.enqueue(null, T0, info("a", 1500));
    expect(q.enqueue(null, T0, info("a", 1500)).id).toBe(t.id);
    q.cancel(t.id);
    expect(q.waiting).toBe(0);
  });

  it("after a reload, or with a second tab: that tab's searches too, in line and being seated", () => {
    const own = (n: number) => ({ tab: "tab-new", n });
    // In line: the other tab's ticket, joined by this tab's first search, then its second: the first one's late cancel does nothing.
    const q = new QueueCore(cfg(), T0, nextId);
    const other = q.enqueue(null, T0, nth("a", 1));
    expect(q.enqueue(null, T0, nth("a", 1, "tab-new")).id).toBe(other.id);
    const again = q.enqueue(null, T0, nth("a", 2, "tab-new"));
    for (const id of [other.id, again.id]) q.cancel(id, own(1));
    expect([q.waiting, q.position(again.id)]).toEqual([1, 1]);
    // Being seated: the same.
    const s = new QueueCore(cfg(), T0, nextId);
    const t = s.enqueue(null, T0, nth("a", 1));
    s.enqueue(null, T0, nth("b", 1, "tab-two"));
    const [group] = s.admit(T0, 0, PAIR_BY_RATING);
    for (const n of [1, 2]) expect(s.enqueue(null, T0, nth("a", n, "tab-new")).id).toBe(t.id);
    s.place(group!.tickets, "GAMEX", T0);
    expect(s.cancel(t.id, own(1))).toBeUndefined();
    // (The first tab hasn't begun another: its Cancel is its account's, as ever.)
    expect(s.cancel(t.id, { tab: "tab-one", n: 1 })).toBe("GAMEX");
  });

  it("a search carried on after a reload (it asks with its ticket, by no name), canceled and begun again: the new one's game stays, in line or being seated", () => {
    for (const seated of [false, true]) {
      const q = new QueueCore(cfg(), T0, nextId);
      const t = q.enqueue(null, T0, nth("a", 1));
      q.enqueue(null, T0, nth("b", 1, "tab-two"));
      let [group] = seated ? q.admit(T0, 0, PAIR_BY_RATING) : [];
      expect(q.enqueue(t.id, T0).id).toBe(t.id);
      // (The resumed search is the new page's first; its Cancel is still on its way as the second begins.)
      expect(q.enqueue(null, T0, nth("a", 2, "tab-new")).id).toBe(t.id);
      group ??= q.admit(T0, 0, PAIR_BY_RATING)[0];
      q.place(group!.tickets, "GAMEX", T0);
      expect(q.cancel(t.id, { tab: "tab-new", n: 1 }), seated ? "seated" : "in line").toBeUndefined();
      expect(q.cancel(t.id, { tab: "tab-new", n: 2 })).toBe("GAMEX");
    }
  });

  it("the whole way: both asks out, a pair found, then the old search's cancel: the game isn't touched", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    mm.hold(400);
    const first = mm.duelNext(null, nth("ann", 1));
    // (Held once its app asks again with its ticket: a first ask isn't.)
    const second = mm.duelNext(null, nth("ann", 2)).then((a) => mm.duelNext(ticketOf(a)));
    await started();
    const bob = await mm.duelNext(null, nth("bob", 1, "tab-two"));
    const late = await first;
    expect(await second).toMatchObject({ code: (bob as { code: string }).code });
    expect("code" in late).toBe(false);
    // (By its own ticket, or by the new search's, which it is told when they shared one.)
    for (const t of [late, await second]) expect(await mm.cancel(ticketOf(t), { tab: "tab-one", n: 1 })).toEqual({});
    expect(D.made.size).toBe(1);
  });
});

describe("the Matchmaker's 1 v 1 queue", () => {
  it("a search's first ask is answered with its ticket at once, so a Cancel reaches it: nobody is paired with a search already canceled", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    mm.hold(3000);
    const at = Date.now();
    const ann = await mm.duelNext(null, nth("ann", 1));
    expect(ann).toMatchObject({ searching: true, ticket: expect.any(String) });
    expect(Date.now() - at).toBeLessThan(1000);
    await mm.cancel(ticketOf(ann), { tab: "tab-one", n: 1 });
    const bob = await mm.duelNext(null, nth("bob", 1, "tab-two"));
    expect(bob).toMatchObject({ searching: true });
    expect(D.made.size).toBe(0);
    // Her next search meets him: her first ask already has the game, and his held ask hears of it.
    const held = mm.duelNext(ticketOf(bob));
    const again = await mm.duelNext(null, nth("ann", 2));
    expect(again).toHaveProperty("code");
    expect(await held).toMatchObject({ code: (again as { code: string }).code });
  });

  it("two devices' asks held on one ticket: the later one hears of its game at once, though the earlier one's hold ran out meanwhile", async () => {
    const mm = matchmaker(duels().ns);
    const ticket = ticketOf(await mm.duelNext(null, info("ann", 1500)));
    const first = mm.duelNext(ticket);
    await started();
    mm.hold(5000);
    const second = mm.duelNext(ticket);
    expect(await first).toMatchObject({ searching: true });
    const at = Date.now();
    await mm.duelNext(null, info("bob", 1500));
    expect(await second).toHaveProperty("code");
    expect(Date.now() - at).toBeLessThan(2000);
  });

  it("one game at a time (Dec 3, the ranked audit's probe 3): a first ask from an account whose game is still open is answered `playing`, never put in line; once it's over, a search as ever", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    const ann = await mm.duelNext(null, info("ann", 1500));
    const bob = await mm.duelNext(null, info("bob", 1500));
    const game = "code" in bob ? bob.code : "";
    expect(game).toBeTruthy();
    expect("code" in (await mm.duelNext(ticketOf(ann)))).toBe(true);
    // Ann's second device presses PLAY five seconds into the game (a first ask), and so does Cy: Ann isn't paired again.
    expect(await mm.duelNext(null, info("ann", 1500))).toEqual({ playing: game });
    const cy = await mm.duelNext(null, info("cy", 1500));
    expect("searching" in cy).toBe(true);
    expect(D.made.size).toBe(1);
    // The game ends: Ann may search again (and meets Cy).
    D.over.add(game);
    const again = await mm.duelNext(null, info("ann", 1500));
    expect("code" in again && again.code).toBeTruthy();
    expect(D.made.size).toBe(2);
  });

  it("a search whose first answer was lost on the way asks again and is given the game it was paired into; another tab's or a later search is still refused", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    // (Ann's app never hears either answer: the ticket, then the game. It knows only its own search.)
    await mm.duelNext(null, nth("ann", 1));
    const bob = await mm.duelNext(null, nth("bob", 1, "tab-two"));
    const game = "code" in bob ? bob.code : "";
    expect(game).toBeTruthy();
    expect(await mm.duelNext(null, nth("ann", 1, "tab-three"))).toEqual({ playing: game });
    const again = await mm.duelNext(null, nth("ann", 1));
    expect(again).toMatchObject({ code: game });
    // (With its ticket, so its Cancel calls the game off as any search's does.)
    expect(await mm.cancel(ticketOf(again), { tab: "tab-one", n: 1 })).toEqual({ code: game });
    expect(await mm.duelNext(null, nth("ann", 2))).toEqual({ playing: game });
    D.over.add(game);
    expect("searching" in (await mm.duelNext(null, nth("ann", 1)))).toBe(true);
    expect(D.made.size).toBe(1);
  });

  it("answered with the account's open game, a new search has it for its own: the Cancel of the search it was found by, still on its way, ends nothing; and the game hears she was told of it", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    const ann = await mm.duelNext(null, nth("ann", 1));
    const bob = await mm.duelNext(null, nth("bob", 1, "tab-two"));
    const game = (bob as { code: string }).code;
    expect(D.told).toEqual([`${game}:bob`]);
    expect(await mm.duelNext(null, nth("ann", 2))).toEqual({ playing: game });
    expect(D.told).toEqual([`${game}:bob`, `${game}:ann`]);
    expect(await mm.cancel(ticketOf(ann), { tab: "tab-one", n: 1 })).toEqual({});
  });

  it("one game at a time survives an eviction or a deploy (#1195's review, S1 and its probe A): the open game is in the object's storage", async () => {
    const D = duels();
    const store = new Map<string, unknown>();
    const mm = matchmaker(D.ns, undefined, store);
    const ann = await mm.duelNext(null, info("ann", 1500));
    const bob = await mm.duelNext(null, info("bob", 1500));
    const game = "code" in bob ? bob.code : "";
    await mm.duelNext(ticketOf(ann));
    // Two quiet minutes later the object was evicted (a new instance over the same storage); the game is still being played. (Cloudflare
    // holds every ask until the constructor's read is done: blockConcurrencyWhile. The mock doesn't, so the test lets it finish.)
    const again = matchmaker(D.ns, undefined, store);
    await started();
    expect(await again.duelNext(null, info("ann", 1500))).toEqual({ playing: game });
    await again.duelNext(null, info("cy", 1500));
    expect(D.made.size).toBe(1);
    // It ends: the next ask finds it over, forgets it in storage too, and searches as ever.
    D.over.add(game);
    const third = matchmaker(D.ns, undefined, store);
    await started();
    expect("playing" in (await third.duelNext(null, info("ann", 1500)))).toBe(false);
    expect(store.has("playing:ann")).toBe(false);
    expect(store.get("playing:bob")).toMatchObject({ code: game });
  });

  it("the test ladder's game (test-ladder.ts) is one game at a time too: kept as the account's latest, in storage, until it's over", async () => {
    const D = duels();
    const store = new Map<string, unknown>();
    const mm = matchmaker(D.ns, undefined, store);
    expect(await mm.duelOpenGame("ann")).toBeNull();
    D.made.set("TLGAM", {} as never);
    await mm.duelSeated("ann", "TLGAM");
    expect(store.get("playing:ann")).toMatchObject({ code: "TLGAM" });
    expect(await mm.duelOpenGame("ann")).toBe("TLGAM");
    // (A real search meanwhile is refused as well.)
    expect(await mm.duelNext(null, info("ann", 1500))).toEqual({ playing: "TLGAM" });
    D.over.add("TLGAM");
    expect(await mm.duelOpenGame("ann")).toBeNull();
    expect(store.has("playing:ann")).toBe(false);
  });

  it("one game at a time holds in every phase before the end: waiting, versus, the vote, the overlay (S1: `!== \"over\"` had no test)", async () => {
    for (const phase of ["waiting", "versus", "vote", "overlay"]) {
      const D = duels();
      const mm = matchmaker(D.ns);
      const ann = await mm.duelNext(null, info("ann", 1500));
      const bob = await mm.duelNext(null, info("bob", 1500));
      const game = "code" in bob ? bob.code : "";
      await mm.duelNext(ticketOf(ann));
      D.phase.set(game, phase);
      expect(await mm.duelNext(null, info("ann", 1500))).toEqual({ playing: game });
    }
  });

  it("two devices ask while the old game is slow to answer: the first is seated in a new game, the second hears it, and its key stays (#1195's delta review, nit 1)", async () => {
    const D = duels();
    const store = new Map<string, unknown>();
    const mm = matchmaker(D.ns, undefined, store);
    const ann = await mm.duelNext(null, info("ann", 1500));
    const bob = await mm.duelNext(null, info("bob", 1500));
    const first = "code" in bob ? bob.code : "";
    await mm.duelNext(ticketOf(ann));
    // That game ends, and Cy is in line. Ann presses PLAY on two devices at once; the old game answers each in its own time.
    D.over.add(first);
    expect("searching" in (await mm.duelNext(null, info("cy", 1500)))).toBe(true);
    const open: (() => void)[] = [];
    D.statusGates.push(new Promise<void>((r) => open.push(r)), new Promise<void>((r) => open.push(r)));
    const a = mm.duelNext(null, info("ann", 1500));
    const b = mm.duelNext(null, info("ann", 1500));
    open[0]!();
    const seated = await a;
    const second = "code" in seated ? seated.code : "";
    expect(second && second !== first).toBeTruthy();
    open[1]!();
    // The old game is over, but Ann is in the new one: the second device hears it (never a search, never a third game), and the new
    // game's key stays for a restart.
    expect(await b).toEqual({ playing: second });
    expect(D.made.size).toBe(2);
    expect(store.get("playing:ann")).toMatchObject({ code: second });
    const restarted = matchmaker(D.ns, undefined, store);
    await started();
    expect(await restarted.duelNext(null, info("ann", 1500))).toEqual({ playing: second });
  });

  it("a stored game older than three hours counts as gone, and its key is deleted", async () => {
    const D = duels();
    const store = new Map<string, unknown>([["playing:ann", { code: "OLD", at: Date.now() - 3 * 3_600_000 - 1 }]]);
    D.made.set("OLD", { w: info("ann", 1500).player, b: info("bob", 1500).player, testSeconds: null });
    const mm = matchmaker(D.ns, undefined, store);
    await started();
    expect(store.has("playing:ann")).toBe(false);
    expect(await mm.duelNext(null, info("ann", 1500))).toMatchObject({ searching: true });
    expect(store.has("playing:ann")).toBe(false);
  });

  it("the queue lets go of a game seated three hours ago and names the account once, for the matchmaker to delete its key", () => {
    const q = new QueueCore(cfg(), T0, nextId);
    q.place([{ id: "t1", at: T0, seenAt: T0, info: info("ann", 1500) }], "G1", T0);
    q.admit(T0 + 3 * 3_600_000, 0, PAIR_BY_RATING);
    expect(q.playingOf("ann")).toBe("G1");
    q.admit(T0 + 3 * 3_600_000 + 1, 0, PAIR_BY_RATING);
    expect(q.playingOf("ann")).toBeUndefined();
    expect(q.takeForgottenPlaying()).toEqual(["ann"]);
    expect(q.takeForgottenPlaying()).toEqual([]);
  });

  it("alone: still looking (with the ticket); a second player close in rating: both get the same game, its players from the tickets", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    const first = await mm.duelNext(null, info("ann", 1500));
    expect(first).toMatchObject({ searching: true });
    const both = await Promise.all([mm.duelNext(ticketOf(first)), mm.duelNext(null, { ...info("bob", 1550), testSeconds: 9 })]);
    const codes = both.map((a) => ("code" in a ? a.code : null));
    expect(codes[0]).toBeTruthy();
    expect(codes[1]).toBe(codes[0]);
    const g = D.made.get(codes[0]!)!;
    expect([g.w.uid, g.b.uid].sort()).toEqual(["ann", "bob"]);
    expect(g.testSeconds).toBe(9);
  });

  it("colors (Nov 25): White to whoever had Black more in their last ranked games, whichever asked first; no colors read: still a game", async () => {
    for (const [annColors, bobColors, white] of [
      [["b", "w", "b"], ["w", "b", "w"], "ann"],
      [["w", "b", "w"], ["b", "w", "b"], "bob"],
      // Ann had White in her last two: Black now, though she has had Black more overall.
      [["w", "w", "b", "b", "b", "b"], ["b", "w"], "bob"],
    ] as const) {
      const D = duels();
      const mm = matchmaker(D.ns);
      const first = await mm.duelNext(null, { ...info("ann", 1500), colors: annColors });
      await Promise.all([mm.duelNext(ticketOf(first)), mm.duelNext(null, { ...info("bob", 1500), colors: bobColors })]);
      const [g] = [...D.made.values()];
      expect(g!.w.uid, `${annColors.join("")} v ${bobColors.join("")}`).toBe(white);
    }
    const D = duels();
    const mm = matchmaker(D.ns);
    const first = await mm.duelNext(null, { ...info("ann", 1500), colors: "garbage" });
    await Promise.all([mm.duelNext(ticketOf(first)), mm.duelNext(null, info("bob", 1500))]);
    const [g] = [...D.made.values()];
    expect([g!.w.uid, g!.b.uid].sort()).toEqual(["ann", "bob"]);
  });

  it("the delayed queue (L1): still looking, with how long until the ticket can be paired, even beside a player close in rating", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    const now = Date.now();
    const first = await mm.duelNext(null, { ...info("ann", 1500), notBefore: now + 120_000 });
    expect(first).toMatchObject({ searching: true });
    expect("delayMs" in first && first.delayMs! > 110_000 && first.delayMs! <= 120_000).toBe(true);
    const bob = await mm.duelNext(null, info("bob", 1500));
    expect(bob).toMatchObject({ searching: true });
    expect("delayMs" in bob).toBe(false);
    expect(D.made.size).toBe(0);
  });

  it("a search begun at a town's table (Nov 27): the town is told the pair, the longer search first, before either hears the code; the game is a town game only on the town's word (Dec 3)", async () => {
    const events: string[] = [];
    const D = duels();
    const created: Record<string, unknown>[] = [];
    const ns = {
      idFromName: (n: string) => n,
      get: (code: string) => ({
        ...(D.ns as { get: (c: string) => object }).get(code),
        async create(c: string, players: { w: DuelPlayerView; b: DuelPlayerView }, opts: Record<string, unknown>) {
          created.push(opts);
          events.push("created");
          return (D.ns as { get: (c: string) => { create: (...a: unknown[]) => Promise<boolean> } }).get(code).create(c, players, opts);
        },
      }),
    };
    const live = {
      idFromName: (n: string) => n,
      get: () => ({
        async players() {
          return 2;
        },
        async townMatch(code: string, order: { uid: string; pawn: string }[]) {
          events.push(`town ${order.map((s) => `${s.uid}:${s.pawn}`).join(",")}`);
          return true;
        },
      }),
    };
    const store = new Map<string, unknown>();
    const ctx = { storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, v), delete: async (k: string) => store.delete(k), list: async ({ prefix }: { prefix: string }) => new Map([...store].filter(([k]) => k.startsWith(prefix))) }, blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn() };
    const mm = new TestMatchmaker(ctx as unknown as DurableObjectState, { DUELS: ns, LIVE: live } as never);
    const first = await mm.duelNext(null, { ...info("ann", 1500), town: true, pawn: "black" });
    const bob = await mm.duelNext(null, info("bob", 1500));
    events.push("code");
    expect("code" in bob && bob.code).toBeTruthy();
    expect(created[0]).not.toHaveProperty("town");
    expect(events).toEqual(["created", "town ann:black,bob:white", "code"]);
    // (The town seated it: the game hears so, and becomes a town game, DuelGame.townSeated.)
    expect(D.told.filter((t) => t.endsWith(":town"))).toHaveLength(1);
    // (Only Ann, who searched from the table, counts as told: Bob, at home, still reads "Finding opponent…". #1195's review, S2.)
    expect(D.townTold).toEqual([["ann"]]);
    expect("code" in (await mm.duelNext(ticketOf(first)))).toBe(true);
    // (Neither from a table: no flag, the town never asked.)
    const D2 = duels();
    const mm2 = matchmaker(D2.ns);
    await mm2.duelNext(null, info("cy", 1500));
    await mm2.duelNext(null, info("di", 1500));
    expect(D2.made.size).toBe(1);
  });

  it("the town seated the pair but the game can't take it (#1195's review, S3 and its probe D): a townSeated that throws, or answers no, frees the table", async () => {
    for (const answer of ["throws", "false"] as const) {
      const made = new Set<string>();
      const freed: string[] = [];
      const DUELS = {
        idFromName: (n: string) => n,
        get: (code: string) => ({
          async delivered() {},
          async status() {
            return made.has(code) ? { phase: "play" } : null;
          },
          async create(c: string) {
            if (made.has(c)) return false;
            made.add(c);
            return true;
          },
          async townSeated(): Promise<boolean> {
            if (answer === "throws") throw new Error("Durable Object reset because its code was updated.");
            return false;
          },
        }),
      };
      const LIVE = { idFromName: (n: string) => n, get: () => ({ players: async () => 2, townMatch: async () => true, townMatchOver: async (code: string) => void freed.push(code) }) };
      const store = new Map<string, unknown>();
      const ctx = { storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, v), delete: async (k: string) => store.delete(k), list: async () => new Map() }, blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn() };
      const mm = new TestMatchmaker(ctx as unknown as DurableObjectState, { DUELS, LIVE } as never);
      const ann = await mm.duelNext(null, { ...info("ann", 1500), town: true });
      const bob = await mm.duelNext(null, info("bob", 1500));
      const code = "code" in bob ? bob.code : "";
      expect(code).toBeTruthy();
      await mm.duelNext(ticketOf(ann));
      await new Promise((r) => setTimeout(r, 20));
      expect(freed).toEqual([code]);
    }
  });

  it("each player's ask answered with the game's code tells the game, once (ranked's leave rules: a no-show is a dodge only then)", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    const first = await mm.duelNext(null, info("ann", 1500));
    const bob = await mm.duelNext(null, info("bob", 1500));
    const code = "code" in bob ? bob.code : null;
    expect(code).toBeTruthy();
    // Bob was told by his own ask; Ann not yet (her phone asleep, say).
    expect(D.told).toEqual([`${code}:bob`]);
    const ann = await mm.duelNext(ticketOf(first));
    expect("code" in ann && ann.code).toBe(code);
    await mm.duelNext(ticketOf(first));
    expect(D.told.sort()).toEqual([`${code}:ann`, `${code}:bob`]);
  });

  it("a ticket in line asked about again after a dodge elsewhere (L1): a lockout answers expired at once; the delayed queue holds it", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    const first = await mm.duelNext(null, info("ann", 1500));
    // Ann (another tab) is locked out now: her old ticket is taken out of line, never paired.
    expect(await mm.duelNext(ticketOf(first), undefined, { uid: "ann", drop: true, notBefore: null })).toEqual({ expired: true });
    const bob = await mm.duelNext(null, info("bob", 1500));
    expect(bob).toMatchObject({ searching: true });
    // Bob reaches the delayed queue meanwhile: his next ask holds his ticket, Cy close in rating or not.
    const held = await mm.duelNext(ticketOf(bob), undefined, { uid: "bob", drop: false, notBefore: Date.now() + 120_000 });
    expect(held).toMatchObject({ searching: true });
    expect(await mm.duelNext(null, info("cy", 1500))).toMatchObject({ searching: true });
    expect(D.made.size).toBe(0);
  });

  it("a ticket asked about after it went (a phone asleep past its time, or one made up) is expired: never a new, empty ticket", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    const first = await mm.duelNext(null, info("ann", 1500));
    expect(first).toMatchObject({ searching: true });
    const realNow = Date.now;
    const t0 = Date.now();
    Date.now = () => t0 + 20_000;
    try {
      // Bob arrives 20 s later; Ann's ticket, unasked-about, goes as the queue forms.
      const bob = await mm.duelNext(null, info("bob", 1500));
      expect(bob).toMatchObject({ searching: true });
      // Ann's app wakes and asks with her old ticket: expired (her app asks afresh, with her player).
      expect(await mm.duelNext(ticketOf(first))).toEqual({ expired: true });
      // A made-up ticket, or a first ask without the player: the same.
      expect(await mm.duelNext("anything8")).toEqual({ expired: true });
      expect(await mm.duelNext(null, { uid: "eve", rating: 1500 })).toEqual({ expired: true });
      expect(D.made.size).toBe(0);
      // Asking afresh, she meets Bob.
      const again = await Promise.all([mm.duelNext(null, info("ann", 1500)), mm.duelNext(ticketOf(bob))]);
      expect(again[0]).toMatchObject({ code: expect.any(String) });
      const g = [...D.made.values()][0]!;
      expect([g.w.uid, g.b.uid].sort()).toEqual(["ann", "bob"]);
    } finally {
      Date.now = realNow;
    }
  });

  it("an ask while its pair's game is being opened waits for it: the same game, never expired", async () => {
    // A create that waits until released: the moment between the pairing and the game being open.
    const made = new Map<string, { w: DuelPlayerView; b: DuelPlayerView }>();
    let release: (() => void) | null = null;
    let entered: () => void = () => {};
    const inCreate = new Promise<void>((r) => (entered = r));
    const ns = {
      idFromName: (n: string) => n,
      get: () => ({
        async create(c: string, players: { w: DuelPlayerView; b: DuelPlayerView }) {
          entered();
          await new Promise<void>((r) => (release = r));
          made.set(c, players);
          return true;
        },
      }),
    };
    const mm = matchmaker(ns);
    const ann = await mm.duelNext(null, info("ann", 1500));
    expect(ann).toMatchObject({ searching: true });
    const bobP = mm.duelNext(null, info("bob", 1500));
    await inCreate;
    // Ann's app asks again with her ticket in that moment.
    const annP = mm.duelNext(ticketOf(ann));
    await new Promise((r) => setTimeout(r, 5));
    release!();
    const [bob, annAgain] = await Promise.all([bobP, annP]);
    expect(annAgain).not.toEqual({ expired: true });
    expect(annAgain).toMatchObject({ code: expect.any(String), ticket: ticketOf(ann) });
    expect("code" in bob && bob.code).toBe("code" in annAgain && annAgain.code);
    expect(made.size).toBe(1);
  });

  it("a game whose opening throws: the pair is back in line at once, in order and still known; their next asks get one game", async () => {
    const D = duels(1);
    const q = new QueueCore(cfg(), Date.now());
    const mm = matchmaker(D.ns, q);
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const ann = await mm.duelNext(null, info("ann", 1500));
    // (Not in the same millisecond, where neither queued first.)
    await new Promise((r) => setTimeout(r, 5));
    const [annAgain, bob] = await Promise.all([mm.duelNext(ticketOf(ann)), mm.duelNext(null, info("bob", 1500))]);
    logged.mockRestore();
    expect(D.calls).toBe(1);
    expect(D.made.size).toBe(0);
    // Still searching (never stuck "being seated" for a minute), Ann first as she queued first.
    expect(annAgain).toMatchObject({ searching: true, ticket: ticketOf(ann) });
    expect(bob).toMatchObject({ searching: true });
    expect([q.position(ticketOf(ann)), q.position(ticketOf(bob))]).toEqual([1, 2]);
    expect(q.known(ticketOf(ann)) && q.known(ticketOf(bob))).toBe(true);
    const both = await Promise.all([mm.duelNext(ticketOf(ann)), mm.duelNext(ticketOf(bob))]);
    const codes = both.map((a) => ("code" in a ? a.code : null));
    expect(codes[0]).toBeTruthy();
    expect(codes[1]).toBe(codes[0]);
    expect(D.made.size).toBe(1);
    const g = D.made.get(codes[0]!)!;
    expect([g.w.uid, g.b.uid].sort()).toEqual(["ann", "bob"]);
  });

  it("a throw on a batch's first pair puts back the pairs after it too, never left being seated; then each pair gets its game", async () => {
    const D = duels(1);
    const q = new QueueCore(cfg(), Date.now());
    const mm = matchmaker(D.ns, q);
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const first = await Promise.all([info("ann", 1500), info("bob", 1500), info("cat", 2000), info("dan", 2000)].map((p) => mm.duelNext(null, p)));
    logged.mockRestore();
    expect(D.calls).toBe(1);
    for (const a of first) expect(a).toMatchObject({ searching: true });
    // (All four in line again; pressed in the same millisecond, their order is the pairing's.)
    expect(first.map((a) => q.position(ticketOf(a))).sort()).toEqual([1, 2, 3, 4]);
    const again = await Promise.all(first.map((a) => mm.duelNext(ticketOf(a))));
    const codes = again.map((a) => ("code" in a ? a.code : null));
    expect(codes[0]).toBe(codes[1]);
    expect(codes[2]).toBe(codes[3]);
    expect(codes[0]).not.toBe(codes[2]);
    expect(D.made.size).toBe(2);
  });

  it("a game that always throws: tried again about once a second, never at once; every ask still answered within its hold", async () => {
    vi.useFakeTimers();
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    try {
      const D = duels(Infinity);
      const mm = matchmaker(D.ns);
      const annP = mm.duelNext(null, info("ann", 1500));
      await vi.advanceTimersByTimeAsync(100);
      const ann = await annP;
      const pair = Promise.all([mm.duelNext(ticketOf(ann)), mm.duelNext(null, info("bob", 1500))]);
      await vi.advanceTimersByTimeAsync(100);
      for (const a of await pair) expect(a).toMatchObject({ searching: true });
      expect(D.calls).toBe(1);
      // Nobody asks for 5 s: the batch is tried again once every CAPACITY.queue.formEveryMs (a second).
      await vi.advanceTimersByTimeAsync(5_000);
      expect(D.calls).toBe(1 + Math.floor(5_200 / CAPACITY.queue.formEveryMs));
      // Asking again: searching, within the hold, with the same tickets.
      const asks = Promise.all([mm.duelNext(ticketOf(ann)), mm.duelNext(null, info("bob", 1500))]);
      await vi.advanceTimersByTimeAsync(100);
      const [a, b] = await asks;
      expect(a).toMatchObject({ searching: true, ticket: ticketOf(ann) });
      expect(b).toMatchObject({ searching: true });
      expect(D.made.size).toBe(0);
    } finally {
      logged.mockRestore();
      vi.useRealTimers();
    }
  });

  it("Cancel: out of line, never paired after", async () => {
    const D = duels();
    const mm = matchmaker(D.ns);
    const first = await mm.duelNext(null, info("ann", 1500));
    expect(await mm.cancel(ticketOf(first))).toEqual({});
    const second = await mm.duelNext(null, info("bob", 1500));
    expect(second).toMatchObject({ searching: true });
    expect(D.made.size).toBe(0);
  });
});

describe("the town's tables in the 1 v 1 queue (#1027's review: S2, S4, N1)", () => {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  /** A matchmaker whose games are made at once and whose town's hub answers `townMatch` as `townMatch` does; when each game was made. */
  function townQueue(townMatch: (code: string, order: { uid: string }[]) => Promise<boolean>) {
    const D = duels();
    const made: number[] = [];
    const ns = {
      idFromName: (n: string) => n,
      get: (code: string) => {
        const g = (D.ns as { get: (c: string) => { create: (...a: unknown[]) => Promise<boolean>; delivered: (uid: string) => Promise<void> } }).get(code);
        return { delivered: g.delivered, create: async (...a: unknown[]) => (made.push(Date.now()), g.create(...a)) };
      },
    };
    const LIVE = { idFromName: (n: string) => n, get: () => ({ players: async () => 2, townMatch }) };
    const store = new Map<string, unknown>();
    const ctx = { storage: { get: async (k: string) => store.get(k), put: async (k: string, v: unknown) => void store.set(k, v), delete: async (k: string) => store.delete(k), list: async ({ prefix }: { prefix: string }) => new Map([...store].filter(([k]) => k.startsWith(prefix))) }, blockConcurrencyWhile: <T>(fn: () => Promise<T>) => fn() };
    return { D, made, mm: new TestMatchmaker(ctx as unknown as DurableObjectState, { DUELS: ns, LIVE } as never) };
  }
  const hung = () => new Promise<boolean>(() => {});

  it("S2: a hub that never answers holds a batch up seatWaitMs once, not once for each town pair in it (before: three pairs, 4.5 s)", async () => {
    const { made, mm } = townQueue(hung);
    mm.hold(10_000);
    const t0 = Date.now();
    // (Three pairs in one batch, by rating, each with a player from a table.)
    const asks = [1000, 2000, 3000].flatMap((r) => [mm.duelNext(null, { ...info(`a${r}`, r), town: true }), mm.duelNext(null, info(`b${r}`, r))]);
    const answers = await Promise.all(asks);
    expect(answers.every((a) => "code" in a)).toBe(true);
    expect(made).toHaveLength(3);
    expect(Date.now() - t0).toBeLessThan(TOWN_TABLES.seatWaitMs + 700);
    expect(made[2]! - made[0]!).toBeLessThan(TOWN_TABLES.seatWaitMs + 300);
  });

  it("S4: Cancel pressed while the pair is being seated waits for the seating and answers the game (the Worker hands it to the game: called off, or their dodge once they were told of it, Dec 3)", async () => {
    const { D, mm } = townQueue(hung);
    const first = await mm.duelNext(null, { ...info("ann", 1500), town: true });
    mm.hold(5000);
    const annAsk = mm.duelNext(ticketOf(first));
    const bobAsk = mm.duelNext(null, info("bob", 1500));
    await sleep(200);
    // (Before: {} at once, and Ann's held ask was then handed the game: her no-show a dodge, for pressing Cancel.)
    const cancelled = await mm.cancel(ticketOf(first));
    const [a, b] = await Promise.all([annAsk, bobAsk]);
    expect(cancelled.code).toBeTruthy();
    expect("code" in a && a.code).toBe(cancelled.code);
    expect("code" in b && b.code).toBe(cancelled.code);
    expect(D.made.size).toBe(1);
  });

  it("S4: Cancel during a seating that fails: once the pair is put back, out of line, never paired after; the other is paired anew", async () => {
    const D = duels();
    let fail = true;
    const ns = {
      idFromName: (n: string) => n,
      get: (code: string) => {
        const g = (D.ns as { get: (c: string) => { create: (...a: unknown[]) => Promise<boolean>; delivered: (uid: string) => Promise<void> } }).get(code);
        return { delivered: g.delivered, create: async (...a: unknown[]) => (await sleep(100), fail ? ((fail = false), Promise.reject(new Error("reset"))) : g.create(...a)) };
      },
    };
    const mm = matchmaker(ns);
    const first = await mm.duelNext(null, info("ann", 1500));
    // (Bob pairs with Ann: their game's opening is slow, then fails.)
    const bobAsk = mm.duelNext(null, info("bob", 1500));
    await sleep(30);
    // (Before: {} at once, and the failed seating then put Ann back in line, to be paired after all.)
    expect(await mm.cancel(ticketOf(first))).toEqual({});
    await bobAsk;
    await mm.duelNext(null, info("cy", 1500));
    await sleep(400);
    const games = [...D.made.values()].map((g) => [g.w.uid, g.b.uid].sort().join(","));
    expect(games).toEqual(["bob,cy"]);
  });

  it("S4 (re-review R1): Cancel answers once its own pair is placed, not after the matchmaker's whole run (town pairs batch after batch)", async () => {
    const { made, mm } = townQueue(hung);
    const first = await mm.duelNext(null, { ...info("ann", 1500), town: true });
    mm.hold(30_000);
    const annAsk = mm.duelNext(ticketOf(first));
    const bobAsk = mm.duelNext(null, info("bob", 1500));
    await sleep(200);
    let cancelAt = 0;
    const cancelled = mm.cancel(ticketOf(first)).then((a) => ((cancelAt = Date.now()), a));
    // (A town pair arrives during each batch, so the run goes on: before, Cancel waited for all of it, past the game's join window.)
    for (let i = 0; i < 4 && !cancelAt; i++) {
      void mm.duelNext(null, { ...info(`x${i}`, 3000 + i * 500), town: true });
      void mm.duelNext(null, info(`y${i}`, 3000 + i * 500));
      await sleep(TOWN_TABLES.seatWaitMs - 100);
    }
    expect((await cancelled).code).toBeTruthy();
    await Promise.all([annAsk, bobAsk]);
    expect(cancelAt - made[0]!).toBeLessThan(TOWN_TABLES.seatWaitMs + 300);
  }, 20_000);

  it("N1: the town seats a pair at the table of the one who searched from it first, whoever searched longer", async () => {
    const told: string[][] = [];
    const { mm } = townQueue(async (_code, order) => (told.push(order.map((s) => s.uid)), true));
    const first = await mm.duelNext(null, info("ann", 1500));
    await Promise.all([mm.duelNext(ticketOf(first)), mm.duelNext(null, { ...info("bob", 1500), town: true })]);
    expect(told).toEqual([["bob", "ann"]]);
  });
});
