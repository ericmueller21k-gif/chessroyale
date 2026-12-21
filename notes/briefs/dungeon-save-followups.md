# Brief: the dungeon save's follow-ups after #1599 (Dec 21)

Fresh helper. Opus, effort xhigh (a player's saved run). Full lane (`full-e2e`; a short delta review after). New branch
`claude/dungeon-save-followups` from main (#1599 merged as a651f6e3). `rules-common.md` holds. Read
notes/delta3-review-dungeon-save-nits.md (090bdbe4) on claude/director-notes, and #1599's PR body follow-ups.

Do:
1. **Should 1 (on main before #1599 too):** one phone can lose its own offline play (a save lands but its answer is lost, then four more
   checkpoints fail offline in the same visit; `SENT_KEPT = 4` drops the stamp the server holds). The reviewer's fix: `SENT_KEPT` 4 → 60
   (server-save.ts:44) and `DUNGEON_LIMITS.base` 8 → 64 (packages/server/src/dungeon.ts:87); both numbers into settings if they aren't.
   A unit test of the scenario.
2. **Nit 1:** two tabs whose saves cross: the one-line skip at server-save.ts:260. Test.
3. **Nit 2:** a page restored with Back (`pageshow` `persisted`) isn't "left": DungeonTokens.tsx:472, pass `persisted` as `hidden`. Test if cheap.
4. **Two tabs plus another device** (76 of 4,500 orders; main 83): the first tab's older run replaces the other device's copy. Fix the cause
   (a tab whose run a sibling tab has replaced stops writing over the device's run: e.g. a BroadcastChannel/storage event the house
   already uses, or the per-maze record's stamp checked before each send). If it needs a bigger change than about 40 lines, stop and
   report the design instead.
Keep a random-order property test in dungeon-save.test.ts (both devices' play never lost; your own play never lost), a few hundred orders
in CI, run at 20,000 locally and report the counts before/after.

Prove: typecheck, dungeon unit tests, touched e2e locally, `node scripts/impact.mjs --diff`. Push; PR body to
notes/pr-body-dungeon-save-followups.md; wait for CI green, 0 flaky (read it yourself: `bash notes/tools/flaky.sh <sha>`); report to the
director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message. About an hour.
