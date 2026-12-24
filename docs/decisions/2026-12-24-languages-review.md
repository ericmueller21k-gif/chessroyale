# The languages' review: what a tap shows when its words don't load (Dec 24)

The review of the languages branch found that a sheet whose words didn't load showed nothing, and neither did any tap after it.

- **A sheet or page a tap opens** (Purchases, a trade, a pawn's etchings, the Welcome Chest) says "This screen didn't load", over the
  screen, with Try again and Close. One place does it: `"over"` in `lazy.tsx`.
- **"Leave Chess Town?"** has its words on the first load, with the side menu's. It's the way out of a town whose own words won't load,
  so a message with Try again would have kept the player in. The lobby's chat needs no words of a match's now either.
- **What the app shows by itself** (the Item Forger's finish, a chargeback's message, an etching's pop) still shows nothing, and is asked
  for again the next time it's due. An error for something nobody asked for would only be in the way.
- **Times in the chats** follow the device's own format in English again (12 or 24 hours).
- **A text's values** are checked wherever its key is written out (`i18n-vars.test.ts`): a misspelled `{name}` passed every test.
