/**
 * The residents' spread, estimated (docs/decisions/2026-12-02-residents-spread.md): how long a pooled ranked 1 v 1 ticket waits for a
 * resident at a rating and how far off its rating is, with profiles of made-up seeds (RESIDENTS), the real gate (QueueGate's rules: `maxWaiting`, `gapSeconds`, `bands`) and
 * the real pairing (core pairUp with the server's poolMayMeet and residentTakes). A model, not the program: `targetOnline` residents,
 * each in turn at home (`homeMs`), in line, then in a game (its zone's usual length); their tickets carry their profile's rating,
 * settled (`minRd`). No people in line: at launch the line is mostly residents. Prints the middle gap, the median, 90th percentile and share past
 * `fewPlayersSeconds` (the queue's "Expanding the search") for each rating. Seconds to run: `npx tsx scripts/residents/spread-estimate.ts`.
 */
import { writeFileSync } from "node:fs";
import { RANKED_1V1, RESIDENTS, mulberry32, pairUp } from "@chessroyale/core";
import { lineBandOf, nextInLine, profilesFor } from "./profiles.ts";

// (The server's own rules, loaded at run time: this folder is type-checked with the sim's settings, which don't know the Worker's types.)
type Who = { pool: boolean; resident: boolean; at: number; more?: number };
const QUEUE: string = "../../packages/server/src/queue.ts";
const { poolMayMeet, residentMayJoin, residentTakes } = (await import(QUEUE)) as { poolMayMeet: (a: Who, b: Who) => boolean; residentMayJoin: (a: Who, b: Who, now: number) => boolean; residentTakes: (a: Who, b: Who) => boolean };
// (SPREAD='{"top":{…},"queue":{…},"online":N}' tries other numbers without editing settings.ts.)
const X = process.env.SPREAD ? JSON.parse(process.env.SPREAD) : null;
if (X) { const R = RESIDENTS as any; R.ratings = { ...R.ratings, top: { ...R.ratings.top, ...X.top } }; R.duel = { ...R.duel, queue: { ...R.duel.queue, ...X.queue } }; R.targetOnline = X.online ?? R.targetOnline; }
const q = RESIDENTS.duel.queue;
const profiles = profilesFor(Array.from({ length: RESIDENTS.accounts }, (_, i) => ({ name: `R${i}`, seed: `estimate-${i}` })), RESIDENTS.accounts);
const GAME_S: Record<string, [number, number]> = { bullet: [90, 200], blitz: [240, 600], rapid: [600, 1500] };
const rd = RANKED_1V1.rating.minRd;


interface R { id: string; rating: number; zone: string; state: "home" | "want" | "line" | "game"; until: number; at: number }

/** One trial: a pooled ticket at `rating` joins after the warm-up; its wait (s), or Infinity past `capS`, and the resident's rating less its own. */
function trial(rating: number, seed: number, capS = 300): { wait: number; gap: number; off: number } {
  const rng = mulberry32(seed);
  const online = [...profiles].sort(() => rng() - 0.5).slice(0, RESIDENTS.targetOnline);
  const rs: R[] = online.map((p) => ({ id: p.name, rating: p.rating, zone: p.zone, state: "home", until: rng() * 600, at: 0 }));
  let nextGate = 0;
  const warm = 1800;
  let pooled: { at: number } | null = null;
  const more = rng() * RESIDENTS.duel.joinSpreadMs;
  for (let t = 0; t < warm + capS; t++) {
    if (t === warm) pooled = { at: t };
    for (const r of rs) if ((r.state === "home" || r.state === "game") && t >= r.until) r.state = "want";
    // The gate (QueueGate.tick, once a second here).
    const inLine = rs.filter((r) => r.state === "line");
    const want = rs.filter((r) => r.state === "want");
    if (want.length && inLine.length < q.maxWaiting && t >= nextGate) {
      const pick = want[nextInLine(want.map((r) => lineBandOf(r.rating, q.bands)), inLine.map((r) => lineBandOf(r.rating, q.bands)), rng)]!;
      pick.state = "line";
      pick.at = t;
      const [a, b] = want.length - 1 > 2 ? [1, 4] : q.gapSeconds;
      nextGate = t + a + rng() * (b - a);
    }
    const entries = rs.filter((r) => r.state === "line").map((r) => ({ id: r.id, uid: r.id, rating: r.rating, rd, games: undefined, device: null, at: r.at * 1000, pool: false, resident: true }));
    if (pooled) entries.push({ id: "pooled", uid: "pooled", rating, rd, games: undefined, device: null, at: pooled.at * 1000, pool: true, resident: false });
    for (const [a, b] of pairUp(entries, t * 1000, RANKED_1V1, (a, b) => poolMayMeet(a, b) && residentMayJoin({ ...a, more }, { ...b, more }, t * 1000), residentTakes)) {
      if (a.id === "pooled" || b.id === "pooled") return { wait: t - warm, gap: Math.abs(a.rating - b.rating), off: (a.id === "pooled" ? b : a).rating - rating };
      for (const e of [a, b]) {
        const r = rs.find((x) => x.id === e.id)!;
        const [lo, hi] = GAME_S[r.zone]!;
        r.state = "game";
        r.until = t + lo + rng() * (hi - lo) + (RESIDENTS.duel.homeMs[0] + rng() * (RESIDENTS.duel.homeMs[1] - RESIDENTS.duel.homeMs[0])) / 1000;
      }
    }
  }
  return { wait: Infinity, gap: Infinity, off: NaN };
}

const trials = Number(process.argv[2] ?? 400);
console.log(`ratings: ${JSON.stringify(RESIDENTS.ratings)}; bands: ${JSON.stringify(q.bands)}; maxWaiting ${q.maxWaiting}; ${trials} trials each`);
const top = profiles.map((p) => p.rating).sort((a, b) => a - b);
console.log(`residents: min ${top[0]}, median ${top[top.length >> 1]}, max ${top[top.length - 1]}; at 2000+: ${top.filter((r) => r >= 2000).length}, 2300+: ${top.filter((r) => r >= 2300).length}, 2500+: ${top.filter((r) => r >= 2500).length}`);
// (OUT=<file>: each rating's residents met, as their rating less the player's: packages/sim/scripts/anticheat-real/way-out-gaps.ts.)
const met: Record<number, number[]> = {};
for (const rating of process.env.AT?.split(",").map(Number) ?? [1000, 1200, 1500, 2000, 2300, 2600, 2800]) {
  const got = Array.from({ length: trials }, (_, i) => trial(rating, i * 7919 + rating));
  met[rating] = got.map((g) => g.off).filter(Number.isFinite);
  const w = got.map((g) => g.wait).sort((a, b) => a - b);
  const gaps = got.map((g) => g.gap).sort((a, b) => a - b);
  const pct = (p: number) => { const v = w[Math.min(w.length - 1, Math.floor(p * w.length))]!; return v === Infinity ? "never (5 min)" : `${v} s`; };
  const past = w.filter((v) => v > RANKED_1V1.fewPlayersSeconds).length / w.length;
  console.log(`  pooled at ${rating}: middle gap ${gaps[gaps.length >> 1]}, median ${pct(0.5)}, 90th ${pct(0.9)}, past ${RANKED_1V1.fewPlayersSeconds} s ${Math.round(past * 100)}%`);
}
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(met));
