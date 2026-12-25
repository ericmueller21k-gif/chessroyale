# The game's sounds stop with the Sound switch and the page (Dec 24)

Every sound and song was measured and the game's own output recorded in a browser (Settings, four boss battles, a win).

- **One place decides if the game is heard:** `levelGame` in `sound.ts`. With the Sound off or the page hidden, whatever is playing or laid
  ahead (a crate opening's ticks and sting, a tutorial line) goes quiet in about 30 ms, and comes back with it. Before, only new sounds were stopped.
- **Settings' ▶ previews have their own way out**, heard with the Sound off. Reveal sound's was silent there. A second ▶ or leaving Settings now stops it.
- **The forge's clang and sting are made as its flow opens**, not on the page as the sword comes down (up to 115 ms of work).
