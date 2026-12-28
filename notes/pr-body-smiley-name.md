## The crate test names a Smiley Face with its expression, as the card does

Fixes main's one retry at 4bfdb87e: `e2e/crate-banner.spec.ts`, "crates: Done on the first card goes to the bonus, and leaving during its opening
comes back to both items". Nothing changes for players.

**Cause:** the crate's items are rolled. A Smiley Face is named with its expression ("Smiley Face · Laughing", core `itemName`), and the test
expected the base name, so it failed each time one came up.

**Checks changed (old → new):** the two items on the card are the locker's by `itemDef(def).name` → by `itemName(item)`. Tighter: the
expression has to be the item's own. No guard of `docs/rules/eric.md` is touched.

**Proof:** scratch copies with the crate's item made a Smiley Face in the server's answers: the old test failed 6 of 6, the new one passed 6 of
6 (the 12 runs together had all six expressions). With the crate's own rolls, 48 of 48 passed (none of them a Smiley Face). Typecheck passes.

Decision: `docs/decisions/2026-12-28-flake-smiley-name.md`. Lane: light (a test's expectation).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
