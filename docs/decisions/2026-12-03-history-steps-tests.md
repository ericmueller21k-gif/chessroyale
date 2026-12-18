# Three checks after one step per page (Dec 3)

#1216 left main's full run red in three specs; the app does what the design says, and the checks hadn't caught up.
- `install.spec` "never reloading to home": still no reload. It counts the page's own loads (navigation requests), as `problems.spec`'s town
  check does: the front door's first history step is written in place, and Playwright counts that as a navigation.
- `problems.spec` "a render error … Reload": Reload keeps the page, so a battle opened from Boss Battle comes back to it, at `/boss`.
- `town.spec` "a boss's card … Leave": Boss Battle's address is `/boss`, with Eric's OK ([2026-12-03-history-steps.md](2026-12-03-history-steps.md)).
