import { RANKS, SQUARE, type Battle, type CardEffect, type RushEvent, type Side } from "@chessroyale/chess/rush";
import type { EffectId } from "./figures/index.ts";
import type { RushSound } from "./sounds.ts";

/** What a hero's trick shows on the board and sounds like: by what each part of it does, never by whose it is (draw.ts, Battle.tsx). */

export type Acted = Extract<RushEvent, { e: "acted" }>;
export interface Shown {
  id: EffectId;
  x: number;
  y: number;
  side: Side;
  big: number;
}

/** On each piece a part reaches. Null: an event of its own shows it right after (turned, wound, sent, zapped, drew), or it's no piece's. */
function onPiece(e: CardEffect): { id: EffectId; big: number } | null {
  switch (e.do) {
    case "damage": return { id: "burst", big: Math.min(0.5, 0.18 + e.amount / 300) };
    case "unwind": return { id: "puff", big: 0.8 };
    case "shove": return { id: "dust", big: 1.8 };
    case "status":
      switch (e.status) {
        case "frozen": return { id: "frost", big: 0.8 };
        case "hidden": return { id: "puff", big: 1 };
        // (Worn for as long as it lasts, a ring, a shield, flames or goo: this marks the moment it comes.)
        case "stuck": case "slowed": case "burning": return { id: "dust", big: 1.4 };
        default: return { id: "wound", big: 1 };
      }
    case "turn": case "swap": case "wind": case "send": case "zapSame": case "wall": case "pull": case "bar": case "draw": case "upgrade": case "hero":
      return null;
  }
}

/** Everything a trick shows of its own: on the pieces it reached, on the hero for one that fills the bar or draws, and in the middle for a pull. */
export function trickShows(act: Acted, events: readonly RushEvent[], b: Battle): Shown[] {
  const shown: Shown[] = [];
  const hero = b.units.find((u) => u.id === act.unit);
  for (const part of act.trick) {
    if (part.do === "pull") shown.push({ id: "stomp", x: 4 * SQUARE, y: (RANKS / 2) * SQUARE, side: act.side, big: 2 });
    if ((part.do === "bar" || part.do === "draw") && hero) shown.push({ id: "wound", x: hero.x, y: hero.y, side: act.side, big: 1.8 });
    const fx = onPiece(part);
    if (!fx) continue;
    const who = "who" in part ? part.who : "all";
    for (const id of new Set(act.units)) {
      const u = b.units.find((v) => v.id === id);
      if (!u || (who !== "all" && (who === "yours") !== (u.side === act.side))) continue;
      // (A shield took the blow: nothing struck it.)
      if (part.do === "damage" && !events.some((h) => h.e === "hurt" && h.unit === id)) continue;
      // (A piece of theirs you can't see gives itself away by nothing but going out of sight.)
      if (u.side === 1 && u.on.some((o) => o.effect === "hidden") && !(part.do === "status" && part.status === "hidden")) continue;
      shown.push({ ...fx, big: fx.big * (u.kind.startsWith("hero:") ? 1.6 : 1), x: u.x, y: u.y, side: u.side });
    }
  }
  return shown;
}

/** What a trick sounds like, but for what an event of its own sounds. */
export function trickSounds(act: Acted): RushSound[] {
  return act.trick.flatMap((e): RushSound[] => {
    if (e.do === "turn" || e.do === "swap" || e.do === "send" || e.do === "zapSame" || e.do === "draw") return [];
    if (e.do === "bar" || e.do === "pull") return ["card"];
    if (e.do === "wall") return ["stomp"];
    if (!act.units.length) return [];
    // (A scratch every second makes no noise.)
    if (e.do === "damage" && e.amount < 10) return [];
    if (e.do === "damage" || e.do === "shove") return ["shove"];
    return [e.do === "status" && e.status === "frozen" ? "frost" : "card"];
  });
}
