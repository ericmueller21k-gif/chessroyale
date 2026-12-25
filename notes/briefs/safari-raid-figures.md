# Safari: a raid's boss and your pawn are the wrong size on a computer's end page

Read notes/briefs/rules-common.md first (if it's there), CLAUDE.md, docs/decisions/2026-12-24-safari.md, docs/areas/bosses.md and .claude/LESSONS.md.

**Found (Dec 25, by layout fixes 20b's author, in WebKit 26 beside Chromium):** a raid's end page on a computer, the Stranger, with a chat
and no Last Stand: he is 193 px tall in Safari and 235 in Chromium at 1366x768, and 355 against 333 at 1920x1080. After a Last Stand: 155
against 211 at 1366. The column's own scale is the same in both browsers.

**A guess, not tested:** `.results-duo` in packages/app/src/end-screen.css (about line 1136) sets `--len-a: 100cqw` inside a column that has
a `zoom`; Safari may read `cqw` there in unzoomed px (as it does `100dvh`, see the decision). Prove the cause before changing anything.

**Do:**
1. The probe is in the history of `claude/layout-fixes-20`: commits 394dbd09b and 51e42dba2 (a temporary workflow and a spec that open the
   same page in both browsers). Put it on your branch, measure, and take it off again before the end.
2. Fix the cause in one place, with the least code. The size Chromium shows is the right one: nothing may change there.
3. Then look for the same cause elsewhere: every `cqw`, `cqh` or `container` length used inside a `zoom` in packages/app/src/*.css. Measure
   the real ones in both browsers: the phone's and the computer's end pages, the 1 v 1's, Squads', a boss battle won and lost.
4. If one line in `packages/app/test/safari-css.test.ts` can catch the cause, add it (only adding is fine).

**Sizes:** the key sizes, plus 1886x959 and 1536x730. **Hand in:** push your branch, a PR body at notes/pr-body-safari-raid-figures.md on
claude/director-notes (first line the title, 40 lines at most) and a decision note (250 words at most) or a line in the existing one; send me
the sha, the before and after numbers in both browsers, and what ran: all of packages/app's unit tests, boss-result on phone and computer.
Don't open a PR. Aim for about an hour.
