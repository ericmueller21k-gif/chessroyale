import { useLayoutEffect, useRef } from "preact/hooks";
import { QUESTS } from "@chessroyale/core";
import { account } from "../account.ts";
import { ForgeCrateArt } from "../components/Items.tsx";
import { play } from "../sound.ts";
import { num, t } from "../i18n/index.ts";
import { Fit } from "../components/Fit.tsx";
import { worded } from "../lazy.tsx";
import { SwordArt } from "./sword-art.tsx";
import "./item-forger.css";

/**
 * The Item Forger's finish (Dec 17, scoresheets part 4; the crate first since Dec 30): what the quest gave (its XP, an etching and the Forge
 * Crate, each with its picture), what to do with them, and two buttons. While the crate is shut: open it for an item, then take the item to
 * the blacksmith, and **Open the crate** opens it right there on home (Home.tsx `forgeCrate`; its card has a button on to the blacksmith).
 * With the crate opened already: the blacksmith alone, and **Go there** (Chess Town opens and walks you up to him, his window open:
 * town/spot.ts `goToRoom`). **Later**, Escape or a tap outside only closes it. Any of them closes it for good (the server keeps that it was
 * seen: `forge_crates.seen_at`); the crate's own opening does too, wherever it's opened, once its item has shown (Dec 30, Crates.tsx). Home shows it: after the quests card closes in the same visit, or by itself as home's one pop-up of a visit.
 */
export const ItemForgerDone = worded(ForgerDone, ["scoresheets"], null);
function ForgerDone({ one, onOpen, onGo, shut = account().profile?.locker?.scoresheets?.crate?.status === "ready" }: { /** Its turn on home (seen-once.ts); a scene has none. */ one?: { box: (e: HTMLElement | null) => void; close: () => void }; onOpen: () => void; onGo: () => void; /** The Forge Crate isn't opened yet (a scene's says so itself). */ shut?: boolean }) {
  const go = useRef<HTMLButtonElement>(null);
  const close = () => {
    play("menuClose");
    one?.close();
  };
  // (A layout effect, as the other notices': Escape closes it from its first frame, and the first button has the focus.)
  useLayoutEffect(() => {
    go.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), close());
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  const F = QUESTS.forger;
  return (
    <div class="locker-dialog-back" onClick={close}>
      <div class="ff-window locker-dialog fg-first-done" role="dialog" aria-modal="true" aria-labelledby="fg-first-title" data-testid="forger-done" ref={one?.box} onClick={(e) => e.stopPropagation()}>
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
            <span><Fit k="scoresheets.aForge" /></span>
          </li>
          <li>
            <span class="fg-first-pic" aria-hidden="true">
              <ForgeCrateArt />
            </span>
            <span>{t("scoresheets.aForgeCrate")}</span>
          </li>
        </ul>
        <ol class="fg-first-go">
          {shut && <li>{t("scoresheets.firstStep")}</li>}
          <li>{t("scoresheets.takeIt")}</li>
        </ol>
        <div class="locker-dialog-actions fg-first-actions">
          <button
            type="button"
            class="ff-button small"
            ref={go}
            onClick={() => {
              // (The crate's own opening closes it for good, once its item is on screen: an answer lost on the way brings it back.)
              if (shut) return play("menuSelect"), onOpen();
              close();
              onGo();
            }}
          >
            ▶ {t(shut ? "scoresheets.openIt" : "scoresheets.goThere")}
          </button>
          <button type="button" class="ff-button small" onClick={close}>
            ▶ {t("scoresheets.later")}
          </button>
        </div>
      </div>
    </div>
  );
}
