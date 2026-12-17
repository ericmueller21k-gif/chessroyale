# Spring Crate #1 (Eric, Dec 17): the spec both item helpers share

Eric's words, condensed: a new crate, **"Spring Crate #1"**, the only place these items come from. It holds an Easter set, a magician
set and a garden piece together in one crate. Random crate purchases can also roll a Spring Crate. The crate's look: spring themed, yellow
with some green ("I don't care, I think it'll be fine"). Two helpers split the job and build it together.

## The named items (Eric's)
| Item | Tier | Slot (your call if it doesn't fit) | Look and colors |
| --- | --- | --- | --- |
| Easter Bunny hood | mythic | head | Works like the ski mask: your face pops out of a fuzzy Easter-egg-shaped hood, with big floppy bunny ears. Always white. The **inside of the ears** is the one rolled color, where real bunny ears are pink. |
| Easter basket | legendary | weapon/held (your call) | A basket full of eggs. The eggs are fixed solid Easter colors (yellow, green, blue, ...). The basket has **two rolled colors: the handle and the body**. |
| Carrot sword | legendary | weapon | Always orange, except a **10% chance of yellow and 10% of a light-medium purple** ("not super light"). Normal purity effects on all three. **Don't call yellow "shiny".** Rolled color = the carrot's color from those odds, not the usual palette. |
| Magician's staff | mythic | weapon | Like the candy cane: **reuse its twirl animation** (the same code path, no new animation system). Black staff; **the tips are one rolled color; the light that swirls around it is another rolled color** (from the usual random color choices). |
| Magician item #2 | legendary | your pick | Your call (e.g. a top hat with a rabbit peeking out, or a cape with stars). |
| Puddles' watering hose | mythic | weapon | A little hose with a nozzle. Its animation: occasionally a tiny squirt. Keep it cheap: a few frames, idle most of the time, no frame drops. **Two rolled colors: the nozzle/handle and the hose.** |

## The rest
Fill commons and uncommons with simple spring, Easter, magician and garden items. They "shouldn't be anything crazy". Match the
Winter Crate · Series 1's count per tier and its odds shape, with the six above as the mythics and legendaries (3 mythic, 3 legendary).
List them in the PR body so Eric can veto any.

## Split
- **Helper A (branch `claude/spring-crate`)**:
  - the crate itself: its definition, art, card, odds and shop entry;
  - its place in random crate purchases;
  - the server roll;
  - the Easter Bunny hood, the Easter basket and the Carrot sword;
  - half the commons and uncommons (Easter and spring).
  - **Push the crate skeleton early** (the definition with placeholder item ids for B's items) so B can wire in.
- **Helper B (branch `claude/spring-crate-magic`, cut from `origin/claude/spring-crate` once A's skeleton is there, else from main and merge it later)**:
  - the Magician's staff, magician item #2 and Puddles' watering hose;
  - the other half of the commons and uncommons (magician and garden).
  - Merge `origin/claude/spring-crate` again before your final push.
- The director merges B into A and opens one PR. Lane: **full** (crate odds). Odds and wallet code get an independent review.

## Both helpers
- Read `.claude/agents/item-builder.md` (your instructions: files, checklist, previews) and `docs/areas/shop.md` before anything.
- Fitting sheets: `npm run preview:items -- out.png items=<id>`. Check each item on the pawn and on every piece it can show on, at
  every key size where items show (`node scripts/key-sizes.mjs`). Look at every cell.
- Animated items stay cheap on a phone. Measure frame time once with the item worn in town if it animates.
- Tests: crates.test.ts (odds sum, tiers, the carrot's color odds, no item outside this crate), plus whatever the checklist asks.
- Decision notes in `docs/decisions/` for your calls, about 5 lines each. Update docs/areas/shop.md.
- Commit messages end only with the `Claude-Session:` line. Never put a PR body file on a work branch. Stills go on `<branch>-stills`, never merged.
- Report to the director with send_message (session_id "@parent"): the head, item list with tiers, stills paths, checks, and your half of the PR body. Don't open PRs or wait on CI.
