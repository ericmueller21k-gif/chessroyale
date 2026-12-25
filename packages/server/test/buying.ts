import type { Sql } from "../src/accounts.ts";
import * as purchases from "../src/purchases.ts";

/**
 * The buying calls as the tests make them, for a buyer whose region isn't known unless a test says one. In the code the region is a
 * required parameter, so the typecheck makes every route say it.
 */
export const buyStatus = (sql: Sql, userId: string, country: string | null, now: number, paused?: boolean, onSale?: boolean, region: string | null = null) =>
  purchases.buyStatus(sql, userId, country, now, paused, onSale, region);
export const answerBand = (sql: Sql, userId: string, answer: unknown, country: string | null, now: number, paused?: boolean, onSale?: boolean, region: string | null = null) =>
  purchases.answerBand(sql, userId, answer, country, now, paused, onSale, region);
export const recordCheckout = (
  sql: Sql,
  user: Parameters<typeof purchases.recordCheckout>[1],
  packId: unknown,
  sessionId: string,
  now: number,
  country: string | null,
  paused: boolean,
  onSale?: boolean,
  region: string | null = null,
) => purchases.recordCheckout(sql, user, packId, sessionId, now, country, paused, onSale, region);
