import { tutorialPool } from "@chessroyale/core";
import { createPortal } from "preact/compat";
import { BackStep } from "../../back-steps.ts";
import { Fit } from "../../components/Fit.tsx";
import { t } from "../../i18n/index.ts";
import { ShopPop } from "../../screens/Shop.tsx";
import { oddsWords, poolWords } from "./odds-words.ts";

/** "Show odds" on the tutorials' list: how a part's free crate is picked, and every crate it can be. */
export function CrateOddsPop({ onClose }: { onClose: () => void }) {
  const pool = tutorialPool();
  return createPortal(
    <div class="tl-odds">
      <ShopPop label={t("tutorials.oddsTitle")} class="tl-odds-pop" onClose={onClose}>
        <BackStep onClose={onClose} />
        <h2 class="ff-title shop-pop-title">{t("tutorials.oddsTitle")}</h2>
        <p>{oddsWords(pool.length)}</p>
        {poolWords(pool).map((line) => (
          <p key={line}>{line}</p>
        ))}
        <p>{t("tutorials.oddsEach", { unowned: t("crates.showUnowned"), crates: t("shop.tabCrates"), shop: t("menu.shop") })}</p>
        <div class="locker-dialog-actions">
          <button type="button" class="ff-button small" autoFocus onClick={onClose}>
            <Fit k="common.ok" />
          </button>
        </div>
      </ShopPop>
    </div>,
    document.body,
  );
}
