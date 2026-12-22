import { ensureSchema, type Sql } from "./accounts.ts";
import { advancePayouts, currentEvents, ensureEvents } from "./events.ts";
import { eventDeepCheck } from "./fairplay-duel.ts";
import type { Env } from "./index.ts";

/** From this long before its start, the cron wakes an event's clock (ms): at least one 15-minute run falls in it. */
const WAKE_BEFORE_MS = 30 * 60_000;

/**
 * The Weekly Cup's part of the 15-minute cron (docs/areas/events.md): this week's and next week's rows made; each live or coming event's
 * clock (event-do.ts) woken from WAKE_BEFORE_MS before its start (it then sets its own alarm for the start, each round and the end; a wake
 * here also mends one lost to an eviction); and the held prizes' checks moved on (events.ts advancePayouts: fair play's checks; nothing is
 * paid until a person signs the event off on /admin/events).
 */
export async function eventsCron(env: Env, sql: Sql, now: number): Promise<void> {
  await ensureSchema(sql);
  await ensureEvents(sql, now);
  let failed: unknown;
  if (env.EVENTS) {
    for (const ev of await currentEvents(sql, now)) {
      if ((ev.status === "scheduled" && ev.starts_at - now <= WAKE_BEFORE_MS) || ev.status === "running") await env.EVENTS.get(env.EVENTS.idFromName(ev.id)).wake(ev.id).catch((e: unknown) => (failed = e));
    }
  }
  const r = await advancePayouts(sql, now, eventDeepCheck);
  if (r.checked) console.log(`weekly cup: ${r.checked} prizes checked, waiting for a person's sign-off`);
  // (A clock that didn't wake: the prizes moved on without it, and /admin/ops hears of it.)
  if (failed) throw failed;
}
