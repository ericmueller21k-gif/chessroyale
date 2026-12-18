# The town back after a lost context: the test waits for the load (Dec 5, 2026)

Main's run on 1c66c76b (and PR #1263's twice): town-street-render.spec.ts's context-lost test read `__townPaint().lost` still true 5 s
after the restore. The game was right: since Nov 28 (phase 1c) "back" is a load under the loading card (files fetched again, everything
uploaded and warmed, no time cap: Eric's "load first, then show"), 2.5 to 3.5 s on CI's passing retry and longer on a busy runner. The
5 s "not back" reload counts only the context, so it never cuts that load short. The test, written Nov 13 when back was a few textures,
still polled for 5 s. Now it checks the card is up with nothing drawn as the context returns, waits for the card to lift with the first
load's 40 s budget, then reads `lost` false at once, as town-street-load.spec.ts's lossCheck has since Nov 28.
