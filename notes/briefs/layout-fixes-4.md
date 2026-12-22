# Brief: layout fixes 4, five small ones (Dec 22). Light lane, about an hour

The layout watch's findings on `main` at bdcca811, with pictures on `claude/layout-audit` (`layout/found/<number>-*.webp`; the words are in `layout/AUDIT.md`, section 2). Branch `claude/layout-ends` from
`origin/main`. Fix each at its cause, and look for the same cause in the screens beside it:
- **51** the 50 v 50 end page's podium, small phone and phone: "King's Indian Kip" is cut. Every bot's name and the longest allowed player's name fit, with smaller text (Eric prefers that to a bigger
  box; not under 11 px). If the longest name can't fit at 11 px, say which and what you did.
- **52** the end page after a Last Stand, every size: "Move 1: f3?? · your chances 62% → 20%" leaves "20%" alone on a second line. Break it between its two parts, never inside "62% → 20%".
- **53** the Battle Tower's "Climb over" page, small phone: "Floor 22 lost · no lives left" touches the gear.
- **38** the shop's crate cards, computer and tablet across: picture, name and price button sit 4 to 7 px right of the card's middle.
- **54** "Your guest trial has ended." on the tablet across: about 95 px below the middle.

**Not yours** (other branches are open on them): `Crowd.tsx`, `BossDock.tsx`, `Boss.tsx`, `App.tsx`, `TwoBoards.tsx`, the champions' shop tab. If a fix needs one of those files, stop and tell me.
Read CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md` and `.claude/LESSONS.md`; run `node scripts/impact.mjs` on the files first. One focused check per fix, added to an existing spec, at the size it
failed. If a fix would change a guard test named in eric.md, stop and tell me.
Proof: each finding's picture before and after at its sizes, and one key-size sheet of each touched screen, light and dark, on `stills/layout-ends`. A decision note of about five lines, the area pages true.
Report: the sha, the PR body on director-notes as `notes/pr-body-layout-ends.md` (at most 40 lines), what you ran, what you didn't. Don't open the PR.
Read `git show origin/claude/director-notes:notes/briefs/rules-common.md` before you start.
