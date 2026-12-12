> **Refreshed Dec 11 by the director (read this first; it overrides the old lines below where they differ).**
> - The town went 3D (#1333), and the shop front already exists on main: "Town shop, step 1" (1ebb91f8: a storefront between the
>   Battle Tower and Boingo's Funhouse) and "step 2" (d4f3cb33: a tap walks you to its door; Go in opens Shop & crates). So build the
>   board keeper's room behind that door, in the way the other rooms are built on main today (`packages/app/src/town/shops/ShopRoom.tsx`
>   and its siblings). Don't build a second storefront. If the Nov 28 spot (South Street) differs from where the door is now, keep main's.
> - **The keeper is a little fuzzy polar bear (Eric, Dec 12: "He could be a polar bear. Little fuzzy polar bear would be funny.")**
>   In the town's pixel style, standing behind his counter; idle animation like the other keepers. Replaces "a pawn dressed in shop
>   items" below. Show Eric a still of him first (one sheet: phone and computer, near and far) before wiring the rest.
> - Eric, Dec 12, also wants to see "what it should look like when you actually purchase": the buy moment (coins go, the board shows as
>   yours, "Put on") gets a short, simple confirmation in the keeper's list, shown in the stills.
> - **The boards' border (Eric, Dec 12, overrides "no frame"):** the rank frames (dash, dots, checks, rope, rays, pearls, stars) "look
>   just like dashed lines ... dotted lines". Every board gets a thin border that is a soft gradient between that board's own two colors,
>   no pattern: "it doesn't look like there's much of a border even is fine, but there's still kind of one."
> - Every Nov 28 pick about the keeper, the list, the preview, the boards (colors only), prices, Settings, stored data, purchases and
>   guests still stands (Eric: "there's no questions").
> - No board skins exist anywhere on main yet (checked Dec 11).
> - Every screen size: the PR carries the key-sizes sheet for the room, the list and Settings (`node scripts/key-sizes.mjs`), each cell
>   looked at. Normal CPU speed only (Eric, Dec 11: skip slow phones). Load first, then show (RULES.md).
> - Reporting (replaces the last line): branch `claude/town-shop` from `origin/main`; PR body (at most 40 lines) to
>   `notes/pr-body-town-shop.md` on claude/director-notes, then report to the director by send_message. Commit messages end only with
>   your Claude-Session line. American English. `node scripts/impact.mjs` before starting and `--diff` before pushing.

# Build: the town shop, part 1 (the building, the room, the board keeper, buying and putting on boards). Opus, xhigh (coins). Full lane.

Eric, Nov 28 (to the mockup, `stills/town-shop-mockup`, its `NOTE.md`): "there's no questions": every pick below stands. Read
`notes/briefs/rules-common.md` first, then the mockup's NOTE.md (colors, the room's layout, the 12 boards' hex values) and its stills.
Branch `claude/town-shop` from `origin/main`. Push at each real step.

- **The building:** the pink striped front on South Street (between Folio's Folded House and Alfil's Pyramid) gets a double door and a
  "PAWN SHOP" sign; it's a room like the others (`docs/areas/` town page), drawn once on entry, nothing loaded before you walk in.
- **The room as drawn:** the board keeper (a pawn dressed in shop items) behind his counter; the "BOARD SKINS" wall (6) and the Apple-store
  table (6 on stands); the two plinths (Fire & Ice Crown, Parrot) and the two hat tables are display only; the two curtained "Coming soon"
  stalls (God King, seasonal) are greyed, not tappable to anything but a "Coming soon" line; the two shopper pawns stand still.
- **The keeper's list:** an Apple-style scrollable list, each board with its price, "Put on" if owned, "✓ On" if in use; a rank board not yet
  reached shows greyed "Reach <Rank> to buy". Rank boards: buyable once you have **ever** reached that rank, still for coins. Coins only.
- **The preview:** the Italian opening on a loop on the real board (`OwnBoard`), "Loading preview…" while its chunk loads (lazy).
- **The boards:** the 7 rank boards (Gold … Transcendent) and 5 basics (Walnut, Slate, Lagoon, Blossom, Graphite), hex values from the
  NOTE: **colors only, no frame, no motif** (Eric, Nov 28 a little later: "keep it just the color. That border isn't really working
  well"; he likes each board's own last-move color with its squares, keep those). Prices placeholders in `settings.ts`: basic 150,
  rank 400.
- **Settings:** the free "Gold" board colors become "Classic Gold"; boards you own also show in Settings, Board colors.
- **Stored data:** owned boards and the one in use are saved on the account (D1 migration; the shop's existing wallet and purchase path,
  never a second wallet). A purchase is one server-side transaction: price checked on the server, never trusted from the client; buying
  twice never charges twice; not enough coins is a clear greyed state, not an error.
- Guests: the room is open, the list shows, buying is greyed with "Make a free account to buy".
- Area pages and a decision note (five lines: Eric's words, the picks). Unit tests for the purchase (server), an e2e for walk in → buy →
  put on → board shows in a match, and one still per platform for the director. Lane: full (stored data, coins).
(Old reporting line replaced: see the box at the top.)
