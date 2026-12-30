import type { ComponentChildren } from "preact";
import { downloadProgress, maiaDownload } from "../maia.ts";
import { t } from "../i18n/index.ts";

/**
 * The loading step's card, for a boss (BrainLoading.tsx) or a town bot (its game: screens/duel-game.tsx, "Loading the bot…"): its icon,
 * its title, the bar and its note, and Leave (`onLeave`; null: none).
 */
export function BrainLoadingCard({ icon, title, onLeave }: { icon?: ComponentChildren; title: string; onLeave: (() => void) | null }) {
  const d = maiaDownload();
  const fetching = d.state === "fetching";
  // (A moment looking for the files on this device first: saved, it's straight to "Starting…", with no word of a
  // download.)
  const checking = d.state === "checking";
  const p = downloadProgress(d.files);
  const share = checking ? null : fetching ? p.share : 1;
  return (
    <div class="boss-loading" role="status" aria-live="polite" data-stage={checking ? "checking" : fetching ? "download" : "starting"}>
      {icon && (
        <span class="boss-loading-icon" aria-hidden="true">
          {icon}
        </span>
      )}
      <strong class="boss-loading-title">{title}</strong>
      <span class={`boss-loading-bar${share === null ? " busy" : ""}`} role="progressbar" aria-label={title.replace("…", "")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={share === null ? undefined : Math.round(share * 100)}>
        <i style={share === null ? undefined : { transform: `scaleX(${share})` }} />
      </span>
      <span class="boss-loading-note">{checking ? "\u00a0" : fetching ? t("match.loadingEngine") : t("match.starting")}</span>
      {onLeave && (
        <button type="button" class="btn btn-secondary boss-loading-leave" onClick={onLeave}>
          {t("match.leave")}
        </button>
      )}
    </div>
  );
}
