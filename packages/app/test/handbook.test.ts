import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BOSS_ROSTER, CROWD_VOTES, LEAVES, RANKED_1V1, SQUADS, adminFirst, controlLabel, isPlayable, zoneControl } from "@chessroyale/core";
import { clockLabel } from "@chessroyale/chess/squads";
import { CREDITS, HANDBOOK_DEFAULTS, handbookAnchors, handbookPage, handbookPlainText, handbookSections } from "../src/handbook/content.ts";
import { inlineText, linksOf, parse, plainText } from "../src/handbook/markdown.ts";
import { OLD_FAQ_IDS, handbookPathOf, handbookTarget } from "../src/handbook/route.ts";
import { powersLine } from "../src/power-words.ts";

/**
 * The HunChess Handbook (Eric, Dec 1; docs/decisions/2026-12-01-handbook.md): Chess first first, then the live modes, bosses, fair
 * play, crates and XP, then the privacy policy and the terms; short, what a player needs and never how we do it; every number from the
 * settings; the old FAQ and legal addresses land on their sections.
 */
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
const page = handbookPage();
const text = (id: string) => plainText(page.sections.find((s) => s.id === id)!.blocks);

describe("the Handbook's contents", () => {
  it("Chess first comes first, then the modes, bosses, fair play, crates and XP; the privacy policy and the terms close it", () => {
    expect(page.toc.map((t) => t.id)).toEqual(["chess-first", "ranked", "crowd", "squads", "bosses", "fair-play", "crates", "xp", "privacy", "terms"]);
  });

  it("Chess first is the director's text for Eric (Dec 1) with Rank Protection's (Dec 2), at most 350 words, and names no engine or signal", () => {
    const t = text("chess-first");
    expect(words(t)).toBeGreaterThanOrEqual(150);
    expect(words(t)).toBeLessThanOrEqual(350);
    for (const claim of ["Rank Protection", "you get every point back", "1 v 1 is just chess", "Team modes are real chess too", "Bosses are fun and balanced on purpose", "We test everything before it ships", "Two engines work together", "Fair play is protected in layers", "We know how real players at every level play, from millions of games", "Play that falls far outside that, in one game or over many, is flagged for review automatically", "Nothing is pay-to-win", "Every ban can be appealed", "A real person reviews the case before anyone is banned", "can't come back with a new account"]) expect(t).toContain(claim);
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
    expect(own.match(/[^.]*\bdevices?\b[^.]*\./gi)?.map((x) => x.trim())).toEqual(["- Help from an engine, another device or another person is cheating."]);
    expect(text("crates")).toContain("Our server opens every crate.");
  });

  it("never names the Hidden Boss", () => {
    expect(own).toContain("A hidden boss waits somewhere in town.");
    expect(own).not.toMatch(/Hidden Boss|Recluse/);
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
  });

  it("50 v 50's three votes in the game's own words, with their defaults", () => {
    const t = text("crowd");
    for (const v of CROWD_VOTES) {
      expect(t).toContain(v.title);
      for (const o of v.options) expect(t).toContain(o.label);
      expect(t).toContain(`No vote means ${v.options[v.defaultOption]!.label}.`);
    }
  });

  it("Squads' clocks and tokens", () => {
    const t = text("squads");
    for (const c of SQUADS.clocks) expect(t).toContain(clockLabel(c));
    expect(t).toContain(`${SQUADS.tokens.perMatch} same-move tokens`);
  });

  it("every boss a player can meet, with the boss menu's words for its powers; none for admins first", () => {
    const t = text("bosses");
    for (const b of BOSS_ROSTER.filter(isPlayable)) expect(t).toContain(`${b.name}: ${powersLine(b)}.`);
    for (const b of BOSS_ROSTER.filter((x) => adminFirst(x))) expect(t).not.toContain(`${b.name}:`);
  });

  it("every crate's odds (the terms promise them here)", () => {
    const crates = page.sections.find((s) => s.id === "crates")!;
    const tables = crates.blocks.filter((b) => b.kind === "table");
    expect(tables.map((b) => (b.kind === "table" ? inlineText(b.head[0]!) : ""))).toEqual(["Box", "Color", "Purity"]);
    expect(text("crates")).toContain("The Mythic Crate is all Transcendent spins");
  });
});

describe("the credits (in the terms)", () => {
  it("four lines (Eric, Dec 1): Stockfish and Maia with their source, everything else one link to the licenses file, and no AI-generated music or sounds", () => {
    const blocks = parse(CREDITS);
    expect(blocks).toHaveLength(1);
    expect(blocks[0]!.kind === "list" && blocks[0]!.items.length).toBe(4);
    // (Eric, Dec 1: "none of the music, in fact none of the sounds in the game, were generated with AI... it's too important to leave out.")
    expect(CREDITS).toContain("**Music and chess sounds:** all original, made for HunChess.");
    expect(CREDITS).toContain("No AI music generators, and nothing copied from anyone else's music.");
    expect(linksOf(blocks)).toEqual(["/engine/stockfish-source.tar.gz", "/engine/COPYING.txt", "/engine/maia/maia-box-source.tar.gz", "/licenses/third-party.txt"]);
    // Every other credit's notice is in that file.
    const file = readFileSync(new URL("../public/licenses/third-party.txt", import.meta.url), "utf8");
    for (const x of ["FluidR3_GM", "SIL Open Font", "Preact", "chess.js", "/engine/maia/LICENSE.txt"]) expect(file, x).toContain(x);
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
  it("opens from /handbook, the old /faq, /privacy, /terms and /copyright; nothing else", () => {
    for (const p of ["/handbook", "/faq", "/privacy", "/terms", "/copyright", "/faq/"]) expect(handbookPathOf(p), p).toBe(true);
    for (const p of ["/", "/settings", "/faqs", "/handbook/x"]) expect(handbookPathOf(p), p).toBe(false);
  });

  it("/privacy and /terms open their sections, /copyright the terms' copyright line", () => {
    expect(handbookTarget("/privacy", "", has)).toBe("privacy");
    expect(handbookTarget("/terms", "", has)).toBe("terms");
    expect(handbookTarget("/copyright", "", has)).toBe("copyright");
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
