# The bosses' pictures sleep between frames (Opus, high)

Read first: `notes/briefs/rules-common.md`, CLAUDE.md, `docs/areas/bosses.md`, `.claude/LESSONS.md`, `docs/rules/eric.md`; then
`notes/hunt/board.md` (finding 1 to 3) on branch claude/director-notes. Branch: `claude/boss-sprite-sleep`, from main.

**Why:** `BossCharacter.tsx:504` runs every frame for a boss who changes his picture a few times a second. A tap on a phone takes 64 to 96 ms
to show, and 32 ms with the loop asleep. An independent checker measured it and built a trial; it holds, with two conditions.

**Build it:**
1. While he rests (idle, thinking) the loop sleeps until the next picture is due, as the God King's own does. While an entrance, a power, a
   wince, a run or any one-shot plays, today's every-frame loop stays. Every change that needs a new picture wakes it at once.
2. "Which picture is drawn" includes the look (Big Boy's crowd side) and the lights (Hollow), and a render whose due picture differs from the
   drawn one wakes the loop.
3. Only the figure that shows is mounted: today a second, hidden boss animates too. Turning a tablet mid-battle keeps one figure, with no
   entrance played again, also mid-entrance and mid-power.
4. `RecluseHearts.tsx:102`: the draining heart is laid out 60 times a second; the one-line fix is in the finding.

**Prove it:** one new check: a run in place started while he idles shows its first picture within 100 ms. `npm run frames:boss` for two bosses,
and `frames:powers` for each boss whose power changes his picture (the checker covered about six; do the rest). The before and after of the tap
time and `@perf` in the PR body. No picture, timing or size changes for a player. Targeted lane.
Send the director: the sha and `notes/pr-body-boss-sprite-sleep.md` (at most 40 lines) on claude/director-notes. No PR, no waiting on CI.
