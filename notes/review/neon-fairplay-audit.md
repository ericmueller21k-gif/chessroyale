# Neon's (Gemini's) review of the fair-play audit (item 6 overview; applies to #1452–#1455), Dec 17

An outside reviewer's findings, relayed by Eric. Each one is a claim to verify against the branch, not a fact: fix what is real, and for what isn't, write why with the evidence (file:line, docs).

## Item 6 Overview — Fair-Play Trust Gaps Audit (`6-fairplay-audit.md`)

I'll review PRs `#1452`, `#1453`, `#1454`, and `#1455` individually once you send `6-fp-*.md`, but the audit overview already surfaces **3 structural issues** to carry into those reviews:

* **High — Shared `"audit"` daily search budget creates a DoS / Fail-Open vector across `#1452` and `#1455`:**
* Both Squads lone-party samples (`#1452`, est. up to ~30 searches per lone lobby) and Squads spot checks (`#1455`) draw from the **same `"audit"` bucket** as 50 v 50 live audits (`ENGINE_SERVER.auditShare = 1/3` of 3,000 = **1,000 searches/day** total).
* Just **~34 lone Squads lobbies** in a day exhaust the entire site's `"audit"` budget — simultaneously forcing 50 v 50 live audits to degrade (or fail closed as `unaudited` / unranked) **while Squads checks fail OPEN** (*"the answer stands and the crates are paid, as on main today"*).
* **Fix direction:** Isolate Squads into its own daily budget/cap so lone Squads lobbies can never starve 50 v 50 live audits, and consider capping or failing closed on lone-Squads crate payouts when the Squads check budget is empty.


* **Medium — Bullet 4 (`#1454`, queue per account) only covers Squads' line, not Squads' filling lobby:**
* The audit notes `#1454` fixes 50 v 50 and raids fully, but *"for Squads, only the line"* — flagging a potential gap where one account can still hold multiple seats once placed into filling Squads lobbies (will inspect closely in `6-fp-queue-account.md`).




* **Low — Bullet 3 (`measuredNps`) safe to mark done on `ROADMAP.md`, with two noted exceptions:**
* Main lobby 50 v 50 judging already ignores claimed `nps` (since Dec 3 `#1194`). When marking Bullet 3 done, note that Squads `pickDevices` still orders by claimed device class + claimed `nps` tie-break, and `BOSS_CHECK` (`computerLike`) still reads claimed `tablet`/`nps` (matching Pass 3-6 #52).




* **Merge order note:** Merge `#1451` (security headers) before `#1452` and `#1455`, then merge `#1452` and apply the documented 3-file merge resolution (`settings.ts`, `squads-bots.ts`, `squads-lobby.ts`) onto `#1455` and re-run the 175 Squads tests.
