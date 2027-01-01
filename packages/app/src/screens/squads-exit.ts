import type { NetSquadsLobby } from "@chessroyale/chess/squads";
import type { MatchExit } from "../components/MatchMenu.tsx";
import type { SquadsClient } from "../squads.ts";
import { squadName } from "../squads-view.ts";
import { t } from "../i18n/index.ts";
import { yourModeLeaveCost } from "../ranked.ts";

// (Off Squads' screens, Squads.tsx, which load on entry: the app asks these on home. Nov 10, phone load.)

export interface SquadsActions {
  /** Leave this lobby and go home. */
  onHome: () => void;
  /** Resign (mid-bracket, your squad still in): a loss, a bot in your seat, then the resign screen. */
  onResign: () => void;
  /** Leave and queue again (solo), or back to your party. */
  onAgain: () => void;
  /** That was tapped, the next lobby being asked for: its button greyed. */
  asking?: boolean;
  /** You came with a party: "Back to your party" instead of the solo queue. */
  party: boolean;
}

/**
 * What leaving means in a Squads lobby right now (MatchMenu, the standings' Leave): before the bracket, Leave (a bot
 * takes your seat, nothing recorded); with your squad still in it, Resign (a loss at the worst place it can still
 * finish, a bot in your seat for good); your squad out, Leave (its result stands). Null: nothing to leave.
 */
export function squadsExit(client: SquadsClient, actions: SquadsActions): MatchExit | null {
  const lobby = client.lobby;
  if (!lobby || client.left || client.resigning || client.resigned || lobby.phase === "waiting") return null;
  // (The results, but for the final's last move, still shown before them.)
  const ended = lobby.phase === "results";
  if (ended && !client.landing((m) => m.round === 2)) return null;
  const sq = client.mySquad;
  if (lobby.phase !== "bracket" && !ended) return { kind: "leave", get note() { return t("squads.exitHomeBot"); }, go: actions.onHome };
  if (!sq || client.placed || ended) return { kind: "leave", get note() { return t("squads.exitStands"); }, go: actions.onHome };
  // (A Squads lobby that counts for the rank (the server says so: another squad with a person in it): what leaving costs it, in 1 v 1's
  // form, when your leaves count (Dec 5; #1263's review, B1).)
  // (The notes are read as they're drawn, once the match's words are here: the app asks for this exit before then.)
  return {
    kind: "resign",
    get note() {
      const cost = lobby.ranked ? yourModeLeaveCost("squads") : null;
      return [t("squads.exitResign", { squad: squadName(sq.id) }), cost].filter(Boolean).join(" ");
    },
    go: actions.onResign,
  };
}

/** For the queue frame: whether the lobby is still gathering (the waiting room shows). */
export const squadsWaiting = (lobby: NetSquadsLobby | null) => !lobby || lobby.phase === "waiting" || lobby.phase === "filled";
