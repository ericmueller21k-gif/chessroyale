/**
 * The mode ranks (50 v 50 and Squads; docs/ideas/mode-ranks.md, section 5's PR 2) on synthetic players with a known true strength.
 * Every rank change goes through PR 1's own functions (core's mode-ranks.ts: crowdRanks, squadsRanks, squadFillBotSkill, modePoints,
 * squadShare; MODE_RANKS); only the matches themselves are modeled here, and Squads' bracket is the real one (drawBracket,
 * reportWinner, placements). Writes reports/mode-ranks.md.
 *
 *   npx tsx packages/sim/scripts/mode-ranks-sim.ts [out=reports/mode-ranks.md] [crowd.placeWeight=0.6 squads.shareSoften=100 ...]
 *     [wider.spread=2.5]
 *
 * The 50 v 50 model: each seat gives away `mu(truth) × X` points a move, X heavy-tailed with mean 1 (a blunder 12% of moves, its size
 * exponential), so a move's loss has an sd of about 6-7 as the rework's bots did (notes/designs/crowd-rework.md). Two readings of how
 * much strength shows: `bots` (the rework's measured bots: a 700 gives away 2.3 a move, a 1900 1.2) and `wider` (4 times the gap in
 * log terms: the rework's "wider" reading, which put the rank correlation of strength and place at 0.5-0.8). The cuts are CROWD_CUTS
 * with CROWD_REWORK's carry; the cut take the places just below everyone still in, the better first; the last two are placed by
 * the game's result (half the games decided, mostly by luck) or their score. Squads: a squad's strength is its seats' mean (a fill
 * bot's strength: botRatingForSkill(squadFillBotSkill) unrounded, as the lobby will play it), each bracket match won with Glicko's expected
 * score at those strengths. Each 50 v 50 reading runs at its own `spread` (MODE_RANKS): `bots` at the setting, `wider` at WIDER_SPREAD
 * (what it would be set to if real players showed that much strength; `wider.spread=` overrides it), so each shows the rules tuned.
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BOT_LOBBY, CROWD_CUTS, CROWD_REWORK, MODE_RANKS, botRatingForSkill, expectedScore, ladderRating, mulberry32, placeLadder, rankView, type HiddenRating, type PerMoveWindow } from "@chessroyale/core";
import { drawBracket, placements, reportWinner } from "@chessroyale/chess/squads";
import {
  crowdRankOf,
  crowdRanks,
  modePoints,
  modeRankSettings,
  modeRatingNow,
  newModeRecord,
  squadFillBotSkill,
  squadShare,
  squadsRanks,
  type CrowdEntrant,
  type ModeRecord,
  type ModeRankRules,
  type RankMode,
  type SquadEntrant,
} from "../../core/src/mode-ranks.ts";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const args = process.argv.slice(2);
const OUT = args.find((a) => !a.includes("=") || a.startsWith("out="))?.replace(/^out=/, "") ?? "reports/mode-ranks.md";

/** The rules: MODE_RANKS, with any `mode.key=value` overrides from the command line (for the before column and probes). */
const RULES: { crowd: ModeRankRules; squads: typeof MODE_RANKS.squads } = JSON.parse(JSON.stringify(MODE_RANKS));
for (const a of args) {
  const m = /^(crowd|squads)\.(\w+)=([\d.]+)$/.exec(a);
  if (m) (RULES[m[1] as RankMode] as Record<string, number>)[m[2]!] = Number(m[3]);
}
/** `wider`'s spread: 1 ÷ the slope its true strengths settle at with spread 1 (this script's settle line; PR 1b's run A). */
const WIDER_SPREAD = Number(args.find((a) => a.startsWith("wider.spread="))?.split("=")[1] ?? 2.5);

const DAY = 86_400_000;
const T0 = Date.UTC(2027, 0, 1);
const rng = mulberry32(1130);
const gauss = () => {
  let u = 0;
  while (u === 0) u = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng());
};
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const shuffle = <T>(xs: T[]) => {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
};
const sorted = (xs: number[]) => [...xs].sort((a, b) => a - b);
const pct = (xs: number[], p: number) => (xs.length ? sorted(xs)[Math.min(xs.length - 1, Math.floor(xs.length * p))]! : NaN);
const mean = (xs: number[]) => (xs.length ? xs.reduce((t, x) => t + x, 0) / xs.length : NaN);
const f0 = (x: number) => (Number.isFinite(x) ? Math.round(x).toString() : "–");
const f1 = (x: number) => (Number.isFinite(x) ? x.toFixed(1) : "–");
const f2 = (x: number) => (Number.isFinite(x) ? x.toFixed(2) : "–");
const sgn = (x: number) => (x > 0 ? `+${f0(x)}` : f0(x));
const pc = (x: number) => `${Math.round(100 * x)}%`;
function spearman(a: number[], b: number[]): number {
  const rank = (xs: number[]) => {
    const idx = xs.map((x, i) => [x, i] as const).sort((p, q) => p[0] - q[0]);
    const r = new Array<number>(xs.length);
    idx.forEach(([, i], k) => (r[i] = k));
    return r;
  };
  const ra = rank(a);
  const rb = rank(b);
  const ma = mean(ra);
  const mb = mean(rb);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (ra[i]! - ma) * (rb[i]! - mb);
    da += (ra[i]! - ma) ** 2;
    db += (rb[i]! - mb) ** 2;
  }
  return num / Math.sqrt(da * db);
}

const S = { crowd: modeRankSettings("crowd", RULES.crowd), squads: modeRankSettings("squads", RULES.squads) };
const tierOf = (ladder: number | null, mode: RankMode, place?: number) => rankView({ games: 99, ladder, place: place ?? null }, S[mode]).tier;
const settled = (rating: number, mode: RankMode, now: number, rd = 60): ModeRecord => ({ rating, rd, games: 50, wins: 0, ladder: placeLadder(rating, S[mode]), peak: null, lastAt: now });

// ---------------- 50 v 50: the match model ----------------

type Reading = "bots" | "wider";
const READINGS: Reading[] = ["bots", "wider"];
/** The 50 v 50 rules a reading runs at: the setting, with `wider` at its own spread. */
const rulesFor = (reading: Reading): ModeRankRules => (reading === "bots" ? RULES.crowd : { ...RULES.crowd, spread: WIDER_SPREAD });
const SLOPE: Record<Reading, number> = { bots: Math.log(2.3 / 1.2) / 1200, wider: (4 * Math.log(2.3 / 1.2)) / 1200 };
/** Points given away a move, on average, at a strength. */
const mu = (truth: number, reading: Reading) => 1.66 * Math.exp(-SLOPE[reading] * (truth - 1300));
const BLUNDER = 0.12;
const moveLoss = (m: number) => (rng() < BLUNDER ? (m * -Math.log(1 - rng())) / BLUNDER : 0);
const MOVE_LIMIT = CROWD_REWORK.crowdMoveLimit!;
const CARRY = CROWD_REWORK.crowdCarry!;
/** A thrower's points a move: as bad as they can without leaving. */
const THROW_MU = 12;

interface Seat {
  id: string;
  truth: number;
  record: ModeRecord | null;
  party: string | null;
  throwing?: boolean;
}

/** Plays one 50 v 50 (parties on one side) and returns the entrants as the server's record would have them. */
function playCrowd(seats: Seat[], reading: Reading): CrowdEntrant[] {
  const n = seats.length;
  const groups = new Map<string, number[]>();
  seats.forEach((s, i) => groups.set(s.party ?? `solo${i}`, [...(groups.get(s.party ?? `solo${i}`) ?? []), i]));
  const side = new Array<number>(n);
  const count = [0, 0];
  for (const g of shuffle([...groups.values()]).sort((a, b) => b.length - a.length)) {
    const s = count[0]! + g.length <= n / 2 ? (count[1]! + g.length <= n / 2 && rng() < 0.5 ? 1 : 0) : 1;
    for (const i of g) side[i] = s;
    count[s]! += g.length;
  }
  const m = seats.map((s) => (s.throwing ? THROW_MU : mu(s.truth, reading)));
  const sum = new Float64Array(n);
  const score = new Float64Array(n);
  const alive = new Array<boolean>(n).fill(true);
  const perMoveAt: PerMoveWindow[][] = seats.map(() => []);
  const place = new Array<number>(n).fill(0);
  let move = 0;
  for (const cut of CROWD_CUTS) {
    for (; move < cut.after; move++) {
      for (let i = 0; i < n; i++) {
        if (!alive[i]) continue;
        const l = moveLoss(m[i]!);
        sum[i] = sum[i]! + l;
        score[i] = score[i]! + l;
      }
    }
    const out: number[] = [];
    for (const sd of [0, 1]) {
      const live = seats.map((_, i) => i).filter((i) => alive[i] && side[i] === sd).sort((a, b) => score[a]! - score[b]!);
      out.push(...live.slice(cut.keep));
    }
    for (let i = 0; i < n; i++) {
      if (!alive[i]) continue;
      perMoveAt[i]!.push({ after: cut.after, perMove: sum[i]! / cut.after, moves: cut.after });
    }
    const after = alive.filter(Boolean).length - out.length;
    out.sort((a, b) => score[a]! - score[b]!).forEach((i, k) => {
      alive[i] = false;
      place[i] = after + k + 1;
    });
    for (let i = 0; i < n; i++) if (alive[i]) score[i] = score[i]! * CARRY;
  }
  const last = seats.map((_, i) => i).filter((i) => alive[i]);
  for (; move < MOVE_LIMIT; move++) for (const i of last) sum[i] = sum[i]! + moveLoss(m[i]!);
  for (const i of last) {
    perMoveAt[i]!.push({ after: null, perMove: sum[i]! / MOVE_LIMIT, moves: MOVE_LIMIT });
  }
  if (last.length === 2) {
    const [a, b] = last as [number, number];
    // Half the games are decided (the rework: about half end in a draw at move 60), and those mostly by luck.
    const aWins = rng() < 0.5 ? rng() < 0.25 + 0.5 * expectedScore({ rating: seats[a]!.truth, rd: 0 }, { rating: seats[b]!.truth, rd: 0 }) : sum[a]! <= sum[b]!;
    place[aWins ? a : b] = 1;
    place[aWins ? b : a] = 2;
  } else last.forEach((i, k) => (place[i] = k + 1));
  return seats.map((s, i) => ({ id: s.id, record: s.record, party: s.party, place: place[i]!, perMoveAt: perMoveAt[i]!, left: false }));
}

// ---------------- Squads: the match model ----------------

interface SquadSeat {
  id: string;
  truth: number;
  record: ModeRecord;
}
/** A squad: its people (1-4) and, for the rest of its 4 seats, ranked fill bots at its people's level. */
type Squad = { id: string; people: SquadSeat[] };

/**
 * A squad's true strength as it plays: its people's truths and its fill bots', each bot at the rating its temperature plays like
 * (squadFillBotSkill through the bot curve, not rounded to the named bots' 100 step: rounded, a solo at 1449 got bots at 1400 and
 * could settle there, a staircase the game doesn't have).
 */
const BOT_CURVE = { ...BOT_LOBBY, ratings: { ...BOT_LOBBY.ratings, step: 1 } };
function squadTruth(q: Squad, now: number): number {
  const bots = 4 - q.people.length;
  const botTruth = bots > 0 ? botRatingForSkill(squadFillBotSkill(entrantOf(q, 0), now, S.squads)!, BOT_CURVE) : 0;
  return (q.people.reduce((t, p) => t + p.truth, 0) + bots * botTruth) / 4;
}
const entrantOf = (q: Squad, place: number): SquadEntrant => ({ id: q.id, place, people: q.people.map((p) => ({ id: p.id, record: p.record })) });

/** Plays one Squads lobby of 8 squads (bot-only squads have no people: their truth given) through the real bracket. */
function playSquads(squads: (Squad & { botTruth?: number })[], now: number): SquadEntrant[] {
  const truth = squads.map((q) => (q.people.length ? squadTruth(q, now) : q.botTruth!));
  let bracket = drawBracket(squads.map((_, i) => i), rng);
  for (let r = 0; r < 3; r++) {
    bracket[r]!.forEach((mt, index) => {
      const [a, b] = mt.squads as [number, number];
      const e = expectedScore({ rating: truth[a]!, rd: 0 }, { rating: truth[b]!, rd: 0 });
      bracket = reportWinner(bracket, r as 0 | 1 | 2, index, rng() < e ? a : b);
    });
  }
  const place = placements(bracket);
  return squads.map((q, i) => entrantOf(q, place.get(i)!));
}

// ---------------- Players over many matches ----------------

interface Player {
  id: string;
  truth: number;
  rec: ModeRecord;
  /** Hidden rating and ladder after each counted match; RP of each match after placements. */
  hidden: number[];
  ladder: (number | null)[];
  rp: number[];
}
const SEED_SD = 250;
function population(n: number, mode: RankMode, seeded: boolean, tag: string, sd = 350): Player[] {
  return Array.from({ length: n }, (_, i) => {
    const truth = clamp(1500 + sd * gauss(), 600, 2700);
    // Seeded: 60% have another rating to seed from (a noisy read of their strength, as ranked-1v1-sim's), the rest start at 1500.
    const known = seeded && rng() < 0.6 ? truth + SEED_SD * gauss() : null;
    return { id: `${tag}${i}`, truth, rec: newModeRecord(mode, mode === "crowd" ? { account: known } : { duel: known }), hidden: [], ladder: [], rp: [] };
  });
}
function apply(p: Player, done: { next: ModeRecord; change: { points: number | null } } | undefined) {
  if (!done) return;
  p.rec = done.next;
  p.hidden.push(done.next.rating);
  p.ladder.push(done.next.ladder);
  if (done.change.points !== null) p.rp.push(done.change.points);
}

const botTruth = () => clamp(1150 + 250 * gauss(), 600, 2200);

/** `rounds` rounds of 50 v 50s: everyone in lobbies of `real` real players and 100 − real bots. */
function crowdSeason(players: Player[], rounds: number, real: number, reading: Reading) {
  for (let r = 0; r < rounds; r++) {
    const now = T0 + (r * DAY) / 3;
    const order = shuffle([...players]);
    for (let at = 0; at + real <= order.length; at += real) {
      const mine = order.slice(at, at + real);
      const seats: Seat[] = mine.map((p) => ({ id: p.id, truth: p.truth, record: p.rec, party: null }));
      for (let b = seats.length; b < 100; b++) seats.push({ id: `bot${b}`, truth: botTruth(), record: null, party: null });
      const out = crowdRanks(playCrowd(seats, reading), now, rulesFor(reading));
      for (const p of mine) apply(p, out.get(p.id));
    }
  }
}

/** `rounds` rounds of Squads: everyone in squads of four strangers, eight squads a lobby. */
function squadsSeason(players: Player[], rounds: number, shares: number[]) {
  for (let r = 0; r < rounds; r++) {
    const now = T0 + (r * DAY) / 3;
    const order = shuffle([...players]);
    for (let at = 0; at + 32 <= order.length; at += 32) {
      const mine = order.slice(at, at + 32);
      const squads: Squad[] = Array.from({ length: 8 }, (_, k) => ({ id: `q${k}`, people: mine.slice(4 * k, 4 * k + 4).map((p) => ({ id: p.id, truth: p.truth, record: p.rec })) }));
      const out = squadsRanks(playSquads(squads, now), now, RULES.squads);
      for (const q of squads) {
        const e = entrantOf(q, 0);
        for (const p of q.people) shares.push(squadShare(modeRatingNow(p.record, now, S.squads).rd, e, now, S.squads, RULES.squads.shareSoften));
      }
      for (const p of mine) apply(p, out.get(p.id));
    }
  }
}

// ---------------- The report ----------------

const lines: string[] = [];
const say = (...xs: string[]) => lines.push(...xs);
const table = (head: string[], rows: (string | number)[][]) => {
  say(`| ${head.join(" | ")} |`, `| ${head.map(() => "---").join(" | ")} |`);
  for (const r of rows) say(`| ${r.join(" | ")} |`);
};
const BANDS = [900, 1200, 1500, 1800, 2100];
const inBand = (p: Player, b: number) => Math.abs(p.truth - b) <= 100;
const overrides = args.filter((a) => /^(crowd|squads)\./.test(a));
const t0 = Date.now();

say(
  `# Mode ranks: measured (${new Date().toISOString().slice(0, 10)})`,
  "",
  `\`npx tsx packages/sim/scripts/mode-ranks-sim.ts${overrides.length ? " " + overrides.join(" ") : ""}\`. Synthetic players with a known true strength play 50 v 50s and`,
  "Squads through PR 1's own functions (core `mode-ranks.ts`). The match models and their two 50 v 50 readings (`bots`: strength shows",
  "as little as the rework's bots; `wider`: 4 times as much) are in the script's header. Rules: " +
    `crowd ${JSON.stringify(RULES.crowd)} (\`wider\` at spread ${WIDER_SPREAD}); squads ${JSON.stringify(RULES.squads)}.`,
  "",
);

// 1 + 2. Convergence from 1500, and the spread over a seeded field.
const PLAYERS = 2000;
const MATCHES = 100;
const spread: Record<string, Map<string, number>> = {};
const shares: number[] = [];
say("## 1. Convergence from 1500", "", `${PLAYERS} players (true strength 1500 ± 350), everyone from 1500 (RD 350), ${MATCHES} counted matches each: whole lobbies of real players.`, "Hidden rating (median) and tier of the median ladder after 10, 30 and 100 matches; \"within 100\": the median match at which the hidden rating first comes within 100 of true, and the share within 100 at 100.", "");
const convRows: (string | number)[][] = [];
const corr: string[] = [];
/**
 * Where each true strength settles, per 50 v 50 reading (the median hidden rating by band of a field seeded at its true strength,
 * after MATCHES: settledField below): for section 3's settled lobbies and section 8's field.
 */
const settleAt: Record<Reading, [number, number][]> = { bots: [], wider: [] };
const settleOf = (reading: Reading, truth: number) => {
  const pts = settleAt[reading];
  const i = Math.max(1, Math.min(pts.length - 1, pts.findIndex(([b]) => b >= truth)));
  const [b0, h0] = pts[i - 1]!;
  const [b1, h1] = pts[i]!;
  return h0 + ((truth - b0) / (b1 - b0)) * (h1 - h0);
};
for (const [mode, reading] of [["crowd", "bots"], ["crowd", "wider"], ["squads", null]] as const) {
  for (const seeded of [false, true]) {
    const players = population(PLAYERS, mode, seeded, "p");
    if (mode === "crowd") crowdSeason(players, MATCHES, 100, reading!);
    else squadsSeason(players, MATCHES, seeded ? shares : []);
    const name = mode === "crowd" ? `50 v 50 (${reading})` : "Squads";
    if (!seeded) {
      corr.push(`${name}: rank correlation of hidden and true ${f2(spearman(players.map((p) => p.truth), players.map((p) => p.rec.rating)))} after ${MATCHES}`);
      for (const b of BANDS) {
        const ps = players.filter((p) => inBand(p, b));
        const at = (k: number) => ps.map((p) => p.hidden[Math.min(k, p.hidden.length) - 1] ?? p.rec.rating);
        const lad = (k: number) => tierOf(pct(ps.map((p) => p.ladder[Math.min(k, p.ladder.length) - 1] ?? 0), 0.5), mode);
        const first = ps.map((p) => {
          const k = p.hidden.findIndex((h) => Math.abs(h - p.truth) <= 100);
          return k < 0 ? Infinity : k + 1;
        });
        convRows.push([name, b, `${f0(pct(at(10), 0.5))} / ${f0(pct(at(30), 0.5))} / ${f0(pct(at(100), 0.5))}`, `${lad(10)} / ${lad(30)} / ${lad(100)}`, Number.isFinite(pct(first, 0.5)) ? f0(pct(first, 0.5)) : "never", pc(ps.filter((p) => Math.abs(p.rec.rating - p.truth) <= 100).length / ps.length)]);
      }
    } else {
      const ladders = players.map((p) => p.rec.ladder ?? 0);
      const counts = new Map<string, number>();
      for (const l of ladders) {
        const tier = tierOf(l, mode, 1 + ladders.filter((x) => x > l).length);
        counts.set(tier, (counts.get(tier) ?? 0) + 1);
      }
      spread[name] = counts;
    }
  }
}
table(["Mode", "True", "Hidden @10 / 30 / 100", "Tier @10 / 30 / 100", "Within 100 (match)", "Within 100 @100"], convRows);
say("", ...corr.map((c) => `- ${c}.`), "");

say("## 2. Tier spread over a seeded field", "", `The same ${PLAYERS} players, seeded as the design says (60% from a noisy other rating, ±${SEED_SD}; the rest 1500), after ${MATCHES} matches. Flag: one tier over 40%, or 90% in three tiers or fewer.`, "");
const TIERS = [...S.crowd.tiers.map((t) => t.name), ...S.crowd.topTiers.map((t) => t.name)];
table(["Mode", ...TIERS, "Flag"], Object.entries(spread).map(([name, c]) => {
  const shares = TIERS.map((t) => (c.get(t) ?? 0) / PLAYERS);
  const top3 = sorted(shares).slice(-3).reduce((t, x) => t + x, 0);
  return [name, ...shares.map(pc), Math.max(...shares) > 0.4 || top3 >= 0.9 ? "**bunched**" : "ok"];
}));
say("");

// The settled field: 600 players seeded at their true strength (a Rating that reads it exactly), MATCHES matches, per reading.
const BAND_FIT = (p: Player) => p.truth >= 900 && p.truth <= 2100;
/** Least squares slope of ys on xs. */
const slope = (xs: number[], ys: number[]) => {
  const mx = mean(xs);
  const my = mean(ys);
  return xs.reduce((t, x, i) => t + (x - mx) * (ys[i]! - my), 0) / xs.reduce((t, x) => t + (x - mx) ** 2, 0);
};
const settledField: Record<Reading, Player[]> = { bots: [], wider: [] };
const settleLines: string[] = [];
for (const reading of READINGS) {
  const players = population(600, "crowd", false, `s${reading}`).map((p) => ({ ...p, rec: newModeRecord("crowd", { account: p.truth }) }));
  crowdSeason(players, MATCHES, 100, reading);
  settledField[reading] = players;
  for (const b of BANDS) settleAt[reading].push([b, pct(players.filter((p) => inBand(p, b)).map((p) => p.rec.rating), 0.5)]);
  const fit = players.filter(BAND_FIT);
  const k = slope(fit.map((p) => p.truth), fit.map((p) => p.rec.rating));
  const at = rulesFor(reading).spread;
  settleLines.push(`\`${reading}\` (spread ${at}): true 900-2100 settle at ${settleAt[reading].map(([, h]) => f0(h)).join(" / ")}; slope ${f2(k)}, so the spread that makes it 1 is ${f1(at / k)}`);
}

// 3. Eric's three lobby cases.
say(
  "## 3. Eric's lobby cases",
  "",
  "One player among 99 real players, all sure (RD 60, each rank at its rating), 1500 matches each: RP a match (mean, 10th-90th), the share",
  "that lose RP, the worst. **As seeded:** every hidden rating at its true strength (the season's start, seeded from the account's",
  "Rating). **As settled:** every hidden rating where that strength settles (shown): a field of 600 seeded at its true strength, after",
  `${MATCHES} matches, which is what the field converges to. Where they settle (the median by band, true 900 / 1200 / 1500 / 1800 / 2100):`,
  "",
  ...settleLines.map((l) => `- ${l}.`),
  "",
);
const caseRows: (string | number)[][] = [];
for (const reading of READINGS) {
  for (const [me, others, what] of [[1500, 1500, "among equals"], [1200, 1900, "among \"100 super strong players\""], [1400, 1700, "in a strong lobby"], [1900, 1200, "in a weak lobby"]] as const) {
    const row: string[] = [reading, `${me} ${what} (${others})`];
    for (const asSettled of [false, true]) {
      const [rMe, rOthers] = asSettled ? [settleOf(reading, me), settleOf(reading, others)] : [me, others];
      const rps: number[] = [];
      const now = T0;
      for (let k = 0; k < 1500; k++) {
        const seats: Seat[] = [{ id: "me", truth: me, record: settled(rMe, "crowd", now), party: null }];
        for (let i = 1; i < 100; i++) seats.push({ id: `o${i}`, truth: others, record: settled(rOthers, "crowd", now), party: null });
        rps.push(crowdRankOf("me", seats[0]!.record!, playCrowd(seats, reading), now, rulesFor(reading))!.change.points!);
      }
      if (asSettled) row.push(`${f0(rMe)} v ${f0(rOthers)}`);
      row.push(sgn(mean(rps)), `${sgn(pct(rps, 0.1))} to ${sgn(pct(rps, 0.9))}`, pc(rps.filter((x) => x < 0).length / rps.length), sgn(rps.reduce((a, b) => Math.min(a, b), Infinity)));
    }
    caseRows.push(row);
  }
}
table(["Reading", "True strengths", "Seeded: RP mean", "10th-90th", "Lose RP", "Worst", "Settled at", "Settled: RP mean", "10th-90th", "Lose RP", "Worst"], caseRows);
say("");

// 4. A party throwing for a friend.
say("## 4. A party throwing for a friend", "", "100 settled real players (1500 ± 200); a party of a 1500 friend and teammates who give away 12 a move (as bad as they can without leaving), against the same party playing honestly. 1500 matches each.", "");
const throwRows: (string | number)[][] = [];
for (const reading of READINGS) {
  for (const size of [4, 8]) {
    for (const throwing of [false, true]) {
      const friend: number[] = [];
      const place: number[] = [];
      const thrower: number[] = [];
      const now = T0;
      for (let k = 0; k < 1500; k++) {
        const seats: Seat[] = [];
        for (let i = 0; i < size; i++) seats.push({ id: `m${i}`, truth: 1500, record: settled(1500, "crowd", now), party: "x", throwing: throwing && i > 0 });
        for (let i = size; i < 100; i++) {
          const t = 1500 + 200 * gauss();
          seats.push({ id: `o${i}`, truth: t, record: settled(t, "crowd", now), party: null });
        }
        const entrants = playCrowd(seats, reading);
        const out = crowdRanks(entrants, now, rulesFor(reading));
        friend.push(out.get("m0")!.change.points!);
        place.push(entrants[0]!.place);
        for (let i = 1; i < size; i++) thrower.push(out.get(`m${i}`)!.change.points!);
      }
      throwRows.push([reading, size, throwing ? "throw" : "honest", sgn(mean(friend)), f0(pct(place, 0.5)), sgn(mean(thrower))]);
    }
  }
}
table(["Reading", "Party", "Teammates", "Friend's RP a match", "Friend's median place", "Each teammate's RP a match"], throwRows);
say("");

// 5. Few real players.
say("## 5. Few real players", "", "300 players (1500 ± 350) from 1500, 100 matches each, in lobbies of R real players and 100 − R bots (BOT_LOBBY's 1150 ± 250); reading `bots`. One real player: nobody to compare with.", "");
const fewRows: (string | number)[][] = [];
for (const real of [1, 2, 5, 10, 25, 100]) {
  const players = population(300, "crowd", false, "f");
  crowdSeason(players, MATCHES, real, "bots");
  const counted = players.reduce((t, p) => t + p.hidden.length, 0);
  const rps = players.flatMap((p) => p.rp.map(Math.abs));
  fewRows.push([real, counted, real === 1 ? "–" : f2(spearman(players.map((p) => p.truth), players.map((p) => p.rec.rating))), f0(pct(players.map((p) => Math.abs(p.rec.rating - p.truth)), 0.5)), f1(mean(rps)), f0(pct(rps, 0.9))]);
}
table(["Real players a lobby", "Counted matches (of 30000)", "Rank corr. hidden vs true", "Median miss @100", "Mean RP moved", "90th pct"], fewRows);
say("");

// 6. Bot-heavy Squads.
say("## 6. Bot-heavy Squads: where a player settles", "", "A probe squad from 1500 (RD 350): one person and three fill bots (solo), two (duo) or four (full), all at the same true strength, against 7 squads of four settled real players (1500 ± 300; a fresh field each match) or, pre-launch, 1 such squad and 6 bot squads (1150 ± 250, unrated). 4000 matches; settled = the mean hidden rating over matches 1001-4000 (each person's: a solo's wanders most, since three quarters of its squad play at its own rating, so 1000 matches left it about ±35).", "");
const botRows: (string | number)[][] = [];
const fullAt = new Map<number, number>();
for (const truth of [1200, 1500, 1800, 2600]) {
  for (const realSquads of [7, 1]) {
    const row: string[] = [String(truth), realSquads === 7 ? "7 real squads" : "1 real, 6 bot squads"];
    for (const people of [1, 2, 4]) {
      const me: Player[] = Array.from({ length: people }, (_, i) => ({ id: `me${i}`, truth, rec: newModeRecord("squads"), hidden: [], ladder: [], rp: [] }));
      for (let k = 0; k < 4000; k++) {
        const now = T0 + (k * DAY) / 3;
        const squads: (Squad & { botTruth?: number })[] = [{ id: "me", people: me.map((p) => ({ id: p.id, truth: p.truth, record: p.rec })) }];
        for (let q = 1; q < 8; q++) {
          if (q <= realSquads) {
            squads.push({ id: `q${q}`, people: Array.from({ length: 4 }, (_, i) => {
              const t = 1500 + 300 * gauss();
              return { id: `q${q}p${i}`, truth: t, record: settled(t, "squads", now, 70) };
            }) });
          } else squads.push({ id: `b${q}`, people: [], botTruth: botTruth() });
        }
        const out = squadsRanks(playSquads(squads, now), now, RULES.squads);
        for (const p of me) apply(p, out.get(p.id));
      }
      row.push(f0(mean(me.flatMap((p) => p.hidden.slice(1000)))));
      if (people === 4 && realSquads === 7) fullAt.set(truth, mean(me.flatMap((p) => p.hidden.slice(1000))));
    }
    botRows.push(row);
  }
}
table(["True", "Field", "Solo (1 + 3 bots)", "Duo (2 + 2 bots)", "Full squad"], botRows);
const squadsSlope = (fullAt.get(1800)! - fullAt.get(1200)!) / 600;
say("", `- Full squads' settle slope (1200 to 1800, 7 real squads): ${f2(squadsSlope)} at spread ${RULES.squads.spread}, so the spread that makes it 1 is ${f2(RULES.squads.spread / squadsSlope)}.`, "");

// 7. Rounding at small shares.
say("## 7. Rounding at small shares (Squads)", "", `The shares the seeded Squads run saw (${shares.length} member-matches): min ${f2(shares.reduce((a, b) => Math.min(a, b), 1))}, 1st pct ${f2(pct(shares, 0.01))}, 10th ${f2(pct(shares, 0.1))}, median ${f2(pct(shares, 0.5))}; under 1: ${pc(shares.filter((x) => x < 1).length / shares.length)}, under 0.5: ${pc(shares.filter((x) => x < 0.5).length / shares.length)}.`, "RP by place (modePoints) for a settled member among 8 equal settled squads (E 0.5, rank at the rating), and the RP a lobby makes or destroys on average (1 × 1st + 1 × 2nd + 2 × 3rd + 4 × 5th, over 8: 0 is symmetric).", "");
const roundRows: (string | number)[][] = [];
const lad = placeLadder(1500, S.squads);
const sq = RULES.squads;
for (const share of [0.1, 0.13, 0.15, 0.2, 0.25, 0.3, 0.5, 0.75, 1]) {
  const at = (s: number) => modePoints(s, 0.5, 7, ladderRating(lad, S.squads), lad, { first: s === 1, share }, sq, S.squads);
  // A 1st beats 7, a 2nd 6, a 3rd-4th 4 (½ against the other), a 5th-8th none (½ against the three others).
  const rp = [at(1), at(6 / 7), at(4.5 / 7), at(1.5 / 7)];
  roundRows.push([f2(share), ...rp.map(sgn), f2((rp[0]! + rp[1]! + 2 * rp[2]! + 4 * rp[3]!) / 8)]);
}
table(["Share", "1st", "2nd", "3rd-4th", "5th-8th", "Mean a member"], roundRows);
say("");

// 8. The seed.
say(
  "## 8. The seed: a settled player's first 10 ranked matches",
  "",
  "A player settled elsewhere (an account Rating that reads their true strength) starts 50 v 50 at the season's start, seeded from it,",
  "among 99 real players drawn from section 3's settled field (each where it settled). 100 tries: where the 3 placements put them (the",
  "median try's tier), the RP a match over their first 10 ranked matches (the mean over tries, and the 10th-90th of a try's mean), and how far the hidden",
  "rating moved over the 13 matches.",
  "",
);
const seedRows: (string | number)[][] = [];
for (const reading of READINGS) {
  for (const truth of [1100, 1900]) {
    const rpMeans: number[] = [];
    const moved: number[] = [];
    const placed: number[] = [];
    let seed = 0;
    for (let k = 0; k < 100; k++) {
      let me = newModeRecord("crowd", { account: truth });
      seed = me.rating;
      const rps: number[] = [];
      for (let g = 0; g < 13; g++) {
        const now = T0 + (g * DAY) / 3;
        const others = shuffle([...settledField[reading]]).slice(0, 99);
        const seats: Seat[] = [{ id: "me", truth, record: me, party: null }, ...others.map((p) => ({ id: p.id, truth: p.truth, record: { ...p.rec, lastAt: now }, party: null }))];
        const done = crowdRankOf("me", me, playCrowd(seats, reading), now, rulesFor(reading))!;
        me = done.next;
        if (done.change.placed) placed.push(me.ladder!);
        if (done.change.points !== null) rps.push(done.change.points);
      }
      rpMeans.push(mean(rps));
      moved.push(me.rating - seed);
    }
    seedRows.push([reading, truth, f0(seed), f0(settleOf(reading, truth)), tierOf(pct(placed, 0.5), "crowd"), sgn(mean(rpMeans)), `${sgn(pct(rpMeans, 0.1))} to ${sgn(pct(rpMeans, 0.9))}`, sgn(mean(moved))]);
  }
}
table(["Reading", "True (and Rating)", "Seeded at", "Settles at", "Placed", "RP a match, first 10", "10th-90th", "Hidden moved over 13"], seedRows);
say("", `(${((Date.now() - t0) / 1000).toFixed(0)} s.)`);

writeFileSync(OUT.startsWith("/") ? OUT : root + OUT, lines.join("\n") + "\n");
console.log(lines.join("\n"));
