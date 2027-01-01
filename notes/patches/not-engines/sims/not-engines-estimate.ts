/**
 * What unfair play without an engine gains under today's rules (notes/anticheat/not-engines.md on claude/director-notes), through core's own
 * rank math: a ring of accounts that let one of them win, in ranked 1 v 1, 50 v 50 and Squads; and how fast a strong player's second account
 * finds its level. Seeded, no engine. Run: npx tsx packages/sim/scripts/not-engines-estimate.ts
 */
import { MODE_RANKS, RANKED_1V1, crowdRankOf, crowdRanks, isNewAccount, newModeRecord, newRankedRecord, pairUnranked, rankView, rankedGame, squadsRanks, type CrowdEntrant, type ModeRecord, type RankedRecord, type SquadEntrant } from "../../core/src/index.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const duel = (rating: number, ladder: number): RankedRecord => ({ rating, rd: 60, games: 100, wins: 50, losses: 50, draws: 0, ladder, lastAt: 0 });
const mode = (rating: number, ladder: number): ModeRecord => ({ rating, rd: 60, games: 100, wins: 0, ladder, peak: ladder, lastAt: 0 });
const label = (l: number | null) => rankView({ games: 100, ladder: l }).label;

/** 1 v 1: `k` established accounts of the same strength each lose to one player as often as the pair's rules rate it, day after day. */
function duelRing(k: number, days: number): string {
  let a = duel(1500, 1225);
  const feeders = Array.from({ length: k }, () => duel(1500, 1225));
  const out: string[] = [];
  for (let d = 0; d < days; d++) {
    feeders.forEach((_, i) => {
      let gained = 0;
      for (let g = 0; !pairUnranked({ games: g, gained }); g++) {
        const now = d * DAY + (i * 4 + g) * 600_000 + 1000;
        const f = feeders[i]!;
        const won = rankedGame(a, f, 1, now, RANKED_1V1, { games: g, gained });
        feeders[i] = rankedGame(f, a, 0, now, RANKED_1V1, { games: g, gained: 0 }).next;
        gained += won.change.points ?? 0;
        a = won.next;
      }
    });
    if ([0, 6, 29].includes(d)) out.push(`day ${d + 1}: ${label(a.ladder)} (${a.ladder! - 1225 >= 0 ? "+" : ""}${a.ladder! - 1225}, hidden ${Math.round(a.rating)})`);
  }
  return out.join("; ");
}

const seat = (id: string, record: ModeRecord, place: number, party: string | null = null): CrowdEntrant => ({ id, record, party, place, perMoveAt: [{ after: null, perMove: place, moves: 20 } as CrowdEntrant["perMoveAt"][number]], left: false });

/** 50 v 50: a player and `k` accounts that always finish behind them are the only people in the match (a quiet hour), or among `others` honest ones. */
function crowdRing(k: number, others: number, matches: number): string {
  let recs = [mode(1500, 1225), ...Array.from({ length: k }, () => mode(1500, 1225))];
  const honest = Array.from({ length: others }, () => mode(1500, 1225));
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff), seed / 0x7fffffff);
  const out: string[] = [];
  for (let m = 0; m < matches; m++) {
    const now = 1000 + m * 20 * 60_000;
    // (Honest strength: a random place among the honest people; the ring's others last.)
    const mine = 1 + Math.floor(rnd() * (others + 1));
    const seats = [seat("a", recs[0]!, mine), ...honest.map((h, i) => seat(`h${i}`, { ...h, lastAt: now }, i + 1 < mine ? i + 1 : i + 2)), ...recs.slice(1).map((r, i) => seat(`f${i}`, r, others + 2 + i))];
    const done = crowdRanks(seats, now);
    recs = recs.map((r, i) => done.get(i ? `f${i - 1}` : "a")?.next ?? r);
    if ([9, 49, 99, 199, 399].includes(m)) out.push(`${m + 1}: ${label(recs[0]!.ladder)} (${recs[0]!.ladder! - 1225 >= 0 ? "+" : ""}${recs[0]!.ladder! - 1225}, hidden ${Math.round(recs[0]!.rating)})`);
  }
  return out.join("; ");
}

/** Squads: a full squad and one other squad with a person, which always finishes behind. */
function squadRing(matches: number): string {
  let recs = [0, 1, 2, 3].map(() => mode(1500, 1225));
  let f = mode(1500, 1225);
  const out: string[] = [];
  for (let m = 0; m < matches; m++) {
    const squads: SquadEntrant[] = [
      { id: "a", place: 1, people: recs.map((record, i) => ({ id: `a${i}`, record })) },
      { id: "f", place: 5, people: [{ id: "f0", record: f }] },
    ];
    const done = squadsRanks(squads, 1000 + m * 20 * 60_000);
    recs = recs.map((r, i) => done.get(`a${i}`)?.next ?? r);
    f = done.get("f0")?.next ?? f;
    if ([9, 49, 99, 199, 399].includes(m)) out.push(`${m + 1}: ${label(recs[0]!.ladder)} (${recs[0]!.ladder! - 1225 >= 0 ? "+" : ""}${recs[0]!.ladder! - 1225}, hidden ${Math.round(recs[0]!.rating)})`);
  }
  return out.join("; ");
}

/** A strong player's second account: games until its hidden rating is within 100 and 200 of their strength, meeting people at its own rating. */
function second(strength: number, runs = 2000): string {
  let seed = 11;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff), seed / 0x7fffffff);
  const at: Record<number, number[]> = { 100: [], 200: [] };
  const easy: number[] = [];
  for (let r = 0; r < runs; r++) {
    let a = newRankedRecord(null);
    const seen: Record<number, number> = {};
    let soft = 0;
    for (let g = 1; g <= 60; g++) {
      const opp = duel(a.rating, 1225);
      if (strength - opp.rating > 200) soft++;
      a = rankedGame(a, opp, rnd() < 1 / (1 + 10 ** ((opp.rating - strength) / 400)) ? 1 : 0, 1000 + g * 600_000).next;
      for (const t of [100, 200]) if (!seen[t] && strength - a.rating <= t) seen[t] = g;
    }
    for (const t of [100, 200]) at[t]!.push(seen[t] ?? 99);
    easy.push(soft);
  }
  const q = (xs: number[], p: number) => [...xs].sort((x, y) => x - y)[Math.floor(p * xs.length)];
  return `within 200 of it after ${q(at[200]!, 0.5)} games (9 in 10: ${q(at[200]!, 0.9)}), within 100 after ${q(at[100]!, 0.5)} (${q(at[100]!, 0.9)}); games against someone 200+ weaker: ${q(easy, 0.5)} (${q(easy, 0.9)})`;
}

console.log(`Start: ${label(1225)}, hidden 1500. New account: fewer than ${RANKED_1V1.newAccounts.games} games (${isNewAccount(9)}).`);
for (const k of [1, 2, 3, 5, 10]) console.log(`1 v 1, ${k} established account(s) losing to one, ${k * RANKED_1V1.pair.gamesPerDay} rated games a day | ${duelRing(k, 30)}`);
for (const [k, o] of [[1, 0], [3, 0], [7, 0], [1, 3], [3, 3], [3, 10], [7, 10], [7, 40]] as const) console.log(`50 v 50, ${k} helper(s) always behind, ${o} other people | after ${crowdRing(k, o, 400)}`);
console.log(`50 v 50, nobody helping, 3 other people | after ${crowdRing(0, 3, 400)}`);
console.log(`Squads, one squad always ahead of the only other squad with a person | after ${squadRing(400)}`);
for (const s of [1800, 2100, 2400]) console.log(`1 v 1, a ${s} on a new account | ${second(s)}`);
void crowdRankOf; void newModeRecord; void MODE_RANKS;

// ---- A limit for the same people in 50 v 50 (proposed): someone you netted `cap` rank points from in the last 24 hours (each match's points
// shared evenly over who it was measured against) isn't in your field until that passes. Ring and honest small player bases, with and without.
import { MODE_RANKS as MR, modeMatch, modeRankSettings, modeRatingNow, lastPlaceRule } from "../../core/src/index.ts";
interface P { rec: ModeRecord; skill: number; ring: number; got: { at: number; from: number; rp: number }[] }
function evenings(people: number, helpers: number, perDay: number, days: number, cap: number, seed0: number) {
  let seed = seed0;
  const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0), (seed + 0.5) / 4294967296);
  const norm = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  const m = MR.crowd;
  const s = modeRankSettings("crowd", m);
  const ps: P[] = Array.from({ length: people + helpers + (helpers ? 1 : 0) }, (_, i) => {
    const ring = helpers && i === 0 ? 1 : helpers && i <= helpers ? -1 : 0;
    const skill = ring ? 1500 : Math.max(800, Math.min(2400, 1500 + 350 * norm()));
    return { rec: mode(skill, Math.round((skill - 800) / (1600 / 2800))), skill, ring, got: [] };
  });
  const start = ps.map((p) => p.rec.ladder!);
  let seats = 0, dropped = 0, empty = 0;
  for (let d = 0; d < days; d++)
    for (let g = 0; g < perDay; g++) {
      const now = d * DAY + g * 15 * 60_000 + 1000;
      const scale = (400 * m.spread) / Math.LN10;
      const perf = ps.map((p) => (p.ring === -1 ? -1e9 + rnd() : p.skill - scale * Math.log(-Math.log(rnd()))));
      const place = perf.map((x) => 1 + perf.filter((y) => y > x).length);
      const last = lastPlaceRule(place.map((q) => ({ place: q, stayed: true })));
      const next = ps.map((me, i) => {
        const recent = me.got.filter((x) => x.at > now - DAY);
        me.got = recent;
        const net = new Map<number, number>();
        for (const x of recent) net.set(x.from, (net.get(x.from) ?? 0) + x.rp);
        const all = ps.map((_, j) => j).filter((j) => j !== i);
        const field = all.filter((j) => (net.get(j) ?? 0) < cap);
        if (me.ring === 0) { seats++; if (field.length < all.length) dropped++; if (!field.length) empty++; }
        const done = modeMatch(me.rec, field.map((j) => ({ rating: modeRatingNow(ps[j]!.rec, now, s), score: place[i]! < place[j]! ? 1 : 0 })), { first: place[i] === 1, last: last(place[i]!) }, now, "crowd", { m, s });
        if (!done) return me.rec;
        for (const j of field) me.got.push({ at: now, from: j, rp: (done.change.points ?? 0) / field.length });
        return done.next;
      });
      ps.forEach((p, i) => (p.rec = next[i]!));
    }
  return { gain: ps[0]!.rec.ladder! - start[0]!, seats, dropped, empty, off: ps.filter((p) => !p.ring).map((p) => Math.abs(p.rec.ladder! - Math.round((p.skill - 800) / (1600 / 2800)))) };
}
const med = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)] ?? NaN;
for (const cap of [Infinity, 80, 40, 20]) {
  for (const [h, o] of [[1, 0], [3, 0], [7, 0], [3, 3], [7, 10]] as const) {
    const g = Array.from({ length: 20 }, (_, r) => evenings(o, h, 40, 30, cap, 100 + r).gain);
    console.log(`cap ${cap} | ring: ${h} helper(s), ${o} others, 40 matches a day | median rank points gained in 30 days: ${med(g)}`);
  }
  for (const n of [2, 3, 5, 10, 30]) for (const perDay of [8, 24]) {
    const runs = Array.from({ length: 60 }, (_, r) => evenings(n, 0, perDay, 30, cap, 500 + r));
    const t = (f: (x: (typeof runs)[number]) => number) => runs.reduce((a, x) => a + f(x), 0);
    console.log(`cap ${cap} | honest: the same ${n} people, ${perDay} matches a day | someone left out in ${((100 * t((x) => x.dropped)) / t((x) => x.seats)).toFixed(1)}% of player-matches, unranked ${((100 * t((x) => x.empty)) / t((x) => x.seats)).toFixed(1)}%, median rank error ${med(runs.flatMap((x) => x.off))}`);
  }
}
