# The first purchase's words are owed until they're read, whichever payment's answer comes first

**What changed**
- `payments.ts` `watchPaid`: a payment's watch replaced by the next one's asks the server a last time, and a paid answer is still heard, marked `late`. Before, that answer was dropped, and "this was the first purchase" with it (stripe-window.spec:264's retry on main c7c95f27, line 314).
- `Coins.tsx`: the words are owed (`firstOwed`) from any answer that says "first" until the player closes them. They show whenever no other moment is up and no coins are about to show, so nothing can replace them. The reveal no longer carries `first`.
- `Coins.tsx`, two older problems with two payments close together: a payment whose watch was ended, the next form closed by its ✕, now says "200 coins added." in the line box (nothing told it before; still no reveal). A reveal that takes another's place starts afresh (`key`): it used to count the first pack's coins.
- Nothing on the server changes. A replaced watch sends at most one more `POST /api/buy/paid`.

**What a player sees**
- "Your coins are in. Your refundable balance is always in your profile." now always comes after a first purchase, once, after the coins and never over Stripe's form, even when a second payment is made before the first is confirmed. No new text or layout. A payment confirmed just after the next form is closed with its ✕ says its coins in the line box (when the next one is paid too, only that one's coins are told, as before). A second reveal shows its own total.

**Changed checks (old → new)**
- `stripe-window.spec.ts` "an earlier payment's late answer", first half's wait: `/api/buy/paid`'s response finished → the coin count that comes with the answer is on the screen (`lookAndHear`). The page reads the account again before it hears the answer, so the old wait could end too early. What it checks is the same.
- New: `e2e/stripe-window.spec.ts` "the first purchase's words are owed until they're read" (both projects): the first answer held until the next form has closed, then let through before the next's, after it, and with the next closed unpaid. It fails on main and passes here. `e2e/stripe-form.ts` got `slow` for it.
- New: same file, "two payments' answers close together" (both projects): the late payment's line with no reveal, and a 1,100 reveal taking a 200 one's place. Each half fails without its fix.
- New: `paid-watch.test.ts` "another watch starting asks about the one before a last time".

**Tests run**
- stripe-window.spec.ts whole, both projects: 23 passed, 1 skipped (the fitted window, desktop only). Its three race tests and profile.spec.ts "buying coins", 3 times each on both: 36 passed.
- All app, core and server unit tests (10,394 passed, 4 skipped) and the typecheck.

Lane: money, display only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRv5cqvgAk2wDjEZdGc
