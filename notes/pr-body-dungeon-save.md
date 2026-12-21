Holiday dungeon step 4: the maze run saved on the server at checkpoints

A signed-in player's maze run is kept on the server too, so it follows the account to another device. **Full lane** (stored data: a D1
table, the download and erase, the privacy policy): `full-e2e` label on; two review rounds done, a final delta review next.

**What changed**
- Server `dungeon.ts`: table `dungeon_runs`, `GET`/`POST /api/dungeon/run`; every field checked and capped, unknown fields dropped, no fight
  stored; only `DUNGEON_TOKENS.saved` mazes; `ensureSchema` makes the table (no migration). App `server-save.ts`: the device's copy paints
  first; the server gets the run at checkpoints (a fight's result, a present, a piece picked up, the end, Start over, leaving).
- "Download my data" lists the runs; Delete account removes them. Guests where sign-in is set up: nothing asked or sent.

**Review fixes (Dec 21).** S1: a save names the server copies its run grew from (`base`) and goes in only over one of them; the maze waits
up to `saveWaitMs` (4 s) for the server's answer. S2: the device's run is the account's that played it; Delete account forgets every
`hunchess.` key. Nits 1-8 done.

**Review fixes, round 2 (Dec 21).** S1: following the account's wall writes the device's run only when it's yours (`followed`), so another
account's new run can't go up into the last one's. S2: back from a fight, the result waits under the cover for the server's answer; a copy
saved on another device meanwhile is taken and the result dropped. Nit 1: one send at a time, leaving queued behind a checkpoint; an answer
never lowers the copy agreed on. Nit 2: a stamp above a fast clock's copy steps up at random (under a second); a save refused for a stamp
the server holds from elsewhere is stamped again. Nit 3: a run with no record isn't yours. Nit 4: Start over and a fight's restart wait too.

**What players see.** On a second device the maze opens where they left it: "We picked up your saved run." While the server answers (at most
4 s) the tokens and Start over are greyed in place; back from a fight the black cover stays until then. If the answer comes after the wait
and they've played, the line reads "Your run was saved on another device. Leave and come back in to pick it up." (two rows at every key
size, top unmoved; sheet on `stills/1522`, b9c43d56). Someone else's run on a shared device isn't shown. The privacy policy adds the run.

**Checks (old → new).** New: `server/test/dungeon.test.ts` (15), `app/test/dungeon-save.test.ts` (28), `e2e/dungeon-save.spec.ts` (7).
Round 1: server "newer save wins" → "only over the copy it grew from"; app `takeServer` → `weigh`; source-text checks → two-device flows and
e2e; `account-load.test.ts` sweep; `account-data.test.ts` save call; `dungeon-tokens.spec` walk starts by Start over.
Round 2: "leaving sends at once, whatever is on its way" → "at once when nothing is, else right after its answer"; "a run kept before the
records is yours" → "one with no record isn't"; a stamp above a fast copy `ahead + 1` → "within a second above it". New: the wall followed
on a shared tablet, a late answer never lowering base, the fast-clock tie (each fails without its fix); e2e: a fight's return picks up a
copy saved meanwhile (fails with the result settled at once), the late answer's line and Start over greyed. Seeds in five maze specs write
a record (`keepMazeRun`). No `eric.md` guard touched.
Run here: typecheck; touched unit tests (147); e2e `dungeon-save.spec.ts` (7) and three reseeded maze tests (phone). CI: the full suite.

**Final delta review (round 2):** 0 Blockers, 0 Shoulds, 4 Nits (notes/delta2-review-dungeon-save.md). On the first visit after this deploys, an admin's current maze run starts over: it has no record and the server has no copy yet. Nits left for a follow-up: a pending fight result kept across a reload during the hold; a timeout on checkpoint sends so a lost answer can't hold back the leave; the "saved on another device" line kept for the visit.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
