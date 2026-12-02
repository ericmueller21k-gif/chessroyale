/**
 * Rank Protection's new accounts (Eric, Dec 2; RANKED_1V1.newAccounts; docs/decisions/2026-12-02-rank-protection.md): what pairing new
 * accounts with new accounts first, and a loss to a new account costing part of its rank points, do to ranked 1 v 1. Players come to
 * the queue one at a time (a steady stream at a busy, a middling and a quiet rate) and play a game of about 8 minutes, through core's
 * own pairUp and rankedGame. Some arrivals are brand-new accounts: honest newcomers, smurfs (strong players on a fresh account) and
 * fresh cheaters (engine strength, banned by a person after 15 games: what Rank Protection then gives back is counted). Each rate runs
 * with the rules off (everyone paired alike, every loss at full cost) and on. Writes reports/rank-protection.md.
 *
 *   npx tsx packages/sim/scripts/rank-protection-sim.ts [hours=8]
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RANKED_1V1, expectedScore, mulberry32, pairUp, rankedGame, ratingNow, type RankedRecord } from "@chessroyale/core";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const HOURS = Number(process.argv[2] ?? 8);
const ESTABLISHED = 3000;
const GAME_S = 480;
const GIVE_UP_S = 90;
const BAN_AFTER = 15;
const N = RANKED_1V1.newAccounts;
/** Of every 100 arrivals: brand-new honest players, smurfs, fresh cheaters (the rest: players who've played before). */
const MIX = { newcomer: 6, smurf: 1.5, cheater: 0.5 };

type Kind = "established" | "newcomer" | "smurf" | "cheater";
interface Player {
  id: string;
  kind: Kind;
  truth: number;
  rec: RankedRecord;
  busyUntil: number;
  banned: boolean;
}

function run(rate: number, on: boolean, seed: number) {
  const rng = mulberry32(seed);
  const gauss = () => {
    let u = 0;
    while (u === 0) u = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
  };
  const s = on ? RANKED_1V1 : { ...RANKED_1V1, newAccounts: { ...N, lossShare: 1 } };
  const players: Player[] = [];
  const ladderAt = (r: number) => Math.max(0, Math.round((r - RANKED_1V1.baseRating) / RANKED_1V1.ratingPerPoint));
  for (let i = 0; i < ESTABLISHED; i++) {
    const truth = Math.max(600, Math.min(2800, 1500 + 350 * gauss()));
    const rating = truth + 60 * gauss();
    players.push({ id: `e${i}`, kind: "established", truth, busyUntil: 0, banned: false, rec: { rating, rd: 60, games: 40 + Math.floor(rng() * 200), wins: 0, losses: 0, draws: 0, ladder: ladderAt(rating), lastAt: 0 } });
  }
  const fresh = (kind: Kind): Player => {
    const truth = kind === "newcomer" ? Math.max(600, Math.min(2600, 1350 + 350 * gauss())) : kind === "smurf" ? 2100 + 200 * gauss() : 2900;
    const p: Player = { id: `n${players.length}`, kind, truth, busyUntil: 0, banned: false, rec: { rating: 1500, rd: 350, games: 0, wins: 0, losses: 0, draws: 0, ladder: null, lastAt: null } };
    players.push(p);
    return p;
  };
  const play = (a: number, b: number) => {
    const e = expectedScore({ rating: a, rd: 0 }, { rating: b, rd: 0 });
    const draw = 0.08 * 4 * e * (1 - e);
    const r = rng();
    return r < e - draw / 2 ? 1 : r < e + draw / 2 ? 0.5 : 0;
  };
  const waits: Record<"established" | "new", number[]> = { established: [], new: [] };
  const gaveUp: Record<"established" | "new", number> = { established: 0, new: 0 };
  const seats: Record<"established" | "new", number> = { established: 0, new: 0 };
  let estGames = 0;
  let estVsNew = 0;
  const lostTo: Record<Kind, number> = { established: 0, newcomer: 0, smurf: 0, cheater: 0 };
  let pointsBack = 0;
  let rpMoved = 0;
  let queue: { id: string; uid: string; rating: number; rd: number; at: number; games?: number; p: Player }[] = [];
  const isNew = (p: Player) => p.rec.games < N.games;
  const T = HOURS * 3600;
  for (let t = 0; t < T; t++) {
    const now = t * 1000;
    // Arrivals: a Poisson stream at `rate` a second.
    let k = 0;
    for (let x = rng(); x > Math.exp(-rate) && k < 20; x *= rng()) k++;
    for (let i = 0; i < k; i++) {
      const r = rng() * 100;
      let p: Player | undefined;
      if (r < MIX.cheater) p = fresh("cheater");
      else if (r < MIX.cheater + MIX.smurf) p = fresh("smurf");
      else if (r < MIX.cheater + MIX.smurf + MIX.newcomer) p = fresh("newcomer");
      else
        for (let tries = 0; tries < 20 && !p; tries++) {
          const c = players[Math.floor(rng() * players.length)]!;
          if (!c.banned && c.busyUntil <= now && !queue.some((q) => q.p === c)) p = c;
        }
      if (!p) continue;
      const { rating, rd } = ratingNow(p.rec, now, s);
      queue.push({ id: `${p.id}@${t}`, uid: p.id, rating, rd, at: now, ...(on ? { games: p.rec.games } : {}), p });
      seats[isNew(p) ? "new" : "established"]++;
    }
    const gone = new Set<string>();
    for (const [x, y] of pairUp(queue, now, s)) {
      gone.add(x.id);
      gone.add(y.id);
      for (const e of [x, y]) waits[isNew(e.p) ? "new" : "established"].push((now - e.at) / 1000);
      const [a, b] = [x.p, y.p];
      for (const [me, opp] of [
        [a, b],
        [b, a],
      ] as const)
        if (!isNew(me)) {
          estGames++;
          if (isNew(opp)) estVsNew++;
        }
      const score = play(a.truth, b.truth);
      const ga = rankedGame(a.rec, b.rec, score, now, s);
      const gb = rankedGame(b.rec, a.rec, 1 - score, now, s);
      for (const [me, opp, g] of [
        [a, b, ga],
        [b, a, gb],
      ] as const) {
        const pts = g.change.points;
        if (pts !== null) rpMoved += Math.abs(pts);
        if (pts !== null && pts < 0 && me.kind === "established") lostTo[opp.kind] += -pts;
        if (pts !== null && pts < 0 && opp.kind === "cheater" && me.kind !== "cheater") pointsBack += -pts;
      }
      a.rec = ga.next;
      b.rec = gb.next;
      a.busyUntil = b.busyUntil = now + GAME_S * 1000;
      for (const c of [a, b]) if (c.kind === "cheater" && c.rec.games >= BAN_AFTER) c.banned = true;
    }
    queue = queue.filter((e) => {
      if (gone.has(e.id)) return false;
      if (now - e.at >= GIVE_UP_S * 1000) {
        gaveUp[isNew(e.p) ? "new" : "established"]++;
        return false;
      }
      return true;
    });
  }
  const cheaters = players.filter((p) => p.kind === "cheater").length;
  return { waits, gaveUp, seats, estGames, estVsNew, lostTo, pointsBack, rpMoved, cheaters };
}

const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]! : NaN);
const pct = (xs: number[], p: number) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.floor(xs.length * p))]! : NaN);
const f0 = (x: number) => (Number.isFinite(x) ? Math.round(x).toLocaleString("en-US") : "–");
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "–");

const RATES: [string, number][] = [
  ["Busy (1 a second)", 1],
  ["Middling (1 every 5 s)", 0.2],
  ["Quiet (1 every 20 s)", 0.05],
];
const lines: string[] = [
  "# Rank Protection: new accounts in ranked 1 v 1",
  "",
  `Generated by \`packages/sim/scripts/rank-protection-sim.ts\` (seeded; \`npx tsx packages/sim/scripts/rank-protection-sim.ts ${HOURS}\`) through core's own \`pairUp\` and \`rankedGame\`. ${ESTABLISHED.toLocaleString("en-US")} established players (true strength from a normal curve, mean 1500, spread 350, each placed near it) and new accounts arriving as ${MIX.newcomer}% of queue entries (honest newcomers, mean 1350), ${MIX.smurf}% (smurfs, about 2100) and ${MIX.cheater}% (fresh cheaters, engine strength, banned by a person after ${BAN_AFTER} games). A game takes ${GAME_S / 60} minutes; a search gives up at ${GIVE_UP_S} s. ${HOURS} hours a run.`,
  "",
  `**The rules (on):** a new account has fewer than ${N.games} rated games. Two new accounts meet within the usual range plus ${N.widen}; a new account and an established player meet only when neither has their own kind in range and the longer wait is ${N.crossAfterMs / 1000} s or more. A loss to a new account costs ${N.lossShare * 100}% of its rank points. **Off:** today's pairing and full losses.`,
  "",
];
const results = RATES.map(([name, rate]) => ({ name, off: run(rate, false, 1202), on: run(rate, true, 1202) }));
lines.push("## Waits", "", "Seconds from joining the queue to being paired, and how many gave up at 90 s.", "");
lines.push("| Queue | Rules | Established: median | 90th percentile | gave up | New accounts: median | 90th percentile | gave up |");
lines.push("| --- | --- | --- | --- | --- | --- | --- | --- |");
for (const r of results)
  for (const [label, x] of [
    ["off", r.off],
    ["on", r.on],
  ] as const)
    lines.push(
      `| ${r.name} | ${label} | ${f0(median(x.waits.established))} s | ${f0(pct(x.waits.established, 0.9))} s | ${f1((100 * x.gaveUp.established) / Math.max(1, x.seats.established))}% | ${f0(median(x.waits.new))} s | ${f0(pct(x.waits.new, 0.9))} s | ${f1((100 * x.gaveUp.new) / Math.max(1, x.seats.new))}% |`,
    );
lines.push("", "## Who established players meet, and what they lose", "", "Share of established players' games against a new account, and the rank points established players lost to each kind of new account, per 1,000 of their games.", "");
lines.push("| Queue | Rules | Games vs new accounts | Lost to smurfs | Lost to fresh cheaters | Lost to honest newcomers |");
lines.push("| --- | --- | --- | --- | --- | --- |");
for (const r of results)
  for (const [label, x] of [
    ["off", r.off],
    ["on", r.on],
  ] as const) {
    const per = (v: number) => f0((1000 * v) / Math.max(1, x.estGames));
    lines.push(`| ${r.name} | ${label} | ${f1((100 * x.estVsNew) / Math.max(1, x.estGames))}% | ${per(x.lostTo.smurf)} | ${per(x.lostTo.cheater)} | ${per(x.lostTo.newcomer)} |`);
  }
lines.push("", "## Points back after the cheaters' bans", "", "The rank points everyone lost to the fresh cheaters, which Rank Protection gives back once a person bans them, beside all the rank points the games moved (gains and losses).", "");
lines.push("| Queue | Rules | Cheaters | Points given back | Per cheater | Share of all rank points moved |");
lines.push("| --- | --- | --- | --- | --- | --- |");
for (const r of results)
  for (const [label, x] of [
    ["off", r.off],
    ["on", r.on],
  ] as const)
    lines.push(`| ${r.name} | ${label} | ${x.cheaters} | ${f0(x.pointsBack)} | ${f0(x.pointsBack / Math.max(1, x.cheaters))} | ${f1((100 * x.pointsBack) / Math.max(1, x.rpMoved))}% |`);
lines.push("");
writeFileSync(`${root}reports/rank-protection.md`, lines.join("\n"));
console.log(lines.join("\n"));
