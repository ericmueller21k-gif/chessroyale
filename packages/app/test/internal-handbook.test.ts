import { describe, expect, it } from "vitest";
import { BOSS_BRAIN, FAIRPLAY, BOSS_DIFFICULTY, BOSS_POWERS, BOSS_ROSTER, BOSS_TIERS, CROWD_START, DEFAULT_SETTINGS, LEAVES, LEAVING, PLAY_COINS, RANKED_1V1, SOLO_ABANDON, RECLUSE_CHILD, RECLUSE_PHASE2, HIDDEN_ROOM, childTop, crowdFinalBoss, fixedLevel, isPlayable, lastStandBar, maiaRatingFor, maiaTopRating } from "@chessroyale/core";
import { BOSS_BLOCKS, FAQ_DEFAULTS, eloExpected, faqAnchors, faqPage, faqPlainText, faqSections, num, ranked1v1, rankedLeaving, type FaqSources } from "../internal/faq-content.ts";
import { inlineText, linksOf, parse, plainText } from "../src/handbook/markdown.ts";

/**
 * The full internal handbook (internal/faq-content.ts: the FAQ as of Dec 1, never shipped): its numbers still follow the settings, so
 * docs/internal/handbook.md stays true. The players' Handbook has its own test, handbook.test.ts.
 */
/** The FAQ's text, built from these sources. */
const text = (src: FaqSources = FAQ_DEFAULTS) => faqPlainText(src);
/** One section's text. */
const section = (id: string, src: FaqSources = FAQ_DEFAULTS) => {
  const s = faqPage(src).sections.find((x) => x.id === id)!;
  return plainText(s.blocks);
};
const withSettings = (patch: Partial<typeof DEFAULT_SETTINGS>): FaqSources => ({ ...FAQ_DEFAULTS, settings: { ...FAQ_DEFAULTS.settings, ...patch } });

describe("the FAQ's contents", () => {
  const page = faqPage();
  const anchors = faqAnchors(page);

  it("no section carries a merge's conflict markers (Nov 9: a merge left them in the XP section, inside the text)", () => {
    expect(JSON.stringify(page.sections)).not.toMatch(/(^|\\n)(<<<<<<<|=======|>>>>>>>)( |\\n|$)/);
  });

  it("has every section the brief lists, in order", () => {
    expect(page.toc.map((t) => t.id)).toEqual(["modes", "scoring", "boss-brain", "boss-powers", "god-king", "xp", "crates", "scoresheets", "fair-play", "privacy", "credits"]);
  });

  it("every table-of-contents entry has a matching section, and every sub-entry a heading in it", () => {
    for (const t of page.toc) {
      const s = page.sections.find((x) => x.id === t.id);
      expect(s, t.id).toBeDefined();
      expect(s!.title).toBe(t.title);
      for (const sub of t.subs) {
        const h = s!.blocks.find((b) => b.kind === "heading" && b.id === sub.id);
        expect(h, `${t.id} › ${sub.id}`).toBeDefined();
        expect(h && h.kind === "heading" && h.text).toBe(sub.title);
      }
    }
  });

  it("every section is in the contents, and every anchor is unique", () => {
    expect(page.sections.map((s) => s.id)).toEqual(page.toc.map((t) => t.id));
    expect(new Set(anchors).size).toBe(anchors.length);
    expect(anchors).not.toContain("contents");
  });

  it("every link inside the FAQ jumps to an anchor that exists", () => {
    const links = page.sections.flatMap((s) => linksOf(s.blocks)).filter((h) => h.startsWith("#"));
    expect(links.length).toBeGreaterThan(3);
    for (const l of links) expect(anchors, l).toContain(l.slice(1));
  });

  it("the bosses' sections list their sub-headings; the boss brain section has the handover and the rating gap", () => {
    const brain = page.toc.find((t) => t.id === "boss-brain")!;
    expect(brain.subs.map((s) => s.id)).toEqual(expect.arrayContaining(["boss-strength", "stockfish-brain", "maia-brain", "handover", "rating-gap"]));
    expect(page.toc.find((t) => t.id === "god-king")!.subs.map((s) => s.id)).toContain("last-stand");
  });

  it("every playable boss has its own block, under its own heading", () => {
    const powers = page.sections.find((s) => s.id === "boss-powers")!;
    for (const b of BOSS_ROSTER.filter(isPlayable)) {
      expect(BOSS_BLOCKS[b.id], b.id).toBeTypeOf("function");
      expect(anchorsOf(powers.blocks)).toContain(`boss-${b.id}`);
      expect(section("boss-powers")).toContain(b.name);
    }
  });

  it("Smudgy's block (his opening, Camouflage and Repaint) is ready for when his art is wired, every number from the settings", () => {
    const def = BOSS_ROSTER.find((b) => b.id === "smudgy")!;
    const words = BOSS_BLOCKS.smudgy!(BOSS_POWERS, def);
    expect(words).toContain("starting position");
    expect(words).toContain(`his ${BOSS_POWERS.camoStrikeTurn === 3 ? "3rd" : BOSS_POWERS.camoStrikeTurn} turn after the swap`);
    expect(words).toContain(`after ${BOSS_POWERS.camoTries} turns without them`);
    expect(words).toContain(`at most ${BOSS_POWERS.repaintMax} times a battle`);
    expect(words).toContain(`between ${BOSS_POWERS.repaintBand[0]} and ${BOSS_POWERS.repaintBand[1]}`);
    expect(words).toContain(def.offset === 0 ? "at the usual strength" : `${Math.abs(def.offset)} ${def.offset < 0 ? "under" : "over"} the usual strength`);
    expect(words).not.toMatch(/undefined|NaN|\$\{/);
  });

  it("the circus tiger's block (Balloons and Hoops) is ready for when his art is wired, every number from the settings, never saying which queen is a dud", () => {
    const def = BOSS_ROSTER.find((b) => b.id === "tiger")!;
    const words = BOSS_BLOCKS.tiger!(BOSS_POWERS, def);
    const p = BOSS_POWERS;
    const o = p.balloonOdds;
    expect(words).toContain("game so far");
    expect(words).toContain(`It blows up in ${p.balloonStages} stages of ${p.balloonStageSec} seconds of real time`);
    expect(words).toContain("counts only while the game is on your screen");
    expect(words).toContain(`Most are pawns (${o.pawn}%), then knights and bishops (${o.knight}% and ${o.bishop}%), rooks (${o.rook}%) and queens (${o.queen + o.fakeQueen}%)`);
    expect(words).toContain(`a pawn ${p.balloonPops.pawn}% of the time, a knight, bishop or rook ${p.balloonPops.knight}%`);
    expect(p.balloonPops.bishop).toBe(p.balloonPops.knight);
    expect(p.balloonPops.rook).toBe(p.balloonPops.knight);
    expect(words).toContain(`duds that always pop (${o.fakeQueen} in every ${o.queen + o.fakeQueen}), and you can't tell which`);
    expect(words).toContain("about 58% of his balloons pop");
    expect(words).toContain(`he never lands more than ${p.balloonLandsInRow} in a row: after ${p.balloonLandsInRow} landings, the next one pops, unless it's a real queen`);
    expect(words).toContain("never a square you attack (you can't take it at once)");
    expect(words).toContain("beyond what his missing pawns could have promoted into");
    expect(words).toContain(`he plays his move as usual, then throws ${p.hoopsCount} burning hoops onto the board before your turn`);
    expect(words).not.toMatch(/whole turn|real material/);
    expect(words).toContain(`For your next ${p.hoopsCrowdMoves} moves`);
    expect(words).toContain("Attacks across a hoop still count for the kings");
    expect(words).not.toMatch(/fake|about 1\.5/i);
    expect(Object.values(o).reduce((a, b) => a + b, 0)).toBe(100);
    expect(words).toContain(def.offset === 0 ? "at the usual strength" : `${Math.abs(def.offset)} ${def.offset < 0 ? "under" : "over"} the usual strength`);
    expect(words).not.toMatch(/undefined|NaN|\$\{/);
  });

  it("Folio's block (Draft, Crease and Revision) is ready for when its art is wired: every number from the settings, \"it\" throughout", () => {
    const def = BOSS_ROSTER.find((b) => b.id === "folio")!;
    const words = BOSS_BLOCKS.folio!(BOSS_POWERS, def);
    const p = BOSS_POWERS;
    expect(words).toContain("game so far");
    expect(words).toContain(`from turn ${p.draftFirst}, every ${p.draftEvery} turns`);
    expect(words).toContain(`You have ${p.draftWindow} moves to end that attack`);
    expect(words).toContain(`it can't move for ${p.foldTurns} turns`);
    expect(words).toContain(`for ${p.creaseTurns} turns: none of your pieces may move across it`);
    expect(words).toContain("its own pieces cross it freely");
    expect(words).toContain("The piece is the most valuable one");
    expect(words).toContain(`nearest ${p.creaseLossMin} to ${p.creaseLossMax} pawns as the board stands then, never more`);
    expect(words).toContain("it checks that again as the crease falls: if the board has changed so that it would, the crease doesn't fall");
    expect(words).toContain(`its move cost it ${p.revisionDrop} pawns or more`);
    expect(words).toContain(`Never before turn ${p.revisionFrom}`);
    expect(words).toContain(def.offset === 0 ? "at the usual strength" : `${Math.abs(def.offset)} ${def.offset < 0 ? "under" : "over"} the usual strength`);
    expect(words).not.toMatch(/\b(he|his|him)\b/i);
    expect(words).not.toMatch(/undefined|NaN|\$\{/);
  });

  it("the hippo gardener's block (Seeds and Watering) is ready for when his art is wired, every number from the settings", () => {
    const def = BOSS_ROSTER.find((b) => b.id === "gardener")!;
    const words = BOSS_BLOCKS.gardener!(BOSS_POWERS, def);
    const o = BOSS_POWERS.waterOdds;
    expect(words).toContain("starting position");
    expect(words).toContain(`${BOSS_POWERS.seedsAtStart} seeds go in as the battle begins, then one more every ${BOSS_POWERS.seedEverySec} seconds of real time`);
    expect(words).toContain(`up to ${BOSS_POWERS.seedMax} waiting`);
    expect(words).toContain("counts only while the game is on your screen");
    expect(words).toContain(`nothing (${o.nothing}%), a plain plant (${o.plant}%), a killer plant (${o.killer}%), a pawn for him (${o.pawn}%), a knight, bishop or rook for him (${o.piece}%), or a queen for him (${o.queen}%)`);
    expect(words).toContain(`blocks it for ${BOSS_POWERS.plantTurns} turns of yours`);
    expect(words).toContain(`about ${BOSS_POWERS.waterTarget} pawns (at most ${BOSS_POWERS.waterBand[1]})`);
    expect(words).toContain(`more than ${BOSS_POWERS.waterFloorMargin} of a pawn under ${BOSS_POWERS.waterBand[0]} (or under where he already stood`);
    expect(words).toContain("A queen is his jackpot, and it has no cap");
    expect(words).toContain(`no further than ${BOSS_POWERS.jackpotMax} pawns, or than the queen alone did`);
    expect(words).toContain("he can't grow a piece he still has a full set of");
    expect(words).not.toContain("worth up to");
    expect(Object.values(o).reduce((a, b) => a + b, 0)).toBe(100);
    expect(words).toContain(def.offset === 0 ? "at the usual strength" : `${Math.abs(def.offset)} ${def.offset < 0 ? "under" : "over"} the usual strength`);
    expect(words).not.toMatch(/undefined|NaN|\$\{/);
  });

  it("Moo & Moon's block (Moonbeam and the Full Moon) reads right: every number from the settings, and what the board shows", () => {
    const def = BOSS_ROSTER.find((b) => b.id === "moo")!;
    const words = BOSS_BLOCKS.moo!(BOSS_POWERS, def);
    expect(words).toContain("from the game so far");
    expect(words).toContain(`after every ${BOSS_POWERS.moonbeamEvery === 3 ? "3rd" : BOSS_POWERS.moonbeamEvery} move of his`);
    expect(words).toContain("Never your king");
    // (What the board shows: the glow and the crescent while a piece is held, and his gold fur.)
    expect(words).toContain("glows, with a crescent moon burned into its square");
    expect(words).toContain("his fur turns gold");
    // (The beam's target, as BOSS_POWERS.moonbeamTarget sets it: at random since the raid sim.)
    expect(words).toContain(BOSS_POWERS.moonbeamTarget === "random" ? "one of your pieces that can move, at random" : BOSS_POWERS.moonbeamTarget === "valuable" ? "three most valuable pieces" : "the engine's best move for you");
    for (const target of ["best", "valuable", "random"] as const) expect(BOSS_BLOCKS.moo!({ ...BOSS_POWERS, moonbeamTarget: target }, def)).not.toMatch(/undefined|NaN|\$\{/);
    expect(words).toContain(`For ${BOSS_POWERS.fullMoonMoves} moves of his`);
    expect(words).toContain(`first ${BOSS_POWERS.fullMoonEasy.floors} floors he plays at Maia ${BOSS_POWERS.fullMoonEasy.maia} instead`);
    expect(words).toContain(`a flurry: ${BOSS_POWERS.flurryBeams} moonbeams on ${BOSS_POWERS.flurryBeams} different pieces`);
    expect(words).toContain(def.offset === 0 ? "at the usual strength" : `${Math.abs(def.offset)} ${def.offset < 0 ? "under" : "over"} the usual strength`);
    expect(words).not.toMatch(/undefined|NaN|\$\{/);
  });

  it("the level in a boss's bar: its divisor, spread, top and drop come from the settings, and what lifts it and slashes it is told", () => {
    const words = section("boss-powers");
    expect(words).toContain("The level in a boss's bar");
    expect(words).toContain("a number from 1 to 99");
    expect(words).toContain("its rating over 28");
    expect(words).toContain("up or down by up to 10");
    expect(words).toContain("falls 25 levels");
    expect(words).toContain("LVL ???");
    const moved = section("boss-powers", { ...FAQ_DEFAULTS, level: { divisor: 30, spread: 5, max: 90, weakDrop: 600 } });
    expect(moved).toContain("a number from 1 to 90");
    expect(moved).toContain("its rating over 30");
    expect(moved).toContain("up or down by up to 5");
    expect(moved).toContain("falls 20 levels");
  });

  it("leaves no markup in the words", () => {
    const t = text();
    expect(t).not.toMatch(/\*\*|\]\(#|\{#|\$\{|undefined|NaN|null/);
  });
});

const anchorsOf = (blocks: ReturnType<typeof parse>) => blocks.flatMap((b) => (b.kind === "heading" ? [b.id] : []));

describe("the FAQ's numbers come from the settings", () => {
  it("the Last Stand's thresholds", () => {
    const s = DEFAULT_SETTINGS;
    const t = section("god-king");
    expect(t).toContain(`Under ${s.lastStandFrom}%: no save`);
    expect(t).toContain(`From ${s.lastStandFrom}% to ${s.lastStandShareBelow}%`);
    expect(t).toContain(`starts at ${s.lastStandLoss + s.lastStandChargedExtra} with charges`);
    const moved = section("god-king", withSettings({ lastStandFrom: 15, lastStandShareBelow: 45, lastStandLoss: 40 }));
    expect(moved).toContain("Under 15%: no save");
    expect(moved).toContain("From 15% to 45%");
    expect(moved).toContain(`starts at ${40 + s.lastStandChargedExtra} with charges`);
  });

  it("the Last Stand's first five moves (Eric, Nov 2): none before move 6, from the settings", () => {
    const t = section("god-king");
    expect(DEFAULT_SETTINGS.lastStandFromMove).toBe(5);
    expect(t).toContain("Not before move 6. He never steps in on the crowd's first 5 moves of the battle: he's ready from its 6th move on.");
    expect(t).toContain("however it began (a Random opening, Freestyle, or a battle that picks up a game in progress)");
    const at6 = (charges: number) => (Math.round(lastStandBar(0.5, 5, charges, DEFAULT_SETTINGS) * 10) / 10).toString();
    expect(t).toContain(`(30 without), is ${at6(1)} (${at6(0)}) on move 6, the first he can save, and eases to`);
    expect(t).toContain("Move 6, with charges");
    expect(t).toContain("On move 6, from a level position, the crowd hangs its queen");
    expect(t).toContain("the same queen hung on move 5 would stand");
    const moved = section("god-king", withSettings({ lastStandFromMove: 3 }));
    expect(moved).toContain("Not before move 4. He never steps in on the crowd's first 3 moves of the battle");
    expect(moved).toContain("Move 4, with charges");
    const off = section("god-king", withSettings({ lastStandFromMove: 0 }));
    expect(off).not.toContain("Not before move");
    expect(off).toContain("First move, with charges");
    expect(off).not.toContain("would stand");
  });

  it("the handover: Maia's rating lines, the crowd's margin, the worked example, the bridge and where Stockfish takes over", () => {
    const t = section("boss-brain");
    const M = BOSS_BRAIN;
    const [x0] = M.maiaRating[0]!;
    expect(t).toContain(`from ${x0} to`);
    expect(t).toContain(`= ${maiaRatingFor(2000 + M.crowdMargin)}`);
    expect(t).toContain(`A level from ${M.bridgeFrom}: Maia with the light guard`);
    expect(t).toContain(`from ${M.bridgeStrictFrom}: Maia with the strict guard`);
    expect(t).toContain(`A strength from ${M.stockfishFrom} up: Stockfish`);
    expect(t).not.toContain("Planned");
    const brain = { ...M, maiaRating: [[1400, 1200], [2400, 2000], [2600, 2600]] as const, crowdMargin: 100, bridgeFrom: 2500, bridgeStrictFrom: 2650, bridgeShareFrom: 2500, stockfishFrom: 2900, bridgeStockfishShare: 0.4 };
    const moved = section("boss-brain", { ...FAQ_DEFAULTS, brain });
    expect(moved).toContain("from 1400 to 2400: Maia = 1200 + 0.8 × (level − 1400)");
    expect(moved).toContain("from 2600 up: Maia = 2600");
    expect(moved).toContain("level = strength + 100 (a crowd)");
    // (A raid's boss at 2000: level 2100, Maia 1200 + 0.8 × 700.)
    expect(moved).toContain("1200 + 0.8 × (2100 − 1400) = 1200 + 560 = 1760");
    expect(moved).toContain("A level from 2500: Maia with the light guard");
    expect(moved).toContain("from 2650: Maia with the strict guard");
    expect(moved).toContain("Stockfish's share = 40% × (strength − 2500) / 400");
    expect(moved).toContain("A strength from 2900 up: Stockfish");
    // (The table: 2000 alone at Maia 1680, a crowd at 1760, no Stockfish moves; at 2400 the crowd's level (2500) meets
    // the light guard first; 2600 alone light, a crowd strict, a quarter of the moves Stockfish's.)
    expect(moved).toMatch(/\n2000\s+Maia 1680\s+Maia 1760\s+none/);
    expect(moved).toMatch(/\n2400\s+Maia 2000\s+Maia 2300, light guard\s+none/);
    expect(moved).toMatch(/\n2600\s+Maia 2600, light guard\s+Maia 2600, strict guard\s+10%/);
    expect(moved).toMatch(/\n2900\s+Stockfish\s+Stockfish\s+all/);
  });

  it("every boss is on Maia (or the bosses with a brain of their own are named)", () => {
    expect(section("boss-brain")).toContain(BOSS_BRAIN.forPlayers ? "Every boss plays with Maia" : "In the test, every boss plays with Maia");
    const own = section("boss-brain", { ...FAQ_DEFAULTS, brain: { ...BOSS_BRAIN, byBoss: { hollow: "stockfish" } } });
    // (The live note starts its sentence with it: "Every boss except…".)
    expect(own.toLowerCase()).toContain("every boss except hollow (stockfish) plays with maia");
  });

  it("Maia's download and its wait, from the settings: about downloadMb, kept; Solo waits loadGateMs at most, online never", () => {
    const on = section("boss-brain", { ...FAQ_DEFAULTS, brain: { ...BOSS_BRAIN, forPlayers: true, downloadMb: 35, loadGateMs: 12_000 } });
    expect(on).toContain("Maia is a human-like engine, so a boss plays more like a person than Stockfish does.");
    expect(on).toContain("It's a bigger download, about 35 MB, fetched once the first time you meet a boss and then kept on your device; on a slow connection, or if it can't load, the boss plays Stockfish instead.");
    expect(on).toContain("In Solo games and Boss alone, a boss battle waits for Maia to load before it starts, 12 s at most; online, nobody waits for it.");
    expect(on).not.toContain("Nobody ever waits for it");
    // (Off for players, nobody downloads it: no word of it.)
    expect(section("boss-brain", { ...FAQ_DEFAULTS, brain: { ...BOSS_BRAIN, forPlayers: false } })).not.toContain("bigger download");
  });

  it("Maia is marked as being tested only while it's off for players", () => {
    expect(section("boss-brain")).toContain(BOSS_BRAIN.forPlayers ? "plays with Maia" : "Being tested; coming soon.");
    // (No developer's notes in the player's FAQ: "New." went, Oct 15.)
    expect(section("boss-brain")).not.toContain("New.");
    const on = section("boss-brain", { ...FAQ_DEFAULTS, brain: { ...BOSS_BRAIN, forPlayers: true } });
    expect(on).not.toContain("Being tested");
    const off = section("boss-brain", { ...FAQ_DEFAULTS, brain: { ...BOSS_BRAIN, forPlayers: false } });
    expect(off).toContain("Being tested; coming soon.");
  });

  it("with Maia on for players, every line about it reads as live (the brain, Stockfish's part and the credits)", () => {
    const on: FaqSources = { ...FAQ_DEFAULTS, brain: { ...BOSS_BRAIN, forPlayers: true } };
    const brain = section("boss-brain", on);
    expect(brain).toContain("Every boss plays with Maia");
    expect(brain).toContain(`A boss at ${BOSS_BRAIN.stockfishFrom} or more plays with Stockfish`);
    for (const stale of ["Being tested", "coming soon", "isn't switched on", "In the test", "Every boss you meet today plays with Stockfish"]) expect(brain).not.toContain(stale);
    expect(section("credits", on)).toContain("Maia-3, the human-like model behind the bosses");
    expect(section("credits", on)).not.toContain("being tested");
    const off: FaqSources = { ...FAQ_DEFAULTS, brain: { ...BOSS_BRAIN, forPlayers: false } };
    expect(section("boss-brain", off)).toContain("Every boss you meet today plays with Stockfish");
    expect(section("credits", off)).toContain("being tested for bosses");
  });

  it("links the engines' source: the Maia box's in one line of its section, both in the credits, nothing \"on request\"", () => {
    const maia = faqPage().sections.find((s) => s.id === "boss-brain")!;
    const line = plainText(maia.blocks)
      .split("\n")
      .filter((l) => l.includes("source code"));
    expect(line).toEqual(["Maia runs in your browser as its own program. Its license and source code are in Copyright, credits and licenses."]);
    expect(linksOf(maia.blocks)).toContain("#credits");
    expect(linksOf(maia.blocks)).not.toContain("/engine/maia/maia-box-source.tar.gz");
    const credits = faqPage().sections.find((s) => s.id === "credits")!;
    expect(linksOf(credits.blocks)).toEqual(expect.arrayContaining(["/engine/maia/maia-box-source.tar.gz", "/engine/stockfish-source.tar.gz", "/engine/COPYING.txt", "/engine/maia/LICENSE.txt"]));
    expect(text()).not.toMatch(/on request/i);
  });

  it("links the privacy policy, the terms and the copyright page (as links, not bold text around them)", () => {
    const privacy = faqPage().sections.find((s) => s.id === "privacy")!;
    expect(linksOf(privacy.blocks)).toEqual(["/privacy", "/terms", "/copyright"]);
    expect(plainText(privacy.blocks)).not.toContain("](");
  });

  it("the blunder guard, the slips and the strength example", () => {
    const t = section("boss-brain");
    expect(t).toContain(`more than ${DEFAULT_SETTINGS.bossMaxLoss} points against the best move`);
    expect(t).toContain(`below ${DEFAULT_SETTINGS.bossStumbleBelow} a boss sometimes slips`);
    const moved = section("boss-brain", withSettings({ bossMaxLoss: 12, bossStumbleBelow: 2200 }));
    expect(moved).toContain("more than 12 points against the best move");
    expect(moved).toContain("below 2200 a boss sometimes slips");
    const roster = BOSS_ROSTER.map((b) => (b.id === "bigboy" ? { ...b, offset: -200 } : b));
    const tier = BOSS_TIERS.find((t) => t > 1750)!;
    const hard = BOSS_DIFFICULTY.find((d) => d.id === "hard")!.elo;
    expect(section("boss-brain", { ...FAQ_DEFAULTS, roster })).toContain(`Big Boy at Hard: ${tier} − 200 + ${hard} = ${tier - 200 + hard}`);
  });

  it("the expected-score formula", () => {
    expect(eloExpected(0)).toBe(0.5);
    expect(eloExpected(200)).toBeCloseTo(0.76, 2);
    expect(eloExpected(400)).toBeCloseTo(0.909, 3);
    expect(section("boss-brain")).toMatch(new RegExp(`\\n400\\s+${eloExpected(400).toFixed(2)}\\s+${(1 - eloExpected(400)).toFixed(2)}`));
  });

  it("the powers and the rage meter", () => {
    const t = section("boss-powers");
    expect(t).toContain(`can't move for ${BOSS_POWERS.freezeTurns} turns`);
    expect(t).toContain(`The meter fills to ${BOSS_POWERS.rageFull}`);
    const moved = section("boss-powers", { ...FAQ_DEFAULTS, powers: { ...BOSS_POWERS, freezeTurns: 3, ragePerMove: 4, candleShots: 30 } });
    expect(moved).toContain("can't move for 3 turns");
    expect(moved).toContain("- 4 for every crowd move");
    expect(moved).toContain("30 fireballs");
    expect(moved).toContain("full after about 25 crowd moves");
    // Again and again (Eric, Oct 11), the King's strikes, each boss's speed, and the rates' standing.
    expect(t).toContain("again and again");
    expect(t).toContain(`${BOSS_POWERS.rageStrike} each time the God King strikes the boss`);
    expect(t).toContain(`Ginger ×${BOSS_POWERS.rageSpeed.gingerbread}`);
    expect(t).toContain("These rates are estimates, and may be tuned as real battles come in.");
    expect(t).not.toContain("not yet tested");
    expect(t).toContain("two ultimates never overlap");
    expect(t).toContain("only one of your pieces may move, picked at random");
    // Ginger's blizzard (Oct 12): its turns, the count free on its second, the thaw; numbers from the settings.
    expect(t).toContain(`Blizzard (ultimate): it lasts ${BOSS_POWERS.blizzardTurns} turns.`);
    expect(t).toContain(`On its second, ${BOSS_POWERS.blizzardFree[1]![0]} or ${BOSS_POWERS.blizzardFree[1]![1]} may move in all`);
    expect(t).toContain("On its third, the ice is gone and every piece moves again.");
    expect(t).toContain("The pieces that thaw next turn show cracked, dripping ice the turn before.");
    expect(t).toContain("in check, one that can get you out of it");
    expect(t).toContain(`the Blizzard's ${BOSS_POWERS.blizzardTurns} turns`);
    const longer = section("boss-powers", { ...FAQ_DEFAULTS, powers: { ...BOSS_POWERS, blizzardTurns: 4, blizzardFree: [[1, 1], [3, 3], [5, 7]] } });
    expect(longer).toContain("it lasts 4 turns.");
    expect(longer).toContain("On its second, 3 may move in all");
    expect(longer).toContain("On its third, 5 to 7 may move in all");
    expect(longer).toContain("On its fourth, the ice is gone");
    expect(section("boss-powers", { ...FAQ_DEFAULTS, powers: { ...BOSS_POWERS, rageStrike: 30 } })).toContain("30 each time the God King strikes the boss");
    expect(section("god-king")).toContain(`${BOSS_POWERS.rageStrike} on its rage meter`);
    // Grex's candle: a share on his own half (Oct 11).
    expect(t).toContain(`About ${Math.round(BOSS_POWERS.candleOwnShare * 100)}% of each wave falls on his own half`);
    expect(section("boss-powers", { ...FAQ_DEFAULTS, powers: { ...BOSS_POWERS, candleOwnShare: 0.25 } })).toContain("About 25% of each wave");
  });

  it("the judge, the re-check and brilliant moves", () => {
    const t = section("scoring");
    expect(t).toContain(`A missed move scores −${-DEFAULT_SETTINGS.missedMoveScore}`);
    const moved = section("scoring", { ...withSettings({ engineNodes: 300_000, recheckMax: 4 }), brilliant: { ...FAQ_DEFAULTS.brilliant, minPickers: 7 } });
    expect(moved).toContain("300,000 positions");
    expect(moved).toContain("up to 4 moves a board");
    expect(moved).toContain("among at least 7 pickers");
  });

  it("the opening allowance: its numbers from the settings, and both of the reveal's notes", () => {
    const t = section("scoring");
    expect(t).toContain("Through move 10, the first 8 points a move gives away don't count (less each move after that, and none from move 14)");
    expect(t).toContain("1.2 not counted · opening");
    expect(t).toContain("counted in full · gave up material");
    expect(t).toContain("counted in full · missed a capture");
    expect(t).toContain("gives up a pawn or more");
    const moved = section("scoring", { ...FAQ_DEFAULTS, allowance: { points: 5, flatThrough: 8, goneBy: 12, materialPawns: 2 } });
    expect(moved).toContain("Through move 8, the first 5 points a move gives away don't count (less each move after that, and none from move 12)");
    expect(moved).toContain("gives up 2 pawns or more");
    // Never "free moves" or a "full grace": an allowance off each loss.
    expect(text()).not.toMatch(/free moves?|full grace/i);
  });

  it("50 v 50's scoring: the soft limit by stage, pieces hung, shared blunders, streaks, rare finds, a miss, the bubble; every number from CROWD_SCORING", () => {
    const cs = FAQ_DEFAULTS.crowdScoring;
    const t = section("scoring");
    expect(t).toContain(`about ±${cs.cap[0]} before the first cut`);
    expect(t).toContain(`a move that gives up ${cs.uncapPawns} pawns' worth of material or more`);
    expect(t).toContain(`when ${cs.sharedMin} or more of your team (or ${cs.sharedShare * 100}% of it) pick the same move and it gives away ${cs.sharedFrom} points or more`);
    expect(t).toContain(`a move within ${cs.streakStrong} points of the engine's best is a strong move. ${cs.streakFrom} strong moves in a row put you on a streak`);
    expect(t).toContain(`+${cs.streakBonus[0]} at ${cs.streakFrom}`);
    expect(t).toContain(`a brilliant move that ${cs.brilliantMaxFound} or fewer of your team found (just one, when ${cs.brilliantFewLeft} or fewer are picking)`);
    expect(t).toContain(`earns +${cs.brilliantBonus} and a shoutout naming who found it`);
    expect(t).toContain(`anyone within ${cs.cutGrace} points of the last player through goes through too`);
    expect(section("modes")).toContain(`So does anyone within ${cs.cutGrace} points of that player`);
    const moved = section("scoring", { ...FAQ_DEFAULTS, crowdScoring: { ...cs, cap: [3, 5, 8, null], capFrom: [0, 1, 4, 8], streakStrong: 3, streakFromMove: 5, brilliantBonus: 2, cutGrace: 0.2, uncapPawns: 5 } });
    expect(moved).toContain("about ±3 before the first cut, about ±5 from the first cut, about ±8 from the 4th cut and no limit from the 8th cut");
    expect(moved).toContain("a move within 3 points of the engine's best");
    expect(moved).toContain("streaks count from your 5th move");
    expect(moved).toContain("earns +2 and a shoutout");
    expect(moved).toContain("anyone within 0.2 points of the last player through");
    expect(moved).toContain("gives up 5 pawns' worth");
  });

  it("the 50 v 50 rework (C3): the pick vote, the cuts by move and what each leaves, the soft reset, the 1 v 1, the move limit, places, the podium and Spectate; every number from the settings", () => {
    const t = section("modes");
    expect(t).toContain("How are moves picked? The first vote before move 1, then how it starts, then the clock. Nobody voting means Strong.");
    expect(t).toContain("Strong: of your team's 3 most-picked moves, the engine's best is played. If another of them is close to it (within 3% of its chances of winning");
    expect(t).toContain("Majority: your team's top pick, sometimes the 2nd or 3rd: one of the 3 most-picked moves is drawn by how many picked each");
    expect(t).toContain("A big majority always wins: a move 70% or more of the team picked is always played");
    expect(t).toContain("Chaos: any move someone on your team picked, each equally likely, however many picked it.");
    expect(t).toContain("The cuts: after moves 14, 18, 22, 26, 30, 33, 39 and 42, the lowest scorers on each side go out, the same number from each, leaving 34, 23, 15, 10, 6, 4 and 2 a side (the 4 v 4 plays the longest, moves 34-39).");
    expect(t).toContain("At each cut, everyone who goes through keeps half their score");
    expect(t).toContain("The 1 v 1: from move 43, each side's last player picks alone, and their pick is played, to the end of the game.");
    expect(t).toContain("or, after Black's move 60, the engine's verdict: a side with a 75% chance or more of winning wins; otherwise it's a draw.");
    expect(t).toContain("Best player: the fewest points given away a move over the whole match, among those who went through at least half of the cuts");
    expect(t).toContain("Spectate watches the game to the end (the live board, who's left and the scores), or Leave the match: your place stands either way.");
    // (The old 50 v 50's words are gone: no ending to vote on.)
    expect(t).not.toMatch(/team final|boss final|duel between|How does it end/i);
    // Other numbers change the words.
    const C = FAQ_DEFAULTS.crowd;
    const moved = section("modes", { ...FAQ_DEFAULTS, crowd: { ...C, crowdCuts: [{ after: 10, keep: 20 }, { after: 20, keep: 5 }, { after: 30, keep: 1 }], crowdCarry: 0.25, crowdMoveLimit: 50 } });
    expect(moved).toContain("after moves 10, 20 and 30, the lowest scorers on each side go out, the same number from each, leaving 20 and 5 a side");
    expect(moved).toContain("keeps 25% of their score");
    expect(moved).toContain("The 1 v 1: from move 31");
    expect(moved).toContain("after Black's move 50");
  });

  it("a raid's scoring: 50 v 50's, the limit by crowd move, the strike by points given away; Boss alone as before; every number from RAID_SCORING", () => {
    const rs = FAQ_DEFAULTS.raid.crowdScoring!;
    const t = section("scoring");
    expect(t).toContain(`about ±${rs.cap[0]} from the 1st crowd move, about ±${rs.cap[1]} from the ${rs.capFromMove![1]}th crowd move`);
    expect(t).toContain(`(${-rs.missCaps * rs.cap[0]!} at first)`.replace("-", "−"));
    expect(t).toContain(`less than ${rs.streakMinAverage} point on average`);
    expect(t).toContain("still goes by the points you gave away since its last strike, before the limit and the streaks");
    expect(t).toContain("Boss alone scores as before");
    expect(section("modes")).toContain("Scoring: the 50 v 50 way, its limit widening with the crowd's moves");
    const moved = section("scoring", { ...FAQ_DEFAULTS, raid: { ...FAQ_DEFAULTS.raid, crowdScoring: { ...rs, capFromMove: [1, 6, 12, 20], streakMinAverage: 3 } } });
    expect(moved).toContain("about ±3.5 from the 6th crowd move, about ±5 from the 12th crowd move and about ±8 from the 20th crowd move");
    expect(moved).toContain("less than 3 points on average");
  });

  it("ties at the cut line go through; the boss's tied strike waits", () => {
    const modes = section("modes");
    expect(modes).toContain("everyone tied exactly with the last player through stays in, and the cuts still to come take the extra, a little at each");
    expect(modes).toContain("Only the last cut, into the 1 v 1, breaks a tie");
    expect(modes).toContain("If two are still tied for the worst, nobody is struck");
  });

  it("the worked example is scored by the game's own scoring", () => {
    const t = section("scoring");
    expect(t).toMatch(/A\s+0\.62\s+0\s+\+10/);
    expect(t).toMatch(/D\s+0\.30\s+32\s+−22/);
    expect(t).toContain("(0 + 4 + 4 + 32) / 4 = 10");
  });

  it("the crates' odds", () => {
    const crates = FAQ_DEFAULTS.crates.map((c) => ({ ...c, strip: c.strip.map((x) => (x.tier === "common" ? { ...x, weight: 50 } : x)) }));
    const moved = section("crates", { ...FAQ_DEFAULTS, crates });
    // Common's weight 50 of 110 in all.
    expect(moved).toContain(`${((50 / 110) * 100).toFixed(1)}%`);
  });

  it("boss tokens and boss crates, from the settings: the rule, the price, each crate's ride", () => {
    const t = section("crates");
    expect(t).toContain("A boss battle, won or lost, counts once it reaches 10 of your moves or 5 minutes.");
    expect(t).toContain("your first counted battle always gives you a boss's token");
    expect(t).toContain("25% of the time, up to 3");
    expect(t).toContain("its crate for 3 tokens of that boss, or 1 token and 1 crate key");
    expect(t).toContain("Babur's Boss Crate holds Balloon Pup (2% of the time: the only item behind its Transcendent) and 24 Common to Epic items");
    expect(t).toContain("Puddles' Boss Crate holds Puddles's Mower");
    const moved = section("crates", { ...FAQ_DEFAULTS, bossTokens: { ...FAQ_DEFAULTS.bossTokens, moves: 12, cap: 4 }, bossCratePrice: { tokens: 5, withKey: { tokens: 2, keys: 1 } } });
    expect(moved).toContain("reaches 12 of your moves");
    expect(moved).toContain("up to 4");
    expect(moved).toContain("for 5 tokens of that boss, or 2 tokens and 1 crate key");
  });

  it("XP and levels (Nov 9), from the settings: a level's XP, a game's, the move minimum, each \"No XP\" reason, the caps", () => {
    const t = section("xp");
    expect(t).toContain("Each level takes 500 XP, the same for every level, with no top level. You start at Level 1.");
    expect(t).toContain("more for a longer game, plus 50 XP for a win. A game earns at most 350 XP.");
    expect(t).toContain("(1,200 XP a day before win bonuses)");
    expect(t).toContain("A game counts from your 10th move.");
    // (Eric, Nov 21: a turn the God King played for you is yours: core's ownMoves, the match room's lock.)
    expect(t).toContain("Every turn you take is one of your moves, a turn you call the God King to play included; a turn you let run out isn't.");
    expect(t).toContain('"No XP: the game ended before move 10."');
    expect(t).toContain('"No XP: you resigned before move 10."');
    expect(t).toContain("if you left the match");
    expect(t).toContain("sign in to earn XP");
    expect(t).toContain("5 wins a day");
    expect(t).toContain("08:00 UTC (midnight Pacific)");
    const moved = section("xp", { ...FAQ_DEFAULTS, xp: { ...FAQ_DEFAULTS.xp, perLevel: 1500, perMinute: 12, maxMinutes: 25, win: 40, minMoves: 8, soloWinsPerDay: 3 } });
    expect(moved).toContain("Each level takes 1,500 XP");
    expect(moved).toContain("more for a longer game, plus 40 XP for a win. A game earns at most 340 XP.");
    // (No minutes and no per-minute numbers, Eric, Nov 9: "we dont want players to know they could just stall".)
    for (const x of [t, moved]) {
      expect(x).not.toMatch(/\bminutes?\b|\bmin\b|per minute|a minute/i);
    }
    expect(moved).toContain("from your 8th move");
    expect(moved).toContain("3 wins a day");
  });

  it("coins (Nov 25, PLAY_COINS), from the settings: play coins, the day's cap, the bonus and its steps, the most a day; no minutes", () => {
    const t = section("xp");
    expect(t).toContain("Coins: every game that earns XP also earns coins, by the same rules");
    expect(t).toContain("Play coins: more for a longer game, up to 54 a game, until 300 a day.");
    expect(t).toContain("15 for a win (the same wins as XP's, the friends' lobby rule too), 5 for a draw in ranked 1 v 1, 10 for finishing in your team's top 3 in a 50 v 50, and in Squads by your squad's place: 40 for 1st, 25 for 2nd, 15 for 3rd-4th and 5 for 5th-8th.");
    expect(t).toContain("the first 150 bonus coins of a day pay in full, the next 200 at half, the next 200 at a quarter, then none: at most 300 bonus coins and 600 coins a day in all.");
    const moved = section("xp", { ...FAQ_DEFAULTS, playCoins: { ...PLAY_COINS, perMinute: 2, perDay: 400, bonus: { ...PLAY_COINS.bonus, win: 20 }, bonusSteps: [{ upTo: 100, rate: 1 }, { upTo: 300, rate: 0.5 }] } });
    expect(moved).toContain("up to 60 a game, until 400 a day.");
    expect(moved).toContain("20 for a win");
    expect(moved).toContain("the first 100 bonus coins of a day pay in full, the next 200 at half, then none: at most 200 bonus coins and 600 coins a day in all.");
    // (No per-minute numbers, as XP's: Eric, Nov 9, "we dont want players to know they could just stall".)
    expect(moved).not.toMatch(/\bminutes?\b|per minute|a minute/i);
  });

  it("the coin boost and the Crate Bonus (Nov 26), from the settings: the drops' chances, 2.5x over 2 hours of play, base coins count; no minutes", () => {
    const t = section("xp");
    expect(t).toContain("each daily quest you finish has a 4% chance of a Coin Boost Crate and a 4% chance of a Crate Bonus. A Crate Bonus works at once: your next 5 level-ups that give crates give double crates");
    expect(t).toContain("for 2.5x coins over your next 2 hours of play: play coins and bonus both, the extra paid on top. The day's 300 and the bonus's slowing count only your usual coins.");
    expect(t).toContain("Another crate adds 2 hours more; it never goes above 2.5x. XP is never boosted.");
    const moved = section("xp", { ...FAQ_DEFAULTS, coinBoost: { multiplier: 3, minutes: 90, dropChance: 0.05 }, levelCrateBonus: { levels: 4, dropChance: 0.025 } });
    expect(moved).toContain("a 5% chance of a Coin Boost Crate and a 2.5% chance of a Crate Bonus");
    expect(moved).toContain("your next 4 level-ups that give crates");
    expect(moved).toContain("for 3x coins over your next 1.5 hours of play");
    expect(moved).not.toMatch(/\bminutes?\b|\bmin\b|per minute|a minute/i);
  });

  it("level-up rewards (Nov 20: every other level, a boss crate every 20th), from the settings, in the XP and the crates sections", () => {
    expect(section("xp")).toContain("Level-up rewards: every other level you reach (2, 4, 6, …) gives you 1 crate and 1 crate key, and every 20th level (20, 40, 60, …) also a boss crate you choose");
    expect(section("crates")).toContain("(1 crate and 1 key every other level, and a crate for the day's first game)");
    const moved = { ...FAQ_DEFAULTS, xp: { ...FAQ_DEFAULTS.xp, levelRewardEvery: 3, bossCrateEvery: 30, levelKeys: 2 } };
    expect(section("xp", moved)).toContain("every 3rd level you reach (3, 6, 9, …) gives you 1 crate and 2 crate keys, and every 30th level (30, 60, 90, …)");
    expect(section("crates", moved)).toContain("(1 crate and 2 keys every 3rd level,");
    const each = section("xp", { ...FAQ_DEFAULTS, xp: { ...FAQ_DEFAULTS.xp, levelRewardEvery: 1 } });
    expect(each).toContain("Level-up rewards: every level you reach gives you");
  });

  it("quests (Nov 9, phase 3), from the settings: how many, the rewards, the carry-over, the reroll, the reset", () => {
    const t = section("xp");
    expect(t).toContain("you get 2 daily quests each day and 1 weekly quest each week");
    expect(t).toContain("a daily quest gives +300 XP (some also a crate); the weekly quest gives +1,500 XP, 1 crate and 1 crate key");
    expect(t).toContain("Unfinished dailies stay, up to 3 waiting");
    expect(t).toContain("One free reroll a day for each daily");
    const q = section("xp", { ...FAQ_DEFAULTS, quests: { ...FAQ_DEFAULTS.quests, dailyPerDay: 3, maxDailies: 5, weekly: [{ ...FAQ_DEFAULTS.quests.weekly[0]!, xp: 2000, keys: 2 }] } });
    expect(q).toContain("you get 3 daily quests each day");
    expect(q).toContain("up to 5 waiting");
    expect(q).toContain("the weekly quest gives +2,000 XP, 1 crate and 2 crate keys");
  });

  it("the clock vote's time controls, the default, and a raid's clock", () => {
    const t = section("modes");
    expect(t).toContain("Bullet 3+2 (3 minutes, +2 s a move, at most 10 s on a move), Blitz 5+3 (5 minutes, +3 s a move, at most 15 s on a move) or Rapid 10+5 (10 minutes, +5 s a move, at most 20 s on a move)");
    expect(t).toContain("Nobody voting means Blitz 5+3.");
    expect(t).toContain("as on a chess clock");
    // (A group Boss Battle's clock by its name, as the vote names it.)
    expect(t).toContain("A group Boss Battle is Rapid 10+5.");
    expect(t).not.toMatch(/Variable|Normal \(/);
    // Changed time controls (and a changed default) change the words.
    const V = FAQ_DEFAULTS.clockVote;
    const options = V.options.map((o) => (o.id === "bullet" ? { ...o, label: "Bullet 2+1", patch: { ...o.patch, timeBankSeconds: 120, timeIncrementSeconds: 1, moveClockSeconds: 8 } } : o));
    const moved = section("modes", { ...FAQ_DEFAULTS, clockVote: { options, defaultOption: options.findIndex((o) => o.id === "rapid") } });
    expect(moved).toContain("Bullet 2+1 (2 minutes, +1 s a move, at most 8 s on a move)");
    expect(moved).toContain("Nobody voting means Rapid 10+5.");
  });
});

describe("the FAQ on the start vote (Eric, Oct 24: Normal | Random opening | Freestyle)", () => {
  it("the three starts in the vote's words, the random opening's moves and the default from the data; never Chess960 or Fischer Random", () => {
    const t = section("modes");
    expect(t).toContain(`Normal, the usual starting position; Random opening, a real, balanced opening already ${CROWD_START.randomOpeningMoves} moves in for each side, so the game picks up at move ${CROWD_START.randomOpeningMoves + 1}; or Freestyle: the pieces on the back row start shuffled`);
    expect(t).toContain("To castle in Freestyle, move your king onto its rook");
    expect(t).toContain("Nobody voting means Normal.");
    expect(t).not.toContain("a boss final is played from the usual starting position");
    expect(t).not.toMatch(/960|Fischer/);
    // Other numbers and labels change the words.
    const V = FAQ_DEFAULTS.startVote;
    const options = V.options.map((o) => (o.id === "random" ? { ...o, label: "Book opening", patch: { ...o.patch, openingMoves: 6 } } : o));
    const moved = section("modes", { ...FAQ_DEFAULTS, startVote: { options, defaultOption: options.findIndex((o) => o.id === "freestyle") } });
    expect(moved).toContain("Book opening, a real, balanced opening already 6 moves in for each side, so the game picks up at move 7");
    expect(moved).toContain("Nobody voting means Freestyle.");
  });
});

describe("the FAQ on the Hidden Boss (met in his room in Chess Town; the Crowd's boss final went with the 50 v 50 rework, Nov 16)", () => {
  const him = crowdFinalBoss()!;
  it("Boss Battle's section sends you to his room; the strike line is the raid's only", () => {
    const t = section("modes");
    expect(t).toContain(`The ${him.name} isn't on this screen: he's met in his room in Chess Town.`);
    expect(t).toContain("until half the group is left.");
    expect(t).not.toContain("The Crowd's boss final");
    const renamed = BOSS_ROSTER.map(({ the: _, ...b }) => (b.id === him.id ? { ...b, name: "A Powerful Foe" } : b));
    const moved = section("modes", { ...FAQ_DEFAULTS, roster: renamed });
    expect(moved).toContain("A Powerful Foe isn't on this screen");
    expect(moved).not.toContain(him.name);
  });

  it("his block: met in his room in the town (Nov 13); no God King help, no strikes; the bullet clock and his second phase, numbers from the settings", () => {
    const t = section("boss-powers");
    expect(anchorsOf(faqPage().sections.find((s) => s.id === "boss-powers")!.blocks)).toContain(`boss-${him.id}`);
    expect(t).toContain("Met in Chess Town: up the stairs of his walk-up");
    expect(t).not.toContain("Crowd's boss final");
    expect(t).toContain(`up to ${HIDDEN_ROOM.players} players in his room challenge him together`);
    expect(t).toContain(`within ${HIDDEN_ROOM.capSec / 60} minutes, the request ends`);
    expect(t).toContain(`full as turn ${BOSS_POWERS.bulletTurn} begins`);
    expect(t).toContain(`every bank is ${BOSS_POWERS.bulletBankSeconds / 60} minute`);
    expect(t).toContain(`${RECLUSE_PHASE2.boards} boards of Freestyle chess at once`);
    expect(t).toContain(`against Stockfish at ${RECLUSE_PHASE2.elo}`);
    expect(t).toContain(`A ${RECLUSE_PHASE2.change.countdownSeconds}-second countdown on every board, then`);
    expect(t).toContain("Beaten: his second phase follows: he transforms");
    // (Phase 2's hearts, Eric, Nov 16: each player's own, 10 minutes a board; the allowance for lag is never written.)
    expect(t).toContain(`then 10 minutes a board with no added time`);
    expect(t).toContain(`Each of you has ${RECLUSE_PHASE2.hearts} hearts of your own: a move that takes longer than ${RECLUSE_PHASE2.slowMoveSeconds} s costs one`);
    expect(t).not.toMatch(/6\.5|slowAllow|allowance/);
    // "Still to come" lists only bosses without their art and powers.
    expect(t).toMatch(/Still to come/);
    expect(t.slice(t.indexOf("Still to come"))).not.toContain(him.name);
    const moved = section("boss-powers", { ...FAQ_DEFAULTS, powers: { ...BOSS_POWERS, bulletTurn: 9 }, phase2: { ...RECLUSE_PHASE2, hearts: 10, change: { ...RECLUSE_PHASE2.change, countdownSeconds: 3 } } });
    expect(moved).toContain("full as turn 9 begins");
    expect(moved).toContain("A 3-second countdown on every board");
    expect(moved).toContain("Each of you has 10 hearts of your own");
    expect(moved).toContain("whoever loses all 10 loses their board");
  });

  it("his strength and brain are fixed (no rating decides it), the boy's climbing first (Nov 13); the God King can't help against the man", () => {
    const t = section("boss-brain");
    expect(t).toContain(`The ${him.name} (his room in Chess Town) starts as a boy: Maia at ${num(RECLUSE_CHILD.startRating)}, ${num(RECLUSE_CHILD.stepRating)} stronger every ${RECLUSE_CHILD.everyPlies} moves on the board, up to ${num(childTop())}.`);
    expect(t).toContain(`Beat the boy and the man comes next, whose strength is fixed at ${fixedLevel()}. Neither follows anyone's rating`);
    expect(t).toContain(`Maia at its top rating, ${maiaTopRating()}, with no guard`);
    expect(t).toContain("The boy he starts as has the same brain at his own rating");
    expect(section("god-king")).toContain(`His help doesn't work against the ${him.name} once he's grown up: calling him then only spends a charge. Against the boy he starts as, it works.`);
    expect(section("god-king")).not.toContain("Crowd's boss final");
  });
});

describe("the FAQ on Squads (v2: tokens, blocks, the team vote)", () => {
  it("its numbers come from the settings", () => {
    const Q = FAQ_DEFAULTS.squads;
    const t = section("modes");
    expect(t).toContain(`${Q.tokens.perMatch} tokens for the match`);
    // No block points to start (Eric, Oct 19): the shop's only, so none in round 1.
    expect(t).toContain("no squad starts with block points: buy them in the shop between rounds, for your next match (so round 1 has none)");
    const M = Q.mercenary;
    expect(t).toContain(`Block points (${M.items.blocks.prices!.join(", ")}, then ${M.items.blocks.prices!.at(-1)} coins each, up to ${M.items.blocks.cap} a round): ${M.blockPoints} block points for the match: squads start with none`);
    expect(t).toContain("the team vote");
    expect(t).toContain("a tie is settled by a coin");
    expect(t).not.toContain("Pick and Block");
    const changed = section("modes", { ...FAQ_DEFAULTS, squads: { ...Q, tokens: { ...Q.tokens, perMatch: 3 }, blocks: { ...Q.blocks, bankPerMatch: 7, maxPerTurn: 2, castlingCost: null, cost: { ...Q.blocks.cost, q: 4 } } } });
    expect(changed).toContain("3 tokens for the match");
    expect(changed).toContain("7 block points a match");
    expect(changed).toContain("4 for a queen's;");
    expect(changed).toContain("Up to 2 blocks a turn");
    expect(changed).not.toContain("for castling");
  });
});

describe("the FAQ on Squads' screens (Oct 14: jump to my next board, who's watching; Nov 5: Relay on 3 boards)", () => {
  it("names the setting as the screen does, and says whether it starts on from the setting", () => {
    const t = section("modes");
    expect(t).toContain("Quick board jump (on unless you switch it off, in the gear's list and Settings) takes you straight to the board you play next");
    expect(t).toContain("An eye and pawns over a board show who else is watching it.");
    const off = section("modes", { ...FAQ_DEFAULTS, squadsWatching: { jumpToNext: false } });
    expect(off).toContain("Quick board jump (off unless you switch it on, in the gear's list and Settings)");
  });

  it("Relay: 3 boards and 4 of you in a fixed order, best 2 of 3, the tie, and the turn order's words", () => {
    const t = section("modes");
    expect(t).toContain("Round 1, Relay: 3 boards and 4 of you");
    expect(t).toContain("Best 2 of 3 boards wins; a level score goes to the squad with more boards drawn as Black, then more team clock left.");
    expect(t).toContain('"Your turn · play now"');
  });
});

describe("the FAQ on Squads' team clock (Oct 13: three chess time controls)", () => {
  it("names each time control in chess form with its bank, increment and cap, the default, the free seconds and sudden death, all from the settings", () => {
    const Q = FAQ_DEFAULTS.squads;
    const t = section("modes");
    const mins = (sec: number) => (sec === 60 ? "1 minute" : `${sec / 60} minutes`);
    for (const c of Q.clocks) {
      expect(t).toContain(`${c.label} ${c.bankSeconds / 60}+${c.incrementSeconds} (${mins(c.bankSeconds)}, +${c.incrementSeconds} s a move, at most ${c.capSeconds} s on a move)`);
    }
    expect(t).toContain(`The first ${Q.clocks[0]!.delaySeconds} s of every move are free`);
    const def = Q.clocks.find((c) => c.id === Q.clockDefault)!;
    expect(t).toContain(`Nobody voting means ${def.label} ${def.bankSeconds / 60}+${def.incrementSeconds}.`);
    expect(t).toContain("Every move made in time adds its seconds back");
    expect(t).toContain("sudden death: every move within the free seconds, until moves made in time earn some back");
    expect(t).not.toMatch(/\b(Fast|Normal|Long) \d/);
    // Changed settings: the words follow (an odd bank in m:ss, free seconds and top-ups that differ between options).
    const by = (id: string) => Q.clocks.find((c) => c.id === id)!;
    const clocks = [
      { ...by("rapid"), bankSeconds: 600, incrementSeconds: 5, capSeconds: 25, delaySeconds: 3, topUpSeconds: 120 },
      { ...by("blitz"), bankSeconds: 240, incrementSeconds: 2, capSeconds: 12, delaySeconds: 3, topUpSeconds: 60 },
      { ...by("bullet"), bankSeconds: 90, incrementSeconds: 1, capSeconds: 8, delaySeconds: 2, topUpSeconds: 20 },
    ];
    const changed = section("modes", { ...FAQ_DEFAULTS, squads: { ...Q, clocks, clockDefault: "rapid" } });
    expect(changed).toContain("Rapid 10+5 (10 minutes, +5 s a move, at most 25 s on a move), Blitz 4+2 (4 minutes, +2 s a move, at most 12 s on a move) or Bullet 1:30+1 (1:30 minutes, +1 s a move, at most 8 s on a move)");
    expect(changed).toContain("Nobody voting means Rapid 10+5.");
    expect(changed).toContain("The first few seconds of every move are free (Rapid 3 s, Blitz 3 s, Bullet 2 s); then your squad's clock runs");
    expect(changed).toContain("plus a top-up (Rapid 2 minutes, Blitz 1 minute, Bullet 20 s) as you go through");
  });
});

describe("the FAQ on Squads' modes and Mercenary", () => {
  it("says what the modes are, and Mercenary's numbers come from the settings", () => {
    const Q = FAQ_DEFAULTS.squads;
    const M = Q.mercenary;
    const t = section("modes");
    expect(t).toContain("Classic is just chess");
    expect(t).toContain("Mercenary adds coins");
    expect(t).toContain("coming soon");
    expect(t).toContain(`a knight or bishop ${M.capture.n}`);
    expect(t).toContain(`every match your squad plays pays ${M.played} coins when it ends, win or lose, and winning it pays ${M.matchWin} more`);
    expect(t).toContain(`a board pays double in Pairs and ${M.roundScale[2]} times as much in the final`);
    expect(t).toContain(`A brilliant move pays ${M.brilliant.coins}, at most ${M.brilliant.capPerMatch} times per squad per match`);
    expect(t).not.toMatch(/breather/i);
    expect(t).toContain(`Stockfish token (${M.items.stockfish.price} coins, up to ${M.items.stockfish.cap} a round)`);
    expect(t).toContain(`Shield (${M.items.shield.price} coins`);
    expect(t).toContain(`more for every one of it your squad has already bought in the tournament (${M.priceStep} coins more, unless it says otherwise)`);
    expect(t).toContain("Never the other squad's moves");
    expect(t).toContain("use them or lose them");
    expect(t).toContain(`Time chip (25, 25, 50, 50, then 50 coins each; your squad holds up to ${M.items.chip.cap})`);
    expect(t).toContain(`${M.chipSeconds} seconds more for that move`);
    expect(t).toContain("kept for the next round");
    const changed = section("modes", { ...FAQ_DEFAULTS, squads: { ...Q, mercenary: { ...M, priceStep: 70, chipSeconds: 45, items: { ...M.items, chip: { price: 10, cap: 4, prices: [10, 20] } } } } });
    expect(changed).toContain("(70 coins more, unless it says otherwise)");
    expect(changed).toContain("Time chip (10, 20, then 20 coins each; your squad holds up to 4): tap it during your squad's move, on the board you're playing: 45 seconds more");
  });
});

describe("the FAQ: leaving or resigning", () => {
  it("says how to resign (the gear, on a phone and a computer), what it does, and how long a seat waits (LEAVING)", () => {
    const t = text();
    expect(t).toContain("Leaving or resigning");
    expect(t).toContain("tap the gear at the top right of the match (on a computer, click it), then Resign");
    expect(t).toContain(`Back within ${LEAVING.awayMs / 60_000} minutes, you're still in your seat`);
    expect(text({ ...FAQ_DEFAULTS, leaving: { awayMs: 90_000 } })).toContain("Back within 90 seconds, you're still in your seat");
    expect(faqAnchors(faqPage())).toContain("leaving");
  });

  it("says a ranked 50 v 50 or Squads leave costs LEAVES.leaveRp and locks that mode at LEAVES.lockAt (Dec 5, the mode ranks live)", () => {
    expect(text()).toContain(
      `leaving once it's under way (a 50 v 50 after move 1, Squads once the bracket is drawn) also goes on your record for that mode and, once you're placed, costs ${LEAVES.leaveRp} RP. With ${LEAVES.lockAt} or more among your last ${LEAVES.window} ranked matches of that mode, it's locked for ${LEAVES.lockHours} hours, and a party you're in waits until then.`,
    );
  });

  it("says a solo game left after SOLO_ABANDON.minMoves of your moves counts as a loss, unless you come back and resume it (Nov 22, step 2)", () => {
    expect(text()).toContain(`Leaving a solo game after ${SOLO_ABANDON.minMoves} moves counts as a loss, unless you come back and resume it.`);
    expect(text()).toContain(`"You have a game in progress" offers Resume or Forfeit (a loss; under ${SOLO_ABANDON.minMoves} moves, nothing counts).`);
    expect(text({ ...FAQ_DEFAULTS, soloAbandon: { minMoves: 12 } })).toContain("Leaving a solo game after 12 moves counts as a loss, unless");
  });
});

describe("the FAQ keeps to how the game works", () => {
  it("says nothing about how the app talks to the server, admin or test controls", () => {
    // ("Token" alone is a login's; Squads' same-move tokens, Mercenary's Stockfish tokens and boss tokens are the game's own
    // things, so a line about them may say it.)
    const t = text()
      .split("\n")
      .map((l) => (/same-move|stockfish token|boss tokens?\b/i.test(l) ? l.replace(/\btokens?\b/gi, "") : l))
      .join("\n");
    expect(t).not.toMatch(/\/api\b|websocket|endpoint|protocol|durable|\bhost\b|admin|secret|token|rate limit|\?[a-z]+=|test switch|trigger ultimate/i);
  });

  it("is built the same every time (no randomness)", () => {
    expect(text()).toBe(text());
    expect(faqSections().map((s) => s.id)).toEqual(faqPage().toc.map((t) => t.id));
  });
});

describe("the FAQ's text format", () => {
  it("headings, lists, tables, formulas, notes and links", () => {
    const blocks = parse(`### A heading {#here}\n\nSome **bold** and a [link](#here).\n\n- one\n- two\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n$ x = 1\n$ y = 2\n\n> **Note.** Planned.`);
    expect(blocks.map((b) => b.kind)).toEqual(["heading", "para", "list", "table", "formula", "note"]);
    expect(blocks[0]).toEqual({ kind: "heading", id: "here", text: "A heading" });
    expect(linksOf(blocks)).toEqual(["#here"]);
    const table = blocks[3]!;
    expect(table.kind === "table" && table.rows.length).toBe(1);
    expect(blocks[4]).toEqual({ kind: "formula", lines: ["x = 1", "y = 2"] });
    expect(inlineText(blocks[1]!.kind === "para" ? blocks[1]!.inlines : [])).toBe("Some bold and a link.");
  });

  it("a row of rank emblems by id, each captioned with its tier and division", () => {
    const [b] = parse("!emblems gold-d3 transcendent");
    expect(b).toEqual({ kind: "emblems", items: [{ id: "gold-d3", caption: "Gold III" }, { id: "transcendent", caption: "Transcendent" }] });
    expect(plainText([b!])).toBe("[Emblems: Gold III, Transcendent]");
  });

  it("a heading without an id gets one from its words", () => {
    expect(parse("### The God King's save")[0]).toEqual({ kind: "heading", id: "the-god-king-s-save", text: "The God King's save" });
  });
});

describe("the FAQ: 1 v 1", () => {
  it("the mode, the vote's rule worked out by the game's own rule, the clocks, ranks, placements and coins, from the settings", () => {
    const t = text();
    expect(faqAnchors(faqPage())).toContain("mode-1v1");
    expect(t).toContain("Bullet 1+1 on the left, Blitz 3+2 in the middle and Rapid 10+5 on the right");
    expect(t).toContain("Bullet and Blitz make Bullet 2+1, Blitz and Rapid Blitz 5+3. Bullet against Rapid makes Blitz 3+2.");
    expect(t).toContain(`you both have ${RANKED_1V1.voteSeconds} seconds to drag your pawn`);
    expect(t).toContain(`Each side has ${RANKED_1V1.firstMoveSeconds} seconds for its first move`);
    expect(t).toContain("Wood, Silver, Gold, Paragon, Illustrious, Sublime and Radiant, each with divisions V (the lowest) to I. A division is 80 rank points (RP)");
    expect(t).toContain("nobody goes below Wood V with 0 RP");
    expect(t).toContain("Pearlescent, the 500 highest ranks, and above it Transcendent, the 100 highest, both from 80 RP in Radiant I");
    expect(t).toContain("outside the top 500, you stay Radiant I and your RP keeps counting past 80");
    expect(ranked1v1(RANKED_1V1)).not.toMatch(/\b(Iron|Bronze|Platinum|Emerald|Diamond|Master|Grandmaster|Champion)\b/);
    // Each tier's emblem, a division's steps, and the top two's.
    expect(t).toContain("[Emblems: Wood V, Silver V, Gold V, Paragon V, Illustrious V, Sublime V, Radiant V]");
    expect(t).toContain("[Emblems: Gold V, Gold IV, Gold III, Gold II, Gold I]");
    expect(t).toContain("[Emblems: Pearlescent, Transcendent]");
    expect(t).toContain(`your first ${RANKED_1V1.placements.games} games show "Placement 1/${RANKED_1V1.placements.games}"`);
    expect(t).toContain("at most Radiant V."); // (Named as the pill names it: it cut the old label at " · ", Nov 25.)
    expect(t).toContain(`about +${RANKED_1V1.points.perGame} for a win and −${RANKED_1V1.points.perGame} for a loss against a player at your level`);
    // (Coins since Nov 25: PLAY_COINS, as every game; ranked's own per-minute coins are gone.)
    expect(t).toContain(`a ranked game pays coins as every game does (Coins): more for a longer game, ${PLAY_COINS.bonus.win} coins more for a win and ${PLAY_COINS.bonus.draw} coins for a draw.`);
    expect(ranked1v1(RANKED_1V1)).not.toMatch(/coins a minute|games a day pay coins/);
    // Colors (Eric, Nov 25): in turn, as evenly as it can; no White edge in the rating.
    expect(t).toContain("Colors: the game gives each player White and Black in turn, as evenly as it can, so nobody is stuck on one color.");
    expect(t).toContain(
      `Nobody gets the same color more than ${RANKED_1V1.colors.maxInRow} games in a row unless it can't be helped; otherwise White goes to whichever of you has had Black more often in your last ${RANKED_1V1.colors.recentGames} ranked games (if that's even, whoever had Black last).`,
    );
    expect(t).toContain("Your rating doesn't change by color: over many games each color evens out.");
    // Changed numbers change the words.
    const R = {
      ...RANKED_1V1,
      voteSeconds: 7,
      controls: RANKED_1V1.controls.map((c) => (c.id === "blitz-rapid" ? { ...c, baseSeconds: 240 } : c)),
      colors: { recentGames: 20, maxInRow: 3 },
    };
    const changed = text({ ...FAQ_DEFAULTS, ranked: R });
    expect(changed).toContain("you both have 7 seconds");
    expect(changed).toContain("Blitz and Rapid Blitz 4+3");
    expect(changed).toContain("more than 3 games in a row unless it can't be helped; otherwise White goes to whichever of you has had Black more often in your last 20 ranked games");
  });
});

describe("the FAQ's chat entry (the town square's typed chat, Oct 28; the global chat's, Nov 7)", () => {
  it("says what typed chat allows, from the settings, that it's off until turned on, and that a reported town message is kept", () => {
    const s = section("fair-play");
    expect(s).toContain("Chat is typed in the global chat (a computer's right column), the town square, and match and lobby chat once you turn chat on");
    expect(s).toContain("Chat is off until you turn it on");
    expect(s).toContain("up to 80 characters, one message every 5 seconds in the global chat and in matches (15 in the town square)");
    // (Dec 3: it reads as a guest does. The line said "keeps the preset lines" until the handbook's text changed with #1228.)
    expect(s).toContain("a device that answered the age question \"too young\" reads as a guest does (\"Chat is read-only.\")");
    expect(s).toContain("if someone reports a town square message, the report keeps its words and when it was said, for a moderator to read");
    expect(s).toContain("tap a message in the town square to report it");
    expect(s).toContain(`The profile's "${FAIRPLAY.reports.typedReason}" keeps the player's last ${FAIRPLAY.reports.typedLines} typed messages`);
  });
});

describe("the FAQ's rating entry (Eric, Oct 28)", () => {
  it("Your rating says when your ranking changes, from the settings: 30 real players (15 in a raid), or the share's own counts (the sentence home's ⓘ carried until Oct 28)", () => {
    expect(text()).toContain("Your ranking changes only in a match with at least 30 real players (15 in a group Boss Battle). Solo games never change it.");
    expect(text({ ...FAQ_DEFAULTS, rankedShare: 0.2 })).toContain("Your ranking changes only in a match with at least 20 real players (10 in a group Boss Battle).");
  });
});

describe("ranked's leave rules in the FAQ (L1): every number from LEAVES", () => {
  it("as set: −5, then −10 with the lockouts; a leave's 10 more; the last 20, the waits and the 24-hour lock; 90 days", () => {
    const t = rankedLeaving(LEAVES);
    expect(t).toContain("A dodge to level 1 costs 5 RP; from level 2 it costs 10 RP and locks you out of 1 v 1 for 5 minutes, then 30 minutes, 2 hours and 12 hours at most.");
    expect(t).toContain("each 12 hours without a dodge lowers it by one again");
    expect(t).toContain("unless it's before your 3rd move");
    expect(t).toContain("a loss, then 10 RP more.");
    expect(t).toContain("counted over your last 20 ranked games and dodges. With 3 or more, every 1 v 1 search waits 2 minutes longer before you can be matched (5 minutes with 5 or more). With 8 or more, 1 v 1 is locked for 24 hours.");
    expect(t).toContain("kept 90 days");
    // (The review's fixes: Cancel, the grace before you count as gone, a no-show only once told, the window's games.)
    expect(t).toContain("Pressing Cancel the moment a match is found, before the game opens on your screen, isn't a dodge; once it has opened, Cancel is the same as Abort.");
    expect(t).toContain("you count as gone only after 12 seconds without a connection");
    expect(t).toContain("while you've been gone 12 seconds or more and your opponent is still there");
    expect(t).toContain("not turning up once your device was told a match was found");
    expect(t).toContain("Every ranked game you finish that counts for your rank pushes an old one out of the count.");
    expect(ranked1v1(RANKED_1V1)).toContain(t);
  });
  it("follows the settings when they change", () => {
    const t = rankedLeaving({ ...LEAVES, dodgeRp: [4, 9], leaveRp: 15, dodgeLockoutMin: [0, 10, 60], lockAt: 9, lockHours: 48, quickResignMoves: 4 });
    expect(t).toContain("A dodge to level 1 costs 4 RP; from level 2 it costs 9 RP and locks you out of 1 v 1 for 10 minutes, then 1 hour at most.");
    expect(t).toContain("a loss, then 15 RP more.");
    expect(t).toContain("With 9 or more, 1 v 1 is locked for 48 hours.");
    expect(t).toContain("before your 4th move");
    expect(rankedLeaving({ ...LEAVES, goneGraceMs: 20_000 })).toContain("only after 20 seconds without a connection");
  });
});
