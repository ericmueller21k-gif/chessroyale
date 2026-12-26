import { useEffect, useState } from "preact/hooks";
import { CUT_REWARD, hasRewards, type XpGrant } from "@chessroyale/core";
import { onlineGameXp } from "./account.ts";
import { popupVisitFree, noteGameFinished, takePopup } from "./first-games.ts";
import { otherNoticeUp } from "./quests.ts";
import { tutorialsHeld } from "./tutorial/open.ts";

/**
 * What a player who was cut from a 50 v 50 and left it earned (Dec 26; docs/decisions/2026-12-26-cut-player-rewards.md). The room pays them
 * with everyone, at the match's end, when they're long gone. So Leave notes the match on this device (`noteCutLeave`), and home asks for its
 * reward (`GET /api/xp`, as the end page does) until it's there, then shows it once (components/RewardBox.tsx `CutRewardCard`).
 */
export interface CutLeave {
  code: string;
  /** Your place as the cut gave it, out of everyone the match began with. Null: not known (left before the app heard it). */
  place: number | null;
  of: number;
  /** When you left. */
  at: number;
}
/** One match: leaving a second one before the first's reward showed replaces it. */
const KEY = "hunchess.cutLeave";

export function noteCutLeave(c: CutLeave): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(c));
  } catch {
    // (No storage: they aren't told, as before.)
  }
}

export function cutLeave(now = Date.now()): CutLeave | null {
  try {
    const c = JSON.parse(localStorage.getItem(KEY) ?? "null") as CutLeave | null;
    if (!c) return null;
    if (typeof c.code === "string" && typeof c.at === "number" && now - c.at < CUT_REWARD.keepDays * 86_400_000) return c;
    localStorage.removeItem(KEY);
  } catch {
    // (Unreadable, or no storage: none.)
  }
  return null;
}

/** Takes the note off the device. False: it's gone already (another tab showed it), or it's a later match's. */
function takeCutLeave(c: CutLeave): boolean {
  if (cutLeave()?.at !== c.at) return false;
  localStorage.removeItem(KEY);
  return true;
}

/** When this page last asked for the match it's about, so coming and going on home never asks sooner. */
let asked: { of: number; at: number } | null = null;
/** How long until the next ask: a first one soon after you left (a match nobody is left in ends at once), then one every `askMs`. Null: no
 * more on this page (the match is long over, and it has been asked for). */
export const nextAskIn = (c: CutLeave, last: { of: number; at: number } | null, now = Date.now()): number | null =>
  last?.of !== c.at ? Math.max(0, c.at + CUT_REWARD.firstAskMs - now) : now - c.at > CUT_REWARD.overHours * 3_600_000 ? null : Math.max(0, last.at + CUT_REWARD.askMs - now);

/** The XP and the coins a grant paid. */
export const paidBy = (x: XpGrant): { xp: number; coins: number } => ({
  xp: Math.max(0, x.after - x.before),
  coins: x.coins ? x.coins.play + x.coins.bonus + (x.coins.boost?.coins ?? 0) : 0,
});

export interface CutReward {
  xp: XpGrant;
  place: number | null;
  of: number;
  /** When you left it: the card says so. */
  at: number;
}

/**
 * Home's: the reward to show now, once it's in, and its close. `clear`: nothing else is up on home. Only then does it ask, and only with the
 * page in view, so a reward that comes is one that can show; what isn't clear waits, still on the device, for later or the next visit.
 */
export function useCutReward(clear: boolean): { reward: CutReward | null; close: () => void } {
  const [reward, setReward] = useState<CutReward | null>(null);
  useEffect(() => {
    if (!clear || reward) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let over = false;
    const wait = () => {
      const c = cutLeave();
      const ms = c && !over ? nextAskIn(c, asked) : null;
      if (c && ms !== null) timer = setTimeout(() => void ask(c), ms);
    };
    const ask = async (c: CutLeave) => {
      if (document.hidden) {
        timer = setTimeout(() => void ask(c), CUT_REWARD.askMs);
        return;
      }
      asked = { of: c.at, at: Date.now() };
      const xp = (await onlineGameXp(c.code, Date.now() - c.at).catch(() => null))?.xp;
      if (over) return;
      if (!xp) return wait();
      // (Something else came up while it asked: it stays due.)
      if (!popupVisitFree("cut") || tutorialsHeld() || otherNoticeUp() || !takeCutLeave(c)) return;
      // (The match reached its result: one of this player's finished games, first-games.ts.)
      noteGameFinished();
      const paid = paidBy(xp);
      if (!paid.xp && !paid.coins && !hasRewards(xp.rewards)) return;
      takePopup("cut");
      setReward({ xp, place: c.place, of: c.of, at: c.at });
    };
    wait();
    return () => {
      over = true;
      clearTimeout(timer);
    };
  }, [clear, reward]);
  return { reward, close: () => setReward(null) };
}
