import { SQUADS_LOBBY } from "@chessroyale/core";
import { cond, type Cond } from "./ledger.ts";

const DAY = 86_400_000;

/**
 * Squads' daily cap (SQUADS_LOBBY.rewardsPerDay): fewer than that many Squads placement rewards (crates) in the account's ledger
 * on the reward's own UTC day, checked in the same statement as this one goes in (two lobbies ending at once can't both pass it).
 */
export const squadsDailyCap =
  (at: number) =>
  (account: string): Cond => {
    const day = Math.floor(at / DAY) * DAY;
    return cond(
      "(SELECT COUNT(*) FROM ledger WHERE account = ? AND reason = 'reward' AND leg = 0 AND op_id LIKE 'squads:%' AND created_at >= ? AND created_at < ?) < ?",
      account,
      day,
      day + DAY,
      SQUADS_LOBBY.rewardsPerDay,
    );
  };
