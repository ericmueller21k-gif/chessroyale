import { Fit } from "../components/Fit.tsx";
import { TUTORIAL } from "@chessroyale/core";
import { useAccount } from "../screens/Profile.tsx";
import { Glyph } from "../components/Glyph.tsx";
import { t } from "../i18n/index.ts";
import { hasTutorials, showTutorials } from "./open.ts";
import { finishedTutorials } from "./progress.ts";
import { chestOpened } from "../welcome-chest/unseen.ts";
import "./list.css";

/** "Tutorial 2/5" in your card's lower left corner on home, across from "View profile", until the Welcome Chest is opened, by the server's word. Out of the flow: nothing moves when it goes. */
export function TutorialsLink() {
  useAccount();
  const n = finishedTutorials().length;
  const all = TUTORIAL.parts.length;
  if (!hasTutorials() || chestOpened()) return null;
  return (
    <button type="button" class="fd-hero-profile tl-home" data-testid="home-tutorials" onClick={() => showTutorials(true)}>
      <Fit k="tutorials.home" vars={{ n, all }} />
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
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
        <Glyph id="book" /> {t("tutorials.title")}
        <span class="tl-count">{t("tutorials.count", { n: finishedTutorials().length, all: TUTORIAL.parts.length })}</span>
      </button>
    </section>
  );
}
