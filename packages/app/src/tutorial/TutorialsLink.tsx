import { Fit } from "../components/Fit.tsx";
import { TUTORIAL } from "@chessroyale/core";
import { useAccount } from "../screens/Profile.tsx";
import { Glyph } from "../components/Glyph.tsx";
import { t } from "../i18n/index.ts";
import { hasTutorials, showTutorials, useHomeLinkHidden } from "./open.ts";
import { finishedTutorials } from "./progress.ts";
import "./list.css";

/** "Tutorial 2/5" in your card's bottom right corner on home, until all five are finished (Eric, Dec 30) or you tick it away on the list. What's still unopened waits on Settings' list, and the Welcome Chest on the Crates tab too. Out of the flow: nothing moves when it goes. */
export function TutorialsLink() {
  useAccount();
  const hidden = useHomeLinkHidden();
  const n = finishedTutorials().length;
  const all = TUTORIAL.parts.length;
  if (!hasTutorials() || n === all || hidden) return null;
  return (
    <button type="button" class="tl-home" data-testid="home-tutorials" onClick={() => showTutorials(true)}>
      <Fit k="tutorials.home" vars={{ n, all }} />
    </button>
  );
}

/** "Tutorials" at the bottom of Settings, always there, finished or not. */
export function TutorialsSection() {
  useAccount();
  if (!hasTutorials()) return null;
  return (
    <section class="fd-section">
      <h2 class="fd-label">{t("tutorials.title").toUpperCase()}</h2>
      <button type="button" class="fd-row-link tl-settings" data-testid="settings-tutorials" onClick={() => showTutorials(true)}>
        <Glyph id="book" /> {t("tutorials.title")} ›
        <span class="tl-count">{t("tutorials.count", { n: finishedTutorials().length, all: TUTORIAL.parts.length })}</span>
      </button>
    </section>
  );
}
