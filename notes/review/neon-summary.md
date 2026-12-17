# Neon's (Gemini's) review of all nine PRs (summary and merge order), Dec 17

An outside reviewer's findings, relayed by Eric. Each one is a claim to verify against the branch, not a fact: fix what is real, and for what isn't, write why with the evidence (file:line, docs). See also neon-fairplay-audit.md.

## Complete 9-PR Action & Merge Summary (`#1447`–`#1455`)

| PR | Status / Verdict | Must-Fix Before Merge |
| --- | --- | --- |
| **#1450** Load Test Report | **Merge report + treat D1 overload as launch blocker** | Add WS timeout guard in `player.ts`; prioritize Tier-1 D1 fixes (`schemaRun` rethrow, `/api/me` batching, guest `/api/quests` skip, 503 retry, and root-causing the 41 silent Lobby DO errors + 23 away removals)

 |
| **#1447** Runbook & Checklist | **Fix docs before merge** | Update legal sign-off line to match Nov 30 rule; align `payments.md:102` refund rule; add D1 overload playbook + missing launch flags (`GLOBAL_CHAT_BOTS`, `SHOP_FREE`, Cloudflare dashboard toggles, `ALERTS.playRoutes` gaps); verify `PAUSE_TRADES` in `PAUSABLE`

 |
| **#1449** Throwaway Emails | **Nearly ready** | Audit privacy relays (`privaterelay.appleid.com`, `duck.com`, `mozmail.com`, `simplelogin.com`) against the bundled list; verify trailing-dot/IDN normalization and no alternate email-attach route

 |
| **#1448** Trade Reversal | **Fix before merge** | Warn/confirm on one-sided partial reversals; keep admin `reason` out of players' GDPR export (or make both-visible warning unmissable); fix `SELECT DISTINCT` duplicate after account deletion; scope `payments_log` query by `user_id`; add `Cache-Control: no-store`; verify multi-copy atomic guard in `moveCopiesStatements`

 |
| **#1451** Security Headers | **Fix before merge + dashboard check** | Don't stamp `API_CSP` onto `env.ASSETS.fetch()` HTML in prod; check all 4 Cloudflare auto-inject toggles (Bot Fight Mode JS, Web Analytics, Email Obfuscation, Rocket Loader); filter extension `blockedURI`s in `problems.ts`; verify `img-src data:` and explicit `worker-src 'self'`; confirm Safari 16+ floor

 |
| **#1454** Queue Per Account | **Verify diff & fix Squads** | Verify `matchmaker.ts` decrements by *new holds*, not prefix count `got`; add per-`uid` hold dedupe for Squads lobbies; refresh `until` on duplicate holds and check active-only seated filter

 |
| **#1453** Host Faults | **Fix before merge** | Broadcast `hostId` on silent host handoff so `net.ts` `isHost` stays in sync; ensure `scoreTimeout` rotates unresponsive hosts; flush `hostFaults` on early resign and read lobby's `judges.hostFaultRounds`

 |
| **#1452** Squads Lone Sample | **Fix before merge (merge before #1455)** | Isolate Squads checks from 50 v 50's `"audit"` pool; raise `fairHoldMs` above `requestMs` (16–18 s); decouple `recordJudgeStrikes` from owner reward row; calibrate `soloBlame` for Squads 250k vs. 400k

 |
| **#1455** Squads Server Top | **Fix & merge after #1452** | Reserve slots for `fallbackTop`'s 3 extras inside the 15-move cap so colluders can't crowd them out; align `fairHoldMs` ≥ `spotWaitMs` + isolate pool; dedupe `~lone` + `~spot` on the same job (no double-search / double-strike); strike all agreeing party devices in `job.by`

 |

**Recommended merge sequence:** `#1450` (report) → `#1447` (docs) → `#1449` → `#1448` → `#1451` (touches `settings.ts`) → `#1454` → `#1453` → `#1452` → `#1455` (resolving the 3-file merge with `#1452` + deduping `~lone`/`~spot`).
