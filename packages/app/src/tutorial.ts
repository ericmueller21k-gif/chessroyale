import { t, type Key } from "./i18n/index.ts";
import { WELCOME_GIFT } from "@chessroyale/core";

/**
 * The first-time walkthrough's words and order, as pure data (no UI, no storage in here).
 *
 * Slides run in this order: PLAY, the three RANKED modes, the rest of the home spots, the Handbook, "Play anywhere" (no spot),
 * then the crates slide with the welcome progress (the 5-game and 25-game Welcome Crates), which is the last slide: only it has
 * the OK button and the "Don't show me this again" box.
 */

export interface TutorialSpot {
  /**
   * The `data-tour` value on the elements the slide points at: every visible one (a computer has some of them twice, in its
   * side menu and on the home screen).
   */
  id: "play" | "mode-crowd" | "mode-1v1" | "mode-squads" | "chess-town" | "boss-battle" | "play-with-friends" | "shop" | "profile" | "settings";
  title: string;
  body: string;
}

/** A slide with its words in the language shown, read as it's drawn. */
const spot = <Id extends string>(id: Id, title: Key, body: Key) => ({
  id,
  get title() {
    return t(title);
  },
  get body() {
    return t(body);
  },
});

export const TUTORIAL_SPOTS: readonly TutorialSpot[] = [
  spot("play", "tutorials.tour.play", "tutorials.tour.playAbout"),
  spot("mode-crowd", "tutorials.tour.crowd", "tutorials.tour.crowdAbout"),
  spot("mode-1v1", "tutorials.tour.duel", "tutorials.tour.duelAbout"),
  spot("mode-squads", "tutorials.tour.squads", "tutorials.tour.squadsAbout"),
  spot("chess-town", "tutorials.tour.town", "tutorials.tour.townAbout"),
  spot("boss-battle", "tutorials.tour.boss", "tutorials.tour.bossAbout"),
  spot("play-with-friends", "tutorials.tour.friends", "tutorials.tour.friendsAbout"),
  spot("shop", "tutorials.tour.shop", "tutorials.tour.shopAbout"),
  spot("profile", "tutorials.tour.profile", "tutorials.tour.profileAbout"),
  spot("settings", "tutorials.tour.settings", "tutorials.tour.settingsAbout"),
];

export const TUTORIAL_HANDBOOK_SLIDE = spot("handbook", "tutorials.tour.handbook", "tutorials.tour.handbookAbout");

/** The no-spot slide: the game runs in a browser, and the app can also go on the home screen (the install card). */
export const TUTORIAL_ANYWHERE_SLIDE = spot("anywhere", "tutorials.tour.anywhere", "tutorials.tour.anywhereAbout");

/** The Welcome Crates' stored keys (the first given on your first visit, the second at 25 games): the crates slide shows both, as the Crates tab does. */
export const TUTORIAL_CRATE_GOALS: readonly number[] = WELCOME_GIFT.milestones;

export interface TutorialCrateBar {
  goal: number;
  /** Games played so far, capped at the goal. */
  done: number;
  /** 0 to 1, for the bar's width. */
  fraction: number;
  reached: boolean;
}

/** The welcome crate bars for a games count (never negative, never above the goal). */
export function crateBars(games: number, goals: readonly number[] = TUTORIAL_CRATE_GOALS): TutorialCrateBar[] {
  const played = Number.isFinite(games) ? Math.max(0, Math.floor(games)) : 0;
  return goals.map((goal) => {
    const done = Math.min(played, goal);
    return { goal, done, fraction: goal > 0 ? done / goal : 0, reached: played >= goal };
  });
}

/** Every slide in order, with the crates slide last. */
export type TutorialSlide =
  | { kind: "spot"; spot: TutorialSpot }
  | { kind: "handbook" }
  | { kind: "anywhere" }
  | { kind: "crates" };

export function tutorialSlides(): TutorialSlide[] {
  return [
    ...TUTORIAL_SPOTS.map((spot) => ({ kind: "spot" as const, spot })),
    { kind: "handbook" as const },
    { kind: "anywhere" as const },
    { kind: "crates" as const },
  ];
}

/** The storage key for "Don't show this tutorial again". Read and written in try/catch by the caller. */
export const TUTORIAL_SEEN_KEY = "hunchess.tutorial.dismissed";

/** Whether the tutorial should start, given the stored flag (a missing or unreadable flag means show it). */
export function shouldShowTutorial(stored: string | null | undefined): boolean {
  return stored !== "1";
}

/** Whether the URL asks for the walkthrough (`?tour=1` on any home URL): it opens from the first slide, whatever the flag. */
export function tourRequested(search: string): boolean {
  return new URLSearchParams(search).get("tour") === "1";
}

/** The `data-tour` spot a slide lights up: its own spot, the shop on the crates slide, none on the Handbook or Play anywhere. */
export function slideSpotId(slide: TutorialSlide): TutorialSpot["id"] | null {
  if (slide.kind === "spot") return slide.spot.id;
  if (slide.kind === "crates") return "shop";
  return null;
}

/**
 * Whether the OK on the last slide saves "don't show again": when the box is ticked, as it starts (Dec 3). Unticked, the walkthrough
 * closes for now and shows again next visit. (Skip always saves; Escape follows the box.)
 */
export function shouldSaveSeen(dontShowAgain: boolean): boolean {
  return dontShowAgain;
}

/** The crate rows on the last slide: each Welcome Crate's goal, with its label. */
export const TUTORIAL_CRATE_LABEL = (goal: number) => t("tutorials.tour.games", { n: goal });

/**
 * The last slide's two Welcome Crates (Nov 27): the first is given on the first visit and opens at level 5, so its bar is your level
 * ("Level 5", "2 of 5"); the second's is your games toward 25 ("25 games"). A guest has neither (they come with an account): empty bars
 * and "Sign in" (review of #1012, N5).
 */
export function tutorialCrateRows(level: number, games: number, signedIn = true): (TutorialCrateBar & { label: string; progress: string })[] {
  const open = WELCOME_GIFT.openLevel;
  const second = WELCOME_GIFT.milestones[1];
  const row = (bar: TutorialCrateBar, label: string) => (signedIn ? { ...bar, label, progress: t("tutorials.tour.of", { n: bar.done, max: bar.goal }) } : { ...bar, done: 0, fraction: 0, label, progress: t("common.signIn") });
  return [row(crateBars(level, [open])[0]!, t("common.level", { n: open })), row(crateBars(games, [second])[0]!, TUTORIAL_CRATE_LABEL(second))];
}
