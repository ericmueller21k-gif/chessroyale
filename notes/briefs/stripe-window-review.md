# Independent review: Stripe's payment form in a window over the game

Read `notes/briefs/rules-common.md` first, then CLAUDE.md, `docs/areas/payments.md`, `docs/rules/eric.md`, `.claude/LESSONS.md`. Read-only on the game's code: you report, the author fixes.

- Branch `claude/stripe-new-tab` at `7f321696f021dcf60491a3a702036c56724e6c73` (the diff against origin/main). Body: `notes/pr-body-stripe-new-tab.md`. Pictures: branch `stills/stripe-new-tab` ada9184a2 (Stripe's part is a stand-in).
- Eric's ask (Dec 30): paying shouldn't close or reload the game; a window on top of the page. ✕, Escape and Back close only that window; a tap outside doesn't. Without the publishable key everything works as today.

This is money, so take each path apart and try to prove it wrong:
1. **Never paid twice, never paid without coins, never coins without payment**: two tabs, two devices, Pay pressed twice, the window closed while a payment is being sent, a second pack started while the first form is open, the 5-second fallback after the form's session was already made (is the first one surely closed before Stripe's page opens?), the key order (idempotency keys of the two kinds; a retry of the same request asking for the other kind), the session expiring while the window is open, offline at each step, the account switched or signed out in another tab while it's open, a reload with the window open.
2. **The server's answers**: `stripeKey` only when it's the same kind (test or live) as the secret key; nothing secret ever leaves the server, and the client secret goes only to the buyer who asked; no log line or error note holds it. An older app against this server, and this app against an older server.
3. **Stripe's version**: the code pins `STRIPE_VERSION` 2024-06-20 and uses that version's names (`ui_mode: "embedded"`). Check on docs.stripe.com that the current stripe.js still opens a session made with that version. Then a point beyond this branch: Eric's live webhook is being created with API version 2026-11-18.endive. For each of the ten events `packages/server/src/checkout.ts` handles, check in Stripe's docs and changelog that every field we read from the event itself (`payment_intent`, `amount`, `status`, `livemode`, the dispute's fields in heardDispute) still has that name and form in the newest version. Say plainly for each: fine, or what breaks. Web facts carry a link.
4. **The security headers**: only what Stripe's own guide asks for, only where needed; nothing else opened up. `f.allow = "payment"` on the fitted frame.
5. **Back and closing** (hub.md, eric.md 161-168): one Back closes the window alone and the page never reloads (a test of that must hold a no-reload mark, or it proves nothing); Back after a paid window; Back in the fitted window.
6. **Words**: `docs/rules/writing.md`, American English, the six languages' new line, the privacy page's new sentences (true? complete?).
7. **The screens** at the 8 key sizes, light and dark, the smallest phone with the keyboard up.
8. The changed checks old to new, and whether the new ones fail with the fix they guard taken out (try the three that matter most).

Run only the tests that answer a question; don't wait on GitHub's runs. About an hour. Send the director (session_01JuCWRvS8s1R844zXALBNfq) one message: MERGE or NOT YET, then each finding with file:line, what goes wrong for a player or for the money, how sure you are, and the smallest fix. A weakness that works on the live site today goes only in that message, never in a file. The repo is public.
