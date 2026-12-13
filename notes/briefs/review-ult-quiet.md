# Review: PR #1396, quiet around an ultimate (boss lane's one review pass)

Opus, effort high, read-only (about 30 minutes; no fuzz marathons). Branch `claude/ult-quiet` (head 67eb8cd8). Read CLAUDE.md,
docs/areas/bosses.md, docs/decisions/2026-12-13-ult-quiet.md and notes/pr-body-ult-quiet.md on claude/director-notes.

Eric's ask: no boss power the turn before its ultimate, while it's on the board, or the turn after; on floors of several bosses, every boss
waits while any boss's window holds; one switch. Check, in `git diff origin/main...origin/claude/ult-quiet`:
- Does any power still show a banner, text box, scene or board change inside the window (solo and online)? Trace each boss's non-ultimate
  steps through `quietOf`, `dueStep`, `Battle.calm` and `sideCalm`; the Stranger's Frostfire and Gravity Well/storm first (Eric's case).
- Determinism and online: do host and server agree on the window (same inputs, same seed)? Any path where the server and the client differ?
- The calls in the decision note (warning only, not a full meter; held counts; the things left alone): any that let a power fire inside
  the window, or that break a boss's own rules (a timer that never resumes, a meter that never refills)?
- Tests that now run with the quiet off: is each one justified, and is the rule itself covered?
Report findings (file:line, severity, a one-line failure scenario) to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message. Don't push.
Rules: never list processes, inspect /proc or the environment, print env vars, call session/agent tools other than send_message to the
director, or read auth/config files. American English.
