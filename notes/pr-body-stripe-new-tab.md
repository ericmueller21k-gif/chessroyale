# Stripe's payment form opens in a window over the game

Eric, Dec 30: "Ideally, it doesn't close out of their game. Is there a way like embedded within the HunChess website we can add just like a window on top of it for them to do the Stripe purchase?"

**What players see.** Pay on the checkout card opens a window over the game with Stripe's own form. The ✕, Escape or one Back closes only that window. When Stripe says it's done, the window closes and the coin reveal plays in place, once our server has asked Stripe itself. The line under Pay is now "Stripe takes the payment.", in all six languages. The privacy page says Stripe's form keeps what it needs on the device and looks at it to stop fraud.

**Nothing changes on the live site until Eric adds the key.** With no `STRIPE_PUBLISHABLE_KEY`, or one of the wrong kind (test with live), or when Stripe's script or form takes over 5 seconds, Pay goes to Stripe's page in the same tab as today.

**Money.** How coins are counted and credited is unchanged. A new Buy still closes the open one at Stripe first, so two windows or tabs can't both be paid. A payment that went through as the window was closed (✕, Escape or Back) still shows its coins. The window's session has its own idempotency key; the page's key is as it was.

**Security headers.** The app's policy allows the hosts Stripe's security guide lists, less Google Maps'. `payment` is allowed for our page and Stripe's frames. API answers keep `payment=()`.

## Checks changed (old → new)
- `security-headers.test.ts`: script, connect and frame sources were ours and Turnstile's → Stripe's too; the image sources are now pinned.
- `profile.spec.ts`: "You'll be redirected to Stripe for payment." → "Stripe takes the payment."
- `handbook.test.ts`: "Stripe takes payments for coins on its own page" → the new sentences.
- `coin-screen.test.ts`: the publishable key is kept after the birthday question too.
- No check was removed, and none guards a rule in `docs/rules/eric.md`.

## New checks
`e2e/stripe-window.spec.ts` (paid, closed, reloaded, offline, the account switched, two tabs, a search under it, the fitted window, Stripe's page instead), the window as a screen in `languages-coins.spec.ts`, three server unit tests and more in the buying API's. Stripe is stood in everywhere: no test reaches it, and the stand-in is only in `e2e/`.

## Not tested without the real Stripe
The real form's look, height and loading; whether the policy covers every host it uses (a refusal shows in /admin/ops as `csp`); when it says it's done; a bank's check (3-D Secure) in the window, in the fitted frame and on a page of its own; Apple Pay and Google Pay.

**Lane:** full (money). An independent review comes after this. Decision: `docs/decisions/2026-12-30-stripe-window.md`. Stills: branch `stills/stripe-new-tab`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvHWhU1uU15oq5nseZ
