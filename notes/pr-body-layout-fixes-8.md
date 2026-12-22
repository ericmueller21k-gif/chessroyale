**What changed** (layout audit, findings 70 to 72, and American words)
- 1 v 1 on a computer: the line beside your clock is whole in every window, at 11 px or more. The other side's turn reads "Their first move: 28 s", then "Their move". In narrow windows (900 × 700, 1280 × 600) "Placement 0/5" reads "0/5" and a rank drops its points, and a long name shrinks, to 11 px at the least: a usual 16-letter name is whole beside "Transcendent" in every window. Sixteen very wide letters can still be cut in the narrow ones. Phones' 1 v 1 names are a later job.
- Auto Chess: a 16-letter name is whole at every key size. The pawn, the bench and the action box don't move.
- A black pawn has a thin light edge in dark mode: 1.5 px in Auto Chess, home, Boss Battle's select and profiles; thinner, in step with the pawn, in the side menu, the Moves list and the 50 v 50's cut. Light mode is as on main. The 1 v 1 is unchanged.
- "Mind the…" and "Mind your…" are gone from 25 lines, none longer than before.

**Lines, old → new**
- God King: "Mind your queen. She's worth more than my crown." → "Watch your queen. She's worth more than a crown."
- Don Dough: "Hot and fresh. Mind the crust." → "It's hot. Watch the crust."
- Gardener: "Mind the flower beds." → "Watch the flowers." (entrance, select); "That was fun. Mind the flower beds on your way out." → "That was fun. Watch the flowers on your way out."; "Mind the petunias on your way out!" → "Please step around the petunias!"; "Mind the flower beds on your way past." → "Watch the flowers on your way past."
- Folio: "Mind the crease." → "Watch the fold."; "Mind the edges. I'm sharper than I look." → "Watch my edges. I'm sharper than I look."
- Timber: "Bonk! Mind the joint!" → "Bonk! Watch the nail!"; "The Lumber Lodge is open. Mind the sawdust!" → "The Lumber Lodge is open. Excuse the mess!"
- Chub & Chirp: "Mind your head!" → "Heads up!"; "Mind the carrots. They're counted." → "I counted the carrots. Every one."
- Alfil: "Hey! Mind the tusks!" → "Hey! Not the tusks!"; "The Pyramid is open. Mind the dust." → "The Pyramid is open. It's dusty."
- Sawyer: "Mind the gap." → "Gap ahead." Smudgy: "Bye bye! Mind the wet paint." → "Bye bye! The paint's wet!"
- Birdie: "Check! Mind the gap!" → "Check! Step back!"; "Mind the crossing!" → "Crossing ahead!"; "Mind the gap on your way out. Coo!" → "Watch the gap on the way out. Coo!"
- Wrangler: "Mind the fence on your way out, partner." → "Watch the fence on the way out, partner."
- Holiday Dungeon: "Check! Mind the frost!" → "Check! Watch for ice!"; "Mind the ice on your way." → "Careful on the ice."
- Rides: "Mind the horns; it never minds anything." → "Watch the horns; nothing bothers it."; "Mind the horns: they're lit." → "Careful, the horns are lit."

**Left out**: the two lines in #1681's files (its helper takes them), and your own black pawn beside a boss battle's board (Eric decides: `e2e/boss-side.spec.ts`, a guard, reads its drawing).

**Checks**: 3 added: `ranked-1v1.spec.ts` "the line beside your clock is whole…", the longest rank included (a guard file: added to, nothing in it edited); `autochess.spec.ts` "your name is whole at every key size…" and "a black pawn off the board has a thin light edge in dark mode only…". One check added to `crowd.spec.ts`'s "narrow phones…": in dark mode the edge is 2 to 7% of the pawn's width. None removed. The new lines are quoted in place of the old in `folio-wired.test.ts`, `gardener-wired.test.ts` (2), `folio.spec.ts` and `chubchirp-home.spec.ts`.
Run locally: the types, the app's and core's unit tests, the new tests. Targeted lane; the ride texts and shared styles make CI run the whole suite.

**Pictures** (all in [stills](https://github.com/ericmueller21k-gif/chessroyale/tree/stills/layout-fixes-8/stills)): black pawn, main beside this branch, light and dark: [home](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/black-pawn-home.png), [side menu](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/black-pawn-menu.png), [Boss Battle](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/black-pawn-boss.png), [profile](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/black-pawn-profile.png). The 50 v 50's cut in dark mode: [the real screen](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/cut-dark-phone.png), [the edges compared](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/small-pawns-compared.png) ("1.2 units" is this branch's). Every key size: Auto Chess [light](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/auto-chess-light.png), [dark](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/auto-chess-dark.png); 1 v 1 in computer windows, beside the longest rank, [light](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/duel-light.png), [dark](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/duel-dark.png), its strips [light](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/duel-strips-light.png), [dark](https://github.com/ericmueller21k-gif/chessroyale/blob/stills/layout-fixes-8/stills/duel-strips-dark.png).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt1hPeVUAFq9umCUp6
