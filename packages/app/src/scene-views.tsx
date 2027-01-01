import { restLine } from "./rest-words.ts";
/**
 * The scenes' drawings (scenes.ts, `view`): each screen behind a game drawn by its own components with made-up props, as the game would
 * leave it. Nothing here talks to the server: the 1 v 1's session is a stand-in that answers its snapshot, a match's view is an object
 * with the fields its screen reads (its boss's view from a real match runner with a stand-in engine), and its XP and rank are given up
 * front (xp.ts `sceneGame`), so no screen asks for them. Loaded only when a scene opens (main.tsx).
 */
import type { ComponentChildren } from "preact";
import { useEffect, useState } from "preact/hooks";
import { useMedia } from "./components/QuickChat.tsx";
import { t } from "./i18n/index.ts";
import { SearchPuzzle, type Puzzles } from "./components/SearchPuzzle.tsx";
import { BattleScene } from "./rush/scenes.tsx";
import { ChampScene as RushChampScene } from "./rush/champ-fx/ChampScene.tsx";
import { ChampsScene } from "./rush/champs/scene.tsx";
import { AutoChessStart, type AcStartStep } from "./screens/AutoChessStart.tsx";
import { AutoChessGame } from "./screens/AutoChess.tsx";
import { AcOnline, gameOf } from "./autochess/online.ts";
import { tookAfter, type Took } from "./captures.ts";
import { RushScreen, type RushView } from "./rush/Start.tsx";
import { PacksView } from "./rush/Packs.tsx";
import { buildDeck, CARDS, openPacks, PACK } from "@chessroyale/chess/rush";
import { autoMove, puzzleStars, startPuzzle, tryMove, type Puzzle } from "./search-puzzles.ts";
import PUZZLE_LIST from "./search-puzzles.json" with { type: "json" };
const PUZZLES: readonly Puzzle[] = PUZZLE_LIST;
import type { VNode } from "preact";
import {
  DEFAULT_SETTINGS,
  CROWD_SETTINGS,
  RAID_SETTINGS,
  RANKED_1V1,
  SERVER_LINES,
  TRADES,
  mulberry32,
  rankView,
  votedControl,
  isXpNone,
  xpGrant,
  type ItemLook,
  etchingDef,
  type WornEtching,
  type WornSlot,
  type Settings,
  type XpGrant,
  isChroma,
} from "@chessroyale/core";
import { MatchRunner, applyMove, legalMoves, sanLineToUci, toSan, type Opening } from "@chessroyale/chess";
import type { DuelSession, DuelSide, DuelSnapshot, DuelTalk } from "./duel.ts";
import { MatchChat } from "./chat.ts";
import { aloneFrame, isCrowdFifty, type BoardView, type GameView, type MoveRecord, type Standing } from "./game.ts";
import { SideTower } from "./App.tsx";
import { BoardFoot } from "./board-foot.ts";
import { FocusSwitch } from "./components/FocusSwitch.tsx";
import { DuelFocus } from "./screens/DuelFocus.tsx";
import { CheckSwitch } from "./components/CheckSwitch.tsx";
import { useSceneCheck } from "./checks-scene.tsx";
import { DuelFront, DuelWatch, searchStage } from "./screens/Duel.tsx";
import { CrowdCut, WatchScreen } from "./screens/Crowd.tsx";
import { BossScreen } from "./screens/Boss.tsx";
import { PlayScreen } from "./screens/Play.tsx";
import { setSuitAt } from "./components/boss-figure.ts";
import { SimulScreen } from "./screens/Recluse2.tsx";
import { TwoBoardsScreen } from "./screens/TwoBoards.tsx";
import type { TwoBoardMatch } from "./two-boards.ts";
import type { LocalMatch } from "./squads-view.ts";
import { ResultsScreen } from "./screens/Results.tsx";
import { SquadsScreen } from "./screens/Squads.tsx";
import { QueueScreen, type QueueView } from "./screens/Queue.tsx";
import { CrowdPartyScreen } from "./screens/CrowdParty.tsx";
import { PartySheet } from "./screens/SquadsParty.tsx";
import { VoteScreen } from "./screens/Vote.tsx";
import { ClawMachine } from "./claw/ClawMachine.tsx";
import { FrontFrame, GameFrame } from "./components/FrontMenu.tsx";
import { EditSheet } from "./screens/PlayerProfile.tsx";
import { PickName } from "./screens/PickName.tsx";
import { TrialEnded } from "./components/TrialEnded.tsx";
import { EventLoading } from "./events/EventsUI.tsx";
import { TradePage, heldWhy } from "./components/Trade.tsx";
import { TradeCheckCard, type TradeCheckProps } from "./components/TradeCheck.tsx";
import { BuyPop } from "./screens/Shop.tsx";
import { ChestFrame, ChestOpening, ChestPage, type ChestGot } from "./welcome-chest/ChestPage.tsx";
import { sampleItems } from "./welcome-chest/got.ts";
import { AcceptedToast } from "./components/Friends.tsx";
import { END_MOVED, END_ROUND, ForgeCrateRevealScene, ForgeFlowScene, ForgeWindowScene, ForgerDoneScene, ForgerQuestScene, ItemCardScene, BonusOpeningScene, FreeCrateScene } from "./scoresheets/scenes.tsx";
import { ChampionOpenScene, OPEN_STILLS } from "./champion-open/scenes.tsx";
import { setScoresheetsScene } from "./scoresheets/EndScoresheets.tsx";
import { holdPops } from "./scoresheets/DuelEtchings.tsx";
import type { ItemInstance, TradeView } from "@chessroyale/core";
import type { FrontNav } from "./components/FrontMenu.tsx";
import { PartyClient, SquadsClient } from "./squads.ts";
import { askDuelChampion, championFile } from "./champion-load.ts";
import { foughtHere } from "./finisher.ts";
import { sceneGame } from "./xp.ts";
import { account } from "./account.ts";
import type { ShownModeRank } from "./ranked.ts";
import type { FloorPlay } from "./tower.ts";

const noop = () => undefined;
/** A made-up Welcome Chest: four items and a champion. */
const SCENE_CHEST: ChestGot = { items: sampleItems(), champion: { champion: "ninja", chroma: "yellow", noTrade: true } };
/** Whose edit sheet the name-change scenes draw (the longest name). */
const SHEET_USER = { id: "you", name: "Knightrider12345", icon: "pawn", signedIn: true, email: null, google: false };
/** The side menu's taps (a computer's game frame): nowhere to go in a scene. */
const NO_NAV: FrontNav = { home: noop, chessTown: noop, soloBoss: noop, friends: noop, quests: noop, shop: noop, inventory: noop, profile: noop, settings: noop, friendsList: noop, ladder: noop, handbook: noop, events: noop };

/** You, as your account shows you (a guest's name until it loads), and your pawn's look. */
const youName = () => account().profile?.user.name ?? "You";
const youLook = (): ItemLook | null => (account().profile?.locker?.look as ItemLook | undefined) ?? null;

/** A game's XP and coins: the usual parts of a won (or lost) game, from where your account stands. */
function sampleXp(won: boolean): XpGrant {
  const before = account().profile?.xp ?? 1240;
  const parts = won ? [{ label: "Win", coins: 15 }] : [];
  return {
    ...xpGrant(before, won ? [{ label: "Game played", xp: 40 }, { label: "Win", xp: 25 }] : [{ label: "Game played", xp: 40 }]),
    coins: { play: 12, bonus: won ? 15 : 0, parts, step: won ? 0 : null, today: { play: 96, bonus: won ? 45 : 30 } },
  };
}

/** A rank on the ladder: Gold 3 with 45 points (ladder = division index × 80 + points), moved by `rp`. */
const goldRank = (rp = 0) => rankView({ games: 40, ladder: 1005 + rp });

/**
 * A won game's rank change for the rank-up scenes (Eric, Dec 16: "testable at any rank"): from a ladder, by `points`; `place`, where the new
 * ladder stands among the top ladders (a top tier's).
 */
type RankMove = { from: number; points: number; place?: number; fromPlace?: number; unranked?: true };
const RANK_MOVES = {
  // Gold III 45 → Gold II 15: a division up.
  division: { from: 1005, points: 50 },
  // Gold I 60 → Paragon V 5: a new tier.
  tier: { from: 1180, points: 25 },
  // Gold II 57 → Gold I 0: exactly a division's 80 (Eric, Dec 17: "0 out of the next level", never 80 / 80).
  divisionExact: { from: 1097, points: 23 },
  // Gold I 57 → Paragon V 0: exactly a tier's end, the rank-up.
  tierExact: { from: 1177, points: 23 },
  // Radiant I 70 → Pearlescent 10 (300th of the top ladders).
  top: { from: 2790, points: 20, place: 300 },
  // Radiant I 70 → Transcendent 10 (50th): Radiant I fills, the rank-up, then the top tier's 10 RP (Dec 17, the ranked playtest's F07).
  topIn: { from: 2790, points: 20, place: 50 },
  // Transcendent 6 → Radiant I 65, a loss: its 6 RP down to 0, then Radiant I at 79, counting down (F07).
  topOut: { from: 2806, fromPlace: 50, points: -21 },
  // Gold II 10 → Gold III 64, a loss: Gold III shown at 79 at once, then counting down (F13).
  divisionDown: { from: 1050, points: -26 },
  // Gold III 45, the same pair's 4th game today: unranked, the rank as it stands and why (F02).
  unranked: { from: 1005, points: 0, unranked: true },
} satisfies Record<string, RankMove>;

/** Scholar's mate, the game a 1 v 1's end page steps through. */
const SAN = ["e4", "e5", "Bc4", "Nc6", "Qh5", "Nf6", "Qxf7#"];
const UCI = sanLineToUci(SAN);
const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const fenAfter = (moves: readonly string[]) => moves.reduce((f, m) => applyMove(f, m), START);

// ---------------- 1 v 1 ----------------

/**
 * `&finisher` on the end page's two scenes (Dec 28): the game's last moment, then its end with the winner's champion on the board. `&who=ninja`,
 * `&chroma=opal`, `&colors=secondary`: whose; `&king=corner`: where the losing king ends; `&end=resign`; `&chat`: with its chat; `&watch`: a watcher's view. Games made by
 * the engine, each named by its king's place: Black's on its edge, in its corner, in the middle; White's low, and in its corner.
 */
const FINISHER_GAMES: Record<string, string> = {
  edge: "e2e4 c7c5 f1e2 b8c6 g1f3 e7e5 b1c3 g8f6 e2c4 f8e7 d2d3 h7h6 c3d5 f6d5 e4d5 c6d4 f3d4 d8a5 c1d2 a5c7 d4b5 c7b8 e1g1 a7a6 b5a3 b7b6 c4b3 d7d6 f2f4 e5f4 d1f3 b8a7 g1h1 b6b5 d2f4 h6h5 h2h3 e8d8 f4d2 c8g4 f3e3 c5c4 e3a7 a8c8 a1e1 g4d7 b3c4 c8c7 d2a5 f7f5 a7b8 d7c8 b8c7 d8e8 c7e7",
  corner: "g1f3 b8c6 d2d4 e7e6 e2e4 g8f6 f1d3 d7d6 c2c3 f8e7 e1g1 e8g8 h2h3 a7a5 f1e1 e6e5 b1d2 c8d7 d2f1 f8e8 f1g3 e7f8 c1g5 a5a4 d3c2 a4a3 d4d5 c6a7 g3h5 a3b2 a1b1 a7b5 g5f6 d8b8 b1b2 b8a7 e1e3 g7g6 c2b3 f8h6 f6g5 h6g7 h5f6 g8h8 f6d7 h8g8 d7f6 g8h8 f6e8 a7a3 b2b1 a3a7 c3c4 b5a3 b1c1 a7b8 e8f6 b8c8 f6g4 f7f5 e4f5 c8f5 d1e2 h7h5 g4h6 f5f8 f3h4 g7h6 h4g6 h8g7 g6f8 a8e8 e2h5 e8f8 g5h6 g7h7 h6f8 h7g8 h5g6 g8h8 g6g7",
  middle: "e2e4 e7e5 g1f3 d8e7 b1c3 g8f6 f1e2 b8c6 d2d4 a7a6 c1g5 e7d6 d4e5 c6e5 f3e5 d6d1 a1d1 h7h6 g5f6 a6a5 e5f7 g7f6 f7h8 b7b6 e2h5 e8d8 h8f7 d8e8 f7h8 e8e7 c3d5 e7d6 d5b6 d6e5 b6a8 e5e4 a8c7 f8b4 e1e2 d7d5 h5f3 e4e5 d1d5 e5f4 g2g3",
  low: "g1f3 g8f6 c2c4 c7c5 b1c3 b8c6 e2e3 e7e6 d2d4 d7d5 c4d5 f6d5 f1b5 c8d7 b5e2 c5d4 e3d4 f8d6 e2d3 c6b4 d3e4 a8c8 e4d5 b4d5 d1b3 d7c6 c1e3 e8g8 e1g1 d5c3 f1c1 c3d5 h2h4 d6b8 e3g5 f7f6 g5e3 d8d7 a2a4 a7a6 c1e1 d5e3 e1c1 e3f5 b3d1 c6f3 d1d3 f3c6 b2b4 g7g6 c1c5 c6a4 a1a4 d7a4 b4b5 a4a1 c5c1 c8c1 d3f1 c1f1",
  lowcorner: "d2d4 d7d5 g1f3 g8f6 b1c3 c8f5 a2a3 e7e6 c1f4 c7c6 e2e3 d8b6 a1b1 b8d7 f1e2 f6h5 e1g1 h5f4 f3h4 f4e2 g1h1 e2d4 f2f4 f5c2 d1d4 c2b1 d4d1 b1e4 b2b4 f8e7 h4f3 e4g6 h2h3 e8g8 b4b5 f8c8 e3e4 g6h5 g2g4 c6b5 c3d5 e6d5 e4d5 h5g6 g4g5 c8c3 f3d2 b6d6 h1g2 d6d5 d1f3 d5d2 f3f2 d2d5 g2h2 c3a3 h3h4 a3d3 f2g1 a7a5 g1h1 a5a4 f1c1 d5a2 c1c2 a2c2 h1g2 c2c4 g2g3 d3d2 h2h1 c4c1 g3e1 c1e1",
};
function finisherAsked(step: "win" | "loss") {
  const q = new URLSearchParams(location.search);
  if (!q.has("finisher")) return null;
  const chroma = q.get("chroma");
  const reason: "checkmate" | "resign" | "timeout" = q.get("end") === "resign" ? "resign" : q.get("end") === "timeout" ? "timeout" : "checkmate";
  return {
    champion: { champion: q.get("who") ?? "god-king", chroma: isChroma(chroma) ? chroma : null, colors: q.get("colors") === "secondary" ? ("secondary" as const) : ("primary" as const) },
    moves: (FINISHER_GAMES[q.get("king") ?? ""] ?? FINISHER_GAMES[step === "win" ? "edge" : "low"]!).split(" "),
    reason,
    chat: q.has("chat"),
  };
}

type DuelStep = "versus" | "voting" | "play" | "vote" | "countdown" | "win" | "loss" | "etch" | "etchFull" | "etchLive" | "reconnect" | "mid";

/**
 * Scoresheets in a 1 v 1 (part 3): the game as the scene opens (3 plies), then 4 more a moment later: Black's pawn takes on d4 (their Moon
 * ride's Pawns taken, 1,999 → 2,000, a round number) and White's bishop takes the rook on a8 (your crown's Rooks taken, 1,235 → 1,236), so both
 * strips pop. `etchFull`: Black wears an etched item in every slot, each as full as it can be (the tap view at its tallest).
 */
const ETCH_GAME = ["d2d4", "e7e5", "g2g3", "e5d4", "f1g2", "b7b6", "g2a8"];
const ETCH_SAN = ["d4", "e5", "g3", "exd4", "Bg2", "b6", "Bxa8"];
const ETCH_LOOK: Record<"w" | "b", ItemLook> = { w: { head: { def: "fire-ice-crown", color: "pearl", blemish: 8, seed: 11 } }, b: { ride: { def: "moon-ride", color: "galaxy", blemish: 12, seed: 4 } } };
/** The etched items worn in every slot (`etchFull`). */
const ETCH_FULL_ITEMS: Partial<Record<WornSlot, string>> = { head: "fire-ice-crown", face: "smiley-face", skin: "suit-and-tie", weapon: "tommy-gun", ride: "moon-ride", outfit: "banana-suit" };
const ETCHED: Record<"w" | "b", WornEtching[]> = {
  w: [{ slot: "head", etching: "rooks", tier: "silver", count: 1235, moves: 0, checks: 0 }],
  b: [{ slot: "ride", etching: "pawns", tier: "silver", count: 1999, moves: 0, checks: 0 }],
};
const FULL_LOOK: ItemLook = Object.fromEntries((Object.entries(ETCH_FULL_ITEMS) as [WornSlot, string][]).map(([slot, def], i) => [slot, { def, color: "pearl", blemish: 8, seed: 11 + i }]));
const worn = (slot: WornSlot, etching: string, count: number, moves = 0, checks = 0): WornEtching => ({ slot, etching, tier: etchingDef(etching)!.tier, count, moves, checks });
const FULL_CRATE = (Object.keys(ETCH_FULL_ITEMS) as WornSlot[]).map((slot, i) => worn(slot, ["pawns", "bishops-by-knight", "rooks", "knights-by-bishop", "pieces", "by-rook"][i]!, 1235 * (i + 1)));
const FULL_FORGED = (Object.keys(ETCH_FULL_ITEMS) as WornSlot[]).flatMap((slot, i) => (i % 3 === 2 ? [worn(slot, i === 2 ? "queens-guard" : "bishops-mitre", 10_318, 104_102, 10_655)] : [worn(slot, "knights-by-knight", 412), worn(slot, "bishops-by-bishop", 90_057)]));

/** A game under way (`mid`): 13 moves each, pieces taken on both sides, and how long each move took. */
const MID_SAN = "e4 e5 Nf3 d6 d4 Bg4 dxe5 Bxf3 Qxf3 dxe5 Bc4 Nf6 Qb3 Qe7 Nc3 c6 Bg5 b5 Nxb5 cxb5 Bxb5+ Nbd7 O-O-O Rd8 Rxd7 Rxd7".split(" ");
const MID_UCI = sanLineToUci(MID_SAN);
/** The most a game can take (`&all`): all 15 on both sides, in different orders. */
const ALL_UCI = "d2d4 h7h6 c1h6 g8h6 g2g4 h6g4 e2e3 g4e3 f2e3 h8h2 h1h2 d7d5 f1a6 b8a6 c2c4 d5c4 d1d3 d8d4 d3d4 c8d7 d4g7 f8g7 g1f3 g7b2 h2b2 a8c8 b2b7 c8a8 b7a7 a8a7 a2a4 d7a4 a1a4 f7f6 a4c4 c7c6 c4c6 e7e5 c6a6 a7a6 f3e5 f6e5 b1a3 a6a3 e1f2 a3e3 f2e3 e8d7 e3e4 d7e8 e4e5".split(" ");
const MID_TIMES = ALL_UCI.map((_, i) => 1000 * (1 + ((i * 7) % 13)));

/**
 * A 1 v 1 that stands still at one moment: the vote's result, the countdown (at 4), or its end, a win or a loss. `reconnect` (F04, Dec 17):
 * in play, your socket dropped, your Qh5 made meanwhile waiting on the server (in the premove color), your clock running, "Reconnecting…".
 */
function sceneDuel(step: DuelStep, move?: RankMove): DuelSession {
  const before = move ? rankView({ games: 40, ladder: move.from, place: move.fromPlace }) : goldRank();
  const after = move ? rankView({ games: 40, ladder: move.from + move.points, place: move.place }) : goldRank(step === "win" ? 18 : -16);
  const full = step === "etchFull";
  const etch = step === "etch" || step === "etchLive" || full;
  // (The moments Focus mode changes: both pawns dressed, so what it takes off shows.)
  const dressed = etch || step === "versus" || step === "voting" || step === "play" || step === "mid";
  const mid = step === "mid";
  // (`&offer`: their draw offer stands. `&long`: the longest names and rank a player can have. `&all`: every piece taken; `&none`: none yet. `&flag`: one after your name
  // too.)
  const q = new URLSearchParams(location.search);
  const ends = step === "win" || step === "loss";
  const long = (mid || etch || ends) && q.has("long");
  // (`&all`: 2 rooks and 8 pawns taken in it, the last of each the 2,000th.)
  const etched = q.has("all") ? { w: ETCHED.w.map((e) => ({ ...e, count: 1998 })), b: ETCHED.b.map((e) => ({ ...e, count: 1992 })) } : ETCHED;
  const midMoves = q.has("all") ? ALL_UCI : q.has("none") ? MID_UCI.slice(0, 4) : MID_UCI;
  const you: DuelSide = { uid: account().profile?.user.id ?? null, name: long ? "Bartholomew Fox1" : youName(), ...(q.has("flag") ? { flag: "US" } : {}), look: dressed ? ETCH_LOOK.w : youLook(), rank: long ? rankView({ games: 40, ladder: 5000, place: 50 }) : before, ...(etch ? { etchings: etched.w } : {}) };
  const them: DuelSide = { uid: null, name: long ? "Maximilian Wolfe" : "Knightowl", ...(long ? { flag: "US" } : {}), look: full ? FULL_LOOK : dressed ? ETCH_LOOK.b : null, rank: long ? rankView({ games: 40, ladder: 5000, place: 50 }) : goldRank(31), ...(full ? { etchings: FULL_CRATE, forged: FULL_FORGED } : etch ? { etchings: etched.b } : {}) };
  const fin = ends && !move ? finisherAsked(step) : null;
  if (fin) (step === "win" ? you : them).champion = fin.champion;
  // (With the finisher: in play until his file is in, then a moment more, as a game ends.)
  let ended = !fin;
  if (fin) void askDuelChampion(fin.champion.champion).then(() => setTimeout(() => ((ended = true), listeners.forEach((l) => l())), 900));
  const reconnect = step === "reconnect";
  // (The scoresheets' scene: 3 plies, then all 7 once its listeners hear, so both captures are new to the screen and pop.)
  // (`&all`: a game with everything taken, from its last pawn on: their Pawns and your Rooks pop, each passing a round number there.)
  const etchGame = q.has("all") ? ALL_UCI : ETCH_GAME;
  let played = q.has("all") ? ALL_UCI.length - 6 : 3;
  const listeners = new Set<() => void>();
  // (Live, for the frame budget: the captures 2 s in, the pops then playing out as in a game.)
  if (etch) setTimeout(() => ((played = etchGame.length), listeners.forEach((l) => l())), step === "etchLive" ? 2000 : 300);
  const etchMoves = () => (etch ? etchGame.slice(0, played) : null);
  const finMoves = () => fin && (ended && fin.reason === "checkmate" ? fin.moves : fin.moves.slice(0, -1));
  const over = () => ends && ended;
  // (The end page's `&turns=28`: the knights out and back that many times before the mate, a game of 119 moves.)
  const turns = Array.from({ length: 4 * Number(q.get("turns") ?? 0) }, (_, i) => ["g1f3", "g8f6", "f3g1", "f6g8"][i % 4]!);
  const moves = () => (mid ? midMoves : null) ?? finMoves() ?? etchMoves() ?? (ends ? (q.has("all") ? ALL_UCI : q.has("mid") ? MID_UCI : [...turns, ...(step === "win" ? UCI : UCI.slice(0, 6))]) : reconnect || step === "play" ? UCI.slice(0, 4) : []);
  const sans = () => (mid ? MID_SAN : etch ? ETCH_SAN.slice(0, played) : ends ? (step === "win" ? SAN : SAN.slice(0, 6)) : reconnect || step === "play" ? SAN.slice(0, 4) : []);
  const xp = sampleXp(step === "win");
  const talk: DuelTalk = {
    lines: () => [],
    canSay: () => false,
    say: noop,
    lock: () => null,
    off: () => false,
    // (The countdown: their line from their pawn.)
    said: (_since, now = Date.now()) => (step === "countdown" ? [{ key: "scene", from: "b", text: "Good luck, have fun!", at: now - 600 }] : []),
  };
  const born = Date.now();
  const picks = { w: "blitz", b: "rapid" } as const;
  const voted = votedControl(picks.w, picks.b);
  const snapshot = (): DuelSnapshot => {
    const now = Date.now();
    // (The vote's result: closed, the countdown not begun. The countdown: 5, 4, 3, 2, 1 over and over from the scene's opening, each
    // second's number popping in as in the game: a still taken a set time after the page opens catches the same number.)
    const cycle = RANKED_1V1.countdownMs;
    const startsAt = step === "vote" ? now + cycle + 800 : step === "countdown" ? born + cycle * (Math.floor((now - born) / cycle) + 1) : now - 300_000;
    return {
      code: "SCENE",
      bot: false,
      you: "w",
      phase: over() ? "over" : step === "versus" ? "versus" : step === "voting" ? "vote" : etch || reconnect || fin || step === "play" || mid ? "play" : "overlay",
      players: { w: you, b: them },
      versusAt: now - 30_000,
      voteAt: now - 20_000,
      voteEndsAt: step === "voting" ? born + 600_000 : step === "vote" ? now - 200 : now - 3_000,
      picks,
      control: voted.id,
      clock: { baseSeconds: voted.baseSeconds, incrementSeconds: voted.incrementSeconds },
      startsAt,
      fen: fenAfter(reconnect ? [...moves(), UCI[4]!] : moves()),
      moves: moves(),
      sans: sans(),
      lastMove: reconnect ? UCI[4]! : (moves().at(-1) ?? null),
      ...(mid ? { times: MID_TIMES } : {}),
      clocks: { w: mid ? 151_300 : ends ? 142_000 : reconnect || step === "play" ? 151_000 : voted.baseSeconds * 1000, b: mid ? 162_300 : ends ? 151_000 : reconnect || step === "play" ? 162_000 : voted.baseSeconds * 1000 },
      turnAt: reconnect ? born - 4_000 : now,
      running: reconnect || mid,
      firstMoveBy: null,
      drawOffer: mid && q.has("offer") ? "b" : null,
      canOffer: { w: reconnect || (mid && !q.has("offer")), b: reconnect || mid },
      connected: { w: true, b: true },
      ...(reconnect ? { pending: { move: UCI[4]!, at: born - 3_000 }, reconnecting: true } : {}),
      end: over() && fin ? { result: step === "win" ? "1-0" : "0-1", reason: fin.reason, by: fin.reason === "checkmate" ? null : step === "win" ? "b" : "w", at: now } : over() ? (step === "win" ? { result: "1-0", reason: "checkmate", by: null, at: now - 5_000 } : { result: "0-1", reason: "resign", by: "w", at: now - 5_000 }) : null,
      outcome: over()
        ? {
            change: move?.unranked ? null : { before: you.rank, after, points: move ? move.points : step === "win" ? 18 : -16, placed: false },
            coins: step === "win" ? 30 : 10,
            xp,
            ...(move?.unranked ? { unranked: true } : {}),
          }
        : null,
      gone: null,
    };
  };
  const subscribe = (fn: () => void) => {
    listeners.add(fn);
    return () => void listeners.delete(fn);
  };
  return { snapshot, subscribe, pick: noop, move: noop, resign: noop, draw: noop, drawNo: noop, chat: fin?.chat || step === "voting" || step === "play" || mid ? sceneChat() : null, talk, dispose: noop };
}

function DuelScene({ step, move, tap, checks }: { step: DuelStep; move?: RankMove; tap?: boolean; checks?: boolean }) {
  const [session] = useState(() => {
    if (step === "etch" || step === "etchFull") holdPops();
    const made = sceneDuel(step, move);
    // (`checks`: both have the extra checks on; `&off`: nobody else had them on.)
    return checks ? { ...made, snapshot: () => ({ ...made.snapshot(), checksOn: !new URLSearchParams(location.search).has("off") }) } : made;
  });
  // (Their pawn tapped, once the board is up: their scoresheet's card.)
  useEffect(() => {
    if (!tap) return;
    const t = setTimeout(() => document.querySelector<HTMLButtonElement>(".dv-them [data-testid=etch-pawn]")?.click(), 600);
    return () => clearTimeout(t);
  }, []);
  // (`&finisher&watch`: as a watcher from the town sees it.)
  if (new URLSearchParams(location.search).has("watch")) return <DuelWatch session={session} onBack={noop} />;
  const computer = useMedia("(min-width: 1024px)");
  // (`&focus`: the same moment in Focus mode.)
  const focus = new URLSearchParams(location.search).has("focus");
  const Screen = focus ? DuelFocus : DuelFront;
  return (
    <Screen
      queue={null}
      session={session}
      focusSwitch
      onOver={noop}
      frame={(stage) => (
        <FrontFrame page="queue" nav={computer ? NO_NAV : undefined}>
          <div class="fd-home queueing">
            <div class="fd-home-main">{stage}</div>
          </div>
        </FrontFrame>
      )}
      gameFrame={(board) => <GameFrame nav={NO_NAV}>{board}</GameFrame>}
      onCancel={noop}
      onBot={noop}
      onAway={noop}
      onHome={noop}
      onAgain={noop}
    />
  );
}

/** The search scenes' puzzles: shown, hidden, or hidden with the first search's bubble held up. */
const heldPuzzles = (hidden: boolean, offer = false): Puzzles => ({ hidden, offer: offer && "still", hide: noop, show: noop });

/**
 * The 1 v 1's search (Eric, Dec 17), as PLAY opens it: in the home screen's frame (the side menu and the chat panel on a computer, the whole
 * screen on a phone), your dressed pawn with its rank, the other platform waiting, the puzzle board, and the row of four buttons. Stills
 * (the clock and the puzzle don't run): `start`, at 0:05, a puzzle's first move played; `mid`, at 0:52 ("Expanding the search…"), a
 * puzzle one right move and its reply in; `solved`, its last move played and the solved word in the board's middle; `hidden`, no
 * puzzles; `offer`, the same at 0:05 with the first search's bubble over "Show puzzles".
 */
/** The extra check, playing out around your taps (checks-scene.tsx). */
function DuelCheckScene({ kind }: { kind: "back" | "jump" | "open" }) {
  const session = useSceneCheck(kind, sceneChat(), ETCH_LOOK, youName());
  return <DuelFront queue={null} session={session} focusSwitch frame={(s) => <>{s}</>} gameFrame={(board) => <GameFrame nav={NO_NAV}>{board}</GameFrame>} onCancel={noop} onBot={noop} onAway={noop} onHome={noop} onAgain={noop} />;
}

/** The search with the extra checks' switch (`about`: its "?" open). */
function DuelSearchScene({ step, about }: { step: "start" | "mid" | "solved" | "hidden" | "offer" | "checks"; about?: boolean }) {
  const computer = useMedia("(min-width: 1024px)");
  const early = step === "start" || step === "offer";
  const waited = early ? 5_000 : 52_000;
  const [since] = useState(() => Date.now() - waited);
  const [puzzle] = useState(() => {
    // (A 2-star puzzle with two of your moves: the first, its reply, then the last.)
    const p = PUZZLES.find((x) => x.moves.split(" ").length === 4 && puzzleStars(x.rating) === 2)!;
    let st = autoMove(startPuzzle(p));
    if (step === "start") return st;
    st = autoMove(tryMove(st, p.moves.split(" ")[1]!));
    return step === "mid" ? st : tryMove(st, p.moves.split(" ")[3]!);
  });
  const wait = { onLocker: noop, onBoss: noop, puzzles: heldPuzzles(step === "checks" || step === "hidden" || step === "offer", step === "offer"), puzzle: <SearchPuzzle initial={puzzle} initialWord={step === "solved" ? "Nice solve!" : undefined} /> };
  const stage = searchStage({ state: { kind: "searching", since } }, since + waited, !early, noop, noop, noop, noop, wait, { name: youName(), look: ETCH_LOOK.w, rank: goldRank(34) }, step === "checks" ? <><CheckSwitch open={about} /><FocusSwitch /></> : <FocusSwitch />);
  return (
    <FrontFrame page="queue" nav={computer ? NO_NAV : undefined}>
      <div class="fd-home queueing">
        <div class="fd-home-main">{stage}</div>
      </div>
    </FrontFrame>
  );
}

/** Rush's pages, in the front door's frame as /rush draws them, on the same ten packs each time; nothing is kept. */
function RushPages({ view }: { view: RushView }) {
  const computer = useMedia("(min-width: 1024px)");
  const q = new URLSearchParams(location.search);
  const all = q.get("all");
  const cards = all === null ? openPacks(7).flat() : CARDS.map((c) => c.id);
  // (`&all=0` to 8, every card in turn: ten packs, each ending one card further on, so the ten best are ten of them too.)
  const packs = all === null ? openPacks(7) : Array.from({ length: PACK.count }, (_, p) => Array.from({ length: 5 }, (_, i) => cards[(Number(all) * PACK.count + p + i + cards.length - 4) % cards.length]!));
  return (
    <FrontFrame nav={computer ? NO_NAV : undefined}>
      {view === "packs" ? (
        <PacksView packs={packs} at={q.has("shut") ? 0 : q.has("best") ? PACK.count + 1 : 1} onBack={noop} onOpened={noop} onDeck={noop} />
      ) : (
        <RushScreen view={view} kept={{ cards, deck: buildDeck(7, cards).slice(0, view === "deck" ? 18 : 20), skill: "normal" }} onBack={noop} />
      )}
    </FrontFrame>
  );
}

/** Auto chess's start (Dec 23), in the front door's frame as /autochess draws it: choosing, searching, found, and its longest line. */
function AutoChessStartScene({ step, offer = false }: { step: AcStartStep; offer?: boolean }) {
  const computer = useMedia("(min-width: 1024px)");
  const [puzzle] = useState(() => autoMove(startPuzzle(PUZZLES.find((x) => puzzleStars(x.rating) === 2)!)));
  return (
    <FrontFrame page="autochess" nav={computer ? NO_NAV : undefined}>
      <AutoChessStart step={step} you={{ name: youName(), look: ETCH_LOOK.w, rank: null }} puzzle={<SearchPuzzle initial={puzzle} />} held={heldPuzzles(offer, offer)} onBack={noop} onBot={noop} onFind={noop} onCancel={noop} onInvite={noop} />
    </FrontFrame>
  );
}

/** A round's fight under way against a person: 13 moves each, every piece taken (`&all`), or none yet (`&none`). */
function AutoChessPlayScene() {
  const [game] = useState(() => {
    const moves = midMoves();
    const army = (color: "w" | "b") => ({ color, king: color === "w" ? "e1" : "e8", board: {}, bench: [{ kind: "n" as const, square: color === "w" ? "b1" : "b8" }] });
    const side = { hp: 24, level: 6, xp: 2 };
    const you = { uid: "you", name: youName(), look: ETCH_LOOK.w };
    const g = new AcOnline("SCENE");
    g.view = {
      code: "SCENE",
      phase: "fight",
      phaseAt: Date.now(),
      endsAt: null,
      round: 5,
      color: "w",
      players: { you, them: { uid: "them", name: "Knightowl", look: ETCH_LOOK.b } },
      you: { ...side, gold: 12, wins: 1, losses: 0, army: army("w"), shop: { slots: [], rerolls: 0 }, income: { saved: 0, survivors: 0, cashIns: 0, income: 12, interest: 0, streak: 0, total: 12 } },
      them: { ...side, king: "e8", bench: army("b").bench, army: army("b") },
      fight: { fen: fenAfter([]), stars: {}, moves, done: true },
      outcome: null,
      ready: { you: false, them: false },
      themGoneUntil: null,
      end: null,
    };
    const took = moves.reduce<Took>((had, m, i) => tookAfter(had, fenAfter(moves.slice(0, i)), m), []);
    const drawn = gameOf(g.view, performance.now() - 60_000, { at: 0, fen: fenAfter(moves), last: moves.at(-1)!, plies: moves.length, stars: {}, took });
    return Object.assign(g, { game: () => drawn });
  });
  const computer = useMedia("(min-width: 1024px)");
  return (
    <FrontFrame page="autochess" nav={computer ? NO_NAV : undefined}>
      <AutoChessGame onBack={noop} exit={{ current: null }} online={game} />
    </FrontFrame>
  );
}

// ---------------- A match's end (boss battles, the Battle Tower, the 50 v 50) ----------------

/** The game so far for the scenes' boss battles (the boss kit's usual start). */
const OPENING: Opening = (() => {
  const moves = sanLineToUci(["e4", "e5", "Nf3", "Nc6", "Bb5", "a6", "Ba4", "Nf6", "O-O", "Be7", "Re1", "b5", "Bb3", "d6", "c3", "O-O", "h3", "Nb8", "d4", "Nbd7"]);
  // (Usable at any length the settings ask for: an even score after every ply.)
  return { id: "scene", eco: "C95", name: "Ruy Lopez", family: "Ruy Lopez", unusual: false, moves, namedPlies: moves.length, expected: Object.fromEntries([...moves, ""].map((_, i) => [i, 0.5])) };
})();

/** A stand-in engine: every legal move, scored by its place in the list (no Stockfish loads for a scene). */
const sceneEngine = {
  topMoves: async (fen: string, n: number) => legalMoves(fen).slice(0, n).map((move, i) => ({ move, expected: 0.6 - i * 0.01 })),
  scoreMoves: async (_fen: string, moves: string[]) => [...new Set(moves)].map((move) => ({ move, expected: 0.5 })),
  topMovesAt: async (fen: string, n: number) => legalMoves(fen).slice(0, n).map((move, i) => ({ move, expected: 0.6 - i * 0.01 })),
  playAtElo: async (fen: string) => legalMoves(fen)[0] ?? "0000",
};

/** A boss battle's settings, as the boss menu makes them (Boss alone, or a raid's crowd). */
const bossSettings = (boss: string, patch: Partial<Settings> = {}): Settings => ({ ...DEFAULT_SETTINGS, ...RAID_SETTINGS, bossId: boss, bossFixedElo: 1600, ...patch }) as Settings;

/** Your moves in the game, judged (the review beside a boss battle's result, the 50 v 50's best and worst). */
function sampleMoves(game: readonly string[] = OPENING.moves): MoveRecord[] {
  const fens = game.map((_, i) => fenAfter(game.slice(0, i)));
  return fens
    .map((fen, i) => ({ fen, move: game[i]! }))
    .filter((_, i) => i % 2 === 0)
    .map(({ fen, move }, i): MoveRecord => {
      const loss = [0, 0.4, 2.1, 0, 5.6][i % 5]!;
      return { stage: 0, round: i, fen, move, san: toSan(fen, move), loss, decided: false, roundScore: -loss, bestMove: legalMoves(fen)[0]! };
    });
}

/** A player in the standings. */
const standing = (s: Partial<Standing> & Pick<Standing, "id" | "name" | "placement">): Standing => ({
  points: 0,
  stageScore: 0,
  avg: 0,
  bankMs: 0,
  avgThinkMs: 6_000,
  rating: null,
  powerUps: 0,
  powerUpsUsed: 0,
  practice: false,
  isBot: false,
  out: false,
  isYou: false,
  ...s,
});

const CROWD_NAMES = ["Knightowl", "PawnStorm", "Rookie99", "QueenBee", "Bishopric", "Castler", "ForkLift", "Zugzwang", "EnPassant", "Gambiteer", "Tempo", "Fianchetto"];

/** A match's end as its result screen reads it: the fields it and its parts ask for, and every action a no-op. */
function sceneMatch(m: Partial<GameView> & Pick<GameView, "settings" | "phase" | "totalPlayers">, standings: Standing[]): GameView {
  const base = {
    serverPaced: false,
    playerName: youName(),
    stage: 0,
    roundsPlayed: 0,
    placement: 1,
    lossesByStage: [],
    moves: [],
    scoringMs: [],
    standings: () => standings,
    practice: false,
    powerUpsLeft: () => 0,
    hint: null,
    usePowerUp: noop,
    evaluate: async () => null,
    done: new Set<string>(),
    seen: new Map<string, number>(),
    cutoff: 0,
    nameOf: (id: string) => standings.find((s) => s.id === id)?.name ?? id,
    isYou: (id: string) => standings.some((s) => s.id === id && s.isYou),
    subscribe: () => noop,
    submit: noop,
    skipReveal: noop,
    continueFromBreak: noop,
    final: null,
    slots: () => [],
    livePicks: () => null,
    voteAugment: noop,
    augmentVote: null,
    castVote: noop,
    boss: null,
    callKing: noop,
    triggerUltimate: noop,
    kingCalled: false,
    darkTry: noop,
    darkNote: null,
    lightsTap: noop,
    rushPlace: noop,
    stackTap: noop,
    dodgeVote: noop,
    exit: null,
    exitHome: true,
    resign: noop,
  };
  return { ...base, ...m } as unknown as GameView;
}

/** A boss battle's view at its end: a real match runner's (every field his figure and powers read), the battle played to move 18. */
function bossAtEnd(settings: Settings, entrants: number) {
  const runner = new MatchRunner({
    settings,
    rng: mulberry32(7),
    engines: [sceneEngine],
    library: [OPENING],
    raidSide: "w",
    entrants: Array.from({ length: entrants }, (_, i) => ({ id: i === 0 ? "you" : `p${i}`, name: i === 0 ? youName() : CROWD_NAMES[i % CROWD_NAMES.length]!, isBot: i > 0 })),
  });
  return runner.bossView()!;
}

type BossEnd = "win" | "loss" | "raid";

/** An online match's chat with nothing said yet, its lines going nowhere. */
function sceneChat(): MatchChat {
  const chat = new MatchChat({ code: () => "SCENE", me: () => "you", send: noop, emit: noop, local: (t) => t, teams: () => false, picks: () => null });
  chat.enabled = true;
  return chat;
}

/** `&finisher` in the address (`&champion=ninja`: which one): the page with your champion's finisher, once his file is in. */
function BossScene(props: { end: BossEnd; stand?: boolean; dungeon?: boolean }) {
  const [finisher] = useState(() => new URLSearchParams(location.search).has("finisher"));
  const [here, setHere] = useState(!finisher);
  useEffect(() => void (finisher && championFile.load().then(() => setHere(true))), []);
  return here ? <BossEndScene {...props} finisher={finisher} /> : null;
}

function BossEndScene({ end, stand, dungeon, finisher }: { end: BossEnd; stand?: boolean; /** A dungeon fight's: "Back to the dungeon" alone. */ dungeon?: boolean; finisher: boolean }) {
  const [match] = useState(() => {
    const raid = end === "raid";
    // (Ginger, or the boss in the address's `boss` (its id: `&boss=recluse`, an admin's hidden one too), for one boss's sheet: Dec 17.)
    const settings = bossSettings(new URLSearchParams(location.search).get("boss") || "gingerbread", { bossHidden: true, ...(raid ? { lobbySize: 12 } : {}) });
    const players = raid ? 12 : 1;
    // (A Last Stand's card, for the sheet (Dec 13): the start position, his blunder f2f3, the best move e2e4 (the card's own
    // words and chances; the same shape the match sets, match.ts lastStand).)
    const lastStand = stand ? { atMove: 1, move: "f2f3", loss: 2, bar: 1, charges: 0, fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", bestMove: "e2e4", before: 0.62, after: 0.2, reply: "e7e5" } : undefined;
    // (`&all`, `&mid`: a game with every piece taken, or a few, for the review's captured pieces.)
    const q = new URLSearchParams(location.search);
    const game = q.has("all") || q.has("mid") ? midMoves() : OPENING.moves;
    const boss = { ...bossAtEnd(settings, players), raid, board: midBoard([...game]), ...(lastStand ? { lastStand } : {}) };
    const won = end !== "loss";
    // (`&draw` in the address: his page after a draw.)
    const draw = new URLSearchParams(location.search).has("draw");
    const standings = Array.from({ length: players }, (_, i) =>
      standing({ id: i === 0 ? "you" : `p${i}`, name: i === 0 ? youName() : CROWD_NAMES[i % CROWD_NAMES.length]!, placement: raid ? [3, 1, 2][i] ?? i + 1 : 1, isYou: i === 0, isBot: i > 0, rating: raid ? 1700 - i * 60 : 1640, look: i === 0 ? (youLook() ?? undefined) : undefined }),
    );
    const placement = raid ? 3 : 1;
    const m = sceneMatch(
      {
        settings,
        totalPlayers: players,
        placement,
        moves: sampleMoves(game),
        boss,
        // (`&chat` in the address: an online raid's, whose page has the chat too, Dec 22, and why it didn't count, Dec 24.)
        ...(raid && new URLSearchParams(location.search).has("chat") ? { chat: sceneChat(), serverPaced: true, ranked: false } : {}),
        phase: { kind: "results", placement, winner: raid ? CROWD_NAMES[1]! : youName(), youWon: won && !draw, bossResult: draw ? "draw" : won ? "crowd" : "boss" },
      },
      standings,
    );
    sceneGame(m, sampleXp(won));
    if (finisher) foughtHere(m);
    return m;
  });
  return <ResultsScreen match={match} placement={(match.phase as { placement: number }).placement} winner={(match.phase as { winner: string }).winner} onAgain={dungeon ? undefined : noop} onHome={noop} homeTo={dungeon ? "dungeon" : undefined} />;
}

/** The floor's bosses the address asks for (`&boss=tiger,bramble`, the first in front), or `usual`. */
const bossesAsked = (usual: readonly string[]): readonly string[] => new URLSearchParams(location.search).get("boss")?.split(",") ?? usual;
/** A Battle Tower floor won (or lost: `won`, `&lost` in the address), against `ids` (the first in front): the floor's play as the tower keeps it, its result the
 *  server's (no request: `settle` answers at once). `out`: the climb's last life spent on floor 22 (Dec 20: its summary), a new best
 *  with `newBest`. */
function TowerScene({ ids = bossesAsked(["clown"]), won = !new URLSearchParams(location.search).has("lost"), out = false, newBest = false }: { ids?: readonly string[]; won?: boolean; out?: boolean; newBest?: boolean }) {
  const [match] = useState(() => {
    const n = out ? 22 : 4;
    const settings = bossSettings(ids[0]!, { towerFloor: n, ...(ids.length > 1 ? { bossIds: ids } : {}), ...(new URLSearchParams(location.search).has("boss") ? { bossHidden: true } : {}) });
    const boss = bossAtEnd(settings, 1);
    // (A long climb's floors won: the summary's portraits, the last 9 and the rest counted.)
    const long = ["gingerbread", "grex", "clown", "hollow", "bigboy", "sawyer", "pig", "alfil", "hopper", "smudgy", "moo", "gardener", "tiger", "folio"];
    const floor = {
      floor: n,
      bosses: [...ids],
      beaten: out ? Array.from({ length: 19 }, (_, i) => (i % 3 === 1 ? [long[i % long.length]!, long[(i + 5) % long.length]!] : [long[i % long.length]!])) : [["gingerbread"], ["grex"], ["gingerbread", "clown"]],
      lives: out ? 0 : 2,
      best: out ? 18 : 3,
      settle: async () =>
        out
          ? { outcome: "lost", floor: n, status: "out", run: null, best: newBest ? 19 : 18, squad: false, lives: 0, lost: [9, 15, 22] }
          : { outcome: won ? "won" : "lost", floor: 4, status: "open", run: null, best: won ? 4 : 3, squad: false, lives: won ? 2 : 1, lost: [] },
    } as unknown as FloorPlay;
    const standings = [standing({ id: "you", name: youName(), placement: 1, isYou: true, look: youLook() ?? undefined })];
    const m = sceneMatch(
      { settings, totalPlayers: 1, moves: sampleMoves(), boss, tower: floor, phase: { kind: "results", placement: 1, winner: youName(), youWon: won, bossResult: won ? "crowd" : "boss" } },
      standings,
    );
    sceneGame(m, sampleXp(won));
    return m;
  });
  return <ResultsScreen match={match} placement={1} winner={youName()} onAgain={noop} onHome={noop} />;
}

/** As long as a chat message gets (GLOBAL_CHAT.maxChars: 80). */
const LONG_LINE = "Good luck everyone, and please someone keep an eye on the queen on Wrangler's g7";

/** A party of three's floor won, run by the server (Dec 24): its chat (the longest message, then a short one) under the way back.
 *  `&left`: you resigned it instead, the party still on it. */
function TowerPartyScene() {
  const left = new URLSearchParams(location.search).has("left");
  const [match] = useState(() => {
    const settings = bossSettings("pig", { towerFloor: 2, lobbySize: 4 });
    const names = [youName(), "Maximilian Wolfe", "Bartholomew King"];
    const standings = names.map((name, i) => standing({ id: i ? `p${i}` : "you", name, placement: i + 1, isYou: !i, rating: 1700 - i * 60, look: i ? undefined : (youLook() ?? undefined) }));
    const chat = sceneChat();
    chat.onLog(
      [
        // (`&lines=8`: that many, for a feed with more than it shows.)
        ...Array.from({ length: Number(new URLSearchParams(location.search).get("lines") ?? 2) - 1 }, (_, i) => ({ n: i + 1, from: "p2", say: "" as const, text: LONG_LINE, to: "all" as const, team: null, at: 0 })),
        { n: 99, from: "you", say: "", text: "Will do", to: "all", team: null, at: 0 },
      ],
      [],
    );
    const m = sceneMatch(
      {
        settings,
        totalPlayers: 3,
        moves: sampleMoves(),
        boss: { ...bossAtEnd(settings, 3), raid: true },
        serverPaced: true,
        ranked: false,
        towerParty: { floor: 2, bosses: ["pig"], beaten: [["gingerbread"]], lives: 2, mine: "party" },
        chat,
        phase: left
          ? { kind: "results", placement: 1, winner: "", youWon: false, left: { how: "resigned", bot: false } }
          : { kind: "results", placement: 1, winner: youName(), youWon: true, bossResult: "crowd" },
      },
      standings,
    );
    sceneGame(m, sampleXp(!left));
    return m;
  });
  return <ResultsScreen match={match} placement={1} winner={youName()} onAgain={noop} onHome={noop} />;
}

/** A 50 v 50's end (the podium): your team won, you 7th of 100; ranked (your rank's change) or not. */
/** `unscored`: no device could score some of its moves, so it pays as a solo game (Results' UNSCORED_LINE; the review of #1508). */
/** `left`: you resigned, or were removed for being away, before the end: last of 100, a bot in your seat, no podium. `out`: you were cut
 *  at move 26, 23rd, and skipped to your result (a game on your device). */
function CrowdScene({ ranked, limited, unscored, left }: { ranked: boolean; limited?: boolean; unscored?: boolean; left?: "resigned" | "afk" | "out" }) {
  const [match] = useState(() => {
    const settings = { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS } as Settings;
    const total = 100;
    const standings = Array.from({ length: total }, (_, i) => {
      const place = i === 0 ? 7 : i < 7 ? i : i + 1;
      return standing({
        id: i === 0 ? "you" : `p${i}`,
        // (3rd is one of the game's longest bot names, or the address's `&third=`, so a name the podium can't hold shows in the sheet, Dec 17.)
        name: i === 0 ? youName() : i === 3 ? (new URLSearchParams(location.search).get("third") ?? "King's Indian Kip") : `${CROWD_NAMES[i % CROWD_NAMES.length]}${i > 11 ? i : ""}`,
        placement: place,
        isYou: i === 0,
        isBot: i > 0 && !ranked ? true : i > 60,
        team: i % 2 === 0 ? "w" : "b",
        perMove: 0.2 + place * 0.03,
        outAtMove: place > 40 ? 10 + (place % 20) : null,
        look: i === 0 ? (youLook() ?? undefined) : undefined,
      });
    });
    const m = sceneMatch(
      {
        settings,
        totalPlayers: total,
        placement: 7,
        serverPaced: left !== "out",
        // (`ranked`: the older rating's flag, left off: a 50 v 50's page goes by the rank's own rule. Dec 30.)
        ranked: false,
        modeRanked: ranked,
        ...(unscored ? { unvouched: true, unscored: true } : {}),
        moves: sampleMoves(),
        slots: () => [{ fen: fenAfter(UCI) } as never],
        phase: left === "out"
          ? { kind: "results", placement: 23, winner: "", youWon: false, left: { how: left, outAt: 26 } }
          : left
          ? { kind: "results", placement: 100, winner: "", youWon: false, left: { how: left, bot: true, ...(left === "afk" ? { misses: 4 } : {}) } }
          : { kind: "results", placement: 7, winner: "Knightowl", youWon: true, gameWinner: "w", podium: { winner: "p1", best: "p2" } },
      },
      standings,
    );
    const rp = limited ? Number(new URLSearchParams(location.search).get("rp") ?? 4) : 18;
    const rank: ShownModeRank | null = ranked ? { mode: "50v50" as ShownModeRank["mode"], counted: true, rp, rank: goldRank(rp), ...(limited ? { limited: true as const } : {}) } : null;
    // (`&none=few`, a reason with no XP: its line in the box, for the sheets.)
    const none = new URLSearchParams(location.search).get("none");
    sceneGame(m, isXpNone(none) ? { ...xpGrant(1240, [], none), coins: { play: 0, bonus: 0, parts: [], step: null, today: { play: 96, bonus: 30 }, none } } : sampleXp(true), rank);
    return m;
  });
  return <ResultsScreen match={match} placement={left === "out" ? 23 : left ? 100 : 7} winner="Knightowl" onAgain={noop} onHome={noop} />;
}

/** The queue's place in home (Home.tsx, `queueing`): a phone's is the whole screen; a computer's has your card's column beside it. */
function QueueFrame({ children }: { children: ComponentChildren }) {
  const computer = useMedia("(min-width: 1024px)");
  return (
    <FrontFrame page="queue" nav={computer ? NO_NAV : undefined}>
      <div class="fd-home queueing">
        <div class="fd-home-main">
          {computer && <div class="fd-wait-side" />}
          {children}
        </div>
      </div>
    </FrontFrame>
  );
}

/** The queue: 37 people and you in, bots in 40 seconds. `&filled`: bots in the empty seats, a match that isn't ranked (`&filled=ranked`: one that is). */
function QueueScene() {
  const filled = new URLSearchParams(location.search).get("filled");
  const [q] = useState((): QueueView => ({
    settings: { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS } as Settings,
    myId: "you",
    players: Array.from({ length: filled === null ? 38 : 100 }, (_, i) => ({ id: i ? `p${i}` : "you", name: i ? `${CROWD_NAMES[i % CROWD_NAMES.length]}${i}` : youName(), isBot: i >= 38, connected: true })),
    looks: new Map(),
    fillAt: Date.now() + 40_000,
    filledAt: filled === null ? null : Date.now(),
    modeRanked: filled === "ranked",
    queueType: "default",
  }));
  return <QueueScreen match={q} onCancel={noop} onAway={noop} chat={false} />;
}

/** A 50 v 50 party before its search: you lead, a friend's in and one's invited; its client never connects. */
function CrowdPartyScene() {
  const [client] = useState(() => {
    const c = new PartyClient("SCENE", noop, "crowd");
    c.memberId = "you";
    c.live = true;
    c.party = {
      code: "SCENE",
      kind: "crowd",
      leaderId: "you",
      members: [{ id: "you", name: youName(), connected: true }, { id: "f1", name: "Knightowl", connected: true }],
      max: 4,
      state: "open",
      invited: [{ uid: "f2", name: "Pawnstorm", expiresAt: Date.now() + 60_000 }],
    };
    return c;
  });
  return <CrowdPartyScreen client={client} onLeave={noop} />;
}

/** The opening vote, 12 pawns in their zones and 20 seconds left. */
function CrowdVoteScene() {
  const [{ match, vote }] = useState(() => {
    const now = Date.now();
    const standings = Array.from({ length: 100 }, (_, i) => standing({ id: i ? `p${i}` : "you", name: i ? `${CROWD_NAMES[i % CROWD_NAMES.length]}${i}` : youName(), placement: i + 1, isYou: i === 0, isBot: i > 60, team: i % 2 ? "b" : "w" }));
    const vote = { key: "v0", index: 0, count: 3, startsAt: now - 10_000, until: now + 20_000, votes: Array.from({ length: 12 }, (_, i) => ({ playerId: `p${i + 1}`, option: i % 2, at: now - 9_000, side: i % 2 ? ("w" as const) : ("b" as const) })), result: null };
    return { match: sceneMatch({ settings: { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS } as Settings, totalPlayers: 100, phase: { kind: "vote", vote } as GameView["phase"] }, standings), vote };
  });
  return <VoteScreen match={match} vote={vote} frame={match} chime={false} firstHint={false} />;
}

// ---------------- A game under way: 50 v 50 and boss fights ----------------

/** A match's screen as the app frames it: a computer's side menu, the scoreboard's column (Boss alone's empty one), the screen. */
const InMatch = ({ match, children }: { match: GameView; children: ComponentChildren }) => (
  <GameFrame nav={NO_NAV}>
    <div class="arena">
      {match.boss && aloneFrame(match) ? (
        <div class="tower-space" aria-hidden="true" />
      ) : (
        <aside class={`tower-side${isCrowdFifty(match) ? " of-fifty" : ""}`}>
          <SideTower match={match} />
        </aside>
      )}
      {children}
      <BoardFoot />
    </div>
  </GameFrame>
);

/** The game's moves so far, White to move: 13 each, every piece taken (`&all`), or none yet (`&none`). */
const midMoves = (): string[] => {
  const q = new URLSearchParams(location.search);
  return q.has("all") ? [...ALL_UCI, "e8d7"] : q.has("none") ? MID_UCI.slice(0, 4) : [...MID_UCI];
};
const midBoard = (history: string[]): BoardView => ({ id: 0, fen: fenAfter(history), lastMove: history.at(-1) ?? null, openingName: "Ruy Lopez", generation: 0, ply: history.length, recent: [], recentFrom: fenAfter(history), history });

/** (The board has been seen: its moves aren't replayed.) */
const midSeen = (): Partial<GameView> => ({ seen: new Map([["0:0", 999]]) });

/** A 50 v 50 on White's move: yours (`&team=b`: Black's, so theirs and you watch), 26 moves in, with its clocks and chat. */
function CrowdPlayScene() {
  const [{ match, board, startsAt }] = useState(() => {
    const yours = new URLSearchParams(location.search).get("team") === "b" ? "b" : "w";
    const standings = Array.from({ length: 100 }, (_, i) =>
      standing({ id: i ? `p${i}` : "you", name: i ? `${CROWD_NAMES[i % CROWD_NAMES.length]}${i}` : youName(), placement: i + 1, points: -i / 10, bankMs: 548_000, isYou: i === 0, isBot: i > 60, powerUps: 2, team: i % 2 === (yours === "w" ? 0 : 1) ? "w" : "b" }),
    );
    const board = midBoard(midMoves());
    const phase = { kind: yours === "w" ? "play" : "watching", board, startsAt: 0, deadline: 0 } as unknown as GameView["phase"];
    return { match: sceneMatch({ settings: { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS } as Settings, totalPlayers: 100, serverPaced: true, chat: sceneChat(), phase, ...midSeen() }, standings), board, startsAt: Date.now() };
  });
  const clock = { startsAt, deadline: startsAt + 90_000 };
  return <InMatch match={match}>{match.phase.kind === "play" ? <PlayScreen match={match} board={board} {...clock} allowedMs={90_000} extras={2} coach={false} /> : <WatchScreen match={match} board={board} {...clock} />}</InMatch>;
}

/** A boss fight on your move, alone, in a raid of 20 or on a Battle Tower floor with three friends (`&boss=`: whose; `&his`: his turn, thinking). */
function BossPlayScene({ kind }: { kind: "alone" | "raid" | "four" }) {
  const [{ match, his }] = useState(() => {
    const ids = bossesAsked(["gingerbread"]);
    const players = { alone: 1, raid: 20, four: 4 }[kind];
    const settings = bossSettings(ids[0]!, { ...(ids.length > 1 ? { bossIds: ids } : {}), ...(kind === "four" ? { towerFloor: 4 } : {}), lobbySize: players, bossHidden: true });
    const names = ["Hedgehog Hope", "Little Lance", "Captain Capablanca"];
    const standings = Array.from({ length: players }, (_, i) =>
      standing({ id: i ? `p${i}` : "you", name: i ? (kind === "four" ? names[i - 1]! : CROWD_NAMES[i % CROWD_NAMES.length]!) : youName(), placement: i + 1, points: [38.91, 24.5, 12.08, 3.4][i] ?? 3 - i / 5, rating: 1720 - i * 30, isYou: i === 0, isBot: i > 0 && kind !== "four", look: i ? FRIEND_LOOKS[i % 4] : (youLook() ?? undefined) }),
    );
    const seen = bossAtEnd(settings, players);
    const boss = { ...seen, raid: kind !== "alone", crowdSide: "w" as const, board: midBoard(midMoves()) };
    const four = kind === "four" ? { towerParty: { floor: 4, bosses: ids, beaten: [["gingerbread"]], lives: 2, mine: "party" as const }, party: { seats: Object.fromEntries(standings.map((s, i) => [s.id, i])), leader: "you" }, myId: "you", chat: sceneChat(), serverPaced: true } : {};
    const his = new URLSearchParams(location.search).has("his");
    const phase = (his ? { kind: "boss", boss } : { kind: "play", board: boss.board, startsAt: 0, deadline: 0 }) as unknown as GameView["phase"];
    return { match: sceneMatch({ settings, totalPlayers: players, boss, phase, ...four, ...midSeen() }, standings), his };
  });
  // (Its clock stands at 0:42.)
  const at = Date.now();
  return (
    <InMatch match={match}>
      {his ? <BossScreen match={match} boss={match.boss!} until={at + DAY_MS} thinking /> : <PlayScreen match={match} board={match.boss!.board} deadline={at + DAY_MS + 42_000} allowedMs={60_000} still={{ at, until: at + DAY_MS }} />}
    </InMatch>
  );
}
const DAY_MS = 86_400_000;

/** Two boards, both on your move, their minions beside them (`&boss=`: whose), 13 moves in on both. */
function TwoBoardsScene() {
  const [tb] = useState(() => {
    const ids = bossesAsked(["little-snowman", "little-reindeer"]);
    const views = ids.map((id) => {
      const settings = bossSettings(id, { lobbySize: 1 });
      const boss = { ...bossAtEnd(settings, 1), raid: false, crowdSide: "w" as const, board: midBoard(midMoves()) };
      return sceneMatch({ settings, totalPlayers: 1, boss, phase: { kind: "play", board: boss.board, startsAt: 0, deadline: 0 } as unknown as GameView["phase"], ...midSeen() }, [standing({ id: "you", name: youName(), placement: 1, isYou: true, look: youLook() ?? undefined })]);
    });
    const at = Date.now();
    const clock = { startsAt: at, deadline: at + 754_000 };
    return {
      ...{ round: 0, boards: views.map((view) => ({ view })), outcomes: [null, null], pick: null, challenges: null, options: {}, over: false, result: null, last: 0, winArmed: false, soloGame: {}, kingCharges: 3, bankSeconds: 600, incrementSeconds: 10 },
      ...{ subscribe: () => noop, waiting: () => true, kingReady: () => true, canTakeKing: () => false, clockRun: () => clock, bankLeft: () => clock.deadline - Date.now(), callKing: noop, cancelPick: noop, pickBoard: noop, winAll: noop },
    } as unknown as TwoBoardMatch;
  });
  const draw = (match: GameView) => <PlayScreen match={match} board={match.boss!.board} deadline={tb.clockRun()!.deadline} allowedMs={60_000} />;
  return (
    <GameFrame nav={NO_NAV}>
      <TwoBoardsScreen tb={tb} draw={draw} exit={() => null} onLeave={noop} />
    </GameFrame>
  );
}

/** The Hidden Boss's phase 2: your board on your move, three teammates' boards, one heart gone on yours. */
function HiddenFourScene() {
  const [match] = useState(() => {
    const settings = bossSettings("recluse", { bossHidden: true, lobbySize: 1 });
    const START_BASE = [{ ply: 0, fen: START }];
    const at = Date.now();
    setSuitAt(1);
    // (&long: names of 16 letters, the longest there are.)
    const names = new URLSearchParams(location.search).has("long") ? ["You", "Opposition Ollie", "Grandmastermind1", "Fianchetto Fiona"] : ["You", "Outpost Ollie", "Fianchetto Fay", "Passer Penny"];
    const boards = names.map((name, id) => {
      const history = id ? MID_UCI.slice(0, 8 + 4 * id) : midMoves();
      return { id, you: id === 0, name, number: 518, fen: fenAfter(history), lastMove: history.at(-1)!, history, bases: START_BASE, bankMs: 582_000 + 2000 * id, turnAt: at, toMove: "crowd", result: null, hearts: id % 2 ? 8 : 7, slashAt: null };
    });
    const boss = { ...bossAtEnd(settings, 1), raid: false, crowdSide: "w" as const, board: midBoard(midMoves()) };
    const simul = { from: START, boards, playing: true, won: 0, lost: 0, drawn: 0, of: 4, decided: false, beaten: false };
    return sceneMatch({ settings, totalPlayers: 1, boss, simul, bossNote: t("boss.wonOf", { n: 0, of: 4 }), phase: { kind: "simul", at: 0 }, ...midSeen() } as unknown as Parameters<typeof sceneMatch>[0], [standing({ id: "you", name: youName(), placement: 1, isYou: true, look: youLook() ?? undefined })]);
  });
  return (
    <InMatch match={match}>
      <SimulScreen match={match} />
    </InMatch>
  );
}

/** Four friends' looks: a tall hat, a wide weapon, an outfit and a ride. */
const FRIEND_LOOKS: ItemLook[] = [["head:rabbit-top-hat", "weapon:gift-tube"], ["head:antlers", "weapon:tommy-gun"], ["outfit:banana-suit", "weapon:carrot-sword"], ["head:wizard-hat", "ride:rocket"]].map(
  (worn) => Object.fromEntries(worn.map((w) => w.split(":")).map(([slot, def]) => [slot, { def, color: "red", blemish: 0, seed: 1 }])) as ItemLook,
);

/** The first cut, 32 out: you came with a party of five, and one of your friends is among them. */
function CrowdCutScene() {
  const [{ match, standings }] = useState(() => {
    // (Seats go by id: you and your friends side by side, as a party's are.)
    const friend = (i: number) => i >= 2 && i <= 8 && i % 2 === 0;
    const standings = Array.from({ length: 100 }, (_, i) =>
      standing({ id: `p${String(i).padStart(2, "0")}`, name: i ? `${CROWD_NAMES[i % CROWD_NAMES.length]}${i}` : youName(), placement: i + 1, points: -i / 10, isYou: i === 0, isBot: i > 60, team: i % 2 ? "b" : "w", ...(friend(i) ? { uid: `f${i}`, look: FRIEND_LOOKS[i / 2 - 1] } : {}), ...(i === 0 && youLook() ? { look: youLook()! } : {}) }),
    );
    const match = sceneMatch({ settings: { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS } as Settings, totalPlayers: 100, serverPaced: true, phase: { kind: "stageBreak" } as GameView["phase"] }, standings);
    return { match, standings };
  });
  return <CrowdCut match={match} stage={0} standings={standings} knockedOut={standings.filter((_, i) => i === 6 || i >= 69)} youOut={false} nextBoards={[]} mates={new Set(["f2", "f4", "f6", "f8"])} />;
}

// ---------------- Squads ----------------

/** A Squads lobby at `phase`: eight squads of four, yours the first; the client never connects. */
function squadsLobby(phase: "results" | "bracket"): SquadsClient {
  const c = new SquadsClient("SCENE");
  const names = [youName(), ...CROWD_NAMES, "Pinner", "Skewer", "Outpost", "Endgame", "Opposition", "Battery", "Overload", "Tactician", "Swindler", "Kibitzer", "Patzer", "Blitzer", "Bullet", "Classical", "Rapid", "Armageddon", "Underpromo", "Kingwalk", "Sacker"];
  const players = names.slice(0, 32).map((name, i) => ({ id: i === 0 ? "you" : `p${i}`, name, isBot: i >= 20, connected: true, partyId: null, botPlays: false, misses: 0, ...(i === 0 && youLook() ? { look: youLook()! } : {}) }));
  const places = [2, 1, 3, 3, 5, 5, 5, 5] as const;
  const squads = places.map((placement, id) => ({ id, seats: players.slice(id * 4, id * 4 + 4).map((p) => p.id), placement }));
  const m = (key: string, round: 0 | 1 | 2, index: number, format: "relay" | "pairs" | "final", a: number, b: number, winner: number) => ({ key, round, index, format, squads: [a, b] as [number, number], winner, state: "over" as const });
  c.myId = "you";
  c.lobby = {
    code: "SCENE",
    phase,
    players,
    seats: 32,
    fillAt: null,
    filledAt: null,
    squads,
    bracket: [m("r0-0", 0, 0, "relay", 0, 4, 0), m("r0-1", 0, 1, "relay", 1, 5, 1), m("r0-2", 0, 2, "relay", 2, 6, 2), m("r0-3", 0, 3, "relay", 3, 7, 3), m("r1-0", 1, 0, "pairs", 0, 2, 0), m("r1-1", 1, 1, "pairs", 1, 3, 1), m("r2-0", 2, 0, "final", 0, 1, 1)],
    rules: null,
    clocks: [],
    wallets: [],
  } as unknown as SquadsClient["lobby"];
  return c;
}

/** Squads' results, yours 2nd. `out`: the bracket still on, your squad knocked out in round 1 (its card over the screen). */
function SquadsScene({ out = false }: { out?: boolean }) {
  const [client] = useState(() => {
    const c = squadsLobby(out ? "bracket" : "results");
    c.placed = out ? { squadId: 0, placement: 5, coins: 15, crates: 0, recorded: true } : { squadId: 0, placement: 2, coins: 40, crates: 1, recorded: true };
    // (`&reloaded`: reloaded on the results.)
    c.backAtEnd = new URLSearchParams(location.search).has("reloaded");
    sceneGame(c.placed, sampleXp(true), { mode: "squads" as ShownModeRank["mode"], counted: true, rp: 12, rank: goldRank(12) });
    return c;
  });
  return <SquadsFrame client={client} />;
}
const SquadsFrame = ({ client }: { client: SquadsClient }) => (
  <GameFrame nav={NO_NAV}>
    <SquadsScreen client={client} actions={{ onHome: noop, onResign: noop, onAgain: noop, party: false }} />
  </GameFrame>
);

/** A Squads round under way, your move on your board, 13 moves in: Relay (four matches of three boards), Pairs (two of two) or the final. */
function SquadsPlayScene({ format }: { format: "relay" | "pairs" | "final" }) {
  const [client] = useState(() => {
    const c = squadsLobby("bracket");
    const lobby = c.lobby!;
    const round = { relay: 0, pairs: 1, final: 2 }[format] as 0 | 1 | 2;
    const at = Date.now();
    lobby.bracket = lobby.bracket.filter((b) => b.round === round).map((b) => ({ ...b, winner: null, state: "live" })) as unknown as typeof lobby.bracket;
    const on = lobby.bracket.flatMap((b) => b.squads);
    lobby.squads = lobby.squads.map((sq) => (on.includes(sq.id) ? { ...sq, placement: null } : sq)) as typeof lobby.squads;
    lobby.clocks = lobby.squads.map(({ id }) => ({ squadId: id, bankMs: 583_000 - 7000 * id, suddenDeath: false, key: null, since: null }));
    c.clocks = lobby.clocks;
    for (const { key, index, squads: ids } of lobby.bracket) {
      const mine = ids[0] === 0;
      const seats = ids.map((id) => lobby.squads[id!]!.seats);
      const boards = Array.from({ length: { relay: 3, pairs: 2, final: 1 }[format] }, (_, id) => {
        const moves = mine ? midMoves() : MID_UCI.slice(0, 6 + 4 * id);
        return { id, startFen: START, openingId: null, fen: fenAfter(moves), moves, ply: moves.length, lastMove: moves.at(-1)!, white: 0, result: null };
      });
      const players = { relay: 1, pairs: 2, final: 4 }[format];
      // (A Relay's first seat is on the last board.)
      const from = (b: number) => (format === "relay" ? 2 - b : b * players);
      const duties = boards.map((b) => ({ board: b.id, side: 0, role: format === "relay" ? "move" : format === "pairs" ? "pick" : "vote", players: seats[0]!.slice(from(b.id), from(b.id) + players), deadline: at + DAY_MS }));
      const current = { seq: 0, turn: 0, half: "w", startedAt: at, duties, scouts: [], forced: [], chips: [] };
      c.matches.set(key, {
        ...{ key, round, index, format, armageddon: false, sides: ids.map((squadId, i) => ({ squadId, seats: seats[i] })), boards, turn: 0, half: "w", banks: [583_000 - 7000 * ids[0]!, 583_000 - 7000 * ids[1]!] },
        ...{ delayMs: 20_000, incrementMs: 2000, capMs: DAY_MS, tokens: format === "pairs" ? [5, 5] : null, blockBanks: [0, 0], blocks: [], tokenLog: [], mode: "classic", kit: null, stockfish: [0, 0], shields: [0, 0], chips: [0, 0], assists: [], coins: [0, 0] },
        ...{ state: "half", startsAt: null, current, result: null, visible: {}, locked: [], lockedAt: {}, choiceAt: {}, placed: [], blockAt: {}, last: null, assisting: [] },
      } as unknown as LocalMatch);
    }
    return c;
  });
  return <SquadsFrame client={client} />;
}

/** Rush, in the front door's frame as /rush draws it. */
const RushFrame = ({ children }: { children: ComponentChildren }) => <FrontFrame nav={useMedia("(min-width: 1024px)") ? NO_NAV : undefined}>{children}</FrontFrame>;

/** Each `view` of scenes.ts, by name. */
export const VIEWS: Record<string, () => VNode> = {
  rushLive: () => <RushFrame><BattleScene is="live" /></RushFrame>,
  rushBattle: () => <RushFrame><BattleScene is="battle" /></RushFrame>,
  rushChamp: () => <RushChampScene />,
  rushChampsLive: () => <RushFrame><BattleScene is="live" champs /></RushFrame>,
  rushChampsBattle: () => <RushFrame><BattleScene is="battle" champs /></RushFrame>,
  rushEnd: () => <RushFrame><BattleScene is="end" /></RushFrame>,
  duelVersus: () => <DuelScene step="versus" />,
  duelVoting: () => <DuelScene step="voting" />,
  duelPlay: () => <DuelScene step="play" />,
  duelMid: () => <DuelScene step="mid" />,
  duelSearch: () => <DuelSearchScene step="start" />,
  duelSearchPuzzle: () => <DuelSearchScene step="mid" />,
  duelSearchSolved: () => <DuelSearchScene step="solved" />,
  duelSearchHidden: () => <DuelSearchScene step="hidden" />,
  duelSearchChecks: () => <DuelSearchScene step="checks" />,
  duelSearchChecksAbout: () => <DuelSearchScene step="checks" about />,
  duelCheck: () => <DuelCheckScene kind="back" />,
  duelCheckOpenings: () => <DuelCheckScene kind="open" />,
  duelCheckJump: () => <DuelCheckScene kind="jump" />,
  duelVersusChecks: () => <DuelScene step="versus" checks />,
  autochessPlay: () => <AutoChessPlayScene />,
  duelSearchOffer: () => <DuelSearchScene step="offer" />,
  rushStart: () => <RushPages view="start" />,
  rushPieces: () => <RushPages view="pieces" />,
  rushPacks: () => <RushPages view="packs" />,
  rushChamps: () => <RushFrame><ChampsScene /></RushFrame>,
  rushDeck: () => <RushPages view="deck" />,
  autochessStart: () => <AutoChessStartScene step={{ kind: "choose" }} />,
  autochessSearch: () => <AutoChessStartScene step={{ kind: "searching", waitedMs: 65_000 }} />,
  autochessSearchOffer: () => <AutoChessStartScene step={{ kind: "searching", waitedMs: 5_000 }} offer />,
  autochessWaiting: () => <AutoChessStartScene step={{ kind: "searching", waitedMs: 65_000, with: { words: t("autochess.waitingFor"), name: "QueensideCastler" } }} />,
  autochessDeclined: () => <AutoChessStartScene step={{ kind: "choose", note: t("autochess.unanswered", { name: "QueensideCastler" }) }} />,
  autochessFound: () => <AutoChessStartScene step={{ kind: "found" }} />,
  autochessRefused: () => <AutoChessStartScene step={{ kind: "choose", note: restLine("autochess") }} />,
  duelVote: () => <DuelScene step="vote" />,
  duelCountdown: () => <DuelScene step="countdown" />,
  duelReconnecting: () => <DuelScene step="reconnect" />,
  // Scoresheets in a 1 v 1 (part 3): both strips' pops held, and their pawn's card.
  duelEtchPop: () => <DuelScene step="etch" />,
  duelEtchTap: () => <DuelScene step="etch" tap />,
  duelEtchTapFull: () => <DuelScene step="etchFull" tap />,
  duelEtchPopLive: () => <DuelScene step="etchLive" />,
  duelWin: () => <DuelScene step="win" />,
  duelLoss: () => <DuelScene step="loss" />,
  duelDivisionUp: () => <DuelScene step="win" move={RANK_MOVES.division} />,
  duelTierUp: () => <DuelScene step="win" move={RANK_MOVES.tier} />,
  duelTopUp: () => <DuelScene step="win" move={RANK_MOVES.top} />,
  duelDivisionExact: () => <DuelScene step="win" move={RANK_MOVES.divisionExact} />,
  duelTierExact: () => <DuelScene step="win" move={RANK_MOVES.tierExact} />,
  duelTopIn: () => <DuelScene step="win" move={RANK_MOVES.topIn} />,
  duelTopOut: () => <DuelScene step="loss" move={RANK_MOVES.topOut} />,
  duelDivisionDown: () => <DuelScene step="loss" move={RANK_MOVES.divisionDown} />,
  duelUnranked: () => <DuelScene step="win" move={RANK_MOVES.unranked} />,
  bossWin: () => (
    <GameFrame nav={NO_NAV}>
      <BossScene end="win" />
    </GameFrame>
  ),
  bossLoss: () => (
    <GameFrame nav={NO_NAV}>
      <BossScene end="loss" />
    </GameFrame>
  ),
  dungeonWin: () => (
    <GameFrame nav={NO_NAV}>
      <BossScene end="win" dungeon />
    </GameFrame>
  ),
  bossWinStand: () => (
    <GameFrame nav={NO_NAV}>
      <BossScene end="win" stand />
    </GameFrame>
  ),
  raid: () => (
    <GameFrame nav={NO_NAV}>
      <BossScene end="raid" stand={new URLSearchParams(location.search).has("stand")} />
    </GameFrame>
  ),
  towerFloor: () => (
    <GameFrame nav={NO_NAV}>
      <TowerScene />
    </GameFrame>
  ),
  // (Dec 17: the bosses' end beats reach past their idles; the two that reach farthest, Don Dough's victory in front and Ginger's defeat.)
  towerLossDough: () => (
    <GameFrame nav={NO_NAV}>
      <TowerScene ids={["zebra", "tiger", "timber"]} won={false} />
    </GameFrame>
  ),
  towerWinGinger: () => (
    <GameFrame nav={NO_NAV}>
      <TowerScene ids={["gingerbread"]} />
    </GameFrame>
  ),
  towerParty: () => (
    <GameFrame nav={NO_NAV}>
      <TowerPartyScene />
    </GameFrame>
  ),
  towerClimbOver: () => (
    <GameFrame nav={NO_NAV}>
      <TowerScene ids={["grex", "hollow"]} won={false} out />
    </GameFrame>
  ),
  towerClimbBest: () => (
    <GameFrame nav={NO_NAV}>
      <TowerScene ids={["moo"]} won={false} out newBest />
    </GameFrame>
  ),
  crowdRanked: () => (
    <GameFrame nav={NO_NAV}>
      <CrowdScene ranked />
    </GameFrame>
  ),
  crowdLimited: () => (
    <GameFrame nav={NO_NAV}>
      <CrowdScene ranked limited />
    </GameFrame>
  ),
  crowdUnranked: () => (
    <GameFrame nav={NO_NAV}>
      <CrowdScene ranked={false} />
    </GameFrame>
  ),
  crowdUnscored: () => (
    <GameFrame nav={NO_NAV}>
      <CrowdScene ranked={false} unscored />
    </GameFrame>
  ),
  crowdResigned: () => (
    <GameFrame nav={NO_NAV}>
      <CrowdScene ranked left="resigned" />
    </GameFrame>
  ),
  crowdCutLeft: () => (
    <GameFrame nav={NO_NAV}>
      <CrowdScene ranked={false} left="out" />
    </GameFrame>
  ),
  crowdCut: () => (
    <GameFrame nav={NO_NAV}>
      <CrowdCutScene />
    </GameFrame>
  ),
  crowdAway: () => (
    <GameFrame nav={NO_NAV}>
      <CrowdScene ranked left="afk" />
    </GameFrame>
  ),
  squads: () => <SquadsScene />,
  squadsRelay: () => <SquadsPlayScene format="relay" />,
  squadsPairs: () => <SquadsPlayScene format="pairs" />,
  squadsFinal: () => <SquadsPlayScene format="final" />,
  squadsOut: () => <SquadsScene out />,
  // (For the languages guard, Dec 24: screens no other scene shows.)
  squadsParty: () => (
    <FrontFrame page="home" nav={NO_NAV}>
      <PartySheet party={null} loading={false} onCreate={noop} onJoin={noop} onTest={noop} onSignIn={noop} onClose={noop} />
    </FrontFrame>
  ),
  queue: () => (
    <QueueFrame>
      <QueueScene />
    </QueueFrame>
  ),
  crowdParty: () => (
    <QueueFrame>
      <CrowdPartyScene />
    </QueueFrame>
  ),
  crowdVote: () => <CrowdVoteScene />,
  crowdPlay: () => <CrowdPlayScene />,
  bossPlay: () => <BossPlayScene kind="alone" />,
  raidPlay: () => <BossPlayScene kind="raid" />,
  towerFour: () => <BossPlayScene kind="four" />,
  twoBoards: () => <TwoBoardsScene />,
  hiddenFour: () => <HiddenFourScene />,
  claw: () => <ClawMachine onClose={noop} />,
  // (A guest's trial over, Dec 14: the whole screen, its buttons doing nothing here.)
  trialEnded: () => <TrialEnded onSignUp={() => undefined} onSignIn={() => undefined} />,
  // (Dec 24: the username step of an account made with Google or a code, and the edit sheet before and after the one name change.)
  pickName: () => <PickName />,
  editName: () => <EditSheet user={{ ...SHEET_USER }} onClose={noop} />,
  editNameUsed: () => <EditSheet user={{ ...SHEET_USER, nameUsed: true }} onClose={noop} />,
  // (The loading view, Dec 17: the Weekly Cup's page while it loads, held there; components/PageLoading.tsx.)
  loadingCup: () => (
    <FrontFrame page="events" nav={NO_NAV}>
      <EventLoading onBack={noop} />
    </FrontFrame>
  ),
  trade: () => tradeScene("trade"),
  tradeFinal: () => tradeScene("final"),
  tradeGift: () => tradeScene("gift"),
  tradeWhy: () => tradeScene("why"),
  tradeCheck: () => tradeScene("check"),
  tradeCheckSent: () => tradeScene("check", 0),
  tradeCheckWrong: () => tradeScene("check", 0, { code: "402817", bad: SERVER_LINES.wrongCode }),
  tradeCheckDone: () => tradeScene("checked"),
  // (Your friend request accepted, Dec 18: the toast over home, as a long name shows it; Invite greyed, nothing to invite to here.)
  friendAccepted: () => (
    <FrontFrame page="home" nav={NO_NAV}>
      <AcceptedToast friend={{ id: "scene-friend", name: "Maximilian Okonkwo" }} />
    </FrontFrame>
  ),
  // Scoresheets (Dec 17): the walrus's window, the forge's flow, the item card's plate, the end page's line and popup (scoresheets/scenes.tsx).
  forgeWindow: () => <ForgeWindowScene />,
  forgeWindowGreyed: () => <ForgeWindowScene greyed />,
  forgePick: () => <ForgeFlowScene step="pick" fresh />,
  forgeNone: () => <ForgeFlowScene step="pick" fresh none />,
  forgeReplace: () => <ForgeFlowScene step="replace" fresh />,
  forgeReplaceGrand: () => <ForgeFlowScene step="replace" tier="transcendent" item="f2" />,
  forgeAnvil: () => <ForgeFlowScene step="forging" at={530} />,
  forgeAnvilLive: () => <ForgeFlowScene step="forging" />,
  forgeReveal: () => <ForgeFlowScene step="reveal" />,
  forgeRevealGrand: () => <ForgeFlowScene step="reveal" tier="transcendent" item="f4" />,
  scoresheetCard: () => (
    <FrontFrame page="shop" nav={NO_NAV}>
      <ItemCardScene which="three" />
    </FrontFrame>
  ),
  scoresheetCardFour: () => (
    <FrontFrame page="shop" nav={NO_NAV}>
      <ItemCardScene which="four" />
    </FrontFrame>
  ),
  scoresheetEnd: () => (setScoresheetsScene({ moved: END_MOVED, open: false }), <DuelScene step="win" />),
  scoresheetEndRound: () => (setScoresheetsScene({ moved: END_ROUND, open: false }), <DuelScene step="win" />),
  scoresheetEndOpen: () => (setScoresheetsScene({ moved: END_MOVED, open: true }), <DuelScene step="win" />),
  // (The Item Forger quest, Dec 17, part 4: the quests card, its finish pop-up over home, the Forge Crate's reveal.)
  quests: () => (
    <FrontFrame page="home" nav={NO_NAV}>
      <ForgerQuestScene plain />
    </FrontFrame>
  ),
  forgerQuest: () => (
    <FrontFrame page="home" nav={NO_NAV}>
      <ForgerQuestScene />
    </FrontFrame>
  ),
  forgerDone: () => (
    <FrontFrame page="home" nav={NO_NAV}>
      <ForgerDoneScene />
    </FrontFrame>
  ),
  forgeCrateReveal: () => (
    <FrontFrame page="shop" nav={NO_NAV}>
      <ForgeCrateRevealScene />
    </FrontFrame>
  ),
  bonusOpening: () => (
    <FrontFrame page="shop" nav={NO_NAV}>
      <BonusOpeningScene />
    </FrontFrame>
  ),
  freeCrate: () => <FreeCrateScene />,
  welcomeChest: () => (
    <ChestFrame>
      <ChestPage onBack={noop} onOpen={noop} scene />
    </ChestFrame>
  ),
  welcomeChestReveal: () => (
    <ChestFrame>
      <ChestOpening onDone={noop} scene={SCENE_CHEST} still />
    </ChestFrame>
  ),
  welcomeChestOpening: () => (
    <ChestFrame>
      <ChestOpening onDone={noop} scene={SCENE_CHEST} />
    </ChestFrame>
  ),
  // (The bundle bought, Dec 21: its drop plays as it opens. `&crates=mythic,winter-1,spring-1` for others than 2 Spring and a Winter;
  // `&crates=ask` its pop-up asking, before the buy, the same size.)
  bundleBought: () => {
    const crates = new URLSearchParams(location.search).get("crates");
    return (
      <FrontFrame page="shop" nav={NO_NAV}>
        <BuyPop offer="bundle" onClose={() => undefined} onCrates={() => undefined} scene={crates === "ask" ? undefined : { crates: crates?.split(",") ?? ["spring-1", "winter-1", "spring-1"], keys: 3 }} />
      </FrontFrame>
    );
  },
  // (`&champion-open=ninja:opal`: which champion and color.)
  championOpen: () => <ChampionOpenScene />,
  championOpenPawn: () => <ChampionOpenScene still={OPEN_STILLS.pawn} />,
  championOpenLift: () => <ChampionOpenScene still={OPEN_STILLS.lift} />,
  championOpenEnd: () => <ChampionOpenScene still={OPEN_STILLS.end} />,
};

/** Friend trades' page (Dec 16) with a made-up trade with "Maya": your locker of nine, one copy still waiting after a coin purchase. */
const TRADE_DAY = Date.UTC(2026, 11, 30, 12);
const tradeItem = (id: string, def: string, color: string, blemish: number, seed: number, color2?: string): ItemInstance => ({ id, def, color, blemish, seed, ...(color2 ? { color2 } : {}) });
const TRADE_MINE: ItemInstance[] = [
  tradeItem("s1", "fire-ice-crown", "pearl", 38, 11),
  tradeItem("s2", "candy-cane", "cobalt", 17, 12),
  tradeItem("s3", "snowman", "midnight", 59, 13),
  tradeItem("s4", "present", "opal", 24, 14, "yellow"),
  tradeItem("s5", "ski-goggles", "oceanic", 52, 15, "sage"),
  tradeItem("s6", "santa-hat", "red", 10, 16),
  tradeItem("s7", "antlers", "sage", 31, 17),
  tradeItem("s8", "scarf", "yellow", 45, 18),
  tradeItem("s9", "party-hat", "emerald", 66, 19),
];
function tradeScene(kind: "trade" | "final" | "gift" | "why" | "check" | "checked", sent?: number, scene?: TradeCheckProps["scene"]) {
  const give = [TRADE_MINE[1]!, TRADE_MINE[5]!];
  const trade: TradeView = {
    id: "0123456789abcdef01234567",
    with: { id: "maya", name: "Maya", icon: "" },
    status: "open",
    version: 4,
    give,
    get: kind === "gift" ? [] : [tradeItem("m1", "gift-tube", "red", 15, 31)],
    ready: { me: kind === "final", them: kind !== "gift" && kind !== "why" },
    ...(kind === "why" ? { needsEmail: true as const } : {}),
    confirmed: { me: false, them: kind === "final" },
    final: kind === "final",
    started: true,
    endsAt: TRADE_DAY,
  };
  return (
    <FrontFrame page="shop" nav={NO_NAV}>
      <TradePage
        trade={trade}
        holds={{ s4: TRADE_DAY }}
        whys={{ s4: "bought" }}
        mine={TRADE_MINE}
        hold={null}
        paused={false}
        busy={false}
        check={kind === "check" && <TradeCheckCard check={{ n: TRADES.checkEvery, full: true, sent }} send={() => Promise.resolve({ long: false, kept: null })} confirm={() => Promise.resolve()} scene={scene} />}
        note={kind === "why" ? heldWhy("s4", { s4: TRADE_DAY }, { s4: "bought" }) : kind === "checked" ? t("trades.checkDone") : null}
        cancelAsked={false}
        onToggle={noop}
        onReady={noop}
        onCancel={noop}
        onConfirm={noop}
        onBack={noop}
      />
    </FrontFrame>
  );
}

/** A scene's screen (main.tsx), in the page's `#app`. */
export function SceneRoot({ view }: { view: string }) {
  const draw = VIEWS[view];
  return draw ? draw() : <p class="muted">No scene called {view}.</p>;
}
