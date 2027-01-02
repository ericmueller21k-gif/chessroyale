import { restLine } from "./rest-words.ts";
import { t } from "./i18n/index.ts";
import { listed } from "./i18n/list.ts";
import { fromServer, loadServerWords } from "./i18n/server-line.ts";
import type { ComponentChildren } from "preact";
import { PageLoading } from "./components/PageLoading.tsx";
import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "preact/hooks";
import { type Activity, type InviteKind, type MatchmakingType, BUY_LINES, PLAYER_AGE, ageClosedLine, CROWD_MISSES, DICE_ITEM, guestMayMeet, playableBosses, RECLUSE_MUSIC, recluseChildFirst, SQUADS, botLevelMean, POWER_IDS, POWER_TEST_SWITCHES, WEAK_BOTS, bossDef, bossRatingShown, bossIdFromLink, CROWD_KNOCKOUTS, RAID_SETTINGS, bossPartySettings, soloPartySettings, type SoloBot, towerPartySettings, hiddenRoomSettings, santaMatchSettings, SANTA_MATCH, matchClockSettings, snowmanClockSeconds, snowmanMatchSettings, SNOWMAN_MATCH, HIDDEN_ROOM, raidBossElo, DEFAULT_SETTINGS, TWO_BOARDS, DRAW_RULES, QUICK_PACE, bestMoveOf, definedOnly, matchFeats, modeSettings, ownMoves, pausedLine, speedOption, startOption, type DrawRule, type FinalFormat, type ModeChoiceId, type Settings } from "@chessroyale/core";
import { bossInUrl, bossTierFromUrl, chosenBoss, guestBossLocked, chosenHomeMode, chosenMode, lobbyModeOf, prefetchBossAlone, raidInUrl, rememberBossPick } from "./screens/Home.tsx";
import { lastBoss } from "./boss-history.ts";
import { useRedrawOn } from "./hooks.ts";
import { BoardFoot } from "./board-foot.ts";
import { unlockAudio } from "./components/Countdown.tsx";
import { RaceTower } from "./components/RaceTower.tsx";
import { resetBoardsStrip } from "./components/TinyBoard.tsx";
import { enginePool, warmEngine } from "./engine.ts";
import { aloneFrame, cutLabel, elimination, isCrowd, isCrowdFifty, roundLive, scoreDp, towerView, type GameView } from "./game.ts";
import { NetMatch, forgetSeat, hasSeat, lobbyStatus, type LobbyGone, type LobbyResult } from "./net.ts";
import { cutFromCrowd, exitFor, exitMatch, exitNote, leftMazeFight, onExitMatch } from "./match-exit.ts";
import { noteCutLeave } from "./cut-reward.ts";
import { useRecluseTalk } from "./recluse-talk.ts";
import { ConfirmExit, MatchMenu, type MatchExit } from "./components/MatchMenu.tsx";
import type { AcAccept, AcExit } from "./screens/AutoChess.tsx";
import type { LeftHow } from "@chessroyale/chess";
import type { ChallengeResult, MatchChallengesOption } from "@chessroyale/core";
import type { Results, SoloMatch } from "./solo.ts";
import { FriendsLayer, HomeScreen, type HomeNotice } from "./screens/Home.tsx";
import { QuestsLayer } from "./components/QuestsOverlay.tsx";
import { QueueLine, QueueScreen } from "./screens/Queue.tsx";
import { PlayerProfileScreen } from "./screens/PlayerProfile.tsx";
import { showBanNotice } from "./components/FairPlay.tsx";
import { closeProfile, openProfile, profileBack, profileTarget, useProfileTarget, type ProfileTarget } from "./profile-nav.ts";
import { appDrawn, gameStep, holdStep, onAutoChess, pageBack, screenStep, stepTaken, syncStep, takeStep, viewId, viewOfAddress, viewOfStep, viewUnder, type FrontView } from "./front-steps.ts";
import { ShopScreen } from "./screens/Shop.tsx";
import { PageLayer, layerTakesPop } from "./components/PageLayer.tsx";
import { closeOnTop, OnTop, queueBack } from "./back-steps.ts";
import { goToRoom } from "./town/spot.ts";
import { closeSignUp, goSignUp, guestTap, openSignUp, setSignUpRoute } from "./signup-prompt.ts";
import { useTrialOver } from "./trial.ts";
import { turnProfile } from "./front-steps.ts";
import { PickName } from "./screens/PickName.tsx";
import { TrialEnded } from "./components/TrialEnded.tsx";
import { noteGameFinished } from "./first-games.ts";
import { beforeSignOut, postFor, KEPT_ELSEWHERE, KEPT_ENDED, KEPT_NOT_LOADED, account, accountLoading, askForEmailCode, askWhose, askForfeitFirst, keptSoloOpen, leftSoloLive, limitedGuest, loadAccount, mustSignInToPlayOnline, needsEmailForRanked, offerKeptSolo, onAccountChange, playerName, recordSoloResult, refreshProfile, reofferKeptSolo, setTestXp, showClosed, takeKeptSolo } from "./account.ts";
import { SoloKeep, clearKeptSolo, forfeitAsk, keptSoloFor, noteResuming, onKeptAnswers, takeCarriedResume, type KeptFight, type KeptSolo } from "./solo-kept.ts";
import { duelExit, leaveNotices } from "./ranked.ts";
import { STAYS, newEvent } from "./seen-once.ts";
import { maiaEarly } from "./boss-brain.ts";
import { adminTools } from "./admin-tools.ts";
import { rushOnHome } from "./rush/HomeCard.tsx";
import { difficultyElo, difficultyMaia } from "./boss-difficulty.ts";
import { setLiveBusy, setLiveDoing, startLive } from "./live.ts";
import { DuelScreen } from "./components/DuelScreen.tsx";
import { focusFor } from "./scoresheets/focus.ts";
import { inviteToast, onFriendsChange, setInviteHost } from "./friends.ts";
import { busyChanged, holdTutorials, setBusy } from "./tutorial/open.ts";
import { FriendsScreen } from "./screens/Friends.tsx";
import { SettingsScreen } from "./screens/Settings.tsx";
import { COMPUTER as TOWN_FRAMED, TownPage, WorldFrame, type BotGameAsk, type Stand } from "./town/TownPage.tsx";
import { keptAskUp } from "./components/GameInProgress.tsx";
import { LeaveTownConfirm, TOWN_BACK_TO, requestWaiting, type LeaveTo } from "./town/LeaveTown.tsx";
import { setGoodbyeFrom } from "./town/goodbye.ts";
import { ColosseumPage } from "./colosseum/ColosseumPage.tsx";
import { loadKeptPair, keptPairGame } from "./two-boards-kept.ts";
import type { TwoBoardMatch, TwoBoardOptions } from "./two-boards.ts";
import { onTwoBoards, startTwoBoardMatch, testOpponents } from "./two-boards-start.ts";
import { TWO_BOARD_LINES } from "./two-boards-lines.ts";
import { FloorPlay, askFloor, floorOutcome, forgetPartyFloor, keepPartyFloor, loadKept, onEnterFloor, partyFloorOf, partyFloorTheme, type FloorEntry, type RunKind } from "./tower.ts";
import { joinTowerParty, onEnterPartyFloor, onTowerParty, onTowerPartyOver, partyMates, towerParty, type PartyFloorEntry } from "./tower-party.ts";
import type { TowerBack } from "./town/Town.tsx";
import { Logo } from "./components/FrontDoor.tsx";
import { LadderScreen } from "./screens/Ladder.tsx";
import { EventLoading, NoEvents, EventPage, PastPage } from "./events/EventsUI.tsx";
import { currentEvent, pullNow, useEvents, yourLiveGame } from "./events.ts";
import { FrontFrame, GameFrame, type FrontNav, type FrontPage } from "./components/FrontMenu.tsx";
import { showAwayNote } from "./components/AwayNote.tsx";
import { FriendToast } from "./components/Friends.tsx";
import { useAccount } from "./screens/Profile.tsx";
import { LandingScreen } from "./screens/Landing.tsx";
import { handbookPathOf, leaveLink } from "./handbook/route.ts";
import { useMedia, WIDE } from "./components/QuickChat.tsx";
import { LobbyChat } from "./components/LobbyChat.tsx";
import { queuedSquads } from "./move-replay.ts";
import { PartyClient, SquadsClient, createParty, crowdMates, crowdPartyScreen, crowdPassFor, currentParty, currentSquads, forgetParty, forgetSquads, markCrowdPartyScreen, partyStatus, rememberCrowdPass, squadsQueue, squadsSeat, squadsStatus, squadsTestLobby } from "./squads.ts";
import { squadsExit, squadsWaiting } from "./screens/squads-exit.ts";
import { lazyGroup, worded } from "./lazy.tsx";
import { dropShell, markHome, onlySplash } from "./shell.ts";
import { heardNow } from "./link.ts";
import { keepingPage, keptPage, BackPage, GameWait, TOWER_PAGE, autoChessCode } from "./match-wait.tsx";
import { PartySheet } from "./screens/SquadsParty.tsx";
import { CrowdPartyScreen } from "./screens/CrowdParty.tsx";
import { BotDuel, DuelQueue, NetDuel, duelStatus, forgetDuel, keptDuel, savedDuelQueue, setRanked1v1Starter, startRanked1v1, type DuelSession } from "./duel.ts";
import { confirmLeaveSearch, keepInQueue, saveAwayLobby, savedAwayLobby, searchFoundAlert, searchSlots, setAwaySearch, type AwaySearch } from "./search.ts";
import { chosenBotLevel } from "./components/BotLevelBox.tsx";
import { clockShown } from "./clock-text.ts";
import { isPageHidden, measureSound, play } from "./sound.ts";
import { bossMusic, recluseMusic, themeKnown, type MusicBattle } from "./music.ts";
import { birdieMusic } from "./birdie-music.ts";
import { breadcrumbs, noteWhere } from "./problems.ts";
import { useWakeLock } from "./wake-lock.ts";
import { debugSwitch, queuePool, spareSwitch, testParams, testSwitchesAllowed, unlimitedSwitch } from "./test-switches.ts";
import type { FightAsk, FightResult } from "./dungeon-tokens/DungeonTokens.tsx";
import { dungeonOpen } from "./town/dungeon-gate.ts";
import { forgetHiddenFight, keptHiddenFight } from "./town/hidden-fight.ts";
import { keepFightResult, keepMazeMatch, keptFightResult, keptMazeMatch, type KeptMazeMatch } from "./dungeon-tokens/kept-result.ts";
import { SANTA_ASK_KEEP_MS, SANTA_PRIZE_LINES, SANTA_REFUSED_LINES, askSantaMatch, santaJustUnlocked, santaPrizeLine, santaPrizeNow, type SantaFought } from "./dungeon/holiday/santa-match-net.ts";
import { SNOWMAN_REFUSED_LINES, askSnowmanMatch, breakWallNow, championSeen, presentLine, questAfterWin, snowClockAsked, snowmanQuestNow, wallCan, wallSay, wonLine, type SnowmanQuest } from "./dungeon/holiday/snowman-net.ts";
import { challengeIds, challengesSwitch } from "./challenge-start.ts";
import { showUnlockNotice, strangerUltsNow } from "./unlocks.ts";
import { evalBarOn, practiceOn } from "./prefs.ts";
import { noteSoloBattle, resumeSoloBattle, soloBattleId } from "./boss-tokens.ts";
import { noteFloorGame, noteSoloGame, postingSoloResult, resumeSoloGame, settleSoloXp, soloGameId, soloTestGame, type SoloGameWatch } from "./xp.ts";
import { soloFormsBeaten } from "./public-profile.ts";
import { partyMayMeet } from "./solo-party.ts";
import { isPaused, pausedBosses } from "./status.ts";
import { kingSay, type KingCue } from "./godKing.ts";
import { championFile, useBattleChampion } from "./champion-load.ts";
import { PlayedIn, playedMatch } from "./board/played.ts";
import { battleScreens, focusScreen, game, searchOnceDrawn } from "./lazy-game.ts";
import { dropPlace, reloadOnTap, setPlace, setStart, takePlace } from "./stale.ts";

// Off the first load (Nov 10, phone load: home starts fast), each its own chunk: a match's screens (preloaded when play is
// near), solo play with its runner and the boss rules, the Handbook and Auto chess (loaded on entry).
const FinalScreen = game.screen("FinalScreen");
const LobbyScreen = game.screen("LobbyScreen");
const OpeningGrid = game.screen("OpeningGrid");
const PlayScreen = game.screen("PlayScreen");
const PhaseChangeScreen = game.screen("PhaseChangeScreen");
const SimulScreen = game.screen("SimulScreen");
const RecluseCutscene = game.screen("RecluseCutscene");
const ResultsScreen = game.screen("ResultsScreen");
const RevealScreen = game.screen("RevealScreen");
const CrowdCut = game.screen("CrowdCut");
const CrowdReveal = game.screen("CrowdReveal");
const WatchScreen = game.screen("WatchScreen");
const WhyCut = game.screen("WhyCut");
const VoteScreen = game.screen("VoteScreen");
const BossScreen = game.screen("BossScreen");
const TwoBoardsScreen = game.screen("TwoBoardsScreen");
const SpectateScreen = game.screen("SpectateScreen");
const StageBreakScreen = game.screen("StageBreakScreen");
const SquadsQueue = game.screen("SquadsQueue");
const SquadsScreen = game.screen("SquadsScreen");
// (A piece inside the match screen, so nothing shows until the chunk is here; in a match it always is.)
const DashTap = game.screen("DashTap", null);
const DuelWatch = game.screen("DuelWatch");
/**
 * A computer's scoreboard beside the match (here, not with the match's screens: it waits for its words, i18n/). Drawn only in a window
 * with its column (styles.css, .tower-side): a phone has its own list under the board, and drew this one too, out of sight (Dec 24).
 */
export const SideTower = worded(({ match }: { match: GameView }) => {
  const wide = useMedia(WIDE);
  if (!wide) return null;
  const v = towerView(match);
  return (
    <>
      {v.teamLabel && <div class="tower-team">{v.teamLabel}</div>}
      <RaceTower standings={v.standings} cutoff={v.cutoff} done={roundLive(match) ? match.done : undefined} cutLabel={cutLabel(match)} floats={match.chat?.floats()} bank={!match.simul} avg={!match.settings.raid || !!match.hiddenRoom} marks dp={scoreDp(match.settings)} pin={isCrowdFifty(match)} room={!!match.hiddenRoom} />
    </>
  );
}, ["match"], null);

/** You're out, and the rest is played without a screen. `exit`: your place stands, so you can see it now rather than wait for the rest. */
const PlayingOut = worded(({ stage, round, exit }: { stage: number; round: number; exit: boolean }) => (
  <div class="screen center">
    <h1>{t("match.playingOut")}</h1>
    <p class="muted">{t("match.stageRound", { n: stage + 1, round: round + 1 })}</p>
    {exit && (
      <button type="button" class="btn btn-secondary leave-match" onClick={exitMatch}>
        {t("match.skipToResult")}
      </button>
    )}
  </div>
), ["match"]);

/**
 * Solo play (solo.ts: the match runner, chess.js's whole game, the boss rules): loaded as play is near, or as it starts. After the
 * bosses' art it shares with the match's screens, so it isn't one long task (match-load.ts).
 */
const solo = lazyGroup(() => import("./match-load.ts").then((load) => load?.loadSolo()), ["boss", "tower"]);
// (Until their chunk is here, the loading view in the page's own column: Eric, Dec 17.)
const pageLoading = (
  <div class="screen">
    <PageLoading />
  </div>
);
const HandbookScreen = lazyGroup(() => import("./screens/Handbook.tsx"), ["handbook"]).screen("HandbookScreen", pageLoading);
const SoundtrackScreen = lazyGroup(() => import("./screens/Soundtrack.tsx"), ["soundtrack"]).screen("SoundtrackScreen", pageLoading);
const RushScreen = lazyGroup(() => import("./rush/Start.tsx")).screen("RushScreen", pageLoading);
const BenchScreen = lazyGroup(() => import("./bench/Bench.tsx")).screen("BenchScreen", pageLoading);
const AutoChessScreen = lazyGroup(() => import("./screens/AutoChess.tsx"), ["autochess", "boss", "duel", "match"]).screen("AutoChessScreen", <GameWait code={autoChessCode()} else={pageLoading} />);
/** How long the maze's wipe waits for Santa's refereed match to come up before it lifts anyway (ms). */
const SANTA_JOIN_WAIT_MS = 12_000;
/** Every line the maze's end card can say of the Claus Crate: the card keeps room for the longest from its first frame. */
/** The token dungeon (Dec 18; for anyone signed in while it's open, /dungeon-tokens: docs/areas/dungeon-tokens.md). */
const DungeonTokensScreen = lazyGroup(() => import("./dungeon-tokens/DungeonTokens.tsx"), ["dungeon"]).screen("DungeonTokensScreen", pageLoading);
/** A solo start as a reload keeps it (startSolo's own words; stale.ts `setStart`). */
type SoloStart = { mode?: ModeChoiceId; fill?: boolean; botLevel?: number | "random"; party?: readonly SoloBot[]; matchChallenges?: MatchChallengesOption };
/** What a start came to: a match on, the game's code not loaded, or no start (solo resting, the player's Cancel). */
type Started = "on" | "load" | "off";
/** A solo match (SoloMatch, solo.ts), told apart without loading its chunk. */
const isSolo = (m: unknown): m is SoloMatch => !!(m as { isSolo?: boolean } | null)?.isSolo;

/**
 * A solo match's result as its post takes it (POST /api/results, recordSoloResult; all but its game's id), from its result: the result
 * screen's, or `decided`'s from the moment the game is decided (the same).
 */
function soloResult(solo: SoloMatch, phase: Results) {
  const me = solo.standings().find((s) => s.isYou);
  const runner = solo.runner;
  const raid = !!solo.settings.raid;
  // A boss battle shares its result among those still standing (as online); otherwise the team's game.
  const feats = me ? matchFeats(runner.player(me.id), solo.settings.knockoutsPerStage.length, runner.boss, raid) : null;
  const bossResult = phase.bossResult;
  // You resigned: a loss (on your team's record, or against the boss), and you didn't see a boss battle through.
  const how = phase.left?.how;
  const resigned = how === "resigned" || how === "afk";
  const mode: "classic" | "crowd" | "boss" = raid ? "boss" : solo.settings.mode;
  const placement = phase.placement;
  const teamWon = resigned
    ? me?.team || runner.boss
      ? false
      : null
    : bossResult
    ? feats?.survived && bossResult !== "draw"
      ? bossResult === "crowd"
      : null
    : phase.gameWinner === undefined || !me?.team
      ? null
      : phase.gameWinner === me.team;
  // (A fight against the Hidden Boss (Boss alone): how many of his forms it beat, for the profile's match history (soloFormsBeaten, as
  // online). The server holds it to what it can check: won, all three.)
  const formsBeaten = soloFormsBeaten(mode, runner.boss, teamWon, phase.simul);
  // XP (Nov 9): the server's clock times the game (its id from the start); your moves, the win, a resign and a test switch are this
  // device's word, which can only lower it. The answer's XP goes to the result screen's box (xp.ts).
  return {
    mode,
    placement,
    players: solo.totalPlayers,
    team: me?.team ?? null,
    teamWon,
    avgScore: me?.avg ?? null,
    rating: me?.rating ?? null,
    brilliant: solo.moves.filter((m) => m.brilliant).length,
    bestMove: bestMoveOf(solo.moves),
    ...feats,
    ...(resigned && feats?.strikes !== null && feats?.strikes !== undefined ? { survived: false } : {}),
    ...(formsBeaten !== null ? { formsBeaten } : {}),
    evalBar: evalBarOn(),
    // (Every turn you took: a turn you called the God King to play counts, a missed one doesn't. Eric, Nov 21: ownMoves.)
    moves: ownMoves(solo.moves),
    won: !resigned && (mode === "classic" ? placement === 1 : teamWon === true),
    resigned: how === "resigned",
    // (Removed for idling: "No XP: you were removed from the match.", as online. Review m6.)
    left: how === "afk",
    test: soloTestGame(practiceOn()),
    ...(solo.tower ? { tower: true } : {}),
    // (Solo's party: its bots could carry the win, so it moves no boss-win quest. Dec 17, core soloQuestMode.)
    ...(solo.settings.soloParty?.length ? { party: true } : {}),
    // (The boss's strength as he played: Boss alone's Maia, else his rating. Fair play's boss results guard weighs a win against it:
    // server fairplay-bosses.ts.)
    ...(raid && runner.boss ? { bossLevel: bossRatingShown(runner.boss.elo, solo.settings) } : {}),
    // (The game itself, for the server to replay before it pays: Dec 3, SoloMatch.soloLog.)
    log: solo.soloLog(),
  };
}

/**
 * A solo game as xp.ts watches it for your SOLO_ABANDON.minMoves-th own move: its loss row's facts as its result would give them;
 * its result from the moment it's decided (to keep on the device before any end moment plays); the page going (SoloMatch.endOnHide).
 */
/** The random boss fights played while the 1 v 1 search goes on (App's bossWaitRef): nothing of them is recorded. */
const waitingBattles = new WeakSet<object>();

const soloWatch = (m: SoloMatch): SoloGameWatch => ({
  get moves() {
    return m.moves;
  },
  subscribe: (f) => m.subscribe(f),
  over: () => m.phase.kind === "results",
  result: () => (m.decided ? soloResult(m, m.decided) : null),
  hide: () => m.endOnHide(),
  facts: () => {
    const raid = !!m.settings.raid;
    const boss = m.runner.boss;
    return {
      mode: raid ? "boss" : m.settings.mode,
      players: m.totalPlayers,
      team: m.standings().find((s) => s.isYou)?.team ?? null,
      bossId: boss?.id ?? null,
      bossElo: raid && boss ? (boss.tier ?? boss.elo) : null,
      // (As the result's bossLevel: a game left after the mark is its loss for fair play's boss results guard, server xp.ts.)
      bossLevel: raid && boss ? bossRatingShown(boss.elo, m.settings) : null,
    };
  },
});

/**
 * A solo boss battle (Boss alone, a Solo raid) kept on this device after every step, so a reload offers Resume or Forfeit (step 2,
 * Nov 22; solo-kept.ts). Never the Hidden Boss (his forms and phase 2 aren't in the runner's snapshot): his game is never written.
 * `ids`: a resumed game's (the account and the server's ids, as kept); else they come with its start's answers. `lost`: another tab
 * took the game over (its Resume) or ended it: this tab's match stops (the review of #885, I1). `dungeon`: a token dungeon minion's fight.
 */
function keepSolo(m: SoloMatch, bots: boolean, lost: () => void, dungeon: KeptFight | undefined, at = Date.now(), ids?: { user: string; game: string; battle: string | null }): void {
  const watch = soloWatch(m);
  const keep = new SoloKeep({
    at,
    bots,
    settings: () => m.settings,
    facts: () => watch.facts(),
    boss: () => {
      const b = m.runner?.boss;
      return b && b.id !== "recluse" ? (b.id ?? null) : null;
    },
    lost,
    dungeon,
  });
  m.kept = keep;
  if (ids) return keep.ready(ids.user, ids.game, ids.battle);
  void Promise.all([soloGameId(m), soloBattleId(m)]).then(([game, battle]) => {
    const user = account().profile?.user.id;
    if (game && user) keep.ready(user, game, battle);
  });
}

/** A floor's carried items with a Dice Block of yours added when you carry none (the refilling test switch only: unlimitedSwitch). */
function withTestDice(items: Settings["towerItems"]): NonNullable<Settings["towerItems"]> {
  const list = items ?? [];
  return list.some((i) => i.item === DICE_ITEM && i.holder === "you") ? list : [...list, { item: DICE_ITEM, holder: "you" }];
}

/**
 * A match's settings: the mode and the choices made on the home screen, plus playtest overrides from the URL, e.g.
 * ?rounds=4&clock=15&draw=weighted (test switches: only for those allowed them, test-switches.ts; else ignored).
 * `matchBoss`: a Solo raid (you and bots): its strength is matched to you, with no difficulty on top; its boss is the
 * Boss raid screen's pick, as Boss alone's is.
 */
/** A solo game's "again": the same bots (a Solo raid's, home's Bot level) or the same party (solo's party, its bots and their ratings). */
function soloAgain(s: Settings, filled: boolean): { fill: boolean; botLevel?: number | "random"; party?: readonly SoloBot[] } {
  if (s.soloParty?.length) return { fill: false, party: s.soloParty };
  return { fill: filled, ...(s.botLevel !== undefined ? { botLevel: s.botLevel } : {}) };
}

function overridesFromUrl(modeId?: ModeChoiceId, matchBoss = false): Partial<Settings> {
  const q = testParams();
  const n = (k: string) => (q.has(k) ? Number(q.get(k)) : undefined);
  const draw = q.get("draw") as DrawRule | null;
  const mode = modeId ?? chosenMode();
  const raid = mode === "raid";
  const crowd = mode === "crowd" || raid;
  // Testing, admins: Boss alone (a raid alone, the boss picked) may meet a boss hidden from players (the Hidden Boss).
  const hidden = raid && !matchBoss && adminTools();
  // ?format=team|boss|duel: skip the pre-game votes (for testing). Before the 50 v 50 rework it also played that ending; the rework
  // has none (crowdCuts), so there it only skips the votes (Strong plays), as the lobby's switch (lobby-options.ts).
  const format = q.get("format") as FinalFormat | null;
  const ending = !raid && modeSettings("crowd").crowdCuts?.length ? {} : { finalFormat: format, knockoutsPerStage: CROWD_KNOCKOUTS[format as FinalFormat] };
  const forced = crowd && format && format in CROWD_KNOCKOUTS ? { ...ending, augments: false } : {};
  // ?speed=bullet|blitz|rapid: that time control (for testing, with ?format=; old ids map over, unknown ones are Blitz).
  const speed = crowd ? (speedOption(q.get("speed"))?.patch ?? {}) : {};
  // ?start=normal|random|freestyle: that start (for testing, with ?format=, like ?speed=; an unknown id is Normal).
  const start = crowd && !raid ? (startOption(q.get("start"))?.patch ?? {}) : {};
  return {
    // The mode's own rules and pace first, then playtest overrides on top (only the ones that are set).
    // The boss raid: its own settings, and (solo) a boss a step above your rating.
    ...(raid
      ? {
          ...RAID_SETTINGS,
          // A step above your rating (a test link's ?boss=<tier> fixes it), plus the boss's own offset.
          bossFixedElo: bossTierFromUrl() || raidBossElo([account().profile?.rating ?? null]),
          // Boss alone and a Solo raid: the boss picked on the Boss raid screen ("" random). Random avoids your last.
          bossId: guestBossLocked(chosenBoss(hidden)) ? "" : chosenBoss(hidden),
          ...(hidden ? { bossHidden: true } : {}),
          // Boss alone: the difficulty chosen next to the boss picker (Very easy to Very hard) on top of that strength.
          bossDifficulty: matchBoss || bossTierFromUrl() ? 0 : difficultyElo(),
          // Boss alone: the difficulty's Maia rating, the boss's moves picked at it (BOSS_DIFFICULTY's `maia`).
          bossAloneMaia: matchBoss || bossTierFromUrl() ? 0 : difficultyMaia(),
          // The Stranger (Eric, Dec 17): the ultimates your tower climbs have won, each once (?ults=0 to 3, a test switch: how many).
          ...(strangerUltsNow() ? { strangerUlts: strangerUltsNow()!.length } : {}),
        }
      : // Testing: ?augments=0, no pre-game votes (a team final at the default clock).
        modeSettings(mode === "classic" ? "classic" : "crowd", { augments: q.get("augments") !== "0" })),
    // Testing: ?pace=quick, a shorter reveal and less settling in.
    ...(q.get("pace") === "quick" ? QUICK_PACE[crowd ? "crowd" : "classic"] : {}),
    ...definedOnly({
      roundsPerStage: n("rounds"),
      firstStageRounds: n("rounds"),
      // (The same rounds in every stage: the Crowd's own schedule, `stageRounds`, emptied.)
      stageRounds: n("rounds") ? [] : undefined,
      moveClockSeconds: n("clock"),
      finalMaxTurns: n("finalTurns"),
      // ?limit=N: the 50 v 50 rework's game ends after Black's move N (crowdMoveLimit, 60), the judge's verdict deciding (tests).
      crowdMoveLimit: crowd && !raid ? n("limit") : undefined,
      bossMaxMoves: n("bossMoves"),
      drawRuleByStage: draw && DRAW_RULES.includes(draw) ? [draw] : undefined,
    }),
    // (A test link's ?clock= gives Boss alone that clock instead of Boss Battle's 10 + 10: the tests of the clock and of a
    // missed move use it.)
    ...(n("clock") ? { bossAloneClock: false } : {}),
    ...forced,
    ...speed,
    ...start,
    // Any boss battle: not the boss you met last (when it's random); ?power= brings a boss power at once (tests).
    bossAvoid: lastBoss() ?? "",
    // Never a boss that's resting (a kill switch, status.ts): a solo game skips them as the server's lobbies do.
    // (A guest where sign-in is set up, Dec 2: a random boss is one of a guest's, the rest left out as a resting boss is.)
    ...(pausedBosses().length || limitedGuest() ? { bossesOff: [...pausedBosses(), ...(limitedGuest() ? playableBosses().filter((b) => !guestMayMeet(b.id)).map((b) => b.id) : [])] } : {}),
    ...(([...POWER_IDS, ...POWER_TEST_SWITCHES] as readonly string[]).includes(q.get("power") ?? "") ? { bossPowerTest: q.get("power")! } : {}),
    ...(raid ? {} : chosenBoss() && bossInUrl() ? { bossId: chosenBoss() } : {}),
    // Testing, Hollow: ?bulbs=N, Boss alone's strand starts with N bulbs out (3, 7 and 10 come fast); ?darkblock=2 or 3,
    // his first cover brings a block of that size too.
    ...(n("bulbs") !== undefined ? { hollowBulbsOut: n("bulbs") } : {}),
    ...(q.get("darkblock") === "2" || q.get("darkblock") === "3" ? { hollowBlockTest: Number(q.get("darkblock")) as 2 | 3 } : {}),
    // Testing, solo: ?mate=1, the boss mates you at once (1.f3 e5 2.g4, its move): its attack on your king, then the result.
    ...(q.get("mate") === "1" ? { bossMateTest: true } : {}),
    // Testing, solo: ?ult=0, the boss has no ultimate this battle (a test of his passive alone: the danger line can't bring it early).
    ...(q.get("ult") === "0" ? { bossNoUltTest: true } : {}),
    // Testing, solo: the boss never plays a move that ends the game while he has another (spareSwitch: on in every e2e page).
    ...(spareSwitch() ? { bossSpareTest: true } : {}),
    // Testing, solo: ?paint=1 or 2 (with ?boss=smudgy), his rook already hidden where your king can step into its line: a move the
    // board you see offers and the real board refuses ("A painted piece stops that move."). His moves are scripted: 1, the
    // rook steps like a pawn, then strikes; 2, it steps twice like a pawn (for your rook to take).
    ...(q.get("paint") === "1" ? { bossPaintTest: 1 as const } : q.get("paint") === "2" ? { bossPaintTest: 2 as const } : {}),
    // Testing, solo: ?win=1, you mate the boss at once (1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6, your move: Qxf7): a boss beaten.
    ...(q.get("win") === "1" ? { bossWinTest: true } : {}),
    // Testing, a Battle Tower floor carrying a piece item: ?item=1, it starts after 1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.Nf3 Nf6 and the item
    // lands as your first turn begins (chess tower-items.ts).
    ...(q.get("item") === "1" ? { towerItemTest: true } : {}),
    // (The Dice Block's test switch, Dec 6: ?dice=FACE or ?dice=MOVE comes up whenever it can land.)
    ...(q.get("dice") ? { towerDiceTest: q.get("dice")! } : {}),
    // (The Dice Block refilling, Eric's preview only: test-switches.ts unlimitedSwitch.)
    ...(unlimitedSwitch() ? { towerUnlimitedTest: true } : {}),
    // Testing, solo: ?cutscene=SECONDS (1 to 120), the Hidden Boss's cutscene in that long, sped up to fit (fitCutscene).
    ...(n("cutscene") !== undefined && n("cutscene")! >= 1 && n("cutscene")! <= 120 ? { cutsceneHoldMs: Math.round(n("cutscene")! * 1000) } : {}),
    // Testing, solo: ?carrots=N (0 to 5, with ?boss=hopper&power=carrotpatch), N of Chub & Chirp's carrots a step from
    // one of his pieces and out of your reach, the rest a step from yours and out of his: his spin on N (5: he wins).
    ...(/^[0-5]$/.test(q.get("carrots") ?? "") ? { bossCarrotTest: Number(q.get("carrots")) } : {}),
    // Testing, solo: ?seeds=N (0 to 10, with ?boss=gardener), N seeds at every watering of the hippo gardener's, whatever
    // the clock says (his meter shows N).
    ...(/^(?:[0-9]|10)$/.test(q.get("seeds") ?? "") ? { bossSeedTest: Number(q.get("seeds")) } : {}),
    // Testing, solo (with ?boss=tiger): ?balloon=<pawn|knight|bishop|rook|queen|fakequeen>, every balloon of the circus
    // tiger's that shape (never a dud but the fake queen, which always pops); ?stage=N (1 to 4), every balloon goes on N
    // stages blown (4: ready at once, so it lands or pops at the end of that same turn).
    ...(/^(?:pawn|knight|bishop|rook|queen|fakequeen)$/.test(q.get("balloon") ?? "") ? { bossBalloonTest: q.get("balloon") as NonNullable<Settings["bossBalloonTest"]> } : {}),
    ...(/^[1-4]$/.test(q.get("stage") ?? "") ? { bossStageTest: Number(q.get("stage")) } : {}),
    // Testing, solo (with ?boss=clown&power=stack): ?stack=N (0 to 8), Boingo's tower plays your run for you, N rows then a miss.
    ...(/^[0-8]$/.test(q.get("stack") ?? "") ? { bossStackTest: Number(q.get("stack")) } : {}),
    // Testing: ?weakbots=1, every bot plays loosely and people rank above bots (WEAK_BOTS), so a test's player surely
    // survives the cuts.
    ...(q.get("weakbots") === "1" ? WEAK_BOTS : {}),
    // Testing: ?afk=0, a 50 v 50 miss as before Nov 4 (CrowdMisses off: no pick made for it, the old miss score, nobody
    // removed for being away), for a test that idles on purpose (to be cut, or to watch the screens). Never for players.
    ...(q.get("afk") === "0" ? { crowdMisses: null } : {}),
    // Testing: ?laststand=0, the God King never makes his Last Stand (a test that leaves a piece to burn on purpose).
    ...(q.get("laststand") === "0" ? { lastStandFrom: 999 } : {}),
    // Testing, solo: ?boss=<id>&wip=1 meets a boss whose powers are built before its art is (placeholders show).
    ...(q.get("wip") === "1" && bossDef(bossIdFromLink(q.get("boss")))?.powers ? { bossId: bossIdFromLink(q.get("boss"))!, bossUnfinished: true } : {}),
  };
}

/** An invite link (/lobby/ABCDE) opens the join form with the code filled in (once we know the lobby is still open). */
const linkCode = location.pathname.match(/^\/lobby\/([A-Za-z2-9]{5})\/?$/)?.[1]?.toUpperCase();

/**
 * The online match this device is seated in (its lobby code), so opening the app from scratch puts you back in it, as
 * chess sites do. Forgotten when you leave on purpose (Leave, Cancel, Home), when it ends, or when it's gone.
 */
const CURRENT_KEY = "brc.current";
function currentMatch(): string | null {
  try {
    return localStorage.getItem(CURRENT_KEY);
  } catch {
    return null;
  }
}
function setCurrentMatch(code: string | null) {
  try {
    // (The newest game is the one to go back to.)
    if (code) forgetDuel();
    if (code) localStorage.setItem(CURRENT_KEY, code);
    else localStorage.removeItem(CURRENT_KEY);
  } catch {
    // No storage: no rejoining from a fresh start.
  }
}
/**
 * A lobby you stepped out of to browse, still queued in it (search.ts, this tab's): a reload on any page carries on with
 * it, as 1 v 1's search does.
 */
const awayLobby = savedAwayLobby();
/**
 * Opened from scratch at home with a 1 v 1 still being played: back into it. Before a 50 v 50's or Squads' seat, each of which forgets it
 * as you join one, so a 1 v 1 still kept is the newest. (Not over a search or a lobby this tab has gone on to since.)
 */
const duelRejoin = location.pathname === "/" && !awayLobby && !savedDuelQueue() ? keptDuel() : null;
/**
 * Loaded again during the Hidden Boss's summoning, before his fight's lobby gave you your seat: into the fight, from any page. A link in the
 * address wins (a Squads, party or 1 v 1 link; a lobby's own link is `linkCode`). Whose fight it is waits for the account (`fightIsMine`).
 */
const fightRejoin = (() => {
  if (linkCode || duelRejoin || /^\/(squads|boss\/party|1v1)(\/|$)/.test(location.pathname)) return null;
  const fight = keptHiddenFight();
  return fight && !hasSeat(fight.lobby) ? fight.lobby : null;
})();
/** The kept fight in this lobby is the signed-in account's, once the account is read. */
const fightIsMine = (code: string) =>
  new Promise<boolean>((ok) => {
    const off = onAccountChange(() => read());
    const read = () => {
      if (accountLoading()) return;
      off();
      ok(!!account().profile && !!keptHiddenFight(code));
    };
    read();
  });
/** Opened from scratch at home (not a link) with a seat in a match (or anywhere, stepped out of its lobby): check it's still on, and go back in. */
const rejoinCode = (() => {
  if (linkCode || duelRejoin) return null;
  const away = awayLobby?.kind === "crowd" ? awayLobby.code : null;
  if (location.pathname !== "/" && !away) return null;
  const code = away ?? currentMatch();
  return code && /^[A-Z2-9]{5}$/.test(code) && hasSeat(code) ? code : null;
})();

/**
 * Squads' links: a party's invite (/squads/party/CODE), a lobby to rejoin (/squads/CODE), a test lobby (/squads/test/pairs;
 * /squads/test or /squads/test/start: the whole tournament from the first vote, bots in every other seat at once).
 */
const partyLinkCode = location.pathname.match(/^\/squads\/party\/([A-Za-z2-9]{5})\/?$/)?.[1]?.toUpperCase();
/** Boss Battle's old party link (/boss/party/CODE): the Boss Battle screen (solo's party is bots since Dec 17; friends play in the Battle Tower). */
const bossPartyLinkCode = location.pathname.match(/^\/boss\/party\/([A-Za-z2-9]{5})\/?$/)?.[1]?.toUpperCase();
const squadsLinkCode = location.pathname.match(/^\/squads\/([A-Za-z2-9]{5})\/?$/)?.[1]?.toUpperCase();
const squadsTestStart = ((m) => (m ? (m[1] === undefined || m[1] === "start" ? "votes" : m[1]) : undefined))(location.pathname.match(/^\/squads\/test(?:\/(start|relay|pairs|final))?\/?$/)) as
  | "votes"
  | "relay"
  | "pairs"
  | "final"
  | undefined;
/** Opened from scratch at home with a seat in a Squads lobby (or its link): check it's still on, and go back in. */
const squadsRejoin = (() => {
  if (squadsLinkCode) return squadsSeat(squadsLinkCode) ? squadsLinkCode : null;
  if (linkCode) return null;
  if (awayLobby?.kind === "squads" && squadsSeat(awayLobby.code)) return awayLobby.code;
  if (location.pathname !== "/" || duelRejoin) return null;
  return currentSquads();
})();

/** This address's query without a town game's seat (`at=`), as it was written ("?debug", not "?debug="), or "". */
const searchWithoutSeat = () => location.search.replace(/([?&])at=[^&]*(&|$)/, "$1").replace(/[?&]$/, "");

/**
 * Ranked 1 v 1's links: /1v1 queues at once (the home screen's 1 v 1 button does the same: startRanked1v1, duel.ts),
 * /1v1/CODE is a game you're in (a reload goes back to it).
 */
const duelLinkCode = location.pathname.match(/^\/1v1\/([A-Za-z2-9]{5})\/?$/)?.[1]?.toUpperCase();
const duelQueueLink = /^\/1v1\/?$/.test(location.pathname);

/** A lobby that has closed (a stale tab, an old link, or the match on screen): the note on the home screen. */
interface EndedNote {
  id: string;
  code: string;
  why: LobbyGone;
  /** Your result in it, if you played it (the server keeps it on your profile). */
  result: LobbyResult | null;
  /** You left its match (`why` "left"): how. */
  how?: LeftHow | null;
}

/** The home screen's note after coming back to a match you'd left (resigned, or gone too long). */
function leftNote(how: LeftHow | null | undefined): string {
  if (how === "away") return t("notices.leftAway");
  if (how === "early") return t("notices.leftEarly");
  if (how === "out") return t("notices.leftOut");
  if (how === "kicked") return t("notices.leftKicked");
  if (how === "afk") return t("notices.leftAfk", { n: CROWD_MISSES.allowed + 1 });
  return t("notices.leftResigned");
}
/** Why a match's lobby is gone. */
const endedNote = (why: LobbyGone, how?: LeftHow | null): string => (why === "idle" ? t("notices.lobbyClosed") : why === "left" ? leftNote(how) : t("notices.matchEnded"));

/**
 * A note home shows, and the event it's about (seen-once.ts: it shows once for each): what just happened here, or an error or a refusal,
 * which stays until its X. (A match's end is told once, its seat and its address dropped with it; its link opened again is told again.)
 */
interface SaidNote {
  id: string;
  text: string;
}
const justNow = (text: string): SaidNote => ({ id: newEvent(), text });
const stays = (text: string): SaidNote => ({ id: `${STAYS}note`, text });
/** A Squads lobby gone, in the server's words: over, or (your seat kept) a refusal as you came back. */
const squadsOver = (code: string, why: string): SaidNote => (squadsSeat(code) ? stays(why) : justNow(why));

/**
 * Back from Google: ?signin=google (or claim, failed, closed, young, paused: the effect that reads it). Read once, then tidied out of the address bar.
 */
const signinParam = new URLSearchParams(location.search).get("signin");

const GUEST_KEY = "brc.guest";
const storedGuest = () => {
  try {
    return localStorage.getItem(GUEST_KEY) === "1";
  } catch {
    return false;
  }
};

type AnyMatch = GameView & { dispose(): void };
/** The pages a computer's side menu goes to from a match (each leaves the match first, App's matchPage). */
type MatchPage = Exclude<keyof FrontNav, "signIn">;
/** The game a computer's side menu leaves (App's sideNav): a match, a 1 v 1 duel, a Squads lobby or auto chess. */
type SideFrom = "match" | "duel" | "squads" | "auto" | "twoBoards";

/** What's on screen, for error reports (problems.ts): a match's phase (a boss battle's moment too), else the page. */
function screenOf(match: AnyMatch | null, page: string): string {
  if (!match) return page;
  const p = match.phase;
  if (p.kind !== "boss") return p.kind;
  const moment = p.loading ? "loading" : p.intro ? "intro" : p.lights ? "lights out" : p.fall ? "fall" : (p.boss.powers?.events ?? []).map((e) => e.kind).join(" ");
  return moment ? `boss ${moment}` : "boss";
}

/** A 50 v 50 party's client for `code` (not connected yet); its placings go to `placed` (App's, set as it renders). */
function newCrowdClient(code: string, placed: { readonly current: (p: PartyClient, lobby: string, pass: string) => void }): PartyClient {
  const p: PartyClient = new PartyClient(code.toUpperCase(), (lobby, pass) => placed.current(p, lobby, pass), "crowd");
  return p;
}

/** Who a party's floor still waits for, by name: its people whose seats nobody has taken. None while this device isn't in itself. */
const floorMissing = (m: NetMatch): string[] => {
  const seats = m.party?.seats;
  if (!seats || m.phase.kind !== "lobby") return [];
  const here = m.players.map((p) => seats[p.id]);
  return partyMates().filter((f) => !f.bot && !here.includes(f.seat)).map((f) => f.name);
};

/** A lobby match that never reached its battle: still joining, in its lobby or loading (Santa's refereed match: the review of #1560, S4). */
const unmet = (m: AnyMatch | null): boolean => m instanceof NetMatch && (m.phase.kind === "lobby" || m.phase.kind === "loading");

export function App() {
  const [match, setMatch] = useState<AnyMatch | null>(null);
  /** A two-board match on screen (two-boards.ts): its own screen, never the app's one `match`. */
  const [twoBoards, setTwoBoards] = useState<TwoBoardMatch | null>(null);
  // (The match under way, for callbacks set once: the sign-up prompt's route leaves it first.)
  const matchRef = useRef(match);
  matchRef.current = match;
  const savedResult = useRef<AnyMatch | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The page this step carried before a reload (front-steps.ts): a profile's name, a shop's tab, where the Handbook came from.
  const [stepView] = useState(viewOfStep);
  // A profile from the address: /profile is yours, /profile/ID someone's.
  useState(() => {
    const m = location.pathname.match(/^\/profile(?:\/([A-Za-z0-9_-]{1,64}))?\/?$/);
    if (m) openProfile(stepView?.page === "profile" ? stepView.target : m[1] ? { uid: m[1], name: "" } : { you: true, name: "" });
  });
  const profileOpen = useProfileTarget();
  const [showShop, setShowShop] = useState<false | "shop" | "locker" | "chat" | "crates" | "champions">(() =>
    location.pathname === "/shop" ? (stepView?.page === "shop" && stepView.tab) || "shop" : false,
  );
  const [showSettings, setShowSettings] = useState(() => location.pathname === "/settings");
  /**
   * The HunChess Handbook (Eric, Dec 1: it replaced the FAQ and the legal pages), and where its Back goes: Settings, home (the
   * wordmark's "Chess first ⓘ", the side menu) or, opened by its address (/handbook, /faq, /privacy, /terms, /copyright, /refunds, /prices, /contact), the page before.
   */
  const [handbook, setHandbook] = useState<null | "home" | "settings" | "link">(() =>
    handbookPathOf(location.pathname) ? (stepView?.page === "handbook" ? stepView.from : "link") : null,
  );
  /** The section the Handbook opens at: its address's (front-steps.ts writes it as the page opens; the screen reads it). */
  const handbookSection = useRef<string | undefined>(undefined);
  /** Opens the Handbook, at a section if one's named (its address says which: the screen reads it). */
  const openHandbook = (from: "home" | "settings", section?: string) => {
    handbookSection.current = section;
    setHandbook(from);
  };
  /** Your friends list (/friends: screens/Friends.tsx). */
  const [showFriends, setShowFriends] = useState(() => location.pathname === "/friends");
  /** The season ladder (/ladder: screens/Ladder.tsx; Eric, Nov 25). */
  const [showLadder, setShowLadder] = useState(() => location.pathname === "/ladder");
  /** The game's songs (/soundtrack: screens/Soundtrack.tsx; Eric, Dec 30). By its address, and Settings' row. */
  const [showSoundtrack, setShowSoundtrack] = useState(() => location.pathname === "/soundtrack");
  /** Rush, a prototype for admins and the test switches (/rush: rush/Start.tsx; docs/areas/rush.md). For anyone else its address is home's. */
  const [showRush, setShowRush] = useState(() => location.pathname === "/rush");
  /** Fair play's bench, for admins and the test switches (/bench: bench/Bench.tsx; docs/areas/fairplay.md). For anyone else its address is home's. */
  const [showBench, setShowBench] = useState(() => location.pathname === "/bench");
  /** The Weekly Cup's pages (docs/areas/events.md): an event's (/events/ID; /events opens the live or next one) or Past winners (/events/past). */
  const [eventView, setEventView] = useState<{ id: string | null } | { past: true } | null>(() => {
    const m = location.pathname.match(/^\/events(?:\/(past|wc-\d{4}-\d{2}-\d{2}))?\/?$/);
    if (!m) return null;
    return m[1] === "past" ? { past: true } : { id: m[1] ?? null };
  });
  /**
   * Open the home screen's boss menu or Play with friends: the computer's side menu, or the hidden /bosses (Eric's way
   * straight to the solo boss picker, unlisted, not admin-gated; Oct 16). Used once: a match started clears it.
   */
  const [homeIntent, setHomeIntent] = useState<{ kind: "boss" | "friends" | "quests"; n: number } | null>(() => {
    if (location.pathname !== "/bosses") return null;
    // (Its address goes as it's read, before the window's own step: closed, a reload is home.)
    history.replaceState(history.state, "", `/${location.search}`);
    return { kind: "boss", n: 0 };
  });
  /** The Boss raid screen (the Solo Boss Mode card on home, the side menu's Solo Boss Mode, ?mode=raid). */
  // (/boss: Boss Battle's own address since Dec 3, so a reload stays on it.)
  const [raidOpen, setRaidOpen] = useState(() => raidInUrl() || location.pathname === "/boss" || !!bossPartyLinkCode || takePlace("raid") === true);
  /** That screen is the full one (?mode=raid, the test link: every raid choice), not the Solo Boss Mode form (Eric, Oct 26). */
  const [raidFull, setRaidFull] = useState(raidInUrl);
  /**
   * Auto chess, the demo (/autochess; client-only, no account needed). Home's card opens it (Eric, Oct 24; shelved on Oct
   * 19 until then), and Settings' Testing row does too.
   */
  const [showAutoChess, setShowAutoChess] = useState(() => location.pathname === "/autochess");
  /** The friend's invite to Auto chess that opened it. */
  const [autoAccept, setAutoAccept] = useState<AcAccept | null>(null);
  useEffect(() => {
    if (!showAutoChess) setAutoAccept(null);
  }, [showAutoChess]);
  /** The town square (/town; hidden, nothing links to it yet: slice 1 of Boss raid's town square, docs/areas/town-square.md). */
  // (Also /tower: the address of a Battle Tower floor's match; a reload there rejoins the floor kept on this device, else the town.)
  const [showTown, setShowTown] = useState(() => location.pathname === "/town" || location.pathname === "/tower");
  /** Inside the Colosseum (/colosseum; the first look, Oct 30: docs/areas/colosseum.md): the town's Colosseum card opens it, Exit goes back to the town. */
  const [showColosseum, setShowColosseum] = useState(() => location.pathname === "/colosseum");
  /**
   * The Battle Tower (PR 11b, Eric, Nov 19): no screen of its own; Chess Town's skyscraper is the tower (its clerk, its elevator, its
   * floor room: town/Town.tsx). The match on screen is a tower floor: leaving it goes back into the town's tower (`towerBack`).
   */
  const towerReturn = useRef(false);
  /** The town's own step in the history (below); the dungeon's too. */
  const TOWN_STEP = { townStep: true };
  /**
   * The token dungeon (/dungeon-tokens, Dec 18: docs/areas/dungeon-tokens.md). A minion's fight is a solo boss battle; leaving
   * its result puts you back in the dungeon with the result (`dungeonResult`).
   */
  const [dungeonTokens, setDungeonTokens] = useState(() => location.pathname === "/dungeon-tokens");
  const dungeonReturn = useRef(false);
  /** Who the last fight was against (its ask's `minion`'s id): its result names them, and settles only that fight. */
  const dungeonFoe = useRef("");
  /** The minion's fight's theme (its ask's `theme`: the maze's own, carried on from the maze; Santa's his), kept through its result. */
  const dungeonTheme = useRef<string | null>(null);
  /** The maze's refereed match this page joined again after a reload (kept-result.ts), until its battle shows; null: none. */
  const mazeMatch = useRef<KeptMazeMatch | null>(null);
  /**
   * The last fight's result, handed back into the maze. Kept for the tab until the maze settles it (kept-result.ts), so a reload while it
   * waits under the black cover still settles it (#1522's final delta review, nit 1): `keptDungeon`, read as the page loads on the maze.
   */
  const [keptDungeon] = useState(() => (location.pathname === "/dungeon-tokens" ? keptFightResult() : null));
  const [dungeonResult, setDungeonResult] = useState<FightResult | null>(keptDungeon?.result ?? null);
  /** The last result's number: each result handed back takes the next one (the maze settles a number once). */
  const dungeonN = useRef(dungeonResult?.n ?? 0);
  /**
   * Into the dungeon from Chess Town's west gate (its card's Enter, Dec 18: docs/areas/dungeon-gate.md): where you stood there, for the
   * maze's Back (null: the maze was opened by its address, and Back goes home). A minion's fight in between doesn't clear it.
   */
  const dungeonFromTown = useRef<Stand | null>(null);
  /**
   * The maze has the town's step in the history (TOWN_STEP): the town, the maze and its fights all take the one step in place, so a run of
   * fights leaves no dead steps behind. True: the back gesture took it on the way to a fight or in one, so the maze needs a new one.
   */
  const mazeStepGone = useRef(false);
  /** The maze's run is finished, its end card up (the maze keeps it: DungeonTokens.tsx `over`). */
  const mazeOver = useRef(false);
  /** How the maze's boss was last fought (the server's refereed match or the device; whether the account had his crate before): the end card's line. */
  const santaFought = useRef<SantaFought>(keptDungeon?.fought ?? { refereed: false, had: null });
  /**
   * Santa's match as asked for when he sees you in the maze (its `onMeet`, his "!"), with where the account's Claus Crate is then, and
   * when: his fight takes this answer while it's fresh (`SANTA_ASK_KEEP_MS`), so a refusal is known before his lines and the server
   * is asked once a meeting.
   */
  const santaAsked = useRef<{ at: number; answer: ReturnType<typeof askSanta> } | null>(null);
  const askSanta = (run: FightAsk["run"]) => Promise.all([askSantaMatch(run), santaPrizeNow()]);
  /**
   * The Abominable Snowman's side quest for the account (snowman-net.ts; docs/areas/snowman-quest.md): his wall, what it takes, the tokens
   * held and where the golden present is, asked each time the maze shows (after his fight too, so the golden present's card says where
   * its crates are). Null: not known yet, or the server can't be asked (the wall stands meanwhile).
   */
  const [snowQuest, setSnowQuest] = useState<SnowmanQuest | null>(null);
  const showingMaze = dungeonTokens && !match;
  const signedIn = !!account().profile?.user.signedIn;
  useEffect(() => void (showingMaze && maiaEarly()), [showingMaze, signedIn]);
  const askSnowQuest = () => void snowmanQuestNow().then((q) => q && setSnowQuest(q));
  useEffect(() => {
    if (!showingMaze) return;
    let alive = true;
    void snowmanQuestNow().then((q) => alive && q && setSnowQuest(q));
    return () => void (alive = false);
  }, [showingMaze]);
  /** His fight won: the golden present's words once the server has settled it. */
  const snowWon = async () => {
    const { refereed } = santaFought.current;
    const q = await questAfterWin(refereed);
    if (q) setSnowQuest(q);
    // (The match's own profile read can come before the present lands: your crates and champions again, now it has.)
    if (q?.prize === "granted") void refreshProfile().catch(() => undefined);
    return wonLine(refereed, q ?? snowQuest);
  };
  const breakSnowWall = async (): Promise<{ taken: string[] } | string> => {
    const r = await breakWallNow();
    // (Broken: the maze knows at once, and what it took. Refused: the quest is asked again, so its card says how many you have now.)
    if (typeof r !== "string") setSnowQuest((q) => q && { ...q, wall: "broken", taken: r.taken });
    else askSnowQuest();
    return r;
  };
  /**
   * Back into the token maze from a fight with its result (a draw or a leave counts as a loss). `none`: nothing is won or lost (Santa's
   * refereed match ended with no result; `unmet`: it never reached its battle; `say`: the fight was never made, and why). `left`: a loss to
   * Santa the maze missed, with the extra lives the server counts left.
   */
  const backToDungeon = (r: { won: boolean; none?: boolean; unmet?: boolean; say?: string; left?: number }) => {
    dungeonReturn.current = false;
    keepMazeMatch(null);
    const next: FightResult = { won: r.won && !r.none, n: ++dungeonN.current, minion: dungeonFoe.current, ...(r.none ? { none: true } : {}), ...(r.unmet ? { unmet: true } : {}), ...(r.say ? { say: r.say } : {}), ...(r.left !== undefined ? { left: r.left } : {}) };
    keepFightResult({ result: next, fought: santaFought.current });
    setDungeonResult(next);
    setDungeonTokens(true);
    history.replaceState(mazeStepGone.current ? null : TOWN_STEP, "", "/dungeon-tokens");
    mazeStepGone.current = false;
  };
  const [towerBack, setTowerBack] = useState<TowerBack | null>(null);
  /**
   * Where the town opens you, back from a game with a town bot: its seat ("6.0.3": the table, your stool, the bot; the
   * town reads it). A reload during that game lands there too: its address carries it (`/town?at=6.0.3`).
   */
  const [townSeat, setTownSeat] = useState<string | null>(() => (location.pathname === "/town" ? new URLSearchParams(location.search).get("at") : null));
  /** Where the town opens you, back from a boss's challenge (Pokémon-gym style): where you stood as you challenged it. */
  const [townStand, setTownStand] = useState<Stand | null>(null);
  // A computer's side menu on a match's screen (Nov 1): its item asks Resign or Leave first (the gear's own confirm), then
  // goes there. `sideAsk`: the game the confirm on screen is about, and the item behind it (or an invite's joining, over Auto chess); `sideNext`: the page to go to once the match is
  // out (`maze`: a dungeon's fight, whose result goes back in first; "maze": it's back in, and the page opens once the maze has settled it).
  const [sideAsk, setSideAsk] = useState<{ from: SideFrom; then: MatchPage | (() => void) } | null>(null);
  const [sideNext, setSideNext] = useState<{ page: MatchPage | (() => void); from: SideFrom | "maze"; maze?: boolean } | null>(null);
  // Chess Town's "Leave Chess Town?" (town/LeaveTown.tsx): where you asked to go, and what leaving does. `stay`: put back what
  // the browser's back gesture took (the town's address), for a back gesture only.
  const [townAsk, setTownAsk] = useState<{ to: LeaveTo; go: () => void; stay?: () => void } | null>(null);
  // (In the dungeon: out of it first, then the page asked for opens in its place.)
  const askLeave = (to: LeaveTo, go: () => void) => {
    if (!showingMaze) return setTownAsk({ to, go });
    askLeaveMaze({
      to,
      go: () => {
        leaveDungeon(false, true);
        go();
      },
    });
  };
  /** Out of the maze: "Leave the dungeon?", or at once with the run finished (its end card is up: nothing is left to leave). */
  const askLeaveMaze = (ask: { to: LeaveTo; go: () => void; stay?: () => void }) => {
    // (Never with a kept game's card or question, which is on top: that one first.)
    if (keptAskUp()) return;
    if (mazeOver.current) ask.go();
    else setTownAsk(ask);
  };
  /**
   * Chess Town on a computer (Eric, Nov 22: "you should be able to just click play with friends, daily quests, shop in crates, and
   * profile without exiting out of Chesttown"): the side menu's page open over the town's middle column (PageLayer.tsx), the town under
   * it as it was (your pawn, the chat, a party). `tab`: the shop's, the one on screen; `you`: your profile's.
   */
  const [townLayer, setTownLayer] = useState<{ page: "friends" | "quests" | "shop" | "profile" | "ladder"; tab?: "shop" | "locker" | "chat" | "crates" | "champions"; you?: ProfileTarget } | null>(null);
  // Chose "play vs bots as a guest" on the landing page (this device remembers).
  const [guest, setGuest] = useState(storedGuest);
  const [inviteSkipped, setInviteSkipped] = useState(false);
  /**
   * An invite link's lobby: being checked (a moment's splash), still open (the join form opens with its code), or
   * gone (null: home with the note instead). A device with a seat in it rejoins straight away.
   */
  const [invite, setInvite] = useState<"checking" | "open" | null>(() => (!linkCode ? null : hasSeat(linkCode) && !keptHiddenFight(linkCode) ? "open" : "checking"));
  const [ended, setEnded] = useState<EndedNote | null>(null);
  /** "Why was I cut?" is open, over whichever of the match's screens shows. */
  const [whyCut, setWhyCut] = useState(false);
  /** Opened from scratch with a seat in a match: a moment's splash while we check it's still on. */
  const [rejoining, setRejoining] = useState(!!fightRejoin || !!rejoinCode || !!squadsRejoin || !!duelRejoin || !!squadsTestStart);
  /** You went Home from the page of a game on its way (outOfWait): a late answer doesn't take you in. */
  const leftWait = useRef(false);
  /** Squads: the lobby you're in, your party (its sheet), and a note when a lobby or party has gone. */
  const [squads, setSquads] = useState<SquadsClient | null>(null);
  const [party, setParty] = useState<PartyClient | null>(null);
  const [partyOpen, setPartyOpen] = useState(!!partyLinkCode);
  const [partyError, setPartyError] = useState<string | null>(null);
  /**
   * 50 v 50's party (Nov 16; docs/decisions/2026-11-16-crowd-party.md): its socket while its screen or its lobby's queue is up
   * (closed as the match begins; home's Party then opens it again), and the pass of the lobby it placed you in.
   */
  /** What a 50 v 50 party's placing does (set further down): a ref, so a client made before that still finds it. */
  const crowdPlaced = useRef<(p: PartyClient, lobby: string, pass: string) => void>(() => undefined);
  // (A reload with its screen up, or its lobby's queue: back to it, quietly; connected once the page is up. The fix round of #747, M2.)
  const [crowdParty, setCrowdParty] = useState<PartyClient | null>(() => ((code) => (code ? newCrowdClient(code, crowdPlaced) : null))(crowdPartyScreen()));
  const crowdPass = useRef<string | null>(null);
  /** A party tried again quietly (home's Party, or a reload): turned away, a new one is made, with no note. */
  const quietParty = useRef<PartyClient | null>(crowdParty);
  /** The 50 v 50 party closed for its match (its lobby filled): its screen stays through the fill and loading, then goes (M4). */
  const crowdHeld = useRef<PartyClient | null>(null);
  // (Boss Battle's online party is gone (Dec 17): an old party link lands on Boss Battle with "That party has closed.")
  /** Why your Battle Tower party is over, when you didn't leave it: said in the town, or at home. */
  const [towerPartyNote, setTowerPartyNote] = useState<SaidNote | null>(null);
  const [squadsNote, setSquadsNote] = useState<SaidNote | null>(() => (squadsLinkCode && !squadsRejoin ? justNow(t("notices.matchEnded")) : bossPartyLinkCode ? justNow(t("notices.partyClosed")) : null));
  /**
   * The lobby has closed: home (the address too, so reopening the app lands there) with a note, and your result if
   * you played (from the server, asked before this so the note shows whole, never growing a button a moment later).
   */
  const showEnded = (code: string, why: LobbyGone, result: LobbyResult | null, how: LeftHow | null = null) => {
    forgetSeat(code);
    // (Home, not the town: the next match's Home isn't this one's way back.)
    townReturn.current = null;
    if (currentMatch() === code) setCurrentMatch(null);
    setInvite(null);
    if (location.pathname !== "/") history.replaceState(null, "", "/");
    // (Home itself, where the note is: not the Boss raid screen a ?mode=raid link opened.)
    setRaidOpen(false);
    setEnded({ id: newEvent(), code, why, result, how });
  };
  // (Every way in's Sign in opens the landing's box at Sign in, Dec 24; anything else at Create your account.)
  const [landingIn, setLandingIn] = useState(false);
  useEffect(
    () =>
      setSignUpRoute((up) => {
        // (Signing up or in leaves a match under way first, as the end screen's own buttons do: the landing shows only with no match.
        // The delta review of #1415: the match menu's greyed "Report a bug" opened the prompt inside a battle, and its Sign up did nothing.)
        const m = matchRef.current;
        if (m) {
          setCurrentMatch(null);
          m.dispose();
          setMatch(null);
        }
        setLandingIn(!up);
        chooseGuest(false);
      }),
    [],
  );
  const chooseGuest = (on: boolean) => {
    setGuest(on);
    try {
      localStorage.setItem(GUEST_KEY, on ? "1" : "0");
    } catch {
      // Not important.
    }
  };
  const { config, profile, soloKept } = useAccount();
  // (Signed in, "Play as a guest" chosen here once is forgotten, so signing out, here or everywhere, always ends at the front page, at Sign in.
  // Until Jan 1 it came back as the guest's home, with no way in that Eric could find: "i need a pop up or SOMETHING".)
  const accountIn = profile ? profile.user.signedIn : null;
  const wasIn = useRef(false);
  useEffect(() => {
    if (accountIn) {
      wasIn.current = true;
      if (guest) chooseGuest(false);
    } else if (accountIn === false && wasIn.current) {
      wasIn.current = false;
      setLandingIn(true);
      // (From Settings, where signing out is: its page would stay over the front page.)
      setShowSettings(false);
      if (location.pathname === "/settings") history.replaceState(null, "", "/");
    }
  }, [accountIn]);
  // (A guest where sign-in is set up plays only the bosses, Dec 14: an address that opens anything else (/shop, /town, /tower, /colosseum,
  // /autochess, /friends, /ladder, an event's page) goes home, with the sign-up prompt. The server refuses them anyway.) Only once your
  // profile is in: the options arrive first, and until the profile does, a signed-in player looked like a guest, so /town?report sent
  // Eric home with the prompt (Dec 6).
  // (A guest's trial, Dec 14: trial.ts. Its clock runs once the guest is past the landing page; at its end the trial-ended screen takes
  // over (below), a battle under way dropped.)
  const trialOver = useTrialOver(!!profile && limitedGuest() && guest);
  useEffect(() => {
    if (!trialOver) return;
    closeSignUp();
    if (match) {
      setCurrentMatch(null);
      match.dispose();
      setMatch(null);
    }
    setRaidOpen(false);
    if (location.pathname !== "/") history.replaceState(null, "", "/");
  }, [trialOver]);
  const guestOut = !!profile && limitedGuest() && (!!showShop || showTown || showColosseum || showAutoChess || showFriends || showLadder || showSoundtrack || !!eventView);
  useEffect(() => {
    if (!guestOut) return;
    setShowShop(false);
    setShowTown(false);
    setShowColosseum(false);
    setShowAutoChess(false);
    setShowFriends(false);
    setShowLadder(false);
    setShowSoundtrack(false);
    setEventView(null);
    if (location.pathname !== "/") history.replaceState(null, "", "/");
    openSignUp();
  }, [guestOut]);
  useEffect(() => {
    if (!signinParam) return;
    // (A closed account's Google sign-in, refused: payments PR 9, the 2nd chargeback. Its emailed code answers the same line.)
    // (`age` and `days`: closed for its player's age, Dec 24. Numbers only: nothing in an address is ever shown as text.)
    const q = new URLSearchParams(location.search);
    const num = (k: string) => (/^\d{1,2}$/.test(q.get(k) ?? "") ? Number(q.get(k)) : null);
    const [age, days] = [num("age"), num("days")];
    if (signinParam === "closed") {
      const line = age !== null && days !== null ? ageClosedLine({ min: age, days }) : BUY_LINES.closed;
      void loadServerWords().then(() => showClosed(fromServer(line)));
    }
    // (The address Google proved was given to an account at sign-up: the box asks for its username. SignIn.tsx.)
    if (signinParam === "claim" || signinParam === "claim-capped") {
      askWhose({ capped: signinParam === "claim-capped" });
      goSignUp(false);
    }
    if (signinParam === "young") setSquadsNote(stays(t("signin.noAccount", { n: age ?? PLAYER_AGE.min })));
    // (PAUSE_SIGNIN, Dec 3: Google's start or its way back while signing in rests.)
    if (signinParam === "paused") setSquadsNote(stays(restLine("signin")));
    for (const k of ["signin", "age", "days"]) q.delete(k);
    history.replaceState(null, "", `${location.pathname}${q.size ? `?${q}` : ""}`);
  }, []);
  // The live line's heartbeat (and "online"), once you have an account here.
  useEffect(() => {
    if (config?.accounts && profile) startLive();
  }, [config?.accounts, !!profile]);
  // Your account (a guest one the first time).
  useEffect(() => {
    let name: string | undefined;
    try {
      name = localStorage.getItem("brc.name") ?? undefined;
    } catch {
      // No storage.
    }
    // (The test switch ?xp=<n>: your XP set to n once your account has loaded, to reach a level-up; test servers only, since Nov 9.)
    // (Read once the account has loaded: only then does the server's config say whether the test switches apply.)
    void loadAccount(name).then(() => {
      const xp = Number(testParams().get("xp"));
      if (testParams().has("xp") && Number.isInteger(xp)) void setTestXp(xp).catch(() => undefined);
    });
  }, []);
  // (A game reached its result: counted once, for a new player's first games. first-games.ts, Dec 3.)
  const countedResult = useRef<unknown>(null);
  useEffect(() => {
    if (!match || match.phase.kind !== "results" || countedResult.current === match) return;
    countedResult.current = match;
    noteGameFinished();
  });
  // A solo match's result goes on your profile (online results are saved by the server).
  useEffect(() => {
    if (!(isSolo(match)) || match.phase.kind !== "results" || savedResult.current === match || waitingBattles.has(match)) return;
    savedResult.current = match;
    const solo = match;
    const result = soloResult(solo, match.phase);
    // (A new solo game's start waits for this post: xp.ts postingSoloResult.)
    postingSoloResult(soloGameId(solo).then(async (game) => settleSoloXp(solo, await recordSoloResult({ ...result, game }))));
  });
  const [, rerender] = useReducer((n: number, _: unknown) => n + 1, 0);
  /** A computer (the front door's frame): the queue fills in place, with the lobby's chat beside it. */
  const computer = useMedia("(min-width: 1024px)");
  // (The town in the front door's frame: a computer with a mouse, TownPage.tsx. Its page layers sit in its middle column there.)
  const townFramed = useMedia(TOWN_FRAMED);

  // The Hidden Boss's chatter, all through his fight, whatever screen shows it.
  useRecluseTalk(match);
  useRedrawOn(match);
  useRedrawOn(squads);
  useRedrawOn(party);
  // A resign in Squads that recorded nothing (or got no answer): home.
  useEffect(() => {
    if (squads?.left && !squads.resigned && !squads.resigning && !squads.gone) leaveSquads();
  });
  // A Squads lobby that has ended or closed: home, with the note.
  useEffect(() => {
    if (!squads?.gone) return;
    const why = squads.gone;
    squads.dispose();
    setSquads(null);
    setSquadsNote(why === "Banned" ? null : squadsOver(squads.code, why));
    if (location.pathname !== "/") history.replaceState(null, "", "/");
  });
  // Back into a Squads lobby you have a seat in (a reload, the app reopened): if it's still on.
  useEffect(() => {
    if (!squadsRejoin) return;
    void squadsStatus(squadsRejoin).then((st) => {
      if (leftWait.current) return;
      if (st) heardNow();
      const away = awayLobby?.kind === "squads" && awayLobby.code === squadsRejoin && st?.open && st.phase === "waiting" ? awayLobby.since : undefined;
      if (away === undefined) saveAwayLobby(null);
      // (Its results, reloaded there: its end page again, Dec 31. From home, that match is done.)
      if (st?.open !== false && (st?.phase !== "results" || squadsLinkCode)) joinSquads(squadsRejoin, undefined, away);
      else {
        forgetSquads(squadsRejoin);
        if (squadsLinkCode) setSquadsNote(justNow(t("notices.matchEnded")));
        if (location.pathname !== "/") history.replaceState(null, "", "/");
      }
      setRejoining(false);
    });
  }, []);
  // An invite to a party you're already in (or the party you were in, from its link): straight back in. (A layout effect: before the
  // first paint, or the card for players without a party showed for a frame.)
  useLayoutEffect(() => {
    if (partyLinkCode && currentParty() === partyLinkCode) joinParty(partyLinkCode);
  }, []);
  // A test lobby's link (/squads/test/pairs, /squads/test): made once your account is known (admins only, or SQUADS_TEST).
  const testMade = useRef(false);
  useEffect(() => {
    if (!squadsTestStart || testMade.current || config === null || (config.accounts && !profile)) return;
    testMade.current = true;
    void squadsTestLobby(squadsTestStart, new URLSearchParams(location.search).get("clock"), new URLSearchParams(location.search)).then((r) => {
      setRejoining(false);
      if ("code" in r) {
        // (`?coach`, a test switch: this test lobby counts as queueing, for the first-time tips, the coach marks.)
        if (testParams().has("coach")) queuedSquads(r.code);
        joinSquads(r.code);
      } else {
        history.replaceState(null, "", "/");
        setSquadsNote(stays("error" in r ? r.error : "Couldn't make a test lobby."));
      }
    });
  }, [config, profile]);

  // Warm one engine up in the background so play starts instantly (not on Auto chess, whose fights use the HunChess engine:
  // Stockfish isn't loaded there; it warms when you leave it). Not in the town square either: nothing there plays chess yet.
  // Only one on home (Nov 10, phone load): the rest of the pool starts when play is near (below, by the queue's state).
  useEffect(() => {
    if (!showAutoChess && !showTown && !showColosseum) void warmEngine();
  }, [showAutoChess, showTown, showColosseum]);

  // Back on a lobby link this device already has a seat in (a reload, the app reopened, a dropped connection):
  // rejoin straight away (if the lobby has closed since, the connection is refused and the note shows). Otherwise
  // (an invite) ask first: a match that's over, or a lobby that's gone, is a note on the home screen, not a join form.
  useEffect(() => {
    if (!linkCode) return;
    const kept = keptHiddenFight(linkCode);
    if (hasSeat(linkCode) && !kept) return void joinLobby(linkCode);
    void (async () => {
      // (The Hidden Boss's fight's own address, loaded again: your pass goes in, once the account says it's yours.)
      if ((kept && (await fightIsMine(linkCode))) || hasSeat(linkCode)) {
        setInvite("open");
        return void joinLobby(linkCode);
      }
      const s = await lobbyStatus(linkCode);
      if (s && (!s.open || s.phase === "over")) {
        setInvite(null);
        showEnded(linkCode, s.open ? "ended" : "unknown", s.result ?? null);
      } else setInvite("open");
    })();
  }, []);
  // Opened from scratch with a seat in a match that's still on (waiting or playing): back in. Not if it's over.
  useEffect(() => {
    if (!rejoinCode && !fightRejoin) return;
    void (async () => {
      const fight = fightRejoin && (await fightIsMine(fightRejoin)) ? fightRejoin : null;
      const code = fight ?? rejoinCode;
      if (!code) return setRejoining(false);
      if (!fight && keptHiddenFight(code)) await fightIsMine(code);
      const s = await lobbyStatus(code);
      if (leftWait.current) return;
      if (s) heardNow();
      if (fight) {
        // (Every page closed, as going in from his room does: a note about the fight is home's, never under the town or the shop.)
        if (s?.open && s.phase !== "over") {
          goHome();
          setDungeonTokens(false);
          setHomeIntent(null);
          setRaidOpen(false);
          joinLobby(fight);
        } else if (s) forgetHiddenFight(fight);
        return setRejoining(false);
      }
      // (Stepped out of its lobby to browse and it's still filling: browsing still, its search on home's rows or the bar.)
      const away = awayLobby?.kind === "crowd" && awayLobby.code === code && s?.open && s.phase === "waiting" ? awayLobby.since : undefined;
      if (away === undefined) saveAwayLobby(null);
      if (s?.open && s.phase !== "over") joinLobby(code, { resume: s.phase === "playing", away });
      else if (s) setCurrentMatch(null);
      setRejoining(false);
    })();
  }, []);
  // A match that has ended isn't one to come back to.
  useEffect(() => {
    if (match instanceof NetMatch && match.phase.kind === "results" && currentMatch() === match.code) setCurrentMatch(null);
  });
  // The lobby on screen has closed (or the server has no such lobby): home, with the note (your result first, if the
  // server hasn't been asked yet; the screen stays as it is meanwhile).
  const goingHome = useRef<AnyMatch | null>(null);
  const onScreen = useRef<AnyMatch | null>(null);
  onScreen.current = match;
  useEffect(() => {
    if (!(match instanceof NetMatch) || !match.gone || goingHome.current === match) return;
    goingHome.current = match;
    const m = match;
    const go = (result: LobbyResult | null) => {
      // (Already left it meanwhile: nothing to do.)
      if (onScreen.current !== m) return;
      m.dispose();
      setMatch(null);
      // (Santa's refereed match from the token maze: back into the maze, never home. Gone before its battle, a lost socket or a lobby
      // that closed: nothing is lost. Gone once it had started: a loss, as leaving it is.)
      if (dungeonReturn.current) {
        setCurrentMatch(null);
        return backToDungeon(unmet(m) ? { won: false, none: true, unmet: true } : { won: false });
      }
      // (A Battle Tower party's floor: back in the tower. Its room closed while you still waited in the floor room: the town walks you down
      // to the lobby and says so (Town.tsx `floorWait`). Dec 30: you were left standing there for good, with no word.)
      if (m.towerParty && towerReturn.current) {
        setCurrentMatch(null);
        forgetSeat(m.code);
        // (The room's own word is the town's while you wait in it; else why you're back: away too long, or it ended without you.)
        // (Away: the town says what it cost, once your climb is read. Town.tsx `towerBack`.)
        const away = m.leftHow === "away";
        if (!floorWaits && !away) setTowerPartyNote(justNow(endedNote(m.gone!, m.leftHow)));
        return intoTower(m, unmet(m) && !away, floorWaits);
      }
      showEnded(m.code, m.gone!, result, m.leftHow);
    };
    if (m.goneResult !== undefined) go(m.goneResult);
    else void lobbyStatus(m.code, 3000).then((s) => go(s?.result ?? null));
  });

  // The Hidden Boss's fight refused you (it began without you, or is another account's): home with the server's words, and the pass forgotten,
  // so a page loaded again doesn't ask again. (Before the first paint, so "Can't join" never flashes.)
  useLayoutEffect(() => {
    if (!(match instanceof NetMatch) || !match.hiddenRoom || !match.error) return;
    const why = match.error;
    forgetSeat(match.code);
    if (currentMatch() === match.code) setCurrentMatch(null);
    townReturn.current = null;
    match.dispose();
    setMatch(null);
    setInvite(null);
    goHome();
    if (location.pathname !== "/") history.replaceState(null, "", "/");
    setError(why);
  });

  // ---------------- Ranked 1 v 1 ----------------

  /** The 1 v 1 queue you're in (its search screen), and the game on screen (a person's, or the bot's). */
  const [duelQueue, setDuelQueue] = useState<DuelQueue | null>(null);
  const [duel, setDuel] = useState<DuelSession | null>(null);
  /**
   * Browsing while queued (docs/areas/ranked.md, "Browsing while queued"): you went Home from the search stage, and
   * the search goes on (home's rows, the bar on every other page: search.ts). The ref is for the queue's own callbacks.
   */
  const [duelAway, setDuelAwayState] = useState(false);
  const duelAwayRef = useRef(false);
  const setDuelAway = (v: boolean) => {
    duelAwayRef.current = v;
    setDuelAwayState(v);
  };
  /**
   * A random boss fight while the 1 v 1 search goes on (Eric, Dec 17: the stage's "Random boss fight", in place of Dec 3's "Play a bot
   * while you wait"): a solo boss battle on this device against a random boss; the search keeps running (no bar over the battle: it would
   * push the board down as it came). A game found ends the battle with the found sound, and nothing of the battle is recorded, so an
   * interrupted one is never a loss. Its result's Home goes back to the search's stage; its Play again is another random boss.
   */
  const bossWaitRef = useRef(false);
  /** Into a ranked game (from the queue, or `back`: your own, from a link to it or a PLAY that opened it). Found while you browse: a sound and a buzz, then the stage. */
  const joinDuel = (code: string, back = false) => {
    if (duelAwayRef.current) {
      searchFoundAlert();
      nav.home();
    } else if (bossWaitRef.current) {
      searchFoundAlert();
      setMatch((cur) => {
        cur?.dispose();
        return null;
      });
    } else if (!back && isPageHidden()) searchFoundAlert();
    bossWaitRef.current = false;
    setDuelAway(false);
    const d = new NetDuel(code.toUpperCase(), false, back);
    setDuel((old) => {
      old?.dispose();
      return d;
    });
    setDuelQueue(null);
    gameStep(`/1v1/${d.code}${location.search}`);
    d.connect();
  };
  /** Out of the 1 v 1 queue or game: home. */
  const leaveDuel = () => {
    bossWaitRef.current = false;
    duelTown.current = null;
    setTownSearch(null);
    duelQueue?.cancel();
    setDuelQueue(null);
    setDuelAway(false);
    duel?.dispose();
    setDuel(null);
    if (location.pathname !== "/") history.replaceState(null, "", `/${location.search}`);
  };
  /** Out of the search while browsing (the bar's Cancel, or another mode): the page you're on stays. */
  const dropDuelSearch = () => {
    duelQueue?.cancel();
    setDuelQueue(null);
    setDuelAway(false);
  };
  /** Home (or another page) from the search stage, still searching. */
  const duelGoAway = () => {
    setDuelAway(true);
    if (location.pathname !== "/") history.replaceState(null, "", `/${location.search}`);
  };
  /** Back to the search stage from anywhere (the bar, or 1 v 1's PLAY while searching). */
  const duelBackToStage = () => {
    nav.home();
    setDuelAway(false);
    gameStep(`/1v1${location.search}`);
  };
  /**
   * Another mode while a search goes on (any queue, browsing: search.ts): "Leave the 50 v 50 queue?" first (the only
   * confirm), then the search ends and that mode starts.
   */
  const awayNow = useRef<AwaySearch | null>(null);
  const leavingSearchFirst = (go: () => void) => {
    const s = awayNow.current;
    if (!s) return go();
    confirmLeaveSearch(s.name, () => {
      s.cancel();
      go();
    });
  };
  /**
   * One tap into the 1 v 1 queue (startRanked1v1): online play needs an account where sign-in is set up (the sign-in
   * page instead, as every mode's PLAY), and nothing while the mode rests (its line, as the server would say).
   */
  const startDuel = (resume?: ReturnType<typeof savedDuelQueue>, away = false) => {
    unlockAudio();
    // Already searching (1 v 1's PLAY while you browse): back to the stage, the same search.
    if (duelQueue && !duel && duelQueue.state.kind === "searching") return duelBackToStage();
    if (mustSignInToPlayOnline()) return chooseGuest(false);
    // (No confirmed email, Dec 24: the card that confirms one, as PLAY's greyed tap opens. The server refuses too.)
    if (needsEmailForRanked()) return askForEmailCode("");
    if (isPaused("ranked1v1")) return setError(restLine("ranked1v1"));
    duel?.dispose();
    setDuel(null);
    setError(null);
    const q = new DuelQueue(resume);
    q.subscribe(() => {
      const s = q.state;
      if (s.kind === "found") joinDuel(s.code, s.back);
      else if (s.kind === "refused" && s.banned) {
        setDuelQueue(null);
        setDuelAway(false);
        if (location.pathname !== "/") history.replaceState(null, "", `/${location.search}`);
        showBanNotice();
      } else if (s.kind === "refused" && s.signIn) {
        setDuelQueue(null);
        setDuelAway(false);
        chooseGuest(false);
      } else if (s.kind === "refused" && duelAwayRef.current) {
        // (Refused while you browse, the mode resting: the stage says why.)
        duelBackToStage();
      }
    });
    setDuelQueue(q);
    setDuelAway(away);
    if (!away) gameStep(`/1v1${location.search}`);
    searchOnceDrawn(q);
  };
  /** "Play a bot (unranked)": out of the queue, into a game on this device against a bot near your hidden rating. */
  const botDuel = () => {
    const rating = duelQueue?.botRating ?? account().profile?.rating ?? 1500;
    duelQueue?.cancel();
    setDuelQueue(null);
    setDuelAway(false);
    setDuel((old) => {
      old?.dispose();
      return new BotDuel(rating);
    });
    gameStep(`/${location.search}`);
  };
  /** "Random boss fight" (the search stage, Dec 17): a solo boss battle against a random boss, the search still running (bossWaitRef). */
  const bossWhileWaiting = () => {
    if (duelQueue?.state.kind !== "searching") return;
    bossWaitRef.current = true;
    void startSolo("raid", { waiting: true });
  };
  /** "Locker" (the search stage, Dec 17): your things, the search going on (the bar brings you back), as Back does for home. */
  const lockerWhileWaiting = () => {
    duelGoAway();
    setShowShop("locker");
  };
  setRanked1v1Starter(() => startDuel());

  // ---------------- Ranked at the town's tables (Eric, Nov 27; docs/areas/town-square.md, "Ranked at the tables") ----------------

  /** The 1 v 1 search begun at a town table, up over the town: the seat ("6.0") you sit on meanwhile. Null: none. */
  const [townSearch, setTownSearch] = useState<string | null>(null);
  /** The game found from (or the bot game chosen over) a town table: the seat its end screen's "Back to town" puts you back on. */
  const duelTown = useRef<string | null>(null);
  /**
   * A table's Ranked: the 1 v 1 search (the same queue, pools and ranks as PLAY's), over the town (Eric: "it just does an overlay"); the
   * town stays, you seated. Found: the game's screen as ever (the town left), and the server seats you both at that table for everyone
   * else in the town (server live-hub.ts townMatch). A search already going elsewhere is this one now.
   */
  const townRanked = (seat: string) => {
    unlockAudio();
    if (mustSignInToPlayOnline()) {
      setShowTown(false);
      setTownSeat(null);
      setTownStand(null);
      history.replaceState(null, "", "/");
      return chooseGuest(false);
    }
    if (needsEmailForRanked()) return askForEmailCode("");
    duelQueue?.cancel();
    duel?.dispose();
    setDuel(null);
    setError(null);
    const q = new DuelQueue(undefined, true);
    q.subscribe(() => {
      const s = q.state;
      if (s.kind === "found") {
        duelTown.current = seat;
        setTownSearch(null);
        joinDuel(s.code, s.back);
      } else if (s.kind === "refused" && s.banned) {
        setTownSearch(null);
        setDuelQueue(null);
        showBanNotice();
      } else if (s.kind === "refused" && s.signIn) {
        setTownSearch(null);
        setDuelQueue(null);
        setShowTown(false);
        chooseGuest(false);
      }
    });
    setDuelQueue(q);
    setDuelAway(false);
    setTownSearch(seat);
    searchOnceDrawn(q);
  };
  /** The search's Cancel over the town (or the town left under it): out of the queue, still seated where you were. */
  const cancelTownSearch = () => {
    duelQueue?.cancel();
    setDuelQueue(null);
    setTownSearch(null);
  };
  // (The town left some other way while its search was up, a back gesture or the away rule: the search goes with it.)
  useEffect(() => {
    if (!showTown && townSearch && !duel) cancelTownSearch();
  }, [showTown]);
  /** "Play a bot (unranked)" over the town: the bot game, then back to your stool. */
  const townBot = () => {
    const seat = townSearch;
    setTownSearch(null);
    botDuel();
    duelTown.current = seat;
  };
  /** Out of a game begun at a town table (its "Back to town", or Play again: the search again from the same stool). */
  const backFromTownDuel = (again: boolean) => {
    const seat = duelTown.current;
    duelTown.current = null;
    duel?.dispose();
    setDuel(null);
    setDuelQueue(null);
    setDuelAway(false);
    setTownSeat(seat);
    setTownStand(null);
    setShowTown(true);
    history.replaceState(null, "", "/town");
    if (again && seat) townRanked(seat);
  };
  /** Watching a ranked game from the town (its table's Spectate): the game, and where you stood to come back to. */
  const [watching, setWatching] = useState<{ session: NetDuel; stand?: Stand; event?: string } | null>(null);
  const watchingRef = useRef(watching);
  watchingRef.current = watching;
  const watchFromTown = (code: string, stand: Stand) => {
    const d = new NetDuel(code, true);
    d.connect();
    setWatching((old) => {
      old?.session.dispose();
      return { session: d, stand };
    });
  };
  /** The spectator view ended where it is (its socket closed), with nowhere of its own to go back to. */
  const endWatch = () => {
    watchingRef.current?.session.dispose();
    watchingRef.current = null;
    setWatching(null);
  };
  /** The town opening now is back from a Spectate (read once by the town as it opens: the same visit, no "entered" line; #1027, N9). */
  const townFromWatch = useRef(false);
  const fromWatchOnce = () => {
    const back = townFromWatch.current;
    townFromWatch.current = false;
    return back;
  };
  /** Leaving the spectator view: back to the town where you stood (or to the Weekly Cup's page it was opened from). */
  const backFromWatch = () => {
    const w = watchingRef.current;
    if (!w) return;
    if (w.event) return openEvent(w.event);
    townFromWatch.current = true;
    endWatch();
    setTownSeat(null);
    setTownStand(w.stand ?? null);
    setShowTown(true);
    if (location.pathname !== "/town") history.replaceState(null, "", "/town");
  };

  // ---------------- The Weekly Cup (docs/areas/events.md) ----------------

  /** The list the Events card, its pop-up and the pull into your game read (events.ts: one shared poll). */
  const eventsList = useEvents();
  /** An event's page (null: the live or next one), or Past winners. */
  const openEvent = (id: string | null) => {
    goHome();
    setEventView({ id });
  };
  const openEventsPast = () => {
    goHome();
    setEventView({ past: true });
  };
  /** Your game in it: the 1 v 1 screen, whose end page's Back to the event comes back here. */
  const playEventGame = (code: string, _id: string) => {
    setEventView(null);
    joinDuel(code);
  };
  /** Watching one of its games (Watch on its page): the spectator view, whose Back comes back to the page. */
  const watchFromEvent = (code: string, id: string) => {
    const d = new NetDuel(code, true);
    d.connect();
    setEventView(null);
    setWatching((old) => {
      old?.session.dispose();
      return { session: d, event: id };
    });
  };
  /**
   * Your game is ready (Eric's design: it pulls you in wherever you are in the app, as a found 1 v 1 does): once per game, with the found
   * sound and buzz, unless you're in another match or already in this game. Never out of another 1 v 1 game still being played, a ranked
   * one or a bot's (the Weekly Cup audit's issue 2: the server refuses a ranked search while you play in the Cup, so this is the rare game
   * begun before); asked again at each of the list's polls, so it pulls you in once that game is over. A ranked search still going is
   * cancelled as it pulls you in, so a game it finds never replaces your Cup game.
   */
  const pulled = useRef(new Set<string>());
  const yourCupGame = yourLiveGame(eventsList);
  useEffect(() => {
    const g = yourCupGame;
    if (!g || !pullNow(g, pulled.current, !!(match || squads), duel ? duel.snapshot() : null)) return;
    pulled.current.add(g.code);
    duelQueue?.cancel();
    searchFoundAlert();
    setEventView(null);
    // (Being pulled in leaves the page you were on: a game you were watching ends, its socket not kept open through your own game, and
    // Auto chess and the Colosseum close, so the game's Home and Leave land home. Audit pass 3, item 31.)
    endWatch();
    setShowAutoChess(false);
    setShowColosseum(false);
    joinDuel(g.code);
  }, [yourCupGame?.code, yourCupGame?.over, eventsList]);

  // ---------------- The front door's pages in the history (Dec 3; front-steps.ts) ----------------

  /** Whose device this is isn't known yet (Rush's address waits for it: an admin's page, or home). */
  const whoUnknown = config === null || (!!config.accounts && !profile);
  /** The front-door page on screen now, as its step carries it (the order the pages draw in, below). */
  const frontView = (): FrontView =>
    handbook
      ? { page: "handbook", from: handbook, ...(handbookSection.current ? { section: handbookSection.current } : {}) }
      : showSettings
      ? { page: "settings" }
      : profileOpen
      ? { page: "profile", target: profileOpen }
      : eventView
      ? { page: "events", event: eventView }
      : showLadder
      ? { page: "ladder" }
      : showSoundtrack
      ? { page: "soundtrack" }
      : showRush && (whoUnknown || testSwitchesAllowed())
      ? { page: "rush" }
      : showBench && (whoUnknown || testSwitchesAllowed())
      ? { page: "bench" }
      : showFriends
      ? { page: "friends" }
      : showShop
      ? { page: "shop", ...(showShop !== "shop" ? { tab: showShop } : {}) }
      : raidOpen
      ? { page: "boss", ...(raidFull ? { full: true } : {}) }
      : { page: "home" };
  /** This draw is the front door's (no match, game, queue's stage or town over it): a back step shows a page. Set as it draws. */
  const frontDoor = useRef(false);
  /** A queue, a lobby or a game is on, or on its way back. Set below. */
  const gameUp = useRef<() => boolean>(() => false);
  /** An online game's own address while it's on screen (null: none). */
  const gameAddress = useRef<string | null>(null);
  /** A game's with no address of its own (alone, against a bot; a line, a party): where it began, for the same. */
  const offlineAddress = useRef<string | null>(null);
  frontDoor.current = false;
  /** A game that's over, its end page (or its error) up: its Home. `world`: that's back to the town, the tower or the maze. Set below. */
  const gameOver = useRef<() => { go: () => void; world: boolean } | null>(() => null);
  /** Home itself is on screen, nothing started or on its way: a 1 v 1 whose account came late may still take you in. Set as it draws. */
  const homeIdle = useRef(false);
  homeIdle.current = false;
  /** Shows a step's page (the back gesture, a page's Back): that page alone, as it was. */
  const showView = (v: FrontView) => {
    const t = profileTarget();
    if (v.page === "profile") {
      if (!t || viewId({ page: "profile", target: t }) !== viewId(v)) openProfile(v.target);
    } else if (t) {
      // (Its Back's way: the ladder under it comes back at the same row.)
      profileBack();
    }
    handbookSection.current = v.page === "handbook" ? v.section : undefined;
    setHandbook(v.page === "handbook" ? v.from : null);
    setShowSettings(v.page === "settings");
    setEventView(v.page === "events" ? v.event : null);
    setShowLadder(v.page === "ladder");
    setShowSoundtrack(v.page === "soundtrack");
    setShowRush(v.page === "rush");
    setShowBench(v.page === "bench");
    setShowFriends(v.page === "friends");
    setShowShop(v.page === "shop" ? (v.tab ?? "shop") : false);
    setRaidOpen(v.page === "boss");
    setRaidFull(v.page === "boss" && !!v.full);
    setHomeIntent(null);
  };
  const showViewRef = useRef(showView);
  showViewRef.current = showView;
  const frontViewRef = useRef(frontView);
  frontViewRef.current = frontView;
  /** Auto chess on screen: what leaving it would lose. Set as it draws. */
  const autoLive = useRef<AcExit | null>(null);
  autoLive.current = null;
  /** Its own Back or Leave took the step: it goes, whatever is on. */
  const autoLeaving = useRef(false);
  /** Opens Auto chess from the page on screen (over a game or a search there, its step stays). */
  const openAutoChess = (url = "/autochess") => {
    autoLeaving.current = false;
    if (frontDoor.current) screenStep(url, frontView());
    else history.replaceState(history.state, "", url);
    setShowAutoChess(true);
  };
  // (After the first draw, a page on a step with no page is one a game or a screen left: it takes its own address. front-steps.ts.)
  useEffect(appDrawn, []);

  // ---------------- A town bot's game (docs/areas/town-square.md, "Playing a bot") ----------------

  /** The game with a town bot on now: its seat to come back to (null: none). */
  const townGame = useRef<string | null>(null);
  /** The town's back gesture: the next popstate is ours to skip (a bot game's history.back, backToTown below). */
  const townSkip = useRef(false);
  /** The town as it renders this time (read by the back gesture, which runs outside a render): shown, and where it goes. */
  const townLive = useRef<{ show: boolean; home: () => void; maze: { to: LeaveTo; go: () => void } | null }>({ show: false, home: () => {}, maze: null });
  /**
   * You and a bot sat down at a table in the town: the game, on this device (the bot game's, with Maia's loading step
   * first). Its address is a step of its own in the history, so the back button (or a reload) lands back at the table.
   */
  const playTownBot = (g: BotGameAsk) => {
    unlockAudio();
    townGame.current = g.seat;
    setDuel((old) => {
      old?.dispose();
      return new BotDuel(g.rating, { name: g.name, look: g.look, face: g.face });
    });
    townGameStep(g.seat);
  };
  const townGameStep = (seat: string) => {
    const rest = searchWithoutSeat();
    history.pushState({ townGame: seat }, "", `/town${rest ? `${rest}&` : "?"}at=${seat}`);
  };
  /**
   * A boss challenged in the town (one with an intro: town/shops/challenge.ts), its transition covering the screen: its
   * battle starts now, Boss alone's (that boss picked, your difficulty, a token counting, as Boss Battle's START), and resolves once
   * the battle's screen shows. Leaving the battle (its result's "Back to town") puts you back where you stood (`townReturn`).
   */
  const townReturn = useRef<Stand | null>(null);
  // The boss challenged from town (its home's id): it says goodbye back in the town. Kept apart from `townReturn`, which the
  // town reads as a stand (a stray key there changed the town's canvas: the town-fixed and town-street specs, Nov 8).
  const bossFromTown = useRef<string | null>(null);
  const challengeFromTown = async (id: string, stand: Stand | null) => {
    rememberBossPick(id);
    bossFromTown.current = id;
    townReturn.current = stand ?? { c: -1, r: -1, facing: 1, view: 0 };
    prefetchBossAlone(id, account().profile?.rating ?? null);
    setShowTown(false);
    setTownSeat(null);
    setTownStand(null);
    setHomeIntent(null);
    setRaidOpen(false);
    history.replaceState(null, "", `/${location.search}`);
    // (`?lateStart=MS`, a test switch: the start held back under the transition, for the late card's check: town/late-card.ts.)
    const hold = Number(testParams().get("lateStart")) || 0;
    if (hold > 0) await new Promise<void>((ok) => setTimeout(ok, hold));
    await startSolo("raid", { town: id });
    // (Two frames: the battle's screen is drawn under the transition before it slides off.)
    await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
  };
  /**
   * The Holiday Dungeon's gate, its card's Enter (Dec 18; docs/areas/dungeon-gate.md): out of the town into the token maze, whose Back
   * puts you back where you stood at the gate (`dungeonFromTown`). No result goes in with you: one is handed in only as a fight ends.
   */
  const enterDungeon = (stand: Stand | null) => {
    dungeonFromTown.current = stand ?? { c: -1, r: -1, facing: 1, view: 0 };
    keepFightResult(null);
    setDungeonResult(null);
    setShowTown(false);
    setTownSeat(null);
    setTownStand(null);
    setDungeonTokens(true);
    history.replaceState(TOWN_STEP, "", "/dungeon-tokens");
  };
  /**
   * The Hidden Boss's room's four go in (Nov 13; town/hidden-net.ts): the summoning has played to black in the room; you join his fight,
   * a party battle with your own pass into your seat. Its result's "Back to town" puts you at his walk-up's door (`stand`).
   */
  const hiddenFight = (lobby: string, pass: string, seat: number, stand: Stand | null) => {
    bossFromTown.current = null;
    townReturn.current = stand ?? { c: -1, r: -1, facing: 1, view: 0 };
    setShowTown(false);
    setTownSeat(null);
    setTownStand(null);
    setHomeIntent(null);
    setRaidOpen(false);
    history.replaceState(null, "", `/${location.search}`);
    joinLobby(lobby, { room: { pass, seat } });
  };
  /**
   * Santa's refereed match from the token maze (Dec 19; dungeon/holiday/santa-match-net.ts): into the one-seat lobby the server made,
   * with your pass, as a party battle. Waits until the battle is up (or `SANTA_JOIN_WAIT_MS`), so the maze's wipe lifts on the board.
   * False: the join was refused or the lobby was gone before the battle. The wait ends there (it sat out the whole wait before: the
   * review of #1560, N4), and you're back in the maze under the same wipe with nothing lost, never on a "Can't join" screen.
   */
  const santaFight = async (seat: { lobby: string; pass: string; seat: number }, snowman = false): Promise<boolean> => {
    const m = joinLobby(seat.lobby, { party: { pass: seat.pass, seat: seat.seat, boss: snowman ? SNOWMAN_MATCH.boss : SANTA_MATCH.boss, difficulty: "normal", ...(snowman ? { snowman: true } : { santa: true }) } });
    const off = () => !!m.error || !!m.gone;
    const t0 = Date.now();
    while (m.phase.kind !== "boss" && m.phase.kind !== "results" && !off() && Date.now() - t0 < SANTA_JOIN_WAIT_MS) await new Promise<void>((ok) => setTimeout(ok, 100));
    // (Kept from his battle on, so a page loaded again during it still goes back to the maze: `mazeMatch`. Not before: nothing is lost then.)
    if (!off() && !unmet(m)) keepMazeMatch({ lobby: m.code, pass: seat.pass, minion: dungeonFoe.current, theme: dungeonTheme.current, had: santaFought.current.had });
    if (!off()) return true;
    goingHome.current = m;
    m.dispose();
    setCurrentMatch(null);
    setMatch(null);
    backToDungeon({ won: false, none: true, unmet: true });
    return false;
  };
  /** Out of the game, back to the town at its table (its result's "Back to town", or the back button: `popped`). */
  const backToTown = (popped = false) => {
    const seat = townGame.current;
    if (!seat) return;
    townGame.current = null;
    setDuel((old) => {
      old?.dispose();
      return null;
    });
    setTownSeat(seat);
    if (!popped && (history.state as { townGame?: string } | null)?.townGame) {
      townSkip.current = true;
      history.back();
    }
  };
  const backToTownRef = useRef(backToTown);
  backToTownRef.current = backToTown;
  const backFromWatchRef = useRef(backFromWatch);
  backFromWatchRef.current = backFromWatch;
  useEffect(() => {
    const onPop = () => {
      const forward = stepTaken();
      // (A page layer's own step (PageLayer.tsx: the inventory, the town's pages on a computer): back closes it, and nothing under it moves.)
      // (In a game, only the address can have moved, a window's step taken too (one open as the game was found): the game's own goes back, or
      // a reload would open that page and leave you out of the game. Dec 24.)
      // (Its step gone: taken back, over the page it was opened from, so a second Back never leaves the site. Dec 30.)
      const keepAddress = (taken = true) => {
        if (gameUp.current()) gameStep(gameAddress.current ? `${gameAddress.current}${location.search}` : (offlineAddress.current ?? undefined), taken);
      };
      if (layerTakesPop()) return frontDoor.current ? undefined : keepAddress(false);
      if (townSkip.current) return void (townSkip.current = false);
      // (Forward onto a closed window's step, in Auto chess, a watched game, the town or the dungeon: never this screen's Back, so nothing
      // moves. The front door's and a game's are below.)
      const world = townLive.current.maze || townLive.current.show || townGame.current;
      if (forward && !viewOfStep() && (autoLive.current || watchingRef.current || world)) return;
      // (Auto chess: Back from its first page is the page it was opened from, as its own Back is. In a game or a search nothing moves: its
      // step goes back, its address with it, so a reload still comes back to it. Dec 24, Dec 30.)
      const auto = autoLive.current;
      if (auto) {
        if (!autoLeaving.current && (closeOnTop() || auto.on || auto.busy?.())) return screenStep(auto.at ?? "/autochess", viewOfStep() ?? { page: "home" });
        autoLeaving.current = false;
        setShowAutoChess(false);
        return showViewRef.current(viewOfStep() ?? viewOfAddress(location.pathname));
      }
      // (Watching a game from the town: back is Back to town.)
      if (watchingRef.current) {
        if (!closeOnTop()) backFromWatchRef.current();
        return void history.pushState(TOWN_STEP, "", `/town${location.search}`);
      }
      // In the dungeon and the town the gesture's step goes back at once, so a second gesture never leaves the site (Dec 22). With a question
      // or a window on top (`OnTop`) the gesture is its Cancel, and nothing else; else it asks, and Leave goes where the Back button goes.
      const maze = townLive.current.maze;
      if (maze) {
        history.pushState(TOWN_STEP, "", location.pathname === "/dungeon-tokens" ? location.href : "/dungeon-tokens");
        return closeOnTop() || askLeaveMaze(maze);
      }
      if (dungeonReturn.current && !forward) mazeStepGone.current = true;
      // The phone's or the browser's back in Chess Town (not at a table's game): Leave goes home (the front door).
      if (!townGame.current && townLive.current.show) {
        history.pushState(TOWN_STEP, "", location.pathname === "/town" ? location.href : `/town${location.search}`);
        if (!closeOnTop()) setTownAsk({ to: TOWN_BACK_TO, go: () => townLive.current.home() });
        return;
      }
      // (A table's game in the town: back to the table.)
      if (townGame.current) return closeOnTop() ? townGameStep(townGame.current) : backToTownRef.current(true);
      // (The town's or the dungeon's own step's leftover, since left some other way (the side menu, a game): its address goes, and at the front
      // door home shows.)
      const leftover = location.pathname === "/town" || location.pathname === "/dungeon-tokens";
      if (leftover) history.replaceState(null, "", "/");
      // At the front door (Dec 3): the step's page (front-steps.ts), or the one its address opens. In a match, a queue or a game, nothing
      // moves (as before: no page shows over a game).
      // (A window open over it closes: the gear, the moves. In a queue: its own Back. Dec 30.)
      if (!frontDoor.current) {
        // (Forward, onto a closed window's step: never this screen's Back.)
        if (forward) return keepAddress(false);
        if (closeOnTop()) return keepAddress();
        if (queueBack()) return;
        // (A game under way: Back never leaves it, however it was opened. Dec 30.)
        const over = gameOver.current();
        if (!over) return keepAddress();
        // (Over: its Home, to the page it began from, whose step this is. From the town, the tower or the maze: back there, in a step of its own.)
        const [state, url] = [history.state, location.href];
        if (over.world) history.pushState(null, "", url);
        over.go();
        if (over.world) return;
        history.replaceState(state, "", url);
        return showViewRef.current(viewOfStep() ?? viewOfAddress(location.pathname));
      }
      const step = leftover ? ({ page: "home" } as const) : viewOfStep();
      // (Auto chess's own step, with a page over it from the side menu: Auto chess again. Dec 30.)
      if (!step && onAutoChess()) {
        showViewRef.current({ page: "home" });
        return setShowAutoChess(true);
      }
      // (A step of the page already on screen: what the town, a battle or a reload with a window open left behind. Back goes past it, or
      // the tap would do nothing. Dec 30.)
      // (And a game's step, the game over. Forward onto one: nothing moves.)
      if (step ? viewId(step) === viewId(frontViewRef.current()) : viewUnder()) return forward ? takeStep(frontViewRef.current()) : history.back();
      showViewRef.current(step ?? viewOfAddress(location.pathname));
    };
    addEventListener("popstate", onPop);
    return () => removeEventListener("popstate", onPop);
  }, []);
  // (A town left some other way, the AFK drop or a game starting, takes its question with it. The dungeon, in the same frame, too.)
  const inWorld = showTown || showingMaze;
  useEffect(() => {
    if (!inWorld) setTownAsk(null);
  }, [inWorld]);
  // (And its page layer, a game or a match too: the town is gone under it.)
  useEffect(() => {
    if (!inWorld || match || duel) setTownLayer(null);
  }, [inWorld, !!match, !!duel]);
  // In the town, its address without the seat (it's been read).
  useEffect(() => {
    if (!showTown || duel || !new URLSearchParams(location.search).has("at")) return;
    history.replaceState(history.state, "", `/town${searchWithoutSeat()}`);
  }, [showTown, duel]);
  /**
   * The town's own step in the history (Eric, Nov 13: "There should always be 'are you sure you want to exit' if you're in the town"):
   * the town opens in place (replaceState), so the phone's or browser's back had no step of ours to take and left the site with no
   * question, from the street or a building. One step pushed as the town shows (none if this one is already ours: a reload, back from a
   * table's game): back takes it, and the popstate above asks. The dungeon the same.
   */
  useEffect(() => {
    if (!inWorld || match || duel || (history.state as { townStep?: boolean } | null)?.townStep) return;
    history.pushState(TOWN_STEP, "", location.href);
  }, [showTown, showingMaze, match, duel]);
  /**
   * A link: /1v1/CODE goes back into that game; /1v1 queues once your account has loaded (the queue needs it). A
   * reload during a search carries on with it (`savedDuelQueue`: its ticket and its wait): on the stage from /1v1, else
   * with the bar on whatever page you were on.
   */
  const duelLinkUsed = useRef(false);
  /** The account's load failed, or the splash has given up on it (account.ts): it may still come. */
  const noAccount = !profile && config?.accounts === false;
  const linksFollowed = useRef(false);
  useEffect(() => void (linksFollowed.current = true), []);
  useEffect(() => {
    if (duelLinkUsed.current) return;
    if (duelRejoin) {
      // (Its player's own account only: the server lets nobody else in. It didn't load: home meanwhile, never the logo for good. The waiting
      // page stays: it has its own way home.)
      if (!profile) return void (noAccount && !keptPage(duelRejoin.code) && setRejoining(false));
      duelLinkUsed.current = true;
      // (Home by now: only from there, with nothing started. The 1 v 1 stays kept for the next time.)
      const goneOn = () => leftWait.current || (!rejoining && !homeIdle.current);
      if (goneOn() || (duelRejoin.uid && duelRejoin.uid !== profile.user.id)) return setRejoining(false);
      void duelStatus(duelRejoin.code).then((st) => {
        if (goneOn()) return;
        if (st) heardNow();
        if (st?.open !== false && st?.phase !== "over") joinDuel(duelRejoin.code, true);
        else forgetDuel(duelRejoin.code);
        setRejoining(false);
      });
    } else if (duelLinkCode) {
      duelLinkUsed.current = true;
      joinDuel(duelLinkCode, true);
    } else if (profile) {
      duelLinkUsed.current = true;
      const saved = savedDuelQueue();
      if (duelQueueLink || saved) startDuel(saved, !duelQueueLink);
    }
  }, [!!profile, noAccount]);
  /** Opened at /tower: the floor kept on this device is on its way back (below). */
  const [floorBack, setFloorBack] = useState(() => location.pathname === "/tower");
  /** The online game that has been on screen on this page: coming back into it is over. */
  const inGame = useRef<string | null>(null);
  // (A 1 v 1 draws itself: this page hears it only until it's in, to put it on screen.)
  useRedrawOn(duel instanceof NetDuel && inGame.current !== duel.code ? duel : null);
  // The page of the online game on screen, noted for coming back into it: as this page goes away, and a second into each phase (a page
  // that goes during a cut has no board to note). match-wait.tsx.
  const gameOn = match instanceof NetMatch ? match.code : match ? (isSolo(match) && match.tower ? TOWER_PAGE : null) : (squads?.code ?? (duel instanceof NetDuel ? duel.code : null));
  // (The address a reload comes back to it by, put back when Back moves it off: onPop.)
  gameAddress.current = match instanceof NetMatch ? `/lobby/${match.code}` : match ? (gameOn ? "/tower" : null) : squads ? `/squads/${squads.code}` : duel instanceof NetDuel ? `/1v1/${duel.code}` : duelQueue && !duel && !duelAway && !townSearch ? "/1v1" : showColosseum ? "/colosseum" : null;
  useEffect(() => {
    if (gameOn) return keepingPage(gameOn);
  }, [gameOn, match?.phase.kind, squads?.lobby?.phase]);
  // (After the one above: a search it starts is known by then. The tower's party and an invite's toast change without the app being drawn.)
  useEffect(busyChanged);
  useEffect(() => {
    const off = [onTowerParty(busyChanged), onFriendsChange(busyChanged)];
    return () => off.forEach((f) => f());
  }, []);
  // Another way into a match while the search goes on (an invite's lobby, a party's): the search ends, no ghost bar. (Not the stage's
  // random boss fight, which is played while the search goes on: bossWaitRef.)
  useEffect(() => {
    if ((match || squads) && duelQueue && !duel && !(match && waitingBattles.has(match))) dropDuelSearch();
  }, [match, squads]);

  // ---------------- Searching while you browse: 50 v 50's and Squads' lobbies (search.ts; Eric, Nov 10) ----------------

  /**
   * The 50 v 50 lobby or the Squads lobby you stepped out of with "Keep me in the queue" (its Exit): its connection, which
   * holds your seat, kept by the app while you look around (home's rows, the bar on other pages). It fills: you're taken
   * in, with the found alert, as 1 v 1 does. `searchSince`: when each search began (its lobby joined from the queue).
   */
  const [awayMatch, setAwayMatch] = useState<NetMatch | null>(null);
  const [awaySquads, setAwaySquads] = useState<SquadsClient | null>(null);
  const searchSince = useRef(new WeakMap<object, number>());
  const sinceOf = (o: object) => {
    let t = searchSince.current.get(o);
    if (t === undefined) searchSince.current.set(o, (t = Date.now()));
    return t;
  };
  useRedrawOn(awayMatch);
  useRedrawOn(awaySquads);
  // (Only while the side menu asks, or waits for the game to be out: a two-board match and a 1 v 1 redraw their own screens, not the app,
  // and the question's words follow the game. A match and a Squads lobby always redraw the app, above.)
  const sideOpen = !!sideAsk || !!sideNext;
  useRedrawOn(sideOpen ? (twoBoards ?? duel) : null);
  /** 50 v 50's public queue, still gathering: a lobby you can step out of and stay queued in (not a raid's, a party's, Solo's or a friends' lobby). */
  const steppable = (m: AnyMatch | null): m is NetMatch =>
    m instanceof NetMatch && m.auto && !m.partyPass && !m.settings.raid && m.settings.mode === "crowd" && (m.phase.kind === "lobby" || m.phase.kind === "loading") && !m.gone && !m.error && !m.resuming;
  /** Squads' lobby, still gathering (not a test lobby). */
  const steppableSquads = (c: SquadsClient | null): boolean => !!c && !c.gone && !c.error && !c.left && !c.lobby?.test && (!c.lobby || c.lobby.phase === "waiting");
  /** Exit with "Keep me in the queue" (or the side menu, so checked): home, still queued; the lobby's connection stays the app's. */
  const stepOutOfLobby = () => {
    if (steppable(match) && !match.filledAt) {
      const m = match;
      saveAwayLobby({ kind: "crowd", code: m.code, since: sinceOf(m) });
      setAwayMatch(m);
      setMatch(null);
    } else if (squads && steppableSquads(squads)) {
      const c = squads;
      saveAwayLobby({ kind: "squads", code: c.code, since: sinceOf(c) });
      setAwaySquads(c);
      setSquads(null);
    } else return false;
    if (location.pathname !== "/") history.replaceState(null, "", `/${location.search}`);
    return true;
  };
  /** Back into the lobby you stepped out of (Lobby, the bar's words, or found: with the alert), from any page. */
  const backToLobby = (found = false) => {
    const m = awayMatch;
    const c = awaySquads;
    if (!m && !c) return;
    if (found) searchFoundAlert();
    nav.home();
    saveAwayLobby(null);
    setAwayMatch(null);
    setAwaySquads(null);
    if (m) {
      use(m);
      gameStep(`/lobby/${m.code}${location.search}`);
    } else if (c) {
      setSquads(c);
      gameStep(`/squads/${c.code}${location.search}`);
    }
  };
  /** Out of the queue you stepped out of (Cancel's Yes, the bar's Cancel, or another mode): the seat freed; the page stays. */
  const cancelAwayLobby = () => {
    saveAwayLobby(null);
    if (awayMatch) {
      if (currentMatch() === awayMatch.code) setCurrentMatch(null);
      awayMatch.leave();
      setAwayMatch(null);
    }
    if (awaySquads) {
      if (!awaySquads.left && !awaySquads.gone) awaySquads.leave();
      else awaySquads.dispose();
      setAwaySquads(null);
    }
  };
  /** 50 v 50's Start with bots: out of the queue, then you and 99 bots at once, at your last Bot level (My level before any). */
  const crowdBots = () => {
    cancelAwayLobby();
    void startSolo("crowd", { fill: true, botLevel: botLevelMean(chosenBotLevel() ?? "mine", account().profile?.rating ?? null) });
  };
  // Found (the lobby fills, or its match begins): you're taken in. Gone meanwhile: home's note.
  useEffect(() => {
    const m = awayMatch;
    if (m && (m.gone || m.error || m.exited)) {
      m.dispose();
      forgetSeat(m.code);
      if (currentMatch() === m.code) setCurrentMatch(null);
      setAwayMatch(null);
      saveAwayLobby(null);
      setSquadsNote(justNow(t("notices.lobbyClosed")));
    } else if (m && (m.filledAt || m.started || (m.phase.kind !== "lobby" && m.phase.kind !== "loading"))) backToLobby(true);
    const c = awaySquads;
    if (c && (c.gone || c.error || c.left)) {
      const why = c.gone ?? c.error;
      const over = !!c.gone;
      c.dispose();
      setAwaySquads(null);
      saveAwayLobby(null);
      setSquadsNote(!why || why === "Banned" ? null : over ? squadsOver(c.code, why) : stays(why));
    } else if (c?.lobby && c.lobby.phase !== "waiting") backToLobby(true);
  });
  // Into another match or search meanwhile (an invite's lobby, a party's, a town game): the lobby's search ends.
  useEffect(() => {
    if ((match || squads || duel || duelQueue) && (awayMatch || awaySquads)) cancelAwayLobby();
  }, [match, squads, duel, duelQueue]);

  /** What's searching while you browse (home's rows; the bar elsewhere), with its three actions (search.ts). */
  const awaySearchNow = ((): AwaySearch | null => {
    if (match || squads || duel) return null;
    const st = duelQueue?.state;
    if (duelQueue && duelAway && st?.kind === "searching") {
      const q = duelQueue;
      const few = (now: number) => !q.keepWaiting && now >= q.fewAt;
      return {
        mode: "1v1",
        name: t("common.duel"),
        since: st.since,
        detail: (now) => {
          const s = q.state;
          const delay = s.kind === "searching" && s.delayUntil ? s.delayUntil - now : 0;
          return [delay > 0 ? t("queue.delayed", { time: clockShown(delay) }) : t(few(now) ? "notices.expanding" : "queue.nearLevel")];
        },
        few,
        back: duelBackToStage,
        cancel: dropDuelSearch,
        slots: searchSlots({ cancel: dropDuelSearch, back: duelBackToStage, bots: botDuel, backLine: t("queue.backToSearchLine") }),
      };
    }
    if (awayMatch) {
      const m = awayMatch;
      return {
        mode: "crowd",
        name: t("common.crowd"),
        since: sinceOf(m),
        detail: () => [t("queue.soloCount", { n: Math.max(1, m.players.filter((p) => !p.isBot).length), of: m.settings.lobbySize }), t("queue.inLobby")],
        few: () => false,
        back: () => backToLobby(),
        cancel: cancelAwayLobby,
        slots: searchSlots({ cancel: cancelAwayLobby, back: () => backToLobby(), bots: crowdBots }),
      };
    }
    if (awaySquads) {
      const c = awaySquads;
      return {
        mode: "squads",
        name: t("common.squads"),
        since: sinceOf(c),
        party: !!c.party,
        detail: () => {
          const l = c.lobby;
          const people = Math.max(1, l?.players.filter((p) => !p.isBot).length ?? 1);
          return [t(c.party ? "queue.partyCountOf" : "queue.soloCount", { n: people, of: l?.seats ?? SQUADS.squadCount * SQUADS.squadSize }), t("queue.inLobby")];
        },
        few: () => false,
        back: () => backToLobby(),
        cancel: cancelAwayLobby,
        // (Squads has no game with bots yet: greyed, "Soon", as on home.)
        slots: searchSlots({ cancel: cancelAwayLobby, back: () => backToLobby(), bots: null }),
      };
    }
    return null;
  })();
  awayNow.current = awaySearchNow;
  // The shell (index.html) goes as the first screen that isn't the splash draws, in the same frame (shell.ts); home or the
  // landing page marks which one the next load's shell is.
  useLayoutEffect(() => {
    if (onlySplash()) return;
    dropShell();
    if (document.querySelector("#app .fd-home")) markHome(true);
    else if (document.querySelector("#app .landing")) markHome(false);
  });
  // Home's rows and the bar on every other page read it (search.ts; the bar after every render).
  useLayoutEffect(() => setAwaySearch(awaySearchNow));
  // The boss's music (music.ts): its theme fetched as the battle is picked (its loading step and intro), started as the battle
  // starts (the intro's end), faded out at the result or on leaving. Solo, raids and online alike: it goes by the match shown.
  // (A token dungeon fight plays the theme its ask names, through its result: the maze's own carries on from the maze and back.)
  // (A dungeon pair's two-board match plays it too, from its start through its result.)
  // (Santa's or the Snowman's match joined again after a reload: the maze's fight again from its battle on, as `onFight` had it.)
  const again = mazeMatch.current;
  if (again && match instanceof NetMatch && match.code === again.lobby && !unmet(match)) {
    mazeMatch.current = null;
    dungeonReturn.current = true;
    dungeonFoe.current = again.minion;
    dungeonTheme.current = again.theme;
    santaFought.current = { refereed: false, had: again.had };
  }
  const pairTheme = twoBoards && dungeonReturn.current ? dungeonTheme.current : null;
  useLayoutEffect(() => bossMusic(pairTheme && twoBoards ? { key: twoBoards, boss: pairTheme, theme: pairTheme, live: true } : musicBattle(match, dungeonReturn.current ? dungeonTheme.current : null)));

  // ?debug (a test switch): the match, the Squads clients and the 1 v 1 game on `window`, for tests and the console. (Each render, so
  // they're there once your account says you may, and a match joined before that, from a link, is too.)
  const debug = debugSwitch();
  // (__kingSay: a God King line on cue, for the layout checks; the roll always lands. __crumbs: the app's breadcrumbs, which a 1 v 1
  // spec's failure report keeps.)
  if (debug) Object.assign(window as unknown as Record<string, unknown>, { squads, party, duel, __crumbs: breadcrumbs, __measureSound: measureSound, __kingSay: (cue: KingCue, key: string) => kingSay(cue, key, Date.now(), () => 0), ...(match ? { match } : {}) });

  // ---------------- Squads ----------------

  /**
   * Into a Squads lobby (with your party's pass, to sit with your party). `away`: a reload carrying on with a lobby you'd
   * stepped out of (when its search began): you browse on, still queued.
   */
  const joinSquads = (code: string, pass?: string, away?: number) => {
    unlockAudio();
    setSquadsNote(null);
    setPartyOpen(false);
    forgetDuel();
    const c = new SquadsClient(code.toUpperCase(), { party: pass ?? null });
    searchSince.current.set(c, away ?? Date.now());
    if (away !== undefined) {
      setAwaySquads(c);
      c.connect();
      return;
    }
    setSquads((old) => {
      old?.dispose();
      return c;
    });
    gameStep(`/squads/${c.code}${location.search}`);
    c.connect();
  };
  /** Out of a Squads lobby: its seat given up, unless it's gone already. */
  const quitSquads = (c: SquadsClient) => (!c.left && !c.gone ? c.leave() : c.dispose());
  /** Squads' PLAY: the solo queue (in line while the servers are busy). `from`: the lobby Play again leaves. True: refused or failed. */
  const squadsPlay = async (from?: SquadsClient): Promise<boolean> => {
    unlockAudio();
    const run = ++lineRun.current;
    setLoading(true);
    setError(null);
    setSquadsNote(null);
    const r = await squadsQueue(
      (waitSeconds) => {
        setLoading(false);
        if (viewOfStep()) gameStep();
        setInLine({ mode: "squads", waitSeconds });
      },
      () => run !== lineRun.current,
    );
    if (run !== lineRun.current || !r) return false;
    setInLine(null);
    setLoading(false);
    if ("code" in r) {
      if (from) quitSquads(from);
      // (Queued for Squads: the first-time tip for move replay, until it's dismissed for good.)
      queuedSquads(r.code);
      joinSquads(r.code);
      return false;
    }
    if ("banned" in r) showBanNotice();
    else if ("error" in r) setError(r.error);
    return true;
  };
  /**
   * Play again after a game online: the game's last page stays, its button greyed, until the next screen is there to draw. Leaving first
   * showed home for as long as the server took to answer (Dec 24, finding 124). `ask` says whether nothing came of it: then `out`.
   */
  const [againFrom, setAgainFrom] = useState<AnyMatch | SquadsClient | null>(null);
  const nextFrom = async (from: AnyMatch | SquadsClient, ask: () => Promise<boolean>, out: () => void) => {
    setAgainFrom(from);
    try {
      if (await ask()) out();
    } finally {
      setAgainFrom(null);
    }
  };
  const leaveSquads = () => {
    // (Left while Play again asks for the next lobby: it stops asking.)
    if (squads && againFrom === squads) leaveLine();
    if (squads) quitSquads(squads);
    setSquads(null);
    history.replaceState(null, "", `/${location.search}`);
  };
  /** A party: its sheet, and its socket (placed: everyone joins the lobby with the party's pass). */
  const partyPlaced = (lobby: string, pass: string) => {
    setParty(null);
    queuedSquads(lobby);
    joinSquads(lobby, pass);
  };
  /**
   * 50 v 50's party: into it (`code`), its screen up. Placed (the leader's Find match found a lobby): everyone joins that lobby with
   * the party's pass, the party's socket still open (the leader's Cancel brings them back). `inside`: told once whether you got in
   * (false: turned away, or the party is gone; left by you while it connected isn't: no new party is made of that). `quiet`: a refusal shows no note (home's Party, trying your party again). `made`: you just made it.
   */
  const joinCrowdParty = async (code: string, inside?: (ok: boolean) => void, quiet = false, made = false): Promise<void> => {
    const open = await partyStatus(code, "crowd");
    if (open === false) {
      forgetParty(code, "crowd");
      return inside?.(false);
    }
    const p = newCrowdClient(code, crowdPlaced);
    p.made = made;
    if (quiet) quietParty.current = p;
    if (inside) {
      const off = p.subscribe(() => {
        if (!p.memberId && !p.done) return;
        off();
        inside(!!p.memberId || p.left);
      });
    }
    if (viewOfStep()) gameStep();
    setCrowdParty((old) => {
      if (old && old.code !== p.code) old.leave();
      else old?.close();
      return p;
    });
    p.connect();
  };
  /** Home's Party, then PLAY: your party again if it's still open and you're in it, else a new one (you its first member and leader). */
  const openCrowdParty = async () => {
    unlockAudio();
    setError(null);
    if (crowdParty && !crowdParty.done) return;
    const code = currentParty("crowd");
    if (code && (await new Promise<boolean>((ok) => void joinCrowdParty(code, ok, true)))) return;
    setLoading(true);
    const r = await createParty("crowd");
    setLoading(false);
    if ("banned" in r) return showBanNotice();
    if ("error" in r) return setError(r.error);
    await joinCrowdParty(r.code, undefined, false, true);
  };
  /**
   * The party placed you (the leader's Find match found a lobby): into it with the party's pass, while it still waits and this device
   * has no seat there yet (in it already, or a reload whose lobby rejoins by itself: nothing). Its socket stays open: the leader's
   * Cancel brings everyone back. Never by the placing's age: a reload on the way still gets in (M2).
   */
  crowdPlaced.current = (p, lobby, pass) => {
    const here = onScreen.current;
    if (hasSeat(lobby) || (here instanceof NetMatch && here.code === lobby.toUpperCase())) return;
    void lobbyStatus(lobby).then((s) => {
      // (No answer: as if it waits, as lobbyStatus's other callers do.)
      if (s && !(s.open && s.phase === "waiting")) return;
      if (p.done || p.party?.state !== "placed" || p.party.placed?.pass !== pass) return;
      rememberCrowdPass(lobby, pass);
      joinLobby(lobby, { queue: "crowd", crowdPass: pass });
    });
  };
  // (A reload with the party's screen up: its client, made with the page, connects now.)
  useEffect(() => {
    if (crowdParty && crowdParty === quietParty.current && !crowdParty.memberId && !crowdParty.done) crowdParty.connect();
  }, []);
  /** Leave the party for good (its lobby too, if you're in its queue). */
  const leaveCrowdParty = () => {
    crowdParty?.leave();
    setCrowdParty(null);
    crowdPass.current = null;
    if (match instanceof NetMatch && match.partyPass && (match.phase.kind === "lobby" || match.phase.kind === "loading")) leave();
  };
  // 50 v 50's party: its changes redraw; turned away (a lapsed invite, the party gone): home with why; the leader's Cancel while
  // its lobby still fills: out of the lobby, back to the party; the lobby filled (the match begins): the party's socket closes, and
  // its screen stays until the match's own (nothing shifts at the fill: M4). Its code is kept while its screen is up, for a reload.
  useRedrawOn(crowdParty);
  useEffect(() => {
    if (!crowdParty) return markCrowdPartyScreen(null);
    const inLobby = match instanceof NetMatch && !!match.partyPass && match.partyPass === crowdPass.current;
    if (crowdParty.done) {
      markCrowdPartyScreen(null);
      if (crowdParty === crowdHeld.current && inLobby && inQueue(match)) return;
      if (crowdParty.error && crowdParty !== quietParty.current) setError(crowdParty.error);
      setCrowdParty(null);
      return;
    }
    markCrowdPartyScreen(crowdParty.code);
    if (!inLobby) return;
    const gathering = (match.phase.kind === "lobby" || match.phase.kind === "loading") && !match.filledAt;
    const placed = crowdParty.party?.placed;
    if (gathering && crowdParty.party && (crowdParty.party.state !== "placed" || placed?.pass !== crowdPass.current)) {
      crowdPass.current = null;
      leave();
    } else if (!gathering) {
      crowdHeld.current = crowdParty;
      crowdParty.close();
      markCrowdPartyScreen(null);
    }
  });
  // Signing out (or deleting the account) leaves the online game this page is in, or waits for, as Leave does: a 50 v 50's or Squads' lobby
  // (a party's, whose own connection has closed by then, and one stepped out of), a raid's, a tower floor's. Its seat held on, the
  // signed-out page was taken into the match as it filled (Dec 30).
  const signingOut = useRef(() => {});
  signingOut.current = () => {
    if (awayMatch || awaySquads) cancelAwayLobby();
    if (match instanceof NetMatch && match.phase.kind !== "results") {
      // (Home, never back to the town, the tower or the maze it was entered from: those are the account's.)
      towerReturn.current = dungeonReturn.current = false;
      townReturn.current = bossFromTown.current = null;
      leave();
    }
    if (squads) leaveSquads();
    // (And the seat this device only remembers, on a page loaded again: Dec 30. A game already begun is let be, its board noted by keepPage.)
    const [kept, keptSquads] = [currentMatch(), currentSquads()];
    if (kept && hasSeat(kept) && !keptPage(kept)) new NetMatch(kept, playerName(), enginePool).leave();
    if (keptSquads && !keptPage(keptSquads)) new SquadsClient(keptSquads).leave();
    // (An answer still on its way about that seat doesn't take the signed-out page in.)
    if (kept || keptSquads) leftWait.current = true;
    saveAwayLobby(null);
  };
  useEffect(() => beforeSignOut(() => signingOut.current()), []);
  // (A Squads party left by signing out: its card goes with it.)
  useEffect(() => {
    if (!party?.left) return;
    setParty(null);
    setPartyOpen(false);
  });
  // (An old Boss Battle party link: the Boss Battle screen, its address plain.)
  useEffect(() => {
    if (bossPartyLinkCode) history.replaceState(null, "", `/boss${location.search}`);
    // (An old Squads link: home, and home's address, or every reload would say again that its match has ended.)
    if (squadsLinkCode && !squadsRejoin) history.replaceState(null, "", `/${location.search}`);
  }, []);
  // (A Boss Battle party this device still remembers from before Dec 17: forgotten without a word. Eric, Dec 30: "That party has closed."
  // came up on Boss Battle, and he had been in no party.)
  useEffect(() => {
    const code = currentParty("boss");
    if (code) forgetParty(code, "boss");
  }, []);
  /** `typed`: a code from the join form, so with no such party it may be a slip: "There's no party with that code." (Dec 30). */
  const joinParty = async (code: string, typed = false) => {
    setPartyError(null);
    setPartyOpen(true);
    const p = new PartyClient(code.toUpperCase(), partyPlaced);
    const show = () =>
      setParty((old) => {
        if (old !== p) old?.close();
        return p;
      });
    // (The party you're in: its own card at once, as this device last knew it. Until Dec 24 the card for players without a party showed
    // while the server was asked, and your party grew out of it.)
    if (currentParty() === p.code) show();
    const open = await partyStatus(code);
    // (Left meanwhile, with the sheet's X.)
    if (p.done) return;
    if (open === false) {
      forgetParty(code);
      setParty((old) => (old === p ? null : old));
      return setPartyError(t(typed ? "notices.noParty" : "notices.partyClosed"));
    }
    show();
    if (location.pathname !== "/") history.replaceState(null, "", `/${location.search}`);
    p.connect();
  };
  // (Turned away from a party you were never in (full): the ways to make or join one again, with why, never an empty card to leave. Dec 30.)
  useLayoutEffect(() => {
    if (!party?.done || !party.error || party.memberId || party.last) return;
    setPartyError(party.error);
    setParty(null);
  });
  const openParty = () => {
    unlockAudio();
    setPartyOpen(true);
    const code = currentParty();
    if (code && !party) void joinParty(code);
  };
  const makeParty = async () => {
    setLoading(true);
    setPartyError(null);
    const r = await createParty();
    setLoading(false);
    if ("banned" in r) return showBanNotice();
    if ("error" in r) return setPartyError(r.error);
    void joinParty(r.code);
  };
  const closeParty = () => {
    party?.leave();
    setParty(null);
    setPartyOpen(false);
    setPartyError(null);
    if (location.pathname.startsWith("/squads/party")) history.replaceState(null, "", `/${location.search}`);
  };
  /** After a lobby: queue again alone, or back to your party (its leader queues you all again). */
  const squadsAgain = () => {
    if (!squads) return;
    if (squads.party && currentParty()) {
      leaveSquads();
      void joinParty(currentParty()!);
    } else void nextFrom(squads, () => squadsPlay(squads), leaveSquads);
  };
  const partySheet = partyOpen && (
    <PartySheet
      party={party}
      joinCode={partyLinkCode}
      loading={loading}
      error={partyError ?? party?.error ?? null}
      onlineLocked={mustSignInToPlayOnline()}
      admin={adminTools()}
      onCreate={() => void makeParty()}
      onJoin={(code) => void joinParty(code, code !== partyLinkCode)}
      onTest={(start) => {
        setPartyOpen(false);
        void squadsTestLobby(start).then((r) => ("code" in r ? joinSquads(r.code) : setPartyError("error" in r ? r.error : "Couldn't make a test lobby.")));
      }}
      onSignIn={() => {
        setPartyOpen(false);
        chooseGuest(false);
      }}
      onClose={closeParty}
    />
  );

  const use = (m: AnyMatch) => {
    starting.current = null;
    match?.dispose();
    setEnded(null);
    // (An invite link is used up once you're in: back home, its join form doesn't open again.)
    setInvite(null);
    resetBoardsStrip();
    elimination.current = null;
    setWhyCut(false);
    // (Asked for once: home after this match doesn't open the boss menu again.)
    setHomeIntent(null);
    if (viewOfStep()) gameStep();
    setMatch(m);
    if (debugSwitch()) (window as unknown as { match: GameView }).match = m;
  };

  // (Kept until the match's screens are in, so a page loaded again on the way, by Try again or for a deploy, starts it again: stale.ts
  // `setStart`, Dec 23. Not a fight while a search goes on or a dungeon minion's: those belong to the search and the maze.)
  const starting = useRef<{ start: SoloStart; made: boolean } | null>(null);
  // (The same for a Battle Tower floor whose code is loading: its run's kind.)
  const floorStarting = useRef<RunKind | null>(null);
  /**
   * The game's code didn't load (Dec 23). The first time, false: its screen says so. After that the player's tap loads the page again, as
   * Try again does (an older browser keeps a failed file until it does): true. Not offline, when the page stays and says so again.
   */
  const startFailed = useRef(false);
  const reloadToStart = (): boolean => {
    if (startFailed.current && navigator.onLine !== false) return (reloadOnTap(), true);
    startFailed.current = true;
    return false;
  };
  useEffect(() => {
    setStart(() => (floorStarting.current ? { floor: floorStarting.current } : starting.current && !(starting.current.made && game.loaded()) ? { solo: starting.current.start } : null));
    return () => setStart(null);
  }, []);

  /**
   * Against bots in your browser, in the mode given or the one picked. Solo (`fill`): the queue screen fills with your
   * bots first, and a raid has 49 of them in the crowd with a boss matched to you. Boss alone: you against the boss
   * picked from the menu, at once.
   */
  const startSolo = async (mode?: ModeChoiceId, opts: { fill?: boolean; town?: string; botLevel?: number | "random"; waiting?: boolean; dungeon?: FightAsk; party?: readonly SoloBot[]; /** Match challenges (Dec 18; docs/areas/match-challenges.md): three by a seed or by ids, in a boss battle alone. */ matchChallenges?: MatchChallengesOption; /** Told the challenges' result once, at the battle's end. */ onChallenges?: (r: ChallengeResult) => void } = {}): Promise<Started> => {
    // (Solo and Boss alone resting, a kill switch: not even from a results screen's "again".)
    if (isPaused("solo")) {
      leave();
      setError(restLine("solo"));
      return "off";
    }
    unlockAudio();
    // (A solo boss battle kept on this device (step 2): "Forfeit your game in progress?" first, never recorded as left unasked. Not for a
    // random boss fight while the 1 v 1 search goes on (`waiting`): it isn't kept or recorded, so the kept one stays.)
    if (!opts.waiting && !(await askForfeitFirst(account().profile?.user.id))) return "off";
    const { fill: filled, botLevel, party: team, matchChallenges } = opts;
    const start: SoloStart | null = opts.waiting || opts.dungeon ? null : { mode, fill: filled, botLevel, party: team, matchChallenges };
    starting.current = start && { start, made: false };
    setLoading(true);
    // (Solo's code, its opening library and the match's screens, each fetched once: usually here already, play was near. One that won't
    // load says so, never a screen stuck loading: Nov 25.)
    const [engines, soloCode] = (await Promise.all([enginePool(), solo.preload().then(async (m) => (await m?.loadOpenings(), m)), battleScreens(mode === "raid" || !!opts.waiting || !!opts.dungeon)]).catch(() => null)) ?? [];
    if (!soloCode || !engines) {
      // (A dungeon minion's fight: the maze says it, `onFight`.)
      if (start && reloadToStart()) return "load";
      starting.current = null;
      setLoading(false);
      if (!opts.dungeon) setError(t(KEPT_NOT_LOADED));
      return "load";
    }
    const { SoloMatch } = soloCode;
    setLoading(false);
    // (A game found, or the search ended, while it loaded: no battle.)
    if (opts.waiting && !bossWaitRef.current) return "off";
    const fill = !!opts.fill;
    // (`botLevel`: home's Bot level box, the bots' average rating: Settings.botLevel.)
    // (The Hidden Boss starts as the child where his forms say so (RECLUSE_FORMS); ?form=adult, a test switch, starts at his adult form,
    // and so does ?phase=2, which jumps to his phase change from the man. Online, the server's settings say: lobby-options.ts.)
    const child = testParams().get("form") !== "adult" && testParams().get("phase") !== "2";
    // (`waiting`: a random boss, never the Hidden Boss.)
    const random = opts.waiting ? { bossId: "", bossHidden: false } : {};
    // (Match challenges, Dec 18: the start's, or the test switch's `?challenges=`, in a boss battle alone (no party); the seed's pick fixed now.)
    const asked = mode === "raid" && !fill && !opts.waiting && !opts.party?.length ? (opts.matchChallenges ?? challengesSwitch()) : null;
    const challenges = asked ? { matchChallenges: challengeIds(asked) } : {};
    // (A token dungeon minion's fight: the stand-in boss at the minion's Maia rating, Boss alone's way of setting a difficulty.)
    // (The Abominable Snowman on the device, his server's match out of reach: his one clock all the same, which wins nothing either way.)
    const snowClock = opts.dungeon?.bossId === SNOWMAN_MATCH.boss ? matchClockSettings(snowmanClockSeconds(snowClockAsked())) : {};
    const minion = opts.dungeon ? { bossId: opts.dungeon.bossId, bossHidden: false, bossDifficulty: 0, bossAloneMaia: opts.dungeon.maia, ...snowClock } : {};
    const base: Settings = { ...DEFAULT_SETTINGS, ...overridesFromUrl(mode, fill), recluseChild: child && recluseChildFirst(), ...(opts.botLevel !== undefined ? { botLevel: opts.botLevel } : {}), ...random, ...minion, ...challenges };
    // (Solo's party, the bots you brought on the Boss Battle screen (Eric, Dec 17): Boss alone's battle with them in it, a party's rules.
    // Never against the Hidden Boss, whose fight is Boss alone's: partyMayMeet.)
    const party = mode === "raid" && !opts.waiting && opts.party?.length && partyMayMeet(base.bossId) ? opts.party : null;
    const bots = fill || !!party;
    const m = new SoloMatch(engines, playerName(), party ? { ...base, ...soloPartySettings(party, base) } : base, practiceOn(), bots);
    m.onChallenges = opts.onChallenges ?? null;
    dungeonReturn.current = m.fromMaze = !!opts.dungeon;
    // (A random boss fight while the search goes on: played, never recorded: no battle or game on the server, not kept, no result saved.)
    if (opts.waiting) {
      waitingBattles.add(m);
      use(m);
      void m.start();
      return "on";
    }
    // A boss battle (Boss alone, a Solo raid): the server notes its start, to time it for a boss token (boss-tokens.ts).
    // (`town`: a boss challenged from the town: the server announces it in the town's chat, and how it ended.)
    if (m.settings.raid) noteSoloBattle(m, opts.town);
    // XP (Nov 9): the server times every solo game by its own clock, from now to its result (xp.ts). Left after SOLO_ABANDON.minMoves of
    // your own moves, it counts as a loss (Nov 22): the server is told at that move (never for a game with a test switch on).
    noteSoloGame(m, soloTestGame(practiceOn()) ? undefined : soloWatch(m));
    // (A boss battle, kept on this device as it's played, so a reload can resume it: step 2. Not a test game: it counts for nothing.)
    if (m.settings.raid && !soloTestGame(practiceOn())) keepSolo(m, bots, lostToTab(m), opts.dungeon && { minion: opts.dungeon.minion.id, theme: opts.dungeon.theme });
    use(m);
    // (Its screens may not be in: they say so, with Try again.)
    starting.current = start && { start, made: true };
    if (fill) m.fill();
    else m.start();
    return "on";
  };
  // (The start the page before this one was on its way into, once the account is known: asked for with a tap, so never asked again.)
  const [startAgain] = useState(() => takePlace("solo") as SoloStart | null);
  const startedAgain = useRef(false);
  useEffect(() => {
    if (!startAgain || !config || startedAgain.current) return;
    startedAgain.current = true;
    const { mode, ...opts } = startAgain;
    // (Held until it's in, or it failed: no tutorial opens in between.)
    joining(startSolo(mode, opts));
  }, [config]);

  /**
   * Resume (the card's: components/GameInProgress.tsx): back into the kept boss battle exactly where it was (SoloMatch.resume: its
   * snapshot, your moves, the time used on your turn), with the same game on the server (its 10-move mark as it was) and the same boss
   * battle (its token timed from its start). The kept game as it is at the tap, never the card's copy, claimed for this tab (account.ts
   * takeKeptSolo: another tab may have played on, ended or taken it since the card came: the review of #885, I1), then checked with the
   * server: a game recorded or replaced since isn't resumed. A tap starts the game or says why (Nov 23): a load that fails says so, and
   * one the page reloads for (stale.ts: a chunk missing) goes on in the page it loads (solo-kept.ts noteResuming), never the card again.
   */
  const resuming = useRef(false);
  const resumeKept = async (card: KeptSolo) => {
    // (One resume at a time: a second tap meanwhile is the same Resume.)
    if (resuming.current) return;
    offerKeptSolo(null);
    // (Never over a match: the card is taken off as one starts, below.)
    if (match) return;
    if (isPaused("solo")) return setError(restLine("solo"));
    const k = takeKeptSolo(card);
    if (typeof k === "string") return setError(t(k));
    unlockAudio();
    resuming.current = true;
    noteResuming(k.game);
    setLoading(true);
    const loaded = await Promise.all([keptSoloOpen(k), enginePool(), solo.preload().then(async (m) => (await m?.loadOpenings(), m)), battleScreens(!!k.settings.raid)]).catch(() => null);
    resuming.current = false;
    noteResuming(null);
    setLoading(false);
    // (A piece that wouldn't load (the game's code, the openings, an engine): said, never a silent home.)
    const [open, engines, soloCode] = loaded ?? [true];
    if (!open) return setError(t(KEPT_ENDED));
    if (!soloCode || !engines) return setError(t(KEPT_NOT_LOADED));
    const m = new soloCode.SoloMatch(engines, playerName(), { ...DEFAULT_SETTINGS, ...k.settings }, false, k.bots);
    resumeSoloBattle(m, k.battle);
    resumeSoloGame(m, k.game, soloWatch(m));
    // (A token dungeon minion's fight: its result goes back into the maze, as it would have with no reload between, Dec 22.)
    dungeonReturn.current = !!k.dungeon;
    m.fromMaze = !!k.dungeon;
    dungeonFoe.current = k.dungeon?.minion ?? "";
    dungeonTheme.current = k.dungeon?.theme ?? null;
    keepSolo(m, k.bots, lostToTab(m), k.dungeon, k.at, { user: k.user, game: k.game, battle: k.battle });
    use(m);
    try {
      await m.resume(k.kept);
    } catch {
      // (A kept game this version can't play on (a damaged entry; its first round, after his brain's load, failing too: N3): dropped,
      // with a plain line, never a stuck screen; its game on the server is recorded as left at the next load.)
      m.dispose();
      clearKeptSolo(k.game);
      dungeonReturn.current = false;
      setMatch((cur) => (cur === m ? null : cur));
      setError(t("notices.noResume"));
    }
  };
  /** Another tab took this kept battle over or ended it (solo-kept.ts SoloKeep's `lost`, I1): this tab's board stops, back home. */
  const lostToTab = (m: SoloMatch) => () => {
    m.dispose();
    void soloGameId(m).then((g) => g && leftSoloLive(g));
    dungeonReturn.current = false;
    setMatch((cur) => (cur === m ? null : cur));
    setError(t(KEPT_ELSEWHERE));
  };
  /** A minion's kept fight forfeited (Dec 22): the maze on screen holds the run as it was, so it's told, as a fight's result is. */
  const keptLost = (minion: string) => {
    if (!showingMaze) return;
    dungeonFoe.current = minion;
    backToDungeon({ won: false });
  };
  useEffect(() => onKeptAnswers({ resume: (k) => void resumeKept(k), note: setError, lost: keptLost }));
  // (The page loaded again while a Resume was loading, stale.ts: that tap goes on as its card comes, before it's drawn, never asked twice.)
  useLayoutEffect(() => {
    if (soloKept && !match && takeCarriedResume(soloKept.game)) void resumeKept(soloKept);
  }, [soloKept]);
  // (The kept battle's card (step 2): never over a match; offered again as Boss Battle opens with no match on.)
  useEffect(() => {
    if (match && soloKept) offerKeptSolo(null);
  }, [!!match, soloKept]);
  useEffect(() => {
    if (raidOpen && !match) reofferKeptSolo();
  }, [raidOpen, !!match]);
  // (The Boss Battle screen is a place (stale.ts): should the page load again for a file that won't load (a deploy, or an older
  // browser's kept failure), it comes back on Boss Battle, never home: #942, Nov 25.)
  useEffect(() => {
    if (!raidOpen || match) return;
    const here = () => ({ raid: true });
    setPlace(here);
    return () => dropPlace(here);
  }, [raidOpen, !!match]);

  /**
   * Into a Battle Tower floor (tower.ts enterTowerFloor, the only way in): Boss alone's battle with the floor's bosses at its strength
   * (the server's settings: `towerFloor`, `bossIds`), from its start, or rejoined where this device kept it. Its address is /tower, so
   * a reload rejoins it (`rejoinTower`).
   */
  const startTowerFloor = async (e: FloorEntry): Promise<boolean> => {
    unlockAudio();
    setLoading(true);
    floorStarting.current = e.kept.kind ?? "solo";
    const [engines, soloCode] = (await Promise.all([enginePool(), solo.preload().then(async (m) => (await m?.loadOpenings(), m)), battleScreens(true)]).catch(() => null)) ?? [];
    floorStarting.current = null;
    setLoading(false);
    // (The tower says so, down in its lobby: Town.tsx `floorGo`.)
    if (!soloCode || !engines) return false;
    // (The floor's own strength: no difficulty, no Maia of your pick, no boss avoided or resting: the server dealt them.)
    const base: Settings = { ...DEFAULT_SETTINGS, ...overridesFromUrl("raid"), bossDifficulty: 0, bossAloneMaia: 0, bossHidden: false, bossUnfinished: false, bossesOff: undefined, ...e.start.settings };
    // (The refilling test switch, Eric's preview: a Dice Block carried in from floor 1 when you hold none, added on this device only, last in
    // the floor's list so a reload deals it the same place; no ledger, nothing on the server (its use is never reported: FloorPlay.keep).)
    const towerItems = base.towerUnlimitedTest ? withTestDice(base.towerItems) : base.towerItems;
    const settings: Settings = towerItems ? { ...base, towerItems } : base;
    const m = new soloCode.SoloMatch(engines, playerName(), settings, false, false);
    // (The switch kept with the floor, and its list with the Dice Block, so its rolls are never reported, after a reload too.)
    m.tower = new FloorPlay(settings.towerUnlimitedTest ? { ...e.kept, settings: { ...e.kept.settings, towerUnlimitedTest: true, ...(towerItems ? { towerItems } : {}) } } : e.kept, e.best);
    // (Kept at once: a reload before its first step still knows this device holds the floor.)
    m.tower.begin();
    // (XP: every floor is a counted solo game, timed by the server; a rejoin goes on with the floor's own: xp.ts noteFloorGame.)
    noteFloorGame(m, e.game ? e.kept : null, (id) => m.tower?.noteXp(id));
    towerReturn.current = true;
    setTowerBack(null);
    history.replaceState(null, "", `/tower${location.search}`);
    use(m);
    // (A kept game that can't be played on: dropped, and the same floor from its start, no life spent. Dec 23.)
    if (e.game)
      void m.resume(e.game).catch(() => {
        m.dispose();
        const { game: _game, ...kept } = m.tower!.floorKept;
        void startTowerFloor({ ...e, kept, game: null });
      });
    else m.start();
    return true;
  };
  useEffect(() => onEnterFloor(startTowerFloor), []);
  /**
   * A two-board match (two-boards.ts startTwoBoardMatch, Dec 17; docs/areas/two-boards.md): one Boss alone battle per opponent, at its
   * Maia rating, under one coordinator (your one clock, the God King's pool and board pick, the joint result), on its own screen. Each
   * board's own move clock is past any bank, so the match's decides; their bosses share one Maia worker. Kept on the device for a
   * caller that names its fight (`keep`: two-boards-kept.ts). `onLeave` (or home) when its result is left.
   */
  const startTwoBoards = async (o: TwoBoardOptions): Promise<Started> => {
    if (isPaused("solo")) {
      setError(restLine("solo"));
      return "off";
    }
    // (It's one solo game on the server (two-boards-xp.ts), so a kept game asks first, as before a boss battle; not this very match, kept.)
    const kept = o.keep && loadKeptPair(o.keep) ? keptPairGame() : null;
    if (!kept && !(await askForfeitFirst(account().profile?.user.id))) return "off";
    unlockAudio();
    setLoading(true);
    // (Kept, and its game ended on the server meanwhile (another device's start): dropped there, and the match starts again.)
    const [engines, soloCode, pair] = (await Promise.all([enginePool(), solo.preload().then(async (m) => (await m?.loadOpenings(), m)), battleScreens(true), kept && keptSoloOpen(kept)]).catch(() => null)) ?? [];
    setLoading(false);
    if (!soloCode || !engines || !pair) {
      if (!o.fight) setError(t(KEPT_NOT_LOADED));
      return "load";
    }
    dungeonReturn.current = !!o.fight;
    const maia = soloCode.sharedMaia();
    const tb = new pair.TwoBoardMatch(
      o,
      (opp, _i, kept) => {
        const m = new soloCode.SoloMatch(engines, playerName(), {
          ...DEFAULT_SETTINGS,
          ...overridesFromUrl("raid", true),
          bossId: opp.bossId,
          bossAloneMaia: opp.maia,
          bossDifficulty: 0,
          bossHidden: false,
          bossUnfinished: false,
          bossesOff: undefined,
          // (Powers off: his ultimate never comes; a boss without rules of his own (a minion) has none at all. TwoBoardOpponent.powers.)
          ...(opp.powers ? {} : { bossNoUltTest: true }),
          // (The match's clock decides: each board's own move clock past any bank, no bank of its own.)
          bossAloneClock: false,
          bossClock: false,
          timeBankSeconds: 24 * 3600,
          timeIncrementSeconds: 0,
          moveClockSeconds: 24 * 3600,
          moveClockSteps: [],
          ...kept?.settings,
        }, false, false);
        m.shareMaia(maia);
        return pair.soloBoard(m);
      },
      () => maia.close(),
      // (Match challenges, Dec 18: one tracker for the match, counted over both boards; docs/areas/match-challenges.md.)
      { tracker: (ids) => new soloCode.ChallengeTracker(ids), questDone: () => play("questDone") },
    );
    pair.notePair(tb, { test: soloTestGame(practiceOn()), result: soloResult, facts: (m) => soloWatch(m).facts() });
    if (debugSwitch()) (window as unknown as { twoBoards: TwoBoardMatch }).twoBoards = tb;
    setTwoBoards((was) => (was?.dispose(), tb));
    tb.start();
    return "on";
  };
  useEffect(() => onTwoBoards((o) => void startTwoBoards(o)), []);
  // (The test address, /?twoboards=1: two roster bosses at TWO_BOARDS.testMaia, powers off; tb1, tb2, tbmaia, tbpowers, tbclock (your
  // bank in seconds) and tbinc (its increment, with tbclock) its switches.)
  // (Once the account's config says whether test switches are on: read before it, they're all off.)
  const twoBoardsTest = useRef(false);
  useEffect(() => {
    const q = testParams();
    if (twoBoardsTest.current || q.get("twoboards") !== "1") return;
    twoBoardsTest.current = true;
    const bank = Number(q.get("tbclock"));
    const inc = q.has("tbinc") ? Number(q.get("tbinc")) : TWO_BOARDS.clock.incrementSeconds;
    // (`?challenges=`, as on a boss battle: the match's three, counted over both boards.)
    const asked = challengesSwitch();
    startTwoBoardMatch({ opponents: testOpponents(q), ...(bank > 0 ? { clock: { bankSeconds: bank, incrementSeconds: inc } } : {}), ...(asked ? { matchChallenges: asked } : {}) });
  }, [config]);
  /** A maze pair's match as it's kept on this device: the account's, for this run and minion. */
  const pairKey = (ask: FightAsk) => `${account().profile?.user.id ?? ""}:${ask.run.id}:${ask.minion.id}`;
  /**
   * Leaving a two-board match's result: its caller's way out (onLeave), else home. `page`: a computer's side menu took you to a page of
   * your own (twoBoardsNav), which takes the place of the caller's way out (its onResult was called as the match ended).
   */
  const leaveTwoBoards = (page = false) => {
    const tb = twoBoards;
    tb?.dispose();
    setTwoBoards(null);
    // (A dungeon pair's match left by a computer's side menu: its result goes back to the maze, as a minion's fight left that way does.)
    if (page && dungeonReturn.current) backToDungeon({ won: !!tb?.result?.won });
    else if (!page) tb?.options.onLeave?.();
  };
  /** Your champion is in for the boss battle on screen, or there is none: no other mode waits for him, and he stays the same until its result. */
  const championReady = useBattleChampion(
    (!!match?.boss && !unmet(match) && match.phase.kind !== "results") || !!twoBoards,
    match instanceof NetMatch && !!game.loaded() && !(match.phase.kind === "boss" && match.phase.intro),
  );
  /** The battle's screens are here for the party's floor on its way in (`floorWaits`; a reload's splash), or didn't come, which its own screen says. */
  const [floorCode, setFloorCode] = useState(true);
  /** A party's floor on its way in (Dec 24): the room you stood in stays up until its battle's first picture is here, never its lobby's page. */
  const floorWaits = match instanceof NetMatch && !!match.towerParty && !match.error && showTown && (unmet(match) || !floorCode || !championReady);
  /**
   * Into a Battle Tower party's floor (Nov 20; tower-party.ts enterPartyFloor, the floor room's walk-in done): its match room, joined
   * with your pass and seat as a Boss Battle party's battle, the floor's settings (towerPartySettings: its bosses, its strength, the
   * party rule with ties to the engine's best). Kept on this device by its room's code, so a reload there is still the tower's floor.
   */
  const startPartyFloor = (e: PartyFloorEntry) => {
    keepPartyFloor({ lobby: e.lobby, floor: e.floor, bosses: e.bosses, beaten: e.beaten, ...(e.lives !== undefined ? { lives: e.lives } : {}), ...(e.mine ? { mine: e.mine } : {}), ...(e.host ? { host: e.host } : {}) });
    setTowerBack(null);
    joinLobby(e.lobby, { party: { pass: e.pass, seat: e.seat, boss: "", difficulty: "normal" } });
  };
  useEffect(() => onEnterPartyFloor((e) => startPartyFloor(e)), []);
  useEffect(() => onTowerPartyOver((why) => setTowerPartyNote(justNow(why))), []);
  /**
   * Opened at /tower (a reload during a floor's match, the app reopened): the floor kept on this device is rejoined where it was (PR 10's
   * restore); none (or one this device can't play on): the town, whose tower's clerk says Continue.
   */
  useEffect(() => {
    if (location.pathname !== "/tower") return;
    history.replaceState(null, "", `/town${location.search}`);
    const kept = loadKept();
    if (!kept || kept.done || !kept.game) return setFloorBack(false);
    // (The lobby's art builds now, under the waiting page: the rooms after this floor load ahead only with it in, tower-ahead.ts.)
    void import("./town/shops/tower-art.ts").catch(() => undefined);
    void askFloor(0, kept.kind ?? "solo")
      .then((a) => !leftWait.current && a.kind === "entry" && a.entry.game && startTowerFloor(a.entry))
      .finally(() => setFloorBack(false));
  }, []);
  // (A floor the page before this one was on its way into, Dec 23: an older browser's second Start loads the page again. The same floor, no
  // second tap; not in after all, the town, whose tower's clerk has it.)
  useEffect(() => {
    const kind = takePlace("floor") as RunKind | null;
    if (kind) joining(askFloor(0, kind).then((a) => a.kind === "entry" && startTowerFloor(a.entry)));
  }, []);

  /**
   * Into a lobby by code. A queue lobby (PLAY) brings the queue's own settings (the server's, remembered with the
   * code for a reload); a lobby you made, the mode you made it in.
   */
  const joinLobby = (code: string, opts: { queue?: "crowd" | "raid"; mode?: ModeChoiceId; typed?: boolean; resume?: boolean; away?: number; party?: { pass: string; seat: number; boss: string; difficulty: string; /** Santa's refereed match (the token maze's boss): the server's own settings for it. */ santa?: boolean; /** The Abominable Snowman's refereed match (Dec 21), as Santa's. */ snowman?: boolean }; /** The Hidden Boss's fight from his room: your pass and seat. */ room?: { pass: string; seat: number }; crowdPass?: string } = {}): NetMatch => {
    // (The Hidden Boss's fight from his room, kept as you went in: a page loaded again during it is still his room's, and its way out is his door.)
    const room = opts.room ?? (opts.party ? null : keptHiddenFight(code));
    if (room) townReturn.current ??= { c: -1, r: -1, facing: 1, view: 0 };
    const party = room ? { pass: room.pass, seat: room.seat, boss: HIDDEN_ROOM.boss, difficulty: "normal" } : opts.party;
    const key = `brc.queue.${code.toUpperCase()}`;
    let queue = opts.queue;
    try {
      if (queue) localStorage.setItem(key, queue);
      else queue = (localStorage.getItem(key) as "crowd" | "raid" | null) ?? undefined;
    } catch {
      // No storage.
    }
    if (!opts.queue) playNowTries.current = 0;
    unlockAudio();
    setError(null);
    const m = new NetMatch(code.toUpperCase(), playerName(), enginePool, queue ? false : practiceOn());
    // (A Battle Tower party's floor, this room's (tower-party.ts keepPartyFloor): its strip, and the way back into the tower after it.)
    const floor = partyFloorOf(code);
    if (floor) {
      m.towerParty = { floor: floor.floor, bosses: floor.bosses, beaten: floor.beaten, ...(floor.lives !== undefined ? { lives: floor.lives } : {}), ...(floor.mine ? { mine: floor.mine } : {}), ...(floor.host ? { host: floor.host } : {}) };
      towerReturn.current = true;
      setFloorCode(!!game.loaded());
      void game.preload().then(() => setFloorCode(true));
    }
    m.settings = floor
      ? { ...DEFAULT_SETTINGS, ...towerPartySettings({ towerFloor: floor.floor, bossId: floor.bosses[0] ?? "", bossIds: floor.bosses, bossAvoid: "" }) }
      : room
      ? { ...DEFAULT_SETTINGS, ...hiddenRoomSettings() }
      : opts.party?.santa
      ? { ...DEFAULT_SETTINGS, ...santaMatchSettings() }
      : opts.party?.snowman
      ? { ...DEFAULT_SETTINGS, ...snowmanMatchSettings(snowmanClockSeconds(snowClockAsked())) }
      : party
      ? { ...DEFAULT_SETTINGS, ...bossPartySettings(party.difficulty), ...(party.boss ? { bossId: party.boss } : {}) }
      : queue
        ? { ...DEFAULT_SETTINGS, ...(queue === "raid" ? RAID_SETTINGS : modeSettings("crowd", { augments: true })) }
        : { ...DEFAULT_SETTINGS, ...overridesFromUrl(opts.mode) };
    if (party) {
      m.partyPass = party.pass;
      m.partySeat = party.seat;
      m.auto = true;
      m.hiddenRoom = !!room;
    }
    // (A 50 v 50 party's lobby: its seats held under the party's pass, so everyone in it plays on one team. A reload there: the pass
    // it was joined with, so it's still the party's: M2.)
    const crowd = party ? null : (opts.crowdPass ?? crowdPassFor(code));
    if (crowd) {
      m.partyPass = crowd;
      crowdPass.current = crowd;
    }
    // (The maze's refereed match joined again after a reload: its pass, which says it's the maze's (`fromMaze`), and where leaving goes.)
    mazeMatch.current = party ? null : keptMazeMatch(code);
    if (mazeMatch.current) m.partyPass = mazeMatch.current.pass;
    // The queue shows at once (not "Connecting…"); the lobby confirms it.
    if (queue) m.auto = true;
    // A code typed into Join that leads nowhere is "Can't join", not the note.
    m.typed = !!opts.typed;
    // Back into a match already being played: no queue screen on the way.
    if (opts.resume || keptPage(m.code)) {
      m.resuming = true;
      m.auto = false;
    }
    // (When its search began: the queue's lobby, for home's rows and the bar.)
    if (queue) searchSince.current.set(m, opts.away ?? Date.now());
    // A reload carrying on with a lobby you'd stepped out of (`away`, when its search began): you browse on, still queued.
    if (opts.away !== undefined && queue) {
      setCurrentMatch(m.code);
      setAwayMatch(m);
      m.connect();
      return m;
    }
    use(m);
    // Seated here: opening the app from scratch comes back to it (until you leave on purpose or it ends).
    setCurrentMatch(m.code);
    gameStep(`/lobby/${m.code}${location.search}`);
    m.connect();
    return m;
  };

  const createLobby = async (modeId?: ModeChoiceId) => {
    setLoading(true);
    // (The lobby's screen, with the match's: home stays, loading, until both are here, never a blank screen between: Nov 17.)
    const screens = game.preload();
    try {
      // (The test switches ride along for those allowed them; the server checks again: lobby-options.ts.)
      const params = testParams();
      params.delete("debug");
      const mode = modeId ?? chosenMode();
      params.set("mode", mode);
      if (mode === "raid") {
        // (The server sets up the raid: the boss picked, else one a step above the group.)
        if (chosenBoss()) params.set("boss", chosenBoss());
        else if (bossTierFromUrl()) params.set("boss", String(bossTierFromUrl()));
      }
      const { body } = await postFor<{ code?: string; message?: string; banned?: boolean }>(`/api/lobby?${params}`);
      if (body.banned) return showBanNotice();
      if (!body.code) throw new Error(fromServer(body.message) ?? t("notices.noLobby"));
      await screens;
      joinLobby(body.code, { mode });
      return body.code;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setLoading(false);
    }
  };

  /** PLAY: the queue for a mode (the 50 v 50 lobby that's filling up, or a raid's). Its answer, true: refused or failed (not canceled). */
  const playNowTries = useRef(0);
  const playNowMode = useRef<{ mode: "crowd" | "raid"; type: Exclude<MatchmakingType, "solo"> }>({ mode: "crowd", type: "default" });
  const retriedFor = useRef<AnyMatch | null>(null);
  /** Servers busy: in line for a seat (the queue screen says so, with about how long). */
  const [inLine, setInLine] = useState<{ mode: "crowd" | "raid" | "squads"; waitSeconds: number } | null>(null);
  const offline = !!(match || duel || inLine || crowdParty || twoBoards) && !gameAddress.current;
  // (A queue, a lobby or a game is on, or on its way back: the step on top is its own, checked here after every drawing. front-steps.ts, `holdStep`.)
  gameUp.current = () => offline || !!gameAddress.current || !!keptPage(comingBack());
  useLayoutEffect(() => {
    if (!frontDoor.current && gameUp.current()) holdStep();
  });
  useEffect(() => {
    if (!offline) offlineAddress.current = null;
    else if (!viewOfStep()) offlineAddress.current = location.pathname + location.search;
  });
  const lineRun = useRef(0);
  const playNow = async (mode: "crowd" | "raid", type: Exclude<MatchmakingType, "solo"> = "default", retry = false, ticket?: string): Promise<boolean> => {
    playNowTries.current = retry ? playNowTries.current + 1 : 1;
    playNowMode.current = { mode, type };
    const run = ++lineRun.current;
    unlockAudio();
    setLoading(true);
    setError(null);
    try {
      const q = new URLSearchParams();
      if (mode === "raid") q.set("mode", "raid");
      if (type === "botsoff") q.set("type", "botsoff");
      // (?pool=NAME: a queue of its own, a test switch; kept after leaving a queue drops it from the address.)
      const pool = queuePool();
      if (pool) q.set("pool", pool);
      // (?afk=0 with it: the pool's 50 v 50 misses as before Nov 4, for a test that idles on purpose.)
      if (pool && testParams().get("afk") === "0") q.set("afk", "0");
      // (Already in line: from "let bots fill" when the servers were busy.)
      if (ticket) q.set("ticket", ticket);
      for (;;) {
        const { res, body } = await postFor<{ code?: string; message?: string; busy?: boolean; ticket?: string; waitSeconds?: number; retryMs?: number; banned?: boolean; signUp?: boolean }>(`/api/play${q.size ? `?${q}` : ""}`);
        if (run !== lineRun.current) return false; // Canceled while asking.
        // (A guest where sign-in is set up, refused by the server's guest gate: the sign-up prompt in place of an error line.)
        if (body.signUp) {
          setInLine(null);
          // (Asking again after a lobby that filled: home first, the queue screen having nothing left to wait for. A session that has ended
          // opens no prompt, the app still taking you for signed in, so the server's words say why.)
          if (retry) leave();
          if (!openSignUp() && retry) setError(fromServer(body.message) ?? t("notices.noMatch"));
          return true;
        }
        // Banned for fair play: the ban notice, with its appeal (solo stays open).
        if (body.banned) {
          setInLine(null);
          if (retry) leave();
          showBanNotice();
          return true;
        }
        if (body.code) {
          setInLine(null);
          joinLobby(body.code, { queue: mode });
          return false;
        }
        // "Servers are busy, you're in line: about N s": wait as told, then ask again with the ticket (same place).
        // A 429 while in line just means ask a little later.
        if ((body.busy && body.ticket) || (res.status === 429 && inLineNow(run))) {
          if (body.ticket) q.set("ticket", body.ticket);
          if (viewOfStep()) gameStep();
          setInLine((cur) => ({ mode, waitSeconds: body.waitSeconds ?? cur?.waitSeconds ?? 30 }));
          setLoading(false);
          await new Promise((r) => setTimeout(r, Math.max(1000, body.retryMs ?? 3000)));
          if (run !== lineRun.current) return false;
          continue;
        }
        throw new Error(fromServer(body.message) ?? t("notices.noMatch"));
      }
    } catch (e) {
      if (run !== lineRun.current) return false;
      setInLine(null);
      setError((e as Error).message);
      return true;
    } finally {
      if (run === lineRun.current) setLoading(false);
    }
  };
  /** Whether PLAY run `run` is already waiting in line (a 429 then means "ask later", not an error). */
  // Once play is near (a match, the queue, the Boss raid screen, Squads, 1 v 1): the whole engine pool, the match's screens,
  // solo's code and its opening library (Nov 10, phone load: none of it on home), so entering a match doesn't wait for them.
  /** The match's screens are in (or wouldn't load, which they say themselves). */
  const [screensIn, setScreensIn] = useState(!!game.loaded());
  const playNear = !!match || !!inLine || raidOpen || !!squads || !!duelQueue || (!!duel && !focusFor(duel)) || !!awayMatch || !!awaySquads;
  useEffect(() => {
    if (!playNear) return;
    void enginePool().catch(() => {});
    void game.preload().then(() => setScreensIn(true));
    void championFile.load();
    void solo.preload().then((m) => m?.loadOpenings().catch(() => {}));
  }, [playNear]);
  // (A 1 v 1 in Focus mode opened in the middle needs none of that, only its own small screen; its end asks for what it needs.)
  const focused = !playNear && !!duel;
  useEffect(() => void (focused && focusScreen.preload().then(() => setScreensIn(true))), [focused]);
  const lineState = useRef(inLine);
  lineState.current = inLine;
  const inLineNow = (run: number) => run === lineRun.current && !!lineState.current;
  const leaveLine = () => {
    lineRun.current++;
    setInLine(null);
    setLoading(false);
  };

  /**
   * Bots off → Default, from the queue: this seat is handed back and you're in Default's queue at once, your wait so
   * far counting (bots fill a minute after you first joined). If the lobby filled meanwhile, you just stay in it.
   */
  const letBotsFill = async () => {
    if (!(match instanceof NetMatch) || !match.botsOff) return;
    const from = match;
    const q = new URLSearchParams({ type: "default", from: from.code });
    if (from.settings.raid) q.set("mode", "raid");
    const pool = queuePool();
    if (pool) q.set("pool", pool);
    try {
      const res = await fetch(`/api/play?${q}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seat: from.seat }) });
      const body = (await res.json()) as { code?: string; busy?: boolean; ticket?: string };
      if (!res.ok || onScreen.current !== from) return;
      // Servers busy: the seat is already handed back, so wait in Default's line (your wait still counts).
      if (body.busy && body.ticket) {
        forgetSeat(from.code);
        setCurrentMatch(null);
        from.dispose();
        setMatch(null);
        void playNow(from.settings.raid ? "raid" : "crowd", "default", false, body.ticket);
        history.replaceState(null, "", `/${location.search}`);
        return;
      }
      if (!body.code) return;
      forgetSeat(from.code);
      joinLobby(body.code, { queue: from.settings.raid ? "raid" : "crowd" });
    } catch {
      // Offline: stay where you are.
    }
  };

  /**
   * Resign or Leave, from any match screen's top line (MatchMenu, match-exit.ts). Solo: the results at once. Online: the
   * server's answer brings them (the screen stays meanwhile). Before move 1, and online once you're out: home.
   */
  useEffect(
    () =>
      onExitMatch(() => {
        const m = onScreen.current;
        if (!m?.exit) return;
        const home = m.exitHome;
        // (Gone on purpose: opening the app again doesn't bring you back.)
        setCurrentMatch(null);
        // (Cut from a 50 v 50: home tells you what you earned once the match has ended.)
        if (home && m instanceof NetMatch && cutFromCrowd(m)) noteCutLeave({ code: m.code, place: m.placement ?? m.standings().find((s) => s.isYou)?.placement ?? null, of: m.totalPlayers, at: Date.now() });
        m.resign();
        if (home) leave();
      }),
    [match],
  );
  // Online, a resign that went home (before move 1, once out, or no answer from the server): home now.
  useEffect(() => {
    if (match instanceof NetMatch && match.exited) leave();
  });
  // Where the app is, for error reports and bug reports (problems.ts): the screen, mode, boss and lobby code.
  useEffect(() =>
    noteWhere({
      screen: screenOf(
        match,
        squads ? `squads ${squads.lobby?.phase ?? "joining"}` : inLine ? "queue" : showSettings ? "settings" : handbook ? "handbook" : showShop || (profileOpen ? "profile" : "home"),
      ),
      mode: match ? `${match instanceof NetMatch ? "online" : "solo"} ${match.settings.raid ? "raid" : match.settings.mode}` : squads ? "online squads" : null,
      boss: match?.boss?.id ?? null,
      code: match instanceof NetMatch ? match.code : (squads?.code ?? party?.code ?? null),
    }),
  );
  // The screen stays awake (Dec 4, wake-lock.ts) in any queue (on its screen or stepped out of it), a lobby waiting to start, and any
  // match or game you play or watch, its result too until you leave it; it sleeps as usual everywhere else. A party waiting on its own
  // screen is a lobby too (Dec 15): Squads' party sheet, 50 v 50's party screen.
  useWakeLock(
    !!match ||
      !!inLine ||
      !!awayMatch ||
      !!awaySquads ||
      (!!squads && !squads.error) ||
      (partyOpen && !!party && !party.done) ||
      (!!crowdParty && !crowdParty.done) ||
      !!duel ||
      !!watching ||
      duelQueue?.state.kind === "searching",
  );

  /** Out of a Battle Tower floor (`m`), into the town's tower: `early`, its battle never shown; `there`, the town still on screen. */
  function intoTower(m: AnyMatch | null, early: boolean, there = false) {
    towerReturn.current = false;
    const play = m instanceof NetMatch ? null : (m?.tower ?? null);
    const partyFloor = m instanceof NetMatch ? m.towerParty : null;
    if (partyFloor) forgetPartyFloor();
    if (there) setTowerBack(null);
    else if (play) setTowerBack({ play });
    // (Left before its battle showed: the tower's lobby, with no result to wait for.)
    else if (partyFloor && early) setTowerBack({ lobby: true });
    // (The party's result goes with it: a friend's climb isn't on this device's account to read, Dec 4.)
    else if (partyFloor) setTowerBack({ party: { ...partyFloor, won: m?.phase.kind === "results" && !!m.phase.bossResult && floorOutcome(m.phase.bossResult) === "won", away: m instanceof NetMatch && m.leftHow === "away", kicked: m instanceof NetMatch && m.leftHow === "kicked" } });
    setTownSeat(null);
    setTownStand(null);
    setShowTown(true);
    history.replaceState(null, "", `/town${location.search}`);
  }

  const leave = () => {
    starting.current = null;
    // (Leaving while PLAY or Play again asks for another lobby: it stops asking.)
    if (match && (retriedFor.current === match || againFrom === match)) leaveLine();
    // (A random boss fight's end: back to the search's stage, the search going on.)
    bossWaitRef.current = false;
    // On purpose: opening the app again doesn't bring you back to this match.
    setCurrentMatch(null);
    // Leaving a lobby before it starts (Cancel in the queue) frees the seat.
    // (A party's floor too while its room waits, though the battle may have just begun: free before its first move.)
    const early = unmet(match) || floorWaits;
    if (early && match instanceof NetMatch) match.leave();
    else match?.dispose();
    // Done with a match that's over: this device forgets its seat (its old link then says it has ended).
    if (match instanceof NetMatch && match.phase.kind === "results") forgetSeat(match.code);
    setMatch(null);
    // A Battle Tower floor: back into the town's tower (the floor room, or the lobby after a free leave), its result sent there.
    // (A party floor's: back into the tower's floor room with your party, Nov 20.)
    if (match instanceof NetMatch && match.towerParty) forgetPartyFloor();
    setTowerBack(null);
    if (towerReturn.current) return intoTower(match, early);
    // A token dungeon minion's fight: back into the dungeon with its result (a draw or a leave counts as a loss).
    if (dungeonReturn.current) {
      const won = match?.phase.kind === "results" && !!match.phase.bossResult && floorOutcome(match.phase.bossResult) === "won";
      // (Santa's refereed match can end with no result, when the server couldn't referee a turn: nothing is won or lost in the maze.)
      const none = match?.phase.kind === "results" && !!match.phase.noResult;
      // (And it can be left before its battle: a refused join's Home, or backing out of its lobby or loading screen. That costs
      // nothing either. Before, it cost a life: the review of #1560, S4. A resign once the battle is up is still a loss.)
      const never = unmet(match);
      // (The end card's line: a match that fell back to the device's word won no crate, as one fought on the device.)
      santaFought.current = { ...santaFought.current, refereed: match instanceof NetMatch && !match.unvouched };
      backToDungeon({ won, none: none || never, unmet: never });
      return;
    }
    // A boss's battle from the town's challenge: back to the town square, where you stood as you challenged it.
    const back = townReturn.current;
    if (back) {
      townReturn.current = null;
      setGoodbyeFrom(bossFromTown.current);
      bossFromTown.current = null;
      setTownStand(back.c >= 0 ? back : null);
      setTownSeat(null);
      setShowTown(true);
      history.replaceState(null, "", `/town${location.search}`);
      return;
    }
    history.replaceState(null, "", "/");
  };

  // (Asked at the tap, never kept from the app's last draw: a game's end doesn't always draw the app again.)
  gameOver.current = () => {
    if (match) {
      if (match.phase.kind !== "results" && !(match instanceof NetMatch && match.error)) return null;
      return { go: leave, world: towerReturn.current || !!dungeonReturn.current || !!townReturn.current };
    }
    if (squads) return squads.lobby?.phase === "results" || squads.resigned || squads.error ? { go: leaveSquads, world: false } : null;
    if (duel) {
      const snap = duel.snapshot();
      if (snap.phase !== "over" && !snap.gone) return null;
      return duelTown.current ? { go: () => backFromTownDuel(false), world: true } : { go: leaveDuel, world: false };
    }
    return twoBoards?.result ? { go: () => leaveTwoBoards(), world: true } : null;
  };

  /** Where the computer's side menu goes (front-door pages and, since Oct 29, the town square, outside a match). */
  const goHome = () => {
    // (The town square is in the frame on a computer: every menu item leaves it; Chess Town sets it again.)
    setShowTown(false);
    setTowerBack(null);
    setTownSeat(null);
    setTownStand(null);
    closeProfile();
    setShowSettings(false);
    setHandbook(null);
    setShowShop(false);
    setShowFriends(false);
    setShowLadder(false);
    setShowSoundtrack(false);
    setShowRush(false);
    setShowBench(false);
    setEventView(null);
    // (Auto chess, the Colosseum and a game watched are left too: audit pass 3, item 31, a Weekly Cup game pulled you out of one, and
    // Back to the event or Home then landed back in it, a watched game's socket still open.)
    setShowAutoChess(false);
    setShowColosseum(false);
    endWatch();
    // (The address follows the page as it draws: front-steps.ts, syncStep.)
  };
  const nav: FrontNav = {
    home: () => {
      goHome();
      setHomeIntent(null);
      setRaidOpen(false);
    },
    chessTown: () => {
      // (A guest where sign-in is set up has no town, Dec 2: the sign-up prompt, home as it was.)
      if (guestTap()) return;
      goHome();
      setHomeIntent(null);
      setRaidOpen(false);
      // (The town square, as /town opens it: the page replaces the front door, as Auto chess's does.)
      setShowTown(true);
      history.replaceState(null, "", "/town");
    },
    soloBoss: () => {
      goHome();
      setHomeIntent(null);
      setRaidFull(false);
      setRaidOpen(true);
    },
    // (A guest where sign-in is set up, Dec 14: Play with friends, Daily Quests, friends, the ladder and the Weekly Cup are locked, each
    // tap the sign-up prompt with the page as it was.)
    friends: () => {
      if (guestTap()) return;
      goHome();
      setHomeIntent({ kind: "friends", n: Date.now() });
    },
    // (Daily Quests, the computer's side menu (Eric, Nov 10): home, its quests overlay open.)
    quests: () => {
      if (guestTap()) return;
      goHome();
      setRaidOpen(false);
      setHomeIntent({ kind: "quests", n: Date.now() });
    },
    shop: () => {
      if (guestTap()) return;
      // (On the shop's page already, it stays on the tab you're on; from its Inventory tab, the Shop tab.)
      const at = frontView();
      goHome();
      setShowShop((at.page === "shop" && at.tab !== "locker" && at.tab) || "shop");
    },
    // (Your inventory: the shop's page on its Inventory tab. Eric, Dec 30.)
    inventory: () => {
      if (guestTap()) return;
      goHome();
      setShowShop("locker");
    },
    profile: () => {
      goHome();
      openProfile({ you: true, name: account().profile?.user.name ?? "" });
    },
    settings: () => {
      goHome();
      setShowSettings(true);
    },
    friendsList: () => {
      if (guestTap()) return;
      goHome();
      setShowFriends(true);
    },
    // (The Handbook: Eric, Dec 1, "on the left menus that are always persistent there".)
    handbook: (section?: string) => {
      goHome();
      openHandbook("home", section);
    },
    // (The season ladder: Eric, Nov 25, "visible from the left panel on desktop"; a phone's way in is home's "LADDER ›".)
    ladder: () => {
      if (guestTap()) return;
      goHome();
      setShowLadder(true);
    },
    // (The Weekly Cup: the live or next event's page; a computer's side menu has it under Ladder.)
    events: () => void (guestTap() || openEvent(null)),
    signIn: () => chooseGuest(false),
  };
  /** The page the side menu asked for, the game left. `maze`: it was a dungeon's fight, so the page opens as the maze's own menu opens it. */
  const sideGo = (k: MatchPage | (() => void), maze?: boolean) => (typeof k === "function" ? k() : maze ? setSideNext({ page: k, from: "maze" }) : nav[k]());
  /**
   * A computer's side menu on a game screen (GameFrame, Nov 1): the page it asks for. Something to leave (`exit`): its
   * confirm first, the same as the gear's (ConfirmExit), then the leaving; the page once that's out (sideNext, below). Nothing
   * to leave: `idle` leaves at once, then the page.
   */
  const sideExits: Partial<Record<SideFrom, () => MatchExit | null>> = {};
  const sideNav = (from: SideFrom, exit: () => MatchExit | null, idle: () => void): FrontNav => {
    sideExits[from] = exit;
    const page = (k: MatchPage) => () => {
      if (exit()) return setSideAsk({ from, then: k });
      const maze = dungeonReturn.current;
      idle();
      sideGo(k, maze);
    };
    return { home: page("home"), chessTown: page("chessTown"), soloBoss: page("soloBoss"), friends: page("friends"), quests: page("quests"), shop: page("shop"), inventory: page("inventory"), profile: page("profile"), settings: page("settings"), friendsList: page("friendsList"), ladder: page("ladder"), handbook: page("handbook"), events: page("events") };
  };
  // The town's side menu (and its panel, and the global chat's sign-in): each page that leaves asks first. Chess Town itself doesn't.
  // Play with friends, Daily Quests, Shop & crates and Profile open over the town instead (townLayer; another of them switches it, Chess
  // Town closes it): only a computer's town has the side menu.
  const openTownLayer = (l: NonNullable<typeof townLayer>) => {
    closeProfile();
    setTownLayer(l);
  };
  const closeTownLayer = () => {
    closeProfile();
    setTownLayer(null);
  };
  /**
   * Out of the dungeon: its Back (to the town, where you stood at its gate, or home if it was opened by its address), the side menu's Chess
   * Town (`town`: the town either way), or another page (`page`: that page opens next). The run is saved (server-save.ts).
   */
  const leaveDungeon = (town = false, page = false) => {
    setDungeonTokens(false);
    // (The last fight's result goes with the screen: come back in, it must not settle a fight it wasn't for.)
    keepFightResult(null);
    setDungeonResult(null);
    const back = dungeonFromTown.current;
    dungeonFromTown.current = null;
    // (Its step goes on as the town's; taken by the back gesture, the town pushes its own.)
    const step = mazeStepGone.current ? null : TOWN_STEP;
    mazeStepGone.current = false;
    mazeOver.current = false;
    if (!page && (back || town)) {
      setTownStand(back && back.c >= 0 ? back : null);
      setTownSeat(null);
      setShowTown(true);
      history.replaceState(step, "", "/town");
      return;
    }
    history.replaceState(null, "", "/");
  };
  const townNav: FrontNav = {
    ...nav,
    home: () => askLeave(TOWN_BACK_TO, nav.home),
    // (In the dungeon, which sits in the town's frame: back to the town where you stood, as its Back, which asks too.)
    chessTown: () => (townLayer ? closeTownLayer() : showingMaze ? askLeaveMaze({ to: "town", go: () => leaveDungeon(true) }) : nav.chessTown()),
    soloBoss: () => askLeave("boss", nav.soloBoss),
    friends: () => openTownLayer({ page: "friends" }),
    quests: () => openTownLayer({ page: "quests" }),
    // (On the shop's page already, it stays on the tab you're on, as from the main menu.)
    shop: () => openTownLayer({ page: "shop", tab: townLayer?.page === "shop" && !profileOpen && townLayer.tab !== "locker" ? townLayer.tab : undefined }),
    inventory: () => openTownLayer({ page: "shop", tab: "locker" }),
    profile: () => openTownLayer({ page: "profile", you: { you: true, name: account().profile?.user.name ?? "" } }),
    // (The ladder over the town too, as the shop and your profile: a page to look at, nothing to leave the town for. A player's row opens
    // their profile in the same layer, and its Back comes back to the list.)
    ladder: () => openTownLayer({ page: "ladder" }),
    events: () => askLeave("events", () => nav.events()),
    settings: () => askLeave("settings", nav.settings),
    handbook: (section?: string) => askLeave("handbook", () => nav.handbook(section)),
    friendsList: () => askLeave("friendsList", nav.friendsList),
    signIn: () => askLeave("signIn", nav.signIn!),
  };
  // (Out of the maze by its Back or the back gesture, which ask the same question: the town, or home if it was opened by its address.)
  townLive.current = { show: showTown && !match && !duel, home: nav.home, maze: showingMaze ? { to: dungeonFromTown.current ? "town" : TOWN_BACK_TO, go: () => leaveDungeon() } : null };
  const matchNav = sideNav("match", () => (match && !floorWaits ? exitFor(match) : null), () => { if (match) leave(); });
  const duelNav = sideNav("duel", () => (duel ? duelExit(duel) : null), leaveDuel);
  const squadsNav = sideNav("squads", () => (squads ? squadsExit(squads, { onHome: leaveSquads, onResign: () => squads.resign(), onAgain: squadsAgain, party: !!squads.party }) : null), leaveSquads);
  // (Auto chess's own leave: its gear's row and question.)
  const autoOut = () => {
    autoLeaving.current = false;
    setShowAutoChess(false);
    history.replaceState(null, "", "/");
  };
  const autoBack = () => {
    autoLeaving.current = true;
    pageBack(autoOut);
  };
  // (A two-board match's: mid-match, a fight's own Resign and its confirm (the gear's and the side menu's), then the page; over, the page at once.)
  // (Before the first move: Leave, with nothing recorded, as in a fight of one board. Asked again at the tap: a move may have come meanwhile.)
  const twoBoardsLeave = () => {
    const begun = twoBoards!.begun;
    twoBoards!.leave();
    if (!begun) leaveTwoBoards();
  };
  // (Worked out as it's shown, never kept from the app's last draw: the app isn't drawn again at each of the match's updates.)
  const twoBoardsExit = (): MatchExit | null => {
    if (!twoBoards || twoBoards.result) return null;
    if (twoBoards.begun) return { kind: "resign", note: TWO_BOARD_LINES.resignNote, go: twoBoardsLeave };
    const names = twoBoards.options.opponents.map((_, i) => twoBoards.nameOf(i));
    return { kind: "leave", note: twoBoards.options.fight ? leftMazeFight(listed(names), true) : exitNote(twoBoards.boards[0]!.view!, "leave"), go: twoBoardsLeave };
  };
  const twoBoardsNav = sideNav(
    "twoBoards",
    twoBoardsExit,
    () => leaveTwoBoards(true),
  );
  // (What leaving would lose is the page's to say: a bot game, a game against a person, or nothing before one: AutoChess.tsx.)
  const autoExit: AcExit = useRef<MatchExit | null>(null);
  autoExit.redraw = () => rerender(null);
  const autoNav = sideNav("auto", () => autoExit.current, () => setShowAutoChess(false));
  // (Once the game is out, the page the side menu asked for: a match gone or at its results, a duel over, a squad out, auto chess left.)
  useEffect(() => {
    const s = sideNext;
    if (!s) return;
    // (The maze opens it: its `onSettled`.)
    if (s.from === "maze") return dungeonTokens ? undefined : setSideNext(null);
    const out =
      s.from === "match"
        ? !match || match.phase.kind === "results" || (match instanceof NetMatch && match.exited)
        : s.from === "duel"
          ? !duel || !duelExit(duel)
          : s.from === "squads"
            ? !squads || !!squads.resigned
            : s.from === "twoBoards"
              ? !twoBoards || !!twoBoards.result
              : !showAutoChess;
    if (!out) return;
    setSideNext(null);
    if (s.from === "match" && match) leave();
    if (s.from === "duel") leaveDuel();
    if (s.from === "squads" && squads) leaveSquads();
    if (s.from === "twoBoards" && twoBoards) leaveTwoBoards(true);
    sideGo(s.page, s.maze);
  });
  // (Its words and what it does are both this draw's, as the gear's are: a game may begin, or a bracket, while it's open. With nothing left
  // to leave, the game over, it closes, as the gear's does.)
  const sideExit = sideAsk && (sideExits[sideAsk.from]?.() ?? null);
  useEffect(() => {
    if (sideAsk && !sideExit) setSideAsk(null);
  });
  const sideConfirm = sideAsk && sideExit && (
    <div class="mm-scrim" onClick={() => setSideAsk(null)}>
      <ConfirmExit exit={{ ...sideExit, note: (typeof sideAsk.then === "function" && sideExit.joinNote) || sideExit.note, go: () => { setSideNext({ page: sideAsk.then, from: sideAsk.from, maze: dungeonReturn.current }); sideExit.go(); } }} onCancel={() => setSideAsk(null)} />
    </div>
  );
  // Friends (friends.ts): what an invite can point at (a private lobby still waiting, your party), making one at the
  // front door in the home screen's mode, and joining someone's. Set every render, so it sees this render's state.
  // (The dungeon sits in the town's frame, where the same toast shows: its Join asks first too.)
  const inTown = townLive.current.show || showingMaze;
  setInviteHost({
    target: () => {
      if (match instanceof NetMatch && !match.auto && match.phase.kind === "lobby" && !match.gone)
        return { kind: match.settings.raid ? "raid" : match.settings.mode === "crowd" ? "crowd" : "classic", code: match.code };
      // (50 v 50's party, on its screen and not searching: its "+" seats invite into it.)
      if (!match && crowdParty?.memberId && !crowdParty.done && crowdParty.party?.state !== "queueing") return { kind: "crowdparty", code: crowdParty.code };
      // (A Battle Tower party, from its clerk's Invite friends: Nov 20.)
      const tp = towerParty();
      if (!match && tp) return { kind: "tower", code: tp.code };
      return party ? { kind: "squads", code: party.code } : null;
    },
    // (Nor over a 1 v 1 or an Auto chess game against a person that's still on: a profile's Challenge made a lobby over the 1 v 1, its clock
    // running. Dec 23. Nor over your 50 v 50 party before it answers or while it searches: Invite made a lobby and took you out of the
    // party. Dec 26.)
    canCreate: () => !match && !squads && !(crowdParty && !crowdParty.done) && !(duel && duelExit(duel)) && !(showAutoChess && autoExit.playing),
    create: async () => {
      // (In Chess Town it asks first, as every way out does: Eric, Nov 13. A profile's Challenge over the town makes a game.)
      if (inTown && !(await new Promise<boolean>((ok) => setTownAsk({ to: "yourGame", go: () => { if (showingMaze) leaveDungeon(false, true); ok(true); }, stay: () => ok(false) })))) return "stayed";
      // (The Boss raid screen: a raid. 1 v 1 has no lobbies: 50 v 50's.)
      const picked = chosenHomeMode() ?? "crowd";
      const mode = raidOpen ? "raid" : picked === "squads" ? "squads" : lobbyModeOf(picked);
      goHome();
      if (mode !== "squads") {
        const code = await createLobby(mode);
        return code ? { kind: mode, code } : null;
      }
      const r = await createParty();
      if ("banned" in r) {
        showBanNotice();
        return null;
      }
      if ("error" in r) throw new Error(r.error);
      void joinParty(r.code);
      return { kind: "squads", code: r.code };
    },
    canVisit: () => !match && !squads && !party && !crowdParty && !towerParty() && !duel && !duelQueue && !townSearch && !showingMaze && !(showAutoChess && (autoExit.playing || autoExit.on)),
    visit: (at) => {
      // (The address keeps its query, as the other ways in do; a table's seat, `at`, is left.)
      const search = location.search.replace(/([?&])at=[^&]*&?/, "$1").replace(/[?&]$/, "");
      nav.chessTown();
      history.replaceState(history.state, "", `/town${search}`);
      setTownStand({ ...at, facing: 1, view: 0, beside: true });
    },
    // (The invite toast's Join, over the town on a computer: "Leave Chess Town?" first, as every way out (Eric, Nov 13).)
    join: (kind, code, taken, from) => {
      // (A Battle Tower party's: into it, and into the tower's lobby, to its clerk; in the town already, you stay where you are.)
      const tower = kind === "tower" && !showingMaze;
      const go = () => {
        // (A 50 v 50 party's invite is the only way in: it goes once you're in, never before.)
        if (kind === "crowdparty") {
          goHome();
          if (party) closeParty();
          return joining(joinCrowdParty(code, () => taken()));
        }
        // (A game of Auto chess: its start, joining them. Another queue's search is left first, asked as ever.)
        if (kind === "autochess")
          return leavingSearchFirst(() => {
            joining(Promise.resolve());
            taken();
            goHome();
            if (party) closeParty();
            if (crowdParty) leaveCrowdParty();
            setAutoAccept({ invite: code, name: from });
            openAutoChess(`/autochess${location.search}`);
          });
        // (Held before the invite counts as taken: no tutorial opens in between.)
        joining(tower ? joinTowerFromInvite(code, inTown) : joinNow(kind, code));
        taken();
      };
      if (inTown && !tower) askLeave("theirGame", go);
      // (Auto chess is in the front door's frame, where the toast shows: over a game that isn't over, a bot's too, it asks as the side menu does.)
      else if (showAutoChess && (autoExit.playing || autoExit.on)) setSideAsk({ from: "auto", then: go });
      else go();
    },
  });
  /** An invite accepted, or a reload's battle: no tutorial opens by itself until you're in, or it failed (let go once the app has drawn what came of it). */
  function joining(join: Promise<unknown>) {
    const release = holdTutorials();
    void join.catch(() => undefined).then(() => setTimeout(release));
  }
  /** A friend's Battle Tower party (their invite, Nov 20): into it, then the town's tower lobby, its clerk the party's card. */
  function joinTowerFromInvite(code: string, inTown: boolean): Promise<void> {
    return joinTowerParty(code).then((ok) => {
      if (!ok) return setTowerPartyNote(justNow(t("notices.partyClosed")));
      if (inTown) return;
      goHome();
      setTowerBack({ lobby: true });
      setShowTown(true);
      history.replaceState(null, "", `/town${location.search}`);
    });
  }
  function joinNow(kind: InviteKind, code: string): Promise<void> {
    if (kind === "tower") return joinTowerFromInvite(code, false);
    goHome();
    if (kind === "squads") return joinParty(code);
    if (kind === "crowdparty") return joinCrowdParty(code);
    // (An invite can outlive its lobby's start: ask first, so a stale one never costs you your party.)
    return lobbyStatus(code).then((s) => {
      // (No answer, offline: carry on as if it's open, as lobbyStatus's other callers do.)
      if (s && (!s.open || s.phase !== "waiting")) return setSquadsNote(justNow(t("notices.lobbyStarted")));
      if (party) closeParty();
      joinLobby(code);
    });
  }
  // In a match (not its lobby or results): the live line says so, for friends' lists.
  setLiveBusy((!!match && !["loading", "lobby", "results"].includes(match.phase.kind)) || (!!squads && !squadsWaiting(squads.lobby)) || (!!duel && !duel.snapshot().end));
  // (What a new account's tutorials wait for, tutorial/open.ts. `duelLinkUsed`, `startedAgain`: /1v1, a reload's search or its battle starts once the account is known.)
  const started = !!(match || twoBoards || duel || duelQueue || squads || awayMatch || awaySquads || inLine || watching || showAutoChess || party || partyOpen || crowdParty || townLayer) || loading;
  setBusy(
    () =>
      started || rejoining || (!!startAgain && !startedAgain.current) || invite === "checking" || (!duelLinkUsed.current && (!!duelRejoin || !!duelLinkCode || duelQueueLink || !!savedDuelQueue())) || !!towerParty() || !!inviteToast(),
  );
  // What you're doing, for friends' lists (the friends page's "In Chess Town", Eric, Nov 11): a match's mode, a queue or lobby
  // waiting, the town, auto chess, else the front door's pages ("On the home screen").
  const doing: Activity = match
    ? ["loading", "lobby"].includes(match.phase.kind)
      ? "queue"
      : match.settings.raid || match.boss
        ? "boss"
        : match.settings.mode === "crowd"
          ? "crowd"
          : "classic"
    : duel
      ? "duel"
      : squads
        ? squadsWaiting(squads.lobby)
          ? "queue"
          : "squads"
        : duelQueue || inLine || crowdParty
          ? "queue"
          : showTown
            ? "town"
            : showAutoChess
              ? "autochess"
              : "home";
  setLiveDoing(doing);

  /**
   * The side menu while you're in the queue (it stays on a computer): Play is where you are, and your profile opens over
   * the queue (as a name tapped in it does). Anything else leaves the queue first, as leaving the page does on the
   * chess sites, then goes there.
   */
  const queueNav: FrontNav = {
    ...nav,
    // (The 1 v 1 search: Play is home, and every page browses with the search still going, home's rows or the bar along. A
    // 50 v 50 or Squads lobby the same, as its Exit does, with "Keep me in the queue" checked.)
    home: () => {
      if (duelQueue && !duel) {
        duelGoAway();
        nav.home();
      } else if (keepInQueue() && stepOutOfLobby()) nav.home();
    },
    profile: () => openProfile({ you: true, name: account().profile?.user.name ?? "" }),
    ...Object.fromEntries(
      (["chessTown", "soloBoss", "friends", "quests", "shop", "inventory", "settings", "friendsList", "ladder"] as const).map((k) => [
        k,
        () => {
          if (keepInQueue() && stepOutOfLobby()) {
            // (Stepped out, still queued.)
          } else if (match) leave();
          else if (squads) leaveSquads();
          else if (duel) leaveDuel();
          else if (duelQueue) duelGoAway();
          else leaveLine();
          nav[k]();
        },
      ]),
    ),
  };

  // (Before any page below, the home screen's frame needs these.)
  // ?nolanding (a test switch): straight to home, without the landing page.
  const noLanding = testParams().has("nolanding");
  const inviteCode = invite === "open" ? linkCode : undefined;
  // What home has to say, the first that matters most: one at a time, each until it's seen (Home.tsx; seen-once.ts).
  const notices: HomeNotice[] = [
    ...(ended
      ? [
          {
            id: ended.id,
            text: endedNote(ended.why, ended.how),
            onDismiss: () => setEnded(null),
            onSeeResult: ended.result
              ? () => {
                  const playedAt = ended.result!.playedAt;
                  setEnded(null);
                  openProfile({ you: true, name: account().profile?.user.name ?? "", match: playedAt });
                }
              : undefined,
          },
        ]
      : []),
    ...(squadsNote ? [{ ...squadsNote, onDismiss: () => setSquadsNote(null) }] : []),
    ...(towerPartyNote ? [{ ...towerPartyNote, onDismiss: () => setTowerPartyNote(null) }] : []),
    // (Ranked's leave rules, L1: after a dodge, or while finishing games would clear a delay; 50 v 50's and Squads' own marks too, Dec 5.)
    ...leaveNotices(profile),
  ];
  // A guest's trial is over (Dec 14, trial.ts): this screen alone, its Sign up and Sign in opening the landing's box at their views.
  if (trialOver) return <TrialEnded onSignUp={() => goSignUp(true)} onSignIn={() => goSignUp(false)} />;
  /**
   * The code of the game you're coming back into and that isn't in yet: its screens still loading, or the server not heard from. Once it
   * has been in, never again on this page, whatever the game does next (`inGame`).
   */
  function comingBack(): string | null {
    const code = match instanceof NetMatch ? match.code : match ? null : floorBack ? TOWER_PAGE : duel instanceof NetDuel ? duel.code : !duel && squads ? squads.code : null;
    if (code ? inGame.current === code : match || duel) return null;
    if (floorBack && !match) return code;
    if (code) {
      if (!screensIn || !championReady || !isIn()) return code;
      inGame.current = code;
      return null;
    }
    if (rejoining) return fightRejoin ?? rejoinCode ?? squadsRejoin ?? duelRejoin?.code ?? null;
    // (The first drawing of all, before the game's link is followed.)
    return linksFollowed.current ? null : (linkCode ?? duelLinkCode ?? null);
  }
  /** The server has said enough of the online game on screen to draw it, or that it's gone. */
  function isIn(): boolean {
    if (match instanceof NetMatch) {
      // (Closed meanwhile, `gone`: the waiting page stays until its note shows at home, a moment later.)
      return !match.resuming || !!match.error || (match.phase.kind !== "loading" && (match.phase.kind !== "lobby" || (match.players.length > 0 && !match.started)));
    }
    if (duel) return duel.snapshot().phase !== "waiting" || !!duel.snapshot().gone;
    if (!squads) return true;
    // (Every match there is so far: they come one by one, and the strip of small boards grows with them. A finished round none of whose
    // matches has come was never played: a test lobby that starts later.)
    const { lobby, matches } = squads;
    const played = new Set([...matches.values()].map((m) => m.round));
    return !!squads.error || !!squads.gone || !!lobby?.bracket.every((b) => b.state === "waiting" || matches.has(b.key) || (b.state === "over" && !played.has(b.round)));
  }
  /** Home from there, when nothing answers: as closing the app does it. Nothing is resigned, and opening the app again comes back while the seat lasts. */
  const outOfWait = () => {
    match?.dispose();
    setMatch(null);
    squads?.dispose();
    setSquads(null);
    setRejoining(false);
    setFloorBack(false);
    leftWait.current = true;
    inGame.current = null;
    towerReturn.current = dungeonReturn.current = false;
    leaveDuel();
    nav.home();
  };
  // Coming back into a game this device was in: its own page while it's on its way, never its queue or a page with parts missing (match-wait.tsx).
  const back = keptPage(comingBack());
  if (back) return <BackPage page={back} nav={matchNav} onHome={outOfWait} />;
  // A new account made with Google or a code picks its username before it goes in (Eric, Dec 24); never over a game under way, or one you're coming back to.
  if (!match && !duel && !squads && profile?.user.pickName) return <PickName />;
  // Ranked 1 v 1: the search and the versus moment (one stage, in the home screen's frame, as every queue), then the game.
  if ((duel || (duelQueue && !duelAway && !townSearch)) && !match && !squads) {
    const overlayD = profileOpen && (
      <div class="fd-overlay">
        <OnTop game close={profileBack} />
        <FrontFrame>
          <PlayerProfileScreen target={profileOpen} onBack={profileBack} match={duel?.snapshot().code ?? undefined} />
        </FrontFrame>
      </div>
    );
    // (One component from the search to the result, so the stage stays mounted from the search to the versus moment.)
    return (
      <>
        <DuelScreen
          queue={duelQueue}
          session={duel}
          frame={(stage) => homeFrame(stage, undefined, false)}
          gameFrame={(board) => <GameFrame nav={duelNav}>{board}</GameFrame>}
          onCancel={leaveDuel}
          onBot={botDuel}
          onAway={duelGoAway}
          onLocker={lockerWhileWaiting}
          onBoss={bossWhileWaiting}
          onHome={townGame.current ? () => backToTown() : duelTown.current ? () => backFromTownDuel(false) : leaveDuel}
          onAgain={
            duel?.snapshot().event
              ? () => {
                  // (A Weekly Cup game's Back to the event: its page.)
                  const id = duel!.snapshot().event!.id;
                  leaveDuel();
                  openEvent(id);
                }
              : townGame.current
              ? () => backToTown()
              : duelTown.current
                ? () => backFromTownDuel(true)
                : () => {
                    leaveDuel();
                    startDuel();
                  }
          }
          town={!!duelTown.current}
        />
        {overlayD}
        {sideConfirm}
      </>
    );
  }
  // Squads: the lobby you're in (the waiting room is the home screen's queue, as for Crowd).
  if (squads && !match && !(inLine && againFrom === squads)) {
    const overlayS = profileOpen && (
      <div class="fd-overlay">
        <OnTop game close={profileBack} />
        <FrontFrame>
          <PlayerProfileScreen target={profileOpen} onBack={profileBack} />
        </FrontFrame>
      </div>
    );
    if (squads.error)
      return (
        <div class="screen center">
          <h1>{t("notices.cantJoin")}</h1>
          <p class="muted">{squads.error}</p>
          <button type="button" class="btn btn-primary" onClick={leaveSquads}>
            {t("common.home")}
          </button>
        </div>
      );
    if (squadsWaiting(squads.lobby))
      return (
        <>
          {homeFrame(<SquadsQueue client={squads} onCancel={leaveSquads} onAway={steppableSquads(squads) || (!squads.lobby?.test && squads.lobby?.phase === "filled") ? stepOutOfLobby : undefined} />)}
          {overlayS}
        </>
      );
    return (
      <>
        <GameFrame nav={squadsNav}>
          <SquadsScreen client={squads} actions={{ onHome: leaveSquads, onResign: () => squads.resign(), onAgain: squadsAgain, asking: againFrom === squads, party: !!squads.party }} />
        </GameFrame>
        {overlayS}
        {sideConfirm}
      </>
    );
  }
  if (twoBoards)
    return (
      <>
        <GameFrame nav={twoBoardsNav}>
          <TwoBoardsScreen tb={twoBoards} draw={(g) => renderPhase(g as AnyMatch, { leave: () => {} })} exit={twoBoardsExit} onLeave={() => leaveTwoBoards()} />
        </GameFrame>
        {sideConfirm}
      </>
    );
  if (!match && showAutoChess) {
    autoLive.current = autoExit;
    return (
      <>
        {/* The front door's frame (Nov 8): the same side menu and right column as home, so neither moves on the way in. */}
        <FrontFrame page="autochess" nav={autoNav}>
          <AutoChessScreen key={autoAccept?.invite} accept={autoAccept ?? undefined} onBack={autoBack} exit={autoExit} leavingSearch={leavingSearchFirst} />
        </FrontFrame>
        {/* (A name tapped in a game against a person: their profile over it, as 1 v 1's.) */}
        {profileOpen && (
          <div class="fd-overlay">
            <OnTop game close={profileBack} />
            <FrontFrame>
              <PlayerProfileScreen target={profileOpen} onBack={profileBack} />
            </FrontFrame>
          </div>
        )}
        {sideConfirm}
      </>
    );
  }
  if (!match && showColosseum) {
    // (Its own Stockfish, started and ended with it: the pool isn't warmed here.)
    // (An invite's notice shows over it, as over the town: you only watch here, no game of yours is on. Dec 30.)
    return (
      <>
        <ColosseumPage
          onExit={() => {
            setShowColosseum(false);
            setShowTown(true);
            history.replaceState(null, "", "/town");
          }}
        />
        <FriendToast />
      </>
    );
  }
  /** The side menu item lit while a town layer is open: its page's (none for someone else's profile shown in it). */
  const townLayerPage = ({ page, tab }: NonNullable<typeof townLayer>, other: ProfileTarget | null): FrontPage | undefined =>
    other && !other.you ? undefined : page === "shop" && tab === "locker" ? "inventory" : ({ friends: "lobby", quests: "quests", shop: "shop", profile: "profile", ladder: "ladder" } as const)[page];
  /** A card over the town (Daily Quests, Play with friends), which shows round it, not a page that hides it. */
  const townLayerSee = (l: NonNullable<typeof townLayer>) => !profileOpen && (l.page === "quests" || l.page === "friends");
  /**
   * The town layer's page: each page's own component, as the main menu opens it (Eric, Nov 22: "we should do the same thing for all these
   * other stuff"). The shop and your profile in the page's own column; Daily Quests and Play with friends are home's cards, over the town
   * dimmed under them (`see`). What leaves the town from inside it (a lobby made or joined, Settings, your friends) asks first, as the side
   * menu does.
   */
  const townLayerNode = (l: NonNullable<typeof townLayer>) => {
    const label = t(({ friends: "home.playWithFriends", quests: "menu.quests", shop: "menu.shop", profile: "menu.profile", ladder: "menu.ladder" } as const)[l.page]);
    const page = profileOpen ? (
      // (Your public page over your own, the layer's: "View private profile" is that one again.)
      <PlayerProfileScreen target={profileOpen} onBack={profileBack} onTurn={(to) => (l.page === "profile" && !to.public ? profileBack() : openProfile(to))} />
    ) : l.page === "shop" ? (
      <ShopScreen initial={l.tab === "shop" ? undefined : l.tab} onTab={(tab) => setTownLayer((now) => (now?.page === "shop" ? { ...now, tab } : now))} onBack={closeTownLayer} onHandbook={townNav.handbook} />
    ) : l.page === "profile" ? (
      <PlayerProfileScreen
        target={l.you!}
        onBack={closeTownLayer}
        onLocker={() => openTownLayer({ page: "shop", tab: "locker" })}
        onShop={() => openTownLayer({ page: "shop", tab: "chat" })}
        onSettings={townNav.settings}
        onFriends={townNav.friendsList}
      />
    ) : l.page === "ladder" ? (
      <LadderScreen onBack={closeTownLayer} onSignIn={townNav.signIn!} />
    ) : l.page === "quests" ? (
      <QuestsLayer onClose={closeTownLayer} />
    ) : (
      <FriendsLayer
        loading={loading}
        onlineLocked={mustSignInToPlayOnline()}
        // (A lobby made or joined leaves the town: asked first, then home and the lobby, as from home.)
        leave={(go) => askLeave("friends", () => {
          nav.home();
          leavingSearchFirst(go);
        })}
        onCreateLobby={(mode, made) => void createLobby(mode).then((code) => made?.(code ?? null))}
        onJoinLobby={(code) => joinLobby(code, { typed: code !== inviteCode })}
        onSignIn={townNav.signIn!}
        onFriends={townNav.friendsList}
        onClose={closeTownLayer}
      />
    );
    const pop = townLayerSee(l);
    // (A computer's: in the town's middle column, the page's column inside it. A phone's: the whole screen in the page's own frame, as
    // the inventory layer's.)
    return (
      <PageLayer town inColumn={townFramed} see={pop} label={label} testid="town-layer" onClose={closeTownLayer}>
        {pop ? (
          page
        ) : townFramed ? (
          <div class="fd-center">{page}</div>
        ) : (
          <div class={`fd-root fd-on-${l.page}`}>
            <main class="fd-center">{page}</main>
          </div>
        )}
      </PageLayer>
    );
  };
  // Watching a ranked game from the town (its table's Spectate, Nov 27): the town is left meanwhile; Back to town puts you where you stood.
  if (!match && watching) return <DuelWatch session={watching.session} onBack={backFromWatch} />;
  // The dungeon is for anyone signed in while it's open (docs/areas/dungeon-gate.md), and always for admins and the test switches: its page,
  // and the town gate's Enter with it.
  const dungeonAllowed = testSwitchesAllowed() || (!!profile && dungeonOpen(null, new Date()));
  // (Opened once the account is known, as the splash below waits: the maze's run is the account's, and another's is never shown. #1522.)
  if (!match && dungeonTokens && (config === null || (config.accounts && !profile))) return pageLoading;
  const maze = showingMaze && (
    <DungeonTokensScreen
      allowed={dungeonAllowed}
      framed={townFramed}
      covered={!!townLayer && !townLayerSee(townLayer)}
      // (Resume's load too: the maze shows until the battle is on, and its waiting fight mustn't start meanwhile. Nor under "Leave the
      // dungeon?" or a page over the maze: it asks about a kept game first, and that question would open over them.)
      hold={!!soloKept || loading || !!townAsk || !!townLayer}
      beforeFight={async (ask) => {
        // (A solo battle kept on this device answers first (Dec 22), over the maze, never under the wipe. This very fight: its card,
        // Resume or Forfeit, and the fight waits for it (`hold`). Another game: "Forfeit your game in progress?". Santa's and the
        // Snowman's matches are the server's: they leave a kept game alone. A pair's own match, kept, goes on at once.)
        // (Solo resting: on to the fight, which is called off with the reason, `onFight`; a kept game stays kept.)
        if (isPaused("solo")) return "go";
        const user = account().profile?.user.id;
        if (keptSoloFor(user)?.dungeon?.minion === ask.minion.id) {
          reofferKeptSolo();
          if (account().soloKept) return "card";
        }
        if (ask.bossId === SANTA_MATCH.boss || ask.bossId === SNOWMAN_MATCH.boss) return "go";
        if (ask.pair && loadKeptPair(pairKey(ask))) return "go";
        return (await askForfeitFirst(user)) ? "go" : "cancel";
      }}
      result={dungeonResult}
      onFight={async (ask) => {
        // (Under the maze's wipe (Eric, Dec 19: "never have random shit flashing between screens"): the maze stays until the battle is
        // set, so nothing (home) is ever drawn between them; then two frames, the battle drawn under the cover before it slides off.)
        dungeonReturn.current = true;
        dungeonFoe.current = ask.minion.id;
        dungeonTheme.current = ask.theme;
        // (A fight starts: no result kept for the tab can settle it, after a reload during its match say. The maze settled the last one.)
        keepFightResult(null);
        history.replaceState(null, "", "/");
        // (The maze's boss, Santa: his match is refereed by the server when it can be had (Eric, Dec 18: "make sure that those matches
        // should probably get run on our server"), joined as a party battle of one. No answer: a boss battle on the
        // device, as a minion's, which wins no crate.)
        // (With it, where the account's crate is now, for the end card's line: "You won" only on the run that won it.)
        const santa = !!ask.minion.boss && ask.bossId === SANTA_MATCH.boss;
        // (Solo resting, and this very fight is kept on the device, Santa's or the Snowman's too: never a second one on the server beside it.)
        if (isPaused("solo") && keptSoloFor(account().profile?.user.id)?.dungeon?.minion === ask.minion.id) return backToDungeon({ won: false, none: true, say: restLine("solo") });
        // (Asked for at his "!", `onMeet` below; asked for here when that answer is missing or old, a page left in the background.)
        const held = santaAsked.current;
        santaAsked.current = null;
        const [seat, prize] = !santa ? [null, null] : await (held && Date.now() - held.at < SANTA_ASK_KEEP_MS ? held.answer : askSanta(ask.run));
        santaFought.current = { refereed: false, had: prize ? prize === "granted" : null };
        // (One of the account's two limits refused it, and its answer came after his lines had begun his fight: no fight at all. Back
        // in the maze under the same wipe, with the reason.)
        if (seat && "limit" in seat) return backToDungeon({ won: false, none: true, say: SANTA_REFUSED_LINES[seat.limit] });
        // (A loss to him this device missed, the app closed during his match or on its result: shown now, and no fight.)
        if (seat && "left" in seat) return backToDungeon({ won: false, left: seat.left });
        // (The Abominable Snowman, past his wall (Dec 21; snowman-net.ts): his match refereed by the server as Santa's, on his 3-minute
        // clock, with the golden present as its prize. No answer: a boss battle on the device, which wins no present.)
        const snow = !santa && ask.bossId === SNOWMAN_MATCH.boss ? await askSnowmanMatch() : null;
        if (snow && "limit" in snow) return backToDungeon({ won: false, none: true, say: SNOWMAN_REFUSED_LINES[snow.limit] });
        let got: Started = "on";
        if (seat) {
          if (!(await santaFight(seat))) return;
        } else if (snow) {
          if (!(await santaFight(snow, true))) return;
        } else if (isPaused("solo")) {
          // (Solo resting, a kill switch: no fight, and nothing lost in the maze; a pair's kept match stays kept.)
          return backToDungeon({ won: false, none: true, say: restLine("solo") });
        } else if (ask.pair) {
          // (A pair, Cocoa and Nutmeg (Eric, Dec 20: "a pair of guys that appear and you play 2"): a two-board match, one minion a
          // board, its default clock. Win both boards to beat both. Its result's one button goes back to the maze (no Try again,
          // as a minion's result has no Play again); losing, a draw, time and leaving all count as a loss there.)
          const end: { won: boolean } = { won: false };
          got = await startTwoBoards({
            opponents: [
              { bossId: ask.bossId, maia: ask.maia, name: ask.minion.name },
              { bossId: ask.pair.bossId, maia: ask.pair.maia, name: ask.pair.minion.name },
            ],
            again: false,
            backText: "results.backToDungeon",
            // (Kept as it's played, and on the maze's address: a reload or a deploy comes back through the maze into the same match, where
            // it stood, or with its result once it has one.)
            keep: pairKey(ask),
            fight: { minion: ask.minion.id, theme: ask.theme },
            onResult: (r) => {
              end.won = r.won;
              keepFightResult({ result: { won: r.won, n: dungeonN.current + 1, minion: ask.minion.id }, fought: santaFought.current });
            },
            onLeave: () => backToDungeon({ won: end.won }),
          }).catch(() => "off" as const);
          history.replaceState(null, "", "/dungeon-tokens");
        } else got = await startSolo("raid", { dungeon: ask }).catch(() => "off" as const);
        // (No fight after all, whatever failed (Dec 23: home showed, and the next battle, an ordinary one, was settled as this fight): back
        // in the maze, nothing lost, with why. The game's code failing again: the page loads again on the maze, whose fight goes on.)
        if (got !== "on") {
          history.replaceState(null, "", "/dungeon-tokens");
          if (got === "load" && reloadToStart()) return new Promise<void>(() => {});
          return backToDungeon({ won: false, none: true, ...(got === "load" ? { say: t(KEPT_NOT_LOADED) } : {}) });
        }
        setDungeonTokens(false);
        await new Promise<void>((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok())));
      }}
      onMeet={async (ask) => {
        // (Santa has seen you: his match is asked for now and the answer kept for his fight. A limit's refusal is said at once, before
        // his lines: the director's second browser check, Dec 19. The lobby waits `SANTA_MATCH.joinWaitSec` for you, longer than his
        // arrival; one nobody comes to closes then and frees the account.)
        if (!ask.minion.boss || ask.bossId !== SANTA_MATCH.boss) return null;
        const asked = { at: Date.now(), answer: askSanta(ask.run) };
        santaAsked.current = asked;
        const [seat] = await asked.answer;
        return !seat ? null : "limit" in seat ? SANTA_REFUSED_LINES[seat.limit] : "left" in seat ? { left: seat.left } : null;
      }}
      over={mazeOver}
      onSettled={() => {
        if (sideNext?.from !== "maze") return;
        setSideNext(null);
        if (typeof sideNext.page === "string") townNav[sideNext.page]();
      }}
      onLeave={() => askLeaveMaze(townLive.current.maze!)}
      prize={() => santaPrizeLine(santaFought.current)}
      prizeLines={SANTA_PRIZE_LINES}
      onPrizeSaid={(line) => {
        if (santaJustUnlocked(line, santaFought.current)) void showUnlockNotice(SANTA_MATCH.boss);
      }}
      wall={{ broken: snowQuest ? snowQuest.wall === "broken" : null, say: () => wallSay(snowQuest), can: wallCan(snowQuest), onBreak: breakSnowWall, present: () => presentLine(snowQuest), won: snowWon, champion: snowQuest?.champion, onChampionSeen: () => (setSnowQuest((q) => q && { ...q, champion: undefined }), void championSeen()), refresh: askSnowQuest }}
    />
  );
  // Chess Town, and the Holiday Dungeon in the town's own frame (Eric, Dec 22): one frame at one place, so its columns stay put between them.
  if ((!match || floorWaits) && inWorld) {
    // A player's profile from the town chat's menu: over the town, which stays as it was underneath (Back closes it). With a page layer
    // open (a computer's), in the layer instead (your profile's "View public profile", a name in the chat beside it).
    const overlayT = profileOpen && !townLayer && (
      <div class="fd-overlay">
        <OnTop close={profileBack} />
        <FrontFrame>
          <PlayerProfileScreen target={profileOpen} onBack={profileBack} />
        </FrontFrame>
      </div>
    );
    const layer = townLayer && { page: townLayerPage(townLayer, profileOpen), node: townLayerNode(townLayer), see: townLayerSee(townLayer) };
    return (
      <>
        <WorldFrame framed={townFramed} nav={match ? { ...matchNav, chessTown: () => {} } : townNav} layer={layer} slot={maze ? t("home.dungeonHead") : undefined}>
          {maze || (
            <TownPage
              framed={townFramed}
              layer={layer}
              pages={{ inventory: townNav.inventory!, quests: townNav.quests, shop: townNav.shop, friends: townNav.friends }}
              // (Out of the town while your party's floor is on its way in: out of the floor too.)
              askLeave={match ? (dest, go) => askLeave(dest, () => (leave(), go())) : askLeave}
              seat={townSeat}
              stand={townStand}
              tower={towerBack}
              partyOver={towerPartyNote ? { ...towerPartyNote, onOk: () => setTowerPartyNote(null) } : null}
              floorWait={floorWaits ? { names: () => floorMissing(match), leave } : null}
              fromWatch={fromWatchOnce}
              onBossChallenge={challengeFromTown}
              onHiddenFight={hiddenFight}
              onPlayBot={playTownBot}
              onRanked={townRanked}
              onWatchGame={(code, stand) => watchFromTown(code, stand)}
              searching={!!townSearch && !!duelQueue}
              onColosseum={() => {
                setShowTown(false);
                setTownSeat(null);
                setTownStand(null);
                setShowColosseum(true);
                history.replaceState(null, "", "/colosseum");
              }}
              // The Holiday Dungeon's Enter (the west gate's card): only where the dungeon's page is allowed; elsewhere it stays greyed.
              onDungeon={dungeonAllowed ? enterDungeon : undefined}
              onBack={() => {
                setShowTown(false);
                setTownSeat(null);
                setTownStand(null);
                history.replaceState(null, "", "/");
              }}
              // Away too long (town/afk.ts): home (one replaceState, no reload), with "You've been dropped from the town" there.
              onAway={() => {
                showAwayNote();
                setShowTown(false);
                setTownSeat(null);
                setTownStand(null);
                history.replaceState(null, "", "/");
              }}
              // A guest's town time is up (town/afk.ts), Sign up: out of the town to the app's own sign-in (the landing page, as
              // nav.signIn does from the chat).
              onSignIn={() => {
                setShowTown(false);
                setTownSeat(null);
                setTownStand(null);
                history.replaceState(null, "", "/");
                chooseGuest(false);
              }}
              // A boss's "Challenge alone", confirmed: out of the town square to the Solo Boss Mode screen (the solo form, as the
              // side menu opens it; Eric, Oct 26), that boss's tile picked (the screen reads its pick from rememberBossPick as it
              // opens).
              onBossAlone={(id) => {
                rememberBossPick(id);
                setShowTown(false);
                setTownSeat(null);
                setTownStand(null);
                history.replaceState(null, "", "/");
                setHomeIntent(null);
                setRaidFull(false);
                setRaidOpen(true);
              }}
            />
          )}
        </WorldFrame>
        {overlayT}
        {/* A table's Ranked (Nov 27): the 1 v 1 search over the town, you seated under it; Cancel closes it, still seated. */}
        {townSearch && duelQueue && (
          <div class="dv-town-search" role="dialog" aria-label={t("queue.findingOpponent")}>
            <DuelScreen
              queue={duelQueue}
              session={null}
              frame={(stage) => <div class="dv-town-box">{stage}</div>}
              onCancel={cancelTownSearch}
              onBot={townBot}
              onAway={cancelTownSearch}
              onHome={cancelTownSearch}
              onAgain={cancelTownSearch}
              town
            />
          </div>
        )}
        {townAsk && !(showingMaze && keptAskUp()) && (
          <LeaveTownConfirm
            to={townAsk.to}
            request={requestWaiting()}
            dungeon={showingMaze}
            onStay={() => {
              setTownAsk(null);
              townAsk.stay?.();
            }}
            onLeave={() => {
              setTownAsk(null);
              townAsk.go();
            }}
          />
        )}
      </>
    );
  }
  // The front door: its page's step in the history, before the page mounts (front-steps.ts). Every return above is a game, a queue's
  // stage, the town or a screen of its own; none adds a step.
  // (A 50 v 50 party's screen and the line, over home, are a queue's stage too: below.)
  if (!match && !(((crowdParty && !crowdParty.done) || inLine) && frontView().page === "home")) {
    frontDoor.current = true;
    homeIdle.current = !started && frontView().page === "home";
    syncStep(frontView());
  }
  if (!match && handbook) {
    const from = handbook;
    return (
      <FrontFrame page="handbook" nav={nav}>
        <HandbookScreen
          backLabel={from === "settings" || viewUnder()?.page === "settings" ? t("common.backToSettings") : t("common.back")}
          onBack={() =>
            pageBack(() => {
              if (from === "link") return leaveLink(() => setHandbook(null));
              setHandbook(null);
              if (from === "settings") setShowSettings(true);
            })
          }
        />
      </FrontFrame>
    );
  }
  if (!match && showSettings) {
    return (
      <FrontFrame page="settings" nav={nav}>
        <SettingsScreen
          onBack={() => pageBack(() => setShowSettings(false))}
          onHandbook={() => openHandbook("settings")}
          onSoundtrack={() => {
            setShowSettings(false);
            setShowSoundtrack(true);
          }}
        />
      </FrontFrame>
    );
  }
  if (!match && profileOpen) {
    return (
      <FrontFrame page={profileOpen.you || profileOpen.uid === account().profile?.user.id ? "profile" : undefined} nav={nav}>
        <ProfilePage
          target={profileOpen}
          onLocker={() => {
            if (guestTap()) return;
            closeProfile();
            setShowShop("locker");
          }}
          onSettings={() => {
            closeProfile();
            setShowSettings(true);
          }}
          onShop={() => {
            if (guestTap()) return;
            closeProfile();
            setShowShop("chat");
          }}
          onFriends={() => {
            closeProfile();
            nav.friendsList();
          }}
        />
      </FrontFrame>
    );
  }
  // The Weekly Cup's pages (docs/areas/events.md): an event's, or Past winners.
  if (!match && eventView) {
    const id = "past" in eventView ? null : (eventView.id ?? currentEvent(eventsList)?.id ?? null);
    return (
      <FrontFrame page="events" nav={nav}>
        {"past" in eventView ? (
          <PastPage onBack={() => pageBack(nav.home)} onOpen={(pid) => openEvent(pid)} />
        ) : id ? (
          <EventPage key={id} id={id} onBack={() => pageBack(nav.home)} onPlay={(code) => playEventGame(code, id)} onWatch={(code) => watchFromEvent(code, id)} onRules={() => nav.handbook("weekly-cup-rules")} />
        ) : eventsList ? (
          <NoEvents onBack={() => pageBack(nav.home)} />
        ) : (
          <EventLoading onBack={() => pageBack(nav.home)} />
        )}
      </FrontFrame>
    );
  }
  if (!match && showSoundtrack) {
    return (
      <FrontFrame nav={nav}>
        <SoundtrackScreen onBack={() => pageBack(() => setShowSoundtrack(false))} />
      </FrontFrame>
    );
  }
  if (!match && showLadder) {
    return (
      <FrontFrame page="ladder" nav={nav}>
        <LadderScreen
          onBack={() => pageBack(() => setShowLadder(false))}
          onSignIn={() => chooseGuest(false)}
        />
      </FrontFrame>
    );
  }
  if (!match && showFriends) {
    return (
      <FrontFrame page="friends" nav={nav}>
        <FriendsScreen
          onBack={() => pageBack(() => setShowFriends(false))}
          onSettings={() => {
            setShowFriends(false);
            setShowSettings(true);
          }}
          onPrivateLobby={nav.friends}
          onSignIn={() => chooseGuest(false)}
        />
      </FrontFrame>
    );
  }
  if (!match && showShop) {
    return (
      <FrontFrame page={showShop === "locker" ? "inventory" : "shop"} nav={nav}>
      <ShopScreen
        initial={showShop === "shop" ? undefined : showShop}
        onTab={setShowShop}
        onHandbook={nav.handbook}
        toSmith={() => (goToRoom("shop", "aside"), nav.chessTown())}
        onBack={() => pageBack(() => setShowShop(false))}
      />
      </FrontFrame>
    );
  }
  // Still finding out who you are (or whether an invite's lobby is still open): a plain splash rather than a flash of
  // the wrong screen.
  if (!match && (config === null || (config.accounts && !profile) || invite === "checking" || rejoining)) {
    return (
      <div class="fd-splash">
        <Logo />
      </div>
    );
  }
  // Rush (once it's known who you are: `frontView` says home for anyone it isn't for).
  if (!match && frontView().page === "rush") {
    return (
      <FrontFrame nav={nav}>
        <RushScreen onBack={() => pageBack(() => setShowRush(false))} />
      </FrontFrame>
    );
  }
  if (!match && frontView().page === "bench") {
    return (
      <BenchScreen
        onBack={() => pageBack(() => setShowBench(false))}
        nav={nav}
        frame={(stage) => homeFrame(stage, undefined, false)}
      />
    );
  }
  // Not signed in, where online play needs it: the landing page (an invite link shows it even to guests).
  if (!match && !noLanding && config?.onlineNeedsSignIn && profile && !profile.user.signedIn && (!guest || (inviteCode && !inviteSkipped))) {
    return (
      <LandingScreen
        google={config.google}
        email={config.email}
        joinCode={inviteCode}
        notices={notices}
        failed={signinParam === "failed"}
        start={landingIn ? "in" : "up"}
        onGuest={() => {
          setLandingIn(false);
          chooseGuest(true);
          setInviteSkipped(true);
          if (inviteCode) history.replaceState(null, "", "/");
        }}
      />
    );
  }
  /**
   * Home, or home in the queue (`queue`: you pressed PLAY). The same frame and screen either way, so on a computer the
   * side menu, the live panel and your pawn stay put while the play column turns into the queue (and back on Cancel).
   */
  const home = (queue?: ComponentChildren, chat?: ComponentChildren, side = computer) => homeFrame(queue, chat, side);
  function homeFrame(queue?: ComponentChildren, chat?: ComponentChildren, side = computer) {
    return (
    // (A phone's queue is the whole screen: no hidden menu or panel to draw again with every arrival.)
    // (A 1 v 1 found, its versus screen up: leaving is leaving the game, so the menu asks first, as on the board.)
    <FrontFrame page={queue ? "queue" : raidOpen ? "raid" : "home"} invited={!!inviteCode || partyOpen} nav={!queue ? nav : !computer ? undefined : duel ? duelNav : queueNav}>
      <HomeScreen
        queue={queue}
        search={awaySearchNow}
        chat={chat}
        side={side}
        intent={homeIntent}
        onIntentUsed={() => setHomeIntent(null)}
        raid={raidOpen}
        full={raidFull}
        onChessTown={nav.chessTown}
        onRaid={(open) => {
          // (Its Back: the step before. Its address, /boss (?mode=raid for the full one), follows it: front-steps.ts.)
          const go = () => {
            setRaidOpen(open);
            setRaidFull(false);
          };
          if (open) go();
          else pageBack(go);
        }}
        onRanked1v1={startRanked1v1}
        onAutoChess={() => openAutoChess()}
        onRush={rushOnHome() ? () => setShowRush(true) : undefined}
        loading={loading}
        error={error}
        joinCode={mustSignInToPlayOnline() ? undefined : inviteCode}
        onInviteClosed={() => setInvite(null)}
        notices={notices}
        onlineLocked={mustSignInToPlayOnline()}
        onPlay={(mode, type) => leavingSearchFirst(() => void playNow(mode, type))}
        onSolo={(mode, opts) => leavingSearchFirst(() => void startSolo(mode, opts))}
        onCreateLobby={(mode, made) => leavingSearchFirst(() => void createLobby(mode).then((code) => made?.(code ?? null)))}
        onJoinLobby={(code) => leavingSearchFirst(() => joinLobby(code, { typed: code !== inviteCode }))}
        onSquads={() => leavingSearchFirst(() => void squadsPlay())}
        onParty={openParty}
        onCrowdParty={() => leavingSearchFirst(() => void openCrowdParty())}
        onFriends={nav.friendsList}
        onSignIn={() => openSignUp() || chooseGuest(false)}
        onProfile={() => openProfile({ you: true, name: account().profile?.user.name ?? "" })}
        onInventory={() => guestTap() || setShowShop("locker")}
        onSettings={() => setShowSettings(true)}
        onChessFirst={() => openHandbook("home", "chess-first")}
        onShop={(tab) => guestTap() || setShowShop(tab ?? "shop")}
        onLadder={nav.ladder}
        onEvent={(id: string) => openEvent(id)}
        onEventsPast={openEventsPast}
      />
    </FrontFrame>
    );
  }
  // 50 v 50's party, idle or asking for a lobby: its queue screen (the frame first, as the queue's).
  if (!match && crowdParty && !crowdParty.done) return <>{home(<CrowdPartyScreen client={crowdParty} onLeave={leaveCrowdParty} />)}</>;
  // Play now: the lobby filled or started a moment before we got in, so ask for the next one (twice at most). The queue stays up meanwhile;
  // "Can't join" shows once that's given up, or the ask itself failed. (Not a party's member: the next lobby would be away from the party.)
  if (match instanceof NetMatch && match.error && match.tooLate && playNowTries.current > 0 && playNowTries.current < 3 && !match.partyPass && retriedFor.current !== match) {
    retriedFor.current = match;
    queueMicrotask(() => void playNow(playNowMode.current.mode, playNowMode.current.type, true));
  }
  const askingAgain = !!match && (retriedFor.current === match || againFrom === match) && !error;
  // (Always a fragment with the frame first, in the queue or not, so the frame is kept from one to the other.)
  if ((!match || askingAgain) && inLine)
    return (
      <>
        {home(
          <QueueLine
            raid={inLine.mode === "raid"}
            waitSeconds={inLine.waitSeconds}
            onCancel={askingAgain ? leave : squads ? leaveSquads : leaveLine}
            {...(inLine.mode === "squads" ? { title: t("queue.squads"), seats: 32 } : {})}
          />,
        )}
      </>
    );
  if (!match)
    return (
      <>
        {home()}
        {partySheet}
      </>
    );

  if (match instanceof NetMatch && match.error && !askingAgain) {
    return (
      <div class="screen center">
        <h1>{t("notices.cantJoin")}</h1>
        <p class="muted">{match.error}</p>
        <button type="button" class="btn btn-primary" onClick={leave}>
          {t("common.home")}
        </button>
      </div>
    );
  }

  // A name tapped during the match: their profile over the game (which goes on underneath).
  const overlay = profileOpen && (
    <div class="fd-overlay">
      <OnTop game close={profileBack} />
      <FrontFrame>
        <PlayerProfileScreen target={profileOpen} onBack={profileBack} match={match instanceof NetMatch ? match.code : undefined} />
      </FrontFrame>
    </div>
  );
  // Waiting for the match to fill (PLAY, or Solo's bots taking their seats): the home screen, in the queue.
  if (inQueue(match)) {
    const q = match as NetMatch | SoloMatch;
    const letBots = match instanceof NetMatch ? () => void letBotsFill() : undefined;
    // (A 50 v 50 party's lobby: the party's screen, searching, its seats filled first.)
    if (crowdParty && match instanceof NetMatch && match.partyPass && match.partyPass === crowdPass.current)
      return (
        <>
          {home(<CrowdPartyScreen client={crowdParty} lobby={match} onLeave={leaveCrowdParty} chat={!computer} />, computer ? <LobbyChat match={match} /> : undefined, computer)}
          {overlay}
        </>
      );
    // (The lobby's chat: a phone's is in the queue screen, under Cancel; a computer's under your card, beside the lobby.)
    return (
      <>
        {home(<QueueScreen match={q} onCancel={leave} onLetBotsFill={letBots} onAway={steppable(match) ? stepOutOfLobby : undefined} chat={!computer} />, computer ? <LobbyChat match={q} /> : undefined, computer)}
        {overlay}
      </>
    );
  }

  // (A matchmade 50 v 50 queues for the next one, or goes back to your party, as Squads' Play again does; a lobby by its code goes home.)
  const fiftyAgain = () => {
    const queued = match instanceof NetMatch && match.auto && match.settings.mode === "crowd" && !match.settings.raid ? match : null;
    const type = queued?.queueType === "botsoff" ? "botsoff" : "default";
    if (!queued) return leave();
    const next = (ask: () => Promise<boolean>) =>
      nextFrom(queued, async () => {
        const out = await ask();
        // (Done with this match, as leaving its results is.)
        if (!out) forgetSeat(queued.code);
        return out;
      }, leave);
    // (Your party: its screen once you're in it, or home if it couldn't be asked. Not if Home was tapped meanwhile.)
    if (queued.partyPass && currentParty("crowd")) {
      // (This match is over for the party: left its pass, the party's effect would close the party we go back to as this lobby's own.)
      crowdPass.current = null;
      void next(() => openCrowdParty().then(() => onScreen.current === queued));
    } else leavingSearchFirst(() => void next(() => playNow("crowd", type)));
  };
  const screen = renderPhase(match, {
    why: { open: whyCut, set: setWhyCut },
    splash: !floorCode || !championReady,
    // (Home from a match's results, or a lobby's Leave: home itself, not the Boss raid screen it may have started from.
    // Cancel in the queue goes back to where you were.)
    leave: () => {
      setRaidOpen(false);
      leave();
    },
    // (Solo again as it was: through the queue screen, or Boss alone straight in.)
    // (A random boss fight while the search goes on: another, if it's still going.)
    // (A dungeon fight has no "again" (Eric, Dec 19): its one way out is "Back to the dungeon", where the next fight is.)
    again: dungeonReturn.current || match?.hiddenRoom ? undefined : () => (match && waitingBattles.has(match) ? (duelQueue?.state.kind === "searching" ? bossWhileWaiting() : leave()) : isSolo(match) ? void startSolo(match.settings.raid ? "raid" : match.settings.mode, soloAgain(match.settings, match.players.length > 0)) : fiftyAgain()),
    asking: againFrom === match,
    homeTo: dungeonReturn.current ? "dungeon" : townReturn.current ? "town" : undefined,
  });
  // Computers get the leaderboard as a permanent sidebar during the knockout stages (and the pre-game votes, so the
  // board is in the same place when the game begins).
  const tower = ["vote", "play", "scoring", "reveal", "spectating", "final", "watching", "boss", "phaseChange", "simul"].includes(match.phase.kind) && match.standings().length > 0;
  // (Boss alone has no scoreboard at all, Eric, Oct 25: alone, there's nobody to rank; its moves are beside the board. Its
  // column stays, empty, so the board and the boss keep their places, and Babur's pump its room left of him. A Boss Battle
  // party's battle the same (aloneFrame; Eric, Dec 17): the boss is the same size with teammates or without.)
  const noTower = !!match.boss && aloneFrame(match);
  if (!tower)
    return (
      <>
        <GameFrame nav={matchNav}>
          {screen}
          {overlay}
        </GameFrame>
        {sideConfirm}
      </>
    );
  return (
    <>
      <GameFrame nav={matchNav}>
        <div class="arena">
          {overlay}
          {noTower ? (
            <div class="tower-space" aria-hidden="true" />
          ) : (
          <aside class={`tower-side${isCrowdFifty(match) ? " of-fifty" : ""}`}>
            <SideTower match={match} />
          </aside>
          )}
          {screen}
          {/* (A computer: the scoreboard and the chat end on the board's bottom line. board-foot.ts.) */}
          <BoardFoot />
          {/* (Dash's clock tap: beside the match's screens, so his crawl finishes as your move goes in. DashStall.tsx.) */}
          {(match as GameView).boss?.id === "dash" && <DashTap match={match as GameView} />}
        </div>
      </GameFrame>
      {sideConfirm}
      </>
    );
  }

  const boardKey = (b: { id: number; generation: number; ply: number }) => `${b.id}:${b.generation}:${b.ply}`;

  /**
   * Going back into a match already being played: the splash until its screen comes (not the queue it started in). A tower party's floor
   * always (a reload as it begins), and the Hidden Boss's fight: nobody is invited into one, so its lobby is never shown.
   */
  const resumingSplash = (match: AnyMatch) =>
    match instanceof NetMatch && (match.towerParty || match.hiddenRoom ? unmet(match) : match.resuming && (match.phase.kind === "loading" || (match.phase.kind === "lobby" && match.started)));

  /**
   * Waiting for a match to fill: a queue you joined with PLAY (from the tap, while connecting, and in its lobby), or
   * Solo's bots taking their seats. Private lobbies with a code have their own screen.
   */
  function inQueue(match: AnyMatch): boolean {
    if (resumingSplash(match)) return false;
    const k = match.phase.kind;
    if (isSolo(match)) return k === "lobby";
    return match instanceof NetMatch && match.auto && (k === "loading" || k === "lobby");
  }

  /** The match's screens, their boards your color's in it (board/played.ts). */
  function renderPhase(match: AnyMatch, actions: Parameters<typeof phaseScreen>[1]) {
    return (
      <PlayedIn value={playedMatch(match)}>
        {phaseScreen(match, actions)}
        {/* (Open as the match ends, it goes: the results play their rewards. Dec 31.) */}
        {actions.why?.open && match.phase.kind !== "results" && <WhyCut match={match} onClose={() => actions.why?.set(false)} />}
      </PlayedIn>
    );
  }

  function phaseScreen(match: AnyMatch, actions: { leave: () => void; again?: () => void; asking?: boolean; homeTo?: "dungeon" | "town"; /** Its screens are still loading (a tower party's floor), or your champion is. */ splash?: boolean; /** "Why was I cut?", open or not. */ why?: { open: boolean; set: (open: boolean) => void } }) {
    const p = match.phase;
    if (actions.splash || resumingSplash(match)) {
      // (The Hidden Boss's fight waits here for the four to arrive.)
      const waits = match instanceof NetMatch && match.hiddenRoom && p.kind === "lobby";
      return (
        <div class="fd-splash">
          <Logo />
          {waits && (
            <div class="mw-out" role="status">
              <p>{t("match.waitingOthers")}</p>
              <button type="button" class="btn btn-secondary" onClick={actions.leave}>
                {t("match.leave")}
              </button>
            </div>
          )}
        </div>
      );
    }
    // (The queue, inQueue above, is the home screen's: see App.)
    switch (p.kind) {
      case "loading":
        return (
          <div class="screen center">
            <p class="muted">{t("notices.connecting")}</p>
        </div>
      );
    case "lobby":
      return match instanceof NetMatch ? <LobbyScreen match={match} onLeave={actions.leave} /> : null;
    case "opening":
      return <OpeningGrid boards={p.boards} menu={<MatchMenu exit={exitFor(match)} crowd={isCrowd(match)} />} />;
    case "spectating":
      return (
        <SpectateScreen
          match={match}
          boards={p.boards}
        />
      );
    case "play":
      return <PlayScreen key={boardKey(p.board)} match={match} board={p.board} startsAt={p.startsAt} deadline={p.deadline} allowedMs={p.allowedMs} clock={p.clock} strike={p.strike} stall={p.stall} extras={p.extras} still={p.still} />;
    case "scoring":
      if (p.watched) return <WatchScreen key={boardKey(p.board)} match={match} board={p.board} startsAt={0} deadline={0} counting />;
      return <PlayScreen key={boardKey(p.board)} match={match} board={p.board} deadline={0} picked={p.move} strike={p.strike} stall={p.stall} />;
    case "watching":
      return <WatchScreen key={boardKey(p.board)} match={match} board={p.board} startsAt={p.startsAt} deadline={p.deadline} />;
    case "reveal":
      if (isCrowd(match)) return <CrowdReveal key={`${p.board.id}:${p.board.ply}`} match={match} mine={p.mine} board={p.board} until={p.until} />;
      return <RevealScreen key={`${p.board.id}:${p.board.ply}`} match={match} mine={p.mine} board={p.board} until={p.until} />;
    case "stageBreak":
      // (Keyed by the cut: once out, online, you stay on this screen, and each later cut is a judgment of its own.)
      if (isCrowd(match)) return <CrowdCut key={p.stage} match={match} {...p} mates={match instanceof NetMatch ? crowdMates(match.code) : undefined} onWhy={() => actions.why?.set(true)} />;
      return <StageBreakScreen match={match} {...p} />;
    case "simulating":
      return <PlayingOut stage={p.stage} round={p.round} exit={!!match.exit} />;
    case "final":
      return <FinalScreen match={match} final={p.final} />;
    case "vote":
      return <VoteScreen match={match} vote={p.vote} frame={isCrowdFifty(match) ? match : undefined} menu={<MatchMenu exit={exitFor(match)} crowd={isCrowd(match)} />} />;
    case "boss":
      // (The loading step, then the intro on a screen of its own: the intro's timeline starts as it mounts.)
      return (
        <>
          <BossScreen key={p.loading ? "boss-loading" : "boss"} match={match} boss={p.boss} until={p.until} thinking={p.thinking} intro={p.intro} loading={p.loading} afterLoading={p.afterLoading} lights={p.lights} rush={p.rush} dodge={p.dodge} stack={p.stack} fall={p.fall} timeUp={p.timeUp} />
          {/* (The Hidden Boss beaten, his phase change next: his cutscene over his fall's screen, from its moment: solo's, or the server's.) */}
          {p.fall && p.toPhase2 && match.cutscene && <RecluseCutscene key={match.cutscene.at} at={match.cutscene.at} until={match.cutscene.until} />}
        </>
      );
    case "phaseChange":
      return <PhaseChangeScreen match={match} at={p.at} />;
    case "simul":
      return <SimulScreen match={match} />;
    case "results":
      return (
        <ResultsScreen
          match={match}
          placement={p.placement}
          winner={p.winner}
          onAgain={actions.again}
          asking={actions.asking}
          onHome={actions.leave}
          // (A boss's battle from the town's challenge: its leaving goes back to the town, where you stood.)
          homeTo={actions.homeTo}
        />
      );
  }
}

/**
 * The boss battle a match is in, for its music: none before it, or once it's decided (`result`: the last move's moments and
 * the fade play out before the result screen) or at its result; live once its intro ("START!") is over and the first move is
 * being played (a battle joined in the middle: at once).
 */
function musicBattle(match: AnyMatch | null, dungeon: string | null = null): MusicBattle | null {
  const p = match?.phase;
  // (A token dungeon fight (`dungeon`: the theme its ask names): that theme, from its start through its result, until you're back in
  // the maze (Eric, Dec 19: "keep the music running for the dungeon except for vs Santa").)
  if (match && p && dungeon) {
    const boss = p.kind === "boss" ? p.boss : match.boss;
    return { key: match, boss: boss?.id ?? dungeon, theme: dungeon, live: !(p.kind === "boss" && (p.intro || p.loading)) };
  }
  if (!match || !p || p.kind === "results") return null;
  const boss = p.kind === "boss" ? p.boss : match.boss;
  if (!boss?.id) return null;
  const live = !(p.kind === "boss" && (p.intro || p.loading));
  // (The Hidden Boss: a theme for each point of his fight, switched as it goes (recluseMusic). His later themes are fetched as his
  // fight starts where his phase change can follow: solo, and online his room's fight and the Crowd's final (Nov 13). His cutscene's
  // end is his phase change's start: the transformation's switch is scheduled ahead from it, Dec 11.)
  if (boss.id === "recluse") {
    const r = recluseMusic(p, !!boss.result, !!match.simul?.decided, boss.form === "child", match.cutscene?.until);
    const ahead = isSolo(match) || !!(match as { phase2Ahead?: boolean }).phase2Ahead;
    return r && { key: match, boss: boss.id, live, ...r, ...(ahead ? { ahead: [RECLUSE_MUSIC.beaten, RECLUSE_MUSIC.transform] } : {}) };
  }
  if (boss.result) return null;
  // (Birdie: his theme, then from his fall his ult's piece, its drop on his train's impact, his theme from its top after: birdieMusic. A
  // Battle Tower floor keeps its one theme.)
  if (boss.id === "birdie" && !match.tower) {
    const r = birdieMusic(boss);
    return r && { key: match, boss: boss.id, live, ...r };
  }
  // (A Battle Tower floor: its bosses' themes in turn, crossfading, round and round (Eric, Dec 20), from the one picked as it starts and
  // kept (Nov 19), then the others in board order; whoever is to move. A party floor's the same, its first kept for its match.)
  const floor = match.tower ?? (match instanceof NetMatch ? match.towerParty : null);
  if (floor) {
    const first = match.tower ? match.tower.music(themeKnown()) : partyFloorTheme((match as NetMatch).code, floor.bosses, themeKnown());
    return first ? { key: match, boss: first, live, playlist: [first, ...floor.bosses] } : null;
  }
  return { key: match, boss: boss.id, live };
}

/** A profile as a page (outside a match): its address, and back to where you were. */
function ProfilePage({
  target,
  onLocker,
  onSettings,
  onShop,
  onFriends,
}: {
  target: ProfileTarget;
  onLocker: () => void;
  onSettings: () => void;
  onShop: () => void;
  onFriends: () => void;
}) {
  // (Its address: yours is /profile, anyone's public profile (yours as others see it included) /profile/ID, the query kept. Its Back: the
  // step before (the ladder, Friends, Settings: the page it was opened from), else home. front-steps.ts, Dec 3.)
  return (
    <PlayerProfileScreen
      target={target}
      onBack={() => pageBack(profileBack)}
      onTurn={turnProfile}
      onLocker={onLocker}
      onSettings={onSettings}
      onShop={onShop}
      onFriends={onFriends}
    />
  );
}
