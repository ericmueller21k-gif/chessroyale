// Tower shop v2: the economy sim (docs/ideas/tower-shop-v2.md). Plain numbers, no engine: it simulates climbs with the items'
// weights, prices and estimated strengths, and prints the tables the design quotes.
// Run: node mockups/tower-shop-v2/economy-sim.mjs > mockups/tower-shop-v2/economy-sim.out.md
//
// The model (every number here is a first guess the design names, to tune from play):
// - A floor is won with p(f) = 1 / (1 + e^((f - wall) / 5)): `wall` is the floor a climber wins half the time. Floors 1 to 6 are
//   won at least 90% (the careless draw, reports/tower-sim.md). Typical's wall 15 matches the 1500 bot's careless climb (median 13.5
//   floors won, out on 13 to 17).
// - Tickets: a won floor pays base(f) (5 on floors 1 to 20, then +1 every 20 floors) plus best-move tickets: each of about 25 of your
//   moves after move 8 qualifies 12.5% of the time (gap 10 points, measured: best-move-gap.out.md) and you find it with the
//   climber's `find`; at most 3 a floor. A lost floor pays nothing.
// - 2 lives (the third loss ends the climb), +1 with Extra Life (one a climb, used when bought).
// - An item in a floor: in a floor heading for a loss it's used (or lands) with `landLose` and then turns the loss into a win with
//   `flip` = min(0.6, 0.09 x its strength in pawns); in a floor heading for a win it's spent anyway with `landWin`. Unused, it stays.
// - The climber visits the seal after every floor: looks at 3, buys the best value it can (strength per ticket, while it holds
//   fewer than 3 and the rules allow), refreshes once for free and buys again if it can.

const SEED = 20261206;
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------- The items (the design's table; strength in pawns of advantage when it's used or lands) ----------------
// use: "start" (at the floor's start, by itself), "self" (lands by itself when its rule holds), "king" (you use it from the God King's menu)
const PIECE = { landLose: 0.55, landWin: 0.15 };
const KING = { landLose: 0.9, landWin: 0.4 };
const START = { landLose: 1, landWin: 1 };
export const ITEMS = [
  { id: "extra-time", name: "Extra Time", tier: "common", weight: 10, price: 4, unlock: 0, use: "king", g: 0.2, ...KING },
  { id: "spyglass", name: "Spyglass", tier: "common", weight: 10, price: 4, unlock: 0, use: "start", g: 0.3, ...START },
  { id: "cleanse", name: "Cleanse", tier: "common", weight: 16, price: 6, unlock: 0, use: "king", g: 0.7, ...KING },
  { id: "hush", name: "Hush", tier: "common", weight: 10, price: 6, unlock: 0, use: "king", g: 0.5, ...KING },
  { id: "extra-pawn", name: "Extra Pawn", tier: "common", weight: 14, price: 8, unlock: 0, use: "self", g: 1.0, landLose: 0.95, landWin: 0.85 },
  { id: "slow-start", name: "Slow Start", tier: "common", weight: 10, price: 8, unlock: 0, use: "start", g: 0.6, ...START },
  { id: "extra-strike", name: "Extra Strike", tier: "common", weight: 10, price: 8, unlock: 0, use: "king", g: 0.6, ...KING },
  { id: "roadblock", name: "Roadblock", tier: "uncommon", weight: 8, price: 8, unlock: 3, use: "king", g: 0.6, ...KING },
  { id: "freeze", name: "Freeze", tier: "uncommon", weight: 8, price: 10, unlock: 3, use: "king", g: 0.8, ...KING },
  { id: "lullaby", name: "Lullaby", tier: "uncommon", weight: 8, price: 10, unlock: 5, use: "king", g: 0.8, ...KING },
  { id: "sleepy-bosses", name: "Sleepy Bosses", tier: "uncommon", weight: 8, price: 10, unlock: 5, use: "start", g: 0.8, ...START },
  { id: "pawn-pair", name: "Pawn Pair", tier: "uncommon", weight: 6, price: 14, unlock: 5, use: "self", g: 1.8, landLose: 0.95, landWin: 0.85 },
  { id: "second-stand", name: "Second Stand", tier: "uncommon", weight: 5, price: 15, unlock: 8, use: "self", g: 1.5, landLose: 0.6, landWin: 0.15 },
  { id: "reinforcement-bishop", name: "Reinforcement Bishop", tier: "uncommon", weight: 5, price: 22, unlock: 5, use: "self", g: 3, ...PIECE },
  { id: "comeback-knight", name: "Comeback Knight", tier: "uncommon", weight: 5, price: 22, unlock: 10, use: "self", g: 3, ...PIECE },
  { id: "dice-block", name: "Dice Block", tier: "rare", weight: 4, price: 28, unlock: 5, use: "king", g: 1.5, landLose: 0.9, landWin: 0.7 },
  { id: "crystal-ball", name: "Crystal Ball", tier: "rare", weight: 3, price: 30, unlock: 10, use: "king", g: 1.5, ...KING, holdMax: 1 },
  { id: "reserve-rook", name: "Reserve Rook", tier: "rare", weight: 3, price: 35, unlock: 10, use: "self", g: 4.5, landLose: 0.4, landWin: 0.08 },
  { id: "extra-life", name: "Extra Life", tier: "rare", weight: 2, price: 45, unlock: 10, use: "bought", g: 0, perClimb: 1 },
  { id: "queens-return", name: "Queen's Return", tier: "very rare", weight: 1, price: 60, unlock: 15, use: "self", g: 7, landLose: 0.45, landWin: 0.05, perClimb: 1 },
];
for (const it of ITEMS) it.flip = Math.min(0.6, 0.09 * it.g);
const BY_ID = Object.fromEntries(ITEMS.map((i) => [i.id, i]));

// The weights grow deeper in the tower for the rarer tiers ("and it scales"): x (1 + floor / k).
const TIER_K = { common: Infinity, uncommon: 100, rare: 50, "very rare": 33 };
const weightAt = (it, floor) => it.weight * (1 + floor / TIER_K[it.tier]);

const SHOW = 3;
const HOLD = 3;
const LIVES = 2;
const FLOORS = 99;
const base = (f) => 5 + Math.floor((f - 1) / 20);
const BEST = { moves: 25, share: 0.125, cap: 3 };

const PROFILES = [
  { name: "casual (about 1000)", wall: 11, find: 0.25 },
  { name: "typical (about 1500)", wall: 15, find: 0.3 },
  { name: "strong (about 2000)", wall: 30, find: 0.4 },
  { name: "expert (about 2400)", wall: 55, find: 0.5 },
  { name: "top (beats the Stockfish floors)", wall: 85, find: 0.6 },
];
const pWin = (f, wall) => Math.max(f <= 6 ? 0.9 : 0, 1 / (1 + Math.exp((f - wall) / 5)));

function bestMoves(r, find) {
  let n = 0;
  for (let i = 0; i < BEST.moves; i++) if (r() < BEST.share * find) n++;
  return Math.min(BEST.cap, n);
}

// The seal's counter: SHOW items drawn by weight from the items unlocked for you, the refresh SHOW more from the rest.
function draw(r, floor, best, exclude = new Set()) {
  const pool = ITEMS.filter((i) => i.unlock <= best && !exclude.has(i.id));
  const out = [];
  while (out.length < SHOW && pool.length) {
    const tot = pool.reduce((s, i) => s + weightAt(i, floor), 0);
    let x = r() * tot;
    let k = 0;
    while (k < pool.length - 1 && (x -= weightAt(pool[k], floor)) > 0) k++;
    out.push(pool.splice(k, 1)[0]);
  }
  return out;
}

function canBuy(it, s) {
  if (s.tickets < it.price) return false;
  if (it.use === "bought") return (s.climbBought[it.id] ?? 0) < (it.perClimb ?? Infinity) && s.lost > 0;
  if (s.held.length >= HOLD) return false;
  if (it.holdMax && s.held.filter((h) => h === it.id).length >= it.holdMax) return false;
  if (it.perClimb && (s.climbBought[it.id] ?? 0) >= it.perClimb) return false;
  return true;
}
// The climber's taste: an Extra Life once a life is spent, else the most turned losses per ticket.
// A spender buys the most turned losses per ticket; a saver buys only the strong ones (it turns 10% of losses or more, or an Extra
// Life), the strongest first, and keeps its tickets otherwise.
const turns = (it) => (it.use === "bought" ? 1 : it.landLose * it.flip);
const value = (it) => (it.use === "bought" ? 1 : turns(it) / it.price);
function buyFrom(shown, s, stats, policy) {
  const ok = shown
    .filter((i) => canBuy(i, s) && (policy !== "saver" || turns(i) >= 0.1))
    .sort((a, b) => (policy === "saver" ? turns(b) - turns(a) : value(b) - value(a)));
  if (!ok.length) return;
  const it = ok[0];
  s.tickets -= it.price;
  s.climbBought[it.id] = (s.climbBought[it.id] ?? 0) + 1;
  stats.bought[it.id] = (stats.bought[it.id] ?? 0) + 1;
  stats.spent += it.price;
  if (it.use === "bought") s.extraLives++;
  else s.held.push(it.id);
}

/** One climb. opts.shop false: no shop; opts.free: this item carried into every floor for free. */
function climb(r, prof, s, stats, opts) {
  let won = 0;
  s.lost = 0;
  s.extraLives = 0;
  s.climbBought = {};
  for (let f = 1; f <= FLOORS; f++) {
    if (opts.free && !s.held.includes(opts.free)) s.held.push(opts.free);
    const p = pWin(f, prof.wall);
    let win = r() < p;
    const used = new Set();
    for (const id of s.held) {
      if (used.has(id)) continue; // one of each item a floor
      const it = BY_ID[id];
      if (!win && r() < it.landLose) {
        used.add(id);
        if (r() < it.flip) win = true;
      } else if (win && !used.has(id) && r() < it.landWin) used.add(id);
    }
    if (used.size) {
      stats.helpedFloors++;
      for (const id of used) {
        s.held.splice(s.held.indexOf(id), 1);
        if (id === "crystal-ball") stats.ballFloors++;
      }
    }
    stats.floors++;
    if (win) {
      won = f;
      const t = base(f) + bestMoves(r, prof.find);
      s.tickets += t;
      stats.earned += t;
    } else {
      s.lost++;
      if (s.lost > LIVES + s.extraLives) break;
    }
    if (opts.shop !== false && f < FLOORS) {
      const best = Math.max(s.best, won);
      const first = draw(r, f + 1, best);
      for (const i of first) if (i.id === "queens-return") stats.queenSeen++;
      buyFrom(first, s, stats, opts.policy);
      const again = draw(r, f + 1, best, new Set(first.map((i) => i.id)));
      for (const i of again) if (i.id === "queens-return") stats.queenSeen++;
      buyFrom(again, s, stats, opts.policy);
    }
  }
  s.best = Math.max(s.best, won);
  return won;
}

function run(prof, { accounts = 2000, climbs = 10, shop = true, free = null, policy = "spender" } = {}) {
  const r = rng(SEED + prof.wall * 7 + (free ? free.length * 131 : 0) + (shop ? 1 : 0) + (policy === "saver" ? 3 : 0));
  const stats = { bought: {}, spent: 0, earned: 0, floors: 0, helpedFloors: 0, ballFloors: 0, queenSeen: 0 };
  const wonList = [];
  for (let a = 0; a < accounts; a++) {
    const s = { tickets: 0, held: [], best: 0 };
    for (let c = 0; c < climbs; c++) {
      if (free) s.held = [];
      wonList.push(climb(r, prof, s, stats, { shop, free, policy }));
    }
  }
  wonList.sort((a, b) => a - b);
  const mean = wonList.reduce((x, y) => x + y, 0) / wonList.length;
  return { stats, median: wonList[Math.floor(wonList.length / 2)], mean, climbs: wonList.length, p90: wonList[Math.floor(wonList.length * 0.9)] };
}

const fmt = (x, d = 1) => x.toFixed(d);
const out = [];
const say = (s = "") => out.push(s);

say("# Tower shop v2: the economy sim's output");
say();
say(`Seed ${SEED}. 2,000 accounts a climber, 10 climbs each, tickets kept between climbs. node mockups/tower-shop-v2/economy-sim.mjs`);
say();
say("## 1. Tickets a won floor");
say();
say("| Floors | Win | Best moves, typical (finds 30%) | Best moves, strong (finds 45%) | A floor's most |");
say("| --- | --- | --- | --- | --- |");
{
  const r = rng(SEED);
  const mean = (find) => {
    let t = 0;
    for (let i = 0; i < 20000; i++) t += bestMoves(r, find);
    return t / 20000;
  };
  const mt = mean(0.3);
  const ms = mean(0.45);
  for (const [a, b] of [[1, 20], [21, 40], [41, 60], [61, 80], [81, 99]])
    say(`| ${a} to ${b} | ${base(a)} | +${fmt(mt, 2)} | +${fmt(ms, 2)} | ${base(a) + 3} |`);
}
say();
say("## 2. What a climber has earned on reaching a floor, spending nothing (all floors before it won)");
say();
say("| Reaching floor | Typical (finds 30%) | Strong (finds 45%) | Every best move found (3 a floor) | Crystal Balls that buys (30 each) |");
say("| --- | --- | --- | --- | --- |");
for (const n of [10, 30, 60, 99]) {
  let b = 0;
  for (let f = 1; f < n; f++) b += base(f);
  const t = b + (n - 1) * 0.92;
  const st = b + (n - 1) * 1.34;
  const mx = b + (n - 1) * 3;
  say(`| ${n} | ${Math.round(t)} | ${Math.round(st)} | ${mx} | ${Math.floor(mx / 30)} over ${n - 1} floors (${fmt(mx / 30 / (n - 1), 2)} a floor at most) |`);
}
say();
say("## 3. Climbs with and without the shop");
say();
say("A spender buys the most help per ticket at every visit; a saver buys only the strong items and keeps its tickets otherwise.");
say();
say("| Climber | Buys like | Floors won a climb, no shop: median (mean) | With the shop: median (mean) | 90th percentile | Tickets earned a climb | Spent a climb | Floors with an item used | Floors with a Crystal Ball |");
say("| --- | --- | --- | --- | --- | --- | --- | --- | --- |");
const results = {};
const POLICIES = ["spender", "saver"];
for (const policy of POLICIES) {
  for (const prof of PROFILES) {
    const none = run(prof, { shop: false });
    const shop = run(prof, { policy });
    results[policy + prof.name] = shop;
    const s = shop.stats;
    say(
      `| ${prof.name} | ${policy} | ${none.median} (${fmt(none.mean)}) | ${shop.median} (${fmt(shop.mean)}) | ${shop.p90} | ${fmt(s.earned / shop.climbs, 0)} | ${fmt(s.spent / shop.climbs, 0)} | ${fmt((100 * s.helpedFloors) / s.floors, 0)}% | ${fmt((100 * s.ballFloors) / s.floors, 1)}% |`,
    );
  }
}
say();
say("## 4. What each climber buys (items a climb)");
say();
const cols = POLICIES.flatMap((pol) => PROFILES.map((p) => [pol, p]));
say(`| Item | ${cols.map(([pol, p]) => `${p.name.split(" ")[0]} ${pol}`).join(" | ")} |`);
say(`| --- | ${cols.map(() => "---").join(" | ")} |`);
for (const it of ITEMS) say(`| ${it.name} | ${cols.map(([pol, p]) => fmt((results[pol + p.name].stats.bought[it.id] ?? 0) / results[pol + p.name].climbs, 2)).join(" | ")} |`);
say();
say(`Queen's Return seen on the counter (or its refresh), a climb: ${PROFILES.map((p) => `${p.name.split(" ")[0]} ${fmt(results["spender" + p.name].stats.queenSeen / results["spender" + p.name].climbs, 2)}`).join(", ")}.`);
say();
say("## 5. Each item's strength in floors: carried free into every floor (a new one as soon as it's used), against none");
say();
say("Typical and strong climbers, 2,000 climbs each from a first climb (best floor 0, so every item counts as unlocked here).");
say();
say("| Item | Strength (pawns, estimate) | Turns a loss (when used in one) | Typical: floors won a climb, mean | Typical: + floors | Strong: + floors |");
say("| --- | --- | --- | --- | --- | --- |");
{
  const tp = PROFILES[1];
  const sp = PROFILES[2];
  const baseT = run(tp, { accounts: 2000, climbs: 1, shop: false }).mean;
  const baseS = run(sp, { accounts: 2000, climbs: 1, shop: false }).mean;
  for (const it of ITEMS) {
    if (it.use === "bought") continue;
    const t = run(tp, { accounts: 2000, climbs: 1, shop: false, free: it.id }).mean;
    const s = run(sp, { accounts: 2000, climbs: 1, shop: false, free: it.id }).mean;
    say(`| ${it.name} | ${it.g} | ${fmt(100 * it.flip, 0)}% | ${fmt(t)} | ${t - baseT >= 0 ? "+" : ""}${fmt(t - baseT)} | ${s - baseS >= 0 ? "+" : ""}${fmt(s - baseS)} |`);
  }
  // Extra Life: one more life every climb.
  const lifeRun = (prof) => {
    const r = rng(SEED + 99);
    let tot = 0;
    for (let a = 0; a < 2000; a++) {
      let lost = 0;
      let won = 0;
      for (let f = 1; f <= FLOORS; f++) {
        if (r() < pWin(f, prof.wall)) won = f;
        else if (++lost > LIVES + 1) break;
      }
      tot += won;
    }
    return tot / 2000;
  };
  const lt = lifeRun(tp);
  const ls = lifeRun(sp);
  say(`| Extra Life | a life | | ${fmt(lt)} | +${fmt(lt - baseT)} | +${fmt(ls - baseS)} |`);
  say();
  say(`No item: typical ${fmt(baseT)} floors won a climb, strong ${fmt(baseS)}.`);
}
say();
say("## 6. The counter's odds (a slot, from the items unlocked; at floor 1 with every item unlocked, and at floor 60)");
say();
say("| Item | Tier | Weight | A slot at floor 1 | A slot at floor 60 | Seen in a visit (6 looks) at floor 60 |");
say("| --- | --- | --- | --- | --- | --- |");
{
  const tot1 = ITEMS.reduce((s, i) => s + weightAt(i, 1), 0);
  const tot60 = ITEMS.reduce((s, i) => s + weightAt(i, 60), 0);
  const r = rng(SEED + 5);
  const seen = {};
  const N = 20000;
  for (let k = 0; k < N; k++) {
    const a = draw(r, 60, 99);
    const b = draw(r, 60, 99, new Set(a.map((i) => i.id)));
    for (const i of [...a, ...b]) seen[i.id] = (seen[i.id] ?? 0) + 1;
  }
  for (const it of ITEMS)
    say(`| ${it.name} | ${it.tier} | ${it.weight} | ${fmt((100 * weightAt(it, 1)) / tot1)}% | ${fmt((100 * weightAt(it, 60)) / tot60)}% | ${fmt((100 * (seen[it.id] ?? 0)) / N, 0)}% |`);
}
console.log(out.join("\n"));
