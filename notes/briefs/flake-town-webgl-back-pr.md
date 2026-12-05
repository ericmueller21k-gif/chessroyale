# Town context-lost test: wait for the loading card the game puts up, not 5 s

**Title:** Town context-lost test: wait for the loading card, not 5 s (main's flake at town-street-render.spec.ts:258)

## What changed
Main's run on 1c66c76b (and PR #1263's twice) failed `town-street-render.spec.ts:258` at :298: `__townPaint().lost` still true 5 s after
`restoreContext()`. The game is right. Since Nov 28 (phase 1c) the town back after a lost context is a load under the loading card (files
fetched again, everything uploaded and warmed, no time cap: "load first, then show"). `lost` reads true until that load ends. The 5 s
"not back" reload watches only the context, so it never cuts the load short. CI's passing retry took 2.5 to 3.5 s; a busy runner takes
longer. The test was written Nov 13, when back meant a few textures made again, and still polled with expect.poll's default 5 s. The
phase 1c PR updated town-street-load.spec.ts's lossCheck (30 s, card read) but missed this one.

The test now waits for what the game does, as lossCheck does. No game code changed.

## Changed checks (old → new): a guard test of Eric's Nov 13 rule ("The town never shows an old version")
- After a restore: `expect.poll(lost).toBe(false)` (5 s) → `{ card: true, lost: true }` one frame after `webglcontextrestored` (new:
  the card is up and nothing is drawn), then `.town-loading` count 0 within 40 s (`openStreet`'s load budget), then `lost` false at once.
- Nothing else in the rule's checks changed: the reload after 5 s not back, no second reload, the message and Retry, and the unit test
  `town-gl-fail.test.ts`. No check was loosened; one was added. **It is a listed guard (docs/rules/eric.md), so the director decides
  whether this needs Eric's OK.**

## Player-visible changes
None.

## Tests
Reproduced locally under CPU load, `--retries 0 --trace off`, the test alone, `--repeat-each 6`, 2 workers:
- 2 busy loops at nice +10: main's test failed 6 of 6 (5 at :298, 1 at its first page load); the fixed test passed 6 of 6.
- 4 busy loops at nice 0 (much heavier than CI): main's failed 8 of 8 at :298. In the fixed test all 16 "back"s passed, taking 11 to 31 s.
  2 runs then failed at the existing 40 s page-reload waits (:318, :332), which this load starves too.

Docs: docs/decisions/2026-12-05-town-webgl-back.md; the story in docs/history/lessons.md; a rule in .claude/LESSONS.md (a wait for
something under the loading card waits for the card, with a load's budget); one line in docs/areas/town-square.md.

Lane: targeted (one e2e spec, docs).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsyk52KGwTBCt776B5
