import { CHAMPION_LINES, PAGE_TOO_OLD, SHOP, championOfAsset, championPrice, isChroma, rollChampion, shortOfCoins, type ChampionCopy, type Rng, type ShopState } from "@chessroyale/core";
import { SPEND_RETRY, otherPrice, shopState, type BuyRefused, type Sql } from "./accounts.ts";
import { championsOf } from "./champions-schema.ts";
import { cond, firstLeg, keyFor, leg, ledgerAccount, opKeys } from "./ledger.ts";
import { openingRng } from "./locker.ts";
import { applySpend, coinState } from "./purchases.ts";

type Refused = { ok: false; message: string };

/** What the buy `op` gave, as stored (null: no such buy). */
const boughtBy = async (sql: Sql, op: string): Promise<ChampionCopy | null> => {
  const l = await firstLeg(sql, op);
  return l?.asset_kind === "champion" ? championOfAsset(l.asset_id) : null;
};

/** Whether `shown`, the champions the page worked its odds out from, are the ones on sale (`roll`), in any order. Anything else sent isn't. */
const sameChampions = (shown: unknown, roll: readonly string[]): boolean => {
  const on = new Set<unknown>(roll);
  return Array.isArray(shown) && shown.every((id) => on.has(id)) && new Set(shown).size === on.size;
};

/** How often a buy rolls again when another buy at the same moment took what it rolled. */
const ROLLS = 5;

/**
 * Buys a random champion in a random color for coins (Dec 21; core champions.ts has the roll), built as buyShopCrates is: the server rolls,
 * and one ledger op in one transaction puts the champion in and takes the coins, earned first. The op's key is the app's request id for the
 * tap (`champion:<ledger id>:<request>`): a retry answers the first buy's champion and is never charged or rolled again. It applies only
 * while that champion and color aren't yours, so of two buys that rolled the same at once, one lands and the other, uncharged, rolls again.
 * `roll`: the champions on sale (SHOP.champions.roll; a test server's own list). `shown`: the price the page showed (accounts.ts otherPrice).
 * `champions`: the ones its odds were worked out from (null: it sent none). Others than those on sale: refused with "Reload it", nothing charged, as
 * an open page can't show the new odds (Dec 27). None at all: the server's own call, which showed nobody any odds.
 */
export async function buyChampion(
  sql: Sql,
  userId: string,
  request: string | null,
  now: number,
  opts: { admin?: boolean; rng?: Rng; roll?: readonly string[]; shown?: unknown; champions?: unknown } = {},
): Promise<{ ok: true; shop: ShopState; bought: ChampionCopy } | BuyRefused> {
  const me = request ? await ledgerAccount(sql, userId) : null;
  if (!request || !me) return { ok: false, message: SPEND_RETRY };
  const op = keyFor(opKeys.request("champion", request), me);
  const answer = async (bought: ChampionCopy) => ({ ok: true as const, shop: await shopState(sql, userId, opts.admin), bought });
  // (A retry of a buy made already, even with the coins or the last champion gone since.)
  const first = await boughtBy(sql, op);
  if (first) return answer(first);
  const roll = opts.roll ?? SHOP.champions.roll;
  if (!roll.length) return { ok: false, message: CHAMPION_LINES.soon };
  const rng = opts.rng ?? openingRng();
  const price = championPrice();
  if (opts.champions !== undefined && !sameChampions(opts.champions, roll)) return { ok: false, price, message: PAGE_TOO_OLD };
  const moved = otherPrice(opts.shown, price);
  if (moved) return moved;
  for (let i = 0; i < ROLLS; i++) {
    const got = rollChampion(rng, (await championsOf(sql, userId)).owned, roll);
    if (!got) {
      // (None left: this same tap's other attempt may have just bought the last one.)
      const late = await boughtBy(sql, op);
      return late ? answer(late) : { ok: false, message: CHAMPION_LINES.all };
    }
    const done = await applySpend(sql, me, price, (spend) => ({
      id: op,
      reason: "champion",
      now,
      when: cond(`NOT EXISTS (SELECT 1 FROM champions WHERE user_id = ? AND champion = ? AND chroma = ?) AND (${spend.when.sql})`, userId, got.champion, got.chroma, ...spend.when.params),
      legs: [leg.champion(userId, got, now), ...spend.legs],
    }));
    // (Not applied by this attempt: another attempt of the same request may have, meanwhile. Either way the answer is what's stored.)
    const stored = await boughtBy(sql, op);
    if (stored) return answer(stored);
    if (done === "short") return { ok: false, short: true, message: shortOfCoins(price, (await coinState(sql, userId)).coins) };
  }
  return { ok: false, message: SPEND_RETRY };
}

/**
 * Wears a champion you own, in a chroma you own of his or (`chroma` null) his own look, in its primary or secondary colors; `champion` null
 * goes back to the God King. Whether it's yours is checked in the statement that writes the row, as wearCopy's.
 */
export async function wearChampion(
  sql: Sql,
  userId: string,
  want: { champion?: unknown; chroma?: unknown; colors?: unknown },
  admin = false,
): Promise<{ ok: true; shop: ShopState } | Refused> {
  const { champion, chroma } = want;
  if (champion === null) await sql.run("DELETE FROM champion_on WHERE user_id = ?", userId);
  else {
    const color = chroma === null || chroma === undefined ? null : typeof chroma === "string" && isChroma(chroma) ? chroma : undefined;
    const row =
      typeof champion === "string" &&
      color !== undefined &&
      (await sql.first(
        `INSERT INTO champion_on (user_id, champion, chroma, colors) SELECT ?1, ?2, ?3, ?4
         WHERE EXISTS (SELECT 1 FROM champions WHERE user_id = ?1 AND champion = ?2 AND (?3 IS NULL OR chroma = ?3))
         ON CONFLICT (user_id) DO UPDATE SET champion = excluded.champion, chroma = excluded.chroma, colors = excluded.colors RETURNING champion`,
        userId,
        champion,
        color,
        want.colors === "secondary" ? "secondary" : "primary",
      ));
    if (!row) return { ok: false, message: CHAMPION_LINES.notYours };
  }
  return { ok: true, shop: await shopState(sql, userId, admin) };
}
