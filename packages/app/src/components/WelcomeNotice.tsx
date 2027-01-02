import { t } from "../i18n/index.ts";
import { useLayoutEffect, useRef } from "preact/hooks";
import { WELCOME_GIFT, welcomeOpens } from "@chessroyale/core";
import { welcomeNoticeSeen } from "../account.ts";
import { useAccount } from "../screens/Profile.tsx";
import { play } from "../sound.ts";
import { useSeenOnce } from "../seen-once.ts";
import { popupFree, takePopup } from "../first-games.ts";
import { CapsuleArt } from "./CapsuleArt.tsx";
import { HunchessCrateArt } from "./Items.tsx";

/**
 * The one-time "You earned a Welcome Crate!" notice (Eric, Nov 6; server/welcome.ts): when the server says your Welcome Crate is
 * earned and its notice not seen, a box in the boss token's look (TokenBox: the locker's dialog, `role="dialog"`), the gold-and-black
 * crate in it, "Thank you for being an early tester!" and OK. OK (or Escape, or a tap outside) closes it for good, and so do
 * three seconds on the screen, from the next home on (seen-once.ts; the server keeps that it was seen). Shown on home alone, where the pop-ups take turns (first-games.ts), never over a result (Dec 23): a game's XP
 * reads your account again (xp.ts), so home knows of a crate it earned.
 *
 * Nov 27 (Eric: "a golden ride beta crate is given when you open the game for the first time on the main page, and it says go to your
 * inventory to view it"): the first, given on the first visit, says "A Welcome Crate is waiting in your inventory" and when it opens
 * (level 5); the second keeps "You earned a Welcome Crate!". Beside OK, **Go to inventory** closes it for good too and opens your
 * inventory's Crates tab: the shop's own page (`onShop`, as home's other ways there; Dec 24, a layer until then, which on a computer has no
 * side menu and no friends column: that's for the reward card, over a run or a match), whose Back returns here.
 */
export function WelcomeNotice({ held = false, onShop }: { held?: boolean; onShop: (tab: "crates") => void }) {
  const profile = useAccount().profile;
  const now = profile?.locker?.welcome;
  // (`held`: home's walkthrough is open over it. It waits, unseen and with no Escape of its own, until that closes; review of #1012, S4.)
  // (One of home's pop-ups, so it waits for a first finished game and for a visit no other pop-up has taken: first-games.ts.)
  const asked = now?.notice === true && now.status !== "locked" && !held && popupFree("welcome");
  const one = useSeenOnce(asked ? ["welcome"] : [], held, () => void welcomeNoticeSeen());
  const due = !held && one.up !== null;
  // (Its words stay as it came up: once seen, the server's answer may already be about the next crate.)
  const shown = useRef(now);
  if (asked) shown.current = now;
  const welcome = shown.current;
  // (The first crate's notice while the second is still to earn; both earned: the second's words.)
  const first = welcome?.next === WELCOME_GIFT.milestones[1];
  // (Dec 21: the first names the Welcome Champion Capsule too, when one came with it: one notice for both.)
  const both = first && !!welcome?.capsule;
  const title = t(both ? "notices.bothWaiting" : first ? "notices.crateWaiting" : "notices.crateEarned");
  // (The level words only below the level it opens at, for either crate; review of #1012, N3.)
  const below = !welcomeOpens(profile?.xp ?? 0);
  const ok = useRef<HTMLButtonElement>(null);
  const close = () => {
    play("menuClose");
    one.close();
  };
  // (A layout effect, as the token box's: an Escape the moment it shows closes it.)
  useLayoutEffect(() => {
    if (!due) return;
    takePopup("welcome");
    ok.current?.focus();
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [due]);
  if (!due) return null;
  return (
    <div class="locker-dialog-back" onClick={close}>
      <div class="ff-window locker-dialog gamble-dialog token-box welcome-notice" role="dialog" aria-modal="true" aria-label={title} ref={one.box} onClick={(e) => e.stopPropagation()}>
        <span class={`welcome-notice-art${both ? " both" : ""}`}>
          <HunchessCrateArt />
          {both && <CapsuleArt />}
        </span>
        <p>
          <strong>{title}</strong>
        </p>
        <p class="small welcome-thanks">{t("notices.crateThanks")}</p>
        {both ? (
          <p class="small welcome-where">{t(below ? "notices.bothLocked" : "notices.bothWhere", { n: WELCOME_GIFT.openLevel })}</p>
        ) : (
          <p class="small">
            {t(below ? "notices.inCratesLevel" : "notices.inCrates", { n: WELCOME_GIFT.openLevel, note: t("notices.notTradeable") })}
          </p>
        )}
        <div class="locker-dialog-actions">
          <button type="button" class="ff-button small" ref={ok} onClick={close}>
            {t("notices.okArrow")}
          </button>
          <button
            type="button"
            class="ff-button small"
            onClick={() => {
              close();
              onShop("crates");
            }}
          >
            {t("notices.goToInventory")}
          </button>
        </div>
      </div>
    </div>
  );
}
