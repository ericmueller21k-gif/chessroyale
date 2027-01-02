import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { t as shown } from "../src/i18n/index.ts";
import { describe, expect, it, vi } from "vitest";
import { CHROMAS, TRADES, TRACKERS, FORGE_LINES, BOSS_ROSTER, BUY_LINES, CLAW, CROWD_MIDGAME, CROWD_VOTES, LADDER, LEAVES, MODE_RANKS, PAYMENTS, PLAY_COINS, RANKED_1V1, SHOP, SOLO_PAY, SQUADS, SUPPORT_EMAIL, WEEKLY_CUP, XP, adminFirst, BOSS_ADMIN_FIRST, BOSS_CRATES, controlLabel, dollars, isPlayable, keyPrice, offerLine, offerPrice, shopBossCrates, zoneControl } from "@chessroyale/core";
import { clockLabel } from "@chessroyale/chess/squads";
import { CREDITS, HANDBOOK_DEFAULTS, HANDBOOK_INTRO, handbookAnchors, handbookPage, handbookPlainText, handbookSections, scoresheets } from "../src/handbook/content.ts";
import { anchorsOf, inlineText, linksOf, parse, plainText } from "../src/handbook/markdown.ts";
import { OLD_FAQ_IDS, PAGE_PATHS, handbookPathOf, handbookTarget } from "../src/handbook/route.ts";
import { powersLine } from "../src/power-words.ts";
import { COIN_WORDS, count, gamesOfPlay, price } from "../src/payments.ts";
import { Contact, Privacy, SALES_KEEP_YEARS, Terms, Updated } from "../src/screens/Legal.tsx";

// (The form keeps state, which needs a real page: e2e/contact.spec.ts. The words around it are read here.)
vi.mock("../src/components/ContactForm.tsx", () => ({ ContactForm: () => null }));

/**
 * The HunChess Handbook (Eric, Dec 1; docs/decisions/2026-12-01-handbook.md): Chess first first, then the live modes, bosses, fair
 * play, crates and XP, then the privacy policy and the terms; short, what a player needs and never how we do it; every number from the
 * settings; the old FAQ and legal addresses land on their sections.
 */
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const page = handbookPage();
const text = (id: string) => plainText(page.sections.find((s) => s.id === id)!.blocks);

describe("the Handbook's contents", () => {
  it("Chess first comes first, then the modes, bosses, fair play, crates, XP, prices and refunds; the privacy policy, the terms and Contact close it", () => {
    expect(page.toc.map((t) => t.id)).toEqual(["chess-first", "ranked", "crowd", "squads", "weekly-cup", "bosses", "fair-play", "crates", ...(TRACKERS.enabled ? ["scoresheets"] : []), ...(TRADES.enabled ? ["trades"] : []), "xp", "prices", "refunds", "privacy", "terms", "contact"]);
  });

  it("Chess first is the director's text for Eric (Dec 1) with Rank Protection's (Dec 2) and AntiCheat's two points under their own headings (Dec 3: the landing's Read more opens them), at most 410 words, and names no engine or signal", () => {
    const t = text("chess-first");
    expect(words(t)).toBeGreaterThanOrEqual(150);
    // (350 until Dec 3: the landing's detail moved here, AntiCheat's two points with it.)
    expect(words(t)).toBeLessThanOrEqual(410);
    expect(anchorsOf(page.sections.find((s) => s.id === "chess-first")!.blocks)).toEqual(["anticheat", "rank-protection"]);
    for (const claim of ["HunChess AntiCheat", "getting help only now and then still adds up", "an engine's second and third choices"]) expect(t).toContain(claim);
    for (const claim of ["Rank Protection", "you get every point back", "1 v 1 is just chess", "Team modes are real chess too", "Bosses are fun and balanced on purpose", "We test everything before it ships", "Two engines work together", "Fair play is protected in layers", "We know how real players at every level play, from millions of games", "Play that falls far outside that, in one game or over many, is flagged automatically", "Nothing is pay-to-win", "Every ban can be appealed", "It acts on obvious cheaters by itself, without waiting for anyone", "A ban covers the player's email or Google account too"]) expect(t).toContain(claim);
    // (50 v 50 and Squads have had ranks since Dec 5: MODE_RANKS_LIVE.)
    expect(t).not.toContain("ranked yet");
    // (Eric, Dec 1: never which signals, nor where the checks run.)
    expect(t).not.toMatch(/timing|tab|device|browser|phone|computer/i);
    // (Eric, Dec 1: "world class" can't be claimed.)
    expect(t.toLowerCase()).not.toContain("world class");
  });

  it("is short: a third of the FAQ's words or less (19,739 on Dec 1), legal sections apart", () => {
    expect(words(handbookPlainText())).toBeLessThan(19_739 / 3);
  });

  it("every link inside it jumps to an anchor that exists, and every anchor is unique", () => {
    const anchors = handbookAnchors(page);
    expect(new Set(anchors).size).toBe(anchors.length);
    for (const s of page.sections) for (const href of linksOf(s.blocks).filter((h) => h.startsWith("#"))) expect(anchors, `${s.id}: ${href}`).toContain(href.slice(1));
  });

  it("reads short and plain (Eric, Dec 1): no em dashes, no \"isn't X: it's Y\", no point over 60 words", () => {
    for (const s of page.sections) {
      const t = plainText(s.blocks);
      expect(t, s.id).not.toMatch(/—|isn't an? [^.]*: it's/);
      for (const b of s.blocks) if (b.kind === "list") for (const it of b.items) expect(words(inlineText(it)), `${s.id}: ${inlineText(it)}`).toBeLessThanOrEqual(60);
    }
  });

  it("a point can have sub-points (an indented \"- \"), kept under it", () => {
    const [b] = parse("- **One.**\n  - a\n  - b\n- Two.");
    expect(b!.kind === "list" && b!.items.map(inlineText)).toEqual(["One.", "Two."]);
    expect(b!.kind === "list" && b!.subs?.[0]?.map(inlineText)).toEqual(["a", "b"]);
    expect(plainText(parse("- One.\n  - a"))).toBe("- One.\n  - a");
  });

  it("leaves no markup or merge markers in the words", () => {
    for (const s of handbookSections()) {
      expect(s.body).not.toMatch(/^(<<<<<<<|=======|>>>>>>>)/m);
      const t = plainText(parse(s.body));
      expect(t, s.id).not.toMatch(/\*\*|\]\(|undefined|NaN/);
    }
  });
});

describe("the Handbook says what, never how (Eric, Dec 1)", () => {
  const own = page.sections.map((s) => plainText(s.blocks)).join("\n");
  it("nothing that isn't live for players: no Mercenary, no Auto chess, no Classic's 8 boards", () => {
    expect(own).not.toMatch(/Mercenary|Auto chess|8 boards|admin/i);
  });

  it("no engine internals: no engine names (but the credits), depths, thresholds or which device checks a move", () => {
    expect(own).not.toMatch(/Maia|Stockfish|centipawn|depth|nodes|temperature|threshold|handover|judge/i);
    // (A device is named only as cheating: another device's help. Crates are opened by our server.)
    expect(own.match(/[^.]*\bdevices?\b[^.]*\./gi)?.map((x) => x.trim())).toEqual([
      "- Help from an engine, another device or another person is cheating.",
      // (And a new device's wait to trade, once trading is open.)
      ...(TRADES.enabled ? [expect.stringMatching(/^A device can trade \d+ days after you sign in on it, /)] : []),
    ]);
    expect(text("crates")).toContain("Our server opens every crate.");
  });

  it("never tells of the Hidden Boss, and of a boss unlocked by a win only to whoever has unlocked him (Eric, Dec 26)", () => {
    expect(own).not.toMatch(/hidden boss|Recluse/i);
    expect(own).not.toMatch(/The Stranger|\*\*Santa\*\*|^- Santa:|to unlock him/m);
    const known = handbookPlainText({ ...HANDBOOK_DEFAULTS, unlocked: ["stranger"] });
    expect(known).toMatch(/The Stranger: /);
    expect(known).not.toMatch(/Santa: /);
    expect(handbookPlainText({ ...HANDBOOK_DEFAULTS, unlocked: ["santa"] })).toMatch(/Santa: /);
  });
});

describe("Rank Protection says what's true (Dec 3, the ranked audit's section 2)", () => {
  it("points come back from a player later banned for cheating, never a promise about every rating point", () => {
    const t = text("chess-first");
    expect(t).toContain("If you lose rank points to a player who is later banned for cheating, you get every point back.");
    expect(t).not.toContain("we later confirm was cheating");
  });
});

describe("1 v 1 says the queue includes our practice players (Dec 3, the review's M1: resident games stay rated; the delta's M1: on the ladder)", () => {
  it("the Handbook's 1 v 1 section says so, and no longer calls every opponent a person", () => {
    const t = text("ranked");
    expect(t).toContain("The queue also includes computer practice players we run. They can move your rank like any opponent, and they appear on the ladder.");
    expect(t).not.toContain("against one person");
  });
});

describe("the Handbook's numbers come from the settings", () => {
  it("1 v 1's time controls, its default, the dodge's costs and lockouts", () => {
    const t = text("ranked");
    for (const z of ["bullet", "blitz", "rapid"] as const) expect(t).toContain(controlLabel(zoneControl(z, RANKED_1V1)));
    expect(t).toContain(`a dodge: ${LEAVES.dodgeRp[0]} RP, then ${LEAVES.dodgeRp.at(-1)} RP`);
    const other = handbookPage({ ...HANDBOOK_DEFAULTS, leaves: { ...LEAVES, dodgeRp: [7, 9], leaveRp: 12 } });
    const o = plainText(other.sections.find((s) => s.id === "ranked")!.blocks);
    expect(o).toContain("a dodge: 7 RP, then 9 RP");
    expect(o).toContain("costs 12 RP on top of the loss");
    // (Season 1 as it is today, Dec 3: no seasons are stored, nothing ends or fades yet.)
    expect(t).toContain(`This is Season ${LADDER.season}. It has no end date yet`);
    // (The same person's daily limit and new accounts' half, Dec 3: RANKED_1V1.pair, newAccounts.)
    expect(t).toContain(`Only your first ${RANKED_1V1.pair.gamesPerDay} games a day against the same person are ranked`);
    expect(t).toContain(`more than ${RANKED_1V1.pair.pointsPerDay} RP`);
    // (All new accounts together, #1195's review S5: newAccounts.pointsPerDay; a net since its delta review's M2.)
    expect(t).toContain(`Games against such accounts can earn you at most ${RANKED_1V1.newAccounts.pointsPerDay} RP a day, counting what you lose to them.`);
    expect(t).toContain(`Once you've played ${RANKED_1V1.newAccounts.games} ranked games, a game against an account with fewer moves your rank half as much`);
  });

  it("50 v 50's three votes in the game's own words, with their defaults", () => {
    const t = text("crowd");
    for (const v of CROWD_VOTES) {
      expect(t).toContain(v.title);
      for (const o of v.options) expect(t).toContain(o.label);
      expect(t).toContain(`No vote means ${v.options[v.defaultOption]!.label}.`);
    }
  });

  it("50 v 50's two votes during the game, with Extra time's numbers from the settings (CROWD_MIDGAME, Eric, Dec 3)", () => {
    const t = text("crowd");
    expect(t).toContain("Two more votes come during the game, and only the players still in vote.");
    expect(t).toContain("The choice doesn't change anyone's score.");
    expect(t).toContain("After each cut, everyone still in keeps half of their score.");
    const other = handbookPage({ ...HANDBOOK_DEFAULTS, crowd: { ...HANDBOOK_DEFAULTS.crowd, crowdCarry: 0.4 } }).sections.find((s) => s.id === "crowd")!;
    expect(other.body).toContain("keeps 40% of their score.");
    expect(t).toContain(`When 4 are left on each side, you vote on the time: keep it the same, double it, or give each player ${CROWD_MIDGAME.extraTimes} extra ${CROWD_MIDGAME.extraSeconds}-second periods`);
  });

  it("50 v 50's and Squads' own ranks and their leaving costs (R2, Dec 5), every number from MODE_RANKS and LEAVES", () => {
    for (const [id, name, mode] of [["crowd", "50 v 50", "crowd"], ["squads", "Squads", "squads"]] as const) {
      const t = text(id);
      expect(t).toContain("has a rank of its own, on the same tiers as 1 v 1.");
      expect(t).toContain(`our first ${MODE_RANKS[mode].placements} matches place you.`);
      expect(t).toContain(`costs ${LEAVES.leaveRp} RP more. Leave ${LEAVES.lockAt} of your last ${LEAVES.window} ranked matches and ${name} is locked for ${LEAVES.lockHours} hours.`);
    }
    const other = handbookPage({ ...HANDBOOK_DEFAULTS, leaves: { ...LEAVES, leaveRp: 12, lockAt: 6, lockHours: 12 }, modeRanks: { ...MODE_RANKS, crowd: { ...MODE_RANKS.crowd, placements: 5 } } });
    const o = plainText(other.sections.find((s) => s.id === "crowd")!.blocks);
    expect(o).toContain("Your first 5 matches place you.");
    expect(o).toContain("costs 12 RP more. Leave 6 of your last 20 ranked matches and 50 v 50 is locked for 12 hours.");
  });

  it("Squads' clocks and tokens", () => {
    const t = text("squads");
    for (const c of SQUADS.clocks) expect(t).toContain(clockLabel(c));
    expect(t).toContain(`${SQUADS.tokens.perMatch} same-move tokens`);
  });

  it("the Weekly Cup's official rules (the legal call; review S4; the audit's promises, Dec 3): who runs it, the minimum and the early end, the tiebreaks in order, the prize floor, prizes that never go down, payment after the checks and a person's review, disqualification, no cash value, cancel or move (a running one too), public results; the event's page links to them", () => {
    expect(handbookAnchors(page)).toContain("weekly-cup-rules");
    const t = text("weekly-cup");
    for (const claim of [
      "HunChess LLC runs the Weekly Cup",
      `At least ${WEEKLY_CUP.minEntrants} players must check in`,
      "An event ends early when no pairing without a rematch is left.",
      "Buchholz Cut 1, then Buchholz, then Sonneborn-Berger, then the most games won, and then, if they have all played each other, the points they scored in those games.",
      "To win a prize you must finish at least one game played over the board and score more than 0 points.",
      "The prizes never go down once sign-up opens.",
      `Prizes are paid once the fair-play checks are done and a person at HunChess has reviewed the results. The checks take up to ${WEEKLY_CUP.holdHours} hours.`,
      "If the prizes are already paid, a player who moves up gets the difference, and the other players keep what they were paid.",
      "no cash value",
      "We may cancel or move a week's event before it starts",
      "a canceled event pays no prizes",
      `You can offer a draw from move ${WEEKLY_CUP.drawFromMove}. A game can still end in a draw sooner by repetition`,
      "show publicly on the event's standings and in Past winners",
    ])
      expect(t).toContain(claim);
    // (No time is promised that a person's sign-off can't keep: the old "within 72 hours of the end" and "usually within a day" are gone.)
    expect(t).not.toContain("hours of the end");
    expect(t).not.toContain("within a day");
    const ui = readFileSync(fileURLToPath(new URL("../src/events/EventsUI.tsx", import.meta.url)), "utf8");
    const app = readFileSync(fileURLToPath(new URL("../src/App.tsx", import.meta.url)), "utf8");
    expect(ui).toContain('t("events.readRules")');
    expect(shown("events.readRules")).toBe("Read the full Weekly Cup rules");
    expect(app).toContain('onRules={() => nav.handbook("weekly-cup-rules")}');
  });

  it("every boss a player can meet, with the boss menu's words for its powers; none for admins first", () => {
    const t = text("bosses");
    for (const b of BOSS_ROSTER.filter(isPlayable)) expect(t).toContain(`${b.name}: ${powersLine(b)}.`);
    for (const b of BOSS_ROSTER.filter((x) => adminFirst(x))) expect(t).not.toContain(`${b.name}:`);
  });

  it("XP's coins (the review of #1204, N4): no line says every game that earns XP earns coins, and a level that waits says how it's paid", () => {
    const t = text("xp");
    expect(t).not.toMatch(/(^|\n|- )Games that earn XP also earn coins/);
    expect(t).toContain(`Most games that earn XP also earn coins, up to ${PLAY_COINS.perDay} a day, with a bonus for wins.`);
    expect(t).toContain("A level you reach in one of these games gives its rewards in a later game that earns full coins");
    // (Beside "10 moves or more" earning XP: the streak asks for more of your own.)
    expect(t).toContain(`Your first game each day with ${XP.dailyMinMoves} or more moves of your own gives`);
    expect(t).toContain("Play one of those every day to build a day streak.");
    // (Solo games' small allowance, Dec 5.)
    expect(t).toContain(`earn XP, your daily crate and up to ${SOLO_PAY.coinsPerDay} coins a day, but no boss tokens.`);
  });

  it("every crate's odds (the terms promise them here)", () => {
    const crates = page.sections.find((s) => s.id === "crates")!;
    const tables = crates.blocks.filter((b) => b.kind === "table");
    expect(tables.map((b) => (b.kind === "table" ? inlineText(b.head[0]!) : ""))).toEqual(["Box", "Color", "Purity"]);
    expect(text("crates")).toContain("The Mythic Crate is all Transcendent spins");
    // (The boss crates' column and their rider tile, Dec 5: Common 38%, Rider 2%, the five rides and the boss ride's colors.)
    const box = tables[0]!;
    const rows = box.kind === "table" ? box.rows.map((r) => r.map(inlineText)) : [];
    expect(box.kind === "table" && box.head.map(inlineText).at(-1)).toBe("Boss crates");
    // (The Spring Crate's column, Dec 17: Winter's odds.)
    expect(box.kind === "table" && box.head.map(inlineText)).toEqual(["Box", "Beta Crate · Series 001", "Winter Crate · Series 1", "Spring Crate · #1", "Boss crates"]);
    expect(rows.find((r) => r[0] === "Common")).toEqual(["Common", "40%", "40%", "40%", "38%"]);
    expect(rows.find((r) => r[0] === "Rider")).toEqual(["Rider", "–", "–", "–", "2%"]);
    expect(text("crates")).toContain("The Spring Crate's items come from no other crate. The Carrot Sword comes in its own colors: Orange 80%, Yellow 10% or Purple 10%.");
    expect(text("crates")).toContain("Landing on Rider gives one of 5 rides, each equally likely: Shopping Cart, Robo Vac, Magic Carpet, Skateboard and Rocket.");
    expect(text("crates")).toContain("A boss's ride from its own crate always comes in Pearl, Rainbow, Gold Leaf, Aurora or Galaxy, each equally likely, and Rainbow, Gold Leaf, Aurora and Galaxy come from no other crate.");
  });

  it("a boss crate with more than one ride (Dec 30): its line only once a boss players can meet has one, never while he's in the game for admins first", () => {
    const line = "When a boss has more than one ride, the crate's page shows the chance of each.";
    const said = (severalRides: boolean) => handbookPage({ ...HANDBOOK_DEFAULTS, severalRides }).sections.find((s) => s.id === "crates")!.blocks.flatMap((b) => (b.kind === "para" ? [inlineText(b.inlines)] : [])).join(" ");
    expect(said(false)).toContain("their Transcendent spin gives only their boss's own rides. Landing on Rider");
    expect(said(false)).not.toContain(line);
    expect(said(true)).toContain(line);
    expect(HANDBOOK_DEFAULTS.severalRides).toBe(BOSS_CRATES.some((c) => c.rides.length > 1 && !BOSS_ADMIN_FIRST.includes(c.boss)));
  });

  it("the random champion (Dec 21): its price, champions and colors with their odds, once one is on sale; nothing about it before", () => {
    const said = (roll: readonly string[], id = "crates", capsule: readonly string[] = []) => handbookPage({ ...HANDBOOK_DEFAULTS, champions: { price: 500, roll, capsule } }).sections.find((s) => s.id === id)!.blocks.flatMap((b) => (b.kind === "list" ? b.items.map(inlineText) : [])).join(" ");
    expect(said([])).not.toContain("champion");
    const t = said(["ninja", "storm-wizard"]);
    expect(t).toContain("A random champion costs 500 coins. Your champion fights in the God King's place in your boss battles. When you win a 1 v 1, your opponent sees it on the final board too. You can't trade champions. In Belgium, the Shop doesn't sell them.");
    expect(t).toContain("You get one of 2 champions, each equally likely: Ninja or Storm Wizard. You never get the same champion and color twice, so the odds change as you collect.");
    expect(said(["ninja"])).toContain("You get Ninja. You never get the same champion and color twice");
    for (const c of CHROMAS) expect(t).toContain(`${c.name} (${c.weight}%)`);
    // (Short points, however many are on sale: eight here, each with a name of two words.)
    const eight = handbookPage({ ...HANDBOOK_DEFAULTS, champions: { price: 500, roll: Array.from({ length: 8 }, (_, i) => `Champion ${i}`), capsule: ["ninja", "reina"] } }).sections.find((s) => s.id === "crates")!;
    for (const b of eight.blocks) if (b.kind === "list") for (const it of b.items) expect(words(inlineText(it)), inlineText(it)).toBeLessThanOrEqual(60);
    // (Bought with coins, but never an item return: #1605's review.)
    // (The page as it is: the champions on sale and their price, from the settings.)
    const now = text("crates");
    expect(now).toContain(`A random champion costs ${SHOP.champions.price} coins.`);
    expect(now).toContain(`You get one of ${SHOP.champions.roll.length} champions, each equally likely: Storm Wizard, Ninja, Reina, God Queen, Goose, Bunny, Baboon, Turtle, Sumo Wrestler, T-Rex, Octopus or Vela.`);
    expect(said([], "refunds")).toContain("and get those coins back. Crates and crate keys can't be returned.");
    expect(said(["ninja"], "refunds")).toContain("and get those coins back. Crates, crate keys and random champions can't be returned.");
  });

  it("the Welcome Champion Capsule (Dec 21): its champions and odds with nothing on sale, \"the same odds\" beside the Shop's own list; nothing about it while it's off", () => {
    const said = (roll: readonly string[], capsule: readonly string[], id = "crates") => handbookPage({ ...HANDBOOK_DEFAULTS, champions: { price: 500, roll, capsule } }).sections.find((s) => s.id === id)!.blocks.flatMap((b) => (b.kind === "list" ? b.items.map(inlineText) : [])).join(" ");
    const two = ["ninja", "storm-wizard"];
    const alone = said([], two);
    expect(alone).toContain("Every account gets one free Welcome Champion Capsule. It holds a random champion. Your champion fights in the God King's place in your boss battles. When you win a 1 v 1, your opponent sees it on the final board too. You can open it from level 5, in Belgium too, and you can never trade the champion. The capsule holds one of 2 champions, each equally likely: Ninja or Storm Wizard.");
    for (const c of CHROMAS) expect(alone).toContain(`${c.name} (${c.weight}%)`);
    expect(alone).not.toContain("costs 500 coins");
    const both = said(two, two);
    expect(both).toContain("It holds a random champion with the same odds. You can open it from level 5");
    expect(both).not.toContain("The capsule holds");
    expect(said(["ninja"], two)).toContain("The capsule holds one of 2 champions");
    expect(said(two, [])).not.toContain("Capsule");
    if (TRADES.enabled) expect(said([], two, "trades")).toContain("the Welcome Champion Capsule's champion,");
  });

  it("the Shop's crates for coins (Dec 13): each price, the Boss Crate's and the bundle's odds as their buy pop-ups say them", () => {
    const t = text("crates");
    expect(t).toContain("Each crate opens with one key. A boss's crate and the Welcome, Forge and Claus Crates need none.");
    // (Dec 24: the crates won were missing, and the terms promise every crate's odds here.)
    expect(t).toMatch(/The Welcome Crate gives one of \d+ rides and the Forge Crate one of \d+ Legendary and Mythic items, each equally likely\./);
    expect(t).toContain("The Claus Crate gives a Legendary item 65% of the time and a Mythic one 35%.");
    expect(t).toContain(
      `The Shop sells crates for coins. A Winter Crate, a Beta Crate or a Spring Crate costs ${offerPrice("gift")} coins. A Boss Crate costs ${offerPrice("boss")} coins. ${offerLine("boss")}`,
    );
    expect(t).toContain(`The Crate + Key Bundle costs ${offerPrice("bundle")} coins. ${offerLine("bundle")}`);
    expect(offerLine("boss")).toBe(`It's one of ${shopBossCrates().length} bosses' crates, each equally likely, and opens without a key.`);
    expect(t).toContain("Each crate has a 5% chance of being a Mythic Crate. Otherwise it's a Winter, Beta or Spring Crate, each equally likely.");
  });
});

/** A legal section's words as a player reads them: its JSX walked (components called), blocks spaced, whitespace folded. */
const textOf = (v: unknown): string => {
  if (v == null || typeof v === "boolean") return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(textOf).join("");
  const node = v as { type: unknown; props: { children?: unknown } };
  if (typeof node.type === "function") return textOf((node.type as (p: unknown) => unknown)(node.props));
  const kids = textOf(node.props?.children);
  return /^(p|li|h3|h4|ul|ol|div|aside)$/.test(String(node.type)) ? ` ${kids} ` : kids;
};
const legal = (c: () => unknown) => textOf(c()).replace(/\s+/g, " ");

describe("buying coins (payments PR 11, Dec 2): prices, refunds, the terms' part, the privacy policy's and Contact", () => {
  const P = PAYMENTS;
  it("Coins and prices: every pack as the coin screen sells it, a key's price, and \"not on sale yet\" only while PAYMENTS.live is off", () => {
    const t = text("prices");
    const table = page.sections.find((s) => s.id === "prices")!.blocks.find((b) => b.kind === "table");
    expect(table?.kind === "table" && table.rows.map((r) => r.map(inlineText))).toEqual(P.packs.map((p) => [count(p.coins), price(p.cents), `about ${gamesOfPlay(p.coins)} games of play`]));
    // (The price the shop's card charges, its discount taken off: the two agree, Dec 3, the money review.)
    expect(text("crates")).toContain(`Boingo's claw machine takes one boss token a play and wins that boss's crate ${Math.round(CLAW.winChance * 100)}% of the time.`);
    // (A crate key sells for coins since Dec 3, and crates and the bundle since Dec 13, at the prices the Shop's cards show and the server
    // charges: core's keyPrice and offerPrice.)
    expect(t).toContain(`A crate key costs ${keyPrice()} coins in the Shop, about ${dollars(keyPrice())}. Crate prices are in Crates and items.`);
    expect(t).not.toContain("Crates aren't sold for coins yet");
    expect(t).not.toContain("go on sale for coins soon");
    expect(t).not.toContain("Everything in the shop is priced in coins");
    expect(t).toContain(COIN_WORDS.headsUp);
    expect(t).toContain("Prices are in US dollars, before tax.");
    const prices = (live: boolean) => plainText(handbookPage({ ...HANDBOOK_DEFAULTS, payments: { ...P, live } }).sections.find((s) => s.id === "prices")!.blocks);
    expect(prices(false)).toContain("Coin packs aren't on sale yet.");
    expect(prices(true)).not.toContain("on sale yet");
    expect(t).toBe(prices(P.live));
  });

  it("the refund policy: the days, the item returns, the pause and its line, the email path, each from the settings", () => {
    const t = text("refunds");
    expect(t).toContain(`haven't spent for ${P.refundDays} days after you buy them, with no questions asked`);
    expect(t).toContain(`return up to ${P.itemReturns} items you bought with coins`);
    // (A crate key bought with coins is spent coins, never an item return: the review of #1218, S2.)
    expect(t).toMatch(/and get those coins back\. Crates(,| and) crate keys (and random champions )?can't be returned\./);
    expect(t).toContain(`After a 3rd refund or chargeback on an account, buying coins and refunds in Purchases are paused for ${P.hold.days} days`);
    expect(P.hold.after).toBe(3);
    expect(t).toContain(`Buy just says "${BUY_LINES.held}"`);
    expect(t).toContain(`email ${SUPPORT_EMAIL} with your order number`);
    // (Eric's words: opened items stay "as a thanks".)
    expect(t).toContain("stays yours as a thanks for trying HunChess");
    const other = handbookPage({ ...HANDBOOK_DEFAULTS, payments: { ...P, refundDays: 30, itemReturns: 1, hold: { ...P.hold, after: 2, days: 60 } } });
    const o = plainText(other.sections.find((s) => s.id === "refunds")!.blocks);
    expect(o).toContain("for 30 days after you buy them");
    expect(o).toContain("return up to 1 item you bought");
    expect(o).toContain("After a 2nd refund or chargeback on an account, buying coins and refunds in Purchases are paused for 60 days, and each one after that starts the 60 days again.");
  });

  it("the terms' Buying coins: who may buy, the monthly limit, the band asked again, chargebacks never contested, closing and the keep, every number from PAYMENTS", () => {
    const t = legal(Terms);
    const B = P.buyers;
    expect(t).toContain(`To buy coins, you must be signed in, ${B.minAge} or older, and in the United States or Canada, except in Saskatchewan or Manitoba.`);
    expect(t).toContain(`If you're ${B.minAge} or ${B.adultAge - 1}, you can spend up to ${dollars(B.minorCapCents)} before tax in each month, which starts at ${XP.dayStartUtcHour}:00 UTC on the 1st.`);
    expect(t).toContain(`we ask again every ${B.askAgainMonths} months until you're ${B.adultAge}.`);
    expect(t).toContain("We never contest a chargeback.");
    expect(t).toContain("A second closes the account.");
    // (What's sold for coins today: the review of #1192, S5; the Crate Key since Dec 3.)
    expect(t).toContain(`Everything else is earned by playing or bought with coins. ${SHOP.champions.roll.length ? "Crates, crate keys and random champions" : "Crates and crate keys"} are sold for coins in the Shop, except in Belgium.`);
    expect(t).not.toContain("aren't on sale yet");
    expect(t).not.toContain("Everything else costs coins.");
    expect(t).toContain(`From the closing until ${P.closed.barYears} years after that, a new account made with the same email address or Google account can play but can't buy coins.`);
    expect(t).toContain("it doesn't count against you");
    expect(t).toContain("Deleting your account and making a new one with the same email address or Google account doesn't start your refunds, chargebacks or a pause over. A coin balance below zero carries over to the new account too.");
    expect(t).toContain(`An account closed after a second chargeback can't sign in, with a password, by email or with Google, and its coins and items can't be used. We keep its data for ${P.closed.keepDays} days`);
    expect(t).not.toContain("never bought with real money");
    // The numbers are read, never typed: change the settings and the words follow.
    const was = { b: { ...B }, keep: P.closed.keepDays };
    const m = P as unknown as { buyers: Record<string, unknown>; closed: { keepDays: number } };
    try {
      Object.assign(m.buyers, { minAge: 17, adultAge: 19, minorCapCents: 2550, askAgainMonths: 4, countries: ["US"] });
      m.closed.keepDays = 45;
      const c = legal(Terms);
      expect(c).toContain("you must be signed in, 17 or older, and in the United States.");
      expect(c).toContain("If you're 17 or 18, you can spend up to $25.50 before tax");
      expect(c).toContain("every 4 months until you're 19.");
      expect(c).toContain("We keep its data for 45 days");
      expect(legal(Privacy)).toContain("under 17, 17 or 18, or 19 or older");
    } finally {
      Object.assign(m.buyers, was.b);
      m.closed.keepDays = was.keep;
    }
  });

  it("the privacy policy's Purchases: what's kept, why and how long, the kept sales records, and Stripe", () => {
    const t = legal(Privacy);
    expect(t).toContain("Purchases If you buy coins: each purchase");
    expect(t).toContain("never your card number");
    expect(t).toContain(`never your birth date`);
    expect(t).toContain(`stay as sales records for ${SALES_KEEP_YEARS} years from each sale, under one shared "deleted" account, with only the day and without your note`);
    // (Dec 23: the one exact time kept, and until when.)
    expect(t).toContain("A refund that's still on its way to you keeps its exact time until it's sent.");
    expect(t).toContain(`everything is kept for ${P.closed.keepDays} days in case it was a mistake`);
    // (A closed account's email can't buy again, Dec 2: the hash, how long, and why.)
    expect(t).toContain(`From the closing until ${P.closed.barYears} years after that deletion, we keep a hash of its email address and Google account id.`);
    // (Dec 3, the money review's issue 4: a deleted account's counts and pause, kept by the same hashes.)
    expect(t).toContain(`If you delete an account that has had refunds or chargebacks, where buying is paused, or whose coin balance is below zero, we keep those counts, when the pause ends and that balance for ${P.closed.barYears} years under the same kind of hash`);
    expect(t).toContain("we use it only to stop a new account made with either from buying coins after those chargebacks.");
    // (Dec 30: its form is in a window over the game, so its script runs on our page once a checkout opens.)
    expect(t).toMatch(/Stripe takes payments for coins(, once purchases open)?, in its own form over the game or on its own page\./);
    expect(t).toContain("Once you open the checkout, Stripe also looks at your device, your browser and how you use the page, to stop fraud, and may use hCaptcha, a service that tells people from bots.");
    expect(t).toContain("__stripe_mid and __stripe_sid are Stripe's, set only when you open the checkout, to spot fraud. They last a year and 30 minutes.");
    expect(t).toContain("none of it comes from other companies, except when you open the checkout for coins");
  });

  it("Contact: the one address, what to include, never a card number or a sign-in code; the form and email only, with no postal address or phone (Eric, Dec 2; the form, Dec 31)", () => {
    const t = legal(Contact);
    expect(t).toContain("Write to us about anything");
    expect(t).toContain(`You can also email ${SUPPORT_EMAIL}.`);
    expect(t).toContain("give its order number");
    expect(t).toContain("Never send your card number or a sign-in code.");
    expect(t).toContain("HunChess is run by HunChess LLC.");
    expect(t).not.toMatch(/postal address|phone|\[/);
  });

  it("no blank or draft mark on any of them (Eric, Dec 25): what's left to add is listed in docs/launch-checklist.md", () => {
    for (const Page of [Updated, Privacy, Terms, Contact]) expect(legal(Page)).not.toMatch(/\[|\]|\bdrafts?\b|still to come|to be decided/i);
    expect(legal(Updated).trim()).toMatch(/^Last updated [A-Z][a-z]+ \d+, 20\d\d\.$/);
  });
});

describe("the credits (in the terms)", () => {
  it("four lines (Eric, Dec 1): Stockfish and Maia with their source, everything else one link to the licenses file, and every sound ours", () => {
    const blocks = parse(CREDITS);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]!.kind === "list" && blocks[0]!.items.length).toBe(4);
    // (In the credits and under the Handbook's title: docs/decisions/2026-12-30-sound-line.md.)
    const LINE = "Every sound and every note of music in HunChess was made for the game by us, built in code or recorded ourselves.";
    expect(CREDITS).toContain(`**Music and sounds:** ${LINE}`);
    expect(HANDBOOK_INTRO).toContain(LINE);
    expect(linksOf(blocks)).toEqual(["/engine/stockfish-source.tar.gz", "/engine/COPYING.txt", "/engine/maia/maia-box-source.tar.gz", "/licenses/third-party.txt"]);
    // Every other credit's notice is in that file.
    const file = readFileSync(new URL("../public/licenses/third-party.txt", import.meta.url), "utf8");
    for (const x of ["SIL Open Font", "Preact", "chess.js", "/engine/maia/LICENSE.txt", "country-flag-emoji-polyfill", "Twemoji", "CC BY 4.0"]) expect(file, x).toContain(x);
    // No one else's sounds or music, so no notice for any (FluidR3_GM's went with the Stranger's sampled parts, Dec 4).
    expect(file).not.toMatch(/FluidR3|Frank Wen|CC0|royalty free/);
    // (The chess pieces are HunChess's own since Dec 1, 2026: no one else's notice for them, here or in the credits.)
    for (const x of ["Burnett", "/licenses/pieces.txt"]) {
      expect(file, x).not.toContain(x);
      expect(CREDITS, x).not.toContain(x);
    }
  });
});

describe("the full internal handbook stays internal (Eric, Dec 1: \"not forward exposed at all\")", () => {
  it("nothing in the app's code imports it", () => {
    const src = fileURLToPath(new URL("../src/", import.meta.url));
    const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) => /\.(ts|tsx)$/.test(f));
    expect(files.length).toBeGreaterThan(50);
    for (const f of files) expect(readFileSync(join(src, f), "utf8"), f).not.toMatch(/internal\/faq-content|\.\.\/internal\//);
  });
});

describe("the Handbook's addresses (handbook/route.ts)", () => {
  const has = (id: string) => handbookAnchors(page).includes(id);
  it("opens from /handbook, the old /faq, /privacy, /terms, /copyright, /refunds, /prices and /contact; nothing else", () => {
    for (const p of ["/handbook", "/faq", "/privacy", "/terms", "/copyright", "/faq/", "/refunds", "/prices", "/contact", "/refunds/"]) expect(handbookPathOf(p), p).toBe(true);
    for (const p of ["/", "/settings", "/faqs", "/handbook/x", "/refund", "/contact/x"]) expect(handbookPathOf(p), p).toBe(false);
  });

  it("/privacy, /terms, /refunds, /prices and /contact open their sections, /copyright the terms' copyright line", () => {
    for (const p of PAGE_PATHS) {
      expect(handbookTarget(`/${p}`, "", has)).toBe(p);
      expect(has(p), p).toBe(true);
    }
  });

  it("an old FAQ deep link lands on the section that took it over; one it can't place opens at the top", () => {
    expect(handbookTarget("/faq", "#faq-last-stand", has)).toBe("god-king");
    expect(handbookTarget("/faq", "#faq-modes", has)).toBe("ranked");
    expect(handbookTarget("/faq", "#faq-boss-alfil", has)).toBe("boss-list");
    expect(handbookTarget("/faq", "#faq-crates", has)).toBe("crates");
    expect(handbookTarget("/faq", "#faq-credits", has)).toBe("credits");
    expect(handbookTarget("/faq", "#faq-nothing-here", has)).toBeNull();
    expect(handbookTarget("/handbook", "#hb-xp", has)).toBe("xp");
    expect(handbookTarget("/handbook", "", has)).toBeNull();
    // Every old id it maps lands somewhere real.
    for (const [old, now] of Object.entries(OLD_FAQ_IDS)) expect(has(now), `${old} → ${now}`).toBe(true);
  });
});

describe("friend trades (Dec 16): the Handbook's Trades and the terms' lines, only once trading is open to players", () => {
  it("off (TRADES.enabled false): no Trades section and the terms' old line; on: the section, final trades, deals outside the game the players' own, every number from TRADES", () => {
    const T = TRADES as { enabled: boolean };
    const set = T.enabled;
    T.enabled = false;
    expect(handbookSections().map((s) => s.id)).not.toContain("trades");
    expect(legal(Terms)).toContain("can't be sold, traded or exchanged for money, in the game or outside it.");
    T.enabled = true;
    try {
      const sections = handbookSections().map((s) => s.id);
      expect(sections.slice(sections.indexOf("crates"), sections.indexOf("xp") + 1)).toEqual(["crates", ...(TRACKERS.enabled ? ["scoresheets"] : []), "trades", "xp"]);
      const s = plainText(parse(handbookSections().find((x) => x.id === "trades")!.body));
      expect(s).toContain("Trades are final. We can't undo a trade.");
      expect(s).toContain("Selling items for real money isn't allowed. Anything you agree to outside HunChess is between you and the other player. We can't see it, and we can't refund or reverse it");
      expect(s).toContain(`up to ${TRADES.maxItems} items`);
      expect(s).toContain(`${TRADES.boughtDays} days after that purchase`);
      expect(s).toContain(`again after ${TRADES.receivedDays} days`);
      expect(s).toContain(`${TRADES.sessionHours / 24} days after you sign in on it`);
      expect(s).toContain(`pauses for ${TRADES.wayInDays} days`);
      expect(s).toContain(`A new account can trade ${TRADES.newAccountDays} days after it's made.`);
      expect(s).toContain("the Claus Crate's items other than Santa's Board");
      expect(s).toContain(`You can receive ${TRADES.checkEvery} items in ${TRADES.checkDays} days before we check that it's you. If a trade or a gift would take you past that, we email you a code to enter first.`);
      const t = legal(Terms);
      expect(t).not.toContain("can't be sold, traded or exchanged");
      expect(t).toContain("Trades are final, and we can't undo one.");
      expect(t).toContain(`Before a trade or a gift takes you past ${TRADES.checkEvery} items received in ${TRADES.checkDays} days, we email you a code to enter.`);
      expect(t).toContain("Selling items for real money isn't allowed. Anything you agree to outside HunChess is between you and the other player. We aren't part of it, we can't see it, and we can't refund or reverse it.");
    } finally {
      T.enabled = set;
    }
  });
});

describe("Etchings (Dec 17; the word since Dec 30): shown once TRACKERS.enabled is on; its numbers come from the settings", () => {
  it("says the blacksmith's price, the tiers' odds, which items can be etched, the slots and a crate's chance", () => {
    const body = plainText(parse(scoresheets().body));
    expect(body).toContain(`${TRACKERS.forgePrice} coins`);
    expect(body).toContain(`Silver ${TRACKERS.tierOdds.silver}%`);
    expect(body).toContain(`Transcendent ${TRACKERS.tierOdds.transcendent}%`);
    expect(body).toContain(FORGE_LINES.block.tier);
    expect(body).toContain(`${TRACKERS.slots} slots`);
    expect(body).toContain(`${TRACKERS.crateChance * 100}% chance`);
    expect(handbookSections().some((s) => s.id === "scoresheets")).toBe(TRACKERS.enabled);
  });
});
