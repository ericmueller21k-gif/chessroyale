import { levelOf } from "@chessroyale/core";
import { grantReward, type Sql } from "./accounts.ts";
import { countBossBattle } from "./boss-tokens.ts";
import { logCase } from "./fairplay.ts";
import { StillHeld, onHold, type HeldKind } from "./held-games.ts";
import { applyOp, ledgerAccount, type LedgerAccount } from "./ledger.ts";
import { counted } from "./query-count.ts";
import { heldQuestOps, type HeldQuestGame } from "./quests.ts";
import { payLevels } from "./rewards.ts";
import { heldCounts } from "./scoresheets-store.ts";
import { squadsDailyCap } from "./squads-cap.ts";
import { grantXp, xpOf, type HeldGame } from "./xp.ts";

/**
 * Held games paid back (held-games.ts keeps them; docs/decisions/2026-12-31-held-games.md). The 15-minute schedule runs this for every
 * account with held rows whose case is no longer in review, pooled or banned, whoever decided it and however. Its rows are paid oldest
 * first through the code that pays any game, each at the time it was played, so that day's caps, daily reward and streak hold as they
 * would have; then the quests of those days (quests.ts heldQuestOps). Every payment is keyed as the game's own would have been, so a run
 * cut short goes on at the next and nothing is paid twice. The rows go once all of them are paid. A ban keeps them, in case it's lifted.
 */
interface HeldRow {
  id: number;
  kind: HeldKind;
  key: string;
  at: number;
  facts: string;
}

/** An account's rows may be paid: its case is decided. */
const DECIDED = "NOT EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = h.user_id AND c.status IN ('review', 'pool', 'banned'))";
/** The queries kept free for one more row (a game's grant with everything owed at once), or for an account's quests and its last writes. */
const PER_ROW = 45;

/** One run, of at most about `queries` queries. Answers the rows paid and the accounts finished. */
export async function payHeldGames(sql0: Sql, now: number, queries: number, failed: (e: unknown) => void = () => undefined): Promise<{ rows: number; accounts: number }> {
  const { sql, used } = counted(sql0);
  const room = () => used() + PER_ROW <= queries;
  const out = { rows: 0, accounts: 0 };
  if (!room()) return out;
  const owed = await sql.all<{ user_id: string }>(`SELECT h.user_id FROM held_games h WHERE ${DECIDED} GROUP BY h.user_id ORDER BY MIN(h.id) LIMIT 50`);
  for (const { user_id } of owed) {
    if (!room()) break;
    // (One account's failure waits for the next run, and never holds up another's.)
    try {
      const r = await payAccount(sql, user_id, now, room);
      out.rows += r.rows;
      if (r.done) out.accounts++;
    } catch (e) {
      if (!(e instanceof StillHeld)) failed(e);
    }
  }
  return out;
}

async function payAccount(sql: Sql, userId: string, now: number, room: () => boolean): Promise<{ rows: number; done: boolean }> {
  const me = await ledgerAccount(sql, userId);
  if (!me) {
    await sql.run("DELETE FROM held_games WHERE user_id = ?1 AND NOT EXISTS (SELECT 1 FROM users WHERE id = ?1)", userId);
    return { rows: 0, done: true };
  }
  let rows = 0;
  while (room()) {
    const waiting = await sql.all<HeldRow>("SELECT id, kind, key, at, facts FROM held_games WHERE user_id = ? AND paid_at IS NULL ORDER BY at, id LIMIT 20", userId);
    if (!waiting.length) {
      await finish(sql, me, now);
      return { rows, done: true };
    }
    for (const row of waiting) {
      if (!room()) return { rows, done: false };
      await payRow(sql, me, row);
      await sql.run("UPDATE held_games SET paid_at = ? WHERE id = ?", now, row.id);
      rows++;
    }
  }
  return { rows, done: false };
}

/** One row, paid as it would have been. Throws StillHeld if the account is held again. */
async function payRow(sql: Sql, me: LedgerAccount, row: HeldRow): Promise<void> {
  if (row.kind === "game") {
    const { why, boost, quest, ...game } = JSON.parse(row.facts) as HeldGame;
    // (A reviewed game moved its quests as it was played.)
    await grantXp(sql, me.user, { ...game, ...(why === "hold" && quest ? { quest } : {}), key: row.key, now: row.at, back: { boost } });
  } else if (row.kind === "reward") {
    const { coins, crates } = JSON.parse(row.facts) as { coins: number; crates: number };
    await grantReward(sql, me.user, coins, crates, row.key, row.at, row.key.startsWith("squads:") ? squadsDailyCap(row.at) : undefined, true);
  } else if (row.kind === "drop") {
    await countBossBattle(sql, me.user, row.at, { ...(JSON.parse(row.facts) as { battle: string; off?: string[]; signedInOnly?: boolean }), op: row.key, back: true });
  } else {
    if (await onHold(sql, me.user)) throw new StillHeld();
    const s = heldCounts(me.user, row.key, row.at, row.facts);
    await sql.run(s.sql, ...s.params);
  }
}

/** Every row paid: the quests of those days, the levels their XP reaches, a line on the case, and the rows gone. */
async function finish(sql: Sql, me: LedgerAccount, now: number): Promise<void> {
  const rows = await sql.all<HeldRow>("SELECT id, kind, key, at, facts FROM held_games WHERE user_id = ? AND kind = 'game' ORDER BY at, id", me.user);
  const games = rows.map((r) => ({ key: r.key, at: r.at, facts: JSON.parse(r.facts) as HeldGame }));
  const quests: HeldQuestGame[] = games.flatMap(({ key, at, facts: f }) => (f.why === "hold" && f.quest ? [{ key, at, quest: { mode: f.quest, won: f.facts.won, ms: f.facts.ms } }] : []));
  const before = await xpOf(sql, me.user);
  for (const op of await heldQuestOps(sql, me, quests)) await applyOp(sql, me, op);
  const after = await xpOf(sql, me.user);
  if (levelOf(after) > levelOf(before)) await payLevels(sql, me, before, after, `held:${rows.at(-1)!.key}`, now);
  await logCase(sql, me.user, "note", "schedule", `held games paid back: ${games.length}`, now);
  await sql.run("DELETE FROM held_games WHERE user_id = ? AND paid_at IS NOT NULL", me.user);
}
