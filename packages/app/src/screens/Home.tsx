import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { WelcomeNotice } from "../components/WelcomeNotice.tsx";
import { ItemForgerDone } from "../scoresheets/ItemForger.tsx";
import { CROWD_PARTY_MAX, BOSS_TIERS, FRONT_DOOR, adminPlayable, bossDef, bossIdFromLink, bossThreat, canPick, isMinion, menuBosses, unlockBosses, CROWD_SETTINGS, DEFAULT_SETTINGS as S, MATCHMAKING, MATCHMAKING_TYPES, PRIOR_RATING, RAID_SETTINGS, SQUADS, pausedLine, type BossDifficultyId, type MatchmakingType, type ModeChoiceId, type Pausable, type RankMode } from "@chessroyale/core";
import { useAccount } from "./Profile.tsx";
import { warmLocker } from "./Crates.tsx";
import { bossAloneElo, chosenDifficulty, rememberDifficulty } from "../boss-difficulty.ts";
import { powersLine } from "../power-words.ts";
import { BossDifficulty } from "../components/BossDifficulty.tsx";
import { isAdmin, maiaAllowed, maiaLikely } from "../boss-brain.ts";
import { prefetchMaia } from "../maia.ts";
import type { ComponentChildren } from "preact";
import { StreakBadge, yourStreak } from "../components/StreakTrack.tsx";
import { BackButton, ChatIcon, ChessFirst, DressedPawn, FdButton, FriendsIcon, GearIcon, LevelRing, LiveLine, Logo, RankLine, ShopIcon } from "../components/FrontDoor.tsx";
import { ChatSheet } from "../components/ChatSheet.tsx";
import { BackStep } from "../components/PageLayer.tsx";
import { useLive } from "../live.ts";
import { BossCardFace, BossSelect, RANDOM, selectBosses } from "../components/BossSelect.tsx";
import { markLabel, strangerUltsNow, unlockLine, unlockTest, unlockedNow, useUnlocks } from "../unlocks.ts";
import { BossInviteSheet } from "../components/BossParty.tsx";
import type { PartyClient } from "../squads.ts";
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
import { QuestsBarIcon, QuestsDot, QuestsOverlay } from "../components/QuestsOverlay.tsx";
import { BotLevelBox } from "../components/BotLevelBox.tsx";
import { otherNoticeUp, questCountdowns, questsForYou, useQuests } from "../quests.ts";
import { account, limitedGuest, mustSignInToPlayOnline } from "../account.ts";
import { GUEST_LINES, guestMayMeet } from "@chessroyale/core";
import { guestTap } from "../signup-prompt.ts";

/** A boss a guest can't play (Dec 2, guest.ts): greyed in the boss menus, START greyed with its line, a tap the sign-up prompt. */
export const guestBossLocked = (id: string): boolean => !!id && limitedGuest() && !guestMayMeet(id);
import { isPaused, useServerStatus } from "../status.ts";
import { ChatNotice, PointsBackNotice } from "../components/ChatNotice.tsx";
import { ChargebackNotice } from "./Coins.tsx";
import { homeModeRankLine, leavesLine, modeLeavesLine, ranked1v1Rank, rankedLockedUntil, yourLeaves, yourModeLeaves, yourModeRank, MODE_RANK_NAME } from "../ranked.ts";
import { RankBarRow } from "../components/RankBar.tsx";
import { SwordsIcon } from "../town/CardIcons.tsx";
import { Pic, Scene } from "../home-art/Pic.tsx";
import { ARENA_AUTO_CARD } from "../home-art/arena-auto-card.ts";
import { EventsChip, EventsPopup, PrizeNote, chipLabel } from "../events/EventsUI.tsx";
import { markPopSeen, popDue, unseenEvent, useEvents } from "../events.ts";
import { TOWN_PICTURE, TOWN_SCENE, TOWN_SKY, TOWN_SNOW } from "../home-art/town.ts";
import { setSearchOnHome, type AwaySearch } from "../search.ts";
import { fetchTownAhead } from "../town/baked-files.ts";
import { clockShown } from "../clock-text.ts";
import { hasFinishedGame, popupFree, startHomeVisit, takePopup } from "../first-games.ts";
import { JoinCode } from "../components/JoinCode.tsx";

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
  const list = menuBosses({ admin: isAdmin(), raid: false });
  const won = unlockBosses(undefined, unlockTest(), isAdmin()).filter((b) => unlockedNow().includes(b.id) && !list.some((m) => m.id === b.id));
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
  // (A dungeon's minion, Dec 18: no menu shows one, so only a test link's ?boss=<its id> on an admin's Boss alone asks for it; that's
  // how the browser checks stand each one beside the board, as its dungeon match does.)
  return v && (canPick(bossDef(v), unlockedNow(), unlockTest(), isAdmin()) || (hidden && (adminPlayable(bossDef(v)) || (v === q && isMinion(bossDef(v)))))) ? v : "";
}

/** A test link's fixed strength (?boss=1600: one of the tiers, a test switch), else 0: the boss plays a step above you. */
export function bossTierFromUrl(): number {
  const n = Number(testParams().get("boss"));
  return BOSS_TIERS.includes(n) ? n : 0;
}

/** A boss's strength against yours, in words and a color. */
function versus(elo: number, you: number): { text: string; tone: "easy" | "even" | "hard" | "brutal" } {
  const d = Math.round((elo - you) / 10) * 10;
  if (Math.abs(d) < 100) return { text: "≈ your level", tone: "even" };
  if (d < 0) return { text: `−${-d} vs you`, tone: "easy" };
  return { text: `+${d} vs you`, tone: d >= 400 ? "brutal" : "hard" };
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
      <div class="boss-menu" role="dialog" aria-modal="true" aria-labelledby="boss-menu-title">
        <div class="boss-menu-head">
          <div>
            <h2 id="boss-menu-title">{only === undefined ? "Choose your boss" : "Boss alone"}</h2>
            <span class="muted small">
              Your rating: {Math.round(you)}
              {rating === null ? " (unrated)" : ""}
            </span>
          </div>
          <button type="button" class="tower-close" aria-label="Close" onClick={onClose}>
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
                <strong>Random boss</strong>
                <span class="br-sub">a different one from last time</span>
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
                aria-label={`${b.name}, ${elo}, ${vs.text}${shut ? `. ${GUEST_LINES.boss}` : ""}`}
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
export const MODES: { id: HomeMode; label: string; sub: string }[] = [
  { id: "crowd", label: `${CROWD_SIZE / 2} v ${CROWD_SIZE / 2}`, sub: "Crowd chess" },
  { id: "1v1", label: "1 v 1", sub: "Classic chess" },
  { id: "squads", label: "Squads", sub: `${SQUADS.squadCount} squads of ${SQUADS.squadSize}` },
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
      resting={isPaused(mode) ? pausedLine(mode) : null}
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
  const label = mode === "raid" ? "Create a Boss Battle" : mode === "classic" ? "Get a Classic friend code" : "Get friend code";
  return (
    <div class="fd-sheet-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div class="fd-sheet" role="dialog" aria-modal="true" aria-labelledby="friends-title">
        <div class="fd-sheet-head">
          <h2 id="friends-title">{initialCode ? (
            <>
              Join lobby <JoinCode code={initialCode} />
            </>
          ) : (
            "Play with friends"
          )}</h2>
          <button type="button" class="fd-icon-btn" aria-label="Close" onClick={onClose}>
            ✕
          </button>
        </div>
        {onlineLocked ? (
          <>
            <p class="fd-sub">Lobbies are online, so they need an account. It takes a few seconds with Google or your email.</p>
            <FdButton primary onClick={onSignIn}>
              Sign in to play online
            </FdButton>
          </>
        ) : (
          <>
            {!initialCode && (
              <>
                <p class="fd-sub">{resting ?? (mode === "raid" ? "Make a lobby and share its code. Empty seats fill with bots when you start." : "Makes a lobby and copies its link: send it to your friends. Empty seats fill with bots when you start.")}</p>
                <FdButton primary disabled={loading || !!resting} onClick={onCreate}>
                  {label}
                </FdButton>
              </>
            )}
            <div class="fd-join">
              <input
                class="fd-code"
                value={code}
                maxLength={5}
                placeholder="CODE"
                aria-label="Lobby code"
                autoFocus={!!initialCode}
                onInput={(e) => setCode(e.currentTarget.value.toUpperCase())}
              />
              <FdButton primary={!!initialCode} disabled={loading || code.trim().length !== 5} onClick={() => onJoin(code.trim())}>
                Join lobby
              </FdButton>
            </div>
          </>
        )}
        {/* (Your friends list: requests, who's online, inviting one. Not for guests who can't have friends.) */}
        {!initialCode && status !== "off" && status !== "signIn" && (
          <button type="button" class="fd-row-link fd-sheet-friends" onClick={onFriends}>
            Your friends <FriendsBadge n={news} /> ›
          </button>
        )}
        {/* (Practicing against bots is Solo now, on the home screen.) */}
      </div>
    </div>
  );
}

/**
 * 50 v 50's options (Eric, Nov 9: "solo queue, party, and then … bots"), left to right, each a title and a short sub line as Squads'
 * (what each does in full is the line above PLAY). Solo queue is the public queue (it was Default), Bots a game in your browser at
 * the level you pick (it was Solo). Party (Eric, Nov 9 and 16: you and up to CROWD_PARTY_MAX - 1 friends queue together into the
 * public matchmaking, on one team; PLAY opens your party's queue screen). Bots off is gone from home. docs/decisions/2026-11-09-home-modes-options.md,
 * 2026-11-16-crowd-party.md.
 */
const types: { id: "default" | "party" | "solo"; label: string; sub: string }[] = [
  { id: "default", label: "Solo queue", sub: "join a lobby" },
  { id: "party", label: "Party", sub: `up to ${CROWD_PARTY_MAX - 1} friends` },
  { id: "solo", label: "Bots", sub: `${CROWD_SIZE - 1} bots, now` },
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
  text: string;
  /** Your result in it: opens your profile at that match. */
  onSeeResult?: () => void;
  onDismiss: () => void;
}

export function Notice({ notice }: { notice: HomeNotice }) {
  return (
    <div class="fd-notice" role="status">
      <svg class="fd-notice-flag" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M5 21V4" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none" />
        <path d="M5 4h13l-2.5 4.5L18 13H5z" fill="currentColor" />
      </svg>
      <span class="fd-notice-text">{notice.text}</span>
      {notice.onSeeResult && (
        <FdButton primary class="small fd-notice-go" onClick={notice.onSeeResult}>
          See your result
        </FdButton>
      )}
      <button type="button" class="fd-icon-btn fd-notice-x" aria-label="Dismiss" onClick={notice.onDismiss}>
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
          <span class="rd-lock" aria-label="locked">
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
  raid = false,
  full = false,
  loading,
  error,
  joinCode,
  notice,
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
  onProfile,
  onInventory,
  onSettings,
  onChessFirst,
  onShop,
  onSignIn,
  onLadder,
  onEvent,
  onEventsPast,
  bossParty,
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
  /** The Boss raid screen is open (the Solo Boss Mode card, the side menu's Solo Boss Mode, ?mode=raid). */
  raid?: boolean;
  /** With `raid`: the full Boss raid screen (?mode=raid, the test link: every raid choice), not the Solo Boss Mode form. */
  full?: boolean;
  loading: boolean;
  error?: string | null;
  /** An invite link's code: the join form opens with it. */
  joinCode?: string;
  /** A lobby you opened has closed: the note (and your result, if you played). */
  notice?: HomeNotice;
  /** Online play needs signing in, and you're a guest: PLAY plays bots. */
  onlineLocked?: boolean;
  /** PLAY (50 v 50) or a raid's queue, Default or Bots off. */
  onPlay: (mode: "crowd" | "raid", type: Exclude<MatchmakingType, "solo">) => void;
  /**
   * PLAY with Bots, or a Solo raid: you and bots, in your browser (`fill`: the queue screen first; `botLevel`: the Bot level box's
   * pick). Boss alone: you against a boss you pick.
   */
  onSolo: (mode: ModeChoiceId, opts?: { fill?: boolean; botLevel?: number | "random" }) => void;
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
  /**
   * Boss Battle's party (docs/decisions/2026-10-30-boss-party.md): its client once there is one, a note, the invite
   * circles' action (the party made the first time), and leaving it.
   */
  bossParty?: { client: PartyClient | null; error: string | null; onInvite: () => Promise<boolean>; onLeave: () => void };
}) {
  const { profile } = useAccount();
  // The locker's drawings made ahead in home's idle time (Eric, Nov 27), so the Locker opens with them ready (Crates.tsx, warmLocker).
  const lockerItems = profile?.locker?.items;
  useEffect(() => warmLocker(lockerItems), [lockerItems]);
  const live = useLive();
  // A part resting (a kill switch, status.ts): its way in is disabled, with its line.
  useServerStatus();
  const rest = (what: Pausable) => (isPaused(what) ? pausedLine(what) : null);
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
  const [friends, setFriends] = useState(!!joinCode);
  // (A phone's chat: the top bar's chat button opens it as a sheet over home, Nov 11.)
  const [chatSheet, setChatSheet] = useState(false);
  // Play with friends: a lobby in the row's pick (1 v 1 has none: 50 v 50's), or a raid from the Boss raid screen.
  const lobbyMode: ModeChoiceId = raid ? "raid" : lobbyModeOf(mode ?? "crowd");
  // The Boss raid screen's pick (its tiles): a boss you can meet, "" for a random one, or the Hidden Boss (dark and
  // locked: never stored, so nothing starts against him). Kept for Boss alone, a Solo raid and a raid you make
  // (rememberBossPick); the public queues are always a random boss. A resting boss reads as random.
  const [pick, setPick] = useState(() => {
    // (An admin's pick may be a boss in the game for admins first: Timber.)
    const id = chosenBoss(isAdmin());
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
  // Boss Battle's party: in one with someone else, the stage shows them and START becomes the party's.
  const bp = bossParty?.client && !bossParty.client.done ? bossParty.client : null;
  const [, partyDrawn] = useState(0);
  useEffect(() => bp?.subscribe(() => partyDrawn((n) => n + 1)), [bp]);
  const pv = bp?.party ?? null;
  const meId = bp?.memberId ?? null;
  const inParty = !!pv && !!meId && pv.members.some((m) => m.id === meId) && pv.members.length > 1;
  const leading = inParty && pv!.leaderId === meId;
  const [inviting, setInviting] = useState(false);
  // A party error ("That party has closed.") is a pop-up: it sits over the screen with an X, and never takes a line
  // under START (Eric, Nov 16: "They shouldn't ever push anything around on the screen"). Dismissed, it's gone until
  // the next attempt clears it.
  const partyErr = !inParty ? (bp?.error ?? bossParty?.error ?? null) : null;
  const [partyErrGone, setPartyErrGone] = useState(false);
  useEffect(() => {
    if (!partyErr) setPartyErrGone(false);
  }, [partyErr]);
  const partyNotice: HomeNotice | null = partyErr && !partyErrGone ? { text: partyErr, onDismiss: () => setPartyErrGone(true) } : null;
  const pickTile = (id: string) => {
    setPick(id);
    // (A guest's locked boss: on the stage, START greyed with its line, and the sign-up prompt.)
    if (guestBossLocked(id)) guestTap();
    const off = selectBosses().hidden.some((b) => b.id === id) || lockedPick(id);
    if (!off) rememberBossPick(id);
    if (leading && !off) bp!.choose(id, difficulty);
  };
  // Boss alone's menu ("solo": the difficulty for the tiles' pick) or the full picker (/bosses: "pick").
  const [bossMenu, setBossMenu] = useState<null | "solo" | "pick">(null);
  // Boss alone's difficulty (remembered on this device): its menu changes it, the stage's number follows it.
  const [difficulty, setDifficulty] = useState(chosenDifficulty);
  const pickDifficulty = (d: BossDifficultyId) => {
    rememberDifficulty(d);
    setDifficulty(d);
    if (leading) bp!.choose(pick, d);
  };
  // (A member sees the leader's boss and difficulty, and keeps them if promoted; leading, the party plays yours.)
  useEffect(() => {
    if (!inParty || !pv?.boss) return;
    if (!leading) {
      setPick(pv.boss.id);
      setDifficulty(pv.boss.difficulty);
    } else if (pv.boss.id !== pick || pv.boss.difficulty !== difficulty) bp!.choose(pick, difficulty);
  }, [inParty, leading, pv?.boss?.id, pv?.boss?.difficulty]);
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
  const adminTown = !!profile?.admin;
  const inQueue = queue !== undefined && queue !== null;
  useEffect(() => (inQueue ? undefined : fetchTownAhead(adminTown ? "admin" : "player")), [adminTown, inQueue]);
  // (Not while Solo and Boss alone rest: the hidden /bosses lands here too, and the Boss raid screen says why.)
  const bossAlone = () => (rest("solo") ? undefined : bossInUrl() ? onSolo("raid") : setBossMenu("solo"));
  // Boss Battle's START: Maia's files fetched ahead as the old Boss alone menu did when it opened, then the battle.
  const start = () => {
    if (rest("solo")) return;
    prefetchBossAlone(pick, profile?.rating ?? null, difficulty);
    onSolo("raid");
  };
  const pickBoss = (id: string) => {
    rememberBossPick(id);
    setBossMenu(null);
    onSolo("raid");
  };
  useEffect(() => {
    if (intent?.kind === "boss" && !rest("solo")) setBossMenu("pick");
    if (intent?.kind === "friends") setFriends(true);
  }, [intent?.n]);
  // (An invite's code can arrive once its lobby is known to be open.)
  useEffect(() => {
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
  const play = () => {
    if (!mode || resting || lockUntil) return;
    if (guestLocked) return onSignIn();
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
  const hint = !mode ? (
    // (Nothing picked yet.)
    "Tap a game mode to get started"
  ) : resting ? (
    resting
  ) : guestLocked ? (
    // (A guest, Dec 14: the line opens the sign-up prompt, as PLAY does.)
    <button type="button" class="fd-link" onClick={onSignIn}>
      {GUEST_LINES.mode}
    </button>
  ) : mode === "squads" ? (
    <LeavesLine mode="squads" otherwise={party ? `Queue with up to ${SQUADS.partyMax - 1} friends` : `Solo queue: bots fill any empty seat after ${fill} s`} />
  ) : mode === "1v1" ? (
    // (Your rank: in the panel. A lockout or the delayed queue says so here instead, L1.)
    <LeavesLine otherwise="Ranked chess vs one player near your level" />
  ) : mode === "classic" && type !== "solo" ? (
    "Classic is being reworked"
  ) : type === "solo" && !partyPicked ? (
    `Start at once with ${bots} bots`
  ) : (
    <LeavesLine
      mode="crowd"
      otherwise={
        partyPicked
          ? `Queue with up to ${CROWD_PARTY_MAX - 1} friends`
          : type === "botsoff"
            ? `People only: starts when ${CROWD_SIZE} have joined`
            : wait
              ? `Usually about ${wait} s to find a match`
              : `Starts within ${fill} s; bots fill any empty seats`
      }
    />
  );
  const look = profile?.locker?.look;
  const name = profile?.user.name ?? "Player";
  const queueing = queue !== undefined && queue !== null;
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
  // Your icon opens the icon picker (your profile's Edit sheet, straight to the icon). Your name and rank line open your
  // public profile, the page others see (Eric, Nov 7). A guest with no profile loaded yet gets your own page instead.
  const onIcon = () => openProfile({ you: true, name, section: "icon" });
  const onName = () => (profile ? openProfile({ uid: profile.user.id, name, you: true, public: true }) : openProfile({ you: true, name }));
  // The daily quests (Nov 9, phase 3; quests.ts, the server's server/quests.ts): the Quests entry for everyone (greyed, "Sign in for
  // quests", where a guest can't have them: nothing hidden), the overlay opened on the XP day's first visit (signed in) and from it.
  const questsOn = questsForYou();
  // (Each mount of home is a visit: at most one pop-up opens by itself in it, first-games.ts.)
  useState(startHomeVisit);
  // (The walkthrough is open: home's pop-ups that open by themselves wait until it closes (the Welcome Crate's notice, review of #1012,
  // S4; Daily Quests and the Weekly Cup, Eric, Dec 8: "it just should take priority"). Known from the first draw, so none opens first.)
  const [tourUp, setTourUp] = useState(walkthroughDue);
  // (Never opening by itself over the queue or another notice: it waits for the next home visit. Review of #575, m3. Nor over the
  // walkthrough: it opens, if still due, once that closes.)
  const quests = useQuests(questsOn === true, queueing, false, tourUp);
  // The Item Forger's "Quest complete!" (Dec 17, scoresheets part 4; ItemForger.tsx), once the server says it's due: after the quests card
  // closes in this visit (the card shows the quest finishing first), or by itself as the visit's one pop-up once the card has decided not
  // to open. Never over the walkthrough, the queue or the card.
  const [questsClosed, setQuestsClosed] = useState(false);
  const closeQuests = useCallback(() => {
    quests.close();
    setQuestsClosed(true);
  }, [quests.close]);
  const forgerUp =
    profile?.locker?.scoresheets?.crate?.notice === true && !tourUp && !queueing && !quests.open && quests.settled && !otherNoticeUp() && (questsClosed || popupFree("forger"));
  useLayoutEffect(() => {
    if (forgerUp && !questsClosed) takePopup("forger");
  }, [forgerUp]);
  // The Weekly Cup (Eric, Dec 3; docs/areas/events.md): the list the Events card and its pop-up read, and the pop-up, open by itself once a
  // week at most (events.ts popDue; Eric, Dec 17), never for an event you've already seen it for, by itself or a tap, and never over the
  // walkthrough, a search or another notice. `?events=open` opens it (a test switch and a link).
  const events = useEvents();
  const [eventsOpen, setEventsOpen] = useState(() => new URLSearchParams(location.search).get("events") === "open");
  // (Home's one pop-up a visit, after a first finished game: first-games.ts, Dec 3. A tap on the Events card always opens it.)
  const due = popDue(events);
  const finished = hasFinishedGame();
  useEffect(() => {
    if (!due || eventsOpen || tourUp || queueing || notice || !popupFree("cup") || testParams().has("noevents")) return;
    takePopup("cup");
    markPopSeen(due, true);
    setEventsOpen(true);
  }, [due, tourUp, queueing, !!notice, finished]);
  // (A computer's entry is Daily Quests in its side menu (Eric, Nov 10: FrontMenu.tsx); a phone's is in the top bar.)
  useEffect(() => {
    if (intent?.kind === "quests") quests.show();
  }, [intent?.n]);
  const computer = useMedia("(min-width: 1024px)");
  const questsLabel = questsOn === false ? "Sign in for quests" : "Quests";
  // The day streak (Dec 4; StreakTrack.tsx): in the Quests pop-up, and its flame and day count on the Quests entry.
  const streak = yourStreak(profile?.streak);
  const hero = (
    <section class="fd-hero" aria-label="You">
      {/* (A phone sizes your pawn to the room the card has. Home shows your tag above the pawn's head, centered (styles.css, `order`); the
          pawn comes first here, as the queue's small card has it beside the pawn.) */}
      <div class="fd-hero-in">
      {/* (Your pawn opens your inventory (Eric, Nov 6); your icon opens the icon picker and your name, rank and public profile: Eric, Nov 7.) */}
      <DressedPawn look={look} size="hero" shadow ride own onTap={onInventory} tapLabel="Open your inventory" />
      {/* (Your icon to the left of your name and rating, as beside your name in chat; its height is the two lines'.) Only the
          icon and the name and rank line are taps; the rest of the card does nothing. */}
      <div class="fd-hero-id">
        <span class="fd-hero-icon">
          <button type="button" class="fd-hero-iconbtn" aria-label="Edit icon" onClick={onIcon}>
            <UserIcon icon={profile?.user.icon ?? DEFAULT_ICON} />
          </button>
          {/* (Your level, Nov 9: a ring round the icon and "LVL 7" above it, from your XP, wherever you can earn XP: signed in, or
              anyone where sign-in isn't set up.) */}
          {profile && account().config && !mustSignInToPlayOnline() && <LevelRing xp={profile.xp ?? 0} />}
        </span>
        <div class="fd-hero-text">
          <button type="button" class="fd-hero-namebtn" aria-label="View your profile" onClick={onName}>
            <span class="fd-hero-name">{name}</span>
            <span class="fd-hero-sub">
              {/* (The picked mode's rank, R2, Dec 5: 50 v 50's or Squads' own with its name first; 1 v 1's otherwise, as ever.) */}
              {(mode === "crowd" || mode === "squads") && yourModeRank(mode) && <span class="fd-rank-mode">
                  {MODE_RANK_NAME[mode]}
                  <span class="fd-rank-sep"> · </span>
                </span>}
              <RankLine line={homeModeRankLine(mode === "crowd" || mode === "squads" ? mode : null)} />
            </span>
          </button>
        </div>
      </div>
      </div>
      {/* (Eric, Nov 11: "View profile" in the card's top right, a normal blue, a chevron and a light sweep; the same screen the pawn opened.
          Out of the flow (styles.css, `.fd-hero-profile`): nothing else on the card moves.) */}
      <button type="button" class="fd-hero-profile" data-tour="profile" onClick={onProfile}>
        <span class="fd-hero-profile-text">View profile</span>
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M9 6l6 6-6 6" />
        </svg>
      </button>
    </section>
  );
  // The sheets and menus either view can open (and chat moderation's notice).
  const overlays = (
    <>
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
          onClose={() => setFriends(false)}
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
        <BossMenu only={bossMenu === "solo" ? pick : undefined} value={bossMenu === "solo" ? pick : chosenBoss(isAdmin())} rating={profile?.rating ?? null} difficulty={difficulty} onDifficulty={pickDifficulty} onPick={pickBoss} onClose={() => setBossMenu(null)} />
      )}
      {/* (Your account's one-time notices, each until you close it; under the walkthrough they wait for it to close, as every pop-up here: Dec 9.) */}
      {!tourUp && (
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
      <WelcomeNotice held={tourUp} home />
      {/* (The Item Forger done, Dec 17: its one-time pop-up; scoresheets/ItemForger.tsx.) */}
      {forgerUp && <ItemForgerDone onGo={onChessTown} />}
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
  // Boss Battle's party on the stage: the others on the platforms behind you (by seat), the checks and crowns, the menu.
  const others = inParty ? pv!.members.filter((m) => m.id !== meId).sort((a, b) => (a.seat ?? 0) - (b.seat ?? 0)) : [];
  const me = inParty ? pv!.members.find((m) => m.id === meId)! : null;
  const leaderName = inParty ? (pv!.members.find((m) => m.id === pv!.leaderId)?.name ?? "The leader") : "";
  const waiting = inParty ? pv!.members.filter((m) => m.id !== pv!.leaderId && m.connected && !m.ready) : [];
  const slot = (m: (typeof others)[number] | undefined) => (m ? { id: m.id, name: m.name, look: m.look, leader: m.id === pv!.leaderId, ready: !!m.ready, ...(m.uid ? { uid: m.uid } : {}), ...(m.bot ? { bot: true } : {}) } : null);
  const stage = inParty
    ? {
        back: [slot(others[0]), slot(others[1])] as const,
        me: { leader: leading, ready: !!me?.ready },
        locked: !leading,
        onProfile: (m: { uid?: string; name: string }) => m.uid && openProfile({ uid: m.uid, name: m.name }),
        ...(leading ? { onKick: (m: { id: string }) => bp!.kick(m.id), onPromote: (m: { id: string }) => bp!.promote(m.id) } : {}),
      }
    : undefined;
  const names = (xs: { name: string }[]) => (xs.length > 1 ? `${xs.slice(0, -1).map((x) => x.name).join(", ")} and ${xs.at(-1)!.name}` : (xs[0]?.name ?? ""));
  const partyLine = !inParty ? "" : leading ? (waiting.length ? `Waiting for ${names(waiting)} to ready up` : "Everyone's ready.") : `${leaderName} picks the boss and the difficulty.`;
  const invite = () => {
    void bossParty?.onInvite().then((ok) => ok && setInviting(true));
  };
  if (raid) {
    // The Boss raid screen (?mode=raid, the test link): every way to play a raid, each through its flow from before (Eric,
    // Oct 16: "from there you can pick if you want to solo against bosses or play with bots or queue with other players").
    // Solo Boss Mode (Eric, Oct 26) is the same screen without the raid choices: the tiles, the stage, Boss alone. Raids
    // move to Chess Town's Colosseum, so they're left off this form (`full` tells the two apart).
    const raidResting = full ? rest("raid") : null;
    const online = (sub: string) => (onlineLocked ? GUEST_LINES.mode : sub);
    // (The Hidden Boss picked: every way to play locked.)
    const locked = hiddenPicked || unlockPicked;
    return (
      <div class="fd-page rd-page">
        <header class="fd-page-head">
          <BackButton onClick={() => onRaid(false)} />
          <h1>Boss Battle</h1>
          <span class="fd-head-spacer" />
        </header>
        {/* (Why you're here: a match that closed while this screen was where you'd come back to, as on home.) */}
        {notice ? <Notice notice={notice} /> : partyNotice && <Notice notice={partyNotice} />}
        {/* The character select (Eric, Oct 16): the tiles, the stage; the ways to play under it. */}
        <BossSelect value={pick} difficulty={difficulty} name={name} look={look} onPick={pickTile} onDifficulty={pickDifficulty} onInvite={full || !bossParty ? undefined : onlineLocked ? onSignIn : invite} party={stage} fit={!full} />
        <div class="rd-options">
          {/* (The public queues share their lobby: always a random boss.) */}
          {full && (
            <RaidOption
              label="Join a Boss Battle"
              sub={online(`Random boss · up to ${RAID_SIZE} players · bots after ${fill} s`)}
              disabled={loading || !!raidResting}
              locked={locked}
              onClick={() => (onlineLocked ? onSignIn() : onPlay("raid", "default"))}
            />
          )}
          {full && (
            <RaidOption
              label="People only"
              sub={online(`Random boss · no bots · starts at ${RAID_SIZE}, or ${MATCHMAKING.raidBotsOffMinPlayers} after ${fill} s`)}
              disabled={loading || !!raidResting}
              locked={locked}
              onClick={() => (onlineLocked ? onSignIn() : onPlay("raid", "botsoff"))}
            />
          )}
          {full && <RaidOption label="Play with bots" sub={online(`You and ${RAID_SIZE - 1} bots · starts at once`)} disabled={loading || !!soloResting} locked={locked} onClick={() => (onlineLocked ? onSignIn() : onSolo("raid", { fill: true }))} />}
          {full ? (
            <RaidOption label="Boss alone" sub={pick === RANDOM ? "Just you vs a random boss" : "Just you vs this boss"} disabled={loading || !!soloResting} locked={locked} onClick={bossAlone} />
          ) : (
            // (Boss Battle's START: straight into the battle with the picked boss at the screen's difficulty; the old Boss alone menu is skipped.
            // In a party: the leader's START once everyone is ready, a member's READY; the line under it says why.)
            <>
              {inParty ? (
                <button type="button" class="bs-start" disabled={leading ? loading || locked || waiting.length > 0 : false} aria-pressed={leading ? undefined : !!me?.ready} onClick={() => (leading ? bp!.start() : bp!.ready(!me?.ready))}>
                  <SwordsIcon />
                  {leading ? "START" : me?.ready ? "READY ✓" : "READY"}
                </button>
              ) : (
                <button type="button" class="bs-start" disabled={loading || !!soloResting || locked} onClick={start}>
                  <SwordsIcon />
                  START
                </button>
              )}
              <p class="bs-line" role="status">
                {unlockPicked ? (guestBossLocked(pick) ? GUEST_LINES.boss : unlockLine(pick)) : partyLine}
              </p>
            </>
          )}
          {full && <RaidOption label="Play with friends" sub={online("Make a Boss Battle and share its code, or join one")} locked={locked} onClick={() => (onlineLocked ? onSignIn() : setFriends(true))} />}
        </div>
        {full && <p class="fd-sub rd-about">{`Up to ${RAID_SIZE} of you pick the crowd's moves together against a boss. The most popular pick is played.`}</p>}
        {raidResting && <p class="fd-rest">{raidResting}</p>}
        {soloResting && soloResting !== raidResting && <p class="fd-rest">{soloResting}</p>}
        {loading && <p class="fd-hint">Loading the engine…</p>}
        {error && <p class="fd-error">{error}</p>}
        {overlays}
        {inviting && bp && (
          <BossInviteSheet
            client={bp}
            test={testSwitchesAllowed() || isAdmin()}
            onClose={() => setInviting(false)}
            onLeave={() => {
              setInviting(false);
              bossParty?.onLeave();
            }}
          />
        )}
      </div>
    );
  }
  // The RANKED row: the three ranked modes, one picked (Eric, Oct 16).
  const ranked = (
    <div class={`fd-ranked${searching ? " fd-searching" : ""}`}>
      <h2 class={`fd-label${off}`} id="fd-ranked-label">
        RANKED
      </h2>
      {/* (The season ladder's way in (Eric, Nov 25; the mockup's option A): at the end of the label's line, out of the flow, so nothing
          moves. Lit while a search goes on: the ladder is a page to browse, as any.) */}
      <button type="button" class={`fd-ladder-a${onlineLocked ? " guest-locked" : ""}`} data-testid="home-ladder" onClick={() => (onlineLocked ? onSignIn() : onLadder())}>
        LADDER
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
              {m.label}
              <br />
              <span>{m.sub}</span>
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
        <div class="fd-modes fd-types fd-squad-pick fd-three" role="radiogroup" aria-label="Squads">
          {(
            [
              { id: false, label: "Solo queue", sub: "join a squad" },
              { id: true, label: "Party", sub: `up to ${SQUADS.partyMax - 1} friends` },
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
              {c.label}
              <br />
              <span>{c.sub}</span>
            </button>
          ))}
          {/* (Squads with bots (Eric, Nov 9: "play a squad game with 31 bots"): shown greyed until its server part lands: nothing hidden.) */}
          <button type="button" role="radio" aria-checked={false} aria-disabled class="off" title="Coming soon">
            Bots
            <br />
            <span>Soon</span>
          </button>
        </div>
      ) : mode === "1v1" ? (
        <div class="fd-panel-words fd-rank-words">
          {/* (Your rank as the end page's row shows it (Eric, Dec 13, mockup B): the emblem on the left, the division and its bar in the rank's
              color beside it. Its boxes are there before the profile loads, so nothing moves when it does.) */}
          <RankBarRow rank={rank1v1} />
        </div>
      ) : (
        <div class="fd-modes fd-types fd-three" role="radiogroup" aria-label="Matchmaking">
          {types.map((t) => {
            const off = typeLocked(t.id);
            const idle = !mode;
            return (
              <button
                type="button"
                role="radio"
                key={t.id}
                aria-checked={!idle && option === t.id}
                // (A guest's locked option opens the sign-up prompt: greyed, but a tap that does something, so not aria-disabled.)
                aria-disabled={idle || undefined}
                class={`${option === t.id && !idle ? "on" : ""}${off ? " off" : ""}`}
                title={off ? GUEST_LINES.mode : undefined}
                onClick={() => pickType(t.id)}
              >
                {t.label}
                <br />
                <span>{t.sub}</span>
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
        <span>{loading ? "Loading the engine…" : hint}</span>
      </div>
      {/* (Dimmed until a mode is picked: Eric, Oct 18.) */}
      <button
        type="button"
        class={`fd-play${guestLocked ? " guest-locked" : ""}`}
        data-tour="play"
        disabled={searching || !mode || loading || !!resting || !!lockUntil || (mode === "classic" && type !== "solo")}
        onClick={play}
      >
        PLAY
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
      title={onlineLocked ? GUEST_LINES.town : undefined}
      onClick={onChessTown}
      data-picture={TOWN_PICTURE.id}
      data-sky={TOWN_SKY}
      data-snow={TOWN_SNOW ? "on" : undefined}
    >
      <Scene ch={TOWN_SCENE} dropBottom={TOWN_PICTURE.dropBottom} groundRow={TOWN_PICTURE.groundRow} class="fd-town-scene" />
      <span class="fd-town-label">Chess Town</span>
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
        <strong>Boss Battle</strong>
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
        <strong>Auto chess</strong>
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
        <strong>Events</strong>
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
      {/* (Never over a pop-up already up, one you tapped open: it shows once that closes.) */}
      <Walkthrough onShop={onShop} onOpenChange={setTourUp} held={quests.open || eventsOpen} />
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
            <button type="button" class={`fd-icon-btn fd-top-chat${onlineLocked ? " guest-locked" : ""}`} aria-label="Chat" onClick={() => (onlineLocked ? onSignIn() : setChatSheet(true))}>
              <ChatIcon />
            </button>
          )}
          {!computer && (
            // (The Quests entry (Nov 9): one more square button in a phone's top bar, the quests icon, as the shop's; greyed until quests
            // are yours.)
            <button type="button" class={`fd-icon-btn fd-top-quests${onlineLocked ? " guest-locked" : ""}`} aria-label="Quests" title={questsLabel} disabled={questsOn !== true && !onlineLocked} onClick={() => (onlineLocked ? onSignIn() : quests.show())}>
              <QuestsBarIcon />
              <StreakBadge streak={streak} />
              <QuestsDot />
            </button>
          )}
          <button
            type="button"
            class={`fd-icon-btn fd-top-shop${onlineLocked ? " guest-locked" : ""}`}
            data-tour="shop"
            aria-label="Shop & crates"
            title={onlineLocked ? GUEST_LINES.shop : undefined}
            onClick={() => onShop()}
          >
            <ShopIcon />
          </button>
          <button
            type="button"
            class={`fd-icon-btn fd-top-friends${onlineLocked ? " guest-locked" : ""}`} data-tour="play-with-friends"
            aria-label={friendsNews ? `Friends, ${friendsNews} new` : "Friends"}
            onClick={() => (onlineLocked ? onSignIn() : onFriends())}
          >
            <FriendsIcon />
            {friendsNews > 0 && (
              <span class="fd-news" aria-hidden="true">
                {friendsNews}
              </span>
            )}
          </button>
          <button type="button" class="fd-icon-btn fd-top-gear" data-tour="settings" aria-label="Settings" onClick={onSettings}>
            <GearIcon />
          </button>
        </div>
      </header>
      <LiveLine live={live} />
      {notice && <Notice notice={notice} />}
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
          <div class={`rd-pair rd-trio${off}`} inert={searching}>
            {soloCard}
            {autoCard}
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
    <div class="fd-modes fd-search" role="group" aria-label={`Searching ${search.name}`}>
      <span class="fd-search-ring" aria-hidden="true" />
      <span class="fd-search-words">
        <strong class="fd-search-title">Searching · {search.name}</strong>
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
          Yes
          <br />
          <span>{a.yes}</span>
        </button>
        <button type="button" class="fd-search-no" onClick={() => setAsking(null)}>
          No
          <br />
          <span>keep searching</span>
        </button>
      </div>
    );
  }
  return (
    <div class="fd-modes fd-types fd-three fd-search-acts" role="group" aria-label={`${search.name} search`}>
      {search.slots.map((s, i) => (
        <button
          type="button"
          key={i}
          aria-disabled={!s.run || undefined}
          class={`${s.red ? "red" : ""}${s.run ? "" : " off"}`}
          title={s.run ? undefined : "Coming soon"}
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
