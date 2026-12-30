# Paying opens Stripe in a new tab (Eric, Dec 30)

Read `rules-common.md`, `docs/areas/payments.md`, `docs/decisions/2026-12-13-stripe-redirect-line.md`. Branch `claude/stripe-new-tab` from main.
Eric, on the checkout card: "takes me away from the HunChess page. I don't want it to redirect … is it possible to have it open in a new tab?
Because when it takes you away from the page, that gets crappy."

**What it does**
1. **Pay** opens Stripe's page in a new tab; the game stays where it is. The tab opens inside the tap itself (browsers block it otherwise): an
   empty tab with a plain "Opening Stripe…" at once, sent to Stripe's address when the server answers, closed if the server refuses (its line
   shows on the card as today). The new tab gets no hold on the game's page (`opener` cleared). If the browser refuses the tab, it goes in the same tab, as today.
2. **The card meanwhile** keeps its size and place: "Finish paying in the other tab." where the pack's note is, Pay greyed, Cancel live (closes the
   card; a payment made anyway still counts and its coins still show). Use what exists for asking (`watchPaid`, `PAYMENTS.paidAsk`): ask when the
   page is looked at again and at that pace, never a tight loop. The moment it's credited: the coin reveal in the game's tab, once.
3. **Coming back in the new tab** (`/shop?paid=<session>` or `canceled`): if the game's tab is there and listening, this tab closes itself; if the
   browser won't close it, one line: "You can close this tab." If the game's tab is gone, it does what it does today. The reveal plays once in all.
   Signed out there (an iPhone's installed app opens links in a browser of its own): only "Payment received. Go back to HunChess.", nothing that needs an account,
   and never "received" unless that's known; otherwise "Go back to HunChess to see your coins."
4. The line under Pay: "Stripe opens in a new tab." in place of "You'll be redirected to Stripe for payment.", with its five translations, no box growing.
5. Coins are credited by the webhook and the server's own question to Stripe exactly as now: **nothing in how money is counted changes.** One request id per card stays, so
   two taps, or Pay again after closing the tab, never make two payments for one card by accident: say in your note what happens when the first page is still open and a second is asked for.
6. The refund, purchases and Handbook/legal words: change only what says "redirected".

**Force each case:** tab blocked; closed without paying; paid and closed before coming back; paid with the game's tab reloaded or gone; two game tabs; signed out or switched account meanwhile;
offline on return; the fitted window (the game is in a frame there); a running lobby or search in the game's tab goes on untouched; Back afterward (`docs/rules/eric.md`:161-168) leaves no extra step.
Phone and desktop projects, every key size for the card. Nothing reaches the real Stripe from a test: the stand-in routes as the specs do now.

**Lane:** full (money): independent review after. Body `notes/pr-body-stripe-new-tab.md`, decision note, area page, changed checks old -> new, stills `stills/stripe-new-tab` (the card before, during; phone 390x844 and laptop 1366x768 whole page).
`claude/inventory` (the locker's new name) touches the same language folders and may merge first.
