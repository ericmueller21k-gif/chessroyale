# The layout sweep's four questions: Eric's answers (Dec 2, 21:00). Opus, medium. About 45 min

Branch `claude/layout-sweep` (PR #1176; merge origin/main first). The questions: `reports/layout-sweep.md`, "Questions for Eric".
Eric's answers:
- **Q1 Colosseum on a phone:** keep it as is (no change; record it in the report).
- **Q2 end screens with little to show** (50 v 50's "You resigned", Squads' end): **both in the middle** of the screen, like the main menu.
- **Q3 sign-in on a phone:** **the sign-in box first**, the demo game below it.
- **Q4 the 1 v 1's result on a phone:** **the review before the chat** (result, then the move-by-move review, then the chat).
Do Q2-Q4 (markup/CSS moves; computers and tablets unchanged unless the same rule obviously applies there: say which), one focused check
each in an existing spec, re-shoot those screens' sheets with `npm run stills:layout -g <screen>` onto `stills/layout-sweep`, update the
report ("Eric's answers") and the decision note (a few lines), update `notes/pr-body.md` (player-visible; checks old → new). Lane: light.
Push; two-line report. Commits end only with `Claude-Session: <your session URL>`. American English.
