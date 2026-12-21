import { SANTA_MATCH } from "@chessroyale/core";
import { d1Sql, ensureSchema } from "./accounts.ts";
import { staleAdmin } from "./admin.ts";
import { asker, type TestLadderEnv } from "./test-ladder.ts";
import { lockBoss, towerUnlocks, unlockBoss } from "./tower.ts";

/**
 * Santa unlocked in Boss Battle for testing (Dec 21, the director's brief: "Admin switch to unlock for testing"): an admin's own account
 * only, from Settings, "Testing". On writes the row his refereed win writes (tower.ts unlockBoss), so his card and every pick of him work
 * as after a win; off takes it away again, so the locked card can be tried too. The Claus Crate is never touched: only a win grants it.
 *   GET  /api/admin/santa-unlock       → { on }
 *   POST /api/admin/santa-unlock {on}  → { on }
 * Anyone else: "Not found"; an admin's session older than the admin pages allow: "sign in again" (staleAdmin), as the test ladder's.
 */
export async function handleSantaUnlock(request: Request, env: TestLadderEnv, opts: { now?: number } = {}): Promise<Response | null> {
  if (new URL(request.url).pathname !== "/api/admin/santa-unlock") return null;
  if (!env.DB) return json({ message: "Not found" }, 404);
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const now = opts.now ?? Date.now();
  const me = await asker(request, env, sql, now);
  if (me === "stale") return staleAdmin(request);
  if (!me) return json({ message: "Not found" }, 404);
  const boss = SANTA_MATCH.boss;
  if (request.method === "GET") return json({ on: (await towerUnlocks(sql, me.id)).includes(boss) });
  if (request.method !== "POST") return json({ message: "GET or POST" }, 405);
  const body = (await request.json().catch(() => null)) as { on?: unknown } | null;
  if (typeof body?.on !== "boolean") return json({ message: "Send {on: true} or {on: false}." }, 400);
  await (body.on ? unlockBoss(sql, me.id, boss, now) : lockBoss(sql, me.id, boss));
  console.log(`santa unlock: ${body.on ? "on" : "off"} for ${me.id}`);
  return json({ on: body.on });
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
