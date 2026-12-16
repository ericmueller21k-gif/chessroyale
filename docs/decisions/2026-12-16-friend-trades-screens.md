# Friend trades: the screens (Dec 16, 2026)

Eric picked option A of the mockups (Dec 16: "if A is easier, go ahead"): Trade on the friend's profile, a trade page in the shop's frame.

- **A page layer over the profile**, not a page of its own: the profile opens from the front door and from Chess Town, and one layer serves
  both. On a computer it takes the frame's middle column (the side menu and the chat stay, as the shop's do); on a phone, the whole screen.
- **The Handbook's Trades section and the terms' new lines show once `TRADES.enabled` is on** (the Handbook's "only what's live"); until
  then the terms keep their old line. Belgium's line is live now.
- **Badges count trades waiting for you** (core `tradeWaiting`): on the friend's Trade button, their row in Friends, and the Friends badge.
- **Phones stack each side's label over its Ready chip**, so a long name isn't cut; both sides keep one height.
- `PAUSE_TRADES`: changes wait with the part's line; open trades can still be looked at.

**The review's fix round (Dec 16):**
- An empty trade isn't counted on the badges (core `tradeWaiting` needs an item): its Ready is greyed, so its badge couldn't be cleared.
- "Check your trade"'s Back closes the sheet on the device at once (the version backed out of), then sends the un-Ready; a refusal (a pause, a hold) no longer traps the player under its scrim.
- A badge reload asked while one runs reads once more when it ends. The pulse answers `paused`, and the page shows the paused line when it comes back.
- Reversing a trade is done by hand in the database until an admin tool exists; the tool is on the list before launch (shop.md).
