# The next worker waited behind the town's music (Nov 29, 2026)

- town.spec's "an old tab after a deploy" flaked: the next worker called `skipWaiting()` and stayed "installed".
- Cause: Chromium activates it only once the old worker has nothing in flight, and a network reply counts until its body has
  streamed to the page. The town's background music download (about 44 MB, `preloadMusic`) held it 8 to 12 s locally, past 60 s once.
- The call: fix the test. It turns the music off (it isn't about music); its failure now lists the requests still open.
- Players see nothing: a tab runs its own version, and every page load comes from the network (Chromium's cap: 5 minutes).
