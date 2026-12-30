import { describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { fileURLToPath } from "node:url";
import { COUNTRY_CODES, RESIDENTS, botRatingOf, mulberry32, residentCountry } from "@chessroyale/core";
import { ICONS, cleanName } from "../src/accounts.ts";
import { residentName } from "../src/resident-names.ts";
import { lineBandOf, nextInLine, profileOf, profilesFor, stockfishShare } from "../../../scripts/residents/profiles.ts";
import { QueueGate } from "../../../scripts/residents/gate.ts";
import { DAY, HOUR, MINUTE, Scheduler, isWeekend, localDay, localHour, planDay, targetAt } from "../../../scripts/residents/schedule.ts";
import { chooseZone, gamePlan, material, materialEdge, shouldResign, thinkMs } from "../../../scripts/residents/play.ts";
import { ACCESS_REFUSED_EXIT, NEW_VERSION_EXIT, drainOver, firstVersion, otherProgram, versionCall } from "../../../scripts/residents/lifecycle.ts";
import { maiaEnv } from "../../sim/src/maia-process.ts";

// The residents' program (scripts/residents; docs/areas/ops.md "Residents"): its names, profiles, schedule and play rules, and the
// program itself started with RESIDENTS_PLAY "0" against a stand-in server. Residents playing over the network are proven by a run
// against a local server (the PR's proof), not here.

// (A made-up roster: the real one is the server's, residents.test.ts.)
const roster = Array.from({ length: RESIDENTS.accounts }, (_, i) => ({ name: `Test${i}`, seed: `test-seed-${i}` }));
const profiles = profilesFor(roster, RESIDENTS.accounts);
// (A fixed Wednesday, so the tests don't move with the calendar: 2026-11-25.)
const DAY0 = Math.floor(Date.UTC(2026, 10, 25) / DAY);

describe("residents' names", () => {
  // (Made as the server makes them, by fixed draws.)
  const rng = mulberry32(29);
  const names = Array.from({ length: 3000 }, () => residentName(rng));

  it("are ordinary handles of every kind, hardly ever the same twice, nearly all of them ones the name filter keeps", () => {
    for (const n of names) expect(n).toMatch(/^[A-Za-z0-9_]{4,16}$/);
    expect(new Set(names.map((n) => n.toLowerCase())).size).toBeGreaterThan(names.length * 0.97);
    expect(names.filter((n) => cleanName(n) === n).length).toBeGreaterThan(names.length * 0.9);
    const share = (f: RegExp) => names.filter((n) => f.test(n)).length / names.length;
    for (const f of [/\d$/, /^[a-z]+$/, /^[A-Z]/, /_/]) expect(share(f), String(f)).toBeGreaterThan(0.05);
    expect(share(/\d$/)).toBeLessThan(0.7);
  });

  it("never say what they are", () => {
    for (const n of names) expect(n.toLowerCase()).not.toMatch(/bot|resident|npc|fake|engine|cpu|dummy|^ai|ai\d*$/);
  });

  it("use icons from the free set every account may pick", () => {
    for (const i of RESIDENTS.icons) expect(ICONS as readonly string[]).toContain(i);
  });
});

describe("residents' profiles", () => {
  it("are fixed by the seed, never the name", () => {
    const one = { name: "quietrook", seed: "a" };
    expect(profileOf(one, 2)).toEqual(profileOf(one, 2));
    expect(profilesFor(roster, 5).map((p) => p.name)).toEqual(roster.slice(0, 5).map((r) => r.name));
    // (The name says nothing: another name with the seed is the same person, another seed with the name isn't.)
    const { name: _, ...rest } = profileOf(one, 2);
    expect(profileOf({ ...one, name: "Else" }, 2)).toMatchObject(rest);
    expect(profileOf({ ...one, seed: "b" }, 2).seed).not.toBe(rest.seed);
  });

  it("rate along the bots' bell curve (600 to 2200 in steps of 100, around 1150, each as before), or evenly over the top spread (Dec 2)", () => {
    const { top } = RESIDENTS.ratings;
    const bell = profiles.filter((p) => p.rating === botRatingOf(`resident:${roster[p.index]!.seed}`, { ratings: RESIDENTS.ratings }));
    const spread = profiles.filter((p) => !bell.includes(p));
    for (const p of profiles) expect(p.rating % 100).toBe(0);
    for (const p of bell) {
      expect(p.rating).toBeGreaterThanOrEqual(600);
      expect(p.rating).toBeLessThanOrEqual(2200);
    }
    const mean = bell.reduce((a, p) => a + p.rating, 0) / bell.length;
    expect(mean).toBeGreaterThan(1050);
    expect(mean).toBeLessThan(1250);
    // (About `top.share` of them on the spread, and every step of it held: a pooled player at any rating finds one.)
    expect(spread.length / profiles.length).toBeGreaterThan(top.share - 0.1);
    expect(spread.length / profiles.length).toBeLessThan(top.share + 0.1);
    for (let r = top.min; r <= top.max; r += 100) expect(profiles.filter((p) => p.rating === r).length, `at ${r}`).toBeGreaterThanOrEqual(1);
    for (const p of spread) expect(p.rating).toBeGreaterThanOrEqual(top.min);
  });

  it("play Maia alone up to its top, then a share of Stockfish's moves rising to the spread's top (Dec 2)", () => {
    const { maiaTop, fullAt, maxShare } = RESIDENTS.strength;
    expect(stockfishShare(1200)).toBe(0);
    expect(stockfishShare(maiaTop)).toBe(0);
    expect(stockfishShare((maiaTop + fullAt) / 2)).toBeCloseTo(maxShare / 2);
    expect(stockfishShare(fullAt)).toBe(maxShare);
    expect(stockfishShare(fullAt + 500)).toBe(maxShare);
    expect(fullAt).toBe(RESIDENTS.ratings.top.max);
  });

  it("enter the line a band nobody in line holds first, so a player at any rating finds one near (Dec 2)", async () => {
    const bands = RESIDENTS.duel.queue.bands;
    expect(lineBandOf(600)).toBe(0);
    expect(lineBandOf(bands[0]!)).toBe(1);
    expect(lineBandOf(2900)).toBe(bands.length);
    const rng = mulberry32(7);
    // (Waiting: two of band 0 and one of band 4; band 0 already in line: the band 4 one goes, whatever the draw.)
    for (let i = 0; i < 20; i++) expect(nextInLine([0, 0, 4], [0, 1], rng)).toBe(2);
    // (Every waiter's band held: any of them.)
    const seen = new Set(Array.from({ length: 50 }, () => nextInLine([0, 1], [0, 1], rng)));
    expect(seen).toEqual(new Set([0, 1]));
    // The gate itself (no gaps): of two 1,100s and a 2,700 waiting, the first two in are always of different bands.
    const gate = new QueueGate(mulberry32(3), { ...RESIDENTS.duel.queue, gapSeconds: [0, 0] });
    const inLine: number[] = [];
    for (const r of [1100, 1100, 2700]) void gate.enter(r).then(() => inLine.push(r));
    gate.tick(0);
    gate.tick(10_000);
    await Promise.resolve();
    gate.close();
    expect(inLine.sort()).toEqual([1100, 2700]);
  });

  it("live mostly in the Americas, then Europe, then Asia and Oceania", () => {
    const by = (name: string) => profiles.filter((p) => p.region === name).length;
    expect(by("americas")).toBeGreaterThan(by("europe"));
    expect(by("europe")).toBeGreaterThan(by("elsewhere"));
    for (const p of profiles) expect(RESIDENTS.regions.find((r) => r.name === p.region)!.offsets).toContain(p.utcOffset);
  });

  it("each show a country of their home region, so a flag fits the hours its resident plays, spread over many countries", () => {
    for (const r of RESIDENTS.regions) for (const c of Object.keys(r.countries)) expect(COUNTRY_CODES).toContain(c);
    const countries = profiles.map((p) => residentCountry(roster[p.index]!.seed));
    profiles.forEach((p, i) => expect(Object.keys(RESIDENTS.regions.find((r) => r.name === p.region)!.countries)).toContain(countries[i]));
    expect(new Set(countries).size).toBeGreaterThan(15);
    expect(countries.filter((c) => c === "US").length).toBeLessThan(profiles.length / 2);
  });

  it("are mostly normal, with every other behavior present, and keen between 0.3 and 0.9", () => {
    const n = (b: string) => profiles.filter((p) => p.behavior === b).length;
    expect(n("normal")).toBeGreaterThan(120);
    for (const b of Object.keys(RESIDENTS.behaviors)) expect(n(b)).toBeGreaterThan(0);
    for (const p of profiles) {
      expect(p.keenness).toBeGreaterThanOrEqual(0.3);
      expect(p.keenness).toBeLessThanOrEqual(0.9);
      if (p.behavior === "slow") expect(p.zone).toBe("rapid");
    }
  });
});

describe("the schedule", () => {
  it("reads local hours, days and weekends", () => {
    const t = Date.UTC(2026, 10, 25, 23, 30); // Wednesday 23:30 UTC
    expect(localHour(t, 0)).toBe(23);
    expect(localHour(t, 2)).toBe(1);
    expect(localHour(t, -8)).toBe(15);
    expect(localDay(t, 2)).toBe(localDay(t, 0) + 1);
    expect(isWeekend(Date.UTC(2026, 10, 28, 12), 0)).toBe(true); // Saturday
    expect(isWeekend(Date.UTC(2026, 10, 30, 12), 0)).toBe(false); // Monday
    expect(isWeekend(Date.UTC(2026, 10, 27, 23), 2)).toBe(true); // Friday 23:00 UTC is Saturday 01:00 two hours east
  });

  const plan = planDay(profiles, DAY0, 30);

  it("plans the same day the same way (a restart picks up the same sessions)", () => {
    expect(planDay(profiles, DAY0, 30)).toEqual(plan);
    expect(planDay(profiles, DAY0 + 1, 30)).not.toEqual(plan);
  });

  it("gives sessions of 10 to 60 minutes, never two at once for a resident, rested between, at most 6 hours a local day", () => {
    const byResident = new Map<number, typeof plan>();
    for (const s of plan) {
      const min = (s.end - s.start) / MINUTE;
      expect(min).toBeGreaterThan(0);
      expect(min).toBeLessThanOrEqual(RESIDENTS.sessionMinutes.max);
      byResident.set(s.resident, [...(byResident.get(s.resident) ?? []), s]);
    }
    for (const [r, list] of byResident) {
      const sorted = [...list].sort((a, b) => a.start - b.start);
      for (let i = 1; i < sorted.length; i++) expect(sorted[i]!.start - sorted[i - 1]!.end).toBeGreaterThanOrEqual(RESIDENTS.restMinutes * MINUTE);
      const perDay = new Map<number, number>();
      for (const s of sorted) {
        const d = localDay(s.start, profiles[r]!.utcOffset);
        perDay.set(d, (perDay.get(d) ?? 0) + (s.end - s.start) / MINUTE);
      }
      for (const m of perDay.values()) expect(m).toBeLessThanOrEqual(RESIDENTS.maxMinutesPerDay);
    }
  });

  it("keeps about the target online, in waves between half and 1.8 times it", () => {
    const s = new Scheduler(profiles, 30);
    const counts: number[] = [];
    for (let t = DAY0 * DAY; t < (DAY0 + 1) * DAY; t += 10 * MINUTE) counts.push(s.runningAt(t).size);
    const mean = counts.reduce((a, b) => a + b, 0) / counts.length;
    expect(mean).toBeGreaterThan(25);
    expect(mean).toBeLessThan(37);
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(12);
    expect(Math.max(...counts)).toBeLessThanOrEqual(30 * RESIDENTS.wave.max + RESIDENTS.startsPerMinute);
    // (Waves, not a flat line.)
    expect(Math.max(...counts) - Math.min(...counts)).toBeGreaterThanOrEqual(12);
    for (let t = DAY0 * DAY; t < (DAY0 + 1) * DAY; t += HOUR) {
      const want = targetAt(profiles, t, 30);
      expect(want).toBeGreaterThanOrEqual(15);
      expect(want).toBeLessThanOrEqual(54);
    }
  });

  it("joins two days without a gap or a doubling at midnight", () => {
    const s = new Scheduler(profiles, 30);
    const midnight = (DAY0 + 1) * DAY;
    const before = s.runningAt(midnight - MINUTE).size;
    const after = s.runningAt(midnight + 5 * MINUTE).size;
    expect(after).toBeGreaterThanOrEqual(Math.floor(before * 0.6));
    expect(after).toBeLessThanOrEqual(Math.ceil(before * 1.6) + 3);
  });

  it("never asks for more residents than there are", () => {
    const few = profilesFor(roster, 10);
    for (const s of planDay(few, DAY0, 30)) expect(s.resident).toBeLessThan(10);
    expect(new Scheduler(few, 30).runningAt(DAY0 * DAY + 20 * HOUR).size).toBeLessThanOrEqual(10);
  });
});

describe("how a resident plays", () => {
  const rng = mulberry32(7);
  const pace = { spread: 1, hurryMs: 180_000, quickMs: 500 };
  const base = { clockMs: 180_000, incrementMs: 2000, inCheck: false, close: false, behavior: "normal" as const, pace };
  /** The quickest and the slowest pace a resident can have in a game. */
  const d = RESIDENTS.duel.pace;
  // (Every mix of the slowest and the quickest a resident can be, in its slowest and its quickest game.)
  const paces = [0, 1].flatMap((a) => [0, 1].flatMap((b) => [0, 1].map((c) => ({ spread: d.spread[a]! * d.game[a]!, hurryMs: d.hurryMs[b]! * d.game[b]!, quickMs: d.quickMs[c]! * d.game[c]! }))));

  it("counts material", () => {
    expect(material("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1")).toEqual({ w: 39, b: 39 });
    expect(materialEdge("4k3/8/8/8/8/8/8/3QK3 w - - 0 1", "w")).toBe(9);
    expect(materialEdge("4k3/8/8/8/8/8/8/3QK3 w - - 0 1", "b")).toBe(-9);
  });

  it("makes its first move well inside the 20 s rule", () => {
    for (let i = 0; i < 200; i++) {
      const ms = thinkMs({ ...base, ply: i % 2 }, rng);
      expect(ms).toBeGreaterThanOrEqual(RESIDENTS.duel.firstMoveMs[0]);
      expect(ms).toBeLessThanOrEqual(RESIDENTS.duel.firstMoveMs[1]);
    }
  });

  it("thinks within its clock, keeping a margin before the flag", () => {
    for (let i = 0; i < 2000; i++) {
      const clockMs = 2000 + rng() * 600_000;
      const ms = thinkMs({ ...base, ply: 2 + (i % 120), clockMs, inCheck: i % 3 === 0, close: i % 5 === 0 }, rng);
      expect(ms).toBeGreaterThanOrEqual(d.floorMs);
      expect(ms).toBeLessThanOrEqual(Math.max(pace.quickMs * 1.5, clockMs - RESIDENTS.duel.safetyMs));
    }
  });

  it("never answers quicker than a person's hand, its last second included, and never twice alike", () => {
    for (const p of paces) for (const clockMs of [100, 900, 1400, 1600, 3000]) for (const incrementMs of [0, 1000]) {
      const all = Array.from({ length: 200 }, () => thinkMs({ ...base, ply: 80, clockMs, incrementMs, pace: p }, rng));
      expect(Math.min(...all)).toBeGreaterThanOrEqual(d.floorMs);
      expect(new Set(all).size).toBeGreaterThan(20);
    }
  });

  it("each has a pace of its own, a little different each game", () => {
    for (const key of ["spread", "hurryMs", "quickMs"] as const) {
      const of = profiles.map((p) => p.pace[key]);
      expect(new Set(of).size, key).toBeGreaterThan(100);
      for (const v of of) {
        expect(v).toBeGreaterThanOrEqual(d[key][0]);
        expect(v).toBeLessThanOrEqual(d[key][1]);
      }
      const games = Array.from({ length: 50 }, () => gamePlan("normal", rng, RESIDENTS, profiles[0]!.pace).pace[key]);
      expect(new Set(games).size, key).toBeGreaterThan(10);
      for (const v of games) expect(Math.abs(v / profiles[0]!.pace[key] - 1)).toBeLessThan(0.09);
    }
  });

  it("gets through a 90-move game on Rapid 10+0, with no increment to live on, and on 7+2 (Dec 28: at 12 moves to the end every one lost on time)", () => {
    for (const [clock, incrementMs] of [[600_000, 0], [420_000, 2000]] as const) for (const pace of paces) {
      let flagged = 0;
      for (let g = 0; g < 200; g++) {
        let clockMs = clock;
        // (Each move takes at least 250 ms with the network, and 60 ms on top of its think.)
        for (let m = 1; m < 90 && clockMs > 0; m++) {
          clockMs -= Math.max(250, thinkMs({ ...base, ply: 2 * m, clockMs, incrementMs, inCheck: m % 16 === 0, close: m % 3 === 0, pace }, rng)) + 60;
          if (clockMs > 0) clockMs += incrementMs;
        }
        if (clockMs <= 0) flagged++;
      }
      expect(flagged, `${clock / 60_000}+${incrementMs / 1000}`).toBeLessThanOrEqual(2);
    }
  });

  it("a slow resident's pace alone gets through 90 moves on Rapid 10+0 too (its deliberate `slowFlagChance` aside; `pace.hurryMs`)", () => {
    const steady = { ...RESIDENTS, duel: { ...RESIDENTS.duel, slowFlagChance: 0 } } as unknown as typeof RESIDENTS;
    for (const pace of paces) {
      let flagged = 0;
      for (let g = 0; g < 200; g++) {
        let clockMs = 600_000;
        // (The same 250 ms at least and 60 ms on top as above.)
        for (let m = 1; m < 90 && clockMs > 0; m++) {
          clockMs -= Math.max(250, thinkMs({ ...base, behavior: "slow", ply: 2 * m, clockMs, incrementMs: 0, inCheck: m % 16 === 0, close: m % 3 === 0, pace }, rng, steady)) + 60;
        }
        if (clockMs <= 0) flagged++;
      }
      expect(flagged).toBeLessThanOrEqual(2);
    }
  });

  it("a slow resident runs its clock down only with under `slowFlagUnderMs` left", () => {
    const always = { ...RESIDENTS, duel: { ...RESIDENTS.duel, slowFlagChance: 1 } } as unknown as typeof RESIDENTS;
    const think = (clockMs: number) => thinkMs({ ...base, behavior: "slow", ply: 40, clockMs, pace: paces[0]! }, rng, always);
    const under = RESIDENTS.duel.slowFlagUnderMs;
    expect(under).toBe(30_000);
    for (const clockMs of [600_000, 60_000, under]) expect(think(clockMs), String(clockMs)).toBeLessThan(clockMs);
    expect(think(under - 1)).toBeGreaterThan(under - 1);
  });

  it("spends more of its clock in a long game than a short one, and a slow resident more again", () => {
    const avg = (x: Partial<Parameters<typeof thinkMs>[0]>) => {
      let sum = 0;
      for (let i = 0; i < 3000; i++) sum += thinkMs({ ...base, ply: 30, ...x }, rng);
      return sum / 3000;
    };
    const bullet = avg({ clockMs: 60_000, incrementMs: 1000 });
    const rapid = avg({ clockMs: 600_000, incrementMs: 5000 });
    expect(rapid).toBeGreaterThan(bullet * 3);
    expect(avg({ clockMs: 600_000, incrementMs: 5000, behavior: "slow" })).toBeGreaterThan(rapid * 1.5);
  });

  it("resigns only clearly lost games, late, and later the weaker it is; a rage-quitter sooner (Eric, Nov 25: not so fast)", () => {
    const count = (edge: number, moves: number, behavior: "normal" | "rageQuit", rating: number) => {
      let n = 0;
      for (let i = 0; i < 2000; i++) if (shouldResign(edge, moves, behavior, rating, rng)) n++;
      return n;
    };
    // Never: a small deficit, or early in the game.
    expect(count(-2, 40, "normal", 1800)).toBe(0);
    expect(count(-9, 12, "normal", 1800)).toBe(0);
    expect(count(-9, 19, "normal", 1800)).toBe(0);
    // A 1000 plays on down a rook and more; down a queen and a rook late, now and then.
    expect(count(-12, 40, "normal", 1000)).toBe(0);
    expect(count(-15, 29, "normal", 1000)).toBe(0);
    expect(count(-15, 30, "normal", 1000)).toBeGreaterThan(0);
    // A 1400: down 10 from move 25. A 1800: down 7 from move 20.
    expect(count(-9, 30, "normal", 1400)).toBe(0);
    expect(count(-10, 25, "normal", 1400)).toBeGreaterThan(0);
    expect(count(-7, 20, "normal", 1800)).toBeGreaterThan(0);
    // The weaker the resident, the rarer at the same spot.
    expect(count(-15, 40, "normal", 1000)).toBeLessThan(count(-15, 40, "normal", 1800));
    // A rage-quitter: down 6 from move 12.
    expect(count(-6, 11, "rageQuit", 1000)).toBe(0);
    expect(count(-6, 12, "rageQuit", 1000)).toBeGreaterThan(0);
  });

  it("votes for its favorite time control most of the time", () => {
    const p = profiles.find((x) => x.zone === "rapid")!;
    let same = 0;
    for (let i = 0; i < 1000; i++) if (chooseZone(p, rng) === "rapid") same++;
    expect(same).toBeGreaterThan(800);
  });

  it("acts out its behavior: only AFK residents skip moves, only leavers walk away", () => {
    const tally = { noShow: 0, stall: 0, leave: 0, drop: 0 };
    for (const b of ["normal", "slow", "chatty", "rageQuit"] as const) {
      for (let i = 0; i < 500; i++) {
        const g = gamePlan(b, rng, RESIDENTS, pace);
        expect(g.noShow || g.stallAfter !== null || g.leaveAfter !== null).toBe(false);
        if (g.dropAfter !== null) tally.drop++;
      }
    }
    for (let i = 0; i < 2000; i++) {
      const afk = gamePlan("afk", rng, RESIDENTS, pace);
      if (afk.noShow) tally.noShow++;
      if (afk.stallAfter !== null) tally.stall++;
      if (gamePlan("leaver", rng, RESIDENTS, pace).leaveAfter !== null) tally.leave++;
    }
    expect(tally.noShow / 2000).toBeGreaterThan(0.04);
    expect(tally.noShow / 2000).toBeLessThan(0.13);
    expect(tally.stall).toBeGreaterThan(0);
    expect(tally.leave / 2000).toBeGreaterThan(0.06);
    expect(tally.leave / 2000).toBeLessThan(0.14);
    expect(tally.drop / 2000).toBeGreaterThan(0.005);
    expect(tally.drop / 2000).toBeLessThan(0.04);
  });
});

describe("the program on the host (lifecycle.ts)", () => {
  const OLD = "aaaaaaaaaaaa";
  const OWN = "bbbbbbbbbbbb";
  const NEXT = "cccccccccccc";

  it("exit codes start.sh acts on: 75 a new version (start over), 78 Access refused (end the container)", () => {
    expect([NEW_VERSION_EXIT, ACCESS_REFUSED_EXIT]).toEqual([75, 78]);
  });

  it("a new version live: drain; the same one, or no answer: nothing", () => {
    expect(versionCall(OLD, null, NEXT)).toEqual({ start: OLD, drainTo: NEXT });
    expect(versionCall(OLD, null, OLD)).toEqual({ start: OLD, drainTo: null });
    expect(versionCall(OLD, OWN, null)).toEqual({ start: OLD, drainTo: null });
    // (Off the host, no version read yet: the first one read is the start.)
    expect(versionCall(null, null, OLD)).toEqual({ start: OLD, drainTo: null });
  });

  it("its own commit going live (main was ahead of the live version at its start): no drain, and that's its start now (the review's m1)", () => {
    expect(versionCall(OLD, OWN, OWN)).toEqual({ start: OWN, drainTo: null });
    expect(versionCall(OWN, OWN, NEXT)).toEqual({ start: OWN, drainTo: NEXT });
  });

  it("the start version: the live one, or its own commit when that first read fails", () => {
    expect(firstVersion(OLD, OWN)).toBe(OLD);
    expect(firstVersion(null, OWN)).toBe(OWN);
    expect(firstVersion(null, null)).toBeNull();
  });

  it("the drain ends once no resident is busy, or when drainMinutes are up", () => {
    const since = 1_000_000;
    expect(drainOver(since, since + 1000, false, 20)).toBe("finished");
    expect(drainOver(since, since + 19 * 60_000, true, 20)).toBeNull();
    expect(drainOver(since, since + 20 * 60_000, true, 20)).toBe("time up");
  });

  it("another program: a beat within 2 x beatSeconds that didn't say it stopped (two would sign each other's residents out: M3)", () => {
    const now = 10_000_000;
    const beat = (ago: number, extra: object = {}) => ({ at: now - ago, by: "access:test", beat: { instance: "1a2b3c4d", ...extra } });
    expect(otherProgram(beat(30_000), now, 60)).toBe("instance 1a2b3c4d (by access:test) sent a heartbeat 30 s ago");
    expect(otherProgram(beat(119_000), now, 60)).not.toBeNull();
    expect(otherProgram(beat(120_000), now, 60)).toBeNull();
    // (A clean stop's last beat says so: the host's restart after a deploy starts at once.)
    expect(otherProgram(beat(5_000, { stopped: true }), now, 60)).toBeNull();
    expect(otherProgram(beat(5_000, { stopped: false }), now, 60)).not.toBeNull();
    // (A beat from before instance ids: still another program.)
    expect(otherProgram({ at: now - 5_000, by: "access:residents", beat: {} }, now, 60)).toMatch(/^instance unknown \(by access:residents\)/);
    expect(otherProgram(null, now, 60)).toBeNull();
  });

  it("Maia's process gets no secret (the residents' token), and the rest of the environment", () => {
    const env = maiaEnv({ PATH: "/usr/bin", HOME: "/home/node", CF_ACCESS_CLIENT_ID: "id.access", CF_ACCESS_CLIENT_SECRET: "not-real", CF_ACCESS_CLIENT_SECRET2: "x", CLOUDFLARE_API_TOKEN: "y" });
    expect(env).toEqual({ PATH: "/usr/bin", HOME: "/home/node", CF_ACCESS_CLIENT_ID: "id.access" });
  });
});

describe("the program, started with RESIDENTS_PLAY 0", () => {
  /** Runs it as the host does against a stand-in server whose heartbeat answers `play`: every request, and its exit code. `stop`: SIGTERM once all three check lists were asked for. */
  async function run(beatSays: boolean, stop: boolean, play = false, slowBeat = false) {
    const asked: string[] = [];
    const beats: Record<string, unknown>[] = [];
    let sent = 0;
    const server = createServer((req, res) => {
      const path = req.url!.split("?")[0]!;
      asked.push(`${req.method} ${path}`);
      let body = "";
      req.on("data", (b: Buffer) => (body += b.toString()));
      req.on("end", () => {
        const at = path.replace("/api/admin/residents", "");
        // (`slowBeat`: SIGTERM comes while the second beat is on its way, and it lands a second later.)
        if (at === "/beat" && slowBeat && ++sent === 2) {
          child.kill("SIGTERM");
          return void setTimeout(land, 1000);
        }
        land();
      });
      const land = () => {
        const at = path.replace("/api/admin/residents", "");
        if (at === "/beat") beats.push(JSON.parse(body) as Record<string, unknown>);
        const answer = at === "" ? { paused: false, play, beat: null } : at === "/beat" ? { ok: true, at: 1, play: beatSays } : at === "/version.json" ? { version: "aaaaaaaaaaaa" } : { games: [], sides: [], jobs: [] };
        // (A server from before the roster: not one of its routes.)
        if (at === "/roster") res.statusCode = 404;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(answer));
        // (Once: a second SIGTERM makes the program exit at once, with 1.)
        if (stop && !child.killed && ["/judge", "/human", "/replay"].every((p) => asked.includes(`GET /api/admin/residents${p}`))) child.kill("SIGTERM");
      };
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const root = fileURLToPath(new URL("../../../", import.meta.url));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const child = spawn(process.execPath, ["--import", "tsx", "scripts/residents/run.ts", "--base", base, "--follow-deploys"], {
      cwd: root,
      env: { PATH: process.env.PATH, HOME: process.env.HOME, E2E_SQL_KEY: "not-real", RESIDENTS_COMMIT: "a".repeat(40) },
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    child.stdout.on("data", (b: Buffer) => (out += b.toString()));
    child.stderr.on("data", (b: Buffer) => (out += b.toString()));
    const limit = setTimeout(() => child.kill("SIGKILL"), 40_000);
    const code = await new Promise<number | null>((r) => child.on("close", r));
    clearTimeout(limit);
    server.close();
    return { asked, beats, code, out };
  }

  it("asks for every check, makes and signs in nobody, and its heartbeats say so; SIGTERM ends it cleanly", async () => {
    const { asked, beats, code, out } = await run(false, true);
    expect(code, out).toBe(0);
    expect(out).toContain("only checking games (RESIDENTS_PLAY is 0 on the server): no resident signs in");
    expect(asked).toEqual(expect.arrayContaining(["GET /api/admin/residents/judge", "GET /api/admin/residents/human", "GET /api/admin/residents/replay"]));
    // (Nothing but the residents' admin routes and the live version: no account made or signed in, no queue, no game.)
    for (const a of asked) expect(a).toMatch(/^(GET \/version\.json|GET \/api\/admin\/residents(\/(judge|human|deep|replay))?|POST \/api\/admin\/residents\/beat)$/);
    for (const b of beats) expect(b).toMatchObject({ play: false, accounts: 0, signedIn: 0, targetOnline: 0, online: 0, maia: null });
    expect(beats.map((b) => b.stopped)).toEqual([...beats.slice(1).map(() => false), true]);
  }, 60_000);

  it("stopped while a heartbeat is on its way: the last one waits for it, so the server's newest word is that it stopped", async () => {
    const { beats, code, out } = await run(false, false, false, true);
    expect(code, out).toBe(0);
    expect(beats.map((b) => b.stopped)).toEqual([false, false, true]);
  }, 60_000);

  it("the heartbeat's answer says residents play again: it ends as for a new version (75), so the host starts it over", async () => {
    const { asked, beats, code, out } = await run(true, false);
    expect(code, out).toBe(75);
    expect(out).toContain("stopping (residents play again (RESIDENTS_PLAY))");
    expect(beats.at(-1)).toMatchObject({ play: false, stopped: true });
    expect(asked).not.toContain("POST /api/admin/residents");
  }, 60_000);

  it("residents play but their roster doesn't come: every check is still asked for, and nobody is made or signed in", async () => {
    const { asked, code, out } = await run(true, true, true);
    expect(code, out).toBe(0);
    expect(out).toContain("no residents until their roster comes: only checking games meanwhile");
    expect(asked).toEqual(expect.arrayContaining(["POST /api/admin/residents/roster", "GET /api/admin/residents/judge", "GET /api/admin/residents/human", "GET /api/admin/residents/replay"]));
    expect(asked).not.toContain("POST /api/admin/residents");
  }, 60_000);
});
