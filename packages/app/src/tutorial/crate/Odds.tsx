import { tutorialPool } from "@chessroyale/core";
import { createPortal } from "preact/compat";
import { BackStep } from "../../back-steps.ts";
import { Fit } from "../../components/Fit.tsx";
import { t } from "../../i18n/index.ts";
import { ShopPop } from "../../screens/Shop.tsx";

/** The tutorial crates' odds in exact words (core's tutorialOddsLine: tutorial-crates.test.ts holds the two to each other). */
export function oddsWords(crates: number): string {
  return t(crates <= 0 ? "tutorials.oddsNone" : crates === 1 ? "tutorials.oddsOne" : "tutorials.odds", { n: crates });
}

/** "Show odds" on the tutorials' list: how a part's free crate is picked, and every crate it can be. */
export function CrateOddsPop({ onClose }: { onClose: () => void }) {
  const pool = tutorialPool();
  return createPortal(
    <div class="tl-odds">
      <ShopPop label={t("tutorials.oddsTitle")} class="tl-odds-pop" onClose={onClose}>
        <BackStep onClose={onClose} />
        <h2 class="ff-title shop-pop-title">{t("tutorials.oddsTitle")}</h2>
        <p>{oddsWords(pool.length)}</p>
        <ul>
          {pool.map((c) => (
            <li key={c.id}>{c.name.split(" · ")[0]}</li>
          ))}
        </ul>
        <p>{t("tutorials.oddsEach", { shop: t("menu.shop") })}</p>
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
