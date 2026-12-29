Two tests that guard Eric's rules sometimes looked too early, which turned main red or needed retries. Eric OK'd both changes (Dec 29: "Yea").

**Changed test checks**
- Languages guard, 17 end pages in `languages-match`, `languages-coins` and `languages-places`: `ready` was the page's head (or its results)
  → the same, once the XP number is counted. `languages-guard.ts` isn't touched.
- `bramble-whole.spec.ts`, "boss select": measured right after the tap → once his drop onto the stage has finished.

What each checks is the same: every page, language and size, and every pixel of him. Nothing players see changes.

**Proof**
- The numbers wait for `/api/quests`. With that answer held 2 s, five of five end pages failed before with main's own error; five of five
  pass now.
- With his drop held part way, four of four failed before with main's own faults; six of six pass now. His whole test passes at all 10 sizes.

Reasons: `docs/decisions/2026-12-29-guard-tests-look-once-its-in.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
