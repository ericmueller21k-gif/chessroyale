import { it } from "vitest";
import { ensureSchema } from "../../../../packages/server/src/accounts.ts";
import { oneSidedPairs } from "../../../../packages/server/src/fairplay-pairs.ts";
import { memoryDb } from "../../../../packages/server/test/memory-db.ts";
it("scale", async () => {
  const { sql } = memoryDb(); await ensureSchema(sql); const N = 1_800_000_000_000;
  await sql.run("WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM c WHERE i < 3000) INSERT INTO users (id, name, created_at) SELECT 'u' || i, 'U' || i, 1 FROM c");
  await sql.run("WITH RECURSIVE c(i) AS (SELECT 1 UNION ALL SELECT i+1 FROM c WHERE i < 300000) INSERT INTO ranked_1v1_games (id, white_id, black_id, control, result, reason, moves, times, started_at, ended_at, nonce, white_points, black_points, pre) SELECT 'g' || i, 'u' || (1 + abs(random()) % 3000), 'u' || (1 + abs(random()) % 3000), 'blitz', CASE WHEN random() > 0 THEN '1-0' ELSE '0-1' END, 'mate', '', '', 1, ?1 - (i * 8000), 'n', 1, -1, '{\"w\":{\"r\":1500,\"rd\":60,\"g\":50},\"b\":{\"r\":1500,\"rd\":60,\"g\":50}}' FROM c", N);
  const t = performance.now(); const r = await oneSidedPairs(sql, N); console.log("SCALE", r.length, Math.round(performance.now() - t), "ms");
}, 60000);
