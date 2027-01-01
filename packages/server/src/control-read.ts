/**
 * What the Control Room reads about players (Dec 31; docs/areas/accounts.md): the search, one player's page, and the log of what we did.
 * Only reads: none of the game's own reads that also write (lockerState moves old crates) is used. Claude is never told an email, a
 * payment or a page it can't open.
 */
import {
  BOSS_ROSTER,
  FORGE_CRATE_ID,
  MODE_API_NAMES,
  RANK_MODES,
  WEEKLY_CUP,
  WELCOME_CHEST_ID,
  WELCOME_CRATE_ID,
  bossCrateDef,
  crateDef,
  crateName,
  isTutorialCopyCrate,
  levelOf,
  neverTradeable,
  shopItem,
  type ControlActRow,
  type ControlActs,
  type ControlCopy,
  type ControlHolding,
  type ControlPlayer,
  type ControlPlayerRow,
  type ControlSearch,
} from "@chessroyale/core";
import { DELETED_ID, type Sql } from "./accounts.ts";
import { championsOf } from "./champions-schema.ts";
import { CONTROL_LINES, GIFT_CRATE, LOG_COLS, type LogRow } from "./control-acts.ts";
import { championName, shopName } from "./control-catalog.ts";
import { cursorOf, isProgram, readCursor, whoDid, type Reader } from "./control-story.ts";
import { assetWords, chromaName, copyName, copyWords } from "./control-words.ts";
import { GIFT_PREFIX, crateOfAsset, ledgerMismatches, type AssetKind } from "./ledger.ts";
import { looksOf } from "./locker.ts";
import { modeSummary } from "./mode-ranks-schema.ts";
import { coinSplit, purchaseList } from "./purchases.ts";
import { rankedSummary } from "./ranked-schema.ts";
import { coinsGivenAt } from "./testers.ts";

const FOUND_MAX = 20;
const MATCHES = 20;
const ACTS_PAGE = 50;

// ---------------- Players, by what was typed ----------------

interface UserRow {
  id: string;
  name: string;
  icon: string;
  email: string | null;
  created_at: number;
  last_seen: number;
  closed_at: number | null;
  xp: number | null;
  fair: string | null;
}
const USER_ROWS = `SELECT u.id, u.name, u.icon, u.email, u.created_at, u.last_seen, u.closed_at, w.xp, c.status AS fair
  FROM users u LEFT JOIN wallets w ON w.user_id = u.id LEFT JOIN fairplay_cases c ON c.user_id = u.id`;

async function playerRows(sql: Sql, rows: readonly UserRow[], reader: Reader): Promise<ControlPlayerRow[]> {
  const looks = await looksOf(
    sql,
    rows.map((r) => r.id),
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    icon: r.icon,
    look: looks.get(r.id) ?? {},
    level: levelOf(r.xp ?? 0),
    joinedAt: r.created_at,
    standing: r.fair === "banned" ? "banned" : r.closed_at !== null ? "closed" : "open",
    ...(isProgram(reader) ? {} : { email: r.email }),
  }));
}

/** Players by part of a name, or a whole email or account id: exact ones first, then whoever was here last. Nothing typed: real players, last here first. */
export async function findPlayers(sql: Sql, typed: string, reader: Reader): Promise<ControlSearch> {
  const q = typed.trim().slice(0, 200);
  if (!q) {
    const last = await sql.all<UserRow>(`${USER_ROWS} WHERE u.id <> ? AND u.resident IS NULL AND u.closed_at IS NULL ORDER BY u.last_seen DESC, u.id LIMIT ?`, DELETED_ID, FOUND_MAX);
    return { players: await playerRows(sql, last, reader) };
  }
  // (Claude can't look an email up either: a yes or no would tell it whose it is.)
  const email = isProgram(reader) ? null : q;
  const rows = await sql.all<UserRow>(
    `${USER_ROWS} WHERE u.id <> ?1 AND (u.id = ?2 OR lower(u.email) = lower(?3) OR instr(lower(u.name), lower(?2)) > 0)
     ORDER BY (u.id = ?2 OR COALESCE(lower(u.email) = lower(?3), 0) OR lower(u.name) = lower(?2)) DESC, u.last_seen DESC, u.id LIMIT ?4`,
    DELETED_ID,
    q,
    email,
    FOUND_MAX,
  );
  return { players: await playerRows(sql, rows, reader) };
}

// ---------------- One player's page ----------------

/** Where a copy came from, by its stored crate. */
function fromWords(crate: string): string {
  if (crate === GIFT_CRATE) return "A gift from us";
  if (crate === WELCOME_CRATE_ID) return "Welcome Crate";
  if (crate === WELCOME_CHEST_ID) return "Welcome Chest";
  if (crate === FORGE_CRATE_ID) return "Forge Crate";
  if (crate === WEEKLY_CUP.chestCrate) return "Weekly Cup chest";
  if (isTutorialCopyCrate(crate)) return "A tutorial's free crate";
  return crateDef(crate) || bossCrateDef(crate) ? crateName(crate) : "Unknown";
}

async function copiesFor(sql: Sql, userId: string): Promise<ControlCopy[]> {
  const rows = await sql.all<{ id: string; def: string; color: string; color2: string | null; blemish: number; seed: number; crate: string; no_trade: number | null; at: number; given: number | null; worn: number; etched: number }>(
    `SELECT i.id, i.def, i.color, i.color2, i.blemish, i.seed, i.crate, i.no_trade, MAX(i.created_at, COALESCE(i.got_at, 0)) AS at,
       MAX(i.created_at, COALESCE(i.got_at, 0), COALESCE(i.forged_at, 0)) >= ${coinsGivenAt("?1")} AS given,
       EXISTS (SELECT 1 FROM equipped_items e WHERE e.user_id = ?1 AND e.item_id = i.id) OR EXISTS (SELECT 1 FROM equipped q WHERE q.user_id = ?1 AND q.item_id = i.id) AS worn,
       (SELECT COUNT(*) FROM etchings t WHERE t.item_id = i.id) AS etched
     FROM items i WHERE i.user_id = ?1 ORDER BY at DESC, i.id`,
    userId,
  );
  return rows.map((r) => ({
    id: r.id,
    def: r.def,
    color: r.color,
    ...(r.color2 ? { color2: r.color2 } : {}),
    blemish: r.blemish,
    seed: r.seed,
    name: copyName(r),
    words: copyWords(r),
    at: r.at,
    from: fromWords(r.crate),
    worn: r.worn === 1,
    etched: r.etched,
    locked: r.given === 1 || neverTradeable({ def: r.def, crate: r.crate, noTrade: r.no_trade === 1 }),
  }));
}

/** Crates, keys and tokens, each crate once: its given and bonus ones with the ordinary. */
async function holdsFor(sql: Sql, userId: string): Promise<ControlHolding[]> {
  const rows = await sql.all<{ kind: AssetKind; id: string; n: number }>(
    `SELECT 'series_crate' AS kind, crate AS id, n FROM series_crates WHERE user_id = ?1 AND n > 0
     UNION ALL SELECT 'boss_crate', crate, COUNT(*) FROM boss_crates WHERE user_id = ?1 GROUP BY crate
     UNION ALL SELECT 'keys', '', crate_keys FROM wallets WHERE user_id = ?1 AND crate_keys > 0
     UNION ALL SELECT 'token', boss, n FROM boss_tokens WHERE user_id = ?1 AND n > 0`,
    userId,
  );
  const out = new Map<string, ControlHolding>();
  for (const r of rows) {
    const id = crateOfAsset(r.id);
    const key = `${r.kind} ${id}`;
    const now = out.get(key) ?? { thing: r.kind === "keys" ? { kind: "keys", n: 0 } : { kind: r.kind === "token" ? "tokens" : "crate", id, n: 0 }, name: "", n: 0, given: 0 };
    now.n += r.n;
    now.thing = { ...now.thing, n: now.n };
    now.given += r.id.startsWith(GIFT_PREFIX) ? r.n : 0;
    now.name = r.kind === "keys" ? "Crate key" : r.kind === "token" ? `${BOSS_ROSTER.find((b) => b.id === id)?.name ?? id} token` : crateName(id);
    out.set(key, now);
  }
  return [...out.values()];
}

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;
const MODES: Readonly<Record<string, string>> = { crowd: "50 v 50", classic: "Classic", boss: "Boss battle", squads: "Squads" };
/** The last matches of every kind that keeps its results: the crowd modes', Squads' and ranked 1 v 1s. */
async function matchesFor(sql: Sql, userId: string): Promise<ControlPlayer["matches"]> {
  const [results, duels] = await Promise.all([
    sql.all<{ mode: string; online: number; placement: number; players: number; team_won: number | null; boss_id: string | null; at: number }>(
      "SELECT mode, online, placement, players, team_won, boss_id, played_at AS at FROM results WHERE user_id = ? ORDER BY played_at DESC, id DESC LIMIT ?",
      userId,
      MATCHES,
    ),
    sql.all<{ white_id: string; result: string; at: number }>(
      "SELECT white_id, result, ended_at AS at FROM ranked_1v1_games WHERE white_id = ?1 OR black_id = ?1 ORDER BY ended_at DESC, id DESC LIMIT ?2",
      userId,
      MATCHES,
    ),
  ]);
  return [
    ...results.map((r) => {
      const mode = `${MODES[r.mode] ?? r.mode}${r.online ? "" : ", solo"}`;
      const boss = BOSS_ROSTER.find((b) => b.id === r.boss_id)?.name ?? "the boss";
      const place = `${ordinal(r.placement)} of ${r.players}`;
      if (r.mode === "boss") return { at: r.at, mode, says: `${r.team_won ? "Beat" : "Lost to"} ${boss}.` };
      if (r.mode === "crowd" && r.team_won !== null) return { at: r.at, mode, says: `${r.team_won ? "Won" : "Didn't win"}, and finished ${place}.` };
      return { at: r.at, mode, says: `Finished ${place}.` };
    }),
    ...duels.map((d) => ({ at: d.at, mode: "Ranked 1 v 1", says: d.result === "1/2-1/2" ? "Drew." : (d.result === "1-0") === (d.white_id === userId) ? "Won." : "Lost." })),
  ]
    .sort((a, b) => b.at - a.at)
    .slice(0, MATCHES);
}

/** A player's page. null: no such account. */
export async function playerPage(sql: Sql, userId: string, reader: Reader, now: number): Promise<ControlPlayer | null> {
  const row = userId === DELETED_ID ? null : await sql.first<UserRow>(`${USER_ROWS} WHERE u.id = ?`, userId);
  if (!row) return null;
  const program = isProgram(reader);
  const [[player], coins, holds, copies, champions, shop, duel, modes, matches, bought, wrong] = await Promise.all([
    playerRows(sql, [row], reader),
    coinSplit(sql, userId),
    holdsFor(sql, userId),
    copiesFor(sql, userId),
    championsOf(sql, userId),
    sql.all<{ item_id: string }>("SELECT item_id FROM inventory WHERE user_id = ? ORDER BY acquired_at DESC, item_id", userId),
    rankedSummary(sql, userId),
    Promise.all(RANK_MODES.map(async (m) => ({ mode: MODE_API_NAMES[m], ...(await modeSummary(sql, userId, m, now)) }))),
    matchesFor(sql, userId),
    program ? null : purchaseList(sql, userId, now),
    ledgerMismatches(sql, userId),
  ]);
  return {
    player: player!,
    lastSeen: row.last_seen,
    coins: { all: coins.coins, bought: program ? null : coins.bought, earned: program ? null : coins.earned },
    holds,
    copies,
    champions: champions.owned.map((c) => ({
      id: c.champion,
      chroma: c.chroma,
      name: `${chromaName(c.chroma)} ${championName(c.champion)}`,
      worn: champions.on?.champion === c.champion && champions.on.chroma === c.chroma,
    })),
    shop: shop.flatMap((s) => {
      const it = shopItem(s.item_id);
      return it ? [{ id: it.id, kind: it.slot, name: shopName(it) }] : [];
    }),
    ranks: [{ mode: "1v1", ...duel }, ...modes].filter((m) => m.games > 0).map(({ mode, rank, games, wins }) => ({ mode, rank, games, wins })),
    matches,
    purchases: bought && bought.purchases.map((p) => ({ order: p.order, coins: p.coins, cents: p.cents, status: p.status, at: p.paidAt })),
    links: { payments: program ? null : `/admin/payments/account/${encodeURIComponent(userId)}`, case: program || row.fair === null ? null : `/admin/fairplay/case/${encodeURIComponent(userId)}` },
    wrong: wrong.filter((w) => !program || w.kind !== "purchase").map((w) => {
      const words = assetWords(w.kind as AssetKind, w.asset, Math.abs(w.diff)) ?? "a purchase's coins";
      return w.diff > 0 ? `They have ${words} more than their history adds up to.` : `They have ${words} less than their history adds up to.`;
    }),
  };
}

// ---------------- Done lately ----------------

/** What we gave, took, put back and undid, newest first. */
export async function actsLately(sql: Sql, reader: Reader, before: string | null): Promise<ControlActs> {
  const from = readCursor(before);
  const cols = LOG_COLS.split(", ").map((c) => `l.${c}`).join(", ");
  const rows = await sql.all<LogRow & { why: string | null; user_id: string | null; name: string | null; undone: number }>(
    `SELECT ${cols}, w.why, u.id AS user_id, u.name, EXISTS (SELECT 1 FROM control_log x WHERE x.undoes = l.id) AS undone
     FROM control_log l LEFT JOIN control_why w ON w.id = l.id LEFT JOIN ledger_accounts a ON a.account = l.account LEFT JOIN users u ON u.id = a.user_id
     ${from ? "WHERE l.at < ?2 OR (l.at = ?2 AND l.id < ?3)" : ""} ORDER BY l.at DESC, l.id DESC LIMIT ?1`,
    ACTS_PAGE + 1,
    ...(from ? [from.at, from.id] : []),
  );
  const page = rows.slice(0, ACTS_PAGE);
  return {
    acts: page.map((r): ControlActRow => {
      const label = "Undo";
      const no = r.act === "undo" ? CONTROL_LINES.noUndo : r.undone ? CONTROL_LINES.undoneAlready : r.user_id === null ? CONTROL_LINES.gone : null;
      return {
        id: r.id,
        at: r.at,
        by: whoDid(r.by, reader),
        says: r.says,
        why: r.why,
        player: r.user_id === null ? null : { id: r.user_id, name: r.name! },
        over: r.past === 1,
        button: no ? { label, no } : { label, act: { do: "undo", id: r.id } },
      };
    }),
    more: rows.length > ACTS_PAGE ? cursorOf(page[page.length - 1]!) : null,
  };
}
