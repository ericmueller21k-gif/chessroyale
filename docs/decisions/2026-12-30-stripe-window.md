# Stripe's form opens in a window over the game (Dec 30)

Eric: "Ideally, it doesn't close out of their game. Is there a way like embedded within the HunChess website …"
- Stripe's embedded Checkout. Our API version (2024-06-20) calls it `ui_mode: embedded`, so the script is v3 with `initEmbeddedCheckout`. Move them together; from 2026-09-30 `payment_method_types`, which we send, is a 400 too (`/changelog/endive/2026-09-30/remove-payment-method-types-checkout-sessions`).
- Pay again while a first form is open (another tab too): the server closes the first at Stripe before making the second, so only one can be paid. One paid already is credited, and Pay says so.
- A bank's check leaves its steps in the history. Closing goes straight to the step under the window (`navigation.traverseTo`). An older browser takes one plain step back, so a Back or two may do nothing there; it never leaves the site.
- An earlier payment's late answer waits for the open form to close, then shows its coins.
- Chess Town's away clock holds while the form is open, 15 minutes at most (`TOWN_AFK.payHoldSec`): Stripe's frame hides typing from us, and a bank's app hides the page.
- Legal: Stripe's script collects fraud signals, so the privacy page says so. No consent box: it loads only at a checkout, for the payment itself, and coins sell only in the US and Canada.
- Read at docs.stripe.com: `/security/guide`, `/js/embedded_checkout`, `/sdks/stripejs-versioning`, `/api/checkout/sessions/create`, `/payments/payment-methods/pmd-registration`, `/risk/fraud/advanced-fraud-detection`; cookies and how long they last: stripe.com/cookie-settings.
