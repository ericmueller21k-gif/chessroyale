import { BUY_LINES, PAGE_TOO_OLD, SERVER_LINES, SIGN_UP_LINES, TRADE_LINES } from "@chessroyale/core";
import { SPEND_RETRY } from "../src/accounts.ts";
import { TOWER_LINES } from "../src/tower.ts";

/**
 * Who may use each of the server's routes, and what each field may hold: one table (Dec 24), read by permissions.test.ts, which asks every
 * row through the whole Worker. A new route gets a row here (the test names one that has none); a changed rule changes its row. The match
 * messages' own table is in permissions-messages.test.ts.
 *
 * `who`:
 *   anyone   signed out too (core's guestMayCall)
 *   player   a signed-in account; a guest is asked to sign up (guest-gate.ts)
 *   owner    a signed-in account, and only for a thing of its own: `others` is anyone else's answer
 *   tester   an admin or a beta tester (testers.ts): `others` is a player's answer
 *   admin    an admin's session from the last ADMIN.sessionHours ("Not found" to everyone else)
 *   test     only where TEST_SWITCHES is "1": `others` is everyone's answer on the live site, an admin's too
 *   machine  a program with its own key or signature: `others` is anyone else's answer
 */
export type Who = "anyone" | "player" | "owner" | "tester" | "admin" | "test" | "machine";
export type Answer = [status: number, message: string | null];

/** Values a field may not hold, and what they get: `no`, the refusal; without one, they're read as if the field weren't sent. */
export interface Outside {
  bad: unknown[];
  no?: Answer;
  /** Refused, and the try itself is counted (else a refusal writes nothing). */
  counted?: true;
}
export interface Field {
  /** What it may hold: type, length, range. */
  holds: string;
  outside: Outside[];
}
export interface Row {
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE";
  /** The address; :name is filled from the test's things (`Things`). */
  path: string;
  who: Who;
  /** A request that is allowed ("@name" is filled as :name is), and its status (200). */
  body?: Record<string, unknown>;
  ok?: number;
  others?: Answer;
  /** Whose session, when not an ordinary player's ("boss": an admin's; "trader": an admin's until TRADES.enabled, then a player's past the waits). */
  by?: "boss" | "trader";
  /** Sent as a form (the admin pages'). */
  form?: true;
  /** By the field's name; "?name" is in the address. */
  fields?: Record<string, Field>;
  /** Requests the same person sends first. */
  first?: [method: string, path: string, body?: Record<string, unknown>][];
  /** Signed out, when it isn't the sign-up line. */
  signedOut?: Answer;
  /** An admin's older session here: "hidden" is told "Not found", as anyone else's; "in" is let in (the game's own test tools). None: asked to sign in again. */
  stale?: "hidden" | "in";
}

// ---------------- Kinds of field ----------------

const LONG = "x".repeat(5000);
/** A number too big for one reads as Infinity (`1e999` in the JSON sent). */
export const TOO_BIG = "@1e999";

const NOT_TEXT = [null, true, 5, [], ["x"], {}];
const NOT_A_NUMBER = [null, true, "", "5", [], {}];
const NOT_YES_NO = [null, 1, "true", [], {}];

const field = (holds: string, ...outside: Outside[]): Field => ({ holds, outside });
const refused = (bad: unknown[], status: number, message: string | null): Outside => ({ bad, no: [status, message] });
const unread = (bad: unknown[]): Outside => ({ bad });
const yesNo = field("true or false", unread(NOT_YES_NO));

/** The app's id for one purchase or one opening: the same id again is the same one. */
const requestId = (status = 400, message: string | null = SPEND_RETRY) => field("8 to 64 letters, digits, - or _", refused([...NOT_TEXT, "", "short", LONG, "has a space in it"], status, message));
/** The price the app showed: anything but today's is refused with today's, and nothing is charged. */
const shownPrice = field("today's price, as the page showed it", refused([...NOT_A_NUMBER, 1, -5, 1.5, 1e300, TOO_BIG], 409, null));

/** The champions the app worked its odds out from: any but the ones on sale are refused, and nothing is charged. */
const shownChampions = field("the champions on sale, in any order", refused([null, true, 5, "", "ninja", [], {}, ["ninja"], [null], [["ninja"]], [{}], LONG], 409, PAGE_TOO_OLD));

const none = (message: string, status = 400) => refused([...NOT_TEXT, "", "x", LONG, "__proto__"], status, message);
const badTower = TOWER_LINES.bad;
const towerKind = field('"solo" or "party"', refused([null, true, 5, "", "both", [], {}], 400, badTower));
const playerId = field("a player's id: 1 to 64 letters, digits, - or _", refused([...NOT_TEXT, "", LONG], 400, "Bad request"));
const newPassword = field("a password long enough, not too long and not a common one", refused([...NOT_TEXT, "", "short", LONG, "password123"], 400, null));
/** Whose session or account ends: the page's own. */
const ownAccount = field("the account's own id", refused([...NOT_TEXT, "", "someone-else", LONG], 409, SERVER_LINES.otherAccount));
const gone: Answer = [404, SERVER_LINES.partyClosed];
const hidden: Answer = [404, "Not found"];

export const ROUTES: Row[] = [
  // ---------------- Signing in, and the few things a guest's device needs ----------------
  { method: "GET", path: "/api/status", who: "anyone" },
  { method: "GET", path: "/api/auth/config", who: "anyone" },
  {
    method: "POST", path: "/api/auth/signup", who: "anyone", body: { name: "@name", password: "a long password" },
    fields: {
      name: field("a username nobody has, without an @", refused([...NOT_TEXT, ""], 400, null), refused(["a@b"], 400, SIGN_UP_LINES.noAt)),
      password: newPassword,
      email: field("an email address, or nothing", unread([...NOT_TEXT, ""]), refused(["x", LONG], 400, SIGN_UP_LINES.badEmail)),
    },
  },
  {
    method: "POST", path: "/api/auth/password", who: "anyone", body: { who: "@email", password: "not the password" }, ok: 400,
    fields: {
      who: field("a username or an email address", refused([...NOT_TEXT, ""], 400, SIGN_UP_LINES.noWho)),
      password: field("the account's password", refused([null, ""], 400, SIGN_UP_LINES.noPassword), refused([true, 5, [], ["x"], {}, LONG], 400, SIGN_UP_LINES.wrong)),
    },
  },
  // (Only in the step a proven address starts, which this request isn't in: its fields are in sign-up.test.ts.)
  { method: "POST", path: "/api/auth/claim", who: "anyone", body: { name: "@name" }, ok: 409 },
  {
    method: "POST", path: "/api/auth/email/start", who: "anyone", body: { email: "@email" },
    fields: { email: field("an email address", refused([...NOT_TEXT, "", "x", LONG], 400, null)) },
  },
  {
    method: "POST", path: "/api/auth/email/verify", who: "anyone", body: { email: "@email", code: "000000" }, ok: 400,
    fields: {
      email: field("an email address", refused([...NOT_TEXT, "", "x", LONG], 400, null)),
      code: field("the 6 digits from the email", refused([...NOT_TEXT, "", "12345", LONG], 400, null)),
    },
  },
  { method: "GET", path: "/api/auth/google/start", who: "anyone", ok: 503 },
  { method: "GET", path: "/api/auth/google/callback", who: "anyone", ok: 503 },
  { method: "POST", path: "/api/auth/guest-start", who: "anyone", body: {} },
  { method: "POST", path: "/api/auth/logout", who: "player", body: { user: "@me" }, signedOut: [401, SERVER_LINES.noAccount], fields: { user: ownAccount } },
  { method: "POST", path: "/api/auth/logout/everywhere", who: "player", body: { user: "@me" }, signedOut: [401, SERVER_LINES.noAccount], fields: { user: ownAccount } },
  { method: "GET", path: "/api/me", who: "anyone" },
  { method: "POST", path: "/api/me", who: "anyone", body: {} },
  {
    method: "POST", path: "/api/problems", who: "anyone", body: { kind: "errors", diag: { version: "test", screen: "home", ua: "test" }, errors: [{ kind: "error", message: "boom", stack: "" }] },
    fields: { kind: field('"errors", or from an account "bug", "feedback" or "idea"', refused([...NOT_TEXT, "", "x", LONG], 400, null)) },
  },
  {
    method: "POST", path: "/api/contact", who: "anyone", body: { topic: "other", message: "Hello", email: "@email" },
    fields: {
      topic: field("one of the form's topics", refused([...NOT_TEXT, "", "x", LONG, "__proto__"], 400, SERVER_LINES.contactTopic)),
      message: field("what they write (longer is cut)", refused([...NOT_TEXT, "", "  "], 400, SERVER_LINES.contactEmpty)),
      lang: field("the language the app is in", unread([...NOT_TEXT, "", "x", LONG])),
    },
  },
  { method: "GET", path: "/api/lobby/:lobby", who: "anyone" },

  // ---------------- Your profile and settings ----------------
  {
    method: "PATCH", path: "/api/me", who: "player", body: { name: "@name", pawn: "white", chatOn: true },
    fields: {
      name: field("1 to 16 characters shown (longer is cut), none of the words the filter refuses", unread([null, true, 5, [], {}]), refused([""], 400, "Type a name first.")),
      icon: field("one of the icons, or a small drawn PNG", unread([...NOT_TEXT, "", "x", LONG])),
      pawn: field('"white" or "black"', refused([...NOT_TEXT, "", "red", LONG], 400, SERVER_LINES.pickColor)),
      chatOn: yesNo,
      emails: field("{updates, offers}, each true or false", unread([null, true, 5, "x", [], { updates: "yes", offers: 1 }])),
    },
  },
  {
    method: "POST", path: "/api/me/name", who: "player", body: { name: "@name" },
    fields: { name: field("a username nobody has, without an @", refused([...NOT_TEXT, ""], 400, null), refused(["a@b"], 400, SIGN_UP_LINES.noAt)) },
  },
  {
    // (Asked by an account without an email; the code is wrong.)
    method: "POST", path: "/api/me/email", who: "player", body: { email: "@email", code: "000000", user: "@me" }, ok: 400,
    fields: {
      email: field("an email address", refused([...NOT_TEXT, "", "x", LONG], 400, SERVER_LINES.enterCode)),
      code: field("the code from the email", refused([...NOT_TEXT, "", "12345", LONG], 400, null)),
      user: ownAccount,
    },
  },
  {
    method: "POST", path: "/api/me/password", who: "player", body: { password: "a long password", user: "@me" }, first: [["POST", "/api/me/name", { name: "@name" }]],
    fields: { password: newPassword, user: ownAccount },
  },
  {
    method: "POST", path: "/api/me/flag", who: "player", body: { show: true, country: "US" },
    fields: { show: yesNo, country: field("a country code from the list", refused([...NOT_TEXT, "", "ZZ", LONG], 400, SERVER_LINES.pickCountry)) },
  },
  {
    method: "POST", path: "/api/me/puzzles", who: "player", body: { hidden: true },
    fields: { hidden: field("true or false", refused(NOT_YES_NO, 400, SERVER_LINES.nothingToChange)) },
  },
  {
    method: "POST", path: "/api/me/points-back", who: "player", body: { upTo: 1 },
    fields: { upTo: field("the notice's number", refused(["x", {}, ["x"], TOO_BIG], 400, "Which notice?")) },
  },
  { method: "GET", path: "/api/me/data", who: "player", fields: { "?user": field("the account's own id, or none", refused(["", "someone-else", LONG], 409, SERVER_LINES.otherAccount)) } },
  { method: "POST", path: "/api/me/delete", who: "player", body: { confirm: "delete", user: "@me" }, fields: { confirm: field('"delete"', refused([...NOT_TEXT, "", "yes", LONG], 400, SERVER_LINES.confirmDelete)), user: ownAccount } },

  // ---------------- The shop and the locker ----------------
  { method: "GET", path: "/api/shop", who: "player" },
  { method: "POST", path: "/api/shop/buy", who: "player", body: { item: "@board", price: "@boardPrice" }, fields: { item: field("an item in the shop", none("That item isn't in the shop.")), price: shownPrice } },
  { method: "POST", path: "/api/shop/equip", who: "player", body: { item: "king-holy" }, fields: { item: field("an item you own", none("That item isn't in the shop.")) } },
  {
    method: "POST",
    path: "/api/shop/board",
    who: "player",
    body: { place: "both", item: "random" },
    fields: { place: field("w, b or both", none("That item isn't in the shop.")), item: field("a board you own, random or null (your device's)", refused([7, {}, ["random"], "", "nope", LONG], 400, "That item isn't in the shop.")) },
  },
  { method: "POST", path: "/api/shop/board-off", who: "player", body: {} },
  { method: "POST", path: "/api/shop/key", who: "player", body: { request: "request-key-1", price: "@keyPrice" }, fields: { request: requestId(), price: shownPrice } },
  { method: "POST", path: "/api/shop/crate", who: "player", body: { offer: "boss", request: "request-crate-1", price: "@cratePrice" }, fields: { offer: field("one of the shop's crate offers", none("That isn't on sale yet.")), request: requestId(), price: shownPrice } },
  { method: "POST", path: "/api/shop/champion", who: "player", body: { request: "request-champ-1", price: "@championPrice", champions: "@champions" }, fields: { request: requestId(), price: shownPrice, champions: shownChampions } },
  { method: "POST", path: "/api/shop/forge", who: "player", body: { request: "request-forge-1", price: 1 }, ok: 403 },
  { method: "POST", path: "/api/shop/boss-crate", who: "player", body: { crate: "@bossCrate", way: "tokens", request: "request-bcrate-1" }, ok: 400, fields: { crate: field("a boss's crate", none("No such crate.")) } },
  { method: "POST", path: "/api/shop/claw", who: "player", body: { boss: "@boss", request: "request-claw-1" }, ok: 400, fields: { boss: field("a boss with a crate", none("No such crate.")), request: requestId(400, "No play to make.") } },
  {
    method: "POST", path: "/api/shop/champion-on", who: "player", body: { champion: null },
    fields: { champion: field("a champion you own, or null for none", refused([true, 5, "", "x", LONG, [], {}], 400, "You don't have that champion in that color.")) },
  },
  { method: "POST", path: "/api/shop/capsule", who: "player", body: {}, ok: 400 },
  { method: "POST", path: "/api/shop/capsule/shown", who: "player", body: {} },
  {
    method: "POST", path: "/api/shop/chat", who: "player", body: { lines: [], emoji: [] },
    fields: { lines: field("a list of quick lines you own", unread([null, true, 5, "x", {}, [null, 5, "x"]])), emoji: field("a list of emoji you own", unread([null, true, 5, "x", {}, [null, 5, "x"]])) },
  },
  { method: "GET", path: "/api/locker", who: "player" },
  { method: "GET", path: "/api/scoresheets?game=ABCDE", who: "player", fields: { "?game": field("the code of a game of yours", unread(["", "x", LONG])) } },
  { method: "POST", path: "/api/locker/open", who: "player", body: { crate: "@crate", request: "request-open-1" }, first: [["POST", "/api/shop/key", { request: "request-key-2", price: "@keyPrice" }]], fields: { crate: field("a crate you have", none("No such crate.")) } },
  { method: "POST", path: "/api/locker/boost", who: "player", body: { request: "request-boost-1" }, ok: 400, fields: { request: field("8 to 64 letters, digits, - or _ (an older app sends none)", refused([...NOT_TEXT, "", LONG], 400, null)) } },
  { method: "POST", path: "/api/locker/pick", who: "player", body: { crate: "@bossCrate", request: "request-pick-1" }, ok: 400, fields: { crate: field("a boss's crate", none("No such crate.")) } },
  { method: "POST", path: "/api/locker/forge-crate/seen", who: "player", body: {} },
  { method: "POST", path: "/api/locker/welcome/seen", who: "player", body: {} },
  { method: "POST", path: "/api/locker/equip", who: "player", body: { slot: "head", item: null }, fields: { slot: field("one of the locker's slots", none("No such slot.")), item: field("an item you own for that slot, or null", refused([true, 5, "x", LONG, {}], 400, null)) } },
  { method: "POST", path: "/api/locker/delete", who: "player", body: { items: ["x"] }, fields: { items: field("a list of your items' ids", refused([null, true, 5, "x", [], [null], {}], 400, "No such items.")) } },
  { method: "POST", path: "/api/locker/forge", who: "player", by: "boss", body: { forge: "x", item: "x", replace: [] }, others: [403, null], ok: 409, fields: { forge: field("a Forge of yours", refused([...NOT_TEXT, "", LONG], 400, null)), item: field("a copy of yours", refused([...NOT_TEXT, "", LONG], 400, null)) } },
  { method: "POST", path: "/api/locker/grant", who: "admin", body: { keys: 1, request: "request-grant-1" }, stale: "in", fields: { keys: field("a whole number from 1 (more than a grant's most is cut to it)", refused([true, "x", -1, 0, TOO_BIG, {}], 400, "Nothing to give."), unread([1e300])) } },
  { method: "POST", path: "/api/locker/grant/snowman", who: "admin", body: {}, stale: "in" },

  // ---------------- Buying coins, and refunds ----------------
  { method: "GET", path: "/api/buy", who: "player" },
  { method: "GET", path: "/api/buy/purchases", who: "player" },
  { method: "POST", path: "/api/buy/heads-up", who: "player", body: {} },
  { method: "POST", path: "/api/buy/tap", who: "player", body: {} },
  { method: "POST", path: "/api/buy/notice", who: "player", body: {} },
  { method: "POST", path: "/api/buy/band", who: "player", body: { band: "18+" }, ok: 409, fields: { band: field("one of the age answers", none(BUY_LINES.answer)) } },
  // (Asked with an id that's too short: an order asked right goes on to Stripe, which the payments' own tests play.)
  { method: "POST", path: "/api/buy/checkout", who: "player", body: { pack: "@pack", cents: "@packCents", request: "short" }, ok: 400, fields: { pack: field("one of the packs", refused([...NOT_TEXT, "", LONG], 409, "That coin pack isn't sold.")), cents: field("the pack's price, as the page showed it", refused([...NOT_A_NUMBER, 0, -1, 1, 1e300, TOO_BIG], 409, BUY_LINES.priceChanged)) } },
  { method: "POST", path: "/api/buy/paid", who: "player", body: { session: "x" }, fields: { session: field("a checkout of yours (another: nothing to say)", unread([...NOT_TEXT, "", LONG])) } },
  { method: "POST", path: "/api/buy/refund", who: "player", body: { order: "ABCDEF" }, ok: 409, fields: { order: field("an order of yours", refused([...NOT_TEXT, "", LONG], 409, null)) } },
  {
    method: "POST", path: "/api/buy/refund/comment", who: "player", body: { order: "ABCDEF", comment: "hi" }, ok: 400,
    fields: { comment: field("1 to 500 characters", refused([...NOT_TEXT, ""], 400, "Write something first, or close this."), refused([LONG], 400, "Please keep it under 500 characters.")) },
  },
  { method: "POST", path: "/api/buy/return", who: "player", body: { item: "x" }, ok: 409, fields: { item: field("a copy of yours bought with coins", refused([...NOT_TEXT, "", LONG], 409, null)) } },
  { method: "POST", path: "/api/buy/fake", who: "test", body: { pack: "x" }, ok: 409, others: hidden },
  { method: "POST", path: "/api/stripe/webhook", who: "machine", body: {}, others: [400, "Bad signature."] },

  // ---------------- Reports, chat and the town ----------------
  {
    method: "POST", path: "/api/report", who: "player", body: { target: "@bob", reason: "Cheating" },
    fields: { target: field("another player's id", none("No such player.")), reason: field("one of the reasons listed", none("Pick a reason.")) },
  },
  {
    method: "POST", path: "/api/chat", who: "player", body: { text: "hello" },
    fields: { text: field("1 to 80 characters", refused(NOT_TEXT, 400, "Only the preset lines can go in the chat."), refused([""], 400, "Type a message first."), refused([LONG], 400, "Messages are at most 80 characters.")) },
  },
  { method: "POST", path: "/api/chat/notice", who: "player", body: {} },
  { method: "GET", path: "/api/chat/icon/none", who: "player", ok: 404 },
  {
    method: "POST", path: "/api/town/chat", who: "player", body: { text: "hello" },
    fields: { text: field("1 to 80 characters", refused([...NOT_TEXT, ""], 400, "Type a message first."), refused([LONG], 400, "Messages are at most 80 characters.")) },
  },
  { method: "POST", path: "/api/town/chat/remove", who: "admin", body: { n: 999 }, stale: "in", ok: 404, others: [403, "Only a moderator can do that."], fields: { n: field("a line's number", refused([null, "x", 0, -1, 1.5, 1e300, TOO_BIG, {}], 400, "No such line.")) } },
  { method: "POST", path: "/api/town/here", who: "player", body: { leave: true }, fields: { leave: field("true, or a beat with a place in the town", refused([null, 5, "x", [], {}], 400, "Not a beat."), refused([LONG], 413, "Too big.")) } },
  { method: "POST", path: "/api/town/hidden", who: "player", body: { action: "look" }, fields: { action: field("one of the room's actions", refused([...NOT_TEXT, "", "x"], 400, "No such action."), refused([LONG], 413, "Too big.")) } },
  { method: "GET", path: "/api/live", who: "player" },
  { method: "GET", path: "/api/profile/:bob", who: "player" },
  { method: "GET", path: "/api/ladder?mode=1v1", who: "player", fields: { "?mode": field("a ladder that is open", refused(["", "x"], 404, SERVER_LINES.noLadder)) } },

  // ---------------- Friends ----------------
  { method: "GET", path: "/api/friends", who: "player" },
  { method: "GET", path: "/api/friends/online", who: "player" },
  { method: "GET", path: "/api/friends/search?q=bob", who: "player", fields: { "?q": field("a name to look for", unread(["", LONG])) } },
  { method: "POST", path: "/api/friends/request", who: "player", body: { id: "@bob" }, fields: { id: playerId } },
  { method: "POST", path: "/api/friends/answer", who: "player", body: { id: "@bob", accept: true }, ok: 404, fields: { id: playerId } },
  { method: "POST", path: "/api/friends/cancel", who: "player", body: { id: "@bob" }, fields: { id: playerId } },
  { method: "POST", path: "/api/friends/remove", who: "player", body: { id: "@bob" }, fields: { id: playerId } },
  { method: "POST", path: "/api/friends/block", who: "player", body: { id: "@cy" }, fields: { id: playerId } },
  { method: "POST", path: "/api/friends/unblock", who: "player", body: { id: "@cy" }, fields: { id: playerId } },
  { method: "POST", path: "/api/friends/dismiss", who: "player", body: { id: "@bob" }, fields: { id: playerId } },
  {
    method: "POST", path: "/api/friends/invite", who: "player", body: { id: "@bob", kind: "squads", code: "ABCDE" },
    fields: {
      id: playerId,
      kind: field("a kind of game", refused([...NOT_TEXT, "", "x", LONG], 400, "Bad request")),
      code: field("a game's code: 5 letters or digits", refused([...NOT_TEXT, "", "ABCD", "abc-e", LONG], 400, "Bad request")),
    },
  },
  {
    method: "POST", path: "/api/friends/settings", who: "player", body: { invites: "friends", showOnline: true, dnd: false },
    fields: { invites: field('"friends", "anyone" or "nobody"', unread([...NOT_TEXT, "", "x", LONG])), showOnline: yesNo, dnd: yesNo },
  },

  // ---------------- Trades ----------------
  { method: "GET", path: "/api/trades", who: "player" },
  { method: "POST", path: "/api/trades", who: "player", by: "trader", body: { with: "@ann" }, ok: 403, fields: { with: field("a friend's id", refused(NOT_TEXT, 400, "Bad request")) } },
  { method: "GET", path: "/api/trades/:trade", who: "owner", by: "trader", others: [404, TRADE_LINES.gone] },
  { method: "GET", path: "/api/trades/:trade/pulse", who: "owner", by: "trader", others: [404, TRADE_LINES.gone] },
  {
    method: "PUT", path: "/api/trades/:trade", who: "owner", by: "trader", body: { version: "@tradeVersion", give: [], get: [] }, others: [404, TRADE_LINES.gone],
    fields: {
      give: field("a list of your copies' ids (null: none)", unread([null]), refused([true, 5, "x", {}, [5]], 400, null)),
      get: field("a list of your friend's copies' ids (null: none)", unread([null]), refused([true, 5, "x", {}, [5]], 400, null)),
      version: field("the version on screen", refused([...NOT_A_NUMBER, 1.5, 99], 409, null)),
    },
  },
  { method: "POST", path: "/api/trades/:trade/ready", who: "owner", by: "trader", body: { version: "@tradeVersion", ready: false }, others: [404, TRADE_LINES.gone], fields: { version: field("the version on screen", refused([...NOT_A_NUMBER, 1.5, 99], 409, null)) } },
  { method: "POST", path: "/api/trades/:trade/confirm", who: "owner", by: "trader", body: { version: "@tradeVersion" }, others: [404, TRADE_LINES.gone], ok: 409, fields: { version: field("the version you see", refused([...NOT_A_NUMBER, 0, -1, 1.5, 99, TOO_BIG], 409, null)) } },
  // (No check is due on it, so each answers that: the code itself is trades.test.ts's.)
  { method: "POST", path: "/api/trades/:trade/code", who: "owner", by: "trader", body: {}, others: [404, TRADE_LINES.gone], ok: 409 },
  { method: "POST", path: "/api/trades/:trade/check", who: "owner", by: "trader", body: { code: "123456" }, others: [404, TRADE_LINES.gone], ok: 409, fields: { code: field("the emailed code", refused([5, "x"], 409, TRADE_LINES.noCheck)) } },
  { method: "POST", path: "/api/trades/:trade/cancel", who: "owner", by: "trader", body: {}, others: [404, TRADE_LINES.gone] },

  // ---------------- Solo games: results, XP, boss tokens, quests, the tutorials ----------------
  {
    method: "POST", path: "/api/results", who: "player", body: { mode: "boss", placement: 1, players: 1, moves: 5 },
    fields: {
      placement: field("a place in the match: a whole number from 1 to `players`", refused([...NOT_A_NUMBER, 0, -1, 1.5, 2, 1e300, TOO_BIG], 400, "Bad result")),
      players: field("how many played: a whole number from 1 to 100", refused([...NOT_A_NUMBER, 0, -1, 1.5, 101, 1e300, TOO_BIG], 400, "Bad result")),
      mode: field('"boss" or "crowd"; anything else is Classic', unread([...NOT_TEXT, "x", LONG])),
      moves: field("your moves: 0 to 10,000 (more is cut)", unread([...NOT_A_NUMBER, TOO_BIG])),
      avgScore: field("a number", unread([...NOT_A_NUMBER, TOO_BIG])),
      rating: field("a number", unread([...NOT_A_NUMBER, TOO_BIG])),
      bestMove: field("a move's name", unread([...NOT_TEXT, LONG])),
      team: field('"w" or "b"', unread([...NOT_TEXT, "x", LONG])),
      bossId: field("a boss's id", unread([...NOT_TEXT, "x", LONG])),
      bossElo: field("one of the difficulties", unread([...NOT_A_NUMBER, 5, TOO_BIG])),
      game: field("the id its start gave", unread([...NOT_TEXT, "", "x", LONG])),
      log: field("the game's record", unread([null, true, 5, "x", [], {}])),
    },
  },
  { method: "GET", path: "/api/xp?game=ABCDE", who: "player", fields: { "?game": field("a game's code", unread(["", "x", LONG])) } },
  { method: "POST", path: "/api/xp/solo/start", who: "player", body: { mode: "boss" }, fields: { mode: field('"boss", "crowd" or "classic"', unread([...NOT_TEXT, "x", LONG])), unsent: field("a game's id", unread([...NOT_TEXT, "x", LONG])), xpgame: field("minutes (a test switch)", unread([...NOT_A_NUMBER, 5, TOO_BIG])) } },
  { method: "POST", path: "/api/xp/solo/real", who: "player", body: { game: "x", mode: "boss", players: 1 }, fields: { players: field("a number", refused([...NOT_A_NUMBER, TOO_BIG], 400, "Bad game")) } },
  { method: "POST", path: "/api/xp/solo/forfeit", who: "player", body: { game: "x" }, fields: { game: field("a game of yours", unread([...NOT_TEXT, "", LONG])) } },
  { method: "POST", path: "/api/xp/test", who: "test", body: { xp: 100 }, others: [403, "Not allowed"], fields: { xp: field("a whole number from 0", refused([true, "x", -1, 1.5, TOO_BIG, {}], 400, "Bad XP")) } },
  { method: "POST", path: "/api/boss/solo/start", who: "player", body: {}, fields: { town: field("a boss's id", unread([...NOT_TEXT, "x", LONG])) } },
  { method: "POST", path: "/api/boss/solo/finish", who: "player", body: { battle: "x", outcome: "won", moves: 5 }, fields: { battle: field("a battle of yours", unread([...NOT_TEXT, LONG])), outcome: field('"won", "lost", "drew" or "surrendered"', unread([...NOT_TEXT, "x", LONG])), moves: field("0 to 999", unread([...NOT_A_NUMBER, -1, 1.5, 1000, TOO_BIG])) } },
  { method: "GET", path: "/api/boss/token?battle=x", who: "player", fields: { "?battle": field("a battle of yours", unread(["", LONG])) } },
  { method: "GET", path: "/api/quests", who: "player" },
  { method: "POST", path: "/api/quests/reroll", who: "player", body: { quest: "@quest" }, first: [["GET", "/api/quests"]], fields: { quest: field("one of today's quests", none("That quest can't be swapped now.", 409)) } },
  { method: "POST", path: "/api/quests/test", who: "test", body: { quests: "x" }, ok: 400, others: [403, "Not allowed"] },
  { method: "POST", path: "/api/tutorial/start", who: "admin", body: { part: "@part", user: "@me" }, stale: "in", fields: { part: field("one of the tutorials", none("Bad part")), user: field("your own id", none(SERVER_LINES.otherAccount, 409)) } },
  { method: "POST", path: "/api/tutorial/finish", who: "admin", body: { part: "@part", user: "@me" }, stale: "in", fields: { part: field("one of the tutorials", none("Bad part")), user: field("your own id", none(SERVER_LINES.otherAccount, 409)) } },
  { method: "POST", path: "/api/engine/score", who: "player", body: { fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", moves: ["e2e4"], boards: 1 }, ok: 503, fields: { fen: field("a position the engine takes", refused([...NOT_TEXT, "", "x"], 400, "Bad request")), moves: field("1 to 8 moves", refused([null, true, 5, "e2e4", [], [5], {}], 400, "Bad request")), boards: field("1 to 8", unread([null, "x", -5, 1e300, {}])) } },
  { method: "POST", path: "/api/engine/ping", who: "player", body: {} },

  // ---------------- The Battle Tower and the Holiday Dungeon ----------------
  { method: "GET", path: "/api/tower", who: "player" },
  { method: "POST", path: "/api/tower/run", who: "player", body: { kind: "solo" }, fields: { kind: towerKind, confirm: field("true", unread([])) } },
  { method: "POST", path: "/api/tower/end", who: "player", body: { kind: "solo" }, first: [["POST", "/api/tower/run", { kind: "solo" }]], fields: { kind: towerKind } },
  { method: "POST", path: "/api/tower/floor/start", who: "player", body: { kind: "solo", device: "x" }, first: [["POST", "/api/tower/run", { kind: "solo" }]], fields: { kind: towerKind, device: field("this device's id", unread([...NOT_TEXT, "", LONG])) } },
  { method: "POST", path: "/api/tower/floor/finish", who: "player", body: { fight: "x", outcome: "won" }, ok: 400, fields: { fight: field("the floor under way", none(badTower)), outcome: field("how it ended", none(badTower)), kind: towerKind } },
  { method: "POST", path: "/api/tower/stop", who: "player", body: { kind: "solo" }, fields: { kind: towerKind, moves: field("a number", unread([...NOT_A_NUMBER, -1, TOO_BIG])) } },
  { method: "POST", path: "/api/tower/farewell", who: "player", body: { boss: "x" }, fields: { boss: field("a boss you met", unread([...NOT_TEXT, "", LONG])) } },
  { method: "POST", path: "/api/tower/notice", who: "player", body: {} },
  { method: "POST", path: "/api/tower/item/use", who: "player", body: { fight: "x", item: "x" }, ok: 400, fields: { fight: field("the floor under way", none(badTower)), item: field("an item you hold", none(badTower)), kind: towerKind } },
  { method: "GET", path: "/api/tower/shop", who: "player" },
  { method: "POST", path: "/api/tower/shop/visit", who: "player", body: {} },
  { method: "POST", path: "/api/tower/shop/buy", who: "player", body: { item: "@towerItem", roll: 0, draw: 0, request: "request-tower-1" }, ok: 409, fields: { item: field("one of the shop's items", none(badTower)), request: requestId(400, badTower) } },
  { method: "POST", path: "/api/tower/shop/refresh", who: "player", body: { roll: 0 }, ok: 409, fields: { roll: field("the shelf's number", refused([...NOT_A_NUMBER, -1, 1.5, TOO_BIG], 400, badTower)) } },
  { method: "POST", path: "/api/tower/shop/sell", who: "player", body: { item: "@towerItem", request: "request-tower-2" }, ok: 409, fields: { item: field("an item you hold", none(badTower)), request: requestId(400, badTower) } },
  { method: "POST", path: "/api/tower/admin/floor", who: "admin", body: { floor: 5 }, stale: "in", fields: { floor: field("a floor of the tower", refused([...NOT_A_NUMBER, 0, -1, 1.5, 1e300, TOO_BIG], 400, null)) } },
  { method: "GET", path: "/api/tower/parties", who: "player" },
  { method: "GET", path: "/api/dungeon/run?dungeon=x", who: "player", ok: 400 },
  { method: "POST", path: "/api/dungeon/run", who: "player", body: { dungeon: "x", run: {}, savedAt: 1 }, ok: 400, fields: { dungeon: field("the dungeon that's open", refused([...NOT_TEXT, "", LONG], 400, null)) } },
  { method: "GET", path: "/api/dungeon/santa", who: "player" },
  { method: "POST", path: "/api/dungeon/santa", who: "player", body: { run: "x" } },
  { method: "GET", path: "/api/dungeon/snowman", who: "player" },
  { method: "POST", path: "/api/dungeon/snowman", who: "player", body: {}, ok: 403 },
  { method: "POST", path: "/api/dungeon/snowman/wall", who: "player", body: {}, ok: 409 },
  { method: "POST", path: "/api/dungeon/snowman/shown", who: "player", body: {} },

  // ---------------- Playing online: queues, parties, lobbies ----------------
  { method: "POST", path: "/api/play?mode=crowd&type=default", who: "player", body: {}, fields: { "?mode": field('"raid"; anything else is 50 v 50', unread(["", "x", LONG])), "?type": field('"botsoff"; anything else is the usual queue', unread(["", "x"])), "?ticket": field("your place in line: 8 to 64 letters, digits, - or _", unread(["", "x", LONG])), "?from": field("a lobby you're leaving", refused(["x", "ABCDE", LONG], 409, SERVER_LINES.lobbyStarted)) } },
  { method: "POST", path: "/api/lobby?mode=crowd", who: "player", body: {}, fields: { "?mode": field('"crowd", "raid" or "classic"', unread(["", "x", LONG])), "?boss": field("a boss's id", unread(["", "x", LONG])) } },
  { method: "GET", path: "/api/lobby/:lobby/ws", who: "player", ok: 426 },
  { method: "POST", path: "/api/boss/party", who: "player", body: {} },
  { method: "GET", path: "/api/boss/party/:party", who: "player" },
  { method: "GET", path: "/api/boss/party/:party/ws", who: "player", ok: 426 },
  { method: "POST", path: "/api/crowd/party", who: "player", body: {} },
  { method: "GET", path: "/api/crowd/party/:party", who: "player", ok: gone[0] },
  { method: "POST", path: "/api/tower/party", who: "player", body: {} },
  { method: "GET", path: "/api/tower/party/:party", who: "player", ok: gone[0] },
  { method: "POST", path: "/api/squads/play", who: "player", body: {}, fields: { "?ticket": field("your place in line", unread(["", "x", LONG])) } },
  { method: "POST", path: "/api/squads/party", who: "player", body: {} },
  { method: "GET", path: "/api/squads/party/:party", who: "player" },
  { method: "GET", path: "/api/squads/party/:party/ws", who: "player", ok: 426 },
  { method: "GET", path: "/api/squads/lobby/:lobby", who: "player" },
  { method: "GET", path: "/api/squads/lobby/:lobby/ws", who: "player", ok: 426 },
  { method: "POST", path: "/api/squads/lobby", who: "admin", body: {}, stale: "in" },
  { method: "POST", path: "/api/1v1/play", who: "player", body: {}, fields: { "?clock": field("seconds (a test switch)", unread(["", "x", "-5", "5"])), "?search": field("this app's search", unread(["", "x", LONG])) } },
  { method: "POST", path: "/api/1v1/cancel?ticket=ticket-0001", who: "player", body: {}, fields: { "?ticket": field("your place in line", unread(["", "x", LONG])) } },
  {
    method: "POST", path: "/api/1v1/judge", who: "owner", body: { game: "@duel", reports: {} }, others: hidden,
    fields: { game: field("a game of yours", refused([null, true, 5, [], {}], 400, "Bad request"), refused(["", "x", LONG], 404, "Not found")), reports: field("this device's numbers, by move", refused([null, true, 5, "x"], 400, "Bad request")) },
  },
  { method: "GET", path: "/api/1v1/games/:duel.pgn", who: "owner", others: [404, SERVER_LINES.movesGone] },
  { method: "GET", path: "/api/1v1/game/:lobby", who: "player" },
  { method: "GET", path: "/api/1v1/game/:lobby/ws", who: "player", ok: 426 },
  { method: "GET", path: "/api/autochess/open", who: "player" },
  { method: "POST", path: "/api/autochess/play", who: "tester", body: {}, others: [403, SERVER_LINES.autochessClosed], fields: { "?invite": field("an invite's code", unread(["x", LONG])) } },
  { method: "POST", path: "/api/autochess/cancel?ticket=ticket-0001", who: "player", body: {} },
  { method: "GET", path: "/api/autochess/game/:lobby", who: "owner", others: [403, SERVER_LINES.othersGame] },
  { method: "GET", path: "/api/autochess/game/:lobby/ws", who: "player", ok: 426 },

  // ---------------- The Weekly Cup ----------------
  { method: "GET", path: "/api/events", who: "player" },
  { method: "GET", path: "/api/events/past", who: "player" },
  { method: "GET", path: "/api/events/featured", who: "player" },
  { method: "GET", path: "/api/events/:cup", who: "player" },
  { method: "POST", path: "/api/events/chest/open", who: "player", body: {}, ok: 404 },
  { method: "POST", path: "/api/events/prizes/seen", who: "player", body: {} },
  { method: "POST", path: "/api/events/:cup/register", who: "player", body: {}, ok: 403 },
  { method: "POST", path: "/api/events/:cup/unregister", who: "player", body: {} },
  { method: "POST", path: "/api/events/:cup/checkin", who: "player", body: {} },
  { method: "POST", path: "/api/events/:cup/back", who: "player", body: {} },
  { method: "POST", path: "/api/events/:cup/withdraw", who: "player", body: {} },
  { method: "POST", path: "/api/events/:cup/wake", who: "test", body: {}, others: hidden },

  // ---------------- The admins' own ----------------
  { method: "GET", path: "/admin/fairplay", who: "admin" },
  { method: "GET", path: "/admin/fairplay/pool.json", who: "admin" },
  { method: "GET", path: "/admin/fairplay/find?q=:bob", who: "admin", ok: 303, fields: { "?q": field("a player's id or their profile's link", refused(["", "a b", LONG], 404, "Not found")) } },
  { method: "GET", path: "/admin/fairplay/case/:bob", who: "admin" },
  { method: "POST", path: "/admin/fairplay/case/:bob", who: "admin", form: true, body: { action: "x" }, ok: 303, fields: { action: field("one of the page's buttons", refused(["", "x", LONG], 303, null)) } },
  { method: "POST", path: "/admin/fairplay/looked", who: "admin", form: true, body: { list: "many", id: ":bob", others: "x", up_to: "1" }, ok: 303, fields: { list: field("pair or many", refused(["", "x", LONG], 303, null)), id: field("an account's id", refused(["", "a b", LONG], 303, null)), others: field("the other accounts' ids", refused(["", "a b", LONG], 303, null)), up_to: field("the time of the last game the row showed", refused(["", "x", "-1", "1.5"], 303, null)) } },
  { method: "GET", path: "/api/admin/fairplay/cases", who: "admin", fields: { "?status": field("one of the lists", refused(["", "x"], 400, null)) } },
  { method: "GET", path: "/api/admin/fairplay/cases/:bob", who: "admin" },
  { method: "POST", path: "/api/admin/fairplay/cases/:bob/decision", who: "admin", body: { decision: "x", reason: "x" }, ok: 400, fields: { decision: field("one of the decisions there are", refused([...NOT_TEXT, "", LONG], 400, null)) } },
  { method: "GET", path: "/admin/payments", who: "admin" },
  { method: "GET", path: "/admin/payments/find?q=:bob", who: "admin", ok: 303 },
  { method: "GET", path: "/admin/payments/account/:bob", who: "admin" },
  { method: "POST", path: "/admin/payments/account/:bob", who: "admin", form: true, body: { action: "x" }, ok: 303, fields: { action: field("one of the page's buttons", refused(["", "x", LONG], 303, null)) } },
  { method: "GET", path: "/admin/payments/trade/:trade", who: "admin" },
  { method: "POST", path: "/admin/payments/trade/:trade", who: "admin", form: true, body: { action: "x" }, ok: 303, fields: { action: field("one of the page's buttons", refused(["", "x", LONG], 303, null)) } },
  { method: "GET", path: "/admin/ops", who: "admin" },
  { method: "GET", path: "/admin/events", who: "admin" },
  { method: "POST", path: "/admin/events/:cup/pause", who: "admin", form: true, body: {}, ok: 404 },
  { method: "GET", path: "/admin/needs", who: "admin" },
  { method: "GET", path: "/admin/needs/answered", who: "admin" },
  { method: "GET", path: "/admin/needs/message/:message", who: "admin" },
  { method: "POST", path: "/admin/needs/message/:message", who: "admin", form: true, body: { action: "x" }, ok: 303, fields: { action: field("one of the page's buttons", refused(["", "x", LONG], 303, null)) } },
  { method: "GET", path: "/admin/testers", who: "admin" },
  { method: "POST", path: "/admin/testers/add", who: "admin", form: true, body: { email: "new-tester@example.com", coins: "100", note: "" }, ok: 303, fields: { email: field("an account's email address", refused(["", "x", LONG], 303, null)), coins: field("a whole number of coins, within a grant's", refused(["x", "-1", "1.5", "1e300"], 303, null)) } },
  { method: "POST", path: "/admin/testers/remove", who: "admin", form: true, body: { tester: "x" }, ok: 303, fields: { tester: field("a tester on the list", refused(["", "x", LONG], 303, null)) } },
  { method: "GET", path: "/api/admin/health", who: "admin" },
  { method: "POST", path: "/api/admin/ledger/backfill", who: "admin", body: {} },
  { method: "POST", path: "/api/admin/payments/refund", who: "admin", body: { order: "x" }, ok: 409, fields: { order: field("an order there is", refused([...NOT_TEXT, "", LONG], 409, null)) } },
  { method: "GET", path: "/api/admin/test-ladder", who: "admin" },
  { method: "POST", path: "/api/admin/test-ladder", who: "admin", body: { on: false }, fields: { on: field("true or false", refused(NOT_YES_NO, 400, "Send {on: true} or {on: false}.")) } },
  { method: "POST", path: "/api/admin/test-ladder/reset", who: "admin", body: {}, ok: 409 },
  { method: "GET", path: "/api/admin/santa-unlock", who: "admin" },
  { method: "POST", path: "/api/admin/santa-unlock", who: "admin", body: { on: false }, fields: { on: field("true or false", refused(NOT_YES_NO, 400, "Send {on: true} or {on: false}.")) } },
  { method: "GET", path: "/api/admin/friend-bots", who: "admin", stale: "hidden" },
  { method: "GET", path: "/api/admin/test-accounts", who: "admin", stale: "hidden" },
  { method: "POST", path: "/api/admin/test-accounts", who: "admin", body: { name: "Testy" }, stale: "hidden", fields: { name: field("letters or digits, at most 16", refused([null, "", "!!!"], 400, null)) } },
  { method: "GET", path: "/api/admin/residents", who: "admin", stale: "hidden" },
  { method: "POST", path: "/api/admin/residents", who: "admin", body: { name: "Resi" }, stale: "hidden" },
  { method: "POST", path: "/api/admin/residents/beat", who: "admin", body: {}, stale: "hidden" },
  { method: "POST", path: "/api/admin/residents/roster", who: "admin", body: { count: 1 }, stale: "hidden", ok: 405 },
  // (Read by an admin, posted only by the program with its own token.)
  ...["human", "deep", "replay", "judge"].flatMap((r): Row[] => [
    { method: "GET", path: `/api/admin/residents/${r}`, who: "admin", stale: "hidden" },
    { method: "POST", path: `/api/admin/residents/${r}`, who: "admin", body: {}, stale: "hidden", ok: 405 },
  ]),

  // ---------------- The tests' own (never on the live site: no key is set there) ----------------
  { method: "GET", path: "/api/ops/stats", who: "machine", others: hidden },
  { method: "POST", path: "/api/e2e/sql", who: "machine", body: { sql: "SELECT 1" }, others: hidden },
  { method: "GET", path: "/api/e2e/sw.js", who: "machine", others: hidden },
];
