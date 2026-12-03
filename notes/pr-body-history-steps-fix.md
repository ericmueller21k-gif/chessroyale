# Three checks follow one step per page (#1216's red on main)

**Lane: targeted** (e2e checks only; no app code). Branch `claude/history-steps-fix` from main (378c6293).

- `install.spec` "the match's screens that won't load say so, never reloading to home": still no reload. It counted Playwright's `framenavigated`, which also fires for the front door's first history step (a `replaceState` in place), so it saw 2. It now counts the main frame's navigation requests, as `problems.spec`'s town check does. A real reload still fails it.
- `problems.spec` "a render error … Reload": PLAY visible → the Boss Battle heading at `/boss`. A reload keeps the page now, so a battle opened from Boss Battle comes back to it, with Resume or Forfeit over it.
- `town.spec` "a boss's card … Leave": pathname `/` → `/boss`, Boss Battle's own address (Eric's OK, Dec 3; his `town-leave.spec` guard expects it too).
- No player-visible change. Decision: `docs/decisions/2026-12-03-history-steps-tests.md`.
- Local: all three failed on main as on CI; with the change, all three pass on phone (they're `@phone-only`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtKbug3P1NnJokMWTA
