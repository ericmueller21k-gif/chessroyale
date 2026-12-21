# Brief: #1522's second fix round (dungeon save, delta review findings, Dec 21)

Fresh fix helper. Opus, effort xhigh (stored data: which account a run lands in; losing a run). Full lane. Branch `claude/dungeon-save`
(PR #1522, head 35b05903); push to it, never force-push. Read notes/delta-review-dungeon-save.md on claude/director-notes whole, and
notes/review-dungeon-save.md for context; `notes/briefs/rules-common.md` holds.

Do:
- **Should 1 (S2 hole via the wall follow, DungeonTokens.tsx:196, :332):** the follow writes to storage only when the run is this
  player's (an `own` ref set at mount by mine, by setRun and by took, or whatever closes it cleanly). Add the reviewer's probe as a test
  (Cara breaks the wall on a shared device, her GET fails; Ben returns: his deep run is untouched on the server and on the device).
- **Should 2 (fight returns never saved when the base went stale):** the fuller fix: on a result mount, hold the settle until the server
  answers (bounded by the same wait), then take or settle. If a take is still refused, say so in one line (writing.md) in an existing
  line slot, nothing shifts. Fix docs/areas' "the next takes it" to the truth.
- **Nits 1-4:** one send in flight at a time (queue the leave send behind a checkpoint); stamps strictly increase per device even
  against a fast-clocked copy (or break ties deterministically); drop the "before the records = yours" rule if the e2e seeds can write a
  record instead (they can: update the seeds); grey Start over and a waiting fight's restart during the wait too (in place).
- Tests that fail before and pass after for both Shoulds.

Prove: typecheck, the touched unit tests, the touched e2e tests locally, `node scripts/impact.mjs --diff`. Push; wait for CI (full-e2e)
green. Update notes/pr-body-dungeon-save.md ("Review fixes, round 2"; checks old → new). Report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message. A final delta review follows. About an hour.
