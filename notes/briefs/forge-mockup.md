# The walrus's forge: mockup and art (Opus, high; mockup only: nothing merges, no stored data)

Effort high: new pixel art, an animation and screens Eric reviews. Read `notes/briefs/item-trackers.md` on this branch
(claude/director-notes) first, especially "THE DESIGN NOW" at the end, and Eric's words above it. The earlier Scoresheet mockup is
branch claude/scoresheet-mockup (scenes `scoresheet-*`, src/scoresheet-mock.tsx). Build on it: its item card plate, its Locker mark and
its end-page work carry over, adjusted as below.

## Draw and mock
1. **The blacksmith walrus** in the town shop's room (docs/areas/town-square.md, "The room": `shops/pawnshop-art.ts`,
   `pawnshop-scene.ts`; one of the stalls that say "Coming soon"). He has a hammer, an anvil, a fire oven or forge with a glow, and a
   welder's mask pushed up on his head. Match the polar bear board keeper's pixel style and scale. A short idle loop: the hammer
   strikes, the fire flickers. His card says "Forge" and opens his buy window.
2. **His buy window:** one buy, "Forge, 500 coins", with the odds shown (Silver 60%, Gold 28%, Platinum 10%, Transcendent 2%). Then your
   inventory opens, showing only the items that can be forged (Legendary, Mythic, riders); the rest stay greyed in place.
3. **The forge moment:** you pick the item, and an animation plays with a forging sound (hammer clangs, sparks, a glow in the tier's
   color), then the new etching is revealed with its tier. Reuse the crate opening's light and reveal pieces where they fit. Also show
   the overwrite step: on a full item, "Pick one to replace", which says the count is lost.
4. **The item card** with 3 slots: an item with a crate etching plus 2 forged; and an item with a crate etching plus a Transcendent
   (Queen's Guard: three counts), showing "4/3".
5. **The end page's one small line** ("Item scoresheets ›") and its popup: every worn item, its etchings, and this game's progress
   (+N).
6. **The in-game pop** in a 1 v 1: a small line by the player's name, e.g. "ROOKS CAPTURED 1,235", that fades after a few seconds and
   never covers the board. And the tap on a player's pawn figure, showing that item's crate etching.

## Deliverables
- Phone 390×844 and computer 1366×768 stills, light and dark, for 2 to 6; a short real-speed video of the walrus idle and of the forge
  moment (phone); a key-size sheet of the forge window.
- Code on branch `claude/forge-mockup` (from claude/scoresheet-mockup, merged with main), stills on `stills/forge-mockup`.
- Report with send_message to "@parent": where things are and any calls you made. No PR.

Budget: about two hours (the walrus art is most of it). Helpers never list processes, inspect /proc or the environment, print env vars,
call session/agent tools beyond the report, or read auth/config files. Never force-push. Commit messages end only with the
Claude-Session line. American English; docs/rules/writing.md for any player-facing words.
