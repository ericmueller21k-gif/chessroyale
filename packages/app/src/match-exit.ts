import { bossInText } from "@chessroyale/core";
import { oneSeat, type ExitKind, type GameView } from "./game.ts";
import type { MatchExit } from "./components/MatchMenu.tsx";
import { livesLeftWords } from "./tower.ts";
import { yourModeLeaveCost } from "./ranked.ts";
import { t } from "./i18n/index.ts";

/**
 * Leaving the match on screen (Resign, or Leave): the app's own handler (App.tsx registers it: it knows where to go
 * next), so the control in any screen's top line can call it.
 */
let handler: (() => void) | null = null;
/** Where leaving goes: home, or back to the town square (a boss's battle from the town's challenge: the app sets it). */
let exitTo: "home" | "town" = "home";
export function setExitTo(to: "home" | "town") {
  exitTo = to;
}

export function onExitMatch(fn: () => void): () => void {
  handler = fn;
  return () => {
    if (handler === fn) handler = null;
  };
}

export function exitMatch() {
  handler?.();
}

/** What the top line's control offers for this match right now (null: nothing to leave), with the confirm's words. */
export function exitFor(m: GameView): MatchExit | null {
  const kind = m.exit;
  // (Its words read when they're shown: the app asks before a match's words are here.)
  return kind ? { kind, get note() { return exitNote(m, kind); }, go: exitMatch } : null;
}

/** A maze's fight left before your first move: who wins it (Santa; a pair's match, `pair`, "Cocoa and Nutmeg"). */
export const leftMazeFight = (who: string, pair = false) => t(pair ? "match.exitMazePair" : "match.exitMaze", { who });

/** The confirm's line: what happens if you go now. */
export function exitNote(m: Pick<GameView, "serverPaced" | "seatToBot" | "boss" | "totalPlayers" | "standings" | "simul" | "tower" | "towerParty" | "modeRanked" | "settings" | "fromMaze">, kind: ExitKind): string {
  const online = !!m.serverPaced;
  // (A Battle Tower floor: free before your 2nd move, core's leaveFloor; a loss after: a life spent and the climb on, or with none left the
  // run's end (Nov 20).)
  if (m.tower) {
    if (kind === "leave") return t("match.exitTowerFree");
    return m.tower.lives > 0 ? t("match.exitTowerLife", { lives: livesLeftWords(m.tower.lives - 1) }) : t("match.exitTowerEnd");
  }
  // (The Hidden Boss's phase 2: resigning is your board's; leaving once it's decided ends the battle. Online (Nov 13) a bot plays
  // your board on, from the phase change on.)
  if (online && m.simul && kind === "resign") return t("match.exitBoardBot");
  if (!online && m.simul?.playing) return kind === "resign" ? t("match.exitBoardLost") : t("match.exitBattleEnds");
  // (Online, every phase 2 board decided: everyone's result stands, the results on their way. The scoreboard shows its board
  // players still in until then: phase2Standings.)
  const out = !!m.standings().find((s) => s.isYou)?.out || (online && !!m.simul?.decided);
  if (kind === "leave") {
    if (out) return online ? t("match.exitOutHome") : t("match.exitOutSee");
    // (A token dungeon's fight, on the device or refereed with nobody else in it: left before your first move, it's a loss in the maze.)
    if (m.fromMaze && m.boss) return leftMazeFight(bossInText(m.boss.name));
    if (!online) return exitTo === "town" ? t("match.exitTown") : t("match.exitHome");
    if (oneSeat(m)) return t("match.exitHome");
    // (A party's tower floor goes back to the Battle Tower's floor room, never home: Eric, Nov 22.)
    if (m.towerParty) return t(m.seatToBot ? "match.exitTowerBot" : "match.exitTowerFreed");
    return t(m.seatToBot ? "match.exitHomeBot" : "match.exitHomeFreed");
  }
  if (!online) return m.boss && m.totalPlayers === 1 ? t("match.exitGameLoss") : t("match.exitMatchLoss");
  if (oneSeat(m)) return t("match.exitLoss");
  const note = m.seatToBot ? t("match.exitLossBot") : t("match.exitLossOn");
  // (A 50 v 50 that counts for the rank (the server says so: someone to compare with, outside your party; never bots, guests or your
  // own party alone): what leaving costs it, in 1 v 1's form, when your leaves count (Dec 5; #1263's review, B1).)
  const cost = m.modeRanked ? yourModeLeaveCost("crowd") : null;
  return cost ? `${note} ${cost}` : note;
}
