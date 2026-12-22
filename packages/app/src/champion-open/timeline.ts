/**
 * Opening a champion (Eric, Dec 21; docs/decisions/2026-12-21-champion-reveal.md): its one timeline, read by the picture (ChampionOpen.tsx)
 * and the sound. In ms from the opening's first frame: the big pawn stirs twice, it's pulled off its base, the champion is there, dark
 * against the light, then lit; he strikes with his own noise and stands, and his name comes up.
 */
import { CHROMAS, type ChromaId, type ItemTier } from "@chessroyale/core";
import type { GodKingAnim } from "../characters/god-king.ts";
import type { CrateCue } from "../crate-open/timeline.ts";

export const OPEN = {
  /** Before the first frame, the pawn standing still: the browser makes the moving parts' layers in it (one frame of about 60 ms). */
  leadMs: 160,
  /** The spotlight comes up on the pawn. */
  spotMs: 350,
  /** The two rattles, the second harder. */
  stir1At: 650,
  stir1Ms: 260,
  stir2At: 1180,
  stir2Ms: 420,
  /** The pull: the pawn strains (`liftAt`), comes loose (`looseAt`: the light bursts out) and is gone (`goneAt`). */
  liftAt: 1720,
  looseAt: 1960,
  goneAt: 2560,
  /** He turns from a dark shape to lit. */
  litAt: 2560,
  litMs: 260,
  /** He raises his weapon and shouts, strikes, and stands. */
  raiseAt: 2760,
  /** His name, his color and its chance, then Done. */
  nameAt: 3500,
  doneAt: 3950,
  /** Everything has come up: where a tap skips to. */
  endAt: 4300,
} as const;

/** What he does once lit, each once, then his idle. His sounds play on the cue in each (sprite.ts `Frame.cue`). */
export const SHOW: readonly { anim: GodKingAnim; ms: number; sound?: "gkHyuah" | "gkSlash" }[] = [
  { anim: "raise", ms: 250, sound: "gkHyuah" },
  { anim: "raised", ms: 330 },
  { anim: "slash", ms: 370, sound: "gkSlash" },
];

/** How rare a color is, as the crates' tiers: how big its light is, and which sting it gets. By its chance, in percent. */
export function chromaTier(id: ChromaId): ItemTier {
  const w = CHROMAS.find((c) => c.id === id)!.weight;
  return w >= 20 ? "common" : w >= 8 ? "uncommon" : w >= 4 ? "rare" : w >= 2.5 ? "epic" : w >= 1 ? "legendary" : "mythic";
}

/**
 * The colors whose light isn't their cloth's: Midnight, Inferno and Royal are too dark to shine, so theirs is brighter; Stained Glass
 * shines in its five jewels.
 */
const SHINES: Readonly<Record<string, readonly [string, string, ...string[]]>> = {
  midnight: ["#4f68cf", "#bcd2ff"],
  inferno: ["#ff6a1a", "#ffb03a"],
  royal: ["#9a5cf0", "#f0b73c"],
  "stained-glass": ["#4a86ff", "#ff3d5e", "#ffb02e", "#2fd67e", "#b364ff"],
};
/** The color's light: its own and its second tone where it has one, or every tone it shines in. */
export function chromaLight(id: ChromaId): readonly [string, string, ...string[]] {
  const c = CHROMAS.find((x) => x.id === id)!;
  return SHINES[id] ?? [c.hex, c.hex2 ?? c.hex];
}
export const chanceText = (id: ChromaId): string => `${CHROMAS.find((c) => c.id === id)!.weight}% chance`;

/** The opening's made sounds (the champion's own are played apart: SHOW). */
export const openCues = (id: ChromaId): CrateCue[] => [
  { at: OPEN.stir1At, sound: "pawn-stir1" },
  { at: OPEN.stir2At - 250, sound: "pawn-hum" },
  { at: OPEN.stir2At, sound: "pawn-stir2" },
  { at: OPEN.looseAt - 30, sound: "pawn-lift" },
  { at: OPEN.looseAt, sound: `sting-${chromaTier(id)}` },
];
