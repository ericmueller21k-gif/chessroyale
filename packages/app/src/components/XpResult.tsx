import { useEffect, useState } from "preact/hooks";
import type { XpGrant } from "@chessroyale/core";
import type { ShownModeRank } from "../ranked.ts";
import { followGameRank, gameXp } from "../xp.ts";

/*
 * (The XP box of Nov 9 lived here; the end screen (Nov 20, components/EndScreen.tsx) replaced it on every result screen.)
 */

/** A result screen's XP for its match (online: by its lobby code; solo: when its result comes back). Undefined: still coming. */
export function useGameXp(match: object, opts: { code?: string | null; solo?: boolean }): XpGrant | null | undefined {
  const [xp, setXp] = useState<XpGrant | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void gameXp(match, opts).then((x) => live && setXp(x));
    return () => {
      live = false;
    };
  }, [match]);
  return xp;
}

/**
 * A result screen's 50 v 50 or Squads rank (R2, Dec 5), asked with its XP (useGameXp, which the screen also calls): undefined while it's
 * coming, null for none (an unranked match, a solo game).
 */
export function useGameRank(match: object, opts: { code?: string | null; solo?: boolean }): ShownModeRank | null | undefined {
  const [rank, setRank] = useState<ShownModeRank | null | undefined>(opts.solo ? null : undefined);
  useEffect(() => {
    if (opts.solo) return setRank(null);
    void gameXp(match, opts);
    return followGameRank(match, setRank);
  }, [match]);
  return rank;
}
