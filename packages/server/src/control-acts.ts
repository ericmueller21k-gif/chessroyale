/**
 * The Control Room's acts on one player (Dec 31; docs/decisions/2026-12-31-control-room-player-tools.md): give, take, put back what they
 * lost, and undo. Every one is a ledger op (ledger.ts), keyed by the tap's request id, with its row in `control_log` and its reason in
 * `control_why` in the same batch: a second tap, or two at once, changes nothing and answers the first one's line.
 *
 * What's given is marked as given. An item's `crate` is "gift", so no crate's count or odds sees it, and it never trades unless the admin
 * ticks it; so does what comes out of a given crate (ledger.ts giftAsset). Coins go in as earned ones (leg.coins), with no purchase, so a
 * refund or a sale never counts them, and coins a player bought are never taken here.
 *
 * Who acts: an admin, or Claude. Claude gives and puts back inside its own day's limits (settings.ts CONTROL_GIFTS) and undoes its own gifts;
 * everything else it asks for waits in `control_waiting` for an admin's yes (decideWaiting). Nothing here checks who's calling: the routes'
 * guard does, and says who (`Actor`).
 */
import {
  CONTROL_GIFTS,
  ITEM_COLORS,
  bossCrateDef,
  championAsset,
  championOfAsset,
  crateDef,
  isChroma,
  isTokenBoss,
  itemDef,
  shopItem,
  smileyExpression,
  SMILEY_EXPRESSIONS,
  type ChampionCopy,
  type ControlAct as Act,
  type ControlCounted,
  type ControlDone,
  type ControlGiven,
  type ControlHeld,
  type ControlPreview,
  type ControlTaken as Taken,
  type ControlWaiting,
} from "@chessroyale/core";
import { DELETED_ID, stmt, type Sql, type Stmt } from "./accounts.ts";
import { canTrade, giftChampions, itemColors } from "./control-catalog.ts";
import { assetWords, copyName, copyWords, num, plural } from "./control-words.ts";
import { sha256 } from "./identity.ts";
import {
  BOARD_SLOT,
  NO_BOARD,
  applyOp,
  bonusAsset,
  cond,
  giftAsset,
  leg,
  ledgerAccount,
  newId,
  requestId,
  spendLegs,
  type AssetKind,
  type Cond,
  type Leg,
  type LedgerAccount,
} from "./ledger.ts";
import { coinSplit, spendGuard } from "./purchases.ts";
import { reversalReason } from "./trade-reversal.ts";
import { takeOutOfOpenTrades } from "./trades.ts";

/** Who acts: an admin ("admin:<email>"; `past`: they said to go past a limit (an admin only); `device`, the one that approved it, for the log), or Claude. */
export type Actor = { by: string; past?: boolean; device?: string | null };
/** (Whoever isn't an admin: a program of any name gets Claude's smaller limits, never an admin's.) */
const isClaude = (a: Actor) => !a.by.startsWith("admin:");

/** The crate an item we gave is from, as `items.crate` keeps it. */
export const GIFT_CRATE = "gift";

export const CONTROL_LINES = {
  gone: "That account was deleted.",
  closed: "That account is closed, so nothing can be given to it.",
  stale: "That page is out of date. Open it again.",
  badAct: "That isn't something the Control Room can do.",
  why: "Say why in a few words first.",
  changed: "Something changed since you looked. Here's what would happen now.",
  retry: "Something changed just now. Look at it again.",
  noLog: "There's no such act.",
  undoneAlready: "That was undone already.",
  backAlready: "That was put back already.",
  noUndo: "That was an undo. Give or take it again instead.",
  notLost: "That can't be put back from here. Use Give.",
  boughtGone: "Some of those coins were bought, and that purchase was refunded or disputed since. They can't be put back here.",
  onlyAdmin: "Only an admin can do that with those coins.",
  noCopy: "We don't have that item's details anymore. Use Give and pick it by hand.",
  waitingFull: `${CONTROL_GIFTS.waitingMax} things are waiting already. They need an answer first.`,
  decided: "That was answered already.",
} as const;

// ---------------- Reading what was asked ----------------

const str = (x: unknown): string | null => (typeof x === "string" && x.length > 0 && x.length <= 200 ? x : null);
const whole = (x: unknown, max = 1_000_000): number | null => (typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= max ? x : null);
/** The most of a counted thing in one act (an admin's own day: more is more than one act). */
const COUNT_MAX = CONTROL_GIFTS.you.counts;

/** An act as the app sent it, with only what's known in it, or null. */
export function readAct(x: unknown): Act | null {
  const a = x as { do?: unknown; thing?: Record<string, unknown>; tradeable?: unknown; op?: unknown; id?: unknown } | null;
  if (!a || typeof a !== "object") return null;
  if (a.do === "undo") return str(a.id) ? { do: "undo", id: str(a.id)! } : null;
  if (a.do === "putBack") return str(a.op) ? { do: "putBack", op: str(a.op)! } : null;
  const t = a.thing;
  if ((a.do !== "give" && a.do !== "take") || !t || typeof t !== "object") return null;
  const id = str(t.id);
  const counted = (): ControlCounted | null => {
    if (t.kind === "coins" || t.kind === "keys") {
      const n = whole(t.n, t.kind === "keys" ? COUNT_MAX : undefined);
      return n ? { kind: t.kind, n } : null;
    }
    const n = whole(t.n, COUNT_MAX);
    if (!id || !n) return null;
    if (t.kind === "crate" && (crateDef(id) || bossCrateDef(id))) return { kind: "crate", id, n };
    return t.kind === "tokens" && isTokenBoss(id) ? { kind: "tokens", id, n } : null;
  };
  if (t.kind === "champion") {
    const thing = id && giftChampions().includes(id) && isChroma(str(t.chroma)) ? { kind: "champion" as const, id, chroma: t.chroma as string } : null;
    return thing && { do: a.do, thing };
  }
  if (a.do === "take") {
    const thing = t.kind === "item" ? (id ? { kind: "item" as const, id } : null) : counted();
    return thing && { do: "take", thing };
  }
  const tradeable = a.tradeable === true ? { tradeable: true as const } : {};
  if (t.kind === "shop") return id && (shopItem(id)?.price ?? 0) > 0 ? { do: "give", thing: { kind: "shop", id } } : null;
  if (t.kind !== "item") {
    const thing = counted();
    return thing && { do: "give", thing, ...(thing.kind === "crate" ? tradeable : {}) };
  }
  const def = id ? itemDef(id) : undefined;
  if (!def) return null;
  const colors = itemColors(def).map((c) => c.id);
  const color = t.color === undefined ? undefined : str(t.color);
  const color2 = t.color2 === undefined ? undefined : str(t.color2);
  if (color !== undefined && !colors.includes(color!)) return null;
  if (color2 !== undefined && !(def.colors === 2 && ITEM_COLORS.some((c) => c.id === color2))) return null;
  const pure = t.purity;
  if (pure !== undefined && !(typeof pure === "number" && pure >= 0 && pure <= 100)) return null;
  const face = t.face === undefined ? undefined : str(t.face);
  if (face !== undefined && !(def.id === "smiley-face" && SMILEY_EXPRESSIONS.some((f) => f.id === face))) return null;
  return {
    do: "give",
    thing: { kind: "item", id: def.id, ...(color ? { color } : {}), ...(color2 ? { color2 } : {}), ...(pure !== undefined ? { purity: Math.round((pure as number) * 10) / 10 } : {}), ...(face ? { face } : {}) },
    ...(canTrade(def.id) ? tradeable : {}),
  };
}

// ---------------- What an act would do ----------------

/** What counts toward a day's limits. */
interface Used {
  gifts: number;
  coins: number;
  things: number;
  counts: number;
}
const NONE: Used = { gifts: 0, coins: 0, things: 0, counts: 0 };

interface Plan {
  reason: "gift" | "taken" | "put-back" | "gift-undone";
  /** What will happen, a sentence a line: what the confirm screen shows, and what `look` is made from. */
  says: string[];
  /** What happened, for the log and the story. It never names anyone. */
  did: string;
  legs: Leg[];
  when: Cond[];
  also: ((ours: Cond) => Stmt[])[];
  used: Used;
  undoes?: string;
  /** Claude may do it without an admin's yes, inside its limits. */
  small: boolean;
}
type Planned = { ok: true; plan: Plan } | { ok: false; message: string };
const no = (message: string): Planned => ({ ok: false, message });
const sum = (a: Used, b: Used): Used => ({ gifts: Math.max(a.gifts, b.gifts), coins: a.coins + b.coins, things: a.things + b.things, counts: a.counts + b.counts });

/** One part of an act: its legs, what must still be so, and the words for it. */
interface Part {
  words: string;
  legs: Leg[];
  when: Cond[];
  also?: ((ours: Cond) => Stmt[])[];
  notes?: string[];
  used: Used;
}

const has = (sql: string, ...params: unknown[]): Cond => cond(`EXISTS (${sql})`, ...params);
const hasNo = (sql: string, ...params: unknown[]): Cond => cond(`NOT EXISTS (${sql})`, ...params);
const open = (user: string) => has("SELECT 1 FROM users WHERE id = ? AND closed_at IS NULL", user);
const ownsShop = "SELECT 1 FROM inventory WHERE user_id = ? AND item_id = ?";
const ownsChampionSql = "SELECT 1 FROM champions WHERE user_id = ? AND champion = ? AND chroma = ?";
const things = (coins: number, n: number, counts: number): Used => ({ gifts: 1, coins, things: n, counts });

/** A number the seed of a Smiley Face with this expression has. */
function seedFor(def: string, face: string | undefined): number {
  const roll = () => crypto.getRandomValues(new Uint32Array(1))[0]!;
  let seed = roll();
  if (face) while (smileyExpression({ def, seed })!.id !== face) seed = roll();
  return seed;
}

async function givePart(sql: Sql, me: LedgerAccount, act: Extract<Act, { do: "give" }>, op: string, now: number): Promise<Part | string> {
  const t = act.thing;
  const free = act.tradeable === true;
  switch (t.kind) {
    case "item": {
      const def = itemDef(t.id)!;
      const copy = {
        id: newId(9),
        def: def.id,
        color: t.color ?? itemColors(def)[0]!.id,
        ...(def.colors === 2 ? { color2: t.color2 ?? ITEM_COLORS[0]!.id } : {}),
        blemish: Math.round((100 - (t.purity ?? 100)) * 10) / 10,
        seed: seedFor(def.id, t.face),
        fischer: false,
        noTrade: !free,
      };
      return { words: copyWords(copy), legs: [leg.item(me.user, copy, GIFT_CRATE, now)], when: [], notes: [free ? "It can be traded." : "It can't be traded."], used: things(0, 1, 0) };
    }
    case "shop": {
      if (await sql.first(ownsShop, me.user, t.id)) return `They have ${assetWords("shop", t.id, 1)} already.`;
      return { words: assetWords("shop", t.id, 1)!, legs: [leg.shopItem(me.user, t.id, now)], when: [hasNo(ownsShop, me.user, t.id)], used: things(0, 1, 0) };
    }
    case "champion": {
      const c: ChampionCopy = { champion: t.id, chroma: t.chroma as ChampionCopy["chroma"], noTrade: true };
      const words = assetWords("champion", championAsset(c), 1)!;
      if (await sql.first(ownsChampionSql, me.user, c.champion, c.chroma)) return `They have the ${words} already.`;
      return { words, legs: [leg.champion(me.user, c, now)], when: [hasNo(ownsChampionSql, me.user, c.champion, c.chroma)], used: things(0, 1, 0) };
    }
    case "crate": {
      const stored = free ? t.id : giftAsset(t.id);
      const boss = bossCrateDef(t.id);
      return {
        words: assetWords(boss ? "boss_crate" : "series_crate", t.id, t.n)!,
        legs: boss ? Array.from({ length: t.n }, () => leg.bossCrateIn(me.user, newId(9), stored, now)) : [leg.seriesCrates(me.user, stored, t.n, op)],
        when: [],
        notes: [
          free ? "What comes out can be traded." : "What comes out can't be traded.",
          ...(boss || crateDef(t.id)?.keyless ? [] : [`Each needs a crate key to open, and keys aren't included.`]),
        ],
        used: things(0, 0, t.n),
      };
    }
    case "tokens":
      return { words: assetWords("token", t.id, t.n)!, legs: [leg.tokens(me.user, t.id, t.n)], when: [], notes: ["The boss crates they buy can be traded as usual."], used: things(0, 0, t.n) };
    case "keys":
      return { words: assetWords("keys", "", t.n)!, legs: [leg.keys(me.user, t.n)], when: [], used: things(0, 0, t.n) };
    case "coins":
      return { words: assetWords("coins", "", t.n)!, legs: [leg.coins(me.user, t.n)], when: [], notes: ["They count as earned coins, so they can't be refunded. What they buy can be traded as usual."], used: things(t.n, 0, 0) };
  }
}

interface CopyRow {
  id: string;
  user_id: string;
  def: string;
  color: string;
  color2: string | null;
  blemish: number;
  seed: number;
  crate: string;
  got_at: number | null;
  forged_at: number | null;
  worn: number;
  etched: number;
  trading: number;
}
const copyRow = (sql: Sql, id: string) =>
  sql.first<CopyRow>(
    `SELECT i.id, i.user_id, i.def, i.color, i.color2, i.blemish, i.seed, i.crate, i.got_at, i.forged_at,
       EXISTS (SELECT 1 FROM equipped_items e WHERE e.user_id = i.user_id AND e.item_id = i.id) OR EXISTS (SELECT 1 FROM equipped q WHERE q.user_id = i.user_id AND q.item_id = i.id) AS worn,
       (SELECT COUNT(*) FROM etchings t WHERE t.item_id = i.id) AS etched,
       EXISTS (SELECT 1 FROM trade_items x JOIN trades d ON d.id = x.trade_id WHERE x.item_id = i.id AND d.status = 'open') AS trading
     FROM items i WHERE i.id = ?`,
    id,
  );

/** A copy leaving for good, out of any open trade it's in. `before`: only while no Forge was used on it, and no trade brought it, from then on. */
function copyOut(me: LedgerAccount, it: CopyRow, now: number, before: number | null): Part {
  return {
    words: copyWords(it),
    legs: [leg.itemOut(me.user, it.id, it.crate, now)],
    when: [has(`SELECT 1 FROM items WHERE id = ? AND user_id = ?${before === null ? "" : " AND COALESCE(forged_at, 0) < ? AND COALESCE(got_at, 0) <= ?"}`, it.id, me.user, ...(before === null ? [] : [before, before]))],
    also: [(ours) => takeOutOfOpenTrades(JSON.stringify([it.id]), "", now, newId(9), ours)],
    notes: [
      ...(it.worn ? ["They have it on now, so it comes off."] : []),
      ...(it.etched ? [`${it.etched === 1 ? "Its etching goes" : `Its ${it.etched} etchings go`} with it.`] : []),
      ...(it.trading ? ["It comes out of the trade they have open."] : []),
    ],
    used: NONE,
  };
}

/** `at`: only the one that came in then. */
const championOutPart = (me: LedgerAccount, c: ChampionCopy, at: number | null = null): Part => ({
  words: assetWords("champion", championAsset(c), 1)!,
  legs: [leg.championOut(me.user, c)],
  when: [has(`${ownsChampionSql}${at === null ? "" : " AND got_at = ?"}`, me.user, c.champion, c.chroma, ...(at === null ? [] : [at]))],
  used: NONE,
});

/** Coins out, earned ones only: the guard refuses it if a spend since leaves fewer. */
const coinsOut = (me: LedgerAccount, n: number): Part => {
  const plan = { price: n, draws: [], coins: 0, earned: 0 } as unknown as Parameters<typeof spendGuard>[1];
  return { words: plural(n, "coin"), legs: spendLegs(me.user, plan), when: [spendGuard(me.user, plan)], used: NONE };
};

/** How many of a counted thing they hold, by the id it's stored under. */
async function held(sql: Sql, user: string, kind: AssetKind, asset: string): Promise<number> {
  const q =
    kind === "keys"
      ? sql.first<{ n: number }>(`SELECT crate_keys AS n FROM wallets WHERE user_id = ?`, user)
      : kind === "token"
        ? sql.first<{ n: number }>("SELECT n FROM boss_tokens WHERE user_id = ? AND boss = ?", user, asset)
        : sql.first<{ n: number }>("SELECT n FROM series_crates WHERE user_id = ? AND crate = ?", user, asset);
  return (await q)?.n ?? 0;
}
/** An amount of keys, tokens or a series crate out. */
function countOut(me: LedgerAccount, kind: AssetKind, asset: string, n: number): Part {
  const words = assetWords(kind, asset, n)!;
  if (kind === "keys") return { words, legs: [leg.keys(me.user, -n)], when: [has(`SELECT 1 FROM wallets WHERE user_id = ? AND crate_keys >= ?`, me.user, n)], used: NONE };
  if (kind === "token") return { words, legs: [leg.tokens(me.user, asset, -n)], when: [has("SELECT 1 FROM boss_tokens WHERE user_id = ? AND boss = ? AND n >= ?", me.user, asset, n)], used: NONE };
  return { words, legs: [leg.seriesCrates(me.user, asset, -n)], when: [has("SELECT 1 FROM series_crates WHERE user_id = ? AND crate = ? AND n >= ?", me.user, asset, n)], used: NONE };
}
/** Boss crates out, by their rows. */
const bossCratesOut = (me: LedgerAccount, rows: readonly { id: string; crate: string }[]): Part => ({
  words: assetWords("boss_crate", rows[0]!.crate, rows.length)!,
  legs: rows.map((r) => leg.bossCrateOut(me.user, r.id, r.crate)),
  when: [cond("(SELECT COUNT(*) FROM boss_crates WHERE user_id = ? AND id IN (SELECT value FROM json_each(?))) = ?", me.user, JSON.stringify(rows.map((r) => r.id)), rows.length)],
  used: NONE,
});

async function takeParts(sql: Sql, actor: Actor, me: LedgerAccount, t: Taken, now: number): Promise<Part[] | string> {
  const few = (have: number, kind: AssetKind, asset: string, n: number) => `They have ${have ? assetWords(kind, asset, have) : "none"}, so ${assetWords(kind, asset, n)} can't be taken.`;
  switch (t.kind) {
    case "item": {
      const it = await copyRow(sql, t.id);
      return it?.user_id === me.user ? [copyOut(me, it, now, null)] : "They don't have that item anymore.";
    }
    case "champion": {
      const c = { champion: t.id, chroma: t.chroma } as ChampionCopy;
      return (await sql.first(ownsChampionSql, me.user, c.champion, c.chroma)) ? [championOutPart(me, c)] : "They don't have that champion.";
    }
    case "coins": {
      const { bought, earned } = await coinSplit(sql, me.user);
      if (earned >= t.n) return [coinsOut(me, t.n)];
      // (What they bought isn't a program's to know.)
      if (isClaude(actor)) return CONTROL_LINES.onlyAdmin;
      return `They have ${plural(Math.max(0, earned), "earned coin")}, so ${plural(t.n, "coin")} can't be taken.${bought ? ` ${bought === 1 ? "The coin" : `The ${num(bought)} coins`} they bought can only be taken on the payments page.` : ""}`;
    }
    case "keys":
    case "tokens": {
      const [kind, asset]: [AssetKind, string] = "id" in t ? ["token", t.id] : ["keys", ""];
      const have = await held(sql, me.user, kind, asset);
      return have >= t.n ? [countOut(me, kind, asset, t.n)] : few(have, kind, asset, t.n);
    }
    case "crate": {
      // (Ones we gave first, then ordinary ones, then bonus ones.)
      const kinds = [giftAsset(t.id), t.id, bonusAsset(t.id)];
      if (bossCrateDef(t.id)) {
        const rows = await sql.all<{ id: string; crate: string }>(
          "SELECT id, crate FROM boss_crates WHERE user_id = ? AND crate IN (?, ?, ?) ORDER BY CASE crate WHEN ? THEN 0 WHEN ? THEN 1 ELSE 2 END, bought_at DESC, id LIMIT ?",
          me.user,
          ...kinds,
          kinds[0],
          kinds[1],
          t.n,
        );
        if (rows.length < t.n) return few(rows.length, "boss_crate", t.id, t.n);
        return kinds.flatMap((k) => {
          const these = rows.filter((r) => r.crate === k);
          return these.length ? [bossCratesOut(me, these)] : [];
        });
      }
      const have = await Promise.all(kinds.map((k) => held(sql, me.user, "series_crate", k)));
      const all = have.reduce((a, b) => a + b, 0);
      if (all < t.n) return few(all, "series_crate", t.id, t.n);
      let left = t.n;
      return kinds.flatMap((k, i) => {
        const n = Math.min(left, have[i]!);
        left -= n;
        return n ? [countOut(me, "series_crate", k, n)] : [];
      });
    }
  }
}

/** A ledger row, as an undo or a put back reads it. */
export interface LedgerRow {
  op_id: string;
  leg: number;
  asset_kind: AssetKind;
  asset_id: string;
  delta: number;
  reason: string;
  source_id: string | null;
  created_at: number;
}
const LEG_COLS = "op_id, leg, asset_kind, asset_id, delta, reason, source_id, created_at";
const opRows = (sql: Sql, me: LedgerAccount, op: string) => sql.all<LedgerRow>(`SELECT ${LEG_COLS} FROM ledger WHERE op_id = ? AND account = ? ORDER BY leg`, op, me.account);

/** The reasons something left a player for nothing, so it can be put back. */
const LOST = ["delete", "taken", "gift-undone", "admin-take"];
/** Whether a ledger row is something lost that can be put back (an item: if we still have its details, which the caller looks up). */
export const wasLost = (r: Pick<LedgerRow, "delta" | "reason" | "asset_kind">): boolean => r.delta < 0 && LOST.includes(r.reason) && r.asset_kind !== "purchase";

/** What a lost row gives back. `bought`: the purchases its coins were taken from, each with how many: they go back as bought. */
async function backPart(sql: Sql, me: LedgerAccount, r: LedgerRow, bought: readonly LedgerRow[], op: string, now: number): Promise<Part | string> {
  const n = -r.delta;
  const words = assetWords(r.asset_kind, r.asset_id, n);
  switch (r.asset_kind) {
    case "item": {
      const g = await sql.first<{ def: string; color: string; color2: string | null; blemish: number; seed: number; crate: string; fischer: number; created_at: number; got_at: number | null; forged_at: number | null; no_trade: number | null; etchings: string; back_as: string | null }>(
        "SELECT def, color, color2, blemish, seed, crate, fischer, created_at, got_at, forged_at, no_trade, etchings, back_as FROM items_gone WHERE id = ? AND user_id = ?",
        r.asset_id,
        me.user,
      );
      if (!g) return CONTROL_LINES.noCopy;
      if (g.back_as) return CONTROL_LINES.backAlready;
      const etched = (JSON.parse(g.etchings) as unknown[]).length;
      // (A new id: the old one's delete is in the ledger for good, so a copy with it could never be deleted again.)
      const id = newId(9);
      const copy = { id, def: g.def, color: g.color, ...(g.color2 ? { color2: g.color2 } : {}), blemish: g.blemish, seed: g.seed, fischer: g.fischer === 1, noTrade: g.no_trade === 1, ...(g.got_at !== null ? { gotAt: g.got_at } : {}), forgedAt: g.forged_at };
      return {
        words: copyWords(g),
        legs: [leg.item(me.user, copy, g.crate, g.created_at)],
        when: [has("SELECT 1 FROM items_gone WHERE id = ? AND user_id = ? AND back_as IS NULL", r.asset_id, me.user)],
        also: [
          (ours) => [
            stmt(
              `INSERT INTO etchings (id, item_id, etching, slot, tier, count, moves, checks, made_at)
               SELECT json_extract(j.value, '$.id'), ?, json_extract(j.value, '$.etching'), json_extract(j.value, '$.slot'), json_extract(j.value, '$.tier'), json_extract(j.value, '$.count'),
                 json_extract(j.value, '$.moves'), json_extract(j.value, '$.checks'), json_extract(j.value, '$.made')
               FROM items_gone g, json_each(g.etchings) j WHERE g.id = ? AND ${ours.sql}`,
              id,
              r.asset_id,
              ...ours.params,
            ),
            stmt(`UPDATE items_gone SET back_as = ? WHERE id = ? AND ${ours.sql}`, id, r.asset_id, ...ours.params),
          ],
        ],
        notes: etched ? [`${etched === 1 ? "Its etching comes" : `Its ${etched} etchings come`} back with it.`] : [],
        used: things(0, 1, 0),
      };
    }
    case "champion": {
      const c = championOfAsset(r.asset_id);
      if (!c) return CONTROL_LINES.notLost;
      if (await sql.first(ownsChampionSql, me.user, c.champion, c.chroma)) return `They have the ${words} already.`;
      const from = await sql.first<{ reason: string }>("SELECT reason FROM ledger WHERE account = ? AND asset_kind = 'champion' AND asset_id = ? AND delta > 0 ORDER BY created_at DESC LIMIT 1", me.account, r.asset_id);
      return {
        words: words!,
        legs: [leg.champion(me.user, { ...c, ...(from?.reason === "champion" ? {} : { noTrade: true as const }) }, now)],
        when: [hasNo(ownsChampionSql, me.user, c.champion, c.chroma)],
        used: things(0, 1, 0),
      };
    }
    case "shop":
      if (await sql.first(ownsShop, me.user, r.asset_id)) return `They have ${words} already.`;
      return { words: words!, legs: [leg.shopItem(me.user, r.asset_id, now)], when: [hasNo(ownsShop, me.user, r.asset_id)], used: things(0, 1, 0) };
    case "coins": {
      // (Only to a purchase still as it was: one refunded or disputed since has had its money back.)
      const when = bought.map((b) => has("SELECT 1 FROM purchases WHERE ref = ? AND user_id = ? AND status = 'paid' AND refunded_cents = 0 AND remaining + ? <= coins", b.asset_id, me.user, -b.delta));
      for (const c of when) if (!(await sql.first(`SELECT 1 WHERE ${c.sql}`, ...c.params))) return CONTROL_LINES.boughtGone;
      const paid = bought.reduce((a, b) => a - b.delta, 0);
      const notes = [paid ? `${paid === n ? "They come" : `${num(paid)} of them ${paid === 1 ? "comes" : "come"}`} back as bought coins, which can be refunded as before.` : "They come back as earned coins."];
      return { words: words!, legs: [leg.coins(me.user, n), ...bought.map((b) => leg.purchase(me.user, b.asset_id, -b.delta))], when, notes, used: things(n, 0, 0) };
    }
    case "keys":
      return { words: words!, legs: [leg.keys(me.user, n)], when: [], used: things(0, 0, n) };
    case "token":
      return { words: words!, legs: [leg.tokens(me.user, r.asset_id, n)], when: [], used: things(0, 0, n) };
    case "series_crate":
      return { words: words!, legs: [leg.seriesCrates(me.user, r.asset_id, n, op)], when: [], used: things(0, 0, n) };
    case "boss_crate":
      return { words: words!, legs: Array.from({ length: n }, () => leg.bossCrateIn(me.user, newId(9), r.asset_id, now)), when: [], used: things(0, 0, n) };
    default:
      return CONTROL_LINES.notLost;
  }
}

/**
 * How much of an amount we gave is still there (coins: earned ones), `heldNow` of it held: what they used since is gone, and so is what an
 * admin took (unless that was put back), and nothing they got since counts for it. Read from the ledger in the order it was written. `when`: no
 * change to it since this read, for the undo's guard. `took`: an admin took some of it.
 */
async function leftOf(sql: Sql, me: LedgerAccount, r: LedgerRow, heldNow: () => Promise<number>): Promise<{ left: number; when: Cond; took: boolean }> {
  const mine = `account = ? AND (asset_kind = ? AND asset_id = ?${r.asset_kind === "coins" ? " OR asset_kind = 'purchase'" : ""})`;
  const params = [me.account, r.asset_kind, r.asset_id];
  const given = (await sql.first<{ n: number }>("SELECT MAX(rowid) AS n FROM ledger WHERE op_id = ?", r.op_id))!.n;
  const since = await sql.all<{ op: string; reason: string; d: number; last: number; undoes: string | null }>(
    `SELECT op_id AS op, MAX(reason) AS reason, SUM(CASE asset_kind WHEN 'purchase' THEN -delta ELSE delta END) AS d, MAX(rowid) AS last,
       (SELECT c.undoes FROM control_log c WHERE c.id = ledger.op_id) AS undoes
     FROM ledger WHERE ${mine} AND rowid > ? GROUP BY op_id ORDER BY MIN(rowid)`,
    ...params,
    given,
  );
  // (After the rows, so a change between the two reads is one the guard sees.)
  const have = await heldNow();
  let held = have - since.reduce((a, x) => a + x.d, 0);
  let left = Math.min(r.delta, Math.max(0, held));
  const took = new Map<string, number>();
  for (const x of since) {
    held += x.d;
    if (x.reason === "taken" || x.reason === "admin-take") {
      took.set(x.op, Math.min(left, -x.d));
      left -= took.get(x.op)!;
    } else if (x.undoes !== null && took.has(x.undoes)) left += took.get(x.undoes)!;
    left = Math.min(left, Math.max(0, held));
  }
  return { left, when: hasNo(`SELECT 1 FROM ledger WHERE ${mine} AND rowid > ?`, ...params, Math.max(given, ...since.map((x) => x.last))), took: took.size > 0 };
}

/** What's left to take back of a row a gift put in: a part, or a sentence on why none of it is. */
async function unwindPart(sql: Sql, me: LedgerAccount, r: LedgerRow, bossRows: LedgerRow[], now: number): Promise<Part | string> {
  const words = assetWords(r.asset_kind, r.asset_id, r.delta)!;
  const some = ({ left, when, took }: Awaited<ReturnType<typeof leftOf>>, part: Part): Part => ({
    ...part,
    when: [...part.when, when],
    ...(left < r.delta ? { notes: [took ? `The rest of the ${words} was used or taken already.` : `They used the rest of the ${words}.`] } : {}),
  });
  const none = (took: boolean, verb: string) => (took ? `The ${words} can't be undone: what we gave was used or taken already.` : `They ${verb} the ${words} already.`);
  switch (r.asset_kind) {
    case "item": {
      const it = await copyRow(sql, r.asset_id);
      if (!it) return "They deleted it already, so there's nothing to take back.";
      // (Traded on: it stays with who has it now. A trade is undone on its own page.)
      if (it.user_id !== me.user) return `They traded the ${copyName(it)} away, and it stays with the player who has it now. The trade can be reversed on its own page.`;
      if ((it.forged_at ?? 0) >= r.created_at) return `They used a Forge on the ${copyName(it)} since, so it isn't undone. Take still works, and their etching would go with it.`;
      // (A trade brought it since, or a trade's reversal did.)
      if ((it.got_at ?? 0) > r.created_at) return `The ${copyName(it)} left in a trade and came back since, so it isn't undone. Take still works.`;
      return copyOut(me, it, now, r.created_at);
    }
    case "champion": {
      const c = championOfAsset(r.asset_id);
      return c && (await sql.first(`${ownsChampionSql} AND got_at = ?`, me.user, c.champion, c.chroma, r.created_at)) ? championOutPart(me, c, r.created_at) : `They don't have the ${words} we gave anymore.`;
    }
    case "shop":
      // (The one we gave, never one they bought since.)
      if (!(await sql.first(`${ownsShop} AND acquired_at = ?`, me.user, r.asset_id, r.created_at))) return `They don't have the ${words} we gave anymore.`;
      return {
        words,
        legs: [leg.shopItemOut(me.user, r.asset_id)],
        when: [has(`${ownsShop} AND acquired_at = ?`, me.user, r.asset_id, r.created_at)],
        also: [
          (ours) => [
            stmt(`UPDATE equipped SET item_id = '${NO_BOARD}' WHERE user_id = ? AND slot = '${BOARD_SLOT.b}' AND item_id = ? AND ${ours.sql}`, me.user, r.asset_id, ...ours.params),
            stmt(`DELETE FROM equipped WHERE user_id = ? AND item_id = ? AND ${ours.sql}`, me.user, r.asset_id, ...ours.params),
          ],
        ],
        used: NONE,
      };
    case "coins": {
      const still = await leftOf(sql, me, r, async () => (await coinSplit(sql, me.user)).earned);
      return still.left ? some(still, coinsOut(me, still.left)) : none(still.took, "spent");
    }
    case "keys":
    case "token":
    case "series_crate": {
      const still = await leftOf(sql, me, r, () => held(sql, me.user, r.asset_kind, r.asset_id));
      return still.left ? some(still, countOut(me, r.asset_kind, r.asset_id, still.left)) : none(still.took, "used");
    }
    case "boss_crate": {
      const all = assetWords("boss_crate", r.asset_id, bossRows.length)!;
      const left = await sql.all<{ id: string; crate: string }>("SELECT id, crate FROM boss_crates WHERE user_id = ? AND id IN (SELECT value FROM json_each(?))", me.user, JSON.stringify(bossRows.map((b) => b.source_id)));
      if (!left.length) return `They opened the ${all} already.`;
      return { ...bossCratesOut(me, left), ...(left.length < bossRows.length ? { notes: [`They opened the rest of the ${all}.`] } : {}) };
    }
    default:
      return CONTROL_LINES.badAct;
  }
}

/** One of the log's rows. */
export interface LogRow {
  id: string;
  at: number;
  by: string;
  account: string;
  act: Act["do"];
  says: string;
  past: number;
  undoes: string | null;
  asked: string | null;
}
export const LOG_COLS = "id, at, by, account, act, says, past, undoes, asked";
export const logRow = (sql: Sql, id: string) => sql.first<LogRow>(`SELECT ${LOG_COLS} FROM control_log WHERE id = ?`, id);

/** An act, or a loss, that was undone or put back already. */
const UNDONE = "SELECT 1 FROM control_log WHERE undoes = ?";

const joined = (parts: readonly Part[]) => parts.map((p) => p.words).join(", ");
/** An act's plan from its parts. */
const fromParts = (parts: readonly Part[], p: Pick<Plan, "reason" | "says" | "did" | "small"> & { undoes?: string; when?: Cond[] }): Planned => ({
  ok: true,
  plan: {
    ...p,
    says: [...p.says, ...parts.flatMap((x) => x.notes ?? [])],
    legs: parts.flatMap((x) => x.legs),
    when: [...(p.when ?? []), ...parts.flatMap((x) => x.when)],
    also: parts.flatMap((x) => x.also ?? []),
    used: parts.map((x) => x.used).reduce(sum, NONE),
  },
});

/** Everything an op took from a player for nothing, given back as it was. */
async function planBack(sql: Sql, actor: Actor, me: LedgerAccount, lostOp: string, op: string, now: number): Promise<Planned> {
  const all = await opRows(sql, me, lostOp);
  const rows = all.filter(wasLost);
  if (!rows.length) return no(CONTROL_LINES.notLost);
  const bought = all.filter((r) => r.asset_kind === "purchase" && r.delta < 0);
  if (bought.length && isClaude(actor)) return no(CONTROL_LINES.onlyAdmin);
  if (await sql.first(UNDONE, lostOp)) return no(CONTROL_LINES.backAlready);
  // (Boss crates are a row each: those of a kind as one amount.)
  const lost: LedgerRow[] = [];
  for (const r of rows) {
    const same = r.asset_kind === "boss_crate" && lost.find((l) => l.asset_kind === r.asset_kind && l.asset_id === r.asset_id);
    if (same) same.delta += r.delta;
    else lost.push({ ...r });
  }
  const parts: Part[] = [];
  for (const r of lost) {
    const part = await backPart(sql, me, r, bought, op, now);
    if (typeof part === "string") return no(part);
    parts.push(part);
  }
  return fromParts(parts, {
    reason: "put-back",
    says: [`They get back ${joined(parts)}.`],
    did: `Put back ${joined(parts)}.`,
    // (What the player deleted. What an admin took, or an undo took, is theirs to give back.)
    small: rows.every((r) => r.reason === "delete"),
    undoes: lostOp,
    when: [open(me.user), hasNo(UNDONE, lostOp)],
  });
}

async function planUndo(sql: Sql, actor: Actor, me: LedgerAccount, id: string, op: string, now: number): Promise<Planned> {
  const log = await logRow(sql, id);
  if (!log || log.account !== me.account) return no(CONTROL_LINES.noLog);
  if (log.act === "undo") return no(CONTROL_LINES.noUndo);
  if (await sql.first(UNDONE, id)) return no(CONTROL_LINES.undoneAlready);
  if (log.act === "take") return planBack(sql, actor, me, id, op, now);
  const all = await opRows(sql, me, id);
  const parts: Part[] = [];
  const stays: string[] = [];
  // (Coins a put back returned as bought stay: only the payments page takes those.)
  const bought = all.reduce((a, r) => a + (r.asset_kind === "purchase" ? r.delta : 0), 0);
  if (bought) stays.push("Bought coins stay theirs.");
  const rows = all.filter((r) => r.asset_kind !== "purchase").map((r) => (r.asset_kind === "coins" ? { ...r, delta: r.delta - bought } : r)).filter((r) => r.delta !== 0);
  const boss = rows.filter((r) => r.asset_kind === "boss_crate");
  for (const r of rows.filter((r) => r.asset_kind !== "boss_crate" || r === boss[0])) {
    const part = await unwindPart(sql, me, r, boss, now);
    if (typeof part === "string") stays.push(part);
    else parts.push(part);
  }
  if (!parts.length) return no(stays.join(" "));
  return fromParts(parts, {
    reason: "gift-undone",
    says: [`They lose ${joined(parts)}.`, ...stays],
    did: `Undid a gift: ${joined(parts)} came back out.`,
    small: log.by === "claude",
    undoes: id,
    when: [hasNo(UNDONE, id)],
  });
}

async function planAct(sql: Sql, actor: Actor, me: LedgerAccount, act: Act, op: string, now: number): Promise<Planned> {
  const user = me.user === DELETED_ID ? null : await sql.first<{ closed_at: number | null }>("SELECT closed_at FROM users WHERE id = ?", me.user);
  if (!user) return no(CONTROL_LINES.gone);
  const closed = user.closed_at !== null;
  if (act.do === "undo") {
    const undo = await planUndo(sql, actor, me, act.id, op, now);
    return undo.ok && closed && undo.plan.reason === "put-back" ? no(CONTROL_LINES.closed) : undo;
  }
  if (act.do === "take") {
    const parts = await takeParts(sql, actor, me, act.thing, now);
    return typeof parts === "string" ? no(parts) : fromParts(parts, { reason: "taken", says: [`They lose ${joined(parts)}.`], did: `Took ${joined(parts)}.`, small: false });
  }
  if (closed) return no(CONTROL_LINES.closed);
  if (act.do === "give") {
    const part = await givePart(sql, me, act, op, now);
    return typeof part === "string" ? no(part) : fromParts([part], { reason: "gift", says: [`They get ${part.words}.`], did: `Gave ${part.words}${act.tradeable ? ", which can be traded" : ""}.`, small: !act.tradeable, when: [open(me.user)] });
  }
  return planBack(sql, actor, me, act.op, op, now);
}

// ---------------- A day's limits ----------------

/** A day is the last 24 hours, so a limit never starts over at a midnight. */
const dayAgo = (now: number) => now - 86_400_000;
const AXES = ["gifts", "coins", "things", "counts"] as const;
type Axis = (typeof AXES)[number] | "coinsEach";
const limitsOf = (a: Actor) => (isClaude(a) ? CONTROL_GIFTS.claude : CONTROL_GIFTS.you);
/** What's been given since a time, by `by`, and the coins of it to this account. */
const DAY_SUMS = `SELECT COALESCE(SUM(gifts), 0) AS gifts, COALESCE(SUM(coins), 0) AS coins, COALESCE(SUM(things), 0) AS things, COALESCE(SUM(counts), 0) AS counts,
  COALESCE(SUM(CASE WHEN account = ? THEN coins END), 0) AS coinsEach FROM control_log WHERE by = ? AND at > ?`;
const need = (used: Used, axis: Axis) => (axis === "coinsEach" ? used.coins : used[axis]);
const AXES_ALL: readonly Axis[] = [...AXES, "coinsEach"];

/** What was given in the last 24 hours, before this act. */
const dayGiven = async (sql: Sql, actor: Actor, account: string, now: number) => (await sql.first<Record<Axis, number>>(DAY_SUMS, account, actor.by, dayAgo(now)))!;
/** The limit an act goes past, in words, or null. */
function pastLimit(actor: Actor, given: Record<Axis, number>, used: Used): string | null {
  const over = AXES_ALL.find((x) => need(used, x) > 0 && given[x] + need(used, x) > limitsOf(actor)[x]);
  if (!over) return null;
  const max = limitsOf(actor)[over];
  const what = { gifts: plural(max, "gift"), coins: plural(max, "coin"), things: plural(max, "item"), counts: `${num(max)} crates, keys and tokens`, coinsEach: `${plural(max, "coin")} to one player` }[over];
  return `That's more than ${what} in 24 hours.`;
}
/** The limits as the op's guard, so two gifts at once can't both fit under one. */
const limitGuard = (actor: Actor, account: string, used: Used, now: number): Cond => {
  const asked = AXES_ALL.filter((x) => need(used, x) > 0);
  if ((actor.past && !isClaude(actor)) || !asked.length) return cond("1");
  return cond(`EXISTS (SELECT 1 FROM (${DAY_SUMS}) d WHERE ${asked.map((x) => `d.${x} <= ?`).join(" AND ")})`, account, actor.by, dayAgo(now), ...asked.map((x) => limitsOf(actor)[x] - need(used, x)));
};

// ---------------- Looking, then doing ----------------

/** What an act would do, before anyone confirms it. */
export type Preview = ({ ok: true } & ControlPreview) | { ok: false; message: string };
/** What came of it. `tell`: the line for Discord, which names no one. */
export type Done = ({ ok: true; tell?: string } & (ControlDone | ControlHeld)) | { ok: false; message: string; now?: ControlPreview; over?: true };

const lookOf = async (says: readonly string[]) => (await sha256(JSON.stringify(says))).slice(0, 16);
const opIdOf = (me: LedgerAccount, request: string) => `control:${me.account}:${request}`;

async function previewOf(sql: Sql, actor: Actor, me: LedgerAccount, plan: Plan, now: number): Promise<ControlPreview> {
  const given = await dayGiven(sql, actor, me.account, now);
  const limit = pastLimit(actor, given, plan.used);
  const asks = isClaude(actor) ? (plan.small && !limit ? "tap" : "yes") : limit ? "over" : "tap";
  const today = Object.fromEntries(AXES.map((x) => [x, { done: given[x], max: limitsOf(actor)[x] }])) as unknown as ControlPreview["today"];
  return { says: plan.says, look: await lookOf(plan.says), asks, ...(limit ? { limit } : {}), today };
}

/** What an act would do to this player now. Changes nothing. */
export async function previewAct(sql: Sql, actor: Actor, userId: string, asked: unknown, now: number): Promise<Preview> {
  const act = readAct(asked);
  if (!act) return { ok: false, message: CONTROL_LINES.badAct };
  const me = userId === DELETED_ID ? null : await ledgerAccount(sql, userId);
  if (!me) return { ok: false, message: CONTROL_LINES.gone };
  const planned = await planAct(sql, actor, me, act, "preview", now);
  return planned.ok ? { ok: true, ...(await previewOf(sql, actor, me, planned.plan, now)) } : planned;
}

/**
 * Does it, once per `request`: what was shown (`look`, from the preview) has to be what would still happen, or the new preview comes back
 * instead. `waiting`: the row an admin is saying yes to, answered in the same batch.
 */
export async function doAct(sql: Sql, actor: Actor, userId: string, form: { request: unknown; act: unknown; why: unknown; look: unknown }, now: number, waiting: string | null = null): Promise<Done> {
  const request = requestId(form.request);
  if (!request) return { ok: false, message: CONTROL_LINES.stale };
  const act = readAct(form.act);
  if (!act) return { ok: false, message: CONTROL_LINES.badAct };
  const why = reversalReason(form.why);
  if (!why) return { ok: false, message: CONTROL_LINES.why };
  const me = userId === DELETED_ID ? null : await ledgerAccount(sql, userId);
  if (!me) return { ok: false, message: CONTROL_LINES.gone };
  const id = opIdOf(me, request);
  const before = async (): Promise<Done | null> => {
    const row = await logRow(sql, id);
    return row ? { ok: true, id, says: row.says, again: true } : null;
  };
  const again = await before();
  if (again) return again;
  // (What waited for a yes, or got its answer: sending it again does nothing, whatever the limits would allow by now.)
  const asked = waiting === null ? await sql.first<{ status: string }>("SELECT status FROM control_waiting WHERE id = ?", request) : null;
  if (asked && asked.status !== "waiting") return { ok: false, message: CONTROL_LINES.decided };
  const planned = await planAct(sql, actor, me, act, id, now);
  if (!planned.ok) return planned;
  const { plan } = planned;
  const seen = await previewOf(sql, actor, me, plan, now);
  if (form.look !== seen.look) return { ok: false, message: CONTROL_LINES.changed, now: seen };
  if (asked || seen.asks === "yes") return prepare(sql, me, request, act, why, plan, now);
  if (seen.asks === "over" && !actor.past) return { ok: false, message: `${seen.limit!} Give it anyway?`, over: true };
  const past = seen.asks === "over" ? 1 : 0;
  const isWaiting = cond("EXISTS (SELECT 1 FROM control_waiting WHERE id = ? AND status = 'waiting')", waiting);
  const conds = [...plan.when, limitGuard(actor, me.account, plan.used, now), waiting ? isWaiting : hasNo("SELECT 1 FROM control_waiting WHERE id = ?", request)];
  const outcome = await applyOp(sql, me, {
    id,
    reason: plan.reason,
    now,
    when: cond(conds.map((c) => `(${c.sql})`).join(" AND "), ...conds.flatMap((c) => c.params)),
    legs: plan.legs,
    also: (ours) => [
      stmt(
        `INSERT INTO control_log (id, at, by, account, act, says, gifts, coins, things, counts, past, undoes, asked, device) SELECT ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ? WHERE ${ours.sql}`,
        id,
        now,
        actor.by,
        me.account,
        act.do,
        plan.did,
        plan.used.gifts,
        plan.used.coins,
        plan.used.things,
        plan.used.counts,
        past,
        plan.undoes ?? null,
        waiting ? "claude" : null,
        actor.device ?? null,
        ...ours.params,
      ),
      stmt(`INSERT INTO control_why (id, user_id, why) SELECT ?, ?, ? WHERE ${ours.sql}`, id, me.user, why, ...ours.params),
      ...plan.also.flatMap((f) => f(ours)),
      ...(waiting ? [stmt(`UPDATE control_waiting SET status = 'yes', decided_at = ?, decided_by = ? WHERE id = ? AND ${ours.sql}`, now, actor.by, waiting, ...ours.params)] : []),
    ],
  });
  if (outcome === "applied") return { ok: true, id, says: plan.did, tell: `🎛️ Control Room: ${isClaude(actor) ? "Claude" : "An admin"} changed a player's things. ${plan.did}${past ? " It went past the day's limit, with a passkey." : ""}` };
  const first = await before();
  if (first) return first;
  // (Something moved between the look and the write, or another gift took the last of the day's limit: what would happen now.)
  const next = await planAct(sql, actor, me, act, id, now);
  return next.ok ? { ok: false, message: CONTROL_LINES.retry, now: await previewOf(sql, actor, me, next.plan, now) } : next;
}

/** The player an act of the log was on, or null: no such act, or the account was deleted since. */
export async function playerOfAct(sql: Sql, id: string): Promise<string | null> {
  return (await sql.first<{ user_id: string }>("SELECT a.user_id FROM control_log c JOIN ledger_accounts a ON a.account = c.account WHERE c.id = ?", id))?.user_id ?? null;
}
const noPlayer = async (sql: Sql, id: string) => ({ ok: false as const, message: (await logRow(sql, id)) ? "That account was deleted, so nothing is left to undo." : CONTROL_LINES.noLog });
export async function previewUndo(sql: Sql, actor: Actor, id: string, now: number): Promise<Preview> {
  const user = await playerOfAct(sql, id);
  return user ? previewAct(sql, actor, user, { do: "undo", id }, now) : noPlayer(sql, id);
}
export async function undoAct(sql: Sql, actor: Actor, id: string, form: { request: unknown; why: unknown; look: unknown }, now: number): Promise<Done> {
  const user = await playerOfAct(sql, id);
  return user ? doAct(sql, actor, user, { ...form, act: { do: "undo", id } }, now) : noPlayer(sql, id);
}

// ---------------- What waits for an admin ----------------

/** Claude's act kept for an admin's yes, once per request. */
async function prepare(sql: Sql, me: LedgerAccount, request: string, act: Act, why: string, plan: Plan, now: number): Promise<Done> {
  const json = JSON.stringify(act);
  await sql.run(
    `INSERT INTO control_waiting (id, at, by, user_id, act, why, status) SELECT ?, ?, 'claude', ?, ?, ?, 'waiting'
     WHERE EXISTS (SELECT 1 FROM users WHERE id = ?) AND NOT EXISTS (SELECT 1 FROM control_log WHERE id = ?) AND (SELECT COUNT(*) FROM control_waiting WHERE status = 'waiting') < ? ON CONFLICT (id) DO NOTHING`,
    request,
    now,
    me.user,
    json,
    why,
    me.user,
    opIdOf(me, request),
    CONTROL_GIFTS.waitingMax,
  );
  const row = await sql.first<{ user_id: string; act: string; at: number }>("SELECT user_id, act, at FROM control_waiting WHERE id = ?", request);
  if (!row) return { ok: false, message: CONTROL_LINES.waitingFull };
  if (row.user_id !== me.user || row.act !== json) return { ok: false, message: CONTROL_LINES.stale };
  return { ok: true, waiting: request, says: plan.says, ...(row.at === now ? { tell: "🎛️ Control Room: Claude prepared something for a player that needs your yes." } : {}) };
}

/** Everything that waits, oldest first: part of "Needs you", which gathers from several places. */
export async function waitingForYou(sql: Sql, actor: Actor, now: number): Promise<ControlWaiting[]> {
  const rows = await sql.all<{ id: string; at: number; user_id: string; name: string; act: string; why: string }>(
    "SELECT w.id, w.at, w.user_id, u.name, w.act, w.why FROM control_waiting w JOIN users u ON u.id = w.user_id WHERE w.status = 'waiting' ORDER BY w.at, w.id LIMIT ?",
    CONTROL_GIFTS.waitingMax,
  );
  return Promise.all(
    rows.map(async (r) => {
      const p = await previewAct(sql, actor, r.user_id, JSON.parse(r.act), now);
      const { ok: _, ...preview } = p.ok ? p : { ok: false, no: p.message };
      return { id: r.id, at: r.at, by: "Claude" as const, player: { id: r.user_id, name: r.name }, why: r.why, preview: preview as ControlWaiting["preview"] };
    }),
  );
}
/** An admin's answer: yes does it as theirs (their limits, their name in the log), no leaves everything as it is. */
export async function decideWaiting(sql: Sql, actor: Actor, id: string, form: { yes: unknown; look: unknown }, now: number): Promise<Done | { ok: true; no: true }> {
  if (isClaude(actor)) return { ok: false, message: CONTROL_LINES.badAct };
  const row = await sql.first<{ user_id: string; act: string; why: string; status: string }>("SELECT user_id, act, why, status FROM control_waiting WHERE id = ?", id);
  if (!row) return { ok: false, message: CONTROL_LINES.noLog };
  if (form.yes === true) {
    if (row.status === "no") return { ok: false, message: CONTROL_LINES.decided };
    const done = await doAct(sql, actor, row.user_id, { request: id, act: JSON.parse(row.act), why: row.why, look: form.look }, now, id);
    // (Said no to on another screen just now: the guard refused it.)
    const since = done.ok ? null : await sql.first<{ status: string }>("SELECT status FROM control_waiting WHERE id = ?", id);
    return since?.status === "no" ? { ok: false, message: CONTROL_LINES.decided } : done;
  }
  if (form.yes !== false) return { ok: false, message: CONTROL_LINES.badAct };
  await sql.run("UPDATE control_waiting SET status = 'no', decided_at = ?, decided_by = ? WHERE id = ? AND status = 'waiting'", now, actor.by, id);
  const after = await sql.first<{ status: string }>("SELECT status FROM control_waiting WHERE id = ?", id);
  return after?.status === "no" ? { ok: true, no: true } : { ok: false, message: CONTROL_LINES.decided };
}
