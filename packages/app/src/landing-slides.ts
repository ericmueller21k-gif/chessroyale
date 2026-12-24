import { t } from "./i18n/index.ts";
import { CROWD_SETTINGS, DEFAULT_SETTINGS, SQUADS } from "@chessroyale/core";

/** The 50 v 50's numbers, from its settings. */
const CROWD = { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS };

/**
 * The mode carousel's slides (Eric, Dec 3: "50v50 first, shows a normal move being played, then 1v1, then squads, a few more"), each a
 * short muted loop of the real game in the page's theme (`packages/app/public/media/landing/<id>-<theme>.mp4|webm`, its first frame `<id>-<theme>.jpg`;
 * scripts/encode-landing.sh) and a blurb under it, one short sentence (Eric, Dec 3: "boiled down"). The tallest blurb sets the box, so
 * changing slides moves nothing.
 */
export interface LandingSlide {
  id: string;
  /** Its words, in the language shown. */
  readonly title: string;
  readonly blurb: string;
  /** What the clip shows, for a screen reader. */
  readonly alt: string;
}

export const LANDING_SLIDES: LandingSlide[] = [
  {
    id: "crowd",
    get title() { return t("common.crowd"); },
    get blurb() { return t("landing.crowd", { n: CROWD.lobbySize, half: CROWD.lobbySize / 2 }); },
    get alt() { return t("landing.crowdAlt"); },
  },
  {
    id: "duel",
    get title() { return t("common.duel"); },
    // (Eric, Dec 3: "emphasizing 1v1 is a full fledged true chess". One plain sentence, without the list the Chess first point already makes.)
    get blurb() { return t("landing.duel"); },
    get alt() { return t("landing.duelAlt"); },
  },
  {
    id: "squads",
    get title() { return t("common.squads"); },
    get blurb() { return t("landing.squads", { n: SQUADS.squadCount, size: SQUADS.squadSize }); },
    get alt() { return t("landing.squadsAlt"); },
  },
  {
    id: "boss",
    get title() { return t("menu.bossBattle"); },
    get blurb() { return t("landing.boss"); },
    get alt() { return t("landing.bossAlt"); },
  },
  {
    id: "town",
    get title() { return t("menu.chessTown"); },
    get blurb() { return t("landing.town"); },
    get alt() { return t("landing.townAlt"); },
  },
];

/** Eric, Dec 3, word for word: the landing's last line. */
export const soundCredit = () => t("landing.soundCredit");
