import { notTwice } from "../characters/said.ts";

/**
 * The bosses' shared reaction lines (Eric, Dec 6: "maybe it's like 30 or 40 total"; drafted in docs/ideas/tower-shop-v2.md on the tower
 * shop v2 design's branch), the categories the Dice Block uses: one of his pieces frozen, one stunned (a Moonbeam, Rapid Fire's dizzy), a
 * piece dropped in for you, a general power used, "unfair!", and shrugging it off. `{piece}` is the piece's word; a line marked for one
 * piece (`only`) is used only for that piece. Pure, so every screen picks the same line from the moment's key.
 */
export type ReactionKind = "frozen" | "stunned" | "piece" | "general" | "unfair" | "shrug";

interface Line {
  text: string;
  only?: string;
}

export const REACTION_LINES: Record<ReactionKind, readonly Line[]> = {
  frozen: [{ text: "My {piece}! It's frozen solid." }, { text: "Cold tricks won't save you." }, { text: "Thaw out, you useless {piece}!" }, { text: "Ice? Really?" }, { text: "Brr. I'll remember that." }],
  stunned: [{ text: "My {piece} is seeing stars." }, { text: "Wake up, {piece}!" }, { text: "A cheap shot. I'll remember that." }, { text: "Dizzy? Not for long." }, { text: "Shake it off, {piece}." }],
  piece: [
    { text: "Another {piece}?" },
    { text: "Where did that {piece} come from?" },
    { text: "One more {piece}. Still not enough." },
    { text: "Reinforcements? How desperate." },
    { text: "A measly pawn's not going to save you.", only: "pawn" },
    { text: "A queen? Now that's just rude.", only: "queen" },
  ],
  general: [{ text: "What was that?" }, { text: "I don't like tricks." }, { text: "The old man has new toys." }, { text: "Spend all you want. I'm still winning." }, { text: "Ooh, shiny. It won't matter." }],
  unfair: [{ text: "Unfair!" }, { text: "Hey! That's against the rules!" }, { text: "I'm telling the seal." }, { text: "That's not chess!" }, { text: "Who sold you that?" }],
  shrug: [{ text: "You think that's going to help you?" }, { text: "That's all you've got?" },{ text: "Cute." }, { text: "I've seen worse." }, { text: "That won't save you." }],
};

/**
 * A Freeze item landing on his piece (Eric, Dec 9: "your king says something like their bishop is frozen! Or the enemy says "Nooo not my
 * bishop""): the God King's line or the boss's, each naming the piece (`{piece}`).
 */
export const FREEZE_LINES = {
  king: ["Their {piece} is frozen!", "Their {piece} is frozen solid.", "Their {piece} is frozen stiff."],
  boss: ["Nooo, not my {piece}!", "My {piece}! It's frozen solid.", "Thaw out, you useless {piece}!"],
} as const;

/** Who says it and what, for a Freeze landing (`key`: the same on every screen, so everyone hears the same line): half each. */
export function freezeLine(key: string, piece: string): { by: "king" | "boss"; text: string } {
  const h = hash(key);
  const by = h % 2 === 0 ? "king" : "boss";
  const lines = FREEZE_LINES[by];
  return { by, text: notTwice(lines, key, h >>> 1).replace("{piece}", piece) };
}

/** A small, stable hash (FNV-1a): the same pick on every screen. */
const hash = (s: string) => [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/**
 * The boss's line (`key`: the moment's, the same everywhere): the effect's own category, or one use in 4 "unfair!" or "shrug" instead,
 * half each, so the same item doesn't always draw the same kind of line; a line for one piece only when it's that piece. `piece`: the
 * piece's word.
 */
export function reactionLine(kind: ReactionKind, key: string, piece = "piece"): string {
  const h = hash(key);
  const k: ReactionKind = h % 4 === 0 ? (h % 8 === 0 ? "unfair" : "shrug") : kind;
  const lines = REACTION_LINES[k].filter((l) => !l.only || l.only === piece);
  const pick = lines[(h >>> 3) % lines.length]!;
  return pick.text.replace("{piece}", piece);
}
