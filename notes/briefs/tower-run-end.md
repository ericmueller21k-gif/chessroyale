# Brief: a Battle Tower climb's end: a better end screen, then you're in front of the clerk, who sums up your climb

**Eric, Dec 20 (verbatim):** "Can we make it so after you lose the battle tower, right now you have to like go down the stairs by
yourself? ... I just don't like how when it ends, like it looks kind of like the same. Like I feel like we need like an extra screen, like
or like a little bit more on the end game screen. I don't know what it looks like now. Just make it look a little better ... and then
after the game when you go back. Actually, don't even make it have to walk down. It can just be that you appear right in front of the
clerk guy, and he just says ... a dynamic response or whatever. Like, so if you got like to 22 floors, he'll say something like, wow, 22
floors, like nice job or whatever. And like some variations of that. And then ... he'll say something like come again anytime or whatever."

**Read first:** `docs/areas/battle-tower.md` (the end screen `useTowerEnd` / `TowerResult.tsx`, the floor room, "Its rooms on the rooms'
one path", the clerk's card `town/TowerDesk.tsx`, his lines, the Stranger's farewell for how a room scene speaks), `docs/areas/town-square.md`
("Straight into a building", "Lobby"), CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/writing.md`, `docs/rules/eric.md`. Run
`node scripts/impact.mjs <files>` before you start and `--diff` before you push.

**What to build**
1. **The climb's end screen** (only when the climb is over: the last life lost, solo or party; a floor won or a life spent with lives left
   keeps today's screen). Today it reads like any floor's result. Make the end of a climb feel like an ending: e.g. a "Climb over" headline
   with the floor reached big, the floors cleared this climb, the bosses beaten on the way (their small portraits, reuse what the end
   screen and the lobby's board already draw), your best and whether this was a new best, the tickets cleared as today. One screen, no new
   taps. Simple beats flashy: reuse the existing headline, portrait and ticket pieces and their animations. Nothing shifts as parts load.
   Your design call; record it.
2. **Back from it, you're in the lobby in front of the clerk** (not the floor room, no walk down the stairs): the same "straight into a
   building" path the floor room uses today, landing you on the tile facing his counter, his card closed. As you appear he speaks in his
   bubble (the way a room keeper's line shows today): first a line about the climb that names the floor reached, with several variations
   by how far you got (e.g. floor 1-3, 4-10, 11-25, 26+, and a new best), then "Come again anytime." or a variation. Lines in a lines file
   beside his others, in his voice; `docs/rules/writing.md` applies (American English, whole plain sentences). Pick a variation that isn't
   the same as last time (the app has `notTwice`). A party's member who's out of lives lands the same way.
   A floor won or a life spent with lives left still goes back to the floor room as today.
3. Keep a reload, leaving mid-scene and the town's other return points working (the lobby is the return point already).

**Lane:** targeted (screens and a room scene). Checks: typecheck; the app unit tests you touch (a pure picker for the clerk's line by
floor and best, unit-tested); one focused check in `e2e/battle-tower.spec.ts` (a climb lost: the end screen's climb summary, then the
lobby with you facing the clerk and his two lines in order). Fix existing checks that expected the floor room after a climb's end and list
them under "Checks changed" (if one is a guard test in docs/rules/eric.md, stop and tell me before changing it).
**Every key size:** look at the end screen and the clerk scene at every key size (`node scripts/key-sizes.mjs <out.png> <path>`, or
`--scene <id>` with a scene added to `packages/app/src/scenes.ts`; serve with `npx wrangler dev --var TEST_SWITCHES:1 --port 8787
--enable-containers=false`, stop it after). Check each cell by eye. Don't commit images.

**Rules:** American English. Decision note `docs/decisions/2026-12-20-tower-climb-end.md` under 250 words. Update the area page. Commits
end only with your `Claude-Session:` line, no Co-Authored-By. Branch `claude/tower-climb-end` from origin/main; push at each real step.
Never force-push, push empty commits or rebase a pushed branch. Never list processes, inspect /proc or the environment, print env vars,
read auth/config files, or call session/agent tools other than the final report. Don't open a PR. Effort: high (a new screen with logic
and a room scene). Budget about an hour.

**Report** with send_message to session_id "@parent": what you built, the checks run, anything unsure, and the PR body (what changed,
player-visible, checks changed old -> new, lane). I take the stills for Eric myself.
