import { describe, expect, it } from "vitest";
import { CRATE_BONUS, bonusOddsLine, bossCrateDef, crateDef } from "@chessroyale/core";
import { BonusCard } from "../src/screens/Crates.tsx";
import { BONUS } from "../src/crate-open/timeline.ts";
import { TokenArt } from "../src/components/TokenArt.tsx";
import { FAQ_DEFAULTS, faqPage } from "../internal/faq-content.ts";
import { handbookPage } from "../src/handbook/content.ts";

/**
 * "BONUS!" (Nov 24; Dec 23, docs/decisions/2026-12-23-bonus-crate-opens.md): after the item's reveal card, the crate's art and its
 * name, with no button and no key, as it opens by itself; each crate's odds line and the FAQ's.
 */
type V = { type: unknown; props: Record<string, unknown> & { children?: unknown } };
/** Every element in a tree, as returned (components left unrendered: their props say what they'd draw). */
function nodes(node: unknown, out: V[] = []): V[] {
  if (Array.isArray(node)) node.forEach((n) => nodes(n, out));
  else if (node && typeof node === "object" && "props" in node) {
    out.push(node as V);
    nodes((node as V).props.children, out);
  }
  return out;
}
/** Every bit of text in a tree. */
function texts(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(texts);
  if (typeof node === "string" || typeof node === "number") return [String(node)];
  if (node && typeof node === "object" && "props" in node) return texts((node as V).props.children);
  return [];
}
const card = (id: string) => BonusCard({ crate: (crateDef(id) ?? bossCrateDef(id))! });

describe("the bonus crate's card", () => {
  it("a series crate: BONUS! and the crate's name, with no button and no word of a crate or key to keep", () => {
    const tree = card("winter-1");
    expect(texts(tree).join("")).toBe("BONUS!");
    const all = nodes(tree);
    expect(all.some((n) => (n.props as { name?: string }).name === "Winter Crate · Series 1")).toBe(true);
    // (No boss token on a series crate.)
    expect(all.some((n) => n.type === TokenArt || n.type === "button")).toBe(false);
  });

  it("a boss crate: its boss's own drawn crate (Dec 6, no token)", () => {
    const all = nodes(card("boss-tiger"));
    expect(all.find((n) => typeof n.type === "function" && n.type !== TokenArt && (n.props as { boss?: string }).boss)?.props.boss).toBe("tiger");
    expect(all.some((n) => n.type === TokenArt)).toBe(false);
    expect(all.some((n) => (n.props as { name?: string }).name === "Babur's Boss Crate")).toBe(true);
  });

  it("comes a beat after the item's card has formed, and stays long enough to read before its crate opens", () => {
    expect(BONUS.afterCardMs).toBeGreaterThanOrEqual(1000);
    expect(BONUS.cardAt).toBeLessThan(BONUS.beamMs);
    expect(BONUS.holdMs).toBeGreaterThanOrEqual(1200);
  });
});

describe("the bonus crate's odds line", () => {
  it("each crate's odds panel and the FAQ say it in one plain line, from CRATE_BONUS", () => {
    expect(bonusOddsLine()).toMatch(/^Opening a series or boss crate: 25% chance of a bonus crate, one of \d+ crates chosen evenly /);
    expect(CRATE_BONUS.chance).toBe(0.25);
    expect(bonusOddsLine(0.3)).toContain("Opening a series or boss crate: 30% chance");
    const faq = (src = FAQ_DEFAULTS) => faqPage(src).sections.find((s) => s.id === "crates")!.body;
    expect(faq()).toContain(`**Bonus crates.** ${bonusOddsLine()}`);
    expect(faq({ ...FAQ_DEFAULTS, crateBonus: { chance: 0.1 } })).toContain("10% chance of a bonus crate");
    expect(faq()).toContain("The Welcome Crate and crates of bosses not yet released aren't in it.");
    // (The players' Handbook too, Dec 1.)
    expect(handbookPage().sections.find((x) => x.id === "crates")!.body).toContain(bonusOddsLine());
  });
});
