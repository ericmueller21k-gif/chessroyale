import { useLayoutEffect, useRef } from "preact/hooks";
import { QUESTS } from "@chessroyale/core";
import { forgerNoticeSeen } from "../account.ts";
import { ForgeCrateArt } from "../components/Items.tsx";
import { play } from "../sound.ts";
import { goToRoom } from "../town/spot.ts";
import { num, t } from "../i18n/index.ts";
import { worded } from "../lazy.tsx";
import { SwordArt } from "./sword-art.tsx";
import "./item-forger.css";

/**
 * The Item Forger's finish (Dec 17, scoresheets part 4; the approved mockup's "Quest complete!"): what the quest gave (its XP, a Forge and
 * the Forge Crate, each with its picture), where to take the Forge ("Take your Forge to the blacksmith in the town shop.") and two buttons:
 * **Go there** (Chess Town opens and walks you into the town shop, where the walrus is: town/spot.ts `goToRoom`) and **Later**. Either, Escape or a tap
 * outside closes it for good (the server keeps that it was seen: `forge_crates.seen_at`). Home shows it (Home.tsx): after the quests card
 * closes in the same visit, or by itself as home's one pop-up of a visit.
 */
export const ItemForgerDone = worded(ForgerDone, ["scoresheets"], null);
function ForgerDone({ onGo }: { onGo: () => void }) {
  const go = useRef<HTMLButtonElement>(null);
  const close = () => {
    play("menuClose");
    void forgerNoticeSeen();
  };
  // (A layout effect, as the other notices': Escape closes it from its first frame, and Go there has the focus.)
  useLayoutEffect(() => {
    go.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), close());
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  const F = QUESTS.forger;
  return (
    <div class="locker-dialog-back" onClick={close}>
      <div class="ff-window locker-dialog fg-first-done" role="dialog" aria-modal="true" aria-labelledby="fg-first-title" data-testid="forger-done" onClick={(e) => e.stopPropagation()}>
        <h2 id="fg-first-title" class="ff-title">
          {t("scoresheets.questDone")}
        </h2>
        <p class="fg-first-line">
          {t("scoresheets.questGot", { n: F.target })}
        </p>
        <ul class="fg-first-list">
          <li>
            <span class="fg-first-pic fg-first-xp" aria-hidden="true">
              {t("scoresheets.xpMark")}
            </span>
            <span>+{t("scoresheets.xp", { n: num(F.xp) })}</span>
          </li>
          <li>
            <span class="fg-first-pic" aria-hidden="true">
              <SwordArt look="dull" />
            </span>
            <span>{t("scoresheets.aForge")}</span>
          </li>
          <li>
            <span class="fg-first-pic" aria-hidden="true">
              <ForgeCrateArt />
            </span>
            <span>{t("scoresheets.aForgeCrate")}</span>
          </li>
        </ul>
        <p class="fg-first-go">{t("scoresheets.takeIt")}</p>
        <div class="locker-dialog-actions fg-first-actions">
          <button
            type="button"
            class="ff-button small"
            ref={go}
            onClick={() => {
              close();
              goToRoom("shop");
              onGo();
            }}
          >
            ▶ {t("scoresheets.goThere")}
          </button>
          <button type="button" class="ff-button small" onClick={close}>
            ▶ {t("scoresheets.later")}
          </button>
        </div>
      </div>
    </div>
  );
}
