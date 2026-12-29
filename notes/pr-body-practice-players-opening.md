# Practice players: their accounts are made by the server

Branch `claude/practice-players-opening`. Practice players stay when the game opens, and the Handbook goes on saying so.

**What changes**
- Their names, ratings and flags come from a roster made at random on the server once and kept in D1 `meta`. `names.json` is gone.
- The accounts made before are retired when the program next starts (closed, 25 at a time; their games and records stay), and new ones take their places. Each write checks `resident = 1`.
- Each plays at its own pace, a little different each game, and speeds up as its clock runs low, down to a person's quickest.
- A search waits 60 to 80 s before a practice player may join, drawn once for each search (measured medians 73 to 77 s).
- Profiles give the month an account was made. After a ranked game both apps are asked for the same check in every game, and are told only that their numbers came.
- On the host, fair play's checks begin before the sign-ins and go on if the roster doesn't come.

**Changed checks (old → new); none guards a rule in `eric.md`** (`e2e/fairplay.spec.ts`'s ban test is untouched)
- `residents-program`: 200 handles from the file, all different, all kept by the filter → 3,000 generated: the format, over 97% different, over 90% kept by the filter, every style present. The roster's own names (all different, all kept) are in `residents.test.ts`.
- `residents-program`: a profile is fixed by the name → by the seed, never the name.
- `residents-program`: think time from 0 to `max(0, clock − safety)` → from `floorMs` to `max(1.5 × quickMs, clock − safety)`.
- `residents-program`: 90 moves without losing on time, at one pace → at all 8 mixes of the slowest and quickest pace.
- `residents`: a flag from the name → from the seed; a GET of `/roster` is 405, as `/beat`'s; a new resident's 1 v 1 rating starts at its label.
- `fairplay-duel-detection`: no app is asked in a game against a resident → both are, and the answer isn't kept.
- `e2e/fairplay.spec.ts` (a cheating account's games): the answer `{ok, settled}` → `{ok}`, and settling is read from the database.
- `duel-queue`: the exact 60 s checks run with the extra wait drawn as 0; a new check covers the extra wait.

**New checks:** the roster (made once, two asks at once, taken names, unreadable, not for an admin), retiring (stopped halfway, never a person), a check and a game that outlast a retirement, the trade refusal's order, the profile's month, the program without a roster.

**Rollback:** the version before this can't sign the retired accounts in, so no practice player plays; people's games and the checks go on. Rolling forward again brings the same roster back.

Lane: full (stored data, fair play). Decision note: `docs/decisions/2026-12-29-practice-players-roster.md`.
Local: typecheck clean; 1,108 unit tests in the touched areas pass; `e2e/fairplay.spec.ts` passes on the phone, and its two 1 v 1 checks on the computer; the program ran against a local server (30 old accounts retired, 10 made, a second start changed nothing).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvKBA7BMmoZRQktQss
