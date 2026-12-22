# Third Last Stand lines, and words that stay put as they type (Dec 22, 2026)

Follows [2026-12-22-champion-words.md](2026-12-22-champion-words.md).

- **Third lines.** Twelve bosses had two Last Stand lines left for a champion who isn't a king. Each has three `championAttack` lines now, used when fewer than three of its own fit. Every boss has at least three for every champion (`champion-boss-words.test.ts`).
- **Words stay put.** About a third of the lines moved a word to another row while they typed, the God King's on a computer too. The browser rounds each run of letters up, so the typed part's end made a row a hair wider, and "fi" was drawn as one letter once typed. The pixel font's letters are now 0.0002 px closer, which rounds to whole pixels, "fi" is never joined, and an unseen joiner ends a whole line so its rows are balanced the way they were while it typed. CSS only (`styles.css`, `.gk-bubble`, `.bc-bubble`, `.speech-rest`). Check: `e2e/speech-steady.spec.ts`, every line at every key size.
- **The preview's effects aren't cut.** The square he strikes stands 0.97 of its side from the stage's edges (it was 0.8); the farthest effect reaches 0.95. Check: `champion-tab.spec.ts`.
