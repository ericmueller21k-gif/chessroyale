/**
 * An account's story for the Control Room (Dec 31; docs/areas/accounts.md): every change the ledger holds for it, newest first, each op one
 * plain sentence. SAYS has the sentence of each of the ledger's reasons (control-read.test.ts reads the source for them: a new reason
 * without one fails). Only reads.
 */
import { type ControlButton, type ControlPart, type ControlStory, type ControlStoryRow } from "@chessroyale/core";
import { DELETED_ID, type Sql } from "./accounts.ts";
import { CONTROL_LINES, wasLost, type LedgerRow } from "./control-acts.ts";
import { assetWords, copyName, copyWords } from "./control-words.ts";

/** What came in goes at {got}, what went out at {lost}, a trade's other player at {who}. Either one a sentence doesn't name is added after it. */
export const SAYS: Readonly<Record<string, string>> = {
  shop: "Bought {got} in the shop for {lost}.",
  bundle: "Bought a crate and key bundle, {got}, for {lost}.",
  crate: "Bought {got} for {lost}.",
  key: "Bought {got} for {lost}.",
  champion: "Bought a random champion, {got}, for {lost}.",
  "boss crate (tokens)": "Bought {got} for {lost}.",
  "boss crate (key)": "Bought {got} for {lost}.",
  reward: "Got {got} for a match.",
  drop: "Won {got} in a boss battle.",
  xp: "Got {got} for a match.",
  "xp-win": "Got {got} for a win.",
  play: "Got {got} for playing a match.",
  "play-bonus": "Got {got} as a bonus for a match.",
  "play-solo": "Got {got} for playing solo.",
  "coin-boost": "Got {got} more from a coin boost.",
  "boost open": "Opened a Coin Boost Crate and got {got}.",
  daily: "Got {got} as the daily reward.",
  "daily-key": "Got {got} with the first daily crate.",
  streak: "Got {got} for a daily streak.",
  level: "Got {got} for a new level.",
  "crate-bonus": "Got {got} from the Crate Bonus.",
  quest: "Got {got} for a quest.",
  welcome: "Earned {got}.",
  "welcome open": "Opened a Welcome Crate and got {got}.",
  "welcome chest": "Opened the Welcome Chest and got {got}.",
  "tutorial crate": "Opened a tutorial's free crate and got {got}.",
  "champion capsule": "Earned {got}.",
  "champion capsule open": "Opened a Champion Capsule and got {got}.",
  "crate open": "Opened a crate and got {got}.",
  "boss crate open": "Opened a boss crate and got {got}.",
  "boss crate pick": "Picked {got}.",
  "crates to series": "Older crates became {got}.",
  "claus crate": "Won {got}.",
  "golden present": "Won {got} from the golden present.",
  "snowman wall": "Used {lost} on the Snowman's wall.",
  claw: "Played the claw machine for {lost}.",
  event: "Won {got} in an event.",
  "event chest": "Opened a Weekly Cup chest and got {got}.",
  forge: "Earned {got}.",
  "forge use": "Used {lost} on an item.",
  "forge crate open": "Opened a Forge Crate and got {got}.",
  "tower-start": "Started a tower run with {got}.",
  "tower-floor": "Got {got} for a tower floor.",
  "tower-shop": "Bought {got} in the tower's shop for {lost}.",
  "tower-sell": "Sold {lost} in the tower's shop for {got}.",
  "tower-item": "Used {lost} in the tower.",
  "tower-item-back": "Got {got} back in the tower.",
  "tower-end": "A tower run ended, and {lost} ended with it.",
  trade: "Traded with {who}.",
  "trade-reversal": "A trade with {who} was reversed.",
  delete: "Deleted {lost}.",
  purchase: "Paid real money for {got}.",
  claim: "Claimed a purchase of {got}.",
  refund: "A purchase was refunded.",
  return: "Returned {lost} for {got}.",
  chargeback: "A payment was taken back by the bank.",
  "chargeback-undone": "A payment the bank had taken back was settled.",
  debt: "An earlier refund was still owed.",
  "admin-take": "Support took {lost}.",
  "admin grant": "We gave them {got}.",
  "beta tester": "Got {got} to start with as a beta tester.",
  gift: "We gave them {got}.",
  taken: "We took {lost}.",
  "put-back": "We put back {got}.",
  "gift-undone": "We undid a gift and took back {lost}.",
  backfill: "Held when our records began: {got}.",
  merge: "Moved between two accounts that became one.",
  erase: "The account was deleted.",
  "resident seed": "Set up as one of our own players with {got}.",
  "resident champion": "Set up as one of our own players with {got}.",
  test: "A test changed this.",
};

const PAGE = 50;
/** What a page leaves out: XP alone (nearly every match), which isn't something to have or lose. */
const SHOWN = "asset_kind <> 'xp'";
const DAY_NAME = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", timeZone: "UTC" });
const DAY_YEAR = new Intl.DateTimeFormat("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
/** "December 12", with its year when that isn't this one. */
const dayWords = (t: number, now: number) => (new Date(t).getUTCFullYear() === new Date(now).getUTCFullYear() ? DAY_NAME : DAY_YEAR).format(t);

/** Who reads it: an admin, by their own log name, or Claude (no links to pages it can't open). */
export interface Reader {
  by: string;
}
export const isProgram = (r: Reader) => !r.by.startsWith("admin:");
/** Who did an act, as this reader sees it. */
export function whoDid(by: string, reader: Reader): string {
  if (isProgram(reader)) return by === "claude" ? "Claude" : "An admin";
  return by === "claude" ? "Claude, for you" : by === reader.by ? "You" : "Another admin";
}

/** A place in a list, newest first, for its next page: "<time>.<id>" (the story's id: where the ledger keeps the op, which says nothing of it). */
export function readCursor(x: string | null): { at: number; id: string } | null {
  const m = /^(\d{1,16})\.(.{1,300})$/.exec(x ?? "");
  return m ? { at: Number(m[1]), id: m[2]! } : null;
}
export const cursorOf = (r: { at: number; id: string }) => `${r.at}.${r.id}`;

interface Look {
  id: string;
  def: string;
  color: string;
  color2: string | null;
  blemish: number;
  seed: number;
  /** In `items_gone`: it can be put back. */
  gone: number;
}

/** All a finished trade keeps of a copy. */
type Named = Pick<Look, "id" | "def" | "color"> & { gone: null };
type Looks = ReadonlyMap<string, Look | Named>;

/** "A, B and C", each part its own. */
function listed(parts: readonly ControlPart[]): ControlPart[] {
  return parts.flatMap((p, i) => (i ? [{ text: i === parts.length - 1 ? " and " : ", " }, p] : [p]));
}
/** A sentence with its places filled. */
export function sentence(says: string, got: readonly ControlPart[], lost: readonly ControlPart[], who: ControlPart): ControlPart[] {
  const fill: Record<string, readonly ControlPart[]> = { "{got}": got, "{lost}": lost, "{who}": [who] };
  const out = says.split(/(\{\w+\})/).flatMap((s): ControlPart[] => (fill[s] ? (fill[s]!.length ? listed(fill[s]!) : [{ text: "nothing" }]) : s ? [{ text: s }] : []));
  const rest = [
    ...(got.length && !says.includes("{got}") ? [{ text: " They got " }, ...listed(got)] : []),
    ...(lost.length && !says.includes("{lost}") ? [{ text: got.length && !says.includes("{got}") ? " and lost " : " They lost " }, ...listed(lost)] : []),
  ];
  return rest.length ? [...out, ...rest, { text: "." }] : out;
}

/** What hasn't changed, from the last time anything went out (XP and a purchase's own count aside). */
async function stillLines(sql: Sql, account: string, now: number): Promise<string[]> {
  const r = await sql.first<{ first: number | null; any_out: number | null; thing_out: number | null }>(
    `SELECT MIN(created_at) AS first, MAX(CASE WHEN delta < 0 AND asset_kind NOT IN ('xp', 'purchase') THEN created_at END) AS any_out,
       MAX(CASE WHEN delta < 0 AND asset_kind IN ('item', 'champion', 'shop') THEN created_at END) AS thing_out FROM ledger WHERE account = ?`,
    account,
  );
  if (!r || r.first === null) return ["Nothing has come into or left this account since our records began."];
  const began = `since our records of it began on ${dayWords(r.first, now)}`;
  if (r.any_out === null) return [`Nothing has left this account ${began}.`];
  const any = `Nothing has left this account since ${dayWords(r.any_out, now)}.`;
  if (r.thing_out === r.any_out) return [any];
  return [any, r.thing_out === null ? `No item, champion or board has left it ${began}.` : `No item, champion or board has left it since ${dayWords(r.thing_out, now)}.`];
}

/** A page of the story. null: no such account. */
export async function accountStory(sql: Sql, userId: string, reader: Reader, before: string | null, now: number): Promise<ControlStory | null> {
  const user = await sql.first<{ account: string | null }>("SELECT a.account FROM users u LEFT JOIN ledger_accounts a ON a.user_id = u.id WHERE u.id = ? AND u.id <> ?", userId, DELETED_ID);
  if (!user) return null;
  if (!user.account) return { rows: [], more: null, still: ["Nothing has come into or left this account since our records began."] };
  const account = user.account;
  const from = readCursor(before);
  const ops = await sql.all<{ id: string; at: number; place: number }>(
    `SELECT op_id AS id, MIN(created_at) AS at, MIN(rowid) AS place FROM ledger WHERE account = ?1 AND ${SHOWN} GROUP BY op_id
     ${from ? "HAVING MIN(created_at) < ?3 OR (MIN(created_at) = ?3 AND MIN(rowid) < ?4)" : ""} ORDER BY at DESC, place DESC LIMIT ?2`,
    account,
    PAGE + 1,
    ...(from ? [from.at, Number(from.id) || 0] : []),
  );
  const page = ops.slice(0, PAGE);
  const ids = JSON.stringify(page.map((o) => o.id));
  const inPage = "IN (SELECT value FROM json_each(?))";
  const [legs, logs, undone, still] = await Promise.all([
    sql.all<LedgerRow>(`SELECT op_id, leg, asset_kind, asset_id, delta, reason, source_id, created_at FROM ledger WHERE op_id ${inPage} AND account = ? ORDER BY op_id, leg`, ids, account),
    sql.all<{ id: string; by: string; act: string; why: string | null }>(`SELECT l.id, l.by, l.act, w.why FROM control_log l LEFT JOIN control_why w ON w.id = l.id WHERE l.id ${inPage}`, ids),
    sql.all<{ undoes: string }>(`SELECT undoes FROM control_log WHERE undoes ${inPage}`, ids),
    from ? [] : stillLines(sql, account, now),
  ]);
  const itemIds = JSON.stringify(legs.filter((l) => l.asset_kind === "item").map((l) => l.asset_id));
  const tradeIds = JSON.stringify(legs.filter((l) => l.reason === "trade" || l.reason === "trade-reversal").map((l) => l.source_id));
  const [looks, trades, traded] = await Promise.all([
    sql.all<Look>(
      `SELECT id, def, color, color2, blemish, seed, 0 AS gone FROM items WHERE id ${inPage} UNION ALL SELECT id, def, color, color2, blemish, seed, 1 FROM items_gone WHERE id ${inPage}`,
      itemIds,
      itemIds,
    ),
    sql.all<{ id: string; other: string; name: string | null }>(
      `SELECT t.id, CASE WHEN t.a = ?1 THEN t.b ELSE t.a END AS other, u.name FROM trades t LEFT JOIN users u ON u.id = CASE WHEN t.a = ?1 THEN t.b ELSE t.a END AND u.id <> ?3
       WHERE t.id IN (SELECT value FROM json_each(?2))`,
      userId,
      tradeIds,
      DELETED_ID,
    ),
    // (What a copy was, when whoever it went to is deleted and it with them: the trade keeps its item and color.)
    sql.all<Named>(`SELECT item_id AS id, def, color, NULL AS gone FROM trade_items WHERE item_id ${inPage}`, itemIds),
  ]);
  const look = new Map<string, Look | Named>([...traded, ...looks].map((l) => [l.id, l]));
  const trade = new Map(trades.map((t) => [t.id, t]));
  const log = new Map(logs.map((l) => [l.id, l]));
  const done = new Set(undone.map((u) => u.undoes));
  const rows = page.map((o): ControlStoryRow => {
    const mine = legs.filter((l) => l.op_id === o.id);
    const first = mine[0]!;
    if (isProgram(reader) && PAYMENT.includes(first.reason)) return { id: `payment.${o.place}`, at: o.at, says: [{ text: PAYMENT_LINE }], button: null };
    const t = trade.get(first.source_id ?? "");
    const who: ControlPart = t?.name ? { text: t.name, player: t.other } : { text: "a player whose account was deleted" };
    const act = log.get(o.id);
    return {
      id: o.id,
      at: o.at,
      says: sentence(SAYS[first.reason] ?? "Something changed.", partsOf(mine, 1, look), partsOf(mine, -1, look), who),
      ...(act ? { by: whoDid(act.by, reader), ...(act.why ? { why: act.why } : {}) } : {}),
      button: buttonOf(mine, act?.act ?? null, done.has(o.id), look, reader, userId),
    };
  });
  return { rows, more: ops.length > PAGE ? cursorOf({ at: page[page.length - 1]!.at, id: String(page[page.length - 1]!.place) }) : null, still };
}

/** What came in (1) or went out (-1) in an op: amounts of one thing together, each item its own. */
function partsOf(legs: readonly LedgerRow[], sign: 1 | -1, looks: Looks): ControlPart[] {
  const sums = new Map<string, LedgerRow>();
  for (const l of legs) {
    if (Math.sign(l.delta) !== sign) continue;
    const k = `${l.asset_kind} ${l.asset_id}`;
    sums.set(k, { ...l, delta: (sums.get(k)?.delta ?? 0) + l.delta });
  }
  return [...sums.values()].flatMap((l): ControlPart[] => {
    const it = l.asset_kind === "item" ? looks.get(l.asset_id) : undefined;
    if (it?.gone === null) return [{ text: copyName({ ...it, seed: 0 }) }];
    if (it) return [{ text: copyWords(it), copy: { def: it.def, color: it.color, ...(it.color2 ? { color2: it.color2 } : {}), blemish: it.blemish, seed: it.seed } }];
    const words = assetWords(l.asset_kind, l.asset_id, Math.abs(l.delta));
    return words ? [{ text: words }] : [];
  });
}

/** All a program is told of anything about a payment. */
const PAYMENT_LINE = "Something about a payment, which only an admin can see.";
const PAYMENT = ["purchase", "claim", "refund", "return", "chargeback", "chargeback-undone", "debt"];
/** The row's one button. An act here only says what may be done: its preview is what decides. */
function buttonOf(legs: readonly LedgerRow[], ours: string | null, undone: boolean, looks: Looks, reader: Reader, userId: string): ControlButton | null {
  const { op_id: op, reason, source_id: source } = legs[0]!;
  if (ours === "undo" && reason !== "gift-undone") return { label: "Undo", no: CONTROL_LINES.noUndo };
  if (ours !== null && reason !== "gift-undone") return undone ? { label: "Undo", no: CONTROL_LINES.undoneAlready } : { label: "Undo", act: { do: "undo", id: op } };
  if (legs.some(wasLost)) {
    const label = "Put back";
    if (undone) return { label, no: CONTROL_LINES.backAlready };
    if (legs.some((l) => l.asset_kind === "item" && looks.get(l.asset_id)?.gone !== 1)) return { label, no: CONTROL_LINES.noCopy };
    return { label, act: { do: "putBack", op } };
  }
  if (isProgram(reader)) return null;
  if ((reason === "trade" || reason === "trade-reversal") && source) return { label: "Open the trade", href: `/admin/payments/trade/${encodeURIComponent(source)}` };
  return PAYMENT.includes(reason) ? { label: "Open payments", href: `/admin/payments/account/${encodeURIComponent(userId)}` } : null;
}
