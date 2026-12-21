# Brief: finish #1522, the maze run saved on the server (Dec 21, Eric's queue)

Fresh helper. Opus, effort xhigh (stored data: a D1 table, an account's data export and erase, the privacy policy). Full lane.
Branch `claude/dungeon-save` (PR #1522, open, `full-e2e` label already on). Push to it; never force-push or rebase. Read
`notes/briefs/rules-common.md` (every rule holds), `CLAUDE.md`, `docs/areas/` pages that `node scripts/impact.mjs` names, and the PR's
body (`gh` is not for you: read it from the PR through the GitHub MCP `pull_request_read`, or from the branch's history).

## Do
1. **Merge main in** (`git merge origin/main`, a merge commit). Known conflicts: `e2e/areas.json`, `dungeon-tokens/DungeonTokens.tsx`,
   `dungeon-tokens/state.ts`, `screens/Legal.tsx`. Since Dec 19 main gained: the Snowman quest (wall, side quest, 5 random boss
   tokens, `flowsAlone`), Santa's fight from the maze and Santa playable (#1591: `boss_unlocks` 'santa', and a **Holiday Dungeon
   section in the privacy policy already**), the balance re-run, the polish batch (end card, 320 header). Keep everything main has.
2. **Bring the save up to today's run.** Every field the run has on main now (the Snowman's state, the wall, quest progress, any new
   pickups or holds) must be known to the server's check (`packages/server/src/dungeon.ts`): checked, capped, optional; unknown
   dropped; a fight never stored. Decide which new events are checkpoints (the Snowman's result like a fight's). A Snowman or Santa
   fight in progress is never saved; progress only. Prizes and unlocks stay where they're stored today (the run never grants them).
3. **The privacy policy:** one Holiday Dungeon section, merged: what #1591 wrote plus "your maze run, saved to your account so it
   follows you to another device". Date it today. Follow `docs/rules/writing.md`; legal calls are ours (`docs/decisions/2026-11-30-legal-calls.md`).
4. Guests: their run stays on the device, nothing sent (feedback: guests get nothing stored).
5. Update `docs/areas/` for the dungeon (how saving works) and the PR body.

## Prove
Typecheck; the server and app unit tests touched (dungeon.test.ts, dungeon-save.test.ts, account-data.test.ts, and the maze's);
`e2e/dungeon-save.spec.ts` and the dungeon-tokens checks you touch, locally 1-3 tests. A key-size sheet only if a screen changes.
`node scripts/impact.mjs --diff` before your last push. CI runs everything (full-e2e): wait for it, fix red.

## Deliver
Write the PR's full body to `notes/pr-body-dungeon-save.md` on claude/director-notes (what changed since Dec 19 on top of the old body,
player-visible changes and new text, checks old → new, lane: full). Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with
send_message when CI is green: what you did, any call you made (one decision note under 120 words if you made one). Then an independent
review follows (not yours). About an hour or two.
