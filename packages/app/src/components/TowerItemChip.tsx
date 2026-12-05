import { useEffect, useState } from "preact/hooks";
import { ITEM_BEATS } from "@chessroyale/chess";
import { PIECE_ITEMS, isPieceItem, isTowerItem, pieceItemWait, towerItem } from "@chessroyale/core";
import type { BossView, GameView } from "../game.ts";
import { momentsOf } from "./BossPowers.tsx";
import { ItemPiece } from "./TowerItem.tsx";

/**
 * When the landing on screen now puts its piece down (ms, wall clock), or null: none playing. The chip stays greyed until then: the rules'
 * state has the item landed as its moment begins, and the screen shows it landing only as the piece comes down (LESSONS, "A storm that
 * showed before its scene": a layer drawn from the rules' state waits for its moment too).
 */
function landsAt(boss: BossView, phase: GameView["phase"], landed: { at: number }): number | null {
  // (Landed as this turn began: while he still "thinks" over it (the step's engines), its moment is still to come.)
  if (landed.at !== boss.crowdMoves || phase.kind !== "boss") return null;
  if (phase.thinking || phase.intro || !phase.until) return Infinity;
  const m = momentsOf(boss, phase.until).find((x) => x.kind === "item");
  return m ? m.at + ITEM_BEATS.dropAt + ITEM_BEATS.fallMs : null;
}

/**
 * The item you carry into this floor, in the match's top bar (Eric's design: "the match's top bar shows the carried item, greyed until it
 * lands"): its piece and name, greyed with when it will land until it has (its moment's drop on screen), then lit. Yours only (`holder`:
 * solo's "you", or your account on a party floor). Nothing when you carry none. One size whatever it says (tower.css `.ti-chip`).
 */
export function TowerItemChip({ boss, holder, phase }: { boss: BossView; holder: string | null; phase: GameView["phase"] }) {
  const mine = boss.towerItems?.find((i) => i.holder === holder);
  const at = mine?.landed ? landsAt(boss, phase, mine.landed) : null;
  const [, redraw] = useState(0);
  // (Lit as the piece comes down: drawn again then.)
  useEffect(() => {
    if (at === null || at === Infinity || at <= Date.now()) return;
    const t = setTimeout(() => redraw((n) => n + 1), at - Date.now() + 16);
    return () => clearTimeout(t);
  }, [at]);
  if (!mine || !isTowerItem(mine.item)) return null;
  const id = mine.item;
  const def = towerItem(id);
  const landed = !!mine.landed && (at === null || Date.now() >= at);
  const piece = isPieceItem(id) ? PIECE_ITEMS[id] : "p";
  const wait = isPieceItem(id) ? pieceItemWait(id) : "";
  return (
    <span class={`ti-chip${landed ? " ti-landed" : ""}`} data-tower-item={id} data-landed={landed ? "1" : "0"} role="status" aria-label={landed ? `${def.name}: landed` : `${def.name}: ${wait}`}>
      <ItemPiece side={boss.crowdSide} piece={piece} />
      <span class="ti-words">
        <span class="ti-name">{def.name}</span>
        <span class="ti-wait">{landed ? "Landed" : wait}</span>
      </span>
    </span>
  );
}
