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
  title: string;
  blurb: string;
  /** What the clip shows, for a screen reader. */
  alt: string;
}

export const LANDING_SLIDES: LandingSlide[] = [
  {
    id: "crowd",
    title: `${CROWD.lobbySize / 2} v ${CROWD.lobbySize / 2}`,
    blurb: `${CROWD.lobbySize} players share one board, and your team of ${CROWD.lobbySize / 2} picks every move together.`,
    alt: "A 50 v 50 game: the team's picks gather on the board, then the move is played",
  },
  {
    id: "duel",
    title: "1 v 1",
    // (Eric, Dec 3: "emphasizing 1v1 is a full fledged true chess". One plain sentence, without the list the Chess first point already makes.)
    blurb: "Ranked 1 v 1 is a full game of true chess against one opponent on a real clock.",
    alt: "A ranked 1 v 1 game on a real clock",
  },
  {
    id: "squads",
    title: "Squads",
    blurb: `${SQUADS.squadCount} squads of ${SQUADS.squadSize} play a knockout, and you pick moves with your teammates.`,
    alt: "A Squads match: two partners pick a move together",
  },
  {
    id: "boss",
    title: "Boss Battle",
    blurb: "Every boss bends the rules with powers of its own, and good chess still wins.",
    alt: "A boss battle: the boss arrives on the board",
  },
  {
    id: "town",
    title: "Chess Town",
    blurb: "Walk around town, meet other players and find the bosses at home.",
    alt: "Chess Town: players walking around the town square",
  },
];

/** Eric, Dec 3, word for word: the landing's last line. */
export const SOUND_CREDIT = "Every sound and every note of music in HunChess was made for the game by us, built in code or recorded ourselves. None of it was made with AI.";
