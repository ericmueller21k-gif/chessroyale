# The crash hunt, part 3: online and the real screens

Full lane (the server's turn, what a match pays). Branch `claude/crash-hunt`, from main after #1738.

**Player-visible changes**
- A raid or party battle no longer stops for good on the boss's turn when every device is slow. Each device is asked once, 3 at most, and
  nobody new once a late answer is in. When no device answers in time, our server plays the boss's move, as strong or as weak as a
  device with no Maia would (one search, in the matches' daily budget), else the late answer plays, or the battle goes on as with no engine: the
  match is then unvouched. A late answer nobody could have checked plays at once.
- A page reloaded after the God King's strike, or after your own Crystal Ball, shows the board again. Before, a tower party's page sat on
  "Lobby" for the rest of the turn.
- Online, the God King's crowns drop as he strikes, as in a solo battle. They used to wait for the next turn.
- Timber's woodpecker stays in his workshop. Since Dec 22 he was gone from the first scrap on.

**How they were found**
- Online hunt (new, `packages/server/test/online-hunt.test.ts`): raids and party floors with people dropping, leaving and lagging. 2,000
  matches: the old server fails 181 (strike 176, ball 3, stuck turn 2: seeds 5, 1079), the new one none. The same number plays the same match. 13 run in CI.
- Browser hunt (new, `e2e/crash-hunt.spec.ts`, by hand, never in CI): 24 battles, 131 reloads, 94 screens compared with a fresh page's.
  Nothing threw. The only lasting difference was the woodpecker. A planted fault was caught in 5 of 5. Boingo's funhouse, reloaded in the
  middle, says "Connecting…" for about a second.
- The reload fix and the crowns were watched in a real browser, on the old server code and the new.

**One engine against three** (after #1738; 20 positions for each of five timed powers, on one computer): the same answer in 99 of 100
(two showdowns had no line-up either way); a search takes about twice as long. With a quarter of the time, as on a device 4 times slower: the showdown was found in 16 of 20
against 18, the ride matched in 12 of 20, and the other three were the same.

**Checks changed (old → new)**: `santa-lobby.test.ts`, "with a second device…": after both devices' time, the first was asked again → the ride lands by its fallback, and the match isn't unvouched by it. `e2e/areas.json`: `leftOut` also names `e2e/crash-hunt.spec.ts`.

**Checks added:** `boss-check.test.ts` (11), `lobby.test.ts` (1), `online-hunt.test.ts` (2), `tower-item.test.ts` (1), lines in `tower-crystal.test.ts` and `e2e/timber.spec.ts`. No guard in
`docs/rules/eric.md` is touched. Run here: typecheck, the server's unit tests, Timber's strip spec.

Decision: `docs/decisions/2026-12-23-late-boss-answers.md`. Merged with #1750, which also changes `lobby.ts` (the scoring's window).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvBADPK2PcQoFAQEn9
