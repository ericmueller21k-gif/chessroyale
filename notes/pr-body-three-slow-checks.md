**Three browser checks that a slow machine could fail**

Nothing in the game changes. Each passed on its retry in main's runs of Dec 31.

- `e2e/matchmaking.spec.ts`, "Bots off: people only": a third player leaves the queue and their page closes at once. On a slow machine the
  goodbye never went out, so their seat was kept, the match counted as ranked, and the "Unranked match" line rightly stayed hidden. The
  check now waits until the goodbye is said. Leaving it out on purpose gives the same failure.
- `e2e/match-menu.spec.ts`, "an end page's options": the page's first load gets 30 s in place of 5. The picture from the failure shows the
  page whole, just late.
- `e2e/rush-cards.spec.ts`, "every card is whole and readable": the same.

Changed checks: only those waits. What each one checks is the same, and no guard of `docs/rules/eric.md` is touched.

Tests: the matchmaking check three times on the phone project, and the e2e typecheck. Lane: light.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
