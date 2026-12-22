# A silly champion's teaching lines are subtitled (Dec 21, 2026)

Eric on the Baboon: he "doesn't actually use English just gibberish"; on the Goose: "just quacks, no words". The tips still put the God
King's English in his bubble. Eric picked the subtitle over the boss's banner, and asked: "is something getting cut off? Is it forcing
something weird in a different place? That's the problem I'm most afraid of."

- **Which lines:** any line that tells the player what to do, or why something can't be done (`TEACHING`, `godKing.ts`: a new cue has to be put on one side), and any line that
  isn't his own (a power tip, a Freeze item). He makes one of his short noises and the God King's words, read from the same list, show under
  it. His pure reactions have none.
- **The box is the limit** (Eric: "why make boxes bigger instead of just making text smaller?"): it's never bigger, and covers no more, than
  the God King's bubble with his longest teaching line. To fit, the words go from 12 px to 11 px as drawn, then he makes his shortest noise,
  then the noise goes and only the words show, as the God King's look. An upright tablet always shows only the words.
- **It stays put:** his words are placed by all his head reaches in his idle, so they never move after his head or cover his face.
- Classic champions and the God King are unchanged. Screen readers hear the words.
- **Guard:** `e2e/silly-fit.spec.ts` measures every teaching line at every key size and at 1536 × 730, in every mode.
