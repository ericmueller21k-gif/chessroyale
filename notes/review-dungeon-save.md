# Review: the maze run saved on the server (#1522, `claude/dungeon-save` at bca59332)

A fresh read-only pass in the full lane (xhigh), Dec 21. I read the brief, the finish brief, the PR body, CLAUDE.md, both decision notes,
the area page's "Saving" section and the whole diff, plus the host's wiring in App.tsx and the Santa and Snowman nets. I ran the three touched
unit files (49 tests, all pass) and one scratch probe on the stamps (deleted). CI at this head is green (the full suite). Nothing was pushed
to the PR's branch.

**Summary:** 0 Blockers, 2 Shoulds, 8 Nits. The server's check is tight, and a saved run can't be used to cheat: nothing on the server reads
`dungeon_runs`. Both Shoulds are ways the app can lose a run or put it in the wrong account. Both fixes are small.

## What holds (the brief's list)

1. **The server's check** (`packages/server/src/dungeon.ts`): every field is type-checked and capped. Unknown fields are dropped, and `fight`
   is always stored as null. The run is capped at 8 KB as JSON and the body at 16 KB. Only ids in `DUNGEON_TOKENS.saved` are accepted (one row
   per account and maze). `savedAt` is held to the server's clock. No session gets a 401, and the guest gate refuses guests first. There's
   no rate limit for this route beyond the general one (Nit 3).
2. **Cheating:** `dungeon_runs` is read only by `dungeon.ts` and `account-data.ts`. The game's real rewards all come from the ledger and the
   server's refereed matches: Santa's match, the Claus Crate and his unlock (`/api/dungeon/santa`), the Snowman's match and the golden present
   (`/api/dungeon/snowman`), and the wall with its boss tokens (`/api/dungeon/snowman/wall`). A crafted copy only changes what the device
   shows, and editing localStorage could already do that:
   - `done` with Santa beaten shows "You beat Santa!", but the server writes the prize line under it ("…Beat him again to win it.").
   - `wallDown: true` stands only while the account's wall is unknown, and the Snowman's refereed match checks the ledger's wall anyway.
   - A run's `tokens` are the maze's piece tokens, not boss tokens.
3. **Sync:**
   - Newest wins.
   - An untouched run is never sent, and following the account's wall isn't stamped.
   - The server's copy is taken only before you play (but see Should 1).
   - Two devices at once: the last save by stamp wins and each device keeps its own view, as the decision note says.
   - A taken copy that opens the last stretch rebuilds the world on a new canvas (the e2e covers it).
   - Leaving mid-fight sends the run rewound, the wall's king fight included (`forServer`).
   - Offline then online: Should 1.
4. **account-data:** the download lists the runs, and Delete account removes the server's rows. The device copy left behind is Should 2.
   The privacy line is Nit 4.
5. **`ensureSchema`:** the table is made with `CREATE TABLE IF NOT EXISTS` inside `SCHEMA`. Its addition changes the schema fingerprint, so
   the schema runs once. The key `(user_id, dungeon)` serves every query: GET and POST use both columns, and the download and erase use the
   first. No table scans.

## Should

### S1. A move before the server answers, or when it can't answer, replaces the account's real run with this device's
Code:
- `packages/app/src/dungeon-tokens/DungeonTokens.tsx:404-420`: the server's copy is never taken once `played` is true.
- `:187`: every move stamps the run with the current time.
- `server-save.ts:169-179`: `fetch` answers null for a failed request, the same as for a guest.
- `server-save.ts:35-39`: `takeServer`.

Scenario:
- Ann's deep run (Holly beaten) is on the server from her phone. She opens the maze on her computer for the first time.
- The GET is slow or fails: a flaky network, or `accountReady` waiting up to 15 s for the profile. The PR's own e2e test ("a copy taken
  from the server that opens the last stretch") holds the GET until the maze is drawn, which shows the window.
- The maze shows a new run, and she moves the pawn. `played` is now true, so the server's copy is never taken.
- Her new run is stamped now, which is newer than the phone's save. The next checkpoint or leaving replaces the deep run on the server.
- Next time, the phone takes that new run too, because it's newer. The run is lost on both devices.

The same cause, offline then online: a device with an older run of its own opens offline and plays on. Its newer stamps then replace a
newer run another device saved in the meantime.

Fix (small, covers the common case): don't accept the first move until the server has answered. The maze already waits for its world, so
a bounded wait of a few seconds would do, with a line like "Looking for your saved run…". When the server can't answer (`fetch` null for
an account that can sync), send nothing this visit, and ask again on the next visit before anything goes up.

The full fix is a base stamp. The device keeps the `savedAt` its run grew from (the copy it took, or its last save the server confirmed)
and sends it. The server refuses a save whose base is older than the copy it holds, and the device takes the server's copy on its next
visit. The director decides how far to go.

### S2. The device's run belongs to no account: it goes up into whichever account signs in next, and Delete account leaves it behind
Code:
- `state.ts:180`: the run's key, `hunchess.tokenMaze.<id>.v1`.
- `server-save.ts:96`: the stamp's key, `…savedAt.v1`.
- `account.ts:1349`: signing out clears neither.
- `account.ts:1369`: Delete account's sweep removes only keys starting `brc.` or `hunchess-`. The maze's keys start `hunchess.`, so it
  keeps them.

Scenario 1 (a shared tablet):
- Ben plays the maze signed in, then signs out. Cara signs in on the same tablet and opens the maze.
- The tablet's run is Ben's, with his stamp. If Cara has no run on the server, Ben's run is kept, and her first checkpoint saves it into
  her account.
- If Cara's own run on the server is older than Ben's last move, the same happens and her run is replaced (`takeServer` is false because
  the device's stamp is newer).

Scenario 2 (Delete account):
- Ann deletes her account. The server's row goes, but the phone keeps her run and its stamp.
- She, or anyone else, signs up again on that phone and opens the maze. The deleted account's run goes up into the new account.
- The privacy policy says Delete account removes the run, and `deleteMyAccount`'s own comment says the device forgets everything.

The decision note's line "A guest's run isn't carried to an account" (`docs/decisions/2026-12-18-dungeon-server-save.md:13`) doesn't hold
either: a run played signed out is carried to the next account that signs in. Today that can only happen where sign-in isn't set up,
because guests can't open the maze in production.

Fix (small):
- Tie the device's stamp to the account: store `{user, t}` under the stamp key.
- Treat a stamp from another account, or a run with no stamp, as no run of yours: take the server's copy, or start a new run when the
  server has none. Never send it.
- Add `k.startsWith("hunchess.tokenMaze.")` to Delete account's sweep.

This one predates the PR and is wider: the sweep misses every `hunchess.` key (quests, events, crates and more). It's worth its own
follow-up.

## Nits

1. **Stamps don't keep rising across page loads, and a fast clock's stamp is never corrected.** Code: `server-save.ts:118-127`
   (`stampDevice` uses `Math.max(Date.now(), lastStamp + 1)`, and `lastStamp` starts at 0 on every page load) and `:144-154` (the POST's
   answer, which carries the `savedAt` the server keeps, is ignored).
   - Slow clock (confirmed with a scratch test): a device 5 minutes behind the server takes a copy stamped S, then reloads and moves
     within those 5 minutes. Its stamp is below S, so the server refuses its saves. On its next visit it takes the server's older copy over
     its own newer play.
   - Fast clock: the server holds the device's save to the server's clock, but the device keeps its own fast stamp. For as long as its
     clock is ahead, its older run beats a newer one from another device.
   - Both need a clock off by minutes, so they're rare.
   - Fix: stamp with `Math.max(Date.now(), deviceStamp(p) + 1, lastStamp + 1)`. When the server answers `saved: true`, set the device's
     stamp to the answer's `savedAt`, unless the device's stamp has changed since the send.
2. **Leaving is caught only by `pagehide` and the screen closing** (`DungeonTokens.tsx:423`). A phone put in the background and later
   closed by the system often fires neither, so the moves since the last checkpoint never reach the server. Treat `visibilitychange` to
   hidden as leaving too. The `sent` guard already stops repeats.
3. **No rate limit of its own on POST `/api/dungeon/run`.** Only the general 1,200 a minute per session applies, and each call is a D1
   write and a read. An honest run makes about 25 saves. Add the route to a tighter limiter (`index.ts:290`), for example 60 a minute.
4. **The privacy policy's list leaves out the path you've walked** (`trail`; `Legal.tsx:232-234`). The old sentence "Your way through the
   maze is kept on your device only" is gone, and the path walked is now kept, so a reader could think it isn't. Suggest: "…the part of
   the map you've seen and the way you've walked." `roll`, `seed`, `last` and `wallDown` are game details and can stay out.
5. **The route relies on the guest gate alone** (`api.ts:1364`). The gate lets a request through when its D1 read fails
   (`guest-gate.ts:25-27`), so a guest session from before Dec 14 would then save a row. The quests' route checks again
   (`api.ts:1319`: `signInRequired(env) && !isSignedIn(current)`). The tower's route doesn't either, so this is consistent, but one line
   here would close it.
6. **Every maze visit and every return from a fight sends the unchanged run again as it leaves.** Each new `Checkpoints` starts with
   `sent = 0` (`server-save.ts:59, 73-78`), so each visit costs a write that changes nothing. Start `sent` at the device's stamp when the
   server's answer showed the same `savedAt`.
7. **With no storage, the stamp isn't kept in memory**, though the comment says it is (`server-save.ts:123-125`). `deviceStamp` then reads
   null and nothing is ever sent, on exactly the device that needs the server's copy most. Keep the last stamp in memory as a fallback.
8. **`dungeon-save.test.ts:270-296` checks the screen's source text** rather than what it does: `checkpoint();` must appear exactly four
   times, and two lines must match word for word. A harmless refactor breaks these tests, and a real change in behavior can pass them. By
   "fix the cause, not add a checker", replace them with behavior checks over time. The e2e already covers leaving and taking the copy.

Copy: "We picked up your saved run." reads well. The decision note's guest line is in S2. Nothing else.
