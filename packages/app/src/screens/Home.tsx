import { restLine } from "../rest-words.ts";
import { Fit, useFitLines } from "../components/Fit.tsx";
import { asEnglish, lang, t, type Key } from "../i18n/index.ts";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { WelcomeNotice } from "../components/WelcomeNotice.tsx";
import { ItemForgerDone } from "../scoresheets/ItemForger.tsx";
import { CutRewardCard } from "../components/RewardBox.tsx";
import { useCutReward } from "../cut-reward.ts";
import { CROWD_PARTY_MAX, BOSS_TIERS, type SoloBot, FRONT_DOOR, adminPlayable, bossDef, bossIdFromLink, bossThreat, canPick, dungeonOnly, menuBosses, unlockBosses, CROWD_SETTINGS, DEFAULT_SETTINGS as S, MATCHMAKING, MATCHMAKING_TYPES, PRIOR_RATING, RAID_SETTINGS, SQUADS, TUTORIAL, type BossDifficultyId, type MatchmakingType, type ModeChoiceId, type Pausable, type RankMode, rankView } from "@chessroyale/core";
import { useAccount } from "./Profile.tsx";
import { ForgeCrateOpening, warmLocker } from "./Crates.tsx";
import { bossAloneElo, chosenDifficulty, rememberDifficulty } from "../boss-difficulty.ts";
import { powersLine } from "../power-words.ts";
import { BossDifficulty } from "../components/BossDifficulty.tsx";
import { maiaAllowed, maiaLikely, maiaEarly } from "../boss-brain.ts";
import { adminTools } from "../admin-tools.ts";
import { RushHomeCard } from "../rush/HomeCard.tsx";
import { prefetchMaia } from "../maia.ts";
import type { ComponentChildren } from "preact";
import { StreakBadge, yourStreak } from "../components/StreakTrack.tsx";
import { BackButton, ChatIcon, ChessFirst, DressedPawn, FdButton, FriendsIcon, GearIcon, LevelRing, LiveLine, Logo, RankLine, ShopIcon } from "../components/FrontDoor.tsx";
import { ChatSheet } from "../components/ChatSheet.tsx";
import { BackStep } from "../components/PageLayer.tsx";
import { useLive } from "../live.ts";
import { BossCardFace, BossSelect, RANDOM, selectBosses } from "../components/BossSelect.tsx";
import { markLabel, strangerUltsNow, unlockLine, unlockTest, unlockedNow, useUnlocks } from "../unlocks.ts";
import { newSoloBot, partyMayMeet, saveSoloSeats, soloSeats, soloTeam, type SoloSeat } from "../solo-party.ts";
import { openProfile } from "../profile-nav.ts";
import { BossPortrait } from "../components/BossPortrait.tsx";
import { BossMark } from "../components/BossMark.tsx";
import { game } from "../lazy-game.ts";
import { UserIcon } from "../components/PixelIcon.tsx";
import { DEFAULT_ICON } from "../glyph-art.ts";
import { Glyph, Skulls } from "../components/Glyph.tsx";
import { useMedia } from "../components/QuickChat.tsx";
import { LiveWindow } from "../components/LiveWindow.tsx";
import { Walkthrough, walkthroughDue } from "../components/Walkthrough.tsx";
import { LIVE_WINDOW_MEDIA } from "../bot-replays.ts";
import { friendsBadge, useFriends } from "../friends.ts";
import { FriendsBadge } from "../components/Friends.tsx";
import { noteLinkCopied } from "./Lobby.tsx";
import { testParams, testSwitchesAllowed } from "../test-switches.ts";
import { tutorialsHeld, useTutorialOpen, useTutorialsHeld, useTutorialsListed } from "../tutorial/open.ts";
import { useHoldTutorials, useTakeIn } from "../tutorial/take-in.ts";
import { TutorialsLink } from "../tutorial/TutorialsLink.tsx";
import { QuestsBarIcon, QuestsDot, QuestsOverlay } from "../components/QuestsOverlay.tsx";
import { BotLevelBox } from "../components/BotLevelBox.tsx";
import { otherNoticeUp, questCountdowns, questsForYou, useQuests } from "../quests.ts";
import { useSeenOnce } from "../seen-once.ts";
import { account, askForEmailCode, forgerNoticeSeen, limitedGuest, mustSignInToPlayOnline, needsEmailForRanked } from "../account.ts";
import { guestMayMeet } from "@chessroyale/core";
import { goSignUp, guestTap } from "../signup-prompt.ts";

/** A boss a guest can't play (Dec 2, guest.ts): greyed in the boss menus, START greyed with its line, a tap the sign-up prompt. */
export const guestBossLocked = (id: string): boolean => !!id && limitedGuest() && !guestMayMeet(id);
import { isPaused, useServerStatus } from "../status.ts";
import { ChatNotice, PointsBackNotice } from "../components/ChatNotice.tsx";
import { ChargebackNotice } from "./Coins.tsx";
import { RankTap } from "../components/DuelRankPill.tsx";
import { homeModeRankLine, leavesLine, modeLeavesLine, ranked1v1Rank, rankedLockedUntil, yourLeaves, yourModeLeaves, yourModeRank, modeRankName } from "../ranked.ts";
import { RankBarRow } from "../components/RankBar.tsx";
import { SwordsIcon } from "../town/CardIcons.tsx";
import { Pic, Scene } from "../home-art/Pic.tsx";
import { ARENA_AUTO_CARD } from "../home-art/arena-auto-card.ts";
import { EventsChip, EventsPopup, PrizeNote, chipLabel } from "../events/EventsUI.tsx";
import { markPopSeen, popDue, unseenEvent, useEvents } from "../events.ts";
import { TOWN_PICTURE, TOWN_SCENE, TOWN_SKY, TOWN_SNOW } from "../home-art/town.ts";
import { setSearchOnHome, type AwaySearch } from "../search.ts";
import { fetchTownAhead } from "../town/baked-files.ts";
import { goToRoom } from "../town/spot.ts";
import { clockShown } from "../clock-text.ts";
import { hasFinishedGame, popupFree, popupVisitFree, startHomeVisit, takePopup } from "../first-games.ts";
import { JoinCode, typedCode } from "../components/JoinCode.tsx";

const MODE_KEY = "brc.mode";

/** The mode (Classic, Crowd 50 v 50 or the boss raid) for solo games and lobbies you create: ?mode=, else this device's choice. */
export function chosenMode(): ModeChoiceId {
  let picked = new URLSearchParams(location.search).get("mode");
  try {
    picked ??= localStorage.getItem(MODE_KEY);
  } catch {
    // No storage.
  }
  // Crowd (50 v 50) is the main mode: Classic or the boss raid only when chosen.
  return picked === "classic" ? "classic" : picked === "raid" ? "raid" : "crowd";
}

function saveMode(mode: ModeChoiceId) {
  try {
    localStorage.setItem(MODE_KEY, mode);
  } catch {
    // Not important.
  }
}

const MATCHMAKING_KEY = "brc.matchmaking";
/**
 * How you're matched (home's 50 v 50 options, Nov 9: Solo queue "default", Bots "solo"; Party is its own pick, never stored): this device's
 * choice. "botsoff" (people only) has no button on home since Nov 9; stored (a test's), it still queues people only under Solo queue.
 */
export function chosenMatchmaking(): MatchmakingType {
  try {
    const v = localStorage.getItem(MATCHMAKING_KEY);
    return MATCHMAKING_TYPES.includes(v as MatchmakingType) ? (v as MatchmakingType) : "default";
  } catch {
    return "default";
  }
}
function saveMatchmaking(t: MatchmakingType) {
  try {
    localStorage.setItem(MATCHMAKING_KEY, t);
  } catch {
    // Not important.
  }
}

const BOSS_KEY = "brc.bossId";
/** The boss just picked from the menu ("" for a random one; kept here too, for when there's no storage). */
let pickedBoss: string | null = null;
/** Remembers the boss picked from the menu (for this solo raid or lobby, and next time): an id, or "" for random. */
/**
 * Boss alone's Maia files fetched ahead, as Boss Battle's START does before the battle (only when the boss picked, or any of them
 * for a random pick, is likely to pick its moves with Maia at that difficulty). The town's challenge (Pokémon-gym style) too.
 */
export function prefetchBossAlone(pick: string, rating: number | null, difficulty: BossDifficultyId = chosenDifficulty()) {
  const bosses = aloneBosses().filter((b) => !isPaused(`boss:${b.id}`) && (pick === RANDOM || b.id === pick));
  if (maiaLikely(bosses.map((b) => bossAloneElo(rating, b, difficulty)))) prefetchMaia();
}

/**
 * Boss alone's bosses: the boss menu's, then each boss unlocked by a win once it's yours (the Stranger, Eric Nov 27: "Beat him in the
 * tower"; the review of #1000: his own Boss alone menu was empty, since `menuBosses` holds no boss unlocked by a win).
 */
export function aloneBosses() {
  const list = menuBosses({ admin: adminTools(), raid: false });
  const won = unlockBosses(undefined, unlockTest(), adminTools()).filter((b) => unlockedNow().includes(b.id) && !list.some((m) => m.id === b.id));
  return [...list, ...won];
}

export function rememberBossPick(id: string) {
  pickedBoss = id;
  try {
    localStorage.setItem(BOSS_KEY, id);
  } catch {
    // Not important.
  }
}

/** ?boss=<id> or ?boss=<strength> picks the boss, so the boss menu is skipped (a test switch: test-switches.ts). */
export function bossInUrl(): boolean {
  return testParams().has("boss");
}

/**
 * Boss raid: the boss you picked (a playable one), or "" for a random one. ?boss=<id> (a test switch), else this
 * device's choice.
 * `hidden`: an admin's Boss alone, where the pick may be a boss hidden from players (the Hidden Boss); anywhere else such
 * a pick is "" (random), so a raid or a lobby never asks for him. There too, a test link may name a dungeon's minion.
 */
export function chosenBoss(hidden = false): string {
  const q = bossIdFromLink(testParams().get("boss"));
  let v = q ?? pickedBoss;
  if (v === null) {
    try {
      v = localStorage.getItem(BOSS_KEY);
    } catch {
      v = null;
    }
  }
  // (A boss unlocked by a win, the Stranger: once the server's best has unlocked him; the server checks it again online.)
  // (A dungeon's minion or its own boss, Dec 18: no menu shows one, so only a test link's ?boss=<its id> on an admin's Boss alone asks
  // for it; that's how the browser checks stand each one beside the board, as its dungeon match does.)
  return v && (canPick(bossDef(v), unlockedNow(), unlockTest(), adminTools()) || (hidden && ((adminPlayable(bossDef(v)) && !dungeonOnly(bossDef(v))) || (v === q && dungeonOnly(bossDef(v)))))) ? v : "";
}

/** A test link's fixed strength (?boss=1600: one of the tiers, a test switch), else 0: the boss plays a step above you. */
export function bossTierFromUrl(): number {
  const n = Number(testParams().get("boss"));
  return BOSS_TIERS.includes(n) ? n : 0;
}

/** A boss's strength against yours, in words and a color. */
function versus(elo: number, you: number): { text: string; tone: "easy" | "even" | "hard" | "brutal" } {
  const d = Math.round((elo - you) / 10) * 10;
  if (Math.abs(d) < 100) return { text: t("home.evenLevel"), tone: "even" };
  if (d < 0) return { text: t("home.easierBy", { n: -d }), tone: "easy" };
  return { text: t("home.harderBy", { n: d }), tone: d >= 400 ? "brutal" : "hard" };
}

/**
 * Boss alone's menu: your difficulty and the boss to fight, each at your strength
 * plus its own offset and your difficulty (`bossAloneElo`, the number the menu shows), with its threat
 * and its strength against yours. A tap on a boss starts. The difficulty is the screen's (`difficulty`,
 * `onDifficulty`), so the stage follows it as it changes.
 * - From the Boss raid screen (`only`: the boss picked there, or "" for a random one): that boss alone, under the title
 *   "Boss alone" (the pick is made on the screen's tiles).
 * - The hidden /bosses (no `only`): every boss you can meet and a random one, "Choose your boss"; for an admin the
 *   bosses hidden from players too, after the rest (the Hidden Boss, for testing).
 */
export function BossMenu({
  only,
  value,
  rating,
  difficulty,
  onDifficulty,
  onPick,
  onClose,
}: {
  only?: string;
  value: string;
  rating: number | null;
  difficulty: BossDifficultyId;
  onDifficulty: (id: BossDifficultyId) => void;
  onPick: (id: string) => void;
  onClose: () => void;
}) {
  const you = rating ?? PRIOR_RATING;
  // (Admins, Boss alone: the bosses hidden from players too, after the rest: the Hidden Boss, for testing.)
  // (Not the bosses resting: kill switches, status.ts.)
  useServerStatus();
  // (Redrawn as the server's unlocks come in: a boss unlocked by a win joins the list.)
  useUnlocks();
  const bosses = aloneBosses().filter((b) => !isPaused(`boss:${b.id}`) && (only === undefined || b.id === only));
  // Maia's files are fetched ahead when it may play: Boss alone below Stockfish's strengths. (A raid you make fetches
  // them as you make it: Play with friends.)
  const picked = useRef<HTMLButtonElement>(null);
  const maiaAhead = () => maiaLikely(bosses.map((b) => bossAloneElo(rating, b, difficulty)));
  useEffect(() => {
    if (maiaAhead()) prefetchMaia();
    picked.current?.scrollIntoView({ block: "nearest" });
  }, []);
  // (A layout effect, as every pop-up's: an effect waits for a paint, and an Escape pressed as it opened was lost. LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  return (
    <div class="boss-menu-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <BackStep onClose={onClose} />
      <div class="boss-menu" role="dialog" aria-modal="true" aria-labelledby="boss-menu-title">
        <div class="boss-menu-head">
          <div>
            <h2 id="boss-menu-title">{t(only === undefined ? "home.chooseBoss" : "home.bossAlone")}</h2>
            <span class="muted small">
              {t(rating === null ? "home.yourRatingUnrated" : "home.yourRating", { n: Math.round(you) })}
            </span>
          </div>
          <button type="button" class="tower-close" aria-label={t("common.close")} onClick={onClose}>
            ✕
          </button>
        </div>
        <BossDifficulty value={difficulty} onChange={onDifficulty} />
        <div class="boss-menu-list">
          {(only === undefined || only === "") && (
            <button type="button" class={`boss-row match${value === "" ? " on" : ""}`} ref={value === "" ? picked : undefined} onClick={() => onPick("")}>
              <span class="br-icon" aria-hidden="true">
                <Glyph id="dice" />
              </span>
              <span class="br-main">
                <strong>{t("home.randomBoss")}</strong>
                <span class="br-sub">{t("home.randomBossSub")}</span>
              </span>
            </button>
          )}
          {bosses.map((b) => {
            const elo = bossAloneElo(rating, b, difficulty);
            const vs = versus(elo, you);
            // (A guest's locked boss: greyed, a tap the sign-up prompt.)
            const shut = guestBossLocked(b.id);
            return (
              <button
                type="button"
                key={b.id}
                class={`boss-row${value === b.id ? " on" : ""}${shut ? " guest-locked" : ""}`}
                ref={value === b.id ? picked : undefined}
                aria-label={`${b.name}, ${elo}, ${vs.text}${shut ? `. ${t("signin.guestBoss")}` : ""}`}
                title={markLabel(b.id)}
                onClick={() => (shut ? guestTap() : onPick(b.id))}
              >
                {/* (His mark on the portrait's corner, beaten or greyed: Dec 3, BossMark.tsx.) */}
                <span class="br-icon" aria-hidden="true">
                  <BossPortrait boss={b} />
                  <BossMark boss={b.id} />
                </span>
                <span class="br-main">
                  <strong>{b.name.replace(/^The /, "")}</strong>
                  <span class="br-sub">
                    <span class="br-skulls">
                      <Skulls n={bossThreat(elo)} />
                    </span>
                    <span class="br-powers">{powersLine(b, strangerUltsNow() ?? undefined)}</span>
                  </span>
                </span>
                <span class="br-elo">
                  <strong>{elo}</strong>
                  <span class={`br-vs ${vs.tone}`}>{vs.text}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/**
 * The home screen's pick in the RANKED row (Eric, Oct 16): 50 v 50 (Crowd), 1 v 1 (ranked chess, its own queue) or
 * Squads (online only, its own queue and parties); Classic only with ?mode=classic. The boss raid has a screen of its
 * own (`BossRaidScreen`), opened from its card under the row.
 */
export type HomeMode = Exclude<ModeChoiceId, "raid"> | "1v1" | "squads";

/** The seats of a Crowd match and a boss raid, from their settings. */
const CROWD_SIZE = CROWD_SETTINGS.lobbySize ?? S.lobbySize;
const RAID_SIZE = RAID_SETTINGS.lobbySize ?? S.lobbySize;

/**
 * The RANKED row's three choices, left to right (Eric, Oct 16: "so that way it's clear that they're all ranked"). Classic
 * is still played with ?mode=classic while it's reworked; the boss raid is its own card and screen.
 */
/** The RANKED row's modes, in its order (the season ladder's tabs follow it: screens/Ladder.tsx). */
export const MODES: { id: HomeMode; label: Key; sub: () => string }[] = [
  { id: "crowd", label: "common.crowd", sub: () => t("home.crowdSub") },
  { id: "1v1", label: "common.duel", sub: () => t("home.duelSub") },
  { id: "squads", label: "common.squads", sub: () => t("home.squadsSub", { n: SQUADS.squadCount, size: SQUADS.squadSize }) },
];

/** A stored or linked pick, as the RANKED row knows it (a raid or anything unknown: none). */
function homeModeOf(v: string | null): HomeMode | null {
  return v === "squads" || v === "1v1" || v === "classic" || v === "crowd" ? v : null;
}

/** The mode picked on home since the app opened (none when it opens: Eric, Oct 18, "the way you actually queue is by having to tap the mode"). */
let sessionPick: HomeMode | null = null;

/**
 * The pick the home screen shows: the address's ?mode=, else the pick made since the app opened, else none (PLAY waits
 * for one). (?mode=raid opens the Boss raid screen instead: `raidInUrl`.)
 */
export function chosenHomeMode(): HomeMode | null {
  return homeModeOf(new URLSearchParams(location.search).get("mode")) ?? sessionPick;
}

/** ?mode=raid (old links, tests): home opens on the Boss raid screen. */
export const raidInUrl = () => new URLSearchParams(location.search).get("mode") === "raid";

/** The mode a lobby made from home is in: the pick's, 1 v 1's being 50 v 50's (1 v 1 has no lobbies). */
export const lobbyModeOf = (m: HomeMode): ModeChoiceId => (m === "classic" ? "classic" : "crowd");

/**
 * Copies a new lobby's invite link (`code`: its code, once the server has made it). A phone's browser copies only during
 * the tap, so the copy starts now with the link to come (a ClipboardItem holding a promise); where that isn't supported,
 * it copies when the code arrives. The lobby screen then says it's copied (`noteLinkCopied`).
 */
function copyInviteLink(code: Promise<string>) {
  const link = code.then((c) => `${location.origin}/lobby/${c}`);
  const done = () => void code.then(noteLinkCopied);
  const later = () => link.then((l) => navigator.clipboard.writeText(l)).then(done, () => {});
  try {
    if (typeof ClipboardItem !== "undefined" && navigator.clipboard?.write) {
      const item = new ClipboardItem({ "text/plain": link.then((l) => new Blob([l], { type: "text/plain" })) });
      navigator.clipboard.write([item]).then(done, later);
      return;
    }
  } catch {
    // (A browser without promised clipboard items: copy when the code arrives.)
  }
  void later();
}

/** A friend code: the lobby made, its link copied as it opens. Asked for in this tap, as a phone's browser wants. */
function makeAndCopy(mode: ModeChoiceId, create: (mode: ModeChoiceId, made?: (code: string | null) => void) => void) {
  copyInviteLink(new Promise((resolve, reject) => create(mode, (code) => (code ? resolve(code) : reject(new Error("no lobby"))))));
}

/**
 * Play with friends over Chess Town on a computer (App.tsx's town layer, Nov 22): home's own sheet, in the lobby mode home would make
 * (the pick since the app opened, else 50 v 50's). Making or joining a lobby leaves the town, so each goes through `leave` (App.tsx:
 * "Leave Chess Town?" first, then home, then the lobby).
 */
export function FriendsLayer({ loading, onlineLocked, leave, onCreateLobby, onJoinLobby, onSignIn, onFriends, onClose }: {
  loading: boolean;
  onlineLocked?: boolean;
  leave: (go: () => void) => void;
  onCreateLobby: (mode: ModeChoiceId, made?: (code: string | null) => void) => void;
  onJoinLobby: (code: string) => void;
  onSignIn: () => void;
  onFriends: () => void;
  onClose: () => void;
}) {
  useServerStatus();
  const mode = lobbyModeOf(chosenHomeMode() ?? "crowd");
  return (
    <FriendsSheet
      mode={mode}
      loading={loading}
      onlineLocked={onlineLocked}
      resting={isPaused(mode) ? restLine(mode) : null}
      onCreate={() => leave(() => makeAndCopy(mode, onCreateLobby))}
      onJoin={(code) => leave(() => onJoinLobby(code))}
      onSignIn={onSignIn}
      onFriends={onFriends}
      onClose={onClose}
    />
  );
}

/**
 * Play with friends: a lobby with a code (in the mode picked on the home screen), joining one, and practice
 * against bots on your own.
 */
function FriendsSheet({
  mode,
  code: initialCode,
  loading,
  onlineLocked,
  resting,
  onCreate,
  onJoin,
  onSignIn,
  onFriends,
  onClose,
}: {
  mode: ModeChoiceId;
  code?: string;
  loading: boolean;
  onlineLocked?: boolean;
  /** This mode is resting (a kill switch): its line, and no new lobby (joining one still works). */
  resting?: string | null;
  onCreate: () => void;
  onJoin: (code: string) => void;
  onSignIn: () => void;
  /** Your friends list (a phone's way there: Eric, Oct 18). */
  onFriends: () => void;
  onClose: () => void;
}) {
  const [code, setCode] = useState(initialCode ?? "");
  const { status } = useFriends();
  const news = friendsBadge();
  // (A layout effect, as every pop-up's: an effect waits for a paint, and an Escape pressed as it opened was lost. LESSONS.md, Nov 11.)
  useLayoutEffect(() => {
    // (Its Escape is its own, heard first: nothing under it (a page layer, a screen, the town) acts on it too.)
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), onClose());
    addEventListener("keydown", key, true);
    return () => removeEventListener("keydown", key, true);
  }, []);
  // (A friend code: a lobby made for you and your friends, its link copied to share: Eric, Oct 18.)
  const label = t(mode === "raid" ? "home.createBoss" : mode === "classic" ? "home.classicCode" : "home.friendCode");
  return (
    <div class="fd-sheet-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="fd-sheet" role="dialog" aria-modal="true" aria-labelledby="friends-title">
        <div class="fd-sheet-head">
          <h2 id="friends-title">{initialCode ? (
            <>
              {t("home.joinLobby")} <JoinCode code={initialCode} />
            </>
          ) : (
            t("home.playWithFriends")
          )}</h2>
          <button type="button" class="fd-icon-btn" aria-label={t("common.close")} onClick={onClose}>
            ✕
          </button>
        </div>
        {onlineLocked ? (
          <>
            <p class="fd-sub">{t("home.lobbiesNeedAccount")}</p>
            <FdButton primary onClick={onSignIn}>
              {t("home.signInOnline")}
            </FdButton>
          </>
        ) : (
          <>
            {!initialCode && (
              <>
                <p class="fd-sub">{resting ?? t("home.lobbyInfo")}</p>
                <FdButton primary disabled={loading || !!resting} onClick={onCreate}>
                  {label}
                </FdButton>
              </>
            )}
            <div class="fd-join">
              <input
                class="fd-code"
                value={code}
                placeholder={t("common.code")}
                aria-label={t("home.lobbyCode")}
                autoFocus={!!initialCode}
                onInput={(e) => setCode(typedCode(e.currentTarget))}
              />
              <FdButton primary={!!initialCode} disabled={loading || code.trim().length !== 5} onClick={() => onJoin(code.trim())}>
                {t("home.joinLobby")}
              </FdButton>
            </div>
          </>
        )}
        {/* (Your friends list: requests, who's online, inviting one. Not for guests who can't have friends.) */}
        {!initialCode && status !== "off" && status !== "signIn" && (
          <button type="button" class="fd-row-link fd-sheet-friends" onClick={onFriends}>
            {t("home.yourFriends")} <FriendsBadge n={news} /> ›
          </button>
        )}
        {/* (Practicing against bots is Solo now, on the home screen.) */}
      </div>
    </div>
  );
}

/**
 * 50 v 50's options (Eric, Nov 9: "solo queue, party, and then … bots"), left to right, each its title only (Eric, Oct 28; the sub lines
 * Nov 9 brought said the line above PLAY again: Dec 24). Solo queue is the public queue (it was Default), Bots a game in your browser at
 * the level you pick (it was Solo). Party (Eric, Nov 9 and 16: you and up to CROWD_PARTY_MAX - 1 friends queue together into the
 * public matchmaking, on one team; PLAY opens your party's queue screen). Bots off is gone from home. docs/decisions/2026-11-09-home-modes-options.md,
 * 2026-11-16-crowd-party.md.
 */
const types: { id: "default" | "party" | "solo"; label: Key }[] = [
  { id: "default", label: "home.soloQueue" },
  { id: "party", label: "home.party" },
  { id: "solo", label: "home.bots" },
];

/**
 * Home's line above PLAY under ranked's leave rules (L1; 50 v 50 and Squads since Dec 5, each from its own marks): a lockout's countdown,
 * 1 v 1's delayed queue's extra wait, or how many more leaves lock 50 v 50 or Squads (`otherwise`, the mode's usual line, when none
 * applies). Its own small part, so only it is drawn each second while a lockout counts down.
 */
function LeavesLine({ otherwise, mode = "1v1" }: { otherwise: ComponentChildren; mode?: "1v1" | RankMode }) {
  const l = mode === "1v1" ? yourLeaves() : yourModeLeaves(mode);
  const counting = !!rankedLockedUntil(l, Date.now());
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!counting) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [counting]);
  const at = Math.max(now, Date.now());
  const line = mode === "1v1" ? leavesLine(l, at) : modeLeavesLine(mode, l, at);
  return <span class="fd-leaves">{line ?? otherwise}</span>;
}

/** A short note at the top of the home screen ("That match has ended"), with "See your result" when there is one. */
export interface HomeNotice {
  /** The event it's about: it shows once for each (seen-once.ts). */
  id: string;
  text: string;
  /** Your result in it: opens your profile at that match. */
  onSeeResult?: () => void;
  onDismiss?: () => void;
}

/** `one`: its turn on this screen (`useSeenOnce`). */
export function Notice({ notice, one }: { notice: HomeNotice; one: Pick<ReturnType<typeof useSeenOnce>, "box" | "close"> }) {
  const seen = (then?: () => void) => () => {
    one.close();
    then?.();
  };
  return (
    <div class="fd-notice" role="status" ref={one.box}>
      <svg class="fd-notice-flag" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M5 21V4" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" />
        <path d="M5 4h13l-2.5 4.5L18 13H5z" fill="currentColor" />
      </svg>
      <span class="fd-notice-text">{notice.text}</span>
      {notice.onSeeResult && (
        <FdButton primary class="small fd-notice-go" onClick={seen(notice.onSeeResult)}>
          {t("home.seeResult")}
        </FdButton>
      )}
      <button type="button" class="fd-icon-btn fd-notice-x" aria-label={t("common.dismiss")} onClick={seen(notice.onDismiss)}>
        ✕
      </button>
    </div>
  );
}

/** The card's portrait moves on this often (a test link's `?cardMs=` for a quicker one: a test switch). */
const cardEveryMs = () => Number(testParams().get("cardMs")) || FRONT_DOOR.bossCardMs;

/**
 * One of the Boss raid screen's ways to play: a big button with its line. `locked`: the Hidden Boss is picked (grayed
 * out, a small lock).
 */
function RaidOption({ label, sub, disabled, locked, onClick }: { label: string; sub: string; disabled?: boolean; locked?: boolean; onClick: () => void }) {
  return (
    <button type="button" class={`rd-option${locked ? " rd-locked" : ""}`} disabled={disabled || locked} onClick={onClick}>
      <strong>
        {label}
        {locked && (
          <span class="rd-lock" aria-label={t("home.locked")}>
            <Glyph id="lock" />
          </span>
        )}
      </strong>
      <span>{sub}</span>
    </button>
  );
}

/**
 * Home (the approved mockup, docs/mockups/front-door/Main.dc.html; the RANKED row and the Boss raid card, Eric, Oct 16):
 * the top bar (logo, coins, your pawn), the live line, your dressed pawn with your icon, name and rating, the RANKED row
 * (50 v 50, 1 v 1, Squads), the panel under it for the pick (one size for every mode), PLAY and the line under it, the
 * Boss raid card, and the smaller buttons. A note goes under the live line when a lobby you opened has closed. Light or
 * dark is in Settings.
 *
 * On a computer (1024 px and wider, the side menu's frame) the play column has the phone's order (Eric, Oct 18): the
 * shop and your profile are in the side menu. From 1280 px the live window fills the room above (LiveWindow: a real
 * match, or a bot match played back).
 *
 * With `raid`, the Boss raid screen (a simple one for now; Eric, Oct 16): each way to play a raid, through the flows
 * that were on home before (a raid's queue, people only, a Solo raid, Boss alone's boss menu, a raid with friends).
 *
 * With `queue` (you pressed PLAY), the home becomes the queue: on a phone the queue screen takes the whole screen, as
 * before; on a computer it fills in place of the play column, and your pawn shrinks to a card at the top of its column
 * with the lobby's chat under it (`chat`, when there is one). The frame (side menu, live panel) stays.
 */
export function HomeScreen({
  queue,
  search = null,
  chat,
  side = true,
  intent,
  onIntentUsed,
  raid = false,
  full = false,
  loading,
  error,
  joinCode,
  onInviteClosed,
  notices,
  onlineLocked,
  onPlay,
  onSolo,
  onCreateLobby,
  onFriends,
  onJoinLobby,
  onRanked1v1,
  onSquads,
  onParty,
  onCrowdParty,
  onRaid,
  onChessTown,
  onAutoChess,
  onRush,
  onProfile,
  onInventory,
  onSettings,
  onChessFirst,
  onShop,
  onSignIn,
  onLadder,
  onEvent,
  onEventsPast,
}: {
  /** In the queue: the queue screen (or the line for a seat), shown in place of the play column. */
  queue?: ComponentChildren;
  /**
   * A search going on while you browse (search.ts; Eric, Nov 10): the modes row shows it and the row under it its three
   * actions; PLAY, Chess Town and the cards grey in place.
   */
  search?: AwaySearch | null;
  /** In the queue on a computer: the lobby's chat, under your pawn. */
  chat?: ComponentChildren;
  /** In the queue: draw the computer's column (your card, the chat) beside it. A phone shows only the queue. */
  side?: boolean;
  /** The computer's side menu (or /bosses) asked for the boss menu or Play with friends. */
  intent?: { kind: "boss" | "friends" | "quests"; n: number } | null;
  /** Home has opened what `intent` asked for: it's used once, so coming back to home never opens it again (Eric, Dec 30). */
  onIntentUsed?: () => void;
  /** The Boss raid screen is open (the Solo Boss Mode card, the side menu's Solo Boss Mode, ?mode=raid). */
  raid?: boolean;
  /** With `raid`: the full Boss raid screen (?mode=raid, the test link: every raid choice), not the Solo Boss Mode form. */
  full?: boolean;
  loading: boolean;
  error?: string | null;
  /** An invite link's code: the join form opens with it. */
  joinCode?: string;
  /** That form was closed: the invite is no longer in hand. */
  onInviteClosed?: () => void;
  /** A lobby you opened has closed: the note (and your result, if you played). */
  /** What there is to say, the first that matters most: one at a time. */
  notices: readonly HomeNotice[];
  /** Online play needs signing in, and you're a guest: PLAY plays bots. */
  onlineLocked?: boolean;
  /** PLAY (50 v 50) or a raid's queue, Default or Bots off. */
  onPlay: (mode: "crowd" | "raid", type: Exclude<MatchmakingType, "solo">) => void;
  /**
   * PLAY with Bots, or a Solo raid: you and bots, in your browser (`fill`: the queue screen first; `botLevel`: the Bot level box's
   * pick). Boss alone: you against a boss you pick.
   */
  onSolo: (mode: ModeChoiceId, opts?: { fill?: boolean; botLevel?: number | "random"; party?: readonly SoloBot[] }) => void;
  /** Make a lobby; `made` hears its code once it's open (null if it couldn't be made). */
  onCreateLobby: (mode: ModeChoiceId, made?: (code: string | null) => void) => void;
  /** Your friends list. */
  onFriends: () => void;
  onJoinLobby: (code: string) => void;
  /** 1 v 1's PLAY: its queue. */
  onRanked1v1: () => void;
  /** Squads' PLAY: the solo queue into a squad. */
  onSquads: () => void;
  /** Squads' party: make one, or join by code. */
  onParty: () => void;
  /** 50 v 50's party (Nov 16): its queue screen (made the first time, or yours again). */
  onCrowdParty?: () => void;
  /** Open (true) or close the Solo Boss Mode screen. */
  onRaid: (open: boolean) => void;
  /** Chess Town's button: the town square, as /town opens it. */
  onChessTown: () => void;
  /** Auto chess's card beside Boss Battle's, under Other modes: the screen, as /autochess opens it. */
  onAutoChess: () => void;
  /** Rush's card beside Auto chess's, an admin's only (a prototype: rush/HomeCard.tsx). None: home as every player sees it. */
  onRush?: () => void;
  onProfile: () => void;
  /** Your pawn on the card: your inventory (the shop's Locker tab). */
  onInventory: () => void;
  /** The phone's gear in the top bar: Settings, as Profile → Settings opens it. */
  onSettings: () => void;
  /** "Chess first ⓘ" under a phone's wordmark: the Handbook at Chess first (a computer's is under the side menu's). */
  onChessFirst?: () => void;
  /** The phone's shop icon in the top bar. */
  /** The shop (`crates`: on its Crates tab, the walkthrough's way there). */
  onShop: (tab?: "crates") => void;
  /** "LADDER ›" at the end of the RANKED label: the season ladder (/ladder). */
  onLadder: () => void;
  /** The Weekly Cup (docs/areas/events.md): an event's page (/events/ID), and Past winners (/events/past). */
  onEvent: (id: string) => void;
  onEventsPast: () => void;
  onSignIn: () => void;
}) {
  const { profile } = useAccount();
  // The locker's drawings made ahead in home's idle time (Eric, Nov 27), so the Locker opens with them ready (Crates.tsx, warmLocker).
  const lockerItems = profile?.locker?.items;
  useEffect(() => warmLocker(lockerItems), [lockerItems]);
  const live = useLive();
  // A part resting (a kill switch, status.ts): its way in is disabled, with its line.
  useServerStatus();
  const rest = (what: Pausable) => (isPaused(what) ? restLine(what) : null);
  // (From 1280 px the play column sits beside your card, with room at its top for the live window: a computer's only,
  // never a phone's or a tablet's, LIVE_WINDOW_MEDIA.)
  const wide = useMedia(LIVE_WINDOW_MEDIA);
  useFriends();
  const friendsNews = friendsBadge();
  // The RANKED row's pick: none until you tap one, and PLAY waits for it (dimmed).
  const [mode, setModeState] = useState<HomeMode | null>(chosenHomeMode);
  const pickMode = (m: HomeMode) => {
    sessionPick = m;
    setModeState(m);
    if (m === "squads" || m === "1v1") {
      try {
        localStorage.setItem(MODE_KEY, m);
      } catch {
        // Not important.
      }
    } else saveMode(m);
  };
  // How you're matched (50 v 50: Solo queue, Party or Bots). Guests (online needs signing in) can only play Bots; Classic online
  // is coming (Bots works). ("botsoff", a test's stored pick, shows as Solo queue and queues people only.)
  const [picked, setPicked] = useState(chosenMatchmaking);
  // (50 v 50's Party, Nov 16: PLAY opens your party's queue screen. Not remembered: the stored pick stays Solo queue or Bots.)
  const [crowdParty, setCrowdParty] = useState(false);
  // A guest where sign-in is set up (Eric, Dec 14: "I would limit guests to honestly just playing against the bosses"; core guest.ts):
  // every mode here locked, its ways to be matched and PLAY greyed in place, each tap the sign-up prompt (onSignIn).
  const soloOnly = !!onlineLocked;
  const typeLocked = (_t: "default" | "party" | "solo" | "botsoff") => soloOnly;
  const type = picked;
  const partyPicked = crowdParty && !soloOnly && mode === "crowd";
  // (The option shown picked: Bots off has no button since Nov 9.)
  const option = partyPicked ? "party" : type === "botsoff" ? "default" : type;
  // The Bot level box (PLAY with Bots).
  const [botBox, setBotBox] = useState(false);
  // (Nothing picked yet: the options show greyed, none selected and none tappable: Eric, Oct 25.)
  const pickType = (t: "default" | "party" | "solo") => {
    if (!mode) return;
    if (typeLocked(t)) return onSignIn();
    setCrowdParty(t === "party");
    if (t === "party") return;
    setPicked(t);
    saveMatchmaking(t);
  };
  // Squads: Solo queue (false) or Party (true), the panel's pick; PLAY then queues alone or opens the party.
  const [party, setParty] = useState(false);
  // (Open from the first draw where home opens for it, so nothing that opens by itself gets in first.)
  const [friends, setFriends] = useState(!!joinCode || intent?.kind === "friends");
  // (A phone's chat: the top bar's chat button opens it as a sheet over home, Nov 11.)
  const [chatSheet, setChatSheet] = useState(false);
  // Play with friends: a lobby in the row's pick (1 v 1 has none: 50 v 50's), or a raid from the Boss raid screen.
  const lobbyMode: ModeChoiceId = raid ? "raid" : lobbyModeOf(mode ?? "crowd");
  // The Boss raid screen's pick (its tiles): a boss you can meet, "" for a random one, or the Hidden Boss (dark and
  // locked: never stored, so nothing starts against him). Kept for Boss alone, a Solo raid and a raid you make
  // (rememberBossPick); the public queues are always a random boss. A resting boss reads as random.
  const [pick, setPick] = useState(() => {
    // (An admin's pick may be a boss in the game for admins first: Timber.)
    const id = chosenBoss(adminTools());
    const { bosses, unlock } = selectBosses();
    return [...bosses, ...unlock].some((b) => b.id === id) ? id : RANDOM;
  });
  const hiddenPicked = selectBosses().hidden.some((b) => b.id === pick);
  // A boss unlocked by a win, not yet won (the Stranger, Eric Nov 27): his card shows him, every way to play greyed, the line says how.
  const unlocks = useUnlocks();
  const lockedPick = (id: string) => (selectBosses().unlock.some((b) => b.id === id) && !unlocks.includes(id)) || guestBossLocked(id);
  // (A test link's boss, `?boss=` where test switches are allowed, starts whoever it names, as the Hidden Boss's does: the guard
  // tests meet every boss in BOSS_KITS that way. Online the server still checks the account's unlocks.)
  const unlockPicked = lockedPick(pick) && !bossInUrl();
  // Solo's party (Eric, Dec 17; SOLO_PARTY): the bots behind you on the stage and their sliders, remembered on this device. Friends play
  // together in the Battle Tower. A bot brought (`bot: ""` from the stage) gets a name the other seat hasn't.
  const [seats, setSeats] = useState<SoloSeat[]>(soloSeats);
  // (The Hidden Boss picked, on the stage or as the boss START would play (an admin's pick from his menu, a test link): no party; the
  // seats show greyed and START goes alone. partyMayMeet.)
  const seatsOff = !partyMayMeet(pick) || !partyMayMeet(chosenBoss(adminTools()));
  const onSeat = (i: number, seat: SoloSeat) => {
    setSeats((all) => {
      const next = all.map((s, at) => (at === i ? { ...seat, bot: seat.bot === "" ? newSoloBot(all) : seat.bot } : s));
      saveSoloSeats(next);
      return next;
    });
  };
  const pickTile = (id: string) => {
    setPick(id);
    // (A guest's locked boss: on the stage, START greyed with its line, and the sign-up prompt.)
    if (guestBossLocked(id)) guestTap();
    const off = selectBosses().hidden.some((b) => b.id === id) || lockedPick(id);
    if (!off) rememberBossPick(id);
  };
  // Boss alone's menu ("solo": the difficulty for the tiles' pick) or the full picker (/bosses: "pick").
  const [bossMenu, setBossMenu] = useState<null | "solo" | "pick">(intent?.kind === "boss" && !rest("solo") ? "pick" : null);
  // Boss alone's difficulty (remembered on this device): its menu changes it, the stage's number follows it.
  const [difficulty, setDifficulty] = useState(chosenDifficulty);
  const pickDifficulty = (d: BossDifficultyId) => {
    rememberDifficulty(d);
    setDifficulty(d);
  };
  // The bosses' tiles and faces draw from the first load's portraits (BossPortrait.tsx: nothing to make). Their figures, powers and the
  // match's screens are the match's chunk (lazy-game.ts, Nov 16: the bundle split), fetched a moment after home shows (where the tiles'
  // faces were made until then), so the Boss Battle screen's stage and a match don't wait for it; and there, the picked boss's moves
  // made in quiet slices. At once when play is next (the Bot level box, the queue, Play with friends: Nov 17): a tap there within that
  // moment had the chunk's work (a slow phone's second or two) land after it, on a blank lobby or a longer wait.
  const playNext = botBox || (queue !== undefined && queue !== null) || friends;
  useEffect(() => {
    const t = setTimeout(() => void game.preload(), playNext ? 0 : 1500);
    return () => clearTimeout(t);
  }, [playNext]);
  const signedIn = !!profile?.user.signedIn;
  useEffect(() => void (raid && maiaEarly()), [raid, signedIn]);
  useEffect(() => {
    if (!raid) return;
    let stop = () => {};
    let live = true;
    void game.preload().then((m) => void (live && m && (stop = m.prewarmBoss(bossDef(pick)?.name))));
    return () => ((live = false), stop());
  }, [raid, pick]);
  // Chess Town's pictures (Nov 28: the build's baked files, town/baked-files.ts), fetched quietly once home has shown a while, so the
  // service worker has them before the first tap on Chess Town: your town's (an admin's has more homes). Only while home is home: never
  // with the queue showing (a boss battle's lobby, a match loading, a 1 v 1's search: the network is the match's then), and the file on
  // its way is stopped as the queue shows or home closes (the review of phase 1b, S1).
  const adminTown = adminTools();
  const inQueue = queue !== undefined && queue !== null;
  useEffect(() => (inQueue ? undefined : fetchTownAhead(adminTown ? "admin" : "player")), [adminTown, inQueue]);
  // (Not while Solo and Boss alone rest: the hidden /bosses lands here too, and the Boss raid screen says why.)
  const bossAlone = () => (rest("solo") ? undefined : bossInUrl() ? onSolo("raid") : setBossMenu("solo"));
  // Boss Battle's START: Maia's files fetched ahead as the old Boss alone menu did when it opened, then the battle.
  const start = () => {
    if (rest("solo")) return;
    prefetchBossAlone(pick, profile?.rating ?? null, difficulty);
    // (With bots behind you, their party's battle; alone, Boss alone.)
    const team = seatsOff ? [] : soloTeam(seats);
    onSolo("raid", team.length ? { party: team } : undefined);
  };
  const pickBoss = (id: string) => {
    rememberBossPick(id);
    setBossMenu(null);
    onSolo("raid");
  };
  // (An invite's code can arrive once its lobby is known to be open. A layout effect, as `intent`'s below.)
  useLayoutEffect(() => {
    if (joinCode) setFriends(true);
  }, [joinCode]);
  // What PLAY would start, if it's resting: Squads, 1 v 1 (PAUSE_RANKED1V1), Solo (you and bots), or 50 v 50 online.
  const resting = !mode ? null : mode === "squads" ? rest("squads") : mode === "1v1" ? rest("ranked1v1") : type === "solo" ? rest("solo") : mode === "crowd" ? rest("crowd") : null;
  const soloResting = rest("solo");
  // Ranked's leave rules (L1): a lockout greys 1 v 1's PLAY until it's over (the line above PLAY counts it down; the server
  // refuses the search anyway). Drawn again once, as it ends.
  // (50 v 50 online and Squads: each mode's own marks lock it alone, Dec 5; 50 v 50 with bots never.)
  const leaveMode: "1v1" | RankMode | null = onlineLocked ? null : mode === "1v1" ? "1v1" : mode === "squads" ? "squads" : mode === "crowd" && (type !== "solo" || partyPicked) ? "crowd" : null;
  const lockUntil = leaveMode ? rankedLockedUntil(leaveMode === "1v1" ? yourLeaves() : yourModeLeaves(leaveMode), Date.now()) : null;
  const [, lockEnded] = useState(0);
  useEffect(() => {
    if (!lockUntil) return;
    const t = setTimeout(() => lockEnded((n) => n + 1), Math.max(0, lockUntil - Date.now()) + 50);
    return () => clearTimeout(t);
  }, [lockUntil]);
  // (A guest: PLAY greyed for every mode, its tap the sign-up prompt.)
  const guestLocked = !!mode && soloOnly;
  // (Ranked 1 v 1 without a confirmed email, Dec 24: greyed the same way; its tap, and the line's, open the card that confirms one.)
  const emailLocked = mode === "1v1" && !guestLocked && needsEmailForRanked();
  const play = () => {
    if (!mode || resting || lockUntil) return;
    if (guestLocked) return onSignIn();
    if (emailLocked) return askForEmailCode("");
    if (mode === "squads") return party ? onParty() : onSquads();
    if (mode === "1v1") return onRanked1v1();
    // (Party: your party's queue screen, idle until its leader's Find match.)
    if (partyPicked) return onCrowdParty?.();
    // (Bots: the Bot level box first; its OK starts the game.)
    if (type === "solo") return setBotBox(true);
    if (mode === "crowd") onPlay("crowd", type);
  };
  const fill = live?.fillSeconds ?? 60;
  const wait = mode === "crowd" ? live?.waits.crowd : null;
  const bots = (mode === "classic" ? S.lobbySize : CROWD_SIZE) - 1;
  // The line above PLAY: what PLAY does, for this pick and way of being matched. Always one line, never empty (Eric, Nov 9: "let's make
  // that line always say something"; each fits 320 px: e2e/home-ranked.spec.ts).
  // (Searching while you browse: the search's own mode, whatever is picked here. A friend whose party's leader pressed PLAY has picked none.)
  const lineMode = search?.mode ?? mode;
  const hint = !lineMode ? (
    // (Nothing picked yet.)
    t("home.tapMode")
  ) : resting ? (
    resting
  ) : guestLocked ? (
    // (A guest, Dec 14: the line opens the sign-up prompt, as PLAY does.)
    <button type="button" class="fd-link" onClick={onSignIn}>
      {t("signin.guestMode")}
    </button>
  ) : emailLocked && lineMode === "1v1" ? (
    <button type="button" class="fd-link" onClick={() => askForEmailCode("")}>
      {t("home.rankedEmail")}
    </button>
  ) : lineMode === "squads" ? (
    <LeavesLine mode="squads" otherwise={search?.party ? t("home.squadsPartyHint", { s: fill }) : party ? t("home.queueWith", { n: SQUADS.partyMax - 1 }) : t("home.squadsHint", { s: fill })} />
  ) : lineMode === "1v1" ? (
    // (Your rank: in the panel. A lockout or the delayed queue says so here instead, L1.)
    <LeavesLine otherwise={t("home.duelHint")} />
  ) : lineMode === "classic" && type !== "solo" ? (
    t("home.classicHint")
  ) : type === "solo" && !partyPicked ? (
    t("home.botsHint", { n: bots })
  ) : (
    <LeavesLine
      mode="crowd"
      otherwise={
        partyPicked
          ? t("home.queueWith", { n: CROWD_PARTY_MAX - 1 })
          : type === "botsoff"
            ? t("home.peopleHint", { n: CROWD_SIZE })
            : wait
              ? t("home.waitHint", { s: wait })
              : t("home.fillHint", { s: fill })
      }
    />
  );
  const look = profile?.locker?.look;
  const name = profile?.user.name ?? t("common.player");
  const queueing = queue !== undefined && queue !== null;
  // (One note at a time, and each once: here or on the Boss raid screen, never in the queue.)
  const oneNotice = useSeenOnce(queueing ? [] : notices.map((n) => n.id), queueing ? "queue" : raid ? "raid" : "home");
  const notice = notices.find((n) => n.id === oneNotice.up);
  // Searching while you browse (Eric, Nov 10: "the exact container ... that would be lit up, but everything else below it would be
  // gray"): home's rows show it, so the bar on other pages stands aside here.
  const searching = !!search && !queueing && !raid;
  useLayoutEffect(() => {
    if (!searching) return;
    setSearchOnHome(true);
    return () => setSearchOnHome(false);
  }, [searching]);
  const off = searching ? " fd-off" : "";
  // A screen that replaces home (a phone's queue, the Boss raid screen, and home again) starts at its top, wherever home
  // was scrolled to (its card and PLAY sit low on a small phone). Before its first paint.
  const view = raid ? "raid" : queueing && !side ? "queue" : "home";
  const firstView = useRef(true);
  useLayoutEffect(() => {
    if (firstView.current) firstView.current = false;
    else scrollTo(0, 0);
  }, [view]);
  // Your icon opens the icon picker (your profile's Edit sheet, straight to the icon). Your name opens your
  // public profile, the page others see (Eric, Nov 7); your rank, the ranks (Dec 30). A guest with no profile loaded yet gets your own page instead.
  const onIcon = () => openProfile({ you: true, name, section: "icon" });
  const onName = () => (profile ? openProfile({ uid: profile.user.id, name, you: true, public: true }) : openProfile({ you: true, name }));
  // The daily quests (Nov 9, phase 3; quests.ts, the server's server/quests.ts): the Quests entry for everyone (greyed, "Sign in for
  // quests", where a guest can't have them: nothing hidden), the overlay opened on the XP day's first visit (signed in) and from it.
  const questsOn = questsForYou();
  // (Each mount of home is a visit: at most one pop-up opens by itself in it, first-games.ts.)
  useState(startHomeVisit);
  // (No tutorial or pop-up under "Confirm your email" or the password's card, over home after a sign-up or a sign-in: one at a time, Dec 24.)
  const { confirming, passwording } = useAccount();
  // (The Item Forger's crate, opened right here, Dec 30: the item first, then the blacksmith's window in the town shop.)
  const [forgeCrate, setForgeCrate] = useState(false);
  const carded = !!confirming || !!passwording || forgeCrate;
  // (The walkthrough is open: home's pop-ups that open by themselves wait until it closes (the Welcome Crate's notice, review of #1012,
  // S4; Daily Quests and the Weekly Cup, Eric, Dec 8: "it just should take priority"). Known from the first draw, so none opens first.)
  // (A new account has the tutorials' list as the walkthrough closes (Eric, Jan 1, tutorial/take-in.ts), and home's pop-ups wait for that too:
  // docs/areas/tutorial.md. Not over something you've opened here, nor while you're busy elsewhere (tutorial/open.ts): it waits, and nothing
  // here waits for it.)
  const [touring, setTourUp] = useState(walkthroughDue);
  const taking = useTakeIn(TUTORIAL.parts[0], !touring);
  const listed = useTutorialsListed();
  const tourUp = !!useTutorialOpen() || listed || touring || taking || carded;
  // (Never opening by itself over the queue or another notice: it waits for the next home visit. Review of #575, m3. Nor over the
  // walkthrough: it opens, if still due, once that closes.)
  const quests = useQuests(questsOn === true, queueing, false, tourUp);
  // (What a tutorial doesn't open over, nothing here does by itself: an invite, a party's sheet, a window you opened. It waits; Dec 26.)
  const inHand = useTutorialsHeld() || friends;
  // The Item Forger's "Quest complete!" (Dec 17, scoresheets part 4; ItemForger.tsx), once the server says it's due: after the quests card
  // closes in this visit (the card shows the quest finishing first), or by itself as the visit's one pop-up once the card has decided not
  // to open. Never over the walkthrough, the queue or the card.
  const [questsClosed, setQuestsClosed] = useState(false);
  const closeQuests = useCallback(() => {
    quests.close();
    setQuestsClosed(true);
  }, [quests.close]);
  const forgerClear = !tourUp && !inHand && !queueing && !quests.open;
  const forgerDue = profile?.locker?.scoresheets?.crate?.notice === true && forgerClear && !forgeCrate && quests.settled && !otherNoticeUp() && (questsClosed || popupFree("forger"));
  const forger = useSeenOnce(forgerDue ? ["forger"] : [], forgerClear, () => void forgerNoticeSeen());
  const forgerUp = forgerClear && !forgeCrate && forger.up !== null;
  // (Opened, the crate takes its pop-up with it; an opening that failed goes back to it.)
  const closeForgeCrate = () => {
    setForgeCrate(false);
    if (account().profile?.locker?.scoresheets?.crate?.status !== "ready") forger.close();
  };
  const toSmith = () => {
    goToRoom("shop", "aside");
    onChessTown();
  };
  useLayoutEffect(() => {
    if (forgerUp && !questsClosed) takePopup("forger");
  }, [forgerUp]);
  // What you earned in a 50 v 50 you were cut from and left, once it has ended (Dec 26, cut-reward.ts): one of home's pop-ups too.
  const cut = useCutReward(!tourUp && !inHand && !queueing && !quests.open && !otherNoticeUp() && popupVisitFree("cut"));
  // The Weekly Cup (Eric, Dec 3; docs/areas/events.md): the list the Events card and its pop-up read, and the pop-up, open by itself once a
  // week at most (events.ts popDue; Eric, Dec 17), never for an event you've already seen it for, by itself or a tap, and never over the
  // walkthrough, a search or another notice. `?events=open` opens it (a test switch and a link).
  const events = useEvents();
  const [eventsOpen, setEventsOpen] = useState(() => {
    // (The link opens it once, so it goes as it's read, before the pop-up's own step: back on home, or a reload, doesn't open it again.)
    const q = location.search;
    const rest = q.replace(/([?&])events=open(&|$)/, (_, before, after) => (after ? before : ""));
    if (rest === q) return false;
    history.replaceState(history.state, "", location.pathname + rest + location.hash);
    return true;
  });
  const inTheWay = queueing || !!raid || friends || party || !!bossMenu || botBox || chatSheet || quests.open || eventsOpen || !!cut.reward;
  useHoldTutorials(carded || inTheWay);
  // (Home's one pop-up a visit, after a first finished game: first-games.ts, Dec 3. A tap on the Events card always opens it.)
  const due = popDue(events);
  const finished = hasFinishedGame();
  useEffect(() => {
    if (!due || eventsOpen || tourUp || queueing || tutorialsHeld() || notice || !popupFree("cup") || testParams().has("noevents")) return;
    takePopup("cup");
    markPopSeen(due, true);
    setEventsOpen(true);
  }, [due, tourUp, queueing, inHand, !!notice, finished]);
  // What the side menu or /bosses asked home to open: opened once, then forgotten (onIntentUsed). (A layout effect: the window is there from
  // home's first draw, and an effect runs after the paint, so a close before it was undone: the window opened again. Dec 30.)
  useLayoutEffect(() => {
    if (!intent) return;
    if (intent.kind === "boss" && !rest("solo")) setBossMenu("pick");
    if (intent.kind === "friends") setFriends(true);
    // (A computer's entry is Daily Quests in its side menu (Eric, Nov 10: FrontMenu.tsx); a phone's is in the top bar.)
    if (intent.kind === "quests") quests.show();
    onIntentUsed?.();
  }, [intent?.n]);
  const computer = useMedia("(min-width: 1024px)");
  const questsLabel = t(questsOn === false ? "menu.questsSignIn" : "home.quests");
  // The day streak (Dec 4; StreakTrack.tsx): in the Quests pop-up, and its flame and day count on the Quests entry.
  const streak = yourStreak(profile?.streak);
  // (A long name in smaller text, never cut: on the small card beside the queue it was "Gwendolyn Moo…", Dec 24.)
  const heroCard = useRef<HTMLElement>(null);
  // (The mode whose rank your card shows; null: 1 v 1's.)
  const rankMode = (mode === "crowd" || mode === "squads") && yourModeRank(mode) ? mode : null;
  const rankLine = homeModeRankLine(rankMode);
  useFitLines(heroCard, `${name} ${queueing} ${side}`);
  const hero = (
    <section class="fd-hero" ref={heroCard} aria-label={t("common.you")}>
      {/* (A phone sizes your pawn to the room the card has. Home shows your tag above the pawn's head, centered (styles.css, `order`); the
          pawn comes first here, as the queue's small card has it beside the pawn.) */}
      <div class="fd-hero-in">
      {/* (Your pawn opens your inventory (Eric, Nov 6); your icon opens the icon picker, your name your public profile (Nov 7) and your rank the ranks (Dec 30).) */}
      <DressedPawn look={look} size="hero" shadow ride own onTap={onInventory} tapLabel={t("home.openInventory")} />
      {/* (Your icon to the left of your name and rating, as beside your name in chat; its height is the two lines'.) Only the
          icon, the name, the rank and View profile are taps; the rest of the card does nothing. */}
      <div class="fd-hero-id">
        <span class="fd-hero-icon">
          <button type="button" class="fd-hero-iconbtn" aria-label={t("home.editIcon")} onClick={onIcon}>
            <UserIcon icon={profile?.user.icon ?? DEFAULT_ICON} />
          </button>
          {/* (Your level, Nov 9: a ring round the icon and "LVL 7" above it, from your XP, wherever you can earn XP: signed in, or
              anyone where sign-in isn't set up.) */}
          {profile && account().config && !mustSignInToPlayOnline() && <LevelRing xp={profile.xp ?? 0} />}
        </span>
        <div class="fd-hero-text">
          <button type="button" class="fd-hero-namebtn" aria-label={t("home.viewYourProfile")} onClick={onName}>
            <span class={name.length > 10 ? "fd-hero-name long" : "fd-hero-name"} data-fit={queueing || undefined}>{name}</span>
          </button>
          {/* (A tap opens the ranks, yours marked: Eric, Dec 30.) */}
          <RankTap rank={rankLine && rankLine !== "unranked" ? rankLine : rankView(null)} mode={rankMode} shown={rankLine === "unranked" ? t("home.unranked") : undefined} class="fd-hero-rankbtn">
            <span class="fd-hero-sub">
              {/* (The picked mode's rank, R2, Dec 5: 50 v 50's or Squads' own with its name first; 1 v 1's otherwise, as ever.) */}
              {rankMode && <span class="fd-rank-mode">
                  {modeRankName(rankMode)}
                  <span class="fd-rank-sep"> · </span>
                </span>}
              <RankLine line={rankLine} />
            </span>
          </RankTap>
          {/* (Under your rank, lined up with it: Eric, Dec 24. A light sweep crosses its words.) */}
          <button type="button" class="fd-hero-profile" data-tour="profile" onClick={onProfile}>
            <span class="fd-hero-profile-text"><Fit k="home.viewProfile" /></span>
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M9 6l6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>
      </div>
      {/* (A guest's way in, always in sight: Eric, Jan 1. In the corner a player's tutorials have.) */}
      {account().profile && onlineLocked ? (
        <button type="button" class="tl-home" data-testid="home-signin" onClick={() => goSignUp(false)}>
          <Fit k="common.signIn" />
        </button>
      ) : (
        <TutorialsLink />
      )}
    </section>
  );
  const closeFriends = () => {
    setFriends(false);
    if (joinCode) onInviteClosed?.();
  };
  // The sheets and menus either view can open (and chat moderation's notice).
  const overlays = (
    <>
      {/* (Its step here, not in the sheet: the town draws the same sheet in a layer, which has its own.) */}
      {friends && <BackStep onClose={closeFriends} />}
      {friends && (
        <FriendsSheet
          mode={lobbyMode}
          code={joinCode}
          loading={loading}
          onlineLocked={onlineLocked}
          resting={rest(lobbyMode)}
          onCreate={() => {
            // (A raid: the Boss raid screen's pick, or a random boss. Maia's files fetched ahead where this device may
            // run the boss's brain: you're its host.)
            if (lobbyMode === "raid" && maiaAllowed()) prefetchMaia();
            if (lobbyMode === "raid") return onCreateLobby(lobbyMode);
            makeAndCopy(lobbyMode, onCreateLobby);
          }}
          onJoin={onJoinLobby}
          onSignIn={onSignIn}
          onFriends={() => {
            setFriends(false);
            onFriends();
          }}
          onClose={closeFriends}
        />
      )}
      {botBox && (
        <BotLevelBox
          rating={profile?.rating ?? null}
          onClose={() => setBotBox(false)}
          onStart={(botLevel) => {
            setBotBox(false);
            if (mode && mode !== "squads" && mode !== "1v1") onSolo(mode, { fill: true, botLevel });
          }}
        />
      )}
      {bossMenu && (
        <BossMenu only={bossMenu === "solo" ? pick : undefined} value={bossMenu === "solo" ? pick : chosenBoss(adminTools())} rating={profile?.rating ?? null} difficulty={difficulty} onDifficulty={pickDifficulty} onPick={pickBoss} onClose={() => setBossMenu(null)} />
      )}
      {/* (Your account's one-time notices, each until you close it; under the walkthrough or a card they wait for it to close, as every pop-up here: Dec 9.) */}
      {!tourUp && !friends && !cut.reward && (
        <>
          {/* (A moderator's warning or chat ban, once: chat moderation's.) */}
          <ChatNotice />
          {/* (Rank Protection's points back, once: ChatNotice.tsx.) */}
          <PointsBackNotice />
          {/* (A chargeback's one-time message, payments PR 9: Coins.tsx.) */}
          <ChargebackNotice />
        </>
      )}
      {/* (The Welcome Crate earned, Nov 6: its one-time notice; WelcomeNotice.tsx.) */}
      <WelcomeNotice held={tourUp || inHand} onShop={onShop} />
      {/* (The Item Forger done, Dec 17: its one-time pop-up; scoresheets/ItemForger.tsx.) */}
      {forgerUp && <ItemForgerDone one={forger} onOpen={() => setForgeCrate(true)} onGo={toSmith} />}
      {forgeCrate && <ForgeCrateOpening onClose={closeForgeCrate} toSmith={toSmith} />}
      {cut.reward && <CutRewardCard reward={cut.reward} onClose={cut.close} />}
      {/* (Each with its own step in the history, as a page layer's: the phone's back gesture closes it, Dec 3.) */}
      {chatSheet && !computer && (
        <>
          <ChatSheet onSignIn={onSignIn} onClose={() => setChatSheet(false)} />
          <BackStep onClose={() => setChatSheet(false)} />
        </>
      )}
      {quests.open && quests.answer && !queueing && <BackStep onClose={closeQuests} />}
      {quests.open && quests.answer && !queueing && (
        <QuestsOverlay
          quests={quests.answer.quests}
          dailyResetIn={questCountdowns(quests.answer, quests.receivedAt).daily}
          weeklyResetIn={questCountdowns(quests.answer, quests.receivedAt).weekly}
          paused={!!quests.answer.paused}
          from={quests.from}
          onReroll={quests.reroll}
          onClose={closeQuests}
          streak={streak}
        />
      )}
    </>
  );
  if (queueing)
    return (
      <div class="fd-home queueing">
        <div class="fd-home-main">
          {/* (A computer's: your pawn, smaller, and the lobby's chat under it. A phone shows only the queue.) */}
          {side && (
            <div class="fd-wait-side">
              {hero}
              {chat && <div class="fd-wait-chat">{chat}</div>}
            </div>
          )}
          {queue}
        </div>
      </div>
    );
  // (Where the invite used to be: friends play together in the Battle Tower now, so solo stays on this device. Eric, Dec 17.)
  const pickLine = () => (unlockPicked ? (guestBossLocked(pick) ? t("signin.guestBoss") : unlockLine(pick)) : t("home.towerFriends"));
  if (raid) {
    // The Boss raid screen (?mode=raid, the test link): every way to play a raid, each through its flow from before (Eric,
    // Oct 16: "from there you can pick if you want to solo against bosses or play with bots or queue with other players").
    // Solo Boss Mode (Eric, Oct 26) is the same screen without the raid choices: the tiles, the stage, Boss alone. Raids
    // move to Chess Town's Colosseum, so they're left off this form (`full` tells the two apart).
    const raidResting = full ? rest("raid") : null;
    const online = (sub: string) => (onlineLocked ? t("signin.guestMode") : sub);
    // (The Hidden Boss picked: every way to play locked.)
    const locked = hiddenPicked || unlockPicked;
    return (
      <div class="fd-page rd-page">
        <header class="fd-page-head">
          <BackButton onClick={() => onRaid(false)} />
          <h1>{t("home.bossBattle")}</h1>
          <span class="fd-head-spacer" />
        </header>
        {/* (Why you're here: a match that closed while this screen was where you'd come back to, as on home.) */}
        {notice && <Notice notice={notice} one={oneNotice} />}
        {/* The character select (Eric, Oct 16): the tiles, the stage; the ways to play under it. */}
        <BossSelect value={pick} difficulty={difficulty} name={name} look={look} onPick={pickTile} onDifficulty={pickDifficulty} seats={full ? undefined : seats} onSeat={full ? undefined : onSeat} seatsOff={seatsOff} fit={!full} />
        <div class="rd-options">
          {/* (The public queues share their lobby: always a random boss.) */}
          {full && (
            <RaidOption
              label={t("home.joinBoss")}
              sub={online(t("home.joinBossSub", { n: RAID_SIZE, s: fill }))}
              disabled={loading || !!raidResting}
              locked={locked}
              onClick={() => (onlineLocked ? onSignIn() : onPlay("raid", "default"))}
            />
          )}
          {full && (
            <RaidOption
              label={t("home.peopleOnly")}
              sub={online(t("home.peopleOnlySub", { n: RAID_SIZE, min: MATCHMAKING.raidBotsOffMinPlayers, s: fill }))}
              disabled={loading || !!raidResting}
              locked={locked}
              onClick={() => (onlineLocked ? onSignIn() : onPlay("raid", "botsoff"))}
            />
          )}
          {full && <RaidOption label={t("home.playBots")} sub={online(t("home.playBotsSub", { n: RAID_SIZE - 1 }))} disabled={loading || !!soloResting} locked={locked} onClick={() => (onlineLocked ? onSignIn() : onSolo("raid", { fill: true }))} />}
          {full ? (
            <RaidOption label={t("home.bossAlone")} sub={t(pick === RANDOM ? "home.aloneRandom" : "home.aloneBoss")} disabled={loading || !!soloResting} locked={locked} onClick={bossAlone} />
          ) : (
            // (Boss Battle's START: straight into the battle with the picked boss at the screen's difficulty; the old Boss alone menu is skipped.
            // With bots behind you, START is their party's battle; the line under it says where friends play.)
            <>
              <button type="button" class="bs-start" disabled={loading || !!soloResting || locked} onClick={start}>
                <SwordsIcon />
                {t("home.start")}
              </button>
              <p class="bs-line" role="status" data-en={lang() === "en" ? undefined : asEnglish(pickLine)}>
                <span>{pickLine()}</span>
              </p>
            </>
          )}
          {full && <RaidOption label={t("home.playWithFriends")} sub={online(t("home.friendsBossSub"))} locked={locked} onClick={() => (onlineLocked ? onSignIn() : setFriends(true))} />}
        </div>
        {full && <p class="fd-sub rd-about">{t("home.bossAbout", { n: RAID_SIZE })}</p>}
        {raidResting && <p class="fd-rest">{raidResting}</p>}
        {soloResting && soloResting !== raidResting && <p class="fd-rest">{soloResting}</p>}
        {loading && <p class="fd-hint">{t("home.loadingEngine")}</p>}
        {error && <p class="fd-error">{error}</p>}
        {overlays}
      </div>
    );
  }
  // The RANKED row: the three ranked modes, one picked (Eric, Oct 16).
  const ranked = (
    <div class={`fd-ranked${searching ? " fd-searching" : ""}`}>
      <h2 class={`fd-label${off}`} id="fd-ranked-label">
        {t("home.ranked")}
      </h2>
      {/* (The season ladder's way in (Eric, Nov 25; the mockup's option A): at the end of the label's line, out of the flow, so nothing
          moves. Lit while a search goes on: the ladder is a page to browse, as any.) */}
      <button type="button" class={`fd-ladder-a${onlineLocked ? " guest-locked" : ""}`} data-testid="home-ladder" onClick={() => (onlineLocked ? onSignIn() : onLadder())}>
        {t("home.ladder")}
        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>
      {searching ? (
        // (Searching: the same box, the same size, the search in it.)
        <SearchRow search={search!} />
      ) : (
        <div class="fd-modes" role="radiogroup" aria-labelledby="fd-ranked-label">
          {MODES.map((m) => (
            <button type="button" role="radio" key={m.id} data-tour={`mode-${m.id}`} aria-checked={mode === m.id} class={mode === m.id ? "on" : ""} onClick={() => pickMode(m.id)}>
              {t(m.label)}
              <br />
              <span>{m.sub()}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
  // The panel under the row (Eric, Oct 18: "it should never change size, and it should be dedicated to whatever text we
  // need there to explain what that is, or if there needs to be options for it"): one box, the same size for every
  // mode, holding the pick's options or words. 50 v 50: Matchmaking (Default, Bots off, Solo). 1 v 1 (always
  // people, one tap to queue): your rank in it and what it is. Squads: Solo queue or Party. Nothing in it changes the
  // page's layout. Always there (Eric, Oct 25: "the menu buttons should never be like invisible"):
  // with no mode picked it shows 50 v 50's options greyed, none selected and none tappable; the first pick wakes them.
  const rank1v1 = mode === "1v1" ? ranked1v1Rank() : null;
  const panel = searching ? (
    // (Searching: the same box, its three actions: Cancel, Lobby, Start with bots.)
    <div class="fd-mode-panel fd-searching">
      <SearchActions search={search!} />
    </div>
  ) : (
    <div class={`fd-mode-panel${mode ? "" : " idle"}`}>
      {mode === "squads" ? (
        <div class="fd-modes fd-types fd-squad-pick fd-three" role="radiogroup" aria-label={t("common.squads")}>
          {(
            [
              { id: false, label: "home.soloQueue" },
              { id: true, label: "home.party" },
            ] as const
          ).map((c) => (
            <button
              type="button"
              role="radio"
              key={c.label}
              aria-checked={party === c.id}
              class={party === c.id ? "on" : ""}
              onClick={() => {
                setParty(c.id);
                // (Party opens its sheet at once, as its button did: make one or join by code.)
                if (c.id) onParty();
              }}
            >
              {t(c.label)}
            </button>
          ))}
          {/* (Squads with bots (Eric, Nov 9: "play a squad game with 31 bots"): shown greyed until its server part lands: nothing hidden.) */}
          <button type="button" role="radio" aria-checked={false} aria-disabled class="off" title={t("common.comingSoon")}>
            {t("home.bots")}
            <br />
            <span>{t("common.soon")}</span>
          </button>
        </div>
      ) : mode === "1v1" ? (
        <div class="fd-panel-words fd-rank-words">
          {/* (Your rank as the end page's row shows it (Eric, Dec 13, mockup B): the emblem on the left, the division and its bar in the rank's
              color beside it. Its boxes are there before the profile loads, so nothing moves when it does.) */}
          <RankBarRow rank={rank1v1} />
        </div>
      ) : (
        <div class="fd-modes fd-types fd-three" role="radiogroup" aria-label={t("home.matchmaking")}>
          {types.map((type) => {
            const off = typeLocked(type.id);
            const idle = !mode;
            return (
              <button
                type="button"
                role="radio"
                key={type.id}
                aria-checked={!idle && option === type.id}
                // (A guest's locked option opens the sign-up prompt: greyed, but a tap that does something, so not aria-disabled.)
                aria-disabled={idle || undefined}
                class={`${option === type.id && !idle ? "on" : ""}${off ? " off" : ""}`}
                title={off ? t("signin.guestMode") : undefined}
                onClick={() => pickType(type.id)}
              >
                {t(type.label)}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
  // The line above PLAY (what PLAY does, for this pick) and PLAY (and an error, if any). Eric, Oct 28: the line moved from under
  // PLAY to just above it. It has one place and one height whatever is picked (styles.css, `fd-hint`).
  const go = (
    <div class={`fd-go${off}`} inert={searching}>
      <div class="fd-hint" aria-live="polite">
        <span>{loading ? t("home.loadingEngine") : hint}</span>
      </div>
      {/* (Dimmed until a mode is picked: Eric, Oct 18.) */}
      <button
        type="button"
        class={`fd-play${guestLocked || emailLocked ? " guest-locked" : ""}`}
        data-tour="play"
        disabled={searching || !mode || loading || !!resting || !!lockUntil || (mode === "classic" && type !== "solo")}
        onClick={play}
      >
        {t("home.play")}
      </button>
      {error && <p class="fd-error">{error}</p>}
    </div>
  );
  // Chess Town's button (Eric, Oct 31 and Nov 1; it was the Boss Arena card, Oct 26): PLAY's size, under it, the town square (/town)
  // as a little scene: one of two pictures, picked at random as the page loads, playing its idle, "Chess Town" over it, under the sky
  // of the device's time of day (day, dusk or night; picked as the page loads too, home-art/town.ts). Its own class, not PLAY's
  // (`fd-town`; styles.css gives both the same size at every width).
  const chessTownButton = (
    <button
      type="button"
      class={`fd-town${off}${onlineLocked ? " guest-locked" : ""}`}
      inert={searching}
      data-tour="chess-town"
      title={onlineLocked ? t("signin.guestTown") : undefined}
      onClick={onChessTown}
      data-picture={TOWN_PICTURE.id}
      data-sky={TOWN_SKY}
      data-snow={TOWN_SNOW ? "on" : undefined}
    >
      <Scene ch={TOWN_SCENE} dropBottom={TOWN_PICTURE.dropBottom} groundRow={TOWN_PICTURE.groundRow} class="fd-town-scene" />
      <span class="fd-town-label">{t("home.chessTown")}</span>
    </button>
  );
  // Boss Battle's card (Eric, Oct 26 as Solo Boss Mode): the rotating boss faces (from the old Boss Arena card; Nov 1), its tap the
  // solo screen (Boss alone's form of the Boss raid screen). A half card, side by side with Auto chess under Other modes
  // (`rd-pair`, styles.css).
  const soloCard = (
    <button type="button" class="rd-card rd-half" data-tour="boss-battle" onClick={() => onRaid(true)}>
      <span class="rd-face" aria-hidden="true">
        <BossCardFace everyMs={cardEveryMs()} fadeMs={FRONT_DOOR.bossCardFadeMs} />
      </span>
      <span class="rd-card-text">
        <strong><Fit k="home.bossBattle" /></strong>
      </span>
    </button>
  );
  // Auto chess's card (Eric, Oct 24: "build an army, watch it fight"): its picture the army drawn for it (Nov 1; it was the board's
  // white knight), its tap the screen /autochess opens.
  const autoCard = (
    <button type="button" class={`rd-card rd-half fd-auto-card${onlineLocked ? " guest-locked" : ""}`} onClick={() => (onlineLocked ? onSignIn() : onAutoChess())}>
      <span class="rd-face" aria-hidden="true">
        <Pic ch={ARENA_AUTO_CARD} scale={1} />
      </span>
      <span class="rd-card-text">
        <strong><Fit k="home.autoChess" /></strong>
      </span>
    </button>
  );
  // The Weekly Cup's card (Eric, Dec 3: "scrunch boss and auto chess and put a reserved button to the far right, in this case will be
  // Events"): its chip the countdown to the next event (or LIVE), its tap the pop-up. Tappable while you search (it's browsing).
  // (Seen once you've opened it, a tap included: it never opens by itself for that event after, and the card's green dot goes. Dec 17.)
  const unseen = unseenEvent(events);
  useEffect(() => {
    if (eventsOpen && unseen) markPopSeen(unseen, false);
  }, [eventsOpen, unseen]);
  const eventsCard = (
    <button type="button" class={`rd-card rd-half fd-events-card${onlineLocked ? " guest-locked" : ""}`} data-tour="events" aria-label={chipLabel(events)} onClick={() => (onlineLocked ? onSignIn() : setEventsOpen(true))}>
      <EventsChip list={events} />
      <span class="rd-card-text">
        <strong><Fit k="home.events" /></strong>
      </span>
      {/* (A green dot on the card's corner while this week's event is new to you (Dec 17, as the Quests button's), over it: nothing moves.) */}
      {unseen && !eventsOpen && !onlineLocked && <span class="fd-dot ev-new-dot" data-testid="events-dot" aria-hidden="true" />}
    </button>
  );
  return (
    <div class="fd-home">
      {/*
       * (A phone's top bar (Eric, Oct 18): the logo, your pawn (your profile), the shop, Friends (play with friends: a
       * code to share, or join one; and your friends list) and a gear for Settings (Eric, Oct 17: one tap, not two
       * through Profile). No coins: the shop and your profile show them. A computer has the logo, the shop, Play with
       * friends and Settings in its side menu, your pawn top right, and friends in its live panel.)
       */}
      {/* (Never over a pop-up already up, one you tapped open, nor over an invite: it shows once that closes.) */}
      <Walkthrough onOpenChange={setTourUp} held={quests.open || eventsOpen || inHand} />
      <header class="fd-top">
        {/* (A phone's "Chess first ⓘ" under the wordmark, Eric, Dec 1: in the bar's left column, so the bar keeps its height. A computer's is
            under the side menu's logo.) */}
        {!computer && onChessFirst ? (
          <div class="fd-brand">
            <Logo />
            <ChessFirst onClick={onChessFirst} />
          </div>
        ) : (
          <Logo />
        )}
        <div class="fd-top-end">
          {!computer && (
            // (Eric, Nov 11: a phone's top bar has the chat where the pawn was, the same square; a computer has neither (its side menu has Profile and the chat).)
            <button type="button" class={`fd-icon-btn fd-top-chat${onlineLocked ? " guest-locked" : ""}`} aria-label={t("home.chat")} onClick={() => (onlineLocked ? onSignIn() : setChatSheet(true))}>
              <ChatIcon />
            </button>
          )}
          {!computer && (
            // (The Quests entry (Nov 9): one more square button in a phone's top bar, the quests icon, as the shop's; greyed until quests
            // are yours.)
            <button type="button" class={`fd-icon-btn fd-top-quests${onlineLocked ? " guest-locked" : ""}`} aria-label={t("home.quests")} title={questsLabel} disabled={questsOn !== true && !onlineLocked} onClick={() => (onlineLocked ? onSignIn() : quests.show())}>
              <QuestsBarIcon />
              <StreakBadge streak={streak} />
              <QuestsDot />
            </button>
          )}
          <button
            type="button"
            class={`fd-icon-btn fd-top-shop${onlineLocked ? " guest-locked" : ""}`}
            data-tour="shop"
            aria-label={t("menu.shop")}
            title={onlineLocked ? t("signin.guestShop") : undefined}
            onClick={() => onShop()}
          >
            <ShopIcon />
          </button>
          <button
            type="button"
            class={`fd-icon-btn fd-top-friends${onlineLocked ? " guest-locked" : ""}`} data-tour="play-with-friends"
            aria-label={friendsNews ? t("home.friendsNew", { n: friendsNews }) : t("home.friends")}
            onClick={() => (onlineLocked ? onSignIn() : onFriends())}
          >
            <FriendsIcon />
            {friendsNews > 0 && (
              <span class="fd-news" aria-hidden="true">
                {friendsNews}
              </span>
            )}
          </button>
          <button type="button" class="fd-icon-btn fd-top-gear" data-tour="settings" aria-label={t("menu.settings")} onClick={onSettings}>
            <GearIcon />
          </button>
        </div>
      </header>
      <LiveLine live={live} />
      {notice && <Notice notice={notice} one={oneNotice} />}
      <div class="fd-home-main">
        {hero}
        <div class="fd-play-col">
          {/*
           * The same order on a phone and a computer: the RANKED row, its panel, PLAY and its line, Chess Town's button (PLAY's size),
           * then the Other modes cards (Boss Battle and Auto chess, side by side) at the bottom (Eric, Oct 19: "chess focused at the heart"; until then the card was on top). A
           * computer has the live window above (from 1280 px). Every box keeps its size whatever is picked, so nothing
           * moves on a click.
           */}
          {wide && <LiveWindow />}
          {ranked}
          {panel}
          {go}
          {chessTownButton}
          <div class={`rd-pair rd-trio${onRush ? " rd-four" : ""}${off}`} inert={searching}>
            {soloCard}
            {autoCard}
            {onRush && <RushHomeCard onClick={onRush} />}
            {eventsCard}
          </div>
        </div>
      </div>
      {overlays}
      {eventsOpen && (
        <EventsPopup
          list={events}
          onClose={() => setEventsOpen(false)}
          onPage={(id) => {
            setEventsOpen(false);
            onEvent(id);
          }}
          onPast={() => {
            setEventsOpen(false);
            onEventsPast();
          }}
        />
      )}
      {!eventsOpen && !notice && <PrizeNote list={events} />}
    </div>
  );
}

/** Now, every second (a search's time). */
function useSecond(): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

/**
 * Searching (Eric, Nov 10; the approved mockup, notes/assets/search-rows2-*.png): the modes row's own box and size shows the
 * search: a green spinning ring, "Searching · 50 v 50", the queue type and the lobby's count, and the time searched in green
 * on the right.
 */
function SearchRow({ search }: { search: AwaySearch }) {
  const now = useSecond();
  const [words, more] = search.detail(now);
  return (
    <div class="fd-modes fd-search" role="group" aria-label={t("home.searching", { name: search.name })}>
      <span class="fd-search-ring" aria-hidden="true" />
      <span class="fd-search-words">
        <strong class="fd-search-title">{t("home.searchingRow", { name: search.name })}</strong>
        <span class="fd-search-detail">
          {words}
          {more && <span class="fd-search-more">{more}</span>}
        </span>
      </span>
      <span class="fd-search-time">{clockShown(Math.max(0, now - search.since))}</span>
    </div>
  );
}

/**
 * The row under it: the search's three actions (data: search.ts's `slots`), no lines between them, as home's rows are. One
 * that asks first (Cancel, Start with bots) asks in the same three slots (Eric: "you hit cancel and then you just hit yes or
 * no"): the question where the first slot was (not a button, so a double tap can't confirm), Yes, No. No, or
 * FRONT_DOOR.searchAskMs without a tap, puts the actions back. Nothing moves or opens.
 */
function SearchActions({ search }: { search: AwaySearch }) {
  const [asking, setAsking] = useState<number | null>(null);
  useEffect(() => {
    if (asking === null) return;
    const t = setTimeout(() => setAsking(null), FRONT_DOOR.searchAskMs);
    return () => clearTimeout(t);
  }, [asking]);
  const slot = asking === null ? null : search.slots[asking]!;
  if (slot?.ask) {
    const a = slot.ask;
    return (
      <div class="fd-modes fd-types fd-three fd-search-acts asking" role="group" aria-label={a.question}>
        <div class="fd-search-ask" role="status">
          {a.question}
          <br />
          <span>{a.note}</span>
        </div>
        <button
          type="button"
          class={`fd-search-yes ${a.red ? "red" : "go"}`}
          onClick={() => {
            setAsking(null);
            slot.run?.();
          }}
        >
          {t("home.yes")}
          <br />
          <span>{a.yes}</span>
        </button>
        <button type="button" class="fd-search-no" onClick={() => setAsking(null)}>
          {t("home.no")}
          <br />
          <span>{t("home.keepSearching")}</span>
        </button>
      </div>
    );
  }
  return (
    <div class="fd-modes fd-types fd-three fd-search-acts" role="group" aria-label={t("home.searchActions", { name: search.name })}>
      {search.slots.map((s, i) => (
        <button
          type="button"
          key={i}
          aria-disabled={!s.run || undefined}
          class={`${s.red ? "red" : ""}${s.run ? "" : " off"}`}
          title={s.run ? undefined : t("common.comingSoon")}
          onClick={() => (!s.run ? undefined : s.ask ? setAsking(i) : s.run())}
        >
          {s.label}
          <br />
          <span>{s.line}</span>
        </button>
      ))}
    </div>
  );
}
