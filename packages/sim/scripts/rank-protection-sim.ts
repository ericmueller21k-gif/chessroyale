/**
 * Rank Protection's new accounts (Eric, Dec 2; RANKED_1V1.newAccounts; docs/decisions/2026-12-02-rank-protection.md): what pairing new
 * accounts with new accounts first, and an established player's loss to a new account costing part of its rank points, do to ranked
 * 1 v 1. Queue entries come at a steady rate (busy, middling and quiet), each a game of about 8 minutes, through core's own pairUp and
 * rankedGame. Returning players are established (10 games or more). New accounts arrive as one session each: their first 10 games back
 * to back, so they make NEW_SHARE of all entries. They are honest newcomers, smurfs (strong players on a fresh account) and fresh cheaters
 * (engine strength, banned by a person after 15 games: what Rank Protection then gives back is counted, placement games included). Each
 * rate runs with the rules off (everyone paired alike, every loss at full cost) and on. Writes reports/rank-protection.md.
 *
 *   npx tsx packages/sim/scripts/rank-protection-sim.ts [hours=8]   (on GitHub's runners: .github/workflows/batch.yml, docs/areas/ops.md)
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RANKED_1V1, RANK_PROTECTION, expectedScore, mulberry32, pairUp, placementBack as placementBackOf, rankedGame, ratingNow, type RankedRecord } from "@chessroyale/core";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const HOURS = Number(process.argv[2] ?? 8);
const ESTABLISHED = 3000;
const GAME_S = 480;
const GIVE_UP_S = 90;
const BAN_AFTER = 15;
const N = RANKED_1V1.newAccounts;
/** New accounts' share of all queue entries (each new account plays its first N.games as one session), and their kinds' shares. */
const NEW_SHARE = 0.08;
const MIX = { newcomer: 0.75, smurf: 0.1875, cheater: 0.0625 };
/** Seconds between a session's games (the result screen, then PLAY again). */
const BETWEEN_S = 15;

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
  const spawn = (kind: Kind): Player => {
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
  // Honest newcomers' first N.games: their games, against smurfs and fresh cheaters, the rank points lost to each, placement games lost to each.
  const fresh: { games: number; vs: Record<Kind, number>; lost: Record<Kind, number>; placementLost: Record<Kind, number> } = {
    games: 0,
    vs: { established: 0, newcomer: 0, smurf: 0, cheater: 0 },
    lost: { established: 0, newcomer: 0, smurf: 0, cheater: 0 },
    placementLost: { established: 0, newcomer: 0, smurf: 0, cheater: 0 },
  };
  let pointsBack = 0;
  let placementBack = 0;
  let rpMoved = 0;
  let queue: { id: string; uid: string; rating: number; rd: number; at: number; games?: number; p: Player }[] = [];
  const isNew = (p: Player) => p.rec.games < N.games;
  const queued = new Set<Player>();
  const session = new Set<Player>();
  const join = (p: Player, now: number, t: number) => {
    const { rating, rd } = ratingNow(p.rec, now, s);
    queue.push({ id: `${p.id}@${t}`, uid: p.id, rating, rd, at: now, ...(on ? { games: p.rec.games } : {}), p });
    queued.add(p);
    seats[isNew(p) ? "new" : "established"]++;
  };
  const poisson = (mean: number) => {
    let k = 0;
    for (let x = rng(); x > Math.exp(-mean) && k < 20; x *= rng()) k++;
    return k;
  };
  const T = HOURS * 3600;
  for (let t = 0; t < T; t++) {
    const now = t * 1000;
    // Returning players: established, not busy, not in line.
    for (let i = poisson(rate * (1 - NEW_SHARE)); i > 0; i--)
      for (let tries = 0; tries < 20; tries++) {
        const c = players[Math.floor(rng() * players.length)]!;
        if (!c.banned && !isNew(c) && c.busyUntil <= now && !queued.has(c) && !session.has(c)) {
          join(c, now, t);
          break;
        }
      }
    // New accounts: each one's first N.games as a session.
    for (let i = poisson((rate * NEW_SHARE) / N.games); i > 0; i--) {
      const r = rng();
      session.add(spawn(r < MIX.cheater ? "cheater" : r < MIX.cheater + MIX.smurf ? "smurf" : "newcomer"));
    }
    for (const p of session) {
      if (p.banned || !isNew(p)) session.delete(p);
      else if (!queued.has(p) && p.busyUntil + BETWEEN_S * 1000 <= now) join(p, now, t);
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
      ] as const) {
        if (!isNew(me)) {
          estGames++;
          if (isNew(opp)) estVsNew++;
        }
        if (me.kind === "newcomer" && isNew(me)) {
          fresh.games++;
          fresh.vs[opp.kind]++;
        }
      }
      const score = play(a.truth, b.truth);
      const ga = rankedGame(a.rec, b.rec, score, now, s);
      const gb = rankedGame(b.rec, a.rec, 1 - score, now, s);
      for (const [me, opp, g, sc] of [
        [a, b, ga, score],
        [b, a, gb, 1 - score],
      ] as const) {
        const pts = g.change.points;
        if (pts !== null) rpMoved += Math.abs(pts);
        // (Only to an account still new: a newcomer or smurf past its first N.games returns as an established player.)
        if (pts !== null && pts < 0 && me.kind === "established" && isNew(opp)) lostTo[opp.kind] += -pts;
        if (me.kind === "newcomer" && isNew(me)) {
          if (pts !== null && pts < 0) fresh.lost[opp.kind] += -pts;
          if (pts === null && sc === 0) fresh.placementLost[opp.kind]++;
        }
        if (opp.kind === "cheater" && me.kind !== "cheater") {
          if (pts !== null && pts < 0) pointsBack += -pts;
          // (A placement game lost: core placementBack of the game's odds from both records before it, as the server's `pre`.)
          if (pts === null && sc === 0) placementBack += placementBackOf(expectedScore({ rating: me.rec.rating, rd: me.rec.rd }, { rating: opp.rec.rating, rd: opp.rec.rd }));
        }
      }
      a.rec = ga.next;
      b.rec = gb.next;
      a.busyUntil = b.busyUntil = now + GAME_S * 1000;
      for (const c of [a, b]) if (c.kind === "cheater" && c.rec.games >= BAN_AFTER) c.banned = true;
    }
    queue = queue.filter((e) => {
      if (gone.has(e.id)) {
        queued.delete(e.p);
        return false;
      }
      if (now - e.at >= GIVE_UP_S * 1000) {
        gaveUp[isNew(e.p) ? "new" : "established"]++;
        queued.delete(e.p);
        // (A session's player tries again after a moment.)
        e.p.busyUntil = now;
        return false;
      }
      return true;
    });
  }
  const cheaters = players.filter((p) => p.kind === "cheater").length;
  return { waits, gaveUp, seats, estGames, estVsNew, lostTo, fresh, pointsBack, placementBack, rpMoved, cheaters };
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
  `Generated by \`packages/sim/scripts/rank-protection-sim.ts\` (seeded; \`npx tsx packages/sim/scripts/rank-protection-sim.ts ${HOURS}\`, run on GitHub's runners through \`.github/workflows/batch.yml\`) through core's own \`pairUp\` and \`rankedGame\`. ${ESTABLISHED.toLocaleString("en-US")} established players (true strength from a normal curve, mean 1500, spread 350, each placed near it) come back to the queue one game at a time. New accounts make ${NEW_SHARE * 100}% of queue entries: each plays its first ${N.games} games as one session (${BETWEEN_S} s between games, searching again after giving up), ${MIX.newcomer * 100}% of them honest newcomers (mean 1350), ${MIX.smurf * 100}% smurfs (about 2100) and ${MIX.cheater * 100}% fresh cheaters (engine strength, banned by a person after ${BAN_AFTER} games). A game takes ${GAME_S / 60} minutes; a search gives up at ${GIVE_UP_S} s. ${HOURS} hours a run.`,
  "",
  `**The rules (on):** a new account has fewer than ${N.games} rated games. Two new accounts meet within the usual range plus ${N.widen}; a new account and an established player meet only when neither has their own kind in range and the longer wait is ${N.crossAfterMs / 1000} s or more. An established player's loss to a new account costs ${N.lossShare * 100}% of its rank points. **Off:** pairing by rating alone and full losses.`,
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
lines.push(
  "",
  "## Honest newcomers' first games",
  "",
  `What new-meets-new costs honest newcomers in their first ${N.games} games: the share of those games against smurfs and fresh cheaters, the rank points lost to each per 1,000 of their games (after placements), and the placement games lost to each per 1,000 (a placement loss lowers the placed rank; Rank Protection gives back up to ${RANK_PROTECTION.placementLoss} for one lost to a banned player, by the game's odds). The share of all entries that were new accounts' shows the mix holds.`,
  "",
);
lines.push("| Queue | Rules | New accounts' share of entries | Their games vs smurfs | vs fresh cheaters | RP lost to smurfs | to cheaters | Placements lost to smurfs | to cheaters |");
lines.push("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
for (const r of results)
  for (const [label, x] of [
    ["off", r.off],
    ["on", r.on],
  ] as const) {
    const g = Math.max(1, x.fresh.games);
    const per = (v: number) => f0((1000 * v) / g);
    lines.push(
      `| ${r.name} | ${label} | ${f1((100 * x.seats.new) / Math.max(1, x.seats.new + x.seats.established))}% | ${f1((100 * x.fresh.vs.smurf) / g)}% | ${f1((100 * x.fresh.vs.cheater) / g)}% | ${per(x.fresh.lost.smurf)} | ${per(x.fresh.lost.cheater)} | ${per(x.fresh.placementLost.smurf)} | ${per(x.fresh.placementLost.cheater)} |`,
    );
  }
lines.push("", "## Points back after the cheaters' bans", "", `The rank points everyone lost to the fresh cheaters, and for each placement game lost to one up to ${RANK_PROTECTION.placementLoss} by the game's odds (2 × ${RANK_PROTECTION.placementLoss} × the loser's expected score), which Rank Protection gives back once a person bans them, beside all the rank points the games moved (gains and losses).`, "");
lines.push("| Queue | Rules | Cheaters | Points given back | of them for placements | Per cheater | Share of all rank points moved |");
lines.push("| --- | --- | --- | --- | --- | --- | --- |");
for (const r of results)
  for (const [label, x] of [
    ["off", r.off],
    ["on", r.on],
  ] as const) {
    const back = x.pointsBack + x.placementBack;
    lines.push(`| ${r.name} | ${label} | ${x.cheaters} | ${f0(back)} | ${f0(x.placementBack)} | ${f0(back / Math.max(1, x.cheaters))} | ${f1((100 * back) / Math.max(1, x.rpMoved))}% |`);
  }
lines.push("");
writeFileSync(`${root}reports/rank-protection.md`, lines.join("\n"));
console.log(lines.join("\n"));
