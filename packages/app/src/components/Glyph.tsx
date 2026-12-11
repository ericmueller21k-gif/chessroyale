import type { JSX } from "preact";
import { chatEmoji, pixelPaths } from "../chat-emoji.tsx";
import { GLYPH_ART, GLYPH_INK, type GlyphArtId } from "../glyph-art.ts";
import { Bolt } from "./PowerUpButton.tsx";
import { Flame } from "./StreakFire.tsx";
import { GearIcon } from "./MatchMenu.tsx";
import { TowerItemIcon } from "./TowerItemIcon.tsx";

/**
 * The one way the app draws a small picture in a line, a button or a badge, where a stock emoji used to be (Eric, Dec 4: "I just
 * want to make sure it wasn't like a stock fire emoji you used, because that'd be shit"). A pixel drawing of ours (glyph-art.ts),
 * one of the chat's own emoji, or an icon the game already draws for that thing (the power-up's bolt, the streak's flame, the
 * gear, the Dice Block). It takes the box an emoji had: about a letter square, on the text's line (`.glyph`), so nothing
 * moves. With `label` it's a named picture (`role="img"`); without, it's hidden from a screen reader (the words beside it say it).
 * test/no-stock-emoji.test.ts keeps stock emoji out of the app's code. docs/decisions/2026-12-11-stock-emoji-out.md.
 */
const CHAT = { crown: "crown", trophy: "trophy", clock: "clock", knight: "knight", rook: "rook", wave: "happypawn" } as const;

const DRAWN: Record<"bolt" | "fire" | "gear" | "dice", () => JSX.Element> = {
  bolt: () => <Bolt />,
  fire: () => <Flame width={12} height={16} />,
  gear: () => <GearIcon />,
  dice: () => <TowerItemIcon id="dice-block" glow={false} />,
};

export type GlyphId = GlyphArtId | keyof typeof CHAT | keyof typeof DRAWN;

export const GLYPH_IDS: readonly GlyphId[] = [...(Object.keys(GLYPH_ART) as GlyphArtId[]), ...(Object.keys(CHAT) as (keyof typeof CHAT)[]), ...(Object.keys(DRAWN) as (keyof typeof DRAWN)[])];

/** A pixel drawing: its rows, crisp. */
function Pixels({ id, rows }: { id: string; rows: readonly string[] }) {
  return (
    <svg viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">
      {pixelPaths(`glyph:${id}`, rows, GLYPH_INK).map(([fill, d]) => (
        <path key={fill} fill={fill} d={d} />
      ))}
    </svg>
  );
}

function art(id: GlyphId): JSX.Element {
  if (id in DRAWN) return DRAWN[id as keyof typeof DRAWN]();
  if (id in CHAT) return <Pixels id={id} rows={chatEmoji(CHAT[id as keyof typeof CHAT])!.rows} />;
  return <Pixels id={id} rows={GLYPH_ART[id as GlyphArtId]} />;
}

export function Glyph({ id, label, title, class: cls = "" }: { id: GlyphId; label?: string; title?: string; class?: string }) {
  return (
    <span
      class={`glyph glyph-${id}${cls ? ` ${cls}` : ""}`}
      data-glyph={id}
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": "true" })}
      title={title}
    >
      {art(id)}
    </span>
  );
}

/**
 * A player's icon from before the icon builder: an emoji they picked (the server's ICONS), drawn as ours. Each stored emoji is a key
 * here and never shown; one this table doesn't know (none should reach it) shows the pawn, the default.
 */
const LEGACY_ICONS: Readonly<Record<string, GlyphId>> = {
  "♟": "pawn",
  "♞": "knight",
  "♝": "bishop",
  "♜": "rook",
  "♛": "queen",
  "♚": "king",
  "\u{1F981}": "lion",
  "\u{1F98A}": "fox",
  "\u{1F43A}": "wolf",
  "\u{1F985}": "eagle",
  "\u{1F409}": "dragon",
  "\u{1F525}": "fire",
  "⚡": "bolt",
  "\u{1F451}": "crown",
  "\u{1F3AF}": "target",
  "\u{1F9E0}": "brain",
};
/** The default icon as the server stores it (accounts.ts, `icon TEXT NOT NULL DEFAULT`): the pawn. */
export const DEFAULT_ICON = "♟";
export const legacyIconGlyph = (icon: string | undefined): GlyphId => LEGACY_ICONS[(icon ?? "").replace(/️/g, "")] ?? "pawn";
