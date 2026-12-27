/**
 * The token maze: the dungeon's movement (Eric, Dec 18: "I'm deciding that this mode is going to be the default mode"). One component the
 * dungeon's screen uses, `TokenMaze` (its API: docs/areas/dungeon-tokens.md). The maze on the town's 3D engine, the camera locked close,
 * a tray of round piece tokens and your extra lives in the corner, the minimap with its fog of war. Tap a token and the tiles that piece
 * can reach glow; tap a glowing tile and your pawn walks there (four ways only), the token used. A minion who sees you ends the walk on
 * the first tile of its sight line, walks up, and `onFight` asks for the match; its result comes back in as `result`.
 *
 * Since Dec 26 you run through it unless asked otherwise (settings `HOLIDAY_DUNGEON.walk`; `Place.run`): a tap on a tile, the arrow keys or
 * the on-screen arrows, on Chess Town's own walker, path finding, keys and arrows. No pieces, no presents, no lives.
 *
 * Admins reach it at /dungeon-tokens (`DungeonTokensScreen`, App.tsx) until the dungeon opens.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "preact/hooks";
import { createPortal } from "preact/compat";
import { DUNGEON_TOKENS, SNOWMAN_WALL, tokenBossName, type ChampionCopy } from "@chessroyale/core";
import { OnTop } from "../back-steps.ts";
import { Fit } from "../components/Fit.tsx";
import { t, type Key } from "../i18n/index.ts";
import { listed } from "../i18n/list.ts";
import { roomMusic, roomMusicHold } from "../music.ts";
import { dungeonWalk, testParams } from "../test-switches.ts";
import { HOLIDAY_MAZE } from "./maze.ts";
import { MAP_SPAN, Minimap } from "./minimap.ts";
import { PIECES, type Board, bossIn, byWall, groupOf, lastOpen, open as passable, placeOf, reachable, runGoal, runWay, seenBy, stormOf, stormSpan, same, sightOf, veilAt, walkUps, type MazeData, type Minion, type PickupPiece, type Piece, type Place, type Tile } from "./rules.ts";
import { boardOf, bossOf, breakWall, callOff, endWalk, themeOf, canSpend, isWaiting, land, loadRun, newRun, runFrom, saveRun, settle, startMove, usable, wallAs, type Prize, type Run, type Token, type Walk } from "./state.ts";
import { dungeonSave, playerId, yours } from "./server-save.ts";
import { keepFightResult } from "./kept-result.ts";
import { BigMap } from "./BigMap.tsx";
import { SnowmanWon } from "../dungeon/holiday/SnowmanWon.tsx";
import { UnlockNotice } from "../components/UnlockNotice.tsx";
import { RIGHT_SLOT_TOOLS } from "../components/FrontMenu.tsx";
import { Confirm } from "../components/MatchMenu.tsx";
import { PageLoading } from "../components/PageLoading.tsx";
import { DungeonTools } from "../town/TownChatTools.tsx";
import { keyWalk, listenKeys } from "../town/arrows.ts";
import { TOWN_FEEL } from "../town/feel.ts";
import { WalkPad } from "../town/WalkPad.tsx";
import { Walker, findPath, newPose } from "../town/world.ts";
import { MINION_SHEETS, type Scene, type TokenWorld } from "./world.ts";
import "./dungeon-tokens.css";

/** The fight a minion starts: the screen asks its host for it (`onFight`). */
export interface FightAsk {
  minion: Minion;
  /** The boss the fight is played against: the minion's kind, or the stand-in while that kind has no battle kit (state.ts `bossOf`). And the Maia rating its moves are picked at. */
  bossId: string;
  maia: number;
  /** The music it plays (a key in themes.json, state.ts `themeOf`): the maze's own carries on from the maze, through the fight and back. */
  theme: string;
  /** The run it's fought in: its own number, and its extra lives (Santa's match is asked for with them: santa-match-net.ts). */
  run: { id: number; lives: number };
  /** The match's challenges (claude/match-challenges' `matchChallenges` option): none until that lands. */
  matchChallenges?: unknown;
  /**
   * The minion `minion` stands beside, when it's one of a pair (`MinionDef.pair`; Eric, Dec 20: "a pair of guys that appear and you play
   * 2"): the fight is a two-board match, `minion` on the top board and this one on the bottom (the pair in the place's order), each at
   * its own Maia rating. Winning means winning both boards.
   */
  pair?: { minion: Minion; bossId: string; maia: number };
}
/** A fight's result, handed back as you come back from it (`n` tells two results apart: a new number is a new result). */
export interface FightResult {
  won: boolean;
  n: number;
  /** Who the fight was against (`FightAsk.minion`'s id): it settles only that fight (state.ts `isWaiting`). */
  minion: string;
  /** The match ended with no result (the boss's refereed match, when the server couldn't referee a turn): nothing is won or lost. */
  none?: boolean;
  /** With `none`: the fight never reached its battle (a refused join, a lost connection, backing out of its lobby or loading screen). */
  unmet?: boolean;
  /** With `none`: the fight was never made, and this is the host's line for why (the maze's note, as given). */
  say?: string;
  /** A loss: the extra lives left by the host's count, when that's fewer than the run's own less one (-1: the run is over). */
  left?: number;
}
export interface TokenMazeProps {
  maze: MazeData;
  /** The last fight's result (null: none yet). */
  result: FightResult | null;
  /** A minion stopped you and you tapped Fight: start its match, then hand its result back in `result`. */
  onFight: (a: FightAsk) => void | Promise<void>;
  /**
   * Asked before the wipe covers the maze, for a game the host keeps that must be answered first. "go": the fight starts; "cancel": the
   * meeting is called off; "card": the host shows its card over the maze, and the fight waits for it (`hold`).
   */
  beforeFight?: (a: FightAsk) => Promise<"go" | "cancel" | "card">;
  /**
   * The boss has seen you (his "!"): the host may ask for his match already, so that an answer of "not now" comes before his lines and
   * not after them (the director's second browser check, Dec 19: a refusal came only after the whole arrival, about 17 s). Answers
   * the line to say when there will be no fight, `{left}` when the run lost to him before and never heard (`FightResult.left`), or null to
   * go on. `onFight` still starts the fight.
   */
  onMeet?: (a: FightAsk) => Promise<string | { left: number } | null>;
  /** Back out of the maze. */
  /** The bar's Back. */
  onLeave: () => void;
  /** Kept true while the run is finished (its end card is up): the host asks nothing as you leave then. */
  over?: { current: boolean };
  /** The last fight's result is in the run (or there was none), and the run on screen: the host may open a page over the maze, or ask. */
  onSettled?: () => void;
  /** What beating the boss won, as a line for the end card (the host asks its server); null or none: the card says nothing of it. */
  prize?: () => Promise<string | null>;
  /** Every line `prize` can answer: the end card keeps room for the longest from its first frame, so the line's arrival moves nothing. */
  prizeLines?: Readonly<Record<string, string>>;
  /** The end card has said `prize`'s line for `DUNGEON_TOKENS.unlockNoticeMs` (the host's notice of a boss unlocked goes over it then). */
  onPrizeSaid?: (line: string | null) => void;
  /** In the town's frame on a computer (town/TownPage.tsx WorldFrame): the maze is the middle box, not the whole screen. */
  framed?: boolean;
  /** A side menu's page hides the maze (the frame's layer): nothing is drawn meanwhile but a walk or a meeting under way. */
  covered?: boolean;
  /** A question or a page is over the maze ("You have a game in progress", "Leave the dungeon?"), or a kept game is loading: a fight waits for it. */
  hold?: boolean;
  /** The maze's wall of ice (`MazeData.wall`; docs/areas/snowman-quest.md), as the host's server says it is for the account. */
  wall?: MazeWall;
}

/**
 * The wall of ice for the account (the host's: App.tsx, from GET /api/dungeon/snowman). `broken`: the server's word (null: not known yet;
 * it stands meanwhile). `say`: its card's words (what breaking it costs, and how many boss tokens you have); `can`: you may break it now.
 * `onBreak`: breaks it on the server, answering the tokens it took once it's broken (their bosses' ids), else the line saying why not.
 * `present`: the golden present's card's words behind him; `won`: the same, asked for again as his fight is won. `champion`: him as the
 * champion that win gave, until his opening is watched (`onChampionSeen`): it plays over the maze once the present's words have been said.
 */
export interface MazeWall {
  broken: boolean | null;
  say: () => string;
  can: boolean;
  onBreak: () => Promise<{ taken: string[] } | string>;
  /** The golden present's card's words behind him (where its prize is for the account). */
  present: () => string;
  /** The words once the server has settled the win just brought back. */
  won: () => Promise<string>;
  champion?: ChampionCopy;
  onChampionSeen: () => void;
  /** Ask the server again (the wall's card opening: what you hold may have changed since the maze opened). */
  refresh?: () => void;
}

/** The bosses' default transition (town/shops/intro.ts `startWipe`), fetched as the maze opens so a fight's wipe starts at once. */
let wipeMod: Promise<typeof import("../town/shops/intro.ts")> | null = null;
const wipeModule = () => (wipeMod ??= import("../town/shops/intro.ts"));
/** A minion has no intro of its own: the wipe with no sound cue (`data-boss` "dungeon-minion", for tests). The dungeon's boss: "dungeon-boss". */
const WIPE = { home: "dungeon-minion", def: { cues: {} } };
const BOSS_WIPE = { home: "dungeon-boss", def: { cues: {} } };

/** "Pawn token", on the tray's buttons. */
const NAMES: Record<Piece, Key> = { pawn: "dungeon.pawnToken", knight: "dungeon.knightToken", bishop: "dungeon.bishopToken", rook: "dungeon.rookToken", queen: "dungeon.queenToken", king: "dungeon.kingToken" };
/** "a pawn token" and "the pawn", in a sentence. */
const ONE: Record<Token, Key> = { pawn: "dungeon.aPawn", knight: "dungeon.aKnight", bishop: "dungeon.aBishop", rook: "dungeon.aRook", queen: "dungeon.aQueen" };
const THE: Record<Token, Key> = { pawn: "dungeon.thePawn", knight: "dungeon.theKnight", bishop: "dungeon.theBishop", rook: "dungeon.theRook", queen: "dungeon.theQueen" };
const COUNT: Record<Token, Key> = { pawn: "dungeon.pawns", knight: "dungeon.knights", bishop: "dungeon.bishops", rook: "dungeon.rooks", queen: "dungeon.queens" };
const TOKENS: readonly Token[] = ["pawn", "knight", "bishop", "rook", "queen"];
/** "25 pawn tokens", "1 rook token". */
const countOf = (k: Token, n: number) => t(COUNT[k], { n });

type Stage = "idle" | "picked" | "moving" | "spotted" | "intro" | "fight" | "golden" | "done" | "wall";
/**
 * What's moving now: your pawn along a walk, a minion (or a pair, `group`, both at once) seeing you and walking up to you, or the boss's
 * arrival where he stands. A walk's `tiles` are each of the group's, and `n` the longest of them.
 */
type Anim =
  | { kind: "move"; piece: Piece; from: Tile; tiles: Tile[]; t0: number; minion: Minion | null }
  | { kind: "spot"; minion: Minion; group: readonly Minion[]; t0: number }
  | { kind: "boss"; minion: Minion; t0: number }
  | { kind: "walk"; minion: Minion; group: readonly Minion[]; tiles: readonly Tile[][]; n: number; t0: number };

/** How near a glowing tile's middle a tap that missed every glowing tile still takes it (CSS px). */
const TAP_SLACK = 26;
/** One round of a minion's "it saw you" row (ms), played over and over while it's wild behind the wall of ice; 1: it has none. */
const wildMs = (m: Minion): number => (m.sheet ? (MINION_SHEETS[m.sheet]?.spot ?? []) : []).reduce((t, ms) => t + ms, 0) || 1;

/** Our part of the last frames (ms), for the @perf check. */
const FRAMES = 600;
const ours = new Float64Array(FRAMES);
let frames = 0;


/** The line a present's prize reads (docs/rules/writing.md). */
function prizeLine(p: Prize): string {
  if (p.kind === "tokens") return t("dungeon.presentHeld", { tokens: p.n === 1 ? t(ONE[p.piece]) : countOf(p.piece, p.n) });
  if (p.kind === "coal") return t("dungeon.presentCoal");
  if (p.kind === "lose") return p.piece ? t("dungeon.presentTrick", { token: t(ONE[p.piece]) }) : t("dungeon.presentTrickNone");
  if (p.kind === "trap") return t("dungeon.trap");
  return t("dungeon.goldenFound");
}

/**
 * The line when the server holds a run saved on another device that this one can't take, because you've played since you came in (the
 * answer came after the wait), or another tab picked it up meanwhile: nothing goes up from here this visit (#1522's delta review, S2).
 * The next visit has it.
 */
const savedElsewhere = () => t("dungeon.savedElsewhere");
/** The line when you pick up a piece on a tile (Dec 19). */
const gotLine = (p: PickupPiece) => t("dungeon.pickedUp", { token: t(ONE[p]), piece: t(THE[p]) });
/** The extra lives you have left: the tray's hearts, read out. */
const livesLabel = (n: number) => (n <= 0 ? t("dungeon.livesNone") : n === 1 ? t("dungeon.livesOne") : n === 2 ? t("dungeon.livesTwo") : t("dungeon.livesMany", { n }));
/** What losing the fight ahead costs, with `n` extra lives left. */
const stakes = (n: number) => (n <= 0 ? t("dungeon.stakesNone") : n === 1 ? t("dungeon.stakesOne") : n === 2 ? t("dungeon.stakesTwo") : t("dungeon.stakesMany", { n }));
/** The line after a lost fight that left `n` extra lives, `foes`: how many you fought (a language may say a pair's "won" its own way). */
/** (Two rows at 320 px with the longest name: a third row covers the minimap, Dec 22; e2e/dungeon-santa-arrival.spec.ts.) */
const lostLine = (name: string, foes: number, n: number) => t(n <= 0 ? "dungeon.lostNone" : n === 1 ? "dungeon.lostOne" : "dungeon.lostMany", { name, foes, n });
/** The fight's name in a sentence: "Jingle", or a pair's "Cocoa and Nutmeg". */
export const groupName = (g: readonly Pick<Minion, "name">[]): string => listed(g.map((m) => m.name));
/** Which tokens breaking the wall took (their bosses' ids), as core's `wallTakenLine` words it. */
function tookLine(taken: readonly string[]): string {
  const counts = new Map<string, number>();
  for (const id of taken) counts.set(id, (counts.get(id) ?? 0) + 1);
  const groups = [...counts].map(([id, n]) => ({ boss: tokenBossName(id), n }));
  if (!groups.length) return "";
  if (groups.length === 1) return t(groups[0]!.n === 1 ? "dungeon.tookYour" : "dungeon.tookYours", groups[0]!);
  // (Most first, then the ones it took a single token from, together.)
  const parts = groups.filter((g) => g.n > 1).sort((a, b) => b.n - a.n).map((g, i) => t(i === 0 ? "dungeon.tookFrom" : "dungeon.tookMore", g));
  const ones = groups.filter((g) => g.n === 1).map((g) => g.boss);
  if (ones.length) parts.push(t(!parts.length ? "dungeon.tookEach" : ones.length > 1 ? "dungeon.tookOneEach" : "dungeon.tookOne", { bosses: listed(ones) }));
  return t("dungeon.took", { list: listed(parts) });
}
/** The roll's explanation, shown in the line until your first move on this device (Dec 19). */
const ROLL_TOLD = "hunchess.tokenMaze.rollTold";
const rollTold = () => {
  try {
    return localStorage.getItem(ROLL_TOLD) === "1";
  } catch {
    return false;
  }
};
/** A test switch: `?seed=<n>`, the rolls of a new run drawn from seed n (tests replay them). */
const testSeed = (): number | undefined => {
  const s = testParams().get("seed");
  return s !== null && /^\d+$/.test(s) ? Number(s) : undefined;
};

/** The admins' page (/dungeon-tokens): the Holiday Dungeon's maze. */
export function DungeonTokensScreen(props: { allowed: boolean } & Omit<TokenMazeProps, "maze">) {
  if (!props.allowed) return <p class="dt-refused">{t("dungeon.adminsOnly")}</p>;
  const { allowed: _, ...rest } = props;
  return <TokenMaze maze={HOLIDAY_MAZE} {...rest} />;
}

export function TokenMaze({ maze, result, onFight, beforeFight, onMeet, onLeave, prize, prizeLines, onPrizeSaid, framed = false, covered = false, hold = false, over, onSettled, wall }: TokenMazeProps) {
  // (The run is kept against the whole maze, its last stretch included: the stretch changes no coordinate.)
  // (`running`: you run through it, or move by tokens. One way for the visit.)
  const [running] = useState(() => dungeonWalk() === "run");
  const whole = useMemo(() => placeOf(maze, true, running), [maze]);
  // (Who's playing as the maze opens (the host opens it once the account is known), and whether this device's run is theirs: another
  // account's run, or a guest's, is never shown or sent, and the maze starts a new one (#1522's review, S2). server-save.ts.)
  const [me] = useState(playerId);
  const [mine] = useState(() => yours(whole, me));
  const [run, setRunState] = useState<Run>(() => (mine ? loadRun(whole, testSeed()) : newRun(whole, testSeed())));
  /** The result already settled (its `n`): a new number is a new result (the effect below). */
  const seenResult = useRef<number | null>(null);
  /**
   * The maze's last stretch (`MazeData.last`: the path to Santa's workshop) is part of the place only once its minion is beaten (Eric,
   * Dec 19: "it loads in a part of the map that otherwise doesn't normally load yet"). That's known as the maze mounts again after that
   * fight: also when its won result is still to be settled (the effect below does it before the first paint), so the world is built
   * once, with the stretch, under the cover. Until then nothing of the stretch is made or drawn.
   */
  const winning = !!maze.last && !!result?.won && seenResult.current !== result.n && run.fight?.minion === maze.last.after && result.minion === maze.last.after;
  // (Once open it stays open while this screen is up: Start over, or a run that starts over, never builds the world a second time.)
  const opened = useRef(false);
  const open = opened.current || lastOpen(maze, run.beaten) || winning;
  opened.current = open;
  const P = useMemo(() => (open ? whole : placeOf(maze, false, running)), [whole, open]);
  const [told, setTold] = useState(rollTold);
  const runRef = useRef(run);
  const sync = useRef<ReturnType<typeof dungeonSave> | null>(null);
  sync.current ??= dungeonSave(whole, me);
  /** The run changed this visit (a move, a result, a new run): the server's copy is never taken from then on. */
  const played = useRef(false);
  /** False: not kept, as another tab has picked up a run saved on another device. This tab's is older, and the line says so. */
  const setRun = (r: Run): boolean => {
    runRef.current = r;
    const kept = sync.current!.changed(r);
    if (!kept) setElsewhere(true);
    played.current = true;
    setRunState(r);
    return kept;
  };
  /**
   * The run following the server's word for the account (the wall of ice), kept here but not played: neither stamped nor counted as played,
   * so it never goes up as a newer copy, nor stops the server's copy being taken (server-save.ts `stamped`). Written on the device only
   * over a run of yours (`followed`): over another account's, it would go up into theirs as they came back (#1522's delta review, S1).
   */
  const follow = (r: Run) => {
    runRef.current = r;
    sync.current!.followed(r);
    setRunState(r);
  };
  /** A checkpoint: the run goes to the server (never on a move: server-save.ts). */
  const checkpoint = () => sync.current!.checkpoint(runRef.current);
  const [stage, setStageState] = useState<Stage>(() => (run.fight ? "fight" : run.done ? "done" : "idle"));
  const stageRef = useRef(stage);
  const setStage = (s: Stage) => {
    stageRef.current = s;
    setStageState(s);
  };
  const [picked, setPickedState] = useState<Piece | null>(null);
  const pickedRef = useRef<Piece | null>(null);
  const setPicked = (p: Piece | null) => {
    pickedRef.current = p;
    setPickedState(p);
  };
  /**
   * The dungeon's boss (`MinionDef.boss`: Santa, in the place once its last stretch is open), and his intro: which of his lines shows
   * (stage "intro"), and where its bubble sits on the screen (over his head; worked out once as he starts to speak).
   */
  const boss = useMemo(() => bossIn(P), [P]);
  const bossAt = useMemo(() => P.minions.findIndex((m) => m.boss), [P]);
  const [said, setSaid] = useState(0);
  /** What beating the boss won (the host's `prize`, asked once as the run ends on his defeat): a line on the end card. */
  const [won, setWon] = useState<string | null>(null);
  const asked = useRef(false);
  const [sayAt, setSayAt] = useState<{ x: number; y: number } | null>(null);
  /** The big map is open (BigMap.tsx): it covers the screen, so nothing under it takes a tap. */
  const [mapOpen, setMapOpen] = useState(false);
  const mapOpenRef = useRef(mapOpen);
  /** The champion his win gave is on screen, over the maze (SnowmanWon.tsx). */
  const [himUp, setHimUp] = useState(false);
  mapOpenRef.current = mapOpen || covered || himUp;
  /** "Start over?" is asked (Eric, Dec 22): it wipes the run, so one tap never does it. */
  const [askOver, setAskOver] = useState(false);
  // (Escape closes the big map and "Start over?", as the town's map. A layout effect: LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    if (!mapOpen && !askOver) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMapOpen(false);
      setAskOver(false);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [mapOpen, askOver]);
  /** The right column's top slot (a computer's frame), where the town's tools are in the town. */
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  useLayoutEffect(() => setSlot(framed ? document.getElementById(RIGHT_SLOT_TOOLS) : null), [framed]);
  const [note, setNote] = useState<string | null>(null);
  /**
   * The server holds a run saved on another device that this visit couldn't take (you'd played): nothing goes up from here, and the line
   * says so for the rest of the visit, whatever else it would say (#1522's final delta review, nit 4: a note went at the first tap).
   */
  const [elsewhere, setElsewhere] = useState(false);
  /**
   * A one-off event's words (a present opened, a piece picked up, a minion beaten, a free roll), popped up in the middle of the screen for
   * `DUNGEON_TOKENS.popMs` (Eric, Dec 20). `n` keys it, so the same words twice pop twice. The line under the title meanwhile shows its
   * standing words (docs/decisions/2026-12-20-maze-popup.md).
   */
  const [pop, setPop] = useState<{ text: string; n: number; ms?: number } | null>(null);
  /** The golden present's words are being asked for or said: the champion it gave waits for them. */
  const [saying, setSaying] = useState(false);
  const popUp = (text: string, ms?: number) => {
    setNote(null);
    setPop((p) => ({ text, n: (p?.n ?? 0) + 1, ...(ms ? { ms } : {}) }));
  };
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  /** The world has drawn its first frame. */
  const [drawn, setDrawn] = useState(false);
  const drawnRef = useRef(false);
  /**
   * Back from a minion's fight (its result, for the fight waiting), the maze opens under black and the black fades off once its
   * first frame is drawn (Eric, Dec 19: "never have random shit flashing between screens"). Null: no cover.
   */
  const [cover, setCover] = useState<"on" | "out" | null>(() => (result && isWaiting(run, whole, result.minion) ? "on" : null));
  /**
   * Waiting for the server's answer as you come in (#1522's review, S1): the tokens, Start over and a waiting fight's restart stay greyed
   * in place until it answers, or for `DUNGEON_TOKENS.saveWaitMs` at most, so nothing is played on a run the account's saved one would
   * have replaced. A fight's result waits for it too, under the cover (the settle below).
   */
  const [asking, setAsking] = useState(sync.current.asks);
  useEffect(() => {
    if (!drawn || asking || cover !== "on") return;
    setCover("out");
    const t = setTimeout(() => setCover(null), DUNGEON_TOKENS.coverOutMs);
    return () => clearTimeout(t);
  }, [drawn, asking]);
  // (A fight waiting as the maze opens with no result for it (the page loaded again meanwhile): it starts again once the maze is drawn
  // and the server has answered, never under home's card for a game in progress (`hold`: it may be this very fight).)
  useEffect(() => {
    if (drawn && !asking && !hold && stageRef.current === "fight" && !anim.current) fight();
  }, [drawn, asking, hold]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const mapRef = useRef<HTMLCanvasElement>(null);
  const minimap = useRef<Minimap | null>(null);
  const worldRef = useRef<TokenWorld | null>(null);
  const anim = useRef<Anim | null>(null);
  const placeRef = useRef(P);
  placeRef.current = P;
  const wallRef = useRef(wall);
  const [breaking, setBreaking] = useState(false);
  const glowRef = useRef<Tile[]>([]);

  const board = boardOf(run);
  const glow = picked && (stage === "idle" || stage === "picked") ? reachable(picked, run.at, P, board, run.last) : [];
  glowRef.current = glow;
  const fightMinion = run.fight ? P.minions.find((m) => m.id === run.fight!.minion) ?? null : null;
  /** Who the waiting fight is with, for the line: "Jingle", or a pair's "Cocoa and Nutmeg" (`MinionDef.pair`). */
  const fightName = fightMinion ? groupName(groupOf(P, fightMinion)) : null;

  // The minimap: painted as the run changes (after a move, or a tile run), only what changed (minimap.ts); never a frame.
  const paintMap = (run: Run) => {
    const cv = mapRef.current;
    if (!cv) return;
    // (One minimap a place: the place grows when the last stretch opens.)
    if (minimap.current?.place !== P) minimap.current = new Minimap(cv, P);
    const m = minimap.current;
    m.paint(run);
    // (Framed on you: the canvas moved in its window, nothing painted for it.)
    cv.style.transform = m.frame(run.fight?.at ?? run.at);
  };
  useLayoutEffect(() => paintMap(run), [run, P]);

  /**
   * Running (`Place.run`): Chess Town's walker (town/world.ts `Walker`), led by a tap's path (`findPath`) or by the held arrows
   * (arrows.ts `keyWalk`). The run follows it a tile at a time (`stepRun`, as each tile is reached); it's kept and the page drawn again only
   * as you stop. Every way ends on the first tile a minion sees.
   */
  const walker = useRef<Walker>(null as unknown as Walker);
  walker.current ??= new Walker(run.fight?.at ?? run.at, DUNGEON_TOKENS.runMs, false, TOWN_FEEL.walkEase);
  const pose = useRef(newPose());
  /** What stands in the way now (`boardOf`), made again only as a minion is beaten or the wall breaks. */
  const boardNow = useRef<{ key: string; b: Board } | null>(null);
  const boardIs = (): Board => {
    const r = runRef.current;
    const key = `${r.beaten.length}|${r.wallDown ? 1 : 0}|${r.id}`;
    if (boardNow.current?.key !== key) boardNow.current = { key, b: boardOf(r) };
    return boardNow.current.b;
  };
  /** You may set off now: nothing is asked, open over the maze or under way but a run. */
  const freeRef = useRef(false);
  const canRun = () => freeRef.current && !mapOpenRef.current && !runRef.current.fight && !anim.current && (stageRef.current === "idle" || stageRef.current === "moving" || stageRef.current === "wall");
  const keysRef = useRef<{ start: () => void } | null>(null);
  keysRef.current ??= running
    ? keyWalk(walker.current, () => true, undefined, (c, r, dc, dr) => {
        const at = { c, r };
        const to = { c: c + dc, r: r + dr };
        return canRun() && !seenBy(at, placeRef.current, boardIs()) && passable(placeRef.current, boardIs(), to.c, to.r) ? to : null;
      })
    : null;
  /** The tile the walker has just reached is the run's: its map and trail, or the minion who sees you there. */
  const stepRun = (now: number) => {
    const w = walker.current;
    const r = runRef.current;
    if (r.fight || (w.c === r.at.c && w.r === r.at.r)) return;
    const at = { c: w.c, r: w.r };
    const a: Walk = { piece: "king", from: r.at, tiles: [at], minion: seenBy(at, P, boardIs()) };
    if (a.minion) return arrive(a, now);
    runRef.current = endWalk(r, P, a).run;
    paintMap(runRef.current);
  };
  walker.current.onStep = stepRun;
  /** (Each frame, `sceneAt`) The walker moved on: a held arrow sets it off, the tiles reached are the run's, and a stop ends the run. */
  const runOn = (now: number) => {
    const w = walker.current;
    if (canRun()) {
      keysRef.current!.start();
      if (w.moving() && stageRef.current !== "moving") {
        setNote(null);
        setStage("moving");
      }
    }
    const going = w.moving();
    w.update(now);
    if (w.moving()) return;
    if (going) stepRun(now);
    const r = runRef.current;
    const here = r.fight?.at ?? r.at;
    if (going && !r.fight && stageRef.current === "moving") landed(r, r.at);
    // (Put somewhere else: a lost fight, a new run, the server's copy.)
    if (w.c !== here.c || w.r !== here.r) w.standOn(here);
  };
  /** A tap runs to `t`, or up to what stands there. While you run, it turns you from the tile you're stepping onto. */
  const runTo = (t: Tile) => {
    if (!canRun()) return;
    const w = walker.current;
    const b = boardIs();
    const from = w.here();
    if (same(from, t)) return w.halt();
    const goal = seenBy(from, P, b) ? null : runGoal(P, b, from, t);
    const way = goal && findPath(from, goal, (c, r) => passable(P, b, c, r));
    if (way) w.go(runWay(P, b, way));
  };
  // (The keyboard's arrows and WASD, while nothing covers the maze.)
  const listening = running && !mapOpen && !covered && !askOver && !himUp;
  useEffect(() => (listening ? listenKeys() : undefined), [listening]);

  /** You're standing on `at` after a move or a won fight: the present there opens; the goal ends the run. */
  const landed = (r: Run, back: Tile, got: readonly PickupPiece[] = []) => {
    // (The present opens; the move is done: a new piece is lit, or the one you picked up; stuck, it's rolled again for free: state.ts `land`.)
    const { run: next, prize, done, rerolls, broke } = land(r, P, back);
    setRun(next);
    // (A checkpoint for the server's copy: a present opened, a piece picked up, the end, or a run that started over for want of tokens.
    // server-save.ts.)
    if (prize || done || got.length || broke) checkpoint();
    if (broke) {
      // (No tokens left, with `DUNGEON_TOKENS.outOfTokens` "over": the run starts over.)
      setPicked(null);
      setStage("idle");
      return setNote(t("dungeon.outOfTokens"));
    }
    if (!running && !rollTold()) {
      setTold(true);
      try {
        localStorage.setItem(ROLL_TOLD, "1");
      } catch {
        /* No storage: told again next visit. */
      }
    }
    if (rerolls) popUp(t("dungeon.rerolled"));
    // (The golden present has its own card in the middle, so its words stay in the line.)
    else if (prize) (prize.kind === "golden" ? setNote : popUp)(prizeLine(prize));
    else if (got.length) popUp(gotLine(got[got.length - 1]!));
    // (The pawn stays picked after its move, its new tiles glowing at once, while it has somewhere to go: Eric, Dec 19, "some may wanna
    // exhaust pawns and not keep tapping the token".)
    // (Next to the wall of ice while it stands: its card, what breaking it takes, and its guard wild behind it (sceneAt).)
    const atWall = !done && prize?.kind !== "golden" && !!wallRef.current && byWall(P, boardOf(next), next.at);
    const keep = pickedRef.current === "pawn" && !done && !atWall && prize?.kind !== "golden" && usable(next, P, "pawn");
    if (!keep) setPicked(null);
    setStage(prize?.kind === "golden" ? "golden" : done ? "done" : atWall ? "wall" : keep ? "picked" : "idle");
    if (atWall) wallRef.current?.refresh?.();
  };

  /**
   * The wall of ice (`MazeData.wall`; Eric, Dec 19). The run follows the server's word for the account as the host learns it. Breaking it
   * is the host's (`wall.onBreak`: the server spends 5 boss tokens picked at random); once it's down its guard sees you where you stand, walks up
   * and his fight starts, as when he stops a move (state.ts `breakWall`). One break at a time.
   */
  wallRef.current = wall;
  useEffect(() => {
    if (wall?.broken === undefined || wall.broken === null) return;
    const r = wallAs(runRef.current, wall.broken);
    if (r !== runRef.current) follow(r);
  }, [wall?.broken]);
  const breakIt = () => {
    const w = wallRef.current;
    if (!w || breaking || stageRef.current !== "wall") return;
    setBreaking(true);
    void w.onBreak().then(
      (got) => {
        setBreaking(false);
        if (stageRef.current !== "wall") return;
        if (typeof got === "string") {
          setStage("idle");
          return setNote(got);
        }
        const r = breakWall(runRef.current, P);
        const kept = setRun(r);
        // (Which tokens it took, said as it breaks (Eric, Dec 21), shown a little longer than a usual pop-up so the names can be read.)
        popUp(`${t("dungeon.wallBroke")} ${tookLine(got.taken)}`.trim(), SNOWMAN_WALL.brokePopMs);
        // (Not kept: his fight would count for nothing, as in `arrive`.)
        if (!kept) return calledOff(savedElsewhere());
        const m = r.fight ? P.minions.find((x) => x.id === r.fight!.minion) : undefined;
        if (!m) return setStage("idle");
        anim.current = { kind: "spot", minion: m, group: groupOf(P, m), t0: performance.now() };
        setStage("spotted");
      },
      () => {
        setBreaking(false);
        setStage("idle");
      },
    );
  };

  // A fight's result, as you come back from it (state.ts `settle`).
  /** A meeting called off with no fight: you're back where the move started with your token, nothing is lost, and the line says why. */
  const calledOff = (say: string) => {
    const back = callOff(runRef.current);
    setRun(back);
    setStage("idle");
    // (Still in the maze when the fight was never made: not on the way to one any more, for the music as the maze is left.)
    toFight.current = false;
    setNote(say);
  };
  /** A fight lost: the run after it (state.ts `settle`; `over`: a new one), kept, sent, and said. */
  const lost = (name: string, foes: number, next: Run, over: boolean) => {
    setRun(next);
    checkpoint();
    setStage("idle");
    // (As in `calledOff`: a loss told at the boss's "!" leaves no fight ahead.)
    toFight.current = false;
    setNote(running ? t("dungeon.lostBack", { name, foes }) : over ? t("dungeon.lostOver", { name, foes }) : lostLine(name, foes, next.lives));
  };
  const resultRef = useRef(result);
  resultRef.current = result;
  /**
   * Settles the fight's result, once. Back from a fight while the server is asked, it waits for the answer (or the wait running out):
   * settled first, it would count as play, and a copy saved meanwhile on another device could never be taken, so a run played from fight
   * to fight would never go up (#1522's delta review, S2). The answer that takes the copy drops it.
   */
  useLayoutEffect(() => {
    if (!asking) settleResult();
  }, [result?.n]);
  function settleResult() {
    const result = resultRef.current;
    if (!result || seenResult.current === result.n) return;
    // (Settled now, or its fight isn't the one waiting: either way it's never settled again, after a reload either (kept-result.ts).)
    keepFightResult(null);
    seenResult.current = result.n;
    const f = runRef.current.fight;
    if (!f || !isWaiting(runRef.current, whole, result.minion)) return;
    // (A pair's both names: "Cocoa and Nutmeg".)
    const fm = P.minions.find((m) => m.id === f.minion);
    const foes = fm ? groupOf(P, fm) : [];
    const name = fm ? groupName(foes) : t("dungeon.theMinion");
    // (No result: the meeting is called off. Two rows of the maze's line at a phone's width, never three: the director's second
    // browser check, Dec 19. "…, so nothing was lost. Walk up again when you're ready." made the line's box taller, over the minimap.)
    if (result.none) return calledOff(result.say ?? t(result.unmet ? "dungeon.noStart" : "dungeon.noResult", { name }));
    const had = runRef.current.tokens;
    const { run: next, over } = settle(runRef.current, P, result.won, result.left);
    if (result.won) {
      // (The tokens its win gave, if any are counted: `MinionDef.gives`.)
      const won = TOKENS.filter((k) => (next.tokens[k] ?? 0) > (had[k] ?? 0)).map((k) => countOf(k, next.tokens[k]! - had[k]!));
      // (The boss beaten ends the run: its card says so, `land`.)
      if (f.minion === boss?.id) setNote(null);
      // (Running, there's no golden present behind the Abominable Snowman to say where the crates are, so his win says it.)
      // (Asked for first: the win may have been saved since the maze last asked.)
      else if (running && fm?.id === maze.wall?.guard && wallRef.current) {
        setSaying(true);
        void wallRef.current.won().then((words) => (setSaying(true), popUp(`${t("dungeon.beat", { name })} ${words}`.trim(), SNOWMAN_WALL.brokePopMs)));
      }
      else popUp(won.length ? t("dungeon.beatWon", { name, tokens: listed(won) }) : t("dungeon.beat", { name }));
      landed(next, f.from);
      checkpoint();
      return;
    }
    lost(name, foes.length, next, over);
  }

  // The server's copy, asked for once as you come in, and weighed against this device's run (server-save.ts `weigh`). Taken only before
  // you've played this visit, so the run is never swapped under you; a fight's result waits for it, and is dropped for the copy. When it
  // can't be taken (it came after the wait, and you'd played), nothing goes up this visit and the line says so. Leaving (this screen
  // closing, the page hidden or closed) sends the run as it stands.
  useEffect(() => {
    let alive = true;
    const save = sync.current!;
    const late = setTimeout(() => {
      setAsking(false);
      settleResult();
    }, DUNGEON_TOKENS.saveWaitMs);
    void save.fetch().then((server) => {
      if (!alive) return;
      clearTimeout(late);
      setAsking(false);
      const how = save.arrive(server, mine);
      if (how !== "take" && how !== "device") return settleResult();
      const s = stageRef.current;
      // (Nor once a waiting fight has started again under its wipe (the maze's playtest, Dec 19): its result must find its own run.)
      if (played.current || anim.current || fighting.current || (s !== "idle" && s !== "picked" && s !== "fight" && s !== "done")) return setElsewhere(true);
      // (Checked against the whole maze, as this device's own run is; the wall of ice as the server says it is for the account, when that's
      // known: the run follows it, as it does on this device.)
      // ("device": this device's own run, played in another tab since this one opened: newer than the server's copy of it.)
      const taken = how === "device" ? save.joined() : runFrom(whole, server!.run);
      if (!taken) return settleResult();
      // (A fight's result waiting is for this device's run, which the copy replaces.)
      if (resultRef.current) seenResult.current = resultRef.current.n;
      keepFightResult(null);
      const broken = wallRef.current?.broken;
      const r = typeof broken === "boolean" ? wallAs(taken, broken) : taken;
      runRef.current = r;
      if (how === "take") {
        saveRun(whole, r);
        save.took(server!.savedAt!);
      }
      setRunState(r);
      setPicked(null);
      setStage(r.done ? "done" : "idle");
      setNote(t("dungeon.pickedUpRun"));
    });
    // (A page the browser may show again (`persisted`, for Back) is only hidden too.)
    // (Mid-run, the tiles run so far are kept first: `stepRun`.)
    const keep = () => stageRef.current === "moving" && running && save.changed(runRef.current);
    const leave = (e?: PageTransitionEvent) => {
      keep();
      save.leave(runRef.current, !!e?.persisted);
    };
    // (A phone put in the background and closed later by the system often fires neither `pagehide` nor this screen's closing.)
    // (You may come back to it and play on, so that one is given up as a checkpoint is, and can't hold back the rest of the visit.)
    const hidden = () => {
      if (document.visibilityState !== "hidden") return;
      keep();
      save.leave(runRef.current, true);
    };
    addEventListener("pagehide", leave);
    document.addEventListener("visibilitychange", hidden);
    return () => {
      alive = false;
      clearTimeout(late);
      removeEventListener("pagehide", leave);
      document.removeEventListener("visibilitychange", hidden);
      leave();
    };
  }, []);

  // The dungeon's walking music (Eric, Dec 19; the maze's `music`, themes.json's `dungeon-holiday`): it loops while the maze is up, as a
  // room's theme does, and fades out as you leave. Into a minion's fight that names it (Eric: "keep the music running for the dungeon
  // except for vs Santa"), it plays on: the battle carries it and hands it back as the maze shows again (music.ts `roomMusicHold`).
  const toFight = useRef(false);
  useEffect(() => void wipeModule().catch(() => undefined), []);
  const fighting = useRef(false);
  const onFightRef = useRef(onFight);
  onFightRef.current = onFight;
  const holdRef = useRef(hold);
  holdRef.current = hold;
  const beforeFightRef = useRef(beforeFight);
  beforeFightRef.current = beforeFight;
  const onMeetRef = useRef(onMeet);
  onMeetRef.current = onMeet;
  /** The boss's meeting now (a count): an answer to an earlier one's `onMeet` is dropped. Leaving the maze ends it too. */
  const meeting = useRef(0);
  useEffect(() => () => void meeting.current++, []);
  useEffect(() => {
    roomMusic(P.maze.music);
    return () => (toFight.current ? roomMusicHold() : roomMusic(null));
  }, []);

  // The world: started once, drawn every frame while the screen is up.
  useEffect(() => {
    const cv = canvasRef.current!;
    // (Built again, on a new canvas, once drawn: the server's copy of the run, taken as you came in, opened the last stretch. It's drawn
    // under the cover, as the maze is after a fight.)
    if (drawnRef.current) {
      drawnRef.current = false;
      setDrawn(false);
      setCover("on");
    }
    let alive = true;
    let raf = 0;
    let world: TokenWorld | null = null;
    /** The picture on the canvas is gone or may be (its size changed, the app was put away): drawn once more, under the big map too. */
    let stale = true;
    const fit = () => {
      stale = true;
      world?.resize(cv.clientWidth || innerWidth, cv.clientHeight || innerHeight, Math.min(2, devicePixelRatio || 1));
    };
    const back = () => void (stale = true);
    // (The box itself can change with no window resize, a maintenance banner showing above it say. The canvas is cleared by its new size
    // after the frame's drawing, so it's drawn again at once, as the town's is.)
    const boxed = new ResizeObserver(() => {
      if (!world || !drawnRef.current) return;
      fit();
      world.draw(performance.now(), scene.current);
      placeBang();
    });
    boxed.observe(cv);
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!world) return;
      const t0 = performance.now();
      const moving = !!anim.current || walker.current.moving();
      const sc = sceneAt(now);
      // (Under the big map the maze isn't drawn while nothing moves in it (Dec 22): nobody sees it. The story goes on
      // (`sceneAt`), and a walk or a meeting under way is drawn to its last frame, so the camera is where it ends.)
      if (mapOpenRef.current && !moving && !stale) return;
      stale = false;
      world.draw(now, sc);
      placeBang();
      ours[frames++ % FRAMES] = performance.now() - t0;
      if (!drawnRef.current) {
        drawnRef.current = true;
        setDrawn(true);
      }
    };
    // (Your figure as the town draws you, made meanwhile: the plain pawn stands in until it's ready. Its share of your rider given back
    // as the maze goes.)
    const figure = import("../town/you-figure.ts").then((m) => m.yourFigure());
    void import("./world.ts")
      .then((m) => m.TokenWorld.start(cv, P, !testParams().has("notrees")))
      .then((w) => {
        if (!alive) return w.dispose();
        world = worldRef.current = w;
        // (A new world starts calm: the blizzard is set again on its first frame.)
        blown.current = -1;
        fit();
        setReady(true);
        raf = requestAnimationFrame(frame);
        void figure.then((y) => y.ready).then((y) => alive && w.dress(y), () => undefined);
      })
      .catch(() => alive && setFailed(true));
    addEventListener("resize", fit);
    document.addEventListener("visibilitychange", back);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      removeEventListener("resize", fit);
      boxed.disconnect();
      document.removeEventListener("visibilitychange", back);
      void figure.then((y) => y.done(), () => undefined);
      world?.dispose();
      worldRef.current = null;
    };
  }, [P]);

  /**
   * Where everything stands at `now`, moving the story on as each step ends. Nothing is made a frame (Eric's town rule, Oct 27): the scene
   * and its slots are made once and written again; the sight lines are worked out again only when a minion is beaten, and a waiting
   * minion's spot only when a fight starts.
   */
  const sceneOf = (p: Place): Scene => ({ you: { x: 0, y: 0, z: 0, step: false, t: 0, dc: 0, dr: 1 }, cam: { x: 0, y: 0 }, glow: [], sight: [], minions: p.minions.map(() => ({ x: 0, y: 0, walking: false, bang: false, show: false, spot: -1, left: false, act: "" })), swirl: { a: 0, k: 1 }, presents: [...p.presents, ...(p.golden ? [p.golden] : [])].map(() => ({ show: true })), pickups: p.pickups.map(() => ({ show: true })), wall: { show: !!p.wall } });
  const scene = useRef<Scene>(null as unknown as Scene);
  const sightKey = useRef<string | null>(null);
  // (The scene's slots are the place's: made again only if the place changes, when the last stretch opens.)
  const sceneFor = useRef<Place | null>(null);
  if (sceneFor.current !== P) {
    sceneFor.current = P;
    scene.current = sceneOf(P);
    sightKey.current = null;
  }
  /** Where the waiting fight's minions stand beside you (a pair: both), by id: worked out once a fight. */
  const waitSpot = useRef<{ key: string; ids: readonly string[]; at: readonly Tile[] } | null>(null);
  /**
   * The blizzard on the last stretch (Eric, Dec 19: "more snow, more flurry as you go ... until like your pawn is basically invisible";
   * rules.ts `stormAt`): how hard it blows goes by the row your pawn is on. Each frame only compares it with the blow last set; when
   * it differs (you stepped onto a new row), the world's snow and fog (`TokenWorld.storm`) and the veil's whiteness are written, once.
   */
  const storm = useMemo(() => stormSpan(P), [P]);
  const blown = useRef(-1);
  const veilRef = useRef<HTMLDivElement>(null);
  const blow = (a: number) => {
    const w = worldRef.current;
    if (!w || a === blown.current) return;
    blown.current = a;
    w.storm(a);
    if (veilRef.current) veilRef.current.style.opacity = String(veilAt(a, DUNGEON_TOKENS.storm));
  };
  /**
   * The boss's "!" (Eric, Dec 19): an element of the page over the blizzard's veil, so it's as bright as a minion's (drawn in the world
   * it was under the veil's white, near invisible: the director's second browser check, Dec 19). While it shows, about a second, a
   * frame works out where his head is on the page and writes the element's `transform` when that changed by a pixel (the camera
   * may still be settling); its bob is the stylesheet's. Any other frame this is one comparison.
   */
  const bangRef = useRef<HTMLDivElement>(null);
  const bangAt = useRef<{ x: number; y: number } | null>(null);
  const placeBang = () => {
    const el = bangRef.current;
    const w = worldRef.current;
    if (!el || !w || !boss) return;
    const p = scene.current.minions[bossAt]!.bang ? w.screenOf(boss.c, boss.r, w.bossBangZ) : null;
    if (!p) {
      if (bangAt.current) {
        bangAt.current = null;
        el.hidden = true;
      }
      return;
    }
    const x = Math.round(p.x);
    const y = Math.round(p.y);
    const at = bangAt.current;
    if (at && at.x === x && at.y === y) return;
    el.style.transform = `translate(${x}px, ${y}px)`;
    if (!at) el.hidden = false;
    bangAt.current = { x, y };
  };
  const sceneAt = (now: number): Scene => {
    if (running) runOn(now);
    const r = runRef.current;
    const sc = scene.current;
    const you = sc.you;
    // (Waiting to fight, you stand where the minion stopped you.)
    const here = r.fight?.at ?? r.at;
    you.x = here.c;
    you.y = here.r;
    you.z = 0;
    you.step = false;
    you.t = 0;
    if (running && walker.current.moving()) {
      const w = walker.current;
      const p = w.pose(now, pose.current);
      you.x = p.x;
      you.y = p.y;
      you.step = p.step;
      you.t = p.t;
      you.dc = w.wdc;
      you.dr = w.wdr;
    }
    const a = anim.current;
    const f = DUNGEON_TOKENS;
    // (A minion, or a pair, seeing you and walking up: drawn over their slots below. `spotMs`: the moment it saw you, ms since; `pos`:
    // the walk's tiles walked.)
    const met = a?.kind === "spot" || a?.kind === "walk" ? a : null;
    let spotMs = -1;
    let pos = 0;
    if (a?.kind === "move") {
      // (A frame's time can be a hair before the tap's: never before the start.)
      const pos = Math.min(a.tiles.length, Math.max(0, (now - a.t0) / f.stepMs));
      const i = Math.min(a.tiles.length - 1, Math.floor(pos));
      const prev = i === 0 ? a.from : a.tiles[i - 1]!;
      const to = a.tiles[i]!;
      const u = Math.min(1, pos - i);
      you.x = prev.c + (to.c - prev.c) * u;
      you.y = prev.r + (to.r - prev.r) * u;
      // (Your figure's step through this tile, and the way it walks: the town's run, one cycle a tile.)
      you.step = pos < a.tiles.length;
      you.t = u;
      you.dc = to.c - prev.c;
      you.dr = to.r - prev.r;
      if (pos >= a.tiles.length) arrive(a, now);
    } else if (a?.kind === "spot") {
      spotMs = Math.max(0, now - a.t0);
      if (now - a.t0 >= f.spotMs) {
        // (A pair walk up together, each to its own tile beside you.)
        const tiles = walkUps(P, a.group, r.fight?.at ?? r.at);
        const n = tiles.reduce((x, t) => Math.max(x, t.length), 0);
        anim.current = n ? { kind: "walk", minion: a.minion, group: a.group, tiles, n, t0: now } : null;
        if (!n) {
          setStage("fight");
          fight();
        }
      }
    } else if (a?.kind === "walk") {
      pos = Math.min(a.n, Math.max(0, (now - a.t0) / f.minionStepMs));
      if (pos >= a.n) {
        anim.current = null;
        setStage("fight");
        fight();
      }
    }
    // (The camera is on you, always: it moves with every step of a walk, so your pawn keeps its spot on the screen (Eric, Dec 19: "even
    // when you move one tile, the screen moves one tile"). Never a zoom (Eric: "can't cheat by zoom out"). A token's lit tiles off the
    // screen are seen by moving.)
    sc.cam.x = you.x;
    sc.cam.y = you.y;
    const key = `${r.beaten.join(",")}|${r.wallDown ? 1 : 0}`;
    if (sightKey.current !== key) {
      sightKey.current = key;
      const b = boardOf(r);
      // (The boss's sight isn't marked: he's hidden in the blizzard until he shows himself. No sight passes the wall of ice while it stands.)
      sc.sight = P.minions.filter((m) => !b.beaten.has(m.id) && !m.boss).flatMap((m) => sightOf(m, P, b));
    }
    // (The wall of ice while it stands; and its guard behind it, wild while you stand next to it (Eric, Dec 19: "he goes wild: jumping,
    // roaring, rattling at the wall"): his "it saw you" row over and over.)
    sc.wall.show = !!P.wall && !r.wallDown;
    const wild = !a && !!P.wall && byWall(P, boardOf(r), here) ? P.wall.guard : null;
    const fightKey = r.fight ? `${r.fight.minion}@${r.fight.at.c},${r.fight.at.r}` : "";
    if (r.fight && r.fight.minion !== boss?.id && waitSpot.current?.key !== fightKey) {
      const m = P.minions.find((x) => x.id === r.fight!.minion)!;
      const group = groupOf(P, m);
      const w = walkUps(P, group, r.fight.at);
      waitSpot.current = { key: fightKey, ids: group.map((x) => x.id), at: group.map((x, g) => w[g]![w[g]!.length - 1] ?? x) };
    }
    P.minions.forEach((m, i) => {
      const slot = sc.minions[i]!;
      slot.show = !r.beaten.includes(m.id);
      slot.walking = false;
      slot.bang = false;
      slot.spot = -1;
      slot.left = m.facing === "W";
      slot.x = m.c;
      slot.y = m.r;
      if (m.id === wild) slot.spot = now % wildMs(m);
      const g = met ? met.group.indexOf(m) : -1;
      const wg = r.fight && !a && !m.boss && waitSpot.current ? waitSpot.current.ids.indexOf(m.id) : -1;
      if (met && g >= 0) {
        slot.bang = true;
        if (met.kind === "spot") slot.spot = spotMs;
        else if (met.tiles[g]!.length) {
          // (Its own walk, at the pair's one pace: a shorter walk ends first and it waits there.)
          const ts = met.tiles[g]!;
          const q = Math.min(ts.length, pos);
          const i = Math.min(ts.length - 1, Math.floor(q));
          const prev = i === 0 ? m : ts[i - 1]!;
          const to = ts[i]!;
          const u = Math.min(1, q - i);
          slot.x = prev.c + (to.c - prev.c) * u;
          slot.y = prev.r + (to.r - prev.r) * u;
          slot.walking = q < ts.length;
          if (to.c !== prev.c) slot.left = to.c < prev.c;
        }
      } else if (wg >= 0) {
        slot.x = waitSpot.current!.at[wg]!.c;
        slot.y = waitSpot.current!.at[wg]!.r;
        slot.bang = true;
        // (Waiting beside you, it looks your way.)
        if (here.c !== slot.x) slot.left = here.c < slot.x;
      }
    });
    const pr = P.presents;
    sc.presents.forEach((q, i) => {
      const t = i < pr.length ? pr[i]! : P.golden!;
      q.show = !r.opened.includes(`${t.c},${t.r}`);
    });
    // (A piece to pick up goes as your pawn reaches its tile mid-walk.)
    const walked = a?.kind === "move" ? Math.floor(Math.max(0, (now - a.t0) / f.stepMs)) : 0;
    sc.pickups.forEach((q, i) => {
      const k = P.pickups[i]!;
      q.show = !r.grabbed.includes(`${k.c},${k.r}`);
      if (a?.kind === "move") for (let j = 0; j < walked && j < a.tiles.length && q.show; j++) if (same(a.tiles[j]!, k)) q.show = false;
    });
    sc.glow = glowRef.current;
    // (The blizzard on the last stretch, by the row your pawn is on.)
    let lvl = storm ? stormOf(storm, Math.round(you.y)) : 0;
    // The boss's arrival (Eric, Dec 19), where he stands: the "!" over him in the blizzard; then his arms out and the snow drawn in
    // two streams into his hands, the blizzard easing off in sixteen steps so he and his workshop show; a breath; and he speaks
    // (stage "intro"). Once he has shown himself the blizzard stays down until his fight. A few sums a frame, nothing made.
    if (boss) {
      const slot = sc.minions[bossAt]!;
      const v = f.arrival;
      slot.act = "";
      sc.swirl.a = 0;
      if (a?.kind === "boss") {
        const t = now - a.t0;
        const u = (t - v.bangMs) / v.drawMs;
        slot.bang = t < v.bangMs + v.bangHoldMs;
        // (Out of sight until the snow starts into his hands: his "!" hangs in the white first, and the snow clearing is what shows him.)
        slot.show = slot.show && u >= 0;
        if (u >= 0 && u < 1) {
          const ease = u * u * (3 - 2 * u);
          slot.act = "draw";
          sc.swirl.a = Math.min(1, u * 5) * Math.min(1, (1 - u) * 4);
          sc.swirl.k = v.from + (v.to - v.from) * ease;
          lvl += (v.calm - lvl) * (Math.round(ease * 16) / 16);
        } else if (u >= 1) lvl = Math.min(lvl, v.calm);
        if (t >= v.bangMs + v.drawMs + v.holdMs) {
          anim.current = null;
          setSaid(0);
          setStage(a.minion.intro?.length ? "intro" : "fight");
          if (!a.minion.intro?.length) fight();
        }
      } else if (r.fight?.minion === boss.id) {
        lvl = Math.min(lvl, v.calm);
        if (stageRef.current === "intro") slot.act = "speak";
      } else {
        // (Nobody has met him: he isn't drawn at all, however near you stand. He showed faintly through the blizzard two rows off:
        // the director's look at the game, Dec 19.)
        slot.show = false;
        if (r.done && r.beaten.includes(boss.id)) lvl = Math.min(lvl, v.calm);
      }
    }
    if (storm) blow(lvl);
    return sc;
  };

  /** A walk has ended: a minion stopped it (its "!" and walk up, then the fight), or you stand there (a present, the goal). */
  const arrive = (a: Walk, now: number) => {
    // (A piece standing on any tile walked is picked up; a minion's fight waits, or you stand there: state.ts `endWalk`.)
    const { run: r, got, back } = endWalk(runRef.current, P, a);
    if (a.minion) {
      setPicked(null);
      // (Not kept: the device holds another tab's run, so a fight from here would count for nothing. You stay where the move started, the
      // line saying why: #1602's review, nit 2.)
      if (!setRun(r)) {
        anim.current = null;
        return calledOff(savedElsewhere());
      }
      // (The boss never walks up: his arrival plays where he stands, `sceneAt`.)
      // (A pair both see you: `groupOf`, `MinionDef.pair`.)
      anim.current = a.minion.boss ? { kind: "boss", minion: a.minion, t0: now } : { kind: "spot", minion: a.minion, group: groupOf(P, a.minion), t0: now };
      setStage("spotted");
      if (a.minion.boss) meet(a.minion);
      return;
    }
    anim.current = null;
    landed(r, back!, got);
  };

  /**
   * The boss has seen you: the host is told at his "!" (`onMeet`), and a line back from it calls the meeting off once the "!" has had
   * its beat, while his arrival still plays, so "not now" is said before his lines. Once his fight has started (its wipe is up) the host calls it off
   * itself, as before. One call a meeting; nothing here runs in a frame.
   */
  const meet = (m: Minion) => {
    const told = onMeetRef.current;
    if (!told) return;
    const n = ++meeting.current;
    void told(askOf(m)).then(
      (say) => {
        if (!say) return;
        const off = () => {
          const on = stageRef.current === "spotted" || stageRef.current === "intro";
          if (n !== meeting.current || !on || fighting.current || runRef.current.fight?.minion !== m.id) return;
          anim.current = null;
          setSaid(0);
          if (typeof say === "string") calledOff(say);
          else {
            const { run: next, over } = settle(runRef.current, P, false, say.left);
            lost(groupName(groupOf(P, m)), groupOf(P, m).length, next, over);
          }
        };
        // (Never before his "!" has had its beat: an answer that comes at once would snap you back as your walk stops, with no sign
        // of who stopped it.)
        const a = anim.current;
        const wait = a?.kind === "boss" ? a.t0 + DUNGEON_TOKENS.arrival.bangMs - performance.now() : 0;
        if (wait > 0) setTimeout(off, wait);
        else off();
      },
      () => undefined,
    );
  };

  const pick = (p: Piece) => {
    if (stageRef.current !== "idle" && stageRef.current !== "picked") return;
    setNote(null);
    if (picked === p) {
      setPicked(null);
      return setStage("idle");
    }
    setPicked(p);
    setStage("picked");
  };

  const moveTo = (to: Tile) => {
    const r = runRef.current;
    if (!picked || !glowRef.current.some((t) => same(t, to))) return;
    // (The token is spent and the walk worked out, up to a minion's sight: state.ts `startMove`.)
    const m = startMove(r, P, picked, to);
    if (!m) return;
    setRun(m.run);
    anim.current = { kind: "move", ...m.walk, t0: performance.now() };
    // (The pawn stays picked through its move: `landed`.)
    if (picked !== "pawn") setPicked(null);
    setStage("moving");
  };

  const onTap = (e: PointerEvent) => {
    const w = worldRef.current;
    const cv = canvasRef.current;
    // (While the boss speaks, a tap moves on to his next line.)
    if (stageRef.current === "intro") return sayNext();
    if (!w || !cv || (!running && stageRef.current !== "picked")) return;
    const box = cv.getBoundingClientRect();
    const sx = e.clientX - box.left;
    const sy = e.clientY - box.top;
    let t = w.tileAt(sx, sy);
    if (running) return t ? runTo(t) : undefined;
    if (!t || !glowRef.current.some((g) => same(g, t!))) {
      // (Far up the path a tile is small on a phone: a tap within a thumb's reach of a glowing tile's middle takes it.)
      let best = TAP_SLACK * TAP_SLACK;
      t = null;
      for (const g of glowRef.current) {
        const p = w.screenOf(g.c, g.r);
        const d = p ? (p.x - sx) ** 2 + (p.y - sy) ** 2 : Infinity;
        if (d < best) ((best = d), (t = g));
      }
    }
    if (t) moveTo(t);
    else {
      // (A tap anywhere else puts the token back.)
      setPicked(null);
      setStage("idle");
    }
  };

  /**
   * The minion has walked up beside you: its fight starts with no card (Eric, Dec 19: "no popup with an ok, they spot you and run up then
   * the match loads"). The bosses' default transition (town/shops/intro.ts `startWipe`, the flash and the black bands) covers the screen,
   * the match loads under it (`onFight`: the host keeps the maze until the battle is set and drawn), and it slides off the board. Read
   * from refs only: the frame loop calls it.
   */
  // (Its own kind's boss, once that kind has its battle kit: state.ts `bossOf`.)
  const maiaOf = (m: Minion) => (m.side ? Math.max(m.maia, DUNGEON_TOKENS.sideMaiaMin) : m.maia);
  // (A pair's fight: the first of the two in the place's order is `minion`, the top board; the other is `pair`, the bottom one.)
  const askOf = (spotted: Minion): FightAsk => {
    const [m, o] = groupOf(P, spotted) as [Minion, Minion | undefined];
    return { minion: m, bossId: bossOf(m), maia: maiaOf(m), theme: themeOf(m, P.maze), run: { id: runRef.current.id, lives: runRef.current.lives }, ...(o ? { pair: { minion: o, bossId: bossOf(o), maia: maiaOf(o) } } : {}) };
  };
  const fight = () => {
    const f = runRef.current.fight;
    const m = f && P.minions.find((x) => x.id === f.minion);
    // (Held: the effect above starts it once the hold is over.)
    if (!m || fighting.current || holdRef.current) return;
    fighting.current = true;
    const ask = askOf(m);
    void (async () => {
      const first = await beforeFightRef.current?.(ask);
      if (first === "cancel" || first === "card") {
        fighting.current = false;
        if (first === "cancel") calledOff(t(running ? "dungeon.stepBack" : "dungeon.moveBack"));
        return;
      }
      toFight.current = true;
      const cover = (await wipeModule().catch(() => null))?.startWipe(m.boss ? BOSS_WIPE : WIPE) ?? null;
      try {
        await cover?.covered;
        await onFightRef.current(ask);
      } finally {
        await cover?.out();
        fighting.current = false;
      }
    })();
  };
  /**
   * The boss's intro (stage "intro"): his lines one at a time in a bubble over his head, each for `arrival.lineMs` or until a tap, then
   * his fight starts as any minion's does. The bubble's place is worked out once, as he starts to speak (the camera is still).
   */
  const sayNext = () => {
    if (stageRef.current !== "intro") return;
    if (said + 1 < (boss?.intro?.length ?? 0)) return setSaid(said + 1);
    setStage("fight");
    fight();
  };
  useEffect(() => {
    if (stage !== "intro") return;
    const t = setTimeout(sayNext, DUNGEON_TOKENS.arrival.lineMs);
    return () => clearTimeout(t);
  }, [stage, said]);
  useLayoutEffect(() => {
    const w = worldRef.current;
    if (stage !== "intro" || !w || !boss) return setSayAt(null);
    setSayAt(w.screenOf(boss.c, boss.r, w.bossTall));
  }, [stage]);
  useEffect(() => {
    if (stage !== "done" || !boss || !run.beaten.includes(boss.id) || !prize || asked.current) return;
    asked.current = true;
    let alive = true;
    let said = 0;
    void prize().then(
      (line) => {
        if (!alive) return;
        setWon(line);
        said = window.setTimeout(() => onPrizeSaid?.(line), DUNGEON_TOKENS.unlockNoticeMs);
      },
      () => undefined,
    );
    return () => {
      alive = false;
      clearTimeout(said);
    };
  }, [stage]);
  const restart = () => {
    meeting.current++;
    asked.current = false;
    setWon(null);
    anim.current = null;
    const r = newRun(P, testSeed());
    walker.current.standOn(r.at);
    setRun(r);
    checkpoint();
    setPicked(null);
    setNote(null);
    setPop(null);
    setSaying(false);
    setStage("idle");
  };

  // (Tests: the run, your figure as last drawn (`figure`: pawn, dressed or ride; idle or move; its frame and view), the glowing tiles, where a tile is on the page, the minimap's paints, the forest's overdraw and the draws, and our part of the last frames.)
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__dungeonTokens = () => {
      const r = runRef.current;
      return { ready, rows: P.d, said: stageRef.current === "intro" ? said + 1 : 0, swirl: scene.current.swirl.a, act: bossAt >= 0 ? scene.current.minions[bossAt]!.act : "", bang: bossAt >= 0 && scene.current.minions[bossAt]!.bang, bossShown: bossAt >= 0 && scene.current.minions[bossAt]!.show, streams: !!worldRef.current?.hasStreams, storm: Math.max(0, blown.current), flakes: Math.round((worldRef.current?.engine.flakes ?? 0) * (worldRef.current?.engine.snowShare ?? 0)), stage: stageRef.current, you: r.fight?.at ?? r.at, cam: { ...scene.current.cam }, glow: glowRef.current, beaten: r.beaten, fight: r.fight, tokens: r.tokens, lives: r.lives, opened: r.opened, seen: [...r.seen].filter((x) => x === "1").length, trail: [...r.trail].filter((x) => x === "1").length, last: r.last, roll: r.roll, grabbed: r.grabbed, figure: worldRef.current ? { ...worldRef.current.youShown } : null, wallShown: scene.current.wall.show, wild: !!P.wall && (scene.current.minions[P.minions.findIndex((m) => m.id === P.wall!.guard)]?.spot ?? -1) >= 0, wallDown: !!r.wallDown };
    };
    w.__dungeonTile = (c: number, r: number) => {
      const p = worldRef.current?.screenOf(c, r);
      const box = canvasRef.current?.getBoundingClientRect();
      return p && box ? { x: box.left + p.x, y: box.top + p.y } : null;
    };
    w.__dungeonMap = () => ({ paints: minimap.current?.paints ?? 0, tiles: minimap.current?.tiles ?? 0 });
    w.__dungeonFill = () => {
      const g = worldRef.current;
      if (!g) return null;
      const { calls, triangles } = g.engine.stats();
      return { ...g.fill(), calls, triangles };
    };
    w.__dungeonFrames = (reset = false) => {
      if (reset) return void (frames = 0);
      const xs = Array.from(ours.subarray(0, Math.min(frames, FRAMES))).sort((a, b) => a - b);
      return { n: xs.length, mean: xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length), p95: xs[Math.floor(xs.length * 0.95)] ?? 0, max: xs[xs.length - 1] ?? 0 };
    };
    return () => {
      delete w.__dungeonTokens;
      delete w.__dungeonTile;
      delete w.__dungeonMap;
      delete w.__dungeonFrames;
      delete w.__dungeonFill;
    };
  }, [ready, P, said]);

  const busy = stage !== "idle" && stage !== "picked";
  /** A test switch: `?allpieces`, every piece usable whatever the roll (the tests' walks through the maze with any piece). */
  const allPieces = testParams().has("allpieces");
  const line =
    (elsewhere ? savedElsewhere() : note) ??
    (stage === "picked"
      ? picked === "pawn"
        ? t("dungeon.linePawn")
        : t("dungeon.linePicked")
      : stage === "moving"
        ? running
          ? t("dungeon.lineRun")
          : " "
        : fightMinion?.boss && (stage === "spotted" || stage === "intro")
          ? // (The maze's own words while he arrives, so the box is never an empty bar: who it is isn't said before he has shown himself.)
            ((stage === "intro" ? fightMinion.notes?.speaks : fightMinion.notes?.seen) ?? " ")
          : stage === "spotted" || stage === "fight"
          ? `${t(fightMinion?.boss ? "dungeon.ready" : "dungeon.spotted", { name: fightName ?? t("dungeon.aMinion"), foes: fightMinion ? groupOf(P, fightMinion).length : 1 })}${running ? "" : ` ${stakes(run.lives)}`}`
          : stage === "done"
            ? t("dungeon.lineDone")
            : stage === "wall" || (stage === "idle" && byWall(P, board, run.at))
              ? t("dungeon.wallNote")
              : running
              ? t("dungeon.lineRun")
              : told
              ? t("dungeon.lineTap")
              : t("dungeon.lineRoll"));

  freeRef.current = !asking && !hold && !askOver && !breaking && !himUp;
  if (over) over.current = stage === "done";
  useEffect(() => {
    if (!asking) onSettled?.();
  }, [asking, result?.n]);
  return (
    <div class={framed ? "dt-root in-frame" : "dt-root"} data-testid="dungeon-tokens" data-ready={ready ? "1" : "0"} data-drawn={drawn ? "1" : "0"} data-stage={stage}>
      {/* (The maze's own box, under the bar and never behind it: Chromium cuts as much off a WebGL canvas's foot as an opaque bar covers of
          its top (seen Dec 22). What's placed over a tile, the "!" and the boss's bubble, is in it too.) */}
      <div class="dt-view">
        {/* (A canvas a place: a world's dispose gives its WebGL context up for good, so a world built again needs a new one.) */}
        <canvas key={open ? "whole" : "short"} ref={canvasRef} class="dt-canvas" onPointerUp={onTap} />
        {storm && <div ref={veilRef} class="dt-storm" aria-hidden="true" />}
        {boss && (
          <div ref={bangRef} class="dt-bang" data-testid="dt-bang" aria-hidden="true" hidden>
            <span>!</span>
          </div>
        )}
        {stage === "intro" && boss?.intro && sayAt && (
          <p key={said} class="dt-say" role="status" data-testid="dt-say" data-line={said + 1} style={{ left: `${sayAt.x}px`, top: `${sayAt.y}px` }} onPointerUp={sayNext}>
            {boss.intro[said]}
          </p>
        )}
      </div>
      <header class="dt-top">
        {/* (The town's bar and its buttons, `.fd-icon-btn`, each with its word: Eric, Dec 22, "nobody can see that".) */}
        <button type="button" class="fd-icon-btn dt-back" aria-label={t("common.back")} onClick={onLeave}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" />
          </svg>
          <span class="dt-back-word"><Fit k="common.back" /></span>
        </button>
        <h1 class="dt-title"><Fit k="dungeon.title" /></h1>
        <button type="button" class="fd-icon-btn dt-over" disabled={asking} aria-haspopup="dialog" onClick={() => setAskOver(true)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M4.5 12a7.5 7.5 0 1 0 2.4-5.5" />
            <path d="M4 3.5v4.2h4.2" />
          </svg>
          <Fit k="dungeon.startOver" hold />
        </button>
      </header>
      {slot && createPortal(<DungeonTools onMap={() => setMapOpen(true)} mapDisabled={mapOpen || covered} />, slot)}
      <p class="dt-line" data-testid="dt-line">
        {failed ? t("dungeon.noLoad") : line}
      </p>
      <button type="button" class="dt-map" style={{ width: `calc(var(--dt-map-px) * ${MAP_SPAN})`, height: `calc(var(--dt-map-px) * ${MAP_SPAN})` }} aria-label={t("dungeon.openMap")} onClick={() => setMapOpen(true)}>
        <canvas ref={mapRef} style={{ width: `calc(var(--dt-map-px) * ${P.w})`, height: `calc(var(--dt-map-px) * ${P.d})` }} />
      </button>
      {running && (
        <div class="dt-keys">
          <WalkPad />
        </div>
      )}
      {!running && <div class="dt-tray" role="group" aria-label={t("dungeon.yourTokens")}>
        {PIECES.map((p) => {
          const count = p === "king" ? null : run.tokens[p];
          // (Only the pawn and the lit piece can be used; the rest show greyed in place. `?allpieces`, a test switch: every piece.)
          const can = allPieces ? canSpend(run.tokens, p) && reachable(p, run.at, P, board, run.last).length > 0 : usable(run, P, p);
          return (
            <button
              key={p}
              type="button"
              class={`dt-token${picked === p ? " dt-on" : ""}${p === run.roll ? " dt-rolled" : ""}`}
              data-piece={p}
              disabled={busy || asking || !can}
              aria-pressed={picked === p}
              aria-label={`${t(NAMES[p])}, ${count === null ? t(p === "king" ? "dungeon.alwaysFree" : "dungeon.unlimited") : count}`}
              onClick={() => pick(p)}
            >
              {/* (Keyed by the roll's seed, so the lit piece pops each time it's lit.) */}
              <span key={p === run.roll ? run.seed : p} class={`dt-piece dt-${p}`} />
              <span class="dt-count">{count === null ? "∞" : `×${count}`}</span>
            </button>
          );
        })}
        <span class="dt-life" role="img" aria-label={livesLabel(run.lives)}>
          {Array.from({ length: DUNGEON_TOKENS.lives }, (_, i) => (
            <svg key={i} class={i < run.lives ? undefined : "dt-used"} viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.7 1.2 5.3 3.1 1.6-1.9 3.1-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" />
            </svg>
          ))}
        </span>
      </div>}
      {pop && (
        <p key={pop.n} class="dt-pop" role="status" data-testid="dt-pop" style={{ animationDuration: `${pop.ms ?? DUNGEON_TOKENS.popMs}ms` }} onAnimationEnd={() => (setPop(null), setSaying(false))}>
          {pop.text}
        </p>
      )}
      {/* (Never as you move, meet someone or read a card or a pop-up: he waits until you stand still.) */}
      {wall?.champion && <SnowmanWon got={wall.champion} up={drawn && !cover && !asking && !hold && !covered && !mapOpen && !askOver && !saying && !pop && (stage === "idle" || stage === "picked")} onUp={setHimUp} onSeen={wall.onChampionSeen} />}
      {/* (Until the maze's first frame is drawn: the app's loading view over the bare sky, under the bar.) */}
      {!drawn && !cover && !failed && (
        <div class="dt-loading">
          <PageLoading />
        </div>
      )}
      {askOver && (
        <div class="mm-scrim" onClick={() => setAskOver(false)}>
          <Confirm
            heading={t("dungeon.startOverAsk")}
            note={t("dungeon.startOverNote")}
            go={t("dungeon.startOver")}
            onCancel={() => setAskOver(false)}
            onGo={() => {
              setAskOver(false);
              restart();
            }}
          />
        </div>
      )}
      {cover && <div class="dt-cover" data-phase={cover} style={{ transitionDuration: `${DUNGEON_TOKENS.coverOutMs}ms` }} aria-hidden="true" />}
      {stage === "golden" && (
        <div class="dt-card" role="dialog" aria-label={t("dungeon.golden")}>
          <h2>{t("dungeon.goldenTitle")}</h2>
          <p>{wall?.present() ?? t("dungeon.goldenCrate")}</p>
          <button type="button" class="dt-go" onClick={() => setStage(runRef.current.done ? "done" : "idle")}>
            {t("dungeon.ok")}
          </button>
        </div>
      )}
      {stage === "wall" && wall && (
        <div class="dt-card" role="dialog" aria-label={t("dungeon.wallTitle")} data-testid="dt-wall">
          <h2>{t("dungeon.wallTitle")}</h2>
          <p>{wall.say()}</p>
          <div class="dt-row">
            <button type="button" class="dt-go" data-testid="dt-wall-break" disabled={!wall.can || breaking} onClick={breakIt}>
              <Fit k="dungeon.wallBreak" />
            </button>
            <button type="button" class="dt-go dt-quiet" onClick={() => setStage("idle")}>
              <Fit k="dungeon.notNow" />
            </button>
          </div>
        </div>
      )}
      {stage === "done" && (
        <div class="dt-card" role="dialog" aria-label={t("dungeon.end")}>
          <h2>{boss && run.beaten.includes(boss.id) ? t("dungeon.beatBoss", { name: boss.name }) : t("dungeon.madeIt")}</h2>
          {/* (Room for the longest line from the card's first frame: every line it can say lies under the one shown, unseen, so the
              card is as tall before the server answers as after. Eric: "nothing shifts"; the review of #1560, S5.) */}
          {boss && run.beaten.includes(boss.id) && prize && (
            <p class="dt-prize">
              {Object.values(prizeLines ?? {}).map((l) => (
                <span class="dt-prize-room" aria-hidden="true">
                  {l}
                </span>
              ))}
              <span data-testid="dt-prize">{won}</span>
            </p>
          )}
          <button type="button" class="dt-go" disabled={asking} onClick={restart}>
            <Fit k="dungeon.startOver" />
          </button>
        </div>
      )}
      {mapOpen && <OnTop close={() => setMapOpen(false)} />}
      {mapOpen && <BigMap place={P} run={run} onClose={() => setMapOpen(false)} />}
      <UnlockNotice />
    </div>
  );
}
