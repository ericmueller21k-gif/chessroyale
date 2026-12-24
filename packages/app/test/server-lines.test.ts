import { beforeAll, expect, it } from "vitest";
import * as core from "@chessroyale/core";
import { AC_UPDATE } from "@chessroyale/chess/autochess";
import { DUEL_UPDATE } from "@chessroyale/chess/duel";
import * as accounts from "../../server/src/accounts.ts";
import * as api from "../../server/src/api.ts";
import * as bossTokens from "../../server/src/boss-tokens.ts";
import { CHAT_OFF, NAME_HELD } from "../../server/src/chat-mod.ts";
import { clawNeedsToken } from "../../server/src/claw.ts";
import { NO_BOOST_CRATE } from "../../server/src/coin-boost.ts";
import { LINE_GONE, REPORT_THANKS } from "../../server/src/fairplay.ts";
import { SIGN_IN_FOR_FRIENDS } from "../../server/src/friends-api.ts";
import { FRIEND_TEXT } from "../../server/src/friends.ts";
import { BANNED_FROM_CHAT, CHAT_NOT_ON, SIGN_IN_TO_CHAT } from "../../server/src/global-chat-api.ts";
import { CHAT_BUSY } from "../../server/src/global-chat.ts";
import { CHALLENGE_AGE, SIGN_IN_TO_CHALLENGE } from "../../server/src/hidden-room-api.ts";
import { NO_FIGHT, NOT_ENOUGH } from "../../server/src/hidden-room.ts";
import { TOO_MANY } from "../../server/src/limits.ts";
import { LEFT_MATCH, OTHER_ACCOUNT } from "../../server/src/lobby.ts";
import { needToOpen } from "../../server/src/locker.ts";
import { ALREADY_PLAYING, busyMessage } from "../../server/src/matchmaker.ts";
import { SANTA } from "../../server/src/santa-match.ts";
import { NO_FORGE_CRATE } from "../../server/src/scoresheets.ts";
import { SNOWMAN, SNOWMAN_WALL_FIRST } from "../../server/src/snowman-quest.ts";
import { CROWD_PARTY_LINES, KICKED, TOWER_PARTY_LINES } from "../../server/src/squads-party.ts";
import * as names from "../../server/src/text-filter.ts";
import { THROWAWAY_LINE } from "../../server/src/throwaway-emails.ts";
import { TOWER_SHOP_LINES } from "../../server/src/tower-shop.ts";
import { TOWER_LINES } from "../../server/src/tower.ts";
import { CHAT_REPORT_AGE, SIGN_IN_TO_TOWN_CHAT } from "../../server/src/town-chat-api.ts";
import { TOWN_REPEAT, townWait } from "../../server/src/town-chat.ts";
import * as typed from "../../server/src/typed-chat.ts";
import { NO_WELCOME_CRATE } from "../../server/src/welcome.ts";
import { heardAs, loadLang, loadWords } from "../src/i18n/index.ts";
import { fromServer } from "../src/i18n/server-line.ts";
import words from "../src/i18n/server/en.json";

/**
 * The lines the server sends a player, found by their English in i18n/server (fromServer): the real ones, from core's tables and the
 * server's code. One reworded, or a new one in a table, fails here until i18n/server/en.json has it.
 */
type Table = Record<string, unknown>;
/** Tables of whole lines; a line made of a name or a number (a function) is sampled in MADE. */
const TABLES: Record<string, Table> = {
  said: core.SERVER_LINES,
  buy: core.BUY_LINES,
  refund: core.REFUND_LINES,
  trade: core.TRADE_LINES,
  forge: { ...core.FORGE_LINES, ...core.FORGE_LINES.block },
  code: accounts.CODE_LINES,
  friend: FRIEND_TEXT,
  tower: TOWER_LINES,
  shop: TOWER_SHOP_LINES,
  party: CROWD_PARTY_LINES,
  climb: TOWER_PARTY_LINES,
  ONE: {
    retry: accounts.SPEND_RETRY,
    signInToPlay: api.SIGN_IN_TO_PLAY,
    signInForQuests: api.SIGN_IN_FOR_QUESTS,
    ageStep: core.AGE_STEP_LINE,
    tooYoung: core.TOO_YOUNG_LINE,
    banned: core.BANNED_LINE,
    pageTooOld: core.PAGE_TOO_OLD,
    guest: core.GUEST_LINES.account,
    guestResults: core.GUEST_LINES.results,
    noCapsule: core.CAPSULE_TEXT.none,
    capsuleLow: core.CAPSULE_TEXT.tooLow,
    capsuleOff: core.CAPSULE_TEXT.busy,
    crateLow: core.WELCOME_TEXT.tooLow,
    chestLocked: core.CHEST_TEXT.locked,
    allChampions: core.CHAMPION_LINES.all,
    championsSoon: core.CHAMPION_LINES.soon,
    notYourChampion: core.CHAMPION_LINES.notYours,
    noChampionBuying: core.CHAMPION_LINES.noBuying,
    watchGuest: core.WATCH_GUEST,
    wallStands: core.WALL_NOT_BROKEN,
    wallShort: core.WALL_SHORT,
    wallSignIn: core.WALL_SIGN_IN,
    roomFull: core.HIDDEN_ROOM_LINES.full,
    updated: DUEL_UPDATE,
    updatedToo: AC_UPDATE,
    chatOffBy: CHAT_OFF,
    nameHeld: NAME_HELD,
    noBoost: NO_BOOST_CRATE,
    noForge: NO_FORGE_CRATE,
    noWelcome: NO_WELCOME_CRATE,
    lineGone: LINE_GONE,
    thanks: REPORT_THANKS,
    friendsSignIn: SIGN_IN_FOR_FRIENDS,
    chatBanned: BANNED_FROM_CHAT,
    chatNotOn: CHAT_NOT_ON,
    chatSignIn: SIGN_IN_TO_CHAT,
    chatBusy: CHAT_BUSY,
    chatReportAge: CHAT_REPORT_AGE,
    townChatSignIn: SIGN_IN_TO_TOWN_CHAT,
    saidAlready: TOWN_REPEAT,
    readOnly: typed.TYPED_AGE,
    typeFirst: typed.TYPED_EMPTY,
    guestSend: typed.GUEST_SEND,
    typedOff: typed.TYPED_OFF,
    challengeAge: CHALLENGE_AGE,
    challengeSignIn: SIGN_IN_TO_CHALLENGE,
    noFight: NO_FIGHT,
    notEnoughPlayers: NOT_ENOUGH,
    tooMany: TOO_MANY,
    leftMatch: LEFT_MATCH,
    otherSeat: OTHER_ACCOUNT,
    kicked: KICKED,
    alreadyPlaying: ALREADY_PLAYING,
    snowmanWall: SNOWMAN_WALL_FIRST,
    throwaway: THROWAWAY_LINE,
    chatNotAllowed: names.CHAT_NOT_ALLOWED,
    noContact: names.CHAT_NO_CONTACT,
    nameNotAllowed: names.NAME_NOT_ALLOWED,
    nameReserved: names.NAME_RESERVED,
    nameHidden: names.NAME_HIDDEN,
    nameEmpty: names.NAME_EMPTY,
    santaUnlock: `${core.reachLine({ unlock: "santa" } as Parameters<typeof core.reachLine>[0])}.`,
    dodged: core.lockedLine("dodges" as Parameters<typeof core.lockedLine>[0]),
    ...Object.fromEntries((["town-chat", "rewards", "payments", "signin"] as const).map((p) => [`paused.${p}`, core.pausedLine(p)])),
    santaSignIn: SANTA.signIn,
    santaOn: SANTA.on,
    santaNotStarted: SANTA.notStarted,
    snowmanSignIn: SNOWMAN.signIn,
    snowmanOn: SNOWMAN.on,
    snowmanNotStarted: SNOWMAN.notStarted,
    itemSoon: core.itemNote({ state: "soon", unlockAfter: 0 }),
    itemFull: core.itemNote({ state: "carrying", unlockAfter: 0 }),
    itemNoClimb: core.itemNote({ state: "noclimb", unlockAfter: 0 }),
    itemBusy: core.itemNote({ state: "busy", unlockAfter: 0 }),
    itemOnce: core.itemNote({ state: "once", unlockAfter: 0 }),
    itemShort: core.itemNote({ state: "short", unlockAfter: 0 }),
  },
};
/** Lines with a number or a name in them, as the server makes them. */
const MADE = [
  bossTokens.notEnough("babur", "key"),
  bossTokens.notEnough("babur", "tokens"),
  clawNeedsToken("babur"),
  clawNeedsToken("alfil"),
  bossTokens.noneToOpen("Babur's Boss Crate"),
  needToOpen("Claus Crate", true),
  needToOpen("Winter Crate · Series 1"),
  core.shortOfCoins(12_500, 40),
  core.priceMoved(1500),
  `${core.reachLine({ rank: "Gold" } as Parameters<typeof core.reachLine>[0])}.`,
  core.capLine(1250),
  core.lockedLine("leaves"),
  core.lockedLine("leaves", core.LEAVES, "crowd"),
  core.lockedLine("leaves", core.LEAVES, "squads"),
  core.partyLockedLine("Ann"),
  core.pausedLine("boss:wrangler"),
  core.pausedLine("boss:hidden-boss"),
  ...[1, 5].map(core.HIDDEN_ROOM_LINES.putOut),
  busyMessage(30),
  typed.typedTooLong(200),
  townWait(15_000),
  typed.typedUnseen("Ann", "off"),
  typed.typedUnseen("Ann", "typed"),
  core.TRADE_LINES.cantTrade("Ann"),
  core.TRADE_LINES.notTheirs("Ann"),
  core.TRADE_LINES.theyTooManyOpen("Ann"),
  TOWER_LINES.replace(8),
  TOWER_LINES.busy("Ann"),
  TOWER_LINES.gone("Ann"),
  TOWER_LINES.saving("Ann"),
  TOWER_PARTY_LINES.openWait(9000),
  TOWER_SHOP_LINES.bought("Extra Time"),
  TOWER_SHOP_LINES.holdOne("Dice Block"),
  TOWER_SHOP_LINES.sold("Extra Time", 1),
  TOWER_SHOP_LINES.sold("Extra Time", 4),
  core.itemNote({ state: "locked", unlockAfter: 10 })!,
  SANTA.dayFull,
  SNOWMAN.dayFull,
];
/** Left in English: for an admin or a program, never sent, or with a day in it (the app shows the day itself: Trade.tsx holdWords). */
const LEFT = new Set<unknown>([
  TOWER_LINES.bad,
  TOWER_PARTY_LINES.noBots,
  core.TRADE_LINES.adminsOnly,
  core.TRADE_LINES.done,
  core.TRADE_LINES.finalTitle,
  core.TRADE_LINES.final,
  core.TRADE_LINES.never,
  core.FORGE_LINES.block.admin,
  core.FORGE_LINES.block.resident,
]);
const WHOLE = Object.values(TABLES).flatMap((table) => Object.values(table)).filter((v): v is string => typeof v === "string" && !LEFT.has(v));

beforeAll(() => loadWords(["server", "notices"]));

it("every line the server sends a player has its words", () => {
  for (const line of [...WHOLE, ...MADE]) expect(heardAs(["server", "notices"], line), `no words for "${line}" in i18n/server`).toBe(line);
});

it("no words are left for a line the server doesn't send", () => {
  const sent = [...WHOLE, ...MADE];
  const says = (text: string) => {
    const pattern = text.split(/(\{[^}]*\})/).map((part) => (part.startsWith("{") ? ".+" : part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
    return new RegExp(`^${pattern.join("")}$`);
  };
  expect(Object.values(words).filter((text) => !sent.some((line) => says(text).test(line)))).toEqual([]);
});

it("a line this app doesn't know, and any line in English, shows as it came", async () => {
  expect(fromServer("A newer server's line.")).toBe("A newer server's line.");
  expect(fromServer(core.priceMoved(1500))).toBe(core.priceMoved(1500));
  expect(fromServer(undefined)).toBeUndefined();
  await loadLang("de");
  await loadWords(["server", "notices"]);
  expect(fromServer("A newer server's line: 1,500.")).toBe("A newer server's line: 1,500.");
  await loadLang("en");
});
