# "You'll be redirected to Stripe" under Pay (Dec 13, 2026)

**Eric (Dec 13):** a line right under the Pay button, "You'll be redirected to Stripe for payment.", shown in test mode too.
**The call:** it sits between Pay and Cancel in the checkout card (`COIN_WORDS.redirect`, `.coin-checkout-redirect`), small and muted,
in live and test mode alike; the line above the pack (Stripe's secure page, or the test card) stays. Only Stripe's checkout has it: the
test servers' stand-in charges nothing and sends you nowhere.
