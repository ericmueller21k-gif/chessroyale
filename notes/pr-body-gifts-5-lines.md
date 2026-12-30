# Three sentences the tutorials didn't say (new-player gifts, part 5)

Branch `claude/gifts-5-lines`. Lane: light. Words only: no new step, box, pop-up or picture.

**What a player reads**
- **The locker walk:** "Every item has its place. You can wear one on your head, one on your face, and so on. **Champions have a tab too.**"
- **Home's walkthrough, Shop & crates:** "Open crates for new items." → "Open crates and **spend coins from your games**."
- **The box after a boss battle that gives a token:** "You got a Babur token! **Spend it at Babur's shop in Chess Town.**"

**Where the words differ from the brief**
- The locker line says "its place" instead of "its own place". With "own" it took a fourth row and the narrator's letters got smaller.
- The brief's shop line took three rows on the 360 and 390 px phones (79 px tall). `walkthrough.spec.ts` allows 67 px, so it's shorter.
- The token sentence is left out for Sawyer, Chub & Chirp and Moo & Moon. Their tokens drop, but their shops sell no crate yet.
- The token box never shows in the Boss Battle tutorial: a tutorial gives no token, and the result screen leaves the box out there. The sentence shows after any real boss battle that gives one.
- Home's walkthrough is already in six languages, so its line is translated in the other five. The locker walk and the token box stay English.

**Changed checks (old → new)**
- None changed or removed. New in `packages/server/test/boss-tokens.test.ts`: the sentence for Babur and Puddles, and that it's there only for a boss whose crate is sold.

**Tests**
- All of `packages/app/test`, `packages/server/test` and `packages/core/test`, and the typecheck: green.
- `tutorial-box` at every key size, `walkthrough`, `tutorial-kit` and the shop's token box test: green.
- `tutorial-crates`: four runs failed with three workers sharing the container, waiting on a finished tutorial's state. The same tests passed alone on the same build, so watch them in CI.

Stills at all 8 sizes, light and dark: `stills/gifts-5-lines`. Decision note: `docs/decisions/2026-12-30-gift-lines.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsJpWGNmHoPqgJmHvY
