import { rich } from "../i18n/rich.ts";
import { t } from "../i18n/index.ts";
import { useEffect, useState } from "preact/hooks";
import { canPromptInstall, isIos, isStandalone, onInstallChange, promptInstall } from "../install.ts";

/**
 * Settings' first section, "THE APP" (Eric, Nov 20: "just put it in the settings ... somewhere near the top"): install HunChess as an
 * app. Always shown (nothing hidden): Chrome and Edge (computer, Android) get a live Install app button that opens the browser's own
 * install box; iPhone Safari has no install API, so its button is greyed and the line says how (Share, Add to Home Screen); installed,
 * or a browser that can't install, the button is greyed and the line says why.
 */
export function InstallCard() {
  const [, rerender] = useState(0);
  useEffect(() => onInstallChange(() => rerender((n) => n + 1)), []);
  const installed = isStandalone();
  const ios = !installed && isIos();
  const live = !installed && !ios && canPromptInstall();
  return (
    <section class="fd-section install-card" aria-label={t("settings.install")}>
      <h2 class="fd-label">{t("settings.theApp")}</h2>
      <button type="button" class="btn btn-primary btn-wide" disabled={!live} onClick={promptInstall}>
        {t(installed ? "settings.installed" : "settings.installApp")}
      </button>
      <p class="install-text">
        {installed ? (
          t("settings.installedAbout")
        ) : ios ? (
          rich("settings.iosHow", {
            icon: (
              <svg class="share-icon" viewBox="0 0 24 24" width="18" height="18" aria-label={t("settings.share")}>
                <path d="M12 3v12M7 8l5-5 5 5M5 12v8h14v-8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            ),
            share: <strong>{t("settings.share")}</strong>,
            add: <strong>{t("settings.addToHome")}</strong>,
          })
        ) : live ? (
          t("settings.installAbout")
        ) : (
          t("settings.installHow")
        )}
      </p>
    </section>
  );
}
