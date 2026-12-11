Title: The Freeze item's line is never dropped behind the God King's opening line (main red, Dec 11)

**The cause (a game bug, not the test's reading).** The God King's opening line is critical and runs 4.7 to 7.5 s. The Freeze item's
line was normal priority, so it waited behind it, and the voice drops a line that waits more than `SPEECH.waitMs` (5 s) as stale. With
a long opening line and a quick Freeze, the player never saw or heard the line. On main (run 48752321158, shard 1) the observer saw no line
at all. The retry's trace shows the same queue: the Freeze line waited about 2 s behind "Show me the king you can be.", the shortest
opening line (4.7 s), and started as that line ended.

**The fix.** `Voice.sayKept` (speech.tsx) says a line that is never dropped as stale: it waits its turn however long that takes. DiceCast
says the Freeze line with it, at critical priority, so it also cuts in on a remark once that has been read (never before: `minReadMs`
holds). Behind a critical line it starts when that line ends, at most about 5.5 s later. Every other line keeps the 5 s lapse.

**Proof.**
- Reproduced locally before the fix: the test with his longest opening line up as Freeze is used failed 1 of 2 with CI's symptom
  (`Received array: []`). With the fix: 3 of 3 passed, and 2 of 2 passed under a 4x CPU throttle (a temporary edit, not committed).
- Unit test (speech.test.ts): a plain line 2 s into a 7.5 s critical line is dropped; a kept one starts as that line ends; a kept critical
  line cuts in on a remark once it's read; a moment is said only once.

**Player-visible.** The Freeze line now always shows: right away, or once the line up has been read. No new text.

**Changed checks (old -> new).** `e2e/battle-tower.spec.ts` "v2's items": new step. `sayKing` puts his longest opening line up just
before Freeze is used. The poll for the Freeze line is unchanged (10 s), so the slow case is now covered every run, not by chance (1 in 24
opening lines). No check removed or loosened. The file's guard tests for docs/rules/eric.md (the sharp pawn) are untouched.
`speech.test.ts`: one new test.

**Lane:** targeted (speech.tsx, DiceCast.tsx). Docs: decision note 2026-12-11-freeze-line-kept.md, one line each in bosses.md and
battle-tower.md.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvYDym6NGijdBdRe1v
