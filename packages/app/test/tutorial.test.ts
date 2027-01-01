import { describe, expect, it } from "vitest";
import {
  TUTORIAL_SPOTS,
  anywhereWords,
  handbookWords,
  shouldSaveSeen,
  shouldShowTutorial,
  slideSpotIds,
  tourRequested,
  tutorialSlides,
} from "../src/tutorial.ts";

describe("tutorial slides", () => {
  it("runs PLAY, then the three modes, then the rest of the home spots, the Handbook, and Play anywhere last", () => {
    const slides = tutorialSlides();
    expect(slides.map((s) => (s.kind === "spot" ? s.spot.id : s.kind))).toEqual([
      "play", "mode-crowd", "mode-1v1", "mode-squads",
      "chess-town", "boss-battle", "play-with-friends", "shop", "profile", "settings",
      "handbook", "anywhere",
    ]);
    expect(slides).toHaveLength(12);
    expect(TUTORIAL_SPOTS).toHaveLength(10);
  });

  it("gives the mode slides their short titles and one-line bodies", () => {
    expect(TUTORIAL_SPOTS.slice(1, 4).map((s) => [s.title, s.body])).toEqual([
      ["50 v 50", "Two teams of 50 vote on every move."],
      ["1 v 1", "You against one player, ranked."],
      ["Squads", "4-player teams across several boards."],
    ]);
  });

  it("says the Handbook is in the menu on a computer and in Settings on a phone, and that the game plays in the browser", () => {
    expect(handbookWords("menu").body).toBe("Look up any rule, any time, from the menu.");
    expect(handbookWords("settings").body).toBe("Look up any rule, any time, from Settings.");
    expect(anywhereWords()).toEqual({ title: "Play anywhere", body: "HunChess plays right in your browser, on your phone or your computer." });
  });
});

describe("stored dismissal", () => {
  it("shows the tutorial unless the flag is set to 1", () => {
    expect(shouldShowTutorial(null)).toBe(true);
    expect(shouldShowTutorial(undefined)).toBe(true);
    expect(shouldShowTutorial("0")).toBe(true);
    expect(shouldShowTutorial("1")).toBe(false);
  });

  it("opens from the first slide on ?tour=1, whatever the flag", () => {
    expect(tourRequested("?tour=1")).toBe(true);
    expect(tourRequested("?x=2&tour=1")).toBe(true);
    expect(tourRequested("?tour=0")).toBe(false);
    expect(tourRequested("?tour=true")).toBe(false);
    expect(tourRequested("")).toBe(false);
  });
});

describe("what a slide lights, and finishing", () => {
  it("lights the slide's own spot; on the Handbook's card its menu item, or Settings where there's no menu; nothing on Play anywhere's", () => {
    const slides = tutorialSlides();
    expect(slideSpotIds(slides[0]!)).toEqual(["play"]);
    expect(slideSpotIds(slides[1]!)).toEqual(["mode-crowd"]);
    expect(slideSpotIds(slides[10]!)).toEqual(["handbook", "settings"]);
    expect(slideSpotIds(slides[11]!)).toEqual([]);
  });

  it("saves the flag when the OK's box is ticked (it starts ticked, Dec 3)", () => {
    expect(shouldSaveSeen(true)).toBe(true);
    expect(shouldSaveSeen(false)).toBe(false);
  });
});
