import { t, type Key } from "./i18n/index.ts";

/**
 * The first-time walkthrough's words and order, as pure data (no UI, no storage in here).
 *
 * Slides run in this order: PLAY, the three RANKED modes, the rest of the home spots, then two cards in the middle of the screen, each with
 * its picture (Eric, Jan 1): the Handbook and "Play anywhere", the last: only it has the OK button and the "Don't show me this again" box.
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

/** The Handbook's card. It lights what opens the Handbook: a computer's menu item, a phone's Settings button (`where`). */
export const handbookWords = (where: "menu" | "settings") => ({
  title: t("tutorials.tour.handbook"),
  body: t(where === "menu" ? "tutorials.tour.handbookMenu" : "tutorials.tour.handbookAbout"),
});

/** The last card: the game runs in a browser, on a phone and a computer. */
export const anywhereWords = () => ({ title: t("tutorials.tour.anywhere"), body: t("tutorials.tour.anywhereAbout") });

/** Every slide in order, with Play anywhere last. */
export type TutorialSlide = { kind: "spot"; spot: TutorialSpot } | { kind: "handbook" } | { kind: "anywhere" };

export function tutorialSlides(): TutorialSlide[] {
  return [...TUTORIAL_SPOTS.map((spot) => ({ kind: "spot" as const, spot })), { kind: "handbook" as const }, { kind: "anywhere" as const }];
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

/** The `data-tour` spots a slide can light, the first one on screen winning: its own; the Handbook's menu item or, on a phone, Settings. */
export function slideSpotIds(slide: TutorialSlide): string[] {
  if (slide.kind === "spot") return [slide.spot.id];
  return slide.kind === "handbook" ? ["handbook", "settings"] : [];
}

/**
 * Whether the OK on the last slide saves "don't show again": when the box is ticked, as it starts (Dec 3). Unticked, the walkthrough
 * closes for now and shows again next visit. (Skip always saves; Escape follows the box.)
 */
export function shouldSaveSeen(dontShowAgain: boolean): boolean {
  return dontShowAgain;
}
