import { beatenNow } from "../unlocks.ts";

/**
 * A boss tile's mark (Dec 3, docs/decisions/2026-12-03-boss-marks.md): a small round check in the tile's bottom corner, filled with the
 * difficulty's own color (the difficulty picker's, `--bd`) once you've beaten him alone on it, gold when beaten another way, and only
 * its greyed ring until then (nothing hidden). It sits over the tile's art, so the tile keeps its size and nothing moves when the
 * server's answer comes. Its words are its button's title (`markLabel`, unlocks.ts). Redrawn by `useUnlocks` in the screen showing it.
 */
export function BossMark({ boss }: { boss: string }) {
  const marks = beatenNow();
  const won = marks.has(boss);
  return (
    <span class={`boss-mark${won ? " won" : ""}`} data-level={marks.get(boss) ?? undefined} aria-hidden="true">
      {won && (
        <svg viewBox="0 0 24 24" focusable="false">
          <path d="M6 12.5l4 4 8-9" fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" />
        </svg>
      )}
    </span>
  );
}
