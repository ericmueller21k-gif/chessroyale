import { CROWD_SETTINGS, DEFAULT_SETTINGS, SQUADS } from "@chessroyale/core";

/** The 50 v 50's numbers, from its settings. */
const CROWD = { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS };

/**
 * The mode carousel's slides (Eric, Dec 3: "50v50 first, shows a normal move being played, then 1v1, then squads, a few more"), each a
 * short muted loop of the real game in the page's theme (`packages/app/public/media/landing/<id>-<theme>.mp4|webm`, its first frame `<id>-<theme>.jpg`;
 * scripts/encode-landing.sh) and a blurb under it. Every blurb is written to fit the same box (the tallest sets it), so changing slides moves nothing.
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
    blurb: `${CROWD.lobbySize} players share one board, ${CROWD.lobbySize / 2} on each side. On your team's turn everyone picks a move, the team plays one of the picks, and you score for picking well.`,
    alt: "A 50 v 50 game: the team's picks gather on the board, then the move is played",
  },
  {
    id: "duel",
    title: "1 v 1",
    blurb: "Ranked 1 v 1 is full, true chess. You play one opponent near your level on a real clock for a real rating, with no power-ups, bosses or boosts.",
    alt: "A ranked 1 v 1 game on a real clock",
  },
  {
    id: "squads",
    title: "Squads",
    blurb: `${SQUADS.squadCount} squads of ${SQUADS.squadSize} play a knockout. You take turns on a relay, pick moves with a partner, and the whole squad votes in the final.`,
    alt: "A Squads match: two partners pick a move together",
  },
  {
    id: "boss",
    title: "Boss Battle",
    blurb: "Take on a boss alone or with friends. Every boss bends the rules with powers of its own, and good chess still wins.",
    alt: "A boss battle: the boss arrives on the board",
  },
  {
    id: "town",
    title: "Chess Town",
    blurb: "Walk around town, meet other players and sit down for a game. The bosses live here too, each in a home of its own.",
    alt: "Chess Town: players walking around the town square",
  },
];

