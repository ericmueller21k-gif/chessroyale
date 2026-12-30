# Puzzles hidden until you ask for them, and an old party's note gone (Eric, Dec 30)

Read `notes/briefs/rules-common.md` (this branch), `CLAUDE.md`, `docs/areas/ranked.md` (the search), `docs/decisions/2026-12-26-hide-puzzles-whole.md`, `docs/rules/writing.md`, `docs/rules/eric.md`. Branch: your outcome branch, from main
(bebc4b192 or newer).

**1. Puzzles.** Eric: "We can just hide puzzles by default. And then the first time somebody is in queue, it will give them a little pop up that's small and just says like puzzles, click here to enable puzzles during search."
- Never chosen (`users.puzzles_off` NULL and no choice on the device) now means hidden, on the 1 v 1 search and Auto chess's start. A choice made before stays. The plain stage is the one hidden puzzles have today.
- The first time such a player is in either search, a small bubble points at the "Show puzzles" button: about "Want puzzles while you wait? Tap here." Once ever (per account on that device is fine; no stored column). It covers no word, button
  or figure, moves nothing, blocks no tap, and goes on a tap anywhere, when puzzles are turned on, or when the search ends. Not over the tutorial, and not for someone who already chose.
- A new bubble needs the layout watch's check at every key size, both searches, light and dark, and six languages no longer than the English at any size.
- Player-facing texts that say puzzles show by themselves (Handbook, tour, internal handbook) are put right.
- `e2e/ranked-1v1.spec.ts`'s test "two players: one tap to queue, the vote on the game's own board…" is a guard: if it needs a change, say exactly what, and stop at that point for the director.

**2. "That party has closed." on Boss Battle** (`notes/briefs/pics/boss-party-note.png`). Eric was in Auto chess's queue, went back, opened Boss Battle and got it, and was never in a party. The director's reading: `App.tsx` about line 2238,
"A Boss Battle party this device still remembers from before Dec 17", says it once on the first visit since. Those parties are gone, so it should be forgotten without a word. First check that reading: go Auto chess, search, hide and show
the puzzles, Back, Boss Battle, on a clean device, and look at every way the note can show (also `towerPartyNote`). If a clean device can show it, that's the bug to fix. A link to an old party (`/boss/party/CODE`) keeps its note.
`e2e/lobby-close.spec.ts` "a remembered Boss Battle party that has closed…" changes to no note at all.

Lane: targeted. Deliver: the sha, `notes/pr-body-puzzles-default.md` (at most 40 lines, on this branch), stills of the bubble at 390x844 and 1366x768 on both searches on `stills/puzzles-default`, a note of at most 250 words, `docs/areas/ranked.md` true.
Message the director. Don't open a PR.
