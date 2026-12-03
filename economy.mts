// The economy's supply by player, from the settings.
//   npx tsx economy.mts /absolute/path/to/packages/core/src/settings.ts > tables.md
// Every game number is read from settings.ts. The player profiles, the completion rates and the count of live bosses are this
// review's assumptions, named where they're used.
const path = process.argv[2];
if (!path) throw new Error("Pass the path of packages/core/src/settings.ts");
const S: any = await import(path);
const { XP, PLAY_COINS: PC, QUESTS: Q, COIN_BOOST: CB, LEVEL_CRATE_BONUS: LCB, CRATE_BONUS, BOSS_TOKENS: BT, SHOP, PAYMENTS } = S;

interface Profile { name: string; minutes: number; games: number; wins: number; dailies: number; bossBattles: number; avgBonus: number }
// Assumptions: 15-minute games, half of them won; `dailies` = daily quests finished a day; `avgBonus` = reports/coin-report.md's average player.
const profiles: Profile[] = [
  { name: "Casual, 30 minutes a day", minutes: 30, games: 2, wins: 1, dailies: 1, bossBattles: 0.5, avgBonus: 8 },
  { name: "Regular, 1 hour a day", minutes: 60, games: 4, wins: 2, dailies: 2, bossBattles: 1, avgBonus: 8 },
  { name: "Heavy, 3 hours a day", minutes: 180, games: 12, wins: 6, dailies: 2, bossBattles: 3, avgBonus: 8 },
];
const QUEST_CRATES_FINISHED = 0.75; // the share of crate quests dealt that get finished (a win is needed)
const LIVE_BOSSES = 11; // the bonus pool's 13 crates less the 2 series crates
const RIDE_ODDS = 0.02; // a boss crate's Transcendent box, its only item the ride

const weightSum = Q.daily.reduce((n: number, q: any) => n + q.weight, 0);
const crateQuestShare = Q.daily.filter((q: any) => q.crates).reduce((n: number, q: any) => n + q.weight, 0) / weightSum;
const dailyXp = Q.daily[0].xp;
const weekly = Q.weekly[0];
const boostCoins = CB.minutes * PC.perMinute * (CB.multiplier - 1); // a Coin Boost Crate's extra play coins
const dayCap = PC.perDay + PC.bonusSteps.reduce((n: number, s: any, i: number) => n + (s.upTo - (i ? PC.bonusSteps[i - 1].upTo : 0)) * s.rate, 0);

function day(p: Profile) {
  const xp = p.minutes * XP.perMinute + p.wins * XP.win + XP.dailyBonus + p.dailies * dailyXp + weekly.xp / 7;
  const paying = xp / XP.perLevel / XP.levelRewardEvery; // paying levels a day
  const play = Math.min(PC.perDay, p.minutes * PC.perMinute);
  const earned = p.games * p.avgBonus;
  let bonus = 0;
  let from = 0;
  for (const s of PC.bonusSteps) {
    bonus += Math.max(0, Math.min(earned, s.upTo) - from) * s.rate;
    from = s.upTo;
  }
  const coins = play + bonus + p.dailies * CB.dropChance * boostCoins;
  const keys = paying * XP.levelKeys + (weekly.keys ?? 0) / 7;
  const crates =
    XP.dailyCrates + paying * XP.levelCrates + p.dailies * crateQuestShare * QUEST_CRATES_FINISHED + (weekly.crates ?? 0) / 7 + p.dailies * LCB.dropChance * LCB.levels;
  const tokens = Math.min(BT.cap, Math.min(1, p.bossBattles) + Math.max(0, p.bossBattles - 1) * BT.chance);
  const picks = xp / XP.perLevel / XP.bossCrateEvery;
  return { xp, coins, keys, crates, tokens, picks };
}

const f = (n: number, d = 0) => n.toLocaleString("en-US", { maximumFractionDigits: d, minimumFractionDigits: d });
const cell = (n: number) => f(n, n < 10 ? 1 : 0);
const key = SHOP.prices.key;
const perKey = 1 + CRATE_BONUS.chance;
const out: string[] = [];
out.push("# The economy by player: a day, a week, a month", "");
out.push(
  "Written by `economy.mts` from `packages/core/src/settings.ts`. The profiles are assumptions: 15-minute games, half of them won; the regular and the heavy player finish both dailies, the casual one; 75% of the crate quests dealt get finished; Squads' placement crates, the Welcome Crates and the Weekly Cup are left out.",
  "",
);
out.push(`A bonus crate comes with ${f(CRATE_BONUS.chance * 100)}% of openings, so a key opens ${f(perKey, 2)} crates on average.`, "");
for (const p of profiles) {
  const d = day(p);
  const row = (label: string, v: number) => out.push(`| ${label} | ${cell(v)} | ${cell(v * 7)} | ${cell(v * 30)} |`);
  out.push(`## ${p.name}`, "", "| | A day | A week | A month (30 days) |", "|---|---|---|---|");
  row("XP", d.xp);
  row("Levels", d.xp / XP.perLevel);
  row("Coins earned", d.coins);
  row("Crates in (all Winter)", d.crates);
  row("Keys in", d.keys);
  row(`Today: openings (keys × ${f(perKey, 2)})`, d.keys * perKey);
  row("Today: crates left padlocked", d.crates - d.keys);
  row("Today: coins with nothing to buy", d.coins);
  row(`Shop open, a key ${key} coins: keys the coins buy`, d.coins / key);
  row(`Shop open, a key ${key} coins: crates still padlocked`, Math.max(0, d.crates - d.keys - d.coins / key));
  row("Boss tokens (each a random live boss's)", d.tokens);
  row(`Boss crate picks (every ${XP.bossCrateEvery}th level)`, d.picks);
  out.push("");
}
const reg = day(profiles[1]!);
out.push("## What money buys", "", `| Pack | Coins | Keys at ${key} | Days of a regular's coins | Days at the daily cap (${f(dayCap)}) |`, "|---|---|---|---|---|");
for (const pk of PAYMENTS.packs) out.push(`| $${(pk.cents / 100).toFixed(2)} | ${f(pk.coins)} | ${f(pk.coins / key)} | ${f(pk.coins / reg.coins, 1)} | ${f(pk.coins / dayCap, 1)} |`);
const month = (reg.keys * 30 + (reg.coins * 30) / key) * perKey;
const ten = PAYMENTS.packs.find((x: any) => x.cents === 999);
out.push(
  "",
  `A regular's month with the shop open: about ${f(month)} openings for free. The $9.99 pack adds ${f((ten.coins / key) * perKey)}, ${f((((ten.coins / key) * perKey) / month) * 100)}% more, of the same crate.`,
  "",
);
const perMonth = reg.picks * 30 * RIDE_ODDS + ((reg.tokens * 30) / LIVE_BOSSES) * RIDE_ODDS;
out.push(
  "## A boss's ride",
  "",
  `A boss crate gives its boss's ride ${f(RIDE_ODDS * 100)}% of the time and a Beta Crate item the rest. Tokens drop for a random one of about ${LIVE_BOSSES} live bosses. A regular who wants one boss's ride gets ${f(reg.picks * 30, 1)} picks and ${f((reg.tokens * 30) / LIVE_BOSSES, 1)} of that boss's tokens a month: a ${f(perMonth * 100, 0)}% chance a month, about ${f(1 / perMonth, 0)} months on average, with no ceiling. 50 boss crates still miss it ${f(Math.pow(1 - RIDE_ODDS, 50) * 100)}% of the time. Three tokens of one boss (the shop's first price) take about ${f((3 * LIVE_BOSSES) / reg.tokens, 0)} days.`,
  "",
);
out.push(
  "## The Winter Crate's depth",
  "",
  "Every earned crate is a Winter Crate: 14 items (3 Common, 2 Uncommon, 2 Rare, 4 Epic; 2 Legendary and 1 Mythic behind the 2% Transcendent box). Each Common is 13.3% of openings, each Epic 3.5%. After 70 openings (a regular's month today) a player holds about 9 of each Common and has seen every Epic with about 92% likelihood each; from there almost every opening is a copy.",
);
console.log(out.join("\n"));
