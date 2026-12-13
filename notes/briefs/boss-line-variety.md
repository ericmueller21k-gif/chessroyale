# Every boss: several lines for each moment, never the same twice running (Eric, Dec 13, a standing rule)

Haiku-sized, in two steps; the director reviews between them. Branch `claude/boss-line-variety` from main. Read CLAUDE.md,
docs/rules/writing.md and docs/rules/eric.md first.

Eric, Dec 13: "every boss needs multiple lines for ults and stuff, because otherwise it gets stale… I think I've made that a rule, but if not,
add it." It isn't in docs/rules/eric.md yet.

Step 1 (inventory only, no line changes). List every moment where a raid boss, the God King or the Stranger speaks: each ultimate's
announce, each power's announce, a capture, a win, a loss, the tower floor's greeting and farewell, and any other line a boss says. Their lines
live in packages/app/src/characters/*-lines.ts and the bosses' files (grep for `LINES`, `line:`, `say(`). For each moment write one row:
boss, moment, file:line, how many lines it has, and whether it can repeat twice running. Write the table to
notes/boss-lines-inventory.md on branch claude/director-notes, push, and report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by
send_message. Then wait for the director's go before Step 2 (it will name the target counts).

Step 2 (after the go). Write the new lines in each boss's voice (read its existing lines first; docs/rules/writing.md: whole, plain
sentences, American English; respect any length cap a test sets, e.g. the 48-character bubble). Where a moment picks its line, make it never
repeat the line it said last. Add the rule to docs/rules/eric.md in the style of the others ("Every boss moment has several lines (Eric,
Dec 13)"), with its guard: one unit test that reads each moment's list and fails below the agreed count. Run typecheck and the unit tests of
packages/app and packages/core; the specs that check a boss's exact line, if any (`grep -rn` the old text in e2e/), keep passing or list them
old → new. A short decision note and notes/pr-body-boss-line-variety.md on claude/director-notes. Push; report. Don't open PRs or wait on CI.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. Never force-push. Commit messages end with only the `Claude-Session:` line. American English.
