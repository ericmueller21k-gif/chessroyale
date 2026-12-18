# The Shop's blue buy pop-up (Dec 13, 2026)

Eric, Dec 13, of the old white key pop-up: "we need to redo this one… same kind of blue visual style… for buying crates, and then a key
as well… a blue box pops up and… show the gift crate and… your coins, how many it'll take… then like your new balance, and then just like
hit OK… I don't think we need like an animation… but… we want to make it look good."

What changed: every Shop pop-up (each crate, the bundle, the Crate Key, and "Buying opens soon") is the crate screens' blue window, reusing
the locker dialog's and reward card's CSS. A buy shows the item's name and art, a line, your coins / price / after, what it gives, and the
buttons. Calls made:
- The confirm button stays "Buy" (not OK): it spends coins, so it says what it does. The bought step's buttons are Go to Crates and Done.
- Short of coins says "You need N more coins." (the app's own line from your coins now, the server's 402 line no longer shown), and the
  after row shows a dash rather than a negative balance.
- Once bought, the rows keep the buy's numbers (your coins before, the price, your coins now): a receipt, with nothing moving.
- The key's pop-up shows its card line ("Opens one crate.") where the crates show their odds, so every buy has the same parts.
