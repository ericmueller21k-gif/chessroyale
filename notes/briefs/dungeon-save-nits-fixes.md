# Brief: fix round for #1599 (dungeon save's last nits), Dec 21

Fresh helper. Opus, effort xhigh (a player's saved run). Full lane. Work ON the PR branch `claude/dungeon-save-nits` (PR #1599, head
a1c79761; pull it first; no force-push). Review: notes/delta-review-dungeon-save-nits.md on claude/director-notes. `rules-common.md` holds.

Do:
1. **The Should** (server-save.ts ~233-246): a leave queued behind a stalled checkpoint can, once the 10 s limit ends, name another
   device's newer copy as its base and replace it. Fix as the reviewer sketched: each sender remembers the copy it last agreed on and
   sends nothing once the record's base has changed under it. A unit test of the reviewer's scenario (fails on a1c79761, passes after).
2. **Nit 2:** tie a kept result to its fight (the fight's id/kind in the kept record); a kept result never settles a different fight.
   One unit test.
3. **Nit 1:** a leave sent because the page was only hidden (not unloading) gets the same `saveSendMs` limit; the real unload keeps
   keepalive and no limit. One unit test if cheap.
4. Nits 3 and 4: leave them; add them to the PR body as follow-ups (one line each).

Prove: typecheck, dungeon-save unit tests, the touched e2e locally (`--repeat-each 5` on phone and desktop with retries off for any test
you touch), `node scripts/impact.mjs --since a1c79761`. Push; update notes/pr-body-dungeon-save-nits.md (this round; checks old → new).
Wait for CI green and read the result job's flaky list yourself (`bash notes/tools/flaky.sh <sha>` from director-notes): 0 flaky, or fix
it. Then report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message. About 45 minutes.
