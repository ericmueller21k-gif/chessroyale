## The seal's shop as a shop page (Eric's pick B)

Branch `claude/seal-shop-look`. Lane: targeted (a screen with a little logic). **This PR runs the whole e2e suite on CI**, because it touches
`ShopRoom.tsx`, a shared foundation in `e2e/areas.json`. The change there is one prop: `asideCard` is given what closes the page instead of
the seal's old Talk.

### What changed

- **The seal's card is now a shop page** over the lobby (Eric, Dec 5: "B FOR THE SEAL IS CLEAN"). It covers the room's whole box (a
  computer's middle column) in #1276's charcoal and gold. At the top are Back and your tickets in a purse. Then the seal stands behind his
  counter with his line in a bubble, his three items sit on a shelf (icon, hanging price tag, name, and why it's greyed), and the chosen
  item shows below with its line. Escape also closes the page.
- **One "Buy for N", centered** in the bottom card (Eric: "Id make the buy for x in the center in the bottom card"). It has the same size
  and place for every item and is greyed when the item can't be bought. Why it can't be bought ("Coming soon", "Unlocks after floor N") shows
  on the slot and under the item's line.
- **The Talk button is gone** (Eric: "remove talk it seems pointless?"). The seal's lines show in his bubble, and a tap on him says his next
  one (director's call). `TowerShop` loses `onTalk`. The room's `asideTalk` stays because a room with an aside keeper but no page still uses it.
- **The room and the town stop drawing under the page.** It uses the crate opening's `holdOpening` (crate-open/cover.ts), two lines.
- Item icons are placeholders drawn in code until the real icons are made.
- Layout: a room box 860 px wide or more puts the seal on the left and the shelf and item on the right. A box 700 px tall or less (a
  360 × 640 phone) makes the slots and the item card a step smaller, so the seal keeps a row of his own.

Decision: `docs/decisions/2026-12-06-seal-shop-page.md`. Area page: `docs/areas/battle-tower.md` ("The shop page").

### Player-visible

- Standing at the seal's counter opens a full shop page instead of a small card. Back returns you to the lobby.
- One Buy button instead of one per item. Tap an item on the shelf to choose it.
- No Talk button. Tap the seal to hear his next line.

### Stills (director-notes `notes/assets/seal-shop-look/build/`)

- `key-sizes.png`: every key size (three phones, a tablet both ways, three computer windows), each checked by eye. Nothing is clipped, Buy
  is centered and whole, and the shelf's three slots fit.
- `phone.png` (390 × 844), `small-phone.png` (360 × 640), `laptop.png` (1366 × 768).

### Tests

- `e2e/battle-tower.spec.ts`, "the seal's shop" (changed checks, old → new):
  - The tickets read "0 tickets" → the purse's number reads "0" (its label still says "0 tickets").
  - Each item's own button was disabled and said "Coming soon" → each of the three slots notes "Coming soon", and the one "Buy for N" is
    disabled for every slot chosen, keeping the same box each time.
  - "the card whole on screen" → "the page whole on screen" (same check).
  - Talk clicked: the card closed and the seal played `talk` with his bubble → no Talk button exists; a tap on the seal changes his bubble's
    line; Back closes the page.
- Locally: `e2e/battle-tower.spec.ts`, every test (phone and desktop): 20 passed. One `@perf` test (memory across two floors, which CI leaves
  out) failed once at 44 MB of canvas against its 40 limit while floor 2 loaded, then passed on a rerun (16.5 MB). It never opens the shop.
- `npm run typecheck`: passes.

### Merging with step 2 (`claude/tower-shop-pieces`)

Step 2 greys every Buy while the shop rests (`shop.paused`, `pausedLine`). In this page that goes on the one `tws-buy` button: add
`|| !!shop?.paused` to its `disabled`, and show `pausedLine("shop")` in `.tws-why` when `why` is null and the shop is paused.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtrEebr1ohtJJupBqL
