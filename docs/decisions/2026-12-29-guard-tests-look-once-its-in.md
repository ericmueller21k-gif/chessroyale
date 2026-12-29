# Two guard tests look once the page is in (Eric, Dec 29, 2026)

Eric, Dec 29: "Yea", to having the translation test wait for the XP number and Bramble's test wait until he has landed.

- **Languages guard, the 17 end pages:** the XP number and bar come after `/api/quests` answers, usually in 0.1 s. A slower answer let the
  test measure a page without them, so it failed "the same elements as English" (main c1ec7dad). Each entry's `ready` now asks for the XP
  count. With that answer held 2 s: five of five failed before, five of five pass now.
- **`bramble-whole.spec.ts`, Boss Battle:** a picked boss drops onto the stage in 0.42 s, and he was measured on the way down, over the
  tiles (main 24b71512). The test now waits until the drop has finished. With the drop held: four of four failed before, six of six pass now.

What each test checks is the same: every page, language and size, and every pixel of him.
