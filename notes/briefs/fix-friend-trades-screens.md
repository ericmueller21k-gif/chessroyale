# Fix round: PR #1439, friend trades screens (Opus, high; one round, no re-review)

Effort high: small fixes, but in the trade page's flow and the badge logic.

Branch `claude/friend-trades-screens` (head fcc0afb9). Read the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1439 --jq .body`)
and docs/decisions/2026-12-16-friend-trades-screens.md. The quick review found these. Fix them all in this PR, push, and report.

**Medium**
1. **An empty trade leaves the friend a badge they can't clear.** `tradeWaiting` (packages/core/src/trades.ts:175) counts an open trade the other
   side started even with no items in it, and the friend's Ready is disabled on an empty trade. Count a trade only when it has items
   (`give.length + get.length > 0`; widen the Pick). Add a core test.
2. **"Check your trade" can trap the player.** Its Back calls `setReady(false)`, and while PAUSE_TRADES is on, a hold applies or the friend
   can't trade, that call fails and the sheet stays. Its scrim covers the page's Back and Cancel. Back must always close the sheet on the
   device, e.g. with a `dismissedVersion` that `showFinal` checks, and still send the un-Ready. Cover it in e2e/trades.spec.ts (or a unit
   test) where it's cheap.

**Low**
3. **A badge reload can be lost.** `loadTrades` (packages/app/src/trades.ts:34) drops a call while one is running. Set an `again` flag on a
   dropped call and run once more in `finally`.
4. **A pause during an open trade isn't shown.** Add `paused` to the pulse answer, and show the page's paused line when it comes back true.
5. **The Handbook and Terms say we can put items back and ban the taker, but no admin tool reverses a trade.** Keep the promise. In
   docs/areas/shop.md add one line saying it's done by hand in the database until a tool exists, and that the tool is on the list before
   launch.

**Nits** (docs/rules/writing.md)
- Handbook: "Your friend still accepts it." → "Your friend still has to accept it."
- Trade.tsx:178: "Nothing. {name} gets your items as a gift." → "{name} gets your items as a gift."

**Budget.** Typecheck, the unit tests you touched, and e2e/trades.spec.ts on the phone and desktop projects (under the shared e2e lock).
Run `node scripts/impact.mjs --diff` before you push. No new stills unless a screen visibly changes. If one does, add that scene's key-size
sheet to stills/friend-trades. Add 3 to 5 lines to the screens decision note. Merge commits only: no rebase, no force-push.

Push to claude/friend-trades-screens. Report the head sha with send_message to "@parent", with what you ran. Helpers never list
processes, inspect /proc or the environment, print env vars, call session/agent tools beyond that report, or read auth/config files.
Commit messages end only with the Claude-Session line. American English.
