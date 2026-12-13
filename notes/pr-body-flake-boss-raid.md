## What changed

`e2e/boss-select.spec.ts:202` (the pick reaches Boss alone, a Solo raid and a raid you make) flaked on PR #1389's run (49115797492,
phone): the second `openBossRaid` found no "Boss Battle" heading. The failed attempt's page showed **"Lobby 8CSME"**, the raid the
test had just made with "Create a Boss Battle".

The cause: that click really created a lobby. When the lobby's reply came before the test's next `goto("/")`, the app saved the
seat, and home, opened from scratch with a seat in a waiting lobby, rejoined it (`App.tsx`, `rejoinCode`), as a reload should.
The app is right; the test raced it.

The fix (test only): the test refuses the lobby POST with `page.route(...).abort()`. It still checks the request's `mode=raid` and
`boss=grex`, but no lobby is made, so there's nothing to rejoin. Decision note: `docs/decisions/2026-12-13-boss-select-raid-flake.md`.

## Proof

- The old test with a 1.5 s pause before that `goto` fails every time, with the same "element(s) not found".
- The fixed test: 5 of 5 passed on phone (`--repeat-each 5`; the test skips desktop by design).

## Player-visible changes

None.

## Checks changed (old → new)

- boss-select.spec.ts:202: "Create a Boss Battle" made a real lobby → its POST is refused; the request's mode and boss are still checked.

Lane: light (a test only).
