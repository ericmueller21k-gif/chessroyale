# Chess Town and the Colosseum say when they don't load (Dec 22, 2026)

Both pages loaded their code their own way. A failed code file left an empty page, and a failed style file opened the page without its
look. They now follow the other screens' rules (`lazy.tsx`, `stale.ts`): "This screen didn't load. Check your connection and try
again." with Try again, which also happens by itself once the device is back online. A deploy still loads the page again on its own.

- The Colosseum's page is a `lazyGroup` screen now. The town waits for your account and your pawn first, so it loads itself and shows
  the same notice.
- A Try again still on its way when you leave the screen no longer loads the page again under the next one. This is for every screen: the
  town's side menu makes it easy to leave.
