# `PAYMENTS.live` is the server's switch for coin sales (Dec 3, 2026)

The money review (branch `review/fable-money`, issue 2 and its first change): "Not on sale" was a Handbook sentence; the server let anyone
start a checkout and asked their age. Now `buyAnswer` refuses first with `BUY_LINES.notOnSale` while `PAYMENTS.live` is off, so no band is
asked or stored and `recordCheckout` (and the stand-in checkout) refuse. Each server function's default is the setting, so a forgotten
argument keeps sales closed. **The call:** a test server opens sales with its own variable, `SALES_TEST` (the e2e's), not with
`TEST_SWITCHES`, so one variable set by mistake on production no longer hands out free coins through the stand-in checkout.
