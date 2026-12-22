# Champions go on sale (500 coins until Eric names the price)

Buying a random champion opens. The Shop sells the seven champions the free capsule gives. **Hold the merge until Eric names the price:**
one number, `SHOP.champions.price` in settings.ts; nothing else holds it.

**What changed**
- `READY_CHAMPIONS` in settings.ts is one list that both the Shop (`SHOP.champions.roll`) and the capsule (`WELCOME_GIFT.championCapsule`) read. Either can be given its own.
- No game code needed a fix with the roll filled.

**What players see**
- The Champions tab's price button works, and "Buying opens soon" is gone. In the locker, "Champions aren't on sale yet." is gone and "Get champions" works.
- The buy's window: "Random champions can't be returned or traded." (was "can't be returned"). Before, only the locker said it, after you had paid.
- The Handbook's price, champions, colors and odds show by themselves. New there: "You can't trade champions."; "In Belgium, the Shop doesn't sell them."
- The terms and the refund lines now name random champions; that text was already written.

**Walked on phone and computer:** the odds first, not enough coins, two taps at once, the buy, the opening, the locker, wearing him, the connection lost before and after the buy (one charge, that champion kept), the free capsule already used, the last one, then all yours. Guest: the buy is refused with the sign-up line. `PAUSE_SHOP`: the tab rests, and a window left open says so, no coins spent.

**Changed checks, old → new**
- `champion-shop.test.ts` "nothing is on sale until…": the default roll refused, only while empty → an empty roll refused, and the default buy gives a champion on sale.
- `champion-shop.test.ts` "the app can't name its own roll outside a test server": skipped itself once a roll was filled → its own test: a named roll is ignored and a champion on sale comes.
- `champion-shop.spec.ts` locker sizes and `champion-tab.spec.ts` buy button: either way, by the roll → on sale.
- `handbook.test.ts`: the Belgium line's new words.
- New: every champion on sale in every color bought one by one (server); the Handbook's page as it ships; the walk above from the real roll (e2e).
- No guard test of `docs/rules/eric.md` changed.

**Results**, with main at 6808c0fac merged: app, core and server unit tests, typecheck of app, server and e2e, and the three champion e2e specs pass. Chess, anticheat, sim and Maia passed before that merge. The rest of the e2e is CI's.

**Lane:** full (money, odds): label `full-e2e`, and a fresh reviewer. Sheets of the tab, the odds and the buy, light and dark: `stills/champions-on-sale` (555c94248).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvv1Qpz8Zqjhxsa3Gj
