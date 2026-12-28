# Review: every champion equally likely, and the opening shows the real chance (full lane: odds, coins)

Read-only review by a fresh helper, about 30 minutes. Read `notes/briefs/rules-common.md` first if it's there, then `docs/areas/shop.md` ("Champions for coins") and
`docs/decisions/2026-12-28-champion-odds-equal.md` on the branch. Don't wait on CI, don't push to the PR's branch, start no other session.

**What Eric asked (Dec 28):** all champions equally likely for now; the opening's % must be the real odds, matching the odds window.

**The change, commit "Every champion is equally likely…":** core `champions.ts` (`championPool`, `rollChampion`, `championOdds`, `chanceOfColor`), app `ChampionOpen.tsx`,
`ChampionGot.tsx`, `OddsPop.tsx`, `ChampionsTab.tsx`, `ChestPage.tsx`, `SnowmanWon.tsx`, the line under the odds, tests.
(The other commits on the branch are Bramble's honey meter: a quick read is enough. It needs the boss lane's single pass: `Bramble.tsx`, `bramble-show.ts`, `styles.css`, `tower.css`.)

**Look for, by reasoning and by a small script, not a long fuzz:**
1. Does the server's roll give exactly what the odds window, the buy window and the Handbook say, for a new account, a half-full one, one champion complete, one pair left, none left?
   Every path: buy, Welcome Champion Capsule, Welcome Chest, the Snowman's prize.
2. Can the opening ever show another number than the odds window did just before? (Two devices, a retry of the same buy, a stale profile, the list already updated or not when the opening mounts.)
3. Can a buy charge without giving, or give twice? (The buy's code isn't changed: check that the pool's new weights can't break it, e.g. a division by 0, rounding at the last pair.)
4. The new line's words, and `docs/rules/writing.md`; American English.
5. The test checks changed: is any weaker than before?

**Report** by message to the director: each finding with file:line, how it fails, how sure you are; "nothing" where you found nothing. Anything a player could abuse: by message only, never in a file.
