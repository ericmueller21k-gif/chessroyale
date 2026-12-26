# The host runs for the checks only (from the director, Dec 26)

At the public opening the residents (our 200 bot accounts) stop playing. The host they run on (`packages/server/src/residents-host.ts`, `scripts/residents/run.ts`) also does check work:
`judge.ts`, `human-price.ts`, `deep-check.ts`, `replay.ts` (docs/areas/fairplay.md, docs/areas/ops.md "Residents"). That work must go on when the residents stop.
The launch list today turns the whole host off (`docs/launch-checklist.md`, `ROADMAP.md` "The known blockers"): change the list with the code.

## Build, on `claude/host-checks-only`
1. One switch: residents play, or the host only checks. A variable in `wrangler.jsonc` beside `RESIDENTS_HOST_ON` (say `RESIDENTS_PLAY`, "1" today, "0" for the opening). **Merging this changes nothing today.**
2. With "0" the program makes no resident account, signs none in, queues none, loads nothing only the residents need (check what the checks need of Maia before leaving it out), and runs all the check loops as now.
   Residents online at the change end their games as in a pause, then go. The heartbeat says which it is, and the health view and `/admin/ops` say it in plain words.
3. The server holds it too: with "0" the token `RESIDENTS_CLIENT_ID` names may use the check routes and the heartbeat, and may not make an account or sign one in as a resident. An existing resident's session ends.
4. `packages/server/test/launch-flags.test.ts` asks for `RESIDENTS_CLIENT_ID` "" once launched. With point 3 the reason for it is met by `RESIDENTS_PLAY` "0": change the guard to ask for that, and say so in the PR (old → new).
5. What else leans on residents being there: grep for `resident` in `packages/server/src` and `packages/core/src`. List every place that waits for one, pairs with one, counts one as online, or shows one on the ladder,
   and what a player sees there with none. Where the answer is a long wait or an empty screen, say what you suggest; build only what is small and obvious.
   The residents' accounts, ladder places and old games stay in the database (the purge is another job): say what a player still sees of them, and whether the ladder should leave them out from that day.
6. Does the container need fewer resources with checks only? Estimate the month's cost from docs (it's about $52 now). Change no size.
7. The launch list, ROADMAP, DEPLOY and the two area pages say how it is now.

## Rules
`rules-common.md`. Full lane: a second person reads it after you. Never touch the live site, Cloudflare, or the image; if a new image would be needed, say so and stop at that point.
Tests: the host plan both ways, the token refused where it should be, the program started with "0" against a local server doing one of each check with no resident signed in.
A weakness that works on the live game today goes to the director by message, never in a file, commit or PR. About an hour and a half. Send the PR text by message, 40 lines at most.
