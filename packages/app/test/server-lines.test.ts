import { beforeEach, expect, it, vi } from "vitest";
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
import { SIGN_IN_TO_CHALLENGE } from "../../server/src/hidden-room-api.ts";
import { NO_FIGHT, NOT_ENOUGH } from "../../server/src/hidden-room.ts";
import { TOO_MANY } from "../../server/src/limits.ts";
import { LEFT_MATCH, OTHER_ACCOUNT } from "../../server/src/lobby.ts";
import { needToOpen } from "../../server/src/locker.ts";
import { busyMessage } from "../../server/src/matchmaker.ts";
import { SANTA } from "../../server/src/santa-match.ts";
import { NO_FORGE_CRATE } from "../../server/src/scoresheets.ts";
import { SNOWMAN, SNOWMAN_WALL_FIRST } from "../../server/src/snowman-quest.ts";
import { CROWD_PARTY_LINES, KICKED, TOWER_PARTY_LINES } from "../../server/src/squads-party.ts";
import * as names from "../../server/src/text-filter.ts";
import { THROWAWAY_LINE } from "../../server/src/throwaway-emails.ts";
import { TOWER_SHOP_LINES } from "../../server/src/tower-shop.ts";
import { TOWER_LINES } from "../../server/src/tower.ts";
import { SIGN_IN_TO_TOWN_CHAT } from "../../server/src/town-chat-api.ts";
import { TOWN_REPEAT, townWait } from "../../server/src/town-chat.ts";
import * as typed from "../../server/src/typed-chat.ts";
import { NO_WELCOME_CRATE } from "../../server/src/welcome.ts";
import { heardAs, heardKey, inEnglish, loadLang, loadWords, tryWords, type Key } from "../src/i18n/index.ts";
import { AMONG, fromServer } from "../src/i18n/server-line.ts";
import words from "../src/i18n/server/en.json";
import { NetMatch } from "../src/net.ts";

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
    rankedEmail: core.RANKED_EMAIL_LINE,
    nameUsed: core.NAME_CHANGE_LINES.used,
    nameTaken: core.SIGN_UP_LINES.taken,
    nameNoAt: core.SIGN_UP_LINES.noAt,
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
    townChatSignIn: SIGN_IN_TO_TOWN_CHAT,
    saidAlready: TOWN_REPEAT,
    typeFirst: typed.TYPED_EMPTY,
    guestSend: typed.GUEST_SEND,
    typedOff: typed.TYPED_OFF,
    challengeSignIn: SIGN_IN_TO_CHALLENGE,
    noFight: NO_FIGHT,
    notEnoughPlayers: NOT_ENOUGH,
    tooMany: TOO_MANY,
    leftMatch: LEFT_MATCH,
    otherSeat: OTHER_ACCOUNT,
    kicked: KICKED,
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
/** Lines with a number or a name in them, as the server makes them, each with the words it must be found as. */
const MADE: (readonly [string, string])[] = [
  ["needTokensKeys", bossTokens.notEnough("babur", "key")],
  ["needTokens", bossTokens.notEnough("babur", "tokens")],
  ["needToken", clawNeedsToken("babur")],
  ["needAnToken", clawNeedsToken("alfil")],
  ["noneToOpen", bossTokens.noneToOpen("Babur's Boss Crate")],
  ["noneToOpen", needToOpen("Claus Crate", true)],
  ["needKey", needToOpen("Winter Crate · Series 1")],
  ["shortOfCoins", core.shortOfCoins(12_500, 40)],
  ["priceMoved", core.priceMoved(1500)],
  ["reachRank", `${core.reachLine({ rank: "Gold" } as Parameters<typeof core.reachLine>[0])}.`],
  ["capLine", core.capLine(1250)],
  ...[7, 1].map((days) => ["ageClosed", core.ageClosedLine({ min: 13, days })] as const),
  ["ageClosedToday", core.ageClosedLine({ min: 13, days: 0 })],
  ["locked", core.lockedLine("leaves")],
  ["lockedMode", core.lockedLine("leaves", core.LEAVES, "crowd")],
  ["lockedMode", core.lockedLine("leaves", core.LEAVES, "squads")],
  ["partyLocked", core.partyLockedLine("Ann")],
  ["resting", core.pausedLine(`boss:${core.BOSS_ROSTER[0]!.id}`)],
  ["resting", core.pausedLine("boss:hidden-boss")],
  ...[1, 5].map((n) => ["putOut", core.HIDDEN_ROOM_LINES.putOut(n)] as const),
  ["inLine", busyMessage(30)],
  ["tooLong", typed.typedTooLong(200)],
  ["wait", townWait(15_000)],
  ["unseenOff", typed.typedUnseen("Ann", "off")],
  ["unseenTyped", typed.typedUnseen("Ann", "typed")],
  ["cantTrade", core.TRADE_LINES.cantTrade("Ann")],
  ["notTheirs", core.TRADE_LINES.notTheirs("Ann")],
  ["theirTrades", core.TRADE_LINES.theyTooManyOpen("Ann")],
  ["trade.check", core.TRADE_LINES.check(18)],
  ["trade.checkWith", core.TRADE_LINES.checkWith(20)],
  ["towerReplace", TOWER_LINES.replace(8)],
  ["towerBusy", TOWER_LINES.busy("Ann")],
  ["towerGone", TOWER_LINES.gone("Ann")],
  ["towerSaving", TOWER_LINES.saving("Ann")],
  ["openWait", TOWER_PARTY_LINES.openWait(9000)],
  ["shopBought", TOWER_SHOP_LINES.bought("Extra Time")],
  ["shopOne", TOWER_SHOP_LINES.holdOne("Dice Block")],
  ["shopSold", TOWER_SHOP_LINES.sold("Extra Time", 1)],
  ["shopSold", TOWER_SHOP_LINES.sold("Extra Time", 4)],
  ["itemLocked", core.itemNote({ state: "locked", unlockAfter: 10 })!],
  ["santaDay", SANTA.dayFull],
  ["snowmanDay", SNOWMAN.dayFull],
];
/** Lines whose words are under another name than their table's: the same line said in two places. */
const SAME: Record<string, string> = {
  "refund.retry": "server.buy.retry",
  "friend.self": "server.trade.self",
  "friend.noPlayer": "server.noPlayer",
  retry: "server.buy.retry",
  updatedToo: "server.updated",
  "paused.town-chat": "server.pausedTownChat",
  "paused.rewards": "server.pausedRewards",
  "paused.payments": "server.buy.paused",
  "paused.signin": "notices.rest.signin",
};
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
/** Every line, with the key it must be found by: a line found as another's words would show the wrong sentence. */
const SENT: (readonly [string, string])[] = [
  ...Object.entries(TABLES).flatMap(([table, lines]) =>
    Object.entries(lines).flatMap(([k, line]) => {
      const name = table === "said" || table === "ONE" ? k : `${table}.${k}`;
      return typeof line === "string" && !LEFT.has(line) ? [[SAME[name] ?? `server.${name}`, line] as const] : [];
    }),
  ),
  ...MADE.map(([k, line]) => [`server.${k}`, line] as const),
];

beforeEach(async () => {
  await loadLang("en");
  await loadWords(["server", "notices"]);
});

it("every line the server sends a player is found as its own words", () => {
  for (const [key, line] of SENT) {
    const it = heardKey(AMONG, line);
    // (Two keys may say the same: either is right.)
    expect(it && inEnglish(it.key as Key), `"${line}" isn't found as ${key} in i18n/server`).toBe(inEnglish(key as Key));
    expect(heardAs(AMONG, line)).toBe(line);
  }
});

it("no words are left for a line the server doesn't send", () => {
  const found = new Set(SENT.map(([key]) => key));
  expect(Object.keys(words).filter((k) => !found.has(k))).toEqual([]);
});

it("a line this app doesn't know, and any line in English, shows as it came", async () => {
  expect(fromServer("A newer server's line.")).toBe("A newer server's line.");
  expect(fromServer(core.priceMoved(1500))).toBe(core.priceMoved(1500));
  expect(fromServer(undefined)).toBeUndefined();
  await loadLang("de");
  await loadWords(["server", "notices"]);
  expect(fromServer("A newer server's line: 1,500.")).toBe("A newer server's line: 1,500.");
  // (Never as a loose notice's words: "{list} and {last}", "{points} in {mode}".)
  tryWords({ "notices.and": "{list} und {last}", "notices.pointsIn": "{points} im {mode}" });
  for (const line of ["Reload the page and try again.", "Something new in the shop.", "A longer search"]) expect(fromServer(line)).toBe(line);
});

it("in another language: a price is written its way, a player's name stays as they wrote it", async () => {
  await loadLang("de");
  await loadWords(["server", "notices"]);
  tryWords({ "server.priceMoved": "Preis: {price}.", "server.cantTrade": "{name} tauscht nicht.", "server.theirTrades": "{name}: {n} offen.", "notices.rest.shop": "Laden zu." });
  expect(fromServer(core.priceMoved(1500))).toBe("Preis: 1.500.");
  expect(fromServer(core.TRADE_LINES.cantTrade("Max 1,000"))).toBe("Max 1,000 tauscht nicht.");
  expect(fromServer(core.TRADE_LINES.cantTrade("1,000"))).toBe("1,000 tauscht nicht.");
  expect(fromServer(core.TRADE_LINES.theyTooManyOpen("Max 1,000"))).toMatch(/^Max 1,000: \d+ offen\.$/);
  expect(fromServer(core.pausedLine("shop"))).toBe("Laden zu.");
  // (Counted as the number it is, whatever it's written as: Russian counts 1,021 as one and 1,500 as many.)
  await loadLang("ru");
  await loadWords(["server", "notices"]);
  tryWords({ "server.priceMoved": "{price} {price|монета|монеты|монет}" });
  expect(fromServer(core.priceMoved(1021)).replace(/\s/g, " ")).toBe("1 021 монета");
  expect(fromServer(core.priceMoved(1500)).replace(/\s/g, " ")).toBe("1 500 монет");
});

it("a full or started lobby is known by the server's own line, whatever the language (Play now asks for the next one)", async () => {
  await loadLang("de");
  await loadWords(["server", "notices"]);
  tryWords({ "server.lobbyFull": "Kein Platz mehr.", "server.matchStarted": "Läuft schon.", "server.findLobby": "Diese Lobby ist full." });
  vi.stubGlobal("document", new EventTarget());
  const refused = (message: string) => {
    const m = new NetMatch("TEST", "Ann", async () => []);
    (m as unknown as { onMessage(x: object): void }).onMessage({ t: "error", message, now: Date.now() });
    return [m.error, m.tooLate];
  };
  expect(refused(core.SERVER_LINES.lobbyFull)).toEqual(["Kein Platz mehr.", true]);
  expect(refused(core.SERVER_LINES.matchStarted)).toEqual(["Läuft schon.", true]);
  expect(refused(core.SERVER_LINES.findLobby)).toEqual(["Diese Lobby ist full.", false]);
  vi.unstubAllGlobals();
});
