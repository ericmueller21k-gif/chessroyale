import { useLayoutEffect, useState } from "preact/hooks";
import { BackStep } from "../back-steps.ts";
import { BOOST_CRATE_NAME, COIN_BOOST } from "@chessroyale/core";
import { openBoostCrate } from "../account.ts";
import { num, t } from "../i18n/index.ts";
import { wordsOf } from "../i18n/shop-parts.tsx";
import { play } from "../sound.ts";
import { CoinBoostCrateArt } from "./BoostArt.tsx";

/**
 * The coin boost in the Crates tab (Nov 26; the payments design's section 7; docs/decisions/2026-11-26-coin-boost.md):
 *   - **The boost's cells** on the tab's scoreboard (Crates.tsx, CratesScore; Dec 6), always there and greyed while off.
 *   - **The Coin Boost Crate's row**: under Ready to open while you hold one, else greyed under More crates (as a series crate you don't
 *     hold). A tap opens its dialog: what it does, Open (greyed with none: free, no key) and Not now; opened, "Coin boost on" and OK.
 */

const boostVars = (minutes: number = COIN_BOOST.minutes) => ({ times: num(COIN_BOOST.multiplier), minutes });

export function BoostCrateRow({ held, onOpen }: { held: number; onOpen: () => void }) {
  return (
    <button type="button" class={`ff-window crate-row boost-crate-row${held ? "" : " none"}`} data-crate="coin-boost" data-held={held} onClick={onOpen}>
      <span class="crate-row-art">
        <CoinBoostCrateArt />
      </span>
      <span class="crate-row-text">
        <strong>{BOOST_CRATE_NAME}</strong>
        <span class="crate-row-blurb">{t("crates.boostBlurb", boostVars())}</span>
        <span class="crate-row-held">{held ? `${t("crates.have", { n: held })} · ${t("crates.noKey")}` : t("crates.boostNone")}</span>
      </span>
      <span class="ff-cursor" aria-hidden="true">
        ▶
      </span>
    </button>
  );
}

/** The Coin Boost Crate's dialog: Open (greyed with none) or Not now; Escape, a tap outside or Not now close it. */
export function BoostCrateDialog({ held, minutes, onClose }: { held: number; minutes: number; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [opened, setOpened] = useState(false);
  // (Its Escape is its own, heard first: nothing under it (the inventory layer, a screen) acts on it too. As the shop's pop-up.)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), onClose());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, [onClose]);
  const open = async () => {
    setBusy(true);
    setError(null);
    try {
      await openBoostCrate();
      play("menuSelect");
      setOpened(true);
    } catch (e) {
      setError(wordsOf(e, "crates.cantOpenIt"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <div class="locker-dialog-back" onClick={onClose}>
      <BackStep onClose={onClose} />
      <div class="ff-window locker-dialog boost-dialog" role="dialog" aria-modal="true" aria-labelledby="boost-dialog-title" data-testid="boost-dialog" onClick={(e) => e.stopPropagation()}>
        <span class="locker-dialog-art">
          <CoinBoostCrateArt />
        </span>
        <strong id="boost-dialog-title">{opened ? t("crates.boostOn") : BOOST_CRATE_NAME}</strong>
        <p class="small">
          {opened
            ? t("crates.boostNext", boostVars(minutes))
            : t("crates.boostAbout", boostVars())}
        </p>
        {!opened && minutes > 0 && <p class="small">{t("crates.boostLeft", { n: minutes })}</p>}
        {error && <p class="shop-error">{error}</p>}
        <div class="locker-dialog-actions">
          {opened ? (
            <button type="button" class="ff-button small" autoFocus onClick={onClose}>
              {t("crates.okGo")}
            </button>
          ) : (
            <>
              <button type="button" class="ff-button small" disabled={busy || held <= 0} onClick={() => void open()}>
                {t("crates.openGo")}
              </button>
              <button type="button" class="ff-button small" disabled={busy} autoFocus onClick={onClose}>
                {t("crates.notNowGo")}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
