# The first purchase's words are owed until they're read, whichever payment's answer comes first

**What changed**
- `payments.ts` `watchPaid`: a payment's watch replaced by the next one's asks the server a last time, and a paid answer is still heard, marked `late`. Before, that answer was dropped, and "this was the first purchase" with it (stripe-window.spec:264's retry on main c7c95f27, line 314).
- `Coins.tsx`: the words are owed (`firstOwed`) from any answer that says "first" until the player closes them. They show whenever no other moment is up and no coins are about to show, so nothing can replace them. The reveal no longer carries `first`.
- Nothing on the server changes. A replaced watch sends at most one more `POST /api/buy/paid`.

**What a player sees**
- "Your coins are in. Your refundable balance is always in your profile." now always comes after a first purchase, once, after the coins and never over Stripe's form, even when a second payment is made before the first is confirmed. No new text or layout. The coin reveals are as they were.

**Changed checks (old → new)**
- None changed or removed.
- New: `e2e/stripe-window.spec.ts` "the first purchase's words are owed until they're read" (both projects): the first answer held until the next form has closed, then let through before the next's, after it, and with the next closed unpaid. It fails on main and passes here. `e2e/stripe-form.ts` got `slow` for it.
- New: `paid-watch.test.ts` "another watch starting asks about the one before a last time".

**Tests run**
- stripe-window.spec.ts whole, both projects: 21 passed, 1 skipped (the fitted window, desktop only); the two race tests 3 more times each on both, 12 passed. profile.spec.ts "buying coins": 6 passed.
- All app, core and server unit tests (10,394 passed, 4 skipped) and the typecheck.

Lane: money, display only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv5cqvgAk2wDjEZdGc
