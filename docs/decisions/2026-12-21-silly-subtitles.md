# A silly champion's teaching lines are subtitled (Dec 21, 2026)

Eric on the Baboon: he "doesn't actually use English just gibberish"; on the Goose: "just quacks, no words". The tips still put the God
King's English in his bubble. Eric picked the subtitle over the boss's banner, and asked: "is something getting cut off? Is it forcing
something weird in a different place? That's the problem I'm most afraid of."

- **Which lines:** any line that tells the player what to do, or why something can't be done (`TEACHES`, `godKing.ts`), and any line that
  isn't his own (a power tip, a Freeze item). He makes one of his short noises and the God King's words, read from the same list, show under
  it. His pure reactions have none.
- **The noise goes, never the meaning:** where both don't fit clear of the board, bars, buttons, chat and your pawn, the bubble shows only
  the words, as the God King's looks. That is most lines on phones.
- **It stays put:** his words are placed by his highest idle frame, so they never move after his head and never cover his face. When he
  crouches the bubble hangs a little higher above him.
- Classic champions and the God King are unchanged. Screen readers hear the words.
- **Guard:** `e2e/silly-fit.spec.ts` measures every teaching line at every key size and at 1536 × 730, in every mode.
