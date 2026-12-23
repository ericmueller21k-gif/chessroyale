# Independent review: the tutorials' progress (stored data, Dec 23)

Read only: you change no branch. `rules-common.md`, CLAUDE.md, LESSONS, `docs/areas/accounts.md`, `tutorial-common.md`, `tutorial-kit.md`. The branch is `claude/tutorial-kit` at **5035bfacfbd7b4a16b17e157ae4247152e5a493b**. Your part is what is stored and what it opens: `packages/server/src/tutorial.ts` with its tests, its routes, `/api/me`'s new field, the account's download, deletion and a guest's move to an account, the privacy policy's sentence, and the app's side that starts, finishes, waits and sends again. Then the kit's core (`packages/app/src/tutorial/*.ts(x)`, not the parts): above all the clock (`Date.now` is the tutorial's while one is open) and every way out of a tutorial.

Look hardest at:
1. The table: made on a live database without a break (old code on new schema and back, as `docs/areas/ops.md` says), its keys, two finishes at once, a finish with no start, a start again after a finish (a replay must never lose or move a finish), two devices, another account's rows, deletion complete.
2. "All five finished" (`tutorialsDone`) as SQL: right for four of five, repeated parts, an unknown part's name, a part renamed later. It will open a prize once per account (`claude/tutorial-chest`, reviewed on its own later).
3. The gate: until `TUTORIAL.live`, only admins and test servers, on the server too; guests never.
4. The app: a finish kept on the device goes to the right account after someone signs out and another signs in; the 2.5 s wait at the last end card; what an app load costs now against main (`me-answers.txt`).
5. The clock: anything that reads `Date.now` while a tutorial is open and would mind (a timer, a session's age, a kept game, a purchase, an online match in the background); the device's own clock back on EVERY way out, a thrown error and a reload in the middle included.
6. Tests that would still pass with the thing they guard broken.

Prove a finding where you can with a small failing test in your scratchpad. No fuzz marathons, no full e2e. One pass, about 40 minutes. The kit's helper goes on with screens (the checklist, the narrator's box) while you read: leave those out.

Hand back: findings ranked (must fix before merging / follow-up / note), each with file:line, what a player would see and how you know; then what you checked and found right; then MERGE, MERGE AFTER FIXES or NOT, for this sha. A weakness that works on the live site today goes only in the message to the director, never in a public file.
