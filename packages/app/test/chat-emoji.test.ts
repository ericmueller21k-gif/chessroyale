import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { RESIDENTS } from "@chessroyale/core";
import { CHAT_EMOJI, chatEmoji, emojiParts } from "../src/chat-emoji.tsx";
import { DEFAULT_ICON, GLYPH_ART, GLYPH_INK, legacyIconGlyph } from "../src/glyph-art.ts";

describe("the chat's own pixel emoji (Nov 7)", () => {
  it("about eight, each a 12 × 12 drawing with a unique :name: code", () => {
    expect(CHAT_EMOJI.length).toBeGreaterThanOrEqual(8);
    expect(new Set(CHAT_EMOJI.map((e) => e.name)).size).toBe(CHAT_EMOJI.length);
    for (const e of CHAT_EMOJI) {
      expect(e.name).toMatch(/^[a-z]{2,16}$/);
      expect(e.rows).toHaveLength(12);
      for (const r of e.rows) expect(r).toMatch(/^[.kwsgGrRtTbep]{12}$/);
    }
  });

  it("a known code becomes its emoji; anything else stays as typed", () => {
    const parts = emojiParts("gg :crown: :nope: x:knight:y");
    expect(parts.map((p) => (typeof p === "string" ? p : `<${p.name}>`))).toEqual(["gg ", "<crown>", " :nope: x", "<knight>", "y"]);
    expect(emojiParts("plain")).toEqual(["plain"]);
    expect(chatEmoji("crown")?.label).toBe("Crown");
  });
});

/**
 * No stock emoji on screen (Eric, Dec 4): where the app shows a little picture it's one of ours (components/Glyph.tsx, glyph-art.ts),
 * never the phone's emoji. This reads the app's code (src/, but the dev-only previews in src/dev/), comments left out, and fails on any
 * emoji character, so new code that reaches for one is caught here. A stored emoji that's only a key (an old account's icon) is written
 * as its code (`"\u265F"`). Kept as text, because each reads as type in the text's own font: ▶ (a play triangle), ↩ (the undo
 * arrow), ♥ (a heart in the town's canvas text) and ™ (the name's trademark). A brilliant move is "!!", as chess writes it
 * (‼ can show as a red emoji). docs/decisions/2026-12-11-stock-emoji-out.md.
 */
describe("our own pictures, no stock emoji (Dec 11)", () => {
  const KEPT_AS_TEXT = new Set(["▶", "↩", "♥", "™"]);
  const SRC = join(__dirname, "../src");
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) return p === join(SRC, "dev") ? [] : files(p);
      return /\.(tsx?|css)$/.test(f) ? [p] : [];
    });
  /** The code without its comments, each line where it was. */
  const code = (text: string) => text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, "")).replace(/(^|[^:\\"'`])\/\/.*$/gm, "$1");

  it("the app's code has no emoji character outside comments (but the few kept as text)", () => {
    const found: string[] = [];
    for (const f of files(SRC))
      code(readFileSync(f, "utf8"))
        .split("\n")
        .forEach((line, i) => {
          for (const [ch] of line.matchAll(/\p{Extended_Pictographic}/gu)) if (!KEPT_AS_TEXT.has(ch)) found.push(`${relative(SRC, f)}:${i + 1} ${ch}`);
        });
    expect(found).toEqual([]);
  });

  it("the marks kept as text are drawn as type on every phone (Dec 15: an iPhone draws ↩ and ▶ as its color emoji otherwise)", () => {
    const css = code(readFileSync(join(SRC, "styles.css"), "utf8"));
    expect(css).toMatch(/:root\s*\{\s*font-variant-emoji:\s*text;\s*\}/);
  });

  it("each drawing is 12 × 12 in the palette, and every old emoji icon has its own", () => {
    for (const [id, rows] of Object.entries(GLYPH_ART)) {
      expect(rows, id).toHaveLength(12);
      for (const r of rows) expect([...r].every((c) => c === "." || c in GLYPH_INK) && r.length === 12, `${id}: ${r}`).toBe(true);
    }
    expect(legacyIconGlyph(DEFAULT_ICON)).toBe("pawn");
    expect(legacyIconGlyph(undefined)).toBe("pawn");
    const drawn = RESIDENTS.icons.map((i) => legacyIconGlyph(i));
    expect(new Set(drawn).size, drawn.join(" ")).toBe(RESIDENTS.icons.length);
  });
});

