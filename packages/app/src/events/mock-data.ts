/**
 * MOCKUP ONLY (Phase 1 of the weekly tournament, docs/ideas/weekly-tournament.md): made-up players, standings and pairings for the
 * Events mockups behind `?events=`. Nothing here is read by a real screen, and Phase 2 replaces it with the server's answers.
 */
import {
  botLook,
  mulberry32,
  rankView,
  type ItemLook,
  type RankView,
} from "@chessroyale/core";

export interface MockPlayer {
  id: string;
  name: string;
  look: ItemLook;
  rank: RankView;
  /** The seed: the 1 v 1 hidden rating (never shown). */
  rating: number;
}

export interface MockResult {
  /** The opponent's index, or -1 for a bye. */
  vs: number;
  color: "w" | "b" | null;
  /** 1, 0.5 or 0. */
  score: number;
}

export interface MockStanding {
  p: MockPlayer;
  i: number;
  points: number;
  buchholz: number;
  results: MockResult[];
}

export interface MockPairing {
  board: number;
  white: number;
  black: number;
  /** null while the game is on. */
  result: "1-0" | "0-1" | "½-½" | null;
  move?: number;
}

const NAMES = [
  "KnightOwl",
  "PawnStorm77",
  "rook_and_roll",
  "Queenie",
  "BishopBash",
  "castle_kid",
  "TacticalTom",
  "Zugzwang_Z",
  "en_passant_ed",
  "MateInTwo",
  "SicilianSue",
  "fork_in_road",
  "Gambit_Gal",
  "OpenFileFred",
  "back_rank_bo",
  "Ann",
  "Bo",
  "CheckYourself",
  "DrawishDan",
  "Endgame_Ella",
  "fianchetto",
  "HangingPiece",
  "IsoPawn",
  "JustBlitz",
  "KingWalker",
  "LuftLuke",
  "Minority_Max",
  "NoTheory",
  "OppositeColors",
  "PinnedPete",
  "QuietMove",
  "Rex",
  "SmotheredMate",
  "TempoTina",
  "UnderPromo",
  "VariationVic",
  "WoodpushWill",
  "Xray_Xena",
  "YoloSac",
  "ZwischenZoe",
  "blunder_buddy",
  "coffeehouse",
  "deep_think",
  "eloquent",
  "flagfall",
  "grandmaster_gus",
  "hopeChess",
  "intermezzo",
];

/** The players: 48, ratings from about 2150 down to 1150, each with a rank and a look. */
export function mockPlayers(): MockPlayer[] {
  const rng = mulberry32(20261205);
  return NAMES.map((name, i) => {
    const rating = Math.round(2150 - i * 21 + (rng() - 0.5) * 40);
    // (The ladder from the rating: 800 + ladder × 1600 / 2800.)
    const ladder = Math.max(0, Math.round(((rating - 800) * 2800) / 1600));
    return {
      id: `p${i}`,
      name,
      look: botLook(name).look,
      rank: rankView({ games: 40, ladder }),
      rating,
    };
  });
}

/**
 * A plain Swiss for the mockup: `rounds` played (and `live` more paired, results not in), each round by score then rating, adjacent
 * pairs, no rematches when avoidable; results by the ratings with a seeded coin.
 */
export function mockSwiss(
  players: MockPlayer[],
  rounds: number,
  live = false,
): { standings: MockStanding[]; pairings: MockPairing[] } {
  const rng = mulberry32(7);
  const n = players.length;
  const res: MockResult[][] = players.map(() => []);
  const pts = () => res.map((r) => r.reduce((s, x) => s + x.score, 0));
  let pairings: MockPairing[] = [];
  for (let round = 0; round < rounds + (live ? 1 : 0); round++) {
    const p = pts();
    const order = players
      .map((_, i) => i)
      .sort((a, b) => p[b]! - p[a]! || players[b]!.rating - players[a]!.rating);
    const left = [...order];
    pairings = [];
    let board = 1;
    while (left.length > 1) {
      const a = left.shift()!;
      let k = left.findIndex((b) => !res[a]!.some((r) => r.vs === b));
      if (k < 0) k = 0;
      const b = left.splice(k, 1)[0]!;
      const aWhite =
        res[a]!.filter((r) => r.color === "w").length <=
        res[b]!.filter((r) => r.color === "w").length;
      const [w, bl] = aWhite ? [a, b] : [b, a];
      const last = round === rounds;
      if (last && live) {
        pairings.push({
          board,
          white: w,
          black: bl,
          result:
            board % 4 === 0 && w !== YOU && bl !== YOU
              ? rng() < 0.5
                ? "1-0"
                : "0-1"
              : null,
          move: 8 + Math.floor(rng() * 30),
        });
        board++;
        continue;
      }
      const exp =
        1 / (1 + 10 ** ((players[bl]!.rating - players[w]!.rating) / 400));
      const r = rng();
      const ws = r < exp - 0.08 ? 1 : r < exp + 0.08 ? 0.5 : 0;
      res[w]!.push({ vs: bl, color: "w", score: ws });
      res[bl]!.push({ vs: w, color: "b", score: 1 - ws });
      pairings.push({
        board: board++,
        white: w,
        black: bl,
        result: ws === 1 ? "1-0" : ws === 0 ? "0-1" : "½-½",
      });
    }
    if (left.length === 1 && !(round === rounds && live))
      res[left[0]!]!.push({ vs: -1, color: null, score: 1 });
  }
  const p = pts();
  const standings = players
    .map((pl, i) => ({
      p: pl,
      i,
      points: p[i]!,
      buchholz: res[i]!.reduce((s, r) => s + (r.vs >= 0 ? p[r.vs]! : 0), 0),
      results: res[i]!,
    }))
    .sort(
      (a, b) =>
        b.points - a.points ||
        b.buchholz - a.buchholz ||
        b.p.rating - a.p.rating,
    );
  return { standings, pairings };
}

/** Points as a chess score: 4.5 → "4½". */
export const scoreText = (x: number) =>
  `${Math.floor(x) || (x % 1 ? "" : "0")}${x % 1 ? "½" : ""}`;

/** The proposed prize table (coins), 1st to 8th. 1st also gets the secret crate. */
export const MOCK_PRIZES = [
  24_000, 12_000, 6_000, 4_000, 3_000, 2_000, 1_500, 1_000,
];

/** Which mock player is "you" (a mid-table player). */
export const YOU = 22;
