# Two shaky tests: Folio's intro and the quests' reward card (Dec 27, 2026)

Main's run on 116c2adb6 passed two tests only on a second try. Neither is a game fault.

- **`boss-challenge.spec.ts`, Folio with WebGL off:** the test asked the page how the table looked and waited for "fold", which lasts about a
  second. Its last two looks were further apart than that on a slow machine. The page now keeps every frame's look, and the test reads those.
- **`quests.spec.ts`, "a game that finishes quests":** the reward card grows in from 0.6 of its size, and the test measured its inside
  mid-way (2 px off). It now waits for the entrance to end.

Each old test fails the same way when that moment is slowed on purpose, and the new one passes.
