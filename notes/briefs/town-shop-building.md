# The shop in Chess Town: a shop building between the Battle Tower and Boingo's Funhouse. Opus, high (town art, wiring). Mockup first

Eric, Dec 2: "I don't even see the shop in the town. Has that not been built yet? ... You can literally just put it right here and replace
like one of these things that's right in between the battle tower and Boingo." (His screenshot: the street from the Battle Tower, a
cream building, a lilac stepped-gable one, a yellow one, a small lilac one with a red-white awning and a shop window, a brown brick one
with a pink awning, then Boingo's Funhouse.) ROADMAP.md: "A shop stands in the square. Which shop it is (Shop & crates, or a raid shop) is
still open." Read CLAUDE.md, `.claude/LESSONS.md`, `docs/areas/` for the town (town.md or similar), how the Battle Tower's building and
lobby/clerk were added (`docs/decisions/` Nov 19 tower art and PR 11 building), the town's baked art pipeline, and how Babur's Circus
opens its room. The call: it's the **Shop & crates** shop (what the game sells today: items, crates, coins: the same screens as the menu's
Shop & crates). Replace one of the small in-between buildings (the small lilac one with the awning or the brown brick one fits best:
they already read as shops) with a clearly-a-shop storefront in the town's pixel style: a sign "SHOP" (or a name you propose), a lit window
showing crates and items, an open door. A tap walks you to its door and opens its card ("Shop" with "Go in"), and Go in opens the Shop &
crates screen (as the menu does). Nothing else in the street moves.
**Step 1 (mockup):** the building drawn in place, 2 stills (day and night) of that stretch of street on `stills/town-shop` (never docs/),
`notes/mockup.md`, then STOP and report in 4 lines; the director sends them to Eric. Step 2 (build) after his OK: bake, wire the tap and
card, one check in the town's existing spec, area page, decision note. Branch `claude/town-shop`. Commits end only with
`Claude-Session: <your session URL>`. American English.
