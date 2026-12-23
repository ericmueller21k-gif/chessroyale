## What changed

On a player's page under `/admin/fairplay`, the first button of the Decide form was Ban, and Enter in a text field presses a form's first
button. Typing a reason and pressing Enter banned the player and emailed them.

- **Enter does nothing** in every form with a field on that page.
- **Every button that acts on the account asks first,** naming the player and what happens to them: Ban, Clear, Watch, Review, Release (the
  pool list's too), both appeal answers, the boss flag's Clear, both held prizes, and every chat decision.
- **The page reads top to bottom:** one plain line (what was seen, how far past the bar, over how many games) with a link to the buttons,
  then the games, reports, buttons, Account data, Chat, past appeals and the log. Long reasons and "How this check works" fold away.
- "Weigh now" and "Check the counted moves now" don't ask: they run what the schedule runs.

**Players see nothing new.** Admins only. No stored data, settings or routes change.

Stills (phone and computer): branch `stills/case-page`, commit 4e78f16c.

## Checks changed

- `chat-mod.test.ts`: `<button name="action" value="chat:release"…>` → `value="chat:release"…>` (twice; the button has its question now).
- `e2e/fairplay.spec.ts`, Rank Protection: Ban pressed → Enter first (nothing happens), Ban canceled (no ban), Ban accepted. The boss
  results guard: Clear the boss flag → the same, its question accepted. Eric's ban guard test in this file is untouched.
- `e2e/chat-mod.spec.ts`: the moderator's three chat decisions → the same, their questions accepted.
- New: four tests in `fairplay-admin.test.ts` (failed before the change), one line in `fairplay-duel-detection.test.ts`. None removed.

## Tests

Lane: full by the impact map (`admin.ts`), so every e2e spec runs on the PR. Run here: typecheck; 289 unit tests in the nine files that
read this page; the four e2e tests that press its buttons, 6 runs passed (the chat spec skips on desktop). Enter and Ban were also pressed
by script in Chromium at 1280 and 390 wide.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvUdBb7SMsZaWC57eX
