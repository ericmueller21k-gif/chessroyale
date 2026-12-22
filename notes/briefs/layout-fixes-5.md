# Brief: layout fixes 5, small ones outside the battle screens (Dec 22). Light lane, about an hour

The layout watch's findings, with pictures on `claude/layout-audit` (`layout/found/<number>-*.webp`; the words and the likely causes are in `layout/AUDIT.md`, section 2). The causes there are from reading,
not run: prove each. Branch `claude/layout-small` from `origin/main` (922aee51a or later). Fix each at its cause, and look for the same cause in the screens beside it:
- **Ladder, new** (small phone, phone, big phone, small window): the rank badge touches the W – L numbers once both have three digits, and at 360 px a Transcendent player's points are cut
  ("Transcendent – 3…"). Smaller text (Eric prefers that to a bigger box; not under 11 px). The biggest numbers the ladder can show must fit.
- **55** Squads' queue, every size: "/ 32" jumps right as the tenth player comes in.
- **35** a window over the locker (an item's preview, the delete question), computers and tablet across: the friends and chat column stays bright and clickable over the dimming. Check the shop's windows too.
- **50** 1 v 1 in dark: the black player's pawn beside the name can hardly be seen.
- **49** 50 v 50 on the tablet across, chat off: "Turn on chat to read." is cut.
- **48** Chub & Chirp, Smudgy and the Abominable Snowman: the rage bar goes away after the last ultimate, and the name and level drop 6 px. Keep the bar, empty and dimmed, as other bosses do.
- **26** coming back to a raid or a 50 v 50 in the same turn: the picked count starts again from 0. Only the count on the screen: no change to votes or the server. If the cause is on the server, stop and tell me.
- **18** Battle Tower's lobby: make the window small right after Continue and the climb never starts.

**Not yours** (other branches are open on them): `Crowd.tsx`, `BossDock.tsx`, `Boss.tsx`, `App.tsx`, `TwoBoards.tsx`, `speech.tsx`, the champions' shop tab, `claude/layout-battle`'s findings (4 to 13, 15, 21 to 24).
If a fix needs one of those files, leave that finding and tell me. Before you start, `git diff --stat origin/main...origin/claude/layout-battle`: where you share a file, keep your change small.
Read CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md` and `.claude/LESSONS.md`; run `node scripts/impact.mjs` on the files first. One focused check per fix, added to an existing spec, at the size it
failed. If a fix would change a guard test named in eric.md, stop and tell me. Drop a finding rather than let one hold up the rest, and say so.
Proof: each finding's picture before and after at its sizes, and one key-size sheet of each touched screen, light and dark, on `stills/layout-small`. A decision note of about five lines, the area pages true.
Report: the sha, the PR body on director-notes as `notes/pr-body-layout-small.md` (at most 40 lines), what you ran, what you didn't. Don't open the PR.
Read `git show origin/claude/director-notes:notes/briefs/rules-common.md` before you start.
