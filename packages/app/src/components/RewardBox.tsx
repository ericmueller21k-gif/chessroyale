import { clockLocale, t, told } from "../i18n/index.ts";
import { rewardWords, streakWords, waitWords } from "../reward-words.ts";
import type { JSX } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { BOOST_CRATE_NAME, CRATE_BONUS_NAME, LEVEL_CRATE_BONUS, XP, crateDef, hasRewards, rewardDrops, rewardLines, type CrateLook, type XpGrant, type XpRewards } from "@chessroyale/core";
import { refreshProfile } from "../account.ts";
import { paidBy, type CutReward } from "../cut-reward.ts";
import { worded } from "../lazy.tsx";
import { nth } from "../public-profile.ts";
import { fmt } from "./RankBar.tsx";
import { useAccount } from "../screens/Profile.tsx";
import { play } from "../sound.ts";
import { BetaCrateArt, ClausCrateArt, HunchessCrateArt, KeyArt, MythicCrateArt, SpringCrateArt, WinterCrateArt } from "./Items.tsx";
import { CoinBoostCrateArt, CrateBonusArt } from "./BoostArt.tsx";
import { InventoryLayer } from "./PageLayer.tsx";

/**
 * What a game paid beside its XP (Nov 9, XP phase 2; core's XpRewards): a paying level's crates and key ("Level 8!": every 2nd level
 * since Nov 20), every 20th level's boss crate to choose, the daily reward's crate and a quest's. **The reward card** (Nov 22; Eric:
 * "more in the ... UI scheme of ... when you open a crate ... more in the center of the screen, and it should pop more ... an OK, or ...
 * go to inventory"): once the XP box's bar has filled, a card in the crate screens' blue window (`ff-window`, the locker's dialog and
 * its dimmed back, as the token box), popping in as a crate's reveal does (`reveal-in`), centered, the crate and the key big with their
 * counts, the lines, then **OK** (Escape or a tap outside too) and **Go to inventory** (**Open it now** with a crate here you hold a key for, at that crate's page: Dec 23): your inventory's Crates tab as a layer over this
 * screen (`InventoryLayer`), so a Battle Tower run or a party stays as it was; its Back returns here. Never greyed. It doesn't come back
 * for that game; the prizes are in your inventory already. docs/decisions/2026-11-22-inventory-layer.md.
 *
 * A daily quest's drop (Nov 26; docs/decisions/2026-11-26-coin-boost.md) is the card's title ("Coin Boost Crate!", "Crate Bonus!"), its
 * picture beside the crates and keys, and its line; a level's crates the Crate Bonus doubled say so ("+2 Winter Crates (Crate bonus)").
 *
 * A level reached in a game whose pay rests on one device's word (SOLO_PAY, Dec 3; core's XpRewards.wait) is the card's title too, with
 * the line that its crate and key come with your next game that earns coins (or within your next N games, when more wait than a game
 * pays: the review of #1204, N1); "Already in your inventory." only when something is. The day streak's key or boss crate such a game
 * made waits the same way, and its line says so (core's streakLine).
 */

/** The grants whose toast has shown: the same game's next screen (Squads' card, then its results) doesn't show it again. */
const seen = new WeakSet<XpGrant>();

/** No crates, no keys. */
const NOTHING: XpRewards = { crate: XP.rewardCrate, daily: 0, crates: 0, keys: 0, bossPicks: 0, levels: [] };

export const CRATE_ART: Record<CrateLook, () => JSX.Element> = { winter: WinterCrateArt, beta: BetaCrateArt, hunchess: HunchessCrateArt, mythic: MythicCrateArt, claus: ClausCrateArt, spring: SpringCrateArt };

/**
 * The end screen's (Nov 20): its rows show each quest done and its XP, and its bar the level, so the toast shows only the things they
 * don't: the crates and keys (a level's, the daily reward's, a quest's) and a boss crate to choose. Nothing of those: no toast.
 */
function forEndScreen(r: XpRewards): XpRewards | null {
  // (A quest's drop too, Nov 26: the rows don't show it. The Item Forger's Forge and Forge Crate too, Dec 17.)
  const quests = (r.quests ?? []).filter((q) => q.crates > 0 || q.keys > 0 || !!q.boost || !!q.crateBonus || !!q.forges || !!q.forgeCrates);
  const out: XpRewards = { ...r, quests: quests.length ? quests : undefined };
  if (!out.quests) delete out.quests;
  return out.daily > 0 || out.crates > 0 || out.keys > 0 || out.bossPicks > 0 || !!out.quests || !!out.wait || !!out.streak ? out : null;
}

/**
 * `cut`: on home, for a 50 v 50 you were cut from and left (Dec 26, cut-reward.ts). There's no end screen under it, so the card says the
 * match is over, your place, the XP and the coins too, and it's there with no crate or key; its one button is OK, which closes it (`onClose`).
 */
export function RewardBox({ xp, endScreen = false, cut, onClose }: { xp: XpGrant; endScreen?: boolean; cut?: Pick<CutReward, "place" | "of" | "at">; onClose?: () => void }) {
  const shown = (xp.rewards ? (endScreen ? forEndScreen(xp.rewards) : xp.rewards) : null) ?? (cut ? NOTHING : null);
  const [open, setOpen] = useState(() => (!!cut || hasRewards(shown)) && !seen.has(xp));
  /** "Go to inventory" tapped: the card gives way to the inventory layer, which closes back to this screen. */
  const [inventory, setInventory] = useState(false);
  const held = useAccount().profile?.locker?.keys ?? 0;
  const ok = useRef<HTMLButtonElement>(null);
  const close = () => {
    play("menuClose");
    setOpen(false);
    onClose?.();
  };
  // (A layout effect: its sound plays as it shows, whatever screen replaces this one next. LESSONS.md. And an Escape the moment it
  // shows closes it, as the token box's.)
  useLayoutEffect(() => {
    if (!open) return;
    seen.add(xp);
    play("menuSelect");
    ok.current?.focus();
    // (The inventory's counts, fetched again: the Crates tab shows them.)
    void refreshProfile().catch(() => undefined);
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);
  const r = shown;
  if (!r) return null;
  const crate = crateDef(r.crate);
  const lines = rewardLines(r, crate?.name ?? "Crate");
  // (The end screen: a quest's line names it and its crates and keys; its XP is in the quest's row.)
  if (endScreen) lines.quests = lines.quests.map((q) => q.replace(/ \+[\d,]+\u00a0XP/, ""));
  const Crate = CRATE_ART[crate?.look ?? "winter"];
  // (Phase 3: a quest's crates and keys join the counts, its line says which quest: "Quest done: Boss Hunter +300 XP".)
  const done = r.quests ?? [];
  const crates = r.daily + r.crates + done.reduce((n, q) => n + q.crates, 0);
  // (A new account's first daily's key (#1218) and the day streak's keys (Dec 3) join the others: one key balance. The streak's line says
  // which days; one that waits (SOLO_PAY) isn't in your inventory yet.)
  const keys = r.keys + (r.dailyKeys ?? 0) + done.reduce((n, q) => n + q.keys, 0) + (r.streak && !r.streak.wait ? r.streak.keys : 0);
  // (A crate here and a key for it, the card's own or one you had: the button goes to that crate, Dec 23.)
  const openNow = !!crate && crates > 0 && (keys > 0 || held > 0);
  if (inventory) return <InventoryLayer crate={openNow ? crate.id : undefined} onClose={() => setInventory(false)} />;
  if (!open) return null;
  // (A daily's drop, Nov 26: the rarest thing here, so the title.)
  const drops = rewardDrops(r);
  const bonuses = drops.bonus ? Math.max(1, Math.round(drops.bonus / LEVEL_CRATE_BONUS.levels)) : 0;
  // (The level reached, as the XP box pops it: since levels of 500 (Nov 20) only every other level pays, so the last paid may be one below.)
  // (A level whose rewards wait, Dec 3: the same title.)
  const reached = [...r.levels, ...(r.wait?.levels ?? [])];
  const level = reached.length ? Math.max(xp.levelAfter, ...reached) : undefined;
  const waiting = waitWords(r.wait);
  const streak = streakWords(r.streak);
  // (Something went into your inventory: the daily's crate, a level's, a quest's or its drop.)
  const kept = r.daily > 0 || r.crates > 0 || r.keys > 0 || r.bossPicks > 0 || done.length > 0;
  const paid = paidBy(xp);
  const leftAt = (as: Intl.DateTimeFormatOptions) => (cut ? new Date(cut.at).toLocaleString(clockLocale(), as) : "");
  const title = cut
    ? t("results.cutTitle")
    : drops.boost
    ? `${told("results", BOOST_CRATE_NAME)}!`
    : drops.bonus
      ? `${told("results", CRATE_BONUS_NAME)}!`
      : level
        ? t("results.levelReached", { n: level })
        : done.length && !r.daily
          ? done.length === 1
            ? t("results.questDone")
            : t("results.questsDone")
          : t("results.dailyReward");
  // (Over this screen, not to the shop's page: nothing under it unmounts.)
  const toInventory = () => {
    play("menuSelect");
    setOpen(false);
    setInventory(true);
  };
  return (
    <div class="locker-dialog-back reward-veil" onClick={close}>
      <div class={`ff-window locker-dialog reward-card${cut ? " reward-home" : ""}`} role="dialog" aria-modal="true" aria-label={title} data-testid="reward-box" onClick={(e) => e.stopPropagation()}>
        <h2 class="ff-title reward-title">{title}</h2>
        {cut && <p class="reward-left">{t("results.cutLeft", { time: leftAt({ hour: "numeric", minute: "2-digit" }), date: leftAt({ month: "short", day: "numeric" }) })}</p>}
        <span class="reward-art">
          {crates > 0 && (
            <span class="reward-thing" data-thing="crates">
              <span class="reward-thing-art">
                <Crate />
              </span>
              <span class="reward-count">×{crates}</span>
            </span>
          )}
          {keys > 0 && (
            <span class="reward-thing" data-thing="keys">
              <span class="reward-thing-art">
                <KeyArt />
              </span>
              <span class="reward-count">×{keys}</span>
            </span>
          )}
          {drops.boost > 0 && (
            <span class="reward-thing" data-thing="boost">
              <span class="reward-thing-art">
                <CoinBoostCrateArt />
              </span>
              <span class="reward-count">×{drops.boost}</span>
            </span>
          )}
          {bonuses > 0 && (
            <span class="reward-thing" data-thing="crate-bonus">
              <span class="reward-thing-art">
                <CrateBonusArt />
              </span>
              <span class="reward-count">×{bonuses}</span>
            </span>
          )}
        </span>
        <span class="reward-text">
          {cut?.place && <span class="reward-line">{t("results.cutPlace", { place: nth(cut.place), of: cut.of })}</span>}
          {cut && (paid.xp > 0 || paid.coins > 0) && (
            <span class="reward-line">{t(!paid.coins ? "results.cutEarnedXp" : !paid.xp ? "results.cutEarnedCoins" : "results.cutEarned", { xp: fmt(paid.xp), coins: paid.coins })}</span>
          )}
          {lines.level && <span class="reward-line">{rewardWords(lines.level)}</span>}
          {lines.daily && <span class="reward-line">{t("results.dailyRewardIs", { things: rewardWords(lines.daily) })}</span>}
          {streak && <span class="reward-line reward-streak">{streak}</span>}
          {lines.quests.map((q) => (
            <span key={q} class="reward-line reward-quest">
              {rewardWords(q)}
            </span>
          ))}
          {lines.drops.map((d) => (
            <span key={d} class="reward-line reward-drop">
              {told("results", d)}
            </span>
          ))}
          {lines.pick && <span class="reward-line reward-pick">{t("results.pickInCrates", { pick: told("results", lines.pick) })}</span>}
          {waiting && (
            <span class="reward-line reward-wait" data-testid="reward-wait">
              {waiting}
            </span>
          )}
          {kept && <span class="reward-line reward-kept">{t("results.inInventory")}</span>}
        </span>
        <div class="locker-dialog-actions">
          <button type="button" class="ff-button small" ref={ok} onClick={close}>
            {cut ? "" : "▶ "}
            {t("results.ok")}
          </button>
          {!cut && (
            <button type="button" class="ff-button small reward-inventory" onClick={toInventory}>
              ▶ {t(openNow ? "results.openNow" : "results.goToInventory")}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Home's card for a 50 v 50 you were cut from and left: the card above, once its words are here. */
export const CutRewardCard = worded(({ reward, onClose }: { reward: CutReward; onClose: () => void }) => <RewardBox xp={reward.xp} endScreen cut={reward} onClose={onClose} />, ["results"], null);
