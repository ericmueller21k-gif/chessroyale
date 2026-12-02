# #1174/#1176: desktop-board.spec's 768 × 1024 boxes follow the upright-tablet rule. Opus, medium. About 30 min

CI on #1176 (claude/layout-sweep, ede4654c; it contains #1174 claude/tablet-portrait): `e2e/desktop-board.spec.ts:708` "phones and
tablets: <alone|crowd|duel>'s board box is a player's at … 768 × 1024 …" fails at 768x1024: "the board's left (37), expected 118 ±1".
Cause: #1174's rule, approved by Eric (an upright touch screen ≥ 700 px wide takes the phone's layout at full width: the board 694 px at
768 × 1024, was 531). The test pins the old 768 × 1024 boxes in `MAIN_TOUCH`. Not one of Eric's guard tests (docs/rules/eric.md).
Do, on `claude/tablet-portrait` (merge origin/main first): measure the new 768 × 1024 boxes for alone, crowd and duel (run the test
under the shared lock, desktop project), set them in `MAIN_TOUCH`, and add a comment line with the reason (#1174, Eric Dec 2). Check the
other sizes in that list still pass unchanged. Run any other spec #1174 changes that pins 768 × 1024 (grep e2e for 768). Then merge
claude/tablet-portrait into claude/layout-sweep and push both. Update both PRs' notes/pr-body.md "Checks changed" with old → new numbers.
Two-line report. Commits end only with `Claude-Session: <your session URL>`.
