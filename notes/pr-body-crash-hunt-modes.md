# The crash hunt's new modes (tests only)

Light lane. Nothing a player sees changes, and CI still runs only the 13 online matches it runs today.

- `e2e/crash-hunt.spec.ts`, by hand: `SCREEN_KIND=land` (an end or the God King's save as a power lands), `two` (two boards), `items` (a Battle
  Tower floor with three items).
- `packages/server/test/online-hunt-lib.ts`: matches from number 100000 are Santa's, the Abominable Snowman's and the Hidden Boss's room, and the
  run lists which powers came.
- Played on Dec 24, nothing found: 44, 24 and 32 battles in the browser, and 2,400 matches online.
- Limits: random moves, a stand-in engine online, a phone's size only, no Extra Life, and the Hidden Boss's powers seen in 57 of the 134 matches
  where they were counted.

**Checks changed:** none. **Docs:** three lines in `docs/areas/bosses.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvBADPK2PcQoFAQEn9
