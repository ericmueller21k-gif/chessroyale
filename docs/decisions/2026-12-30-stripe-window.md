# Stripe's form opens in a window over the game (Dec 30)

Eric: "Ideally, it doesn't close out of their game. Is there a way like embedded within the HunChess website …"
- Stripe's embedded Checkout. Our API version (2024-06-20) calls it `ui_mode: embedded`, so the script is v3 with `initEmbeddedCheckout`. Move them together.
- Pay again while a first form is open (another tab too): the server closes the first at Stripe before making the second, so only one can be paid. One paid already is credited, and Pay says so.
- Closing the window claims nothing about money: a payment can finish as it closes.
- Legal: Stripe's script collects fraud signals, so the privacy page says so. No consent box: it loads only at a checkout, for the payment itself, and coins sell only in the US and Canada.
- Read at docs.stripe.com: `/security/guide`, `/js/embedded_checkout`, `/sdks/stripejs-versioning`, `/api/checkout/sessions/create`, `/payments/payment-methods/pmd-registration`, `/disputes/prevention/advanced-fraud-detection`.
