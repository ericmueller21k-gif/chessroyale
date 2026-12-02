/**
 * The boss results guard's simulation (FAIRPLAY.bosses; core boss-guard.ts; docs/decisions/2026-11-30-boss-results-guard.md): honest
 * players of every strength and engine users play 30 days of boss battles (Boss alone at the difficulties they pick, Battle Tower climbs
 * with the real floors and two lives), and the guard's own code weighs them as the server's schedule does (after each day, over the
 * window). Measures false flags per 1,000 honest players at every strength, with an online strength and without one, and when honest
 * players are better against bosses than the guard assumes; and how often, and how far up, engine users are flagged. No engine runs:
 * each battle's result is drawn from a chance (below), so this is fast (about a minute).
 *
 *   npx tsx packages/sim/scripts/boss-guard-sim.ts [players=1000] [seed=2026]   → reports/boss-guard.md
 *
 * The honest model (an assumption, not the guard's own): a player of true strength T with a boss edge E (the God King, knowing the
 * powers) wins a battle against a boss at L with Elo's chance for T + E against L, held between 3% and 95% (the tower sim's bots, which
 * don't know the powers, lost about 1 floor in 4 to bosses far below them: reports/tower-sim.md). E is drawn per player (0 to 600 by
 * default; the guard allows FAIRPLAY.bosses.edge). A win is quick (15 moves or fewer) 19% of the time at even odds or better (the tower
 * sim's 477 wins), less as the boss is stronger; a probe has it rise with the gap instead (19% at even odds to 60% at a 95% chance). Their
 * online strength, when they have one, is T measured with a 150-point error over 5 judged matches or more (solid); probes have it from 1
 * or 2 matches (a 400-point error, thin) or reading 300 low. The engine user: wins 97% of battles up to 3,000 (the tower sim's Stockfish
 * climber won 12 of 12), Elo's chance for 3,300 beyond; their online strength is as given, solid (or thin, the last section's). A thin
 * strength's rows weigh the same players both ways, as the rule before (counted as 1,800) and now (`thinMargin` above it, up to 1,800).
 */
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { BOSS_DIFFICULTY, BATTLE_TOWER, FAIRPLAY, floorBossCount, floorStrength, mulberry32 } from "@chessroyale/core";
import { bossVerdict, type BossBattle, type BossGuardSettings, type KnownStrength } from "@chessroyale/anticheat";

const root = fileURLToPath(new URL("../../../", import.meta.url));
/** BOSS_GUARD='edge=600,tailBar=8' tries other numbers (the report then says so and isn't written). */
const OVER = Object.fromEntries((process.env.BOSS_GUARD ?? "").split(",").filter(Boolean).map((kv) => [kv.split("=")[0]!, Number(kv.split("=")[1])]));
const G: BossGuardSettings = { ...FAIRPLAY.bosses, ...OVER };
/** The thin strength's rule before the delta review of #1088 (SF1): counted as `unknownStrength`, whatever it read. */
const BEFORE: BossGuardSettings = { ...G, thinMargin: Infinity };
const PLAYERS = Number(process.argv[2] ?? 1000);
const rng = mulberry32(Number(process.argv[3] ?? 2026));
const DAY = 86_400_000;
const DAYS = 30;
const gauss = () => Math.sqrt(-2 * Math.log(Math.max(1e-12, rng()))) * Math.cos(2 * Math.PI * rng());
const elo = (a: number, b: number) => 1 / (1 + 10 ** ((b - a) / 400));
const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
const pick = <T>(xs: readonly T[]): T => xs[Math.floor(rng() * xs.length)]!;

interface Player {
  /** The chance this player wins against a boss at `level`. */
  win(level: number): number;
  /** Their online strength as the server knows it (empty: none). */
  online: KnownStrength[];
  /** A won battle's own moves, its honest chance `p`. */
  moves(p: number): number;
  /** How they play: Boss alone battles over the 30 days, tower runs, and (engine users) whether the engine is on for this level. */
  alone: number;
  runs: number;
  difficulty(): number;
}

/** How an honest player's online strength reads: none, solid (5+ matches, a 150-point error), thin (1 or 2, 400), or solid but `bias` off. */
type Reading = "none" | "solid" | "thin" | { bias: number; solid: boolean };
/** Probes: quick wins rising with the gap (`rising`), a keen player's amount of play (`keen`: 60 Boss alone games and 10 climbs). */
interface Probe {
  rising?: boolean;
  keen?: boolean;
}

/** An honest player of true strength `t`, boss edge `edge`, their online strength read as `known`; `style` sets how much they play. */
function honest(t: number, edge: number, known: Reading | boolean, style: "tower" | "alone" | "both", probe: Probe = {}): Player {
  // (Boss alone: mostly the difficulty a step above them, sometimes the next, now and then Very hard.)
  const levels = BOSS_DIFFICULTY.map((d) => d.maia);
  const near = levels.reduce((a, b) => (Math.abs(b - (t + 300)) < Math.abs(a - (t + 300)) ? b : a));
  const up = levels[Math.min(levels.length - 1, levels.indexOf(near) + 1)]!;
  const r: Reading = known === true ? "solid" : known === false ? "none" : known;
  const online: KnownStrength[] =
    r === "none"
      ? []
      : r === "solid"
        ? [{ strength: Math.round(t + 150 * gauss()), solid: true }]
        : r === "thin"
          ? [{ strength: Math.round(t + 400 * gauss()), solid: false }]
          : [{ strength: Math.round(t + r.bias + 150 * gauss()), solid: r.solid }];
  return {
    win: (l) => clamp(elo(t + edge, l), 0.03, 0.95),
    online,
    moves: probe.rising ? risingMoves : winMoves,
    alone: style === "tower" ? 0 : probe.keen ? 60 : 10 + Math.floor(rng() * 31),
    runs: style === "alone" ? 0 : probe.keen ? 10 : 2 + Math.floor(rng() * 5),
    difficulty: () => {
      const r = rng();
      return r < 0.5 ? near : r < 0.8 ? up : levels.at(-1)!;
    },
  };
}

/** An engine user (online strength `online`, null: none; `solid` unless from 1 or 2 matches): the engine on for every battle, or only for bosses above `from`. */
function cheater(online: number | null, from = 0, style: "tower" | "alone" | "both" = "both", solid = true): Player {
  const own = online ?? 1300;
  return {
    win: (l) => (l >= from ? (l <= 3000 ? 0.97 : elo(3300, l)) : clamp(elo(own + 300, l), 0.03, 0.95)),
    online: online === null ? [] : [{ strength: online, solid }],
    moves: winMoves,
    alone: style === "tower" ? 0 : 20,
    runs: style === "alone" ? 0 : 3,
    difficulty: () => BOSS_DIFFICULTY.at(-1)!.maia,
  };
}

/** A win's moves: quick (15 or fewer) 19% of the time at even odds or better, less as the boss is stronger (`p` its chance). */
const winMoves = (p: number) => (rng() < 0.19 * Math.min(1, p / 0.5) ? 6 + Math.floor(rng() * 10) : 18 + Math.floor(rng() * 45));
/** The probe's: quick wins rising with the gap, 19% at even odds to 60% at a 95% chance (the review of #1088, S2), as before below. */
const risingMoves = (p: number) => (rng() < (p <= 0.5 ? 0.19 * (p / 0.5) : 0.19 + ((0.6 - 0.19) * (Math.min(p, 0.95) - 0.5)) / 0.45) ? 6 + Math.floor(rng() * 10) : 18 + Math.floor(rng() * 45));

interface Outcome {
  flagged: boolean;
  /** The highest floor they had won when first flagged (or by the end). */
  floorAt: number;
  battlesAt: number;
  /** Why (the first reason's rule). */
  rule: string | null;
}

/** 30 days of boss battles (each day's), drawn. */
function draw(p: Player): BossBattle[][] {
  const days: BossBattle[][] = Array.from({ length: DAYS }, () => []);
  const add = (b: Omit<BossBattle, "at">) => {
    const d = Math.floor(rng() * DAYS);
    days[d]!.push({ ...b, at: d * DAY + days[d]!.length });
  };
  for (let i = 0; i < p.alone; i++) {
    const level = p.difficulty();
    const chance = p.win(level);
    const won = rng() < chance;
    add({ kind: "alone", level, outcome: won ? "won" : "lost", moves: won ? p.moves(chance) : 20 + Math.floor(rng() * 50) });
  }
  // (Tower runs: from floor 1, two lives (out at the third loss), up to the top. A run's floors go on consecutive days from its start.)
  const tower: BossBattle[] = [];
  for (let r = 0; r < p.runs; r++) {
    const start = Math.floor(rng() * DAYS);
    let lost = 0;
    for (let f = 1; f <= BATTLE_TOWER.floors && lost <= BATTLE_TOWER.lives; f++) {
      const level = floorStrength(f, floorBossCount(f)).rating;
      const chance = p.win(level);
      const won = rng() < chance;
      if (!won) lost++;
      const d = Math.min(DAYS - 1, start + Math.floor(f / 15));
      const b: BossBattle = { kind: "tower", at: d * DAY + 10_000 + f, level, floor: f, outcome: won ? "won" : "lost", moves: won ? p.moves(chance) : 30 };
      days[d]!.push(b);
      tower.push(b);
    }
  }
  return days;
}

/** The guard's verdict after each day over the window, as the schedule weighs them (`g`: its settings). Draws nothing. */
function weigh(days: BossBattle[][], online: KnownStrength[], g: BossGuardSettings = G): Outcome {
  const seen: BossBattle[] = [];
  let floorAt = 0;
  for (let d = 0; d < DAYS; d++) {
    seen.push(...days[d]!);
    for (const b of days[d]!) if (b.kind === "tower" && b.outcome === "won") floorAt = Math.max(floorAt, b.floor ?? 0);
    if (!days[d]!.length) continue;
    const v = bossVerdict(seen, online, g);
    if (v.flag) return { flagged: true, floorAt, battlesAt: seen.length, rule: v.reasons[0]!.startsWith("won ") ? "wins" : "quick" };
  }
  return { flagged: false, floorAt, battlesAt: seen.length, rule: null };
}

/** 30 days of boss battles, weighed as the schedule does. */
const play = (p: Player): Outcome => weigh(draw(p), p.online);
/** The same 30 days weighed by the thin strength's rule before and now: flagged per 1,000, "before → now". */
const paired = (make: () => Player): string => {
  let before = 0;
  let now = 0;
  for (let i = 0; i < PLAYERS; i++) {
    const p = make();
    const days = draw(p);
    if (weigh(days, p.online, BEFORE).flagged) before++;
    if (weigh(days, p.online).flagged) now++;
  }
  return `${per1000(before, PLAYERS)} → ${per1000(now, PLAYERS)}`;
};

const STRENGTHS = [800, 1200, 1600, 2000, 2400, 2800];
const lines: string[] = [];
const out = (s = "") => lines.push(s);
const per1000 = (n: number, of: number) => (n === 0 ? "0" : ((1000 * n) / of).toFixed(1));
const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]! : null);

out("# The boss results guard: the simulation");
out();
out(`\`npx tsx packages/sim/scripts/boss-guard-sim.ts ${PLAYERS}\` (${PLAYERS.toLocaleString("en-US")} players a row). The guard as in ${Object.keys(OVER).length ? `settings.ts with ${process.env.BOSS_GUARD}` : "settings.ts"} (\`FAIRPLAY.bosses\`): edge ${G.edge}, chances ${G.minChance} to ${G.maxChance}, a flag at ${G.minWins}+ wins (or ${G.quickMin}+ quick ones against bosses an honest player that strong would probably lose: a chance under ${G.quickBelow}) at 1 in 10^${G.tailBar} or less, no online strength counted as ${G.unknownStrength} (one from fewer than ${G.solidMatches} matches as ${G.thinMargin} more than it reads, up to that). Each player: 30 days, weighed after each day. How the battles are drawn: the header of the script (an assumption: real players' results replace it once there are enough).`);
out();

const honestTable = (title: string, edge: () => number, styles: ("tower" | "alone" | "both")[]) => {
  out(`## ${title}`);
  out();
  out("False flags per 1,000 honest players in 30 days (median highest floor won), by true strength.");
  out();
  out(`| Plays | Online strength | ${STRENGTHS.join(" | ")} |`);
  out(`| --- | --- | ${STRENGTHS.map(() => "---").join(" | ")} |`);
  for (const style of styles)
    for (const known of [true, false]) {
      const cells = STRENGTHS.map((t) => {
        const runs = Array.from({ length: PLAYERS }, () => play(honest(t, edge(), known, style)));
        const fl = runs.filter((r) => r.flagged).length;
        return `${per1000(fl, PLAYERS)} (${style === "alone" ? "–" : median(runs.map((r) => r.floorAt))})`;
      });
      out(`| ${style === "both" ? "tower and Boss alone" : style === "tower" ? "the tower only" : "Boss alone only"} | ${known ? "known (5+ matches)" : "none"} | ${cells.join(" | ")} |`);
    }
  out();
};

honestTable(`Honest players (boss edge 0 to 600, the guard allows ${G.edge})`, () => 600 * rng(), ["both", "tower", "alone"]);
out(`Without an online strength a player is weighed as ${G.unknownStrength.toLocaleString("en-US")} (Eric's \"a new account with no online games clearing high floors\"): the strong ones who never play online are the guard's false flags, a person's to clear on the review page.`);
out();
honestTable("Honest players much better against bosses than the guard allows (edge 800)", () => 800, ["both"]);

// The review of #1088's probes: quick wins rising with the gap (S2), a thin or low online strength (S3).
const probeTable = (title: string, note: string, rows: [string, (t: number) => Player][], both = false) => {
  out(`## ${title}`);
  out();
  out(note);
  out();
  out(`| Who | ${STRENGTHS.join(" | ")} |`);
  out(`| --- | ${STRENGTHS.map(() => "---").join(" | ")} |`);
  for (const [name, make] of rows)
    out(`| ${name} | ${STRENGTHS.map((t) => (both ? paired(() => make(t)) : per1000(Array.from({ length: PLAYERS }, () => play(make(t))).filter((r) => r.flagged).length, PLAYERS))).join(" | ")} |`);
  out();
};
probeTable(
  "Quick wins more common as the gap grows (a probe)",
  "False flags per 1,000 honest players by true strength (boss edge 0 to 600, online strength known from 5+ matches), if an honest win is quick 19% of the time at even odds rising to 60% at a 95% chance (the review of #1088, S2: no human climbs yet to say). Quick wins count only against bosses an honest player that strong would probably lose; counted against any boss, this probe flagged 50 to 980 per 1,000.",
  [
    ["tower and Boss alone", (t) => honest(t, 600 * rng(), "solid", "both", { rising: true })],
    ["a keen player (60 Boss alone games, 10 climbs)", (t) => honest(t, 600 * rng(), "solid", "both", { rising: true, keen: true })],
  ],
);
probeTable(
  "A thin or low online strength (probes)",
  `False flags per 1,000 honest players by true strength (boss edge 0 to 600, tower and Boss alone), the same players weighed both ways: "counted as ${G.unknownStrength.toLocaleString("en-US")} → now". A strength from fewer than ${G.solidMatches} judged matches (and no 1 v 1 rating with ${G.duelGames} games) is counted ${G.thinMargin} more than it reads, up to ${G.unknownStrength.toLocaleString("en-US")} (the delta review of #1088, SF1; before #1088's review, S3, it was weighed as read: from 1 or 2 matches flagged 7 to 62 per 1,000). A solid strength is weighed as read either way.`,
  [
    ["from 1 or 2 matches (a 400-point error)", (t) => honest(t, 600 * rng(), "thin", "both")],
    ["reading 300 low, from 5+ matches", (t) => honest(t, 600 * rng(), { bias: -300, solid: true }, "both")],
    ["reading 300 low, from fewer", (t) => honest(t, 600 * rng(), { bias: -300, solid: false }, "both")],
  ],
  true,
);

out("## Engine users (a second monitor)");
out();
out("Flagged within 30 days, and how far up the tower and after how many battles when first flagged (medians).");
out();
out("| Who | Online strength | Flagged | Highest floor won when flagged | Battles when flagged |");
out("| --- | --- | --- | --- | --- |");
const cheaters: [string, (o: number | null) => Player][] = [
  ["Engine on every battle", (o) => cheater(o)],
  ["Engine only past floor 50 (Stockfish's floors) and Very hard", (o) => cheater(o, 1720)],
  ["Engine on, the tower only", (o) => cheater(o, 0, "tower")],
  ["Engine on, Boss alone only (Very hard, 20 battles)", (o) => cheater(o, 0, "alone")],
];
const engineRow = (name: string, online: string, make: () => Player) => {
  const runs = Array.from({ length: PLAYERS }, () => play(make()));
  const fl = runs.filter((r) => r.flagged);
  out(`| ${name} | ${online} | ${((100 * fl.length) / PLAYERS).toFixed(0)}% | ${median(fl.map((r) => r.floorAt)) ?? "–"} | ${median(fl.map((r) => r.battlesAt)) ?? "–"} |`);
};
for (const [name, make] of cheaters) for (const online of [1200, 1600, 2000, null]) engineRow(name, String(online ?? "none"), () => make(online));
engineRow("Engine on every battle", `1200 from 1 or 2 matches (counted as ${Math.min(G.unknownStrength, 1200 + G.thinMargin).toLocaleString("en-US")})`, () => cheater(1200, 0, "both", false));
out();
out("### The tower's gap: honest online, the engine only in the tower");
out();
out("Three climbs in 30 days with the engine on, an honest online strength from 5+ matches: how many are flagged, how far the unflagged get (their median highest floor), and how many of them reach the top floor.");
out();
out("| Online strength | Flagged | Unflagged: median highest floor | Unflagged who won floor 99 (per 1,000 of them all) |");
out("| --- | --- | --- | --- |");
for (const online of [2000, 2200, 2400]) {
  const runs = Array.from({ length: PLAYERS }, () => play(cheater(online, 0, "tower")));
  const free = runs.filter((r) => !r.flagged);
  out(`| ${online} | ${((100 * (PLAYERS - free.length)) / PLAYERS).toFixed(0)}% | ${median(free.map((r) => r.floorAt)) ?? "–"} | ${per1000(free.filter((r) => r.floorAt >= BATTLE_TOWER.floors).length, PLAYERS)} |`);
}
out();
out(`The same edge (${G.edge}) is allowed on Stockfish's floors (51 to ${BATTLE_TOWER.floors}), where Maia's human slips don't help an honest climber: it gives an honest 2,400 a fair chance against the top floors, and so a cheater who is 2,400 online too. A smaller edge there waits for real climbs to measure it from.`);
out();
out("An engine user with a strong online strength (from engine play online too) is the online detection's (the judged matches, the engine pool), not this guard's: the guard weighs results against the strength they show.");
out();

// The delta review of #1088, SF1: cheaters whose online strength rests on 1 to 4 matches, weighed both ways on the same players.
const THIN = [900, 1200, 1500];
out("## A thin online strength: before → now (the same players)");
out();
out(`Flagged per 1,000 in 30 days, each player weighed both ways: counted as ${G.unknownStrength.toLocaleString("en-US")} (before) → ${G.thinMargin} more than the reading, up to ${G.unknownStrength.toLocaleString("en-US")} (now; the delta review of #1088, SF1). Engine users with an online strength from 1 or 2 matches (as read, ${THIN.join(" / ")}), and a keen honest player with one (quick wins rising with the gap: the hardest honest case).`);
out();
out(`| Who | ${THIN.map((t) => `Thin ${t}`).join(" | ")} |`);
out(`| --- | ${THIN.map(() => "---").join(" | ")} |`);
for (const [name, make] of cheaters) out(`| ${name} | ${THIN.map((o) => paired(() => ({ ...make(o), online: [{ strength: o, solid: false }] }))).join(" | ")} |`);
out();
out(`| Honest, from 1 or 2 matches (a 400-point error) | ${STRENGTHS.join(" | ")} |`);
out(`| --- | ${STRENGTHS.map(() => "---").join(" | ")} |`);
out(`| a keen player (60 Boss alone games, 10 climbs), quick wins rising | ${STRENGTHS.map((t) => paired(() => honest(t, 600 * rng(), "thin", "both", { rising: true, keen: true }))).join(" | ")} |`);

console.log(lines.join("\n"));
if (!Object.keys(OVER).length) {
  const file = `${root}reports/boss-guard.md`;
  writeFileSync(file, lines.join("\n") + "\n");
  console.log(`\nwrote ${file}`);
}
