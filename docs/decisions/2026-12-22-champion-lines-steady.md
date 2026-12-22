# Third Last Stand lines, and words that stay put as they type (Dec 22, 2026)

Follows [2026-12-22-champion-words.md](2026-12-22-champion-words.md).

- **Third lines.** Twelve bosses had two Last Stand lines left for a champion who isn't a king. Each has three `championAttack` lines now, used when fewer than three of its own fit. Every boss has at least three for every champion (`champion-boss-words.test.ts`).
- **Words stay put.** On a 1536 x 730 laptop about a third of the champions' lines moved a word to another row while they typed. The browser rounds each run of letters up, so the typed part's end made a row a hair wider, and "fi" was drawn as one narrow letter once typed. The pixel font's letters are now 0.0002 px closer, which rounds to whole pixels, "fi" is never joined, and an unseen joiner ends a whole line so its rows are balanced the way they were while it typed. CSS only (`styles.css`, `.gk-bubble`, `.bc-bubble`, `.speech-rest`). Check: `e2e/speech-steady.spec.ts` (`SWEEP=1` for every line at every key size).
- **Lines trimmed.** Unjoined, "fi" is a letter wider, so about 40 lines were shortened by a word or so to keep their boxes' rows. The Gardener's "Mind the flower beds.", the God King's "Up again. The fight goes on." and the Bunny's "That tile is hot! Please don't stay long." are a row taller at one size each, over empty space (the director's call).
- **The preview's effects aren't cut.** The square he strikes stands 0.97 of its side from the stage's edges (it was 0.8); the farthest effect reaches 0.95. Check: `champion-tab.spec.ts`.
