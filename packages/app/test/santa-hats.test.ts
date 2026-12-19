import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { POWER_IDS } from "@chessroyale/core";
import type { VNode } from "preact";
import { battleDecor } from "../src/components/BossPowers.tsx";
import { HatArt, hatSquareAt, santaDecor, santaIntroDecor } from "../src/dungeon/holiday/SantaHats.tsx";
import type { BossView } from "../src/game.ts";
import { POWER_WORDS } from "../src/power-words.ts";
import { REFUSED, REFUSED_OTHER, THROUGH, refusedLine } from "../src/refused.ts";

// Santa's naughty and nice on the screens (Eric's brief, Dec 17: "one of Santa's pawns wears a black Santa cap, another wears a red
// Santa hat"; the rule: chess santa-hats.test.ts): the hat each pawn wears, drawn with the piece, and the dock's words for the
// capture that doesn't happen.

const view = (santa: { naughty: string | null; nice: string | null } | null, crowdSide: "w" | "b" = "w", id = "santa") => ({ id, crowdSide, powers: { santa } }) as unknown as BossView;

describe("Santa's hats on his two pawns", () => {
  it("puts the black cap on his naughty pawn and the red hat on his nice pawn, on those two squares alone", () => {
    const d = santaDecor(view({ naughty: "c7", nice: "f7" }))!;
    expect(d.of("c7", "bp")?.cls).toBe("sn-hatted sn-naughty-pawn");
    expect(d.of("f7", "bp")?.cls).toBe("sn-hatted sn-nice-pawn");
    expect((d.of("c7", "bp")!.kids as VNode<{ kind: string; dark: boolean }>).props).toEqual({ kind: "naughty", dark: true });
    expect((d.of("f7", "bp")!.kids as VNode<{ kind: string; dark: boolean }>).props).toEqual({ kind: "nice", dark: true });
    for (const sq of ["a7", "c6", "f6", "e2"]) expect(d.of(sq, "bp"), sq).toBeNull();
  });

  it("is never on a piece of yours, nor on a piece of his that isn't a pawn (your capture shown on the square before the rules count it)", () => {
    const d = santaDecor(view({ naughty: "c7", nice: "f7" }))!;
    for (const code of ["wp", "wn", "wq", "bn", "bq", "bk"]) {
      expect(d.of("c7", code), code).toBeNull();
      expect(d.of("f7", code), code).toBeNull();
    }
  });

  it("is on his white pawns when you play Black, with a dark face on the light pawn", () => {
    const d = santaDecor(view({ naughty: "b2", nice: "g2" }, "b"))!;
    expect(d.of("b2", "wp")?.cls).toBe("sn-hatted sn-naughty-pawn");
    expect((d.of("g2", "wp")!.kids as VNode<{ kind: string; dark: boolean }>).props).toEqual({ kind: "nice", dark: false });
    expect(d.of("b2", "bp")).toBeNull();
  });

  it("keeps the one hat left once the other is off, and is nothing with both off, with no hats in the view, or against another boss", () => {
    const nice = santaDecor(view({ naughty: null, nice: "f5" }))!;
    expect(nice.of("f5", "bp")?.cls).toBe("sn-hatted sn-nice-pawn");
    const naughty = santaDecor(view({ naughty: "c5", nice: null }))!;
    expect(naughty.of("c5", "bp")?.cls).toBe("sn-hatted sn-naughty-pawn");
    expect(santaDecor(view({ naughty: null, nice: null }))).toBeUndefined();
    expect(santaDecor(view(null))).toBeUndefined();
    expect(santaDecor(view({ naughty: "c7", nice: "f7" }, "w", "clown"))).toBeUndefined();
    expect(santaDecor(null)).toBeUndefined();
  });

  it("draws the pieces again only when a hat moves or comes off: its key is the two squares (Eric, Oct 27 and Dec 18: nothing redrawn that hasn't changed)", () => {
    const key = (n: string | null, c: string | null) => santaDecor(view({ naughty: n, nice: c }))!.key;
    expect(key("c7", "f7")).toBe(key("c7", "f7"));
    expect(key("c7", "f7")).not.toBe(key("c6", "f7"));
    expect(key("c7", "f7")).not.toBe(key("c7", "f5"));
    expect(key("c7", "f7")).not.toBe(key(null, "f7"));
    expect(key("c7", "f7")).not.toBe(key("f7", "c7"));
  });

  it("is one still drawing for each hat: the cap, its band and bobble and a little face, with nothing that animates", () => {
    const shapes = (kind: "naughty" | "nice") => {
      const svg = HatArt({ kind, dark: true }) as VNode<{ class: string; viewBox: string; children: unknown[] }>;
      expect(svg.type).toBe("svg");
      expect(svg.props.class).toBe(`sn-hat sn-${kind}`);
      // (The piece's own box: board/pieces/hunchess/bp.svg is drawn in 45 by 45.)
      expect(svg.props.viewBox).toBe("0 0 45 45");
      return JSON.stringify(svg.props.children);
    };
    const [naughty, nice] = [shapes("naughty"), shapes("nice")];
    // (Eric: a black cap, a red hat.)
    expect(naughty).toContain("#1c1c22");
    expect(naughty).not.toContain("#d62b36");
    expect(nice).toContain("#d62b36");
    // (The two faces differ: slanted brows and a smirk, round eyes and a smile.)
    expect(naughty).not.toBe(nice);
    for (const s of [naughty, nice]) expect(s).not.toMatch(/animate|transition|keyframes/i);
  });

  it("is on the board in his battle: the battle's decor carries it, and no other boss's battle does", () => {
    const boss = { ...view({ naughty: "c7", nice: "f7" }), name: "Santa" } as BossView;
    const d = battleDecor(boss);
    expect(d?.of("c7", "bp")?.cls).toContain("sn-naughty-pawn");
    expect(d?.of("f7", "bp")?.cls).toContain("sn-nice-pawn");
    expect(d?.of("a7", "bp") ?? null).toBeNull();
  });
});

describe("his hats through his intro (the director's browser check, Dec 19: they popped onto two bare pawns as play began)", () => {
  // An opening where his naughty pawn went c7 to c5 and his nice pawn stayed home.
  const history = ["e2e4", "c7c5", "g1f3", "d7d6"];
  it("each hat is on its pawn from his card's first frame, and follows it through the opening's replay", () => {
    expect(hatSquareAt("c5", history, 4)).toBe("c5");
    expect(hatSquareAt("c5", history, 2)).toBe("c5");
    expect(hatSquareAt("c5", history, 1)).toBe("c7");
    expect(hatSquareAt("c5", history, 0)).toBe("c7");
    expect(hatSquareAt("f7", history, 0)).toBe("f7");
    expect(hatSquareAt(null, history, 0)).toBeNull();
    const boss = view({ naughty: "c5", nice: "f7" });
    const start = santaIntroDecor(boss, history, 0)!;
    expect(start.of("c7", "bp")?.cls).toBe("sn-hatted sn-naughty-pawn");
    expect(start.of("c5", "bp")).toBeNull();
    expect(start.of("f7", "bp")?.cls).toBe("sn-hatted sn-nice-pawn");
    const end = santaIntroDecor(boss, history, history.length)!;
    expect(end.of("c5", "bp")?.cls).toBe("sn-hatted sn-naughty-pawn");
    // (With the whole opening shown, it's the battle's own decor, key and all: nothing is drawn again as play begins.)
    expect(end.key).toBe(santaDecor(boss)!.key);
    expect(start.key).not.toBe(end.key);
    // (From the start position, as in his own match: the same from the first frame on.)
    expect(santaIntroDecor(view({ naughty: "c7", nice: "f7" }), [], 0)!.key).toBe(santaDecor(view({ naughty: "c7", nice: "f7" }))!.key);
    expect(santaIntroDecor(view({ naughty: "c7", nice: "f7" }, "w", "moo"), [], 0)).toBeUndefined();
    expect(santaIntroDecor(view(null), [], 0)).toBeUndefined();
  });
  it("the boss screen draws them in the intro, built again only when a hatted pawn moves", () => {
    const screen = readFileSync(new URL("../src/screens/Boss.tsx", import.meta.url), "utf8");
    // (Before: `intro ? undefined : battleDecor(...)`, no decor at all until play.)
    expect(screen).toMatch(/decor=\{top\?\.decor \?\? \(intro \? introHats : battleDecor\(/);
    expect(screen).toMatch(/const introHats = useMemo\(\(\) => santaIntroDecor\(hatter, history, plies\), \[!!hatter, plies, hatter\?\.powers\?\.santa\?\.naughty, hatter\?\.powers\?\.santa\?\.nice\]\);/);
  });
});

describe("the dock's words when you try to take his nice pawn", () => {
  // His pawn on e5 in its red hat, his naughty pawn on h7; yours on d4 can take it in chess.
  const FEN = "6k1/5ppp/8/4p3/3P4/8/5PPP/6K1 w - - 0 1";
  const boss = (naughty: string | null) => ({ id: "santa", powers: { santa: { naughty, nice: "e5" } } });

  it("say to take the naughty pawn first, the hint the brief asks for, and nothing once the naughty pawn is gone", () => {
    expect(refusedLine(boss("h7"), FEN, "d4e5")).toBe(REFUSED.nice);
    expect(REFUSED.nice).toBe("Take the naughty pawn first.");
    // (With the naughty pawn gone the capture is a plain move: no reason of his to give.)
    expect(refusedLine(boss(null), FEN, "d4e5")).toBe(REFUSED_OTHER);
    // (A move that isn't that capture: none of his either.)
    expect(refusedLine(boss("h7"), FEN, "d4d5")).toBe(REFUSED_OTHER);
  });

  it("are no longer than the longest line the dock already holds whole at 320 px (e2e/sawyer.spec.ts measures every one in the browser)", () => {
    const others = Object.entries(REFUSED).filter(([k]) => k !== "nice").map(([, l]) => l.length);
    expect(REFUSED.nice.length).toBeLessThanOrEqual(Math.max(...others));
    expect(THROUGH.nice.length).toBeLessThanOrEqual(Math.max(...Object.entries(THROUGH).filter(([k]) => k !== "nice").map(([, l]) => l.length)));
  });
});

describe("his powers' names", () => {
  it("are on the list the test switches and the words go by", () => {
    expect(POWER_IDS).toContain("naughtynice");
    expect(POWER_IDS).toContain("sleighride");
    expect(POWER_WORDS.naughtynice).toBe("his nice pawn is safe until you take his naughty pawn");
    expect(POWER_WORDS.sleighride).toBe("Sleigh Ride");
  });
});
