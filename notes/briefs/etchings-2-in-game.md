# Etchings where people see them (part B)

Read `rules-common.md`, CLAUDE.md, `notes/explore-etchings.md`, `docs/areas/scoresheets.md`, `docs/areas/ranked.md`, `docs/rules/eric.md`, `docs/rules/writing.md`. Branch `claude/etchings-in-game`, from main.

Eric (Dec 30): "yes please fix away do anything to this feature to make it better tbh, right now I think a popup happens once per game on your own screen when you do something that counts towards your etching, check this I could be wrong, add this as disabled as well during focus ranked". He was asked, and said yes, to paid etchings showing when you tap someone's pawn (it replaces his crate-only pick of Dec 16).
`TRACKERS.enabled` stays false: only admins see it until he has tried it.

**What happens today** (`scoresheets/DuelEtchings.tsx`): only in a 1 v 1 against a person, only for an etching that came with a crate item, a tag by that player's clock EVERY time a move adds to it, on both players' screens. An etching you paid for never shows.

1. **The pop, as Eric pictures it:** each etching pops once a game, the first time a move adds to it, with its count; paid ones too. After that it's quiet, except when its count passes a round number (100, 500, 1,000, then every 1,000), which pops a touch grander in the same place. Both players still see it (his Dec 16 word). Same place, same size, nothing moves, never over the name, clock or board. If several come at once, one after another, never more than 3 waiting. Numbers in settings. Say if playing it shows a better number than one.
2. **The tap view shows everything worn:** crate and paid etchings, each with its count now. The server sends the paid ones too (`WornEtching` has the crate's only): an optional field, an older app or server works as before. Look at the size of the message and at a player with every slot full (up to 4 on each of several items): it must fit on a 360x640 phone without a scroll inside a scroll.
3. **The profile:** a worn item with an etching gets the small mark the Locker uses, and a tap shows the etchings (today they're behind "View all").
4. **The end page:** it names your best count of the game ("Captures with a rook 1,235, +2") in place of the plain link, in the same box and height; a round number passed is said there. No new box, nothing shifts.
5. **Focus mode** (`claude/focus-mode`, another helper): its own screen draws no pops, yours nor your opponent's. Make sure nothing of yours starts there; the old switch in `focus.ts` goes on working on main until that branch lands.
6. A soft sound for the pop, your side only, well under a move's; none for the other player's.

**Not yours:** the walrus's window, the forging, the words for etchings (part A, `claude/etchings-blacksmith`; it says "etching" everywhere instead of "scoresheet", so do the same in what you write), and the list of etchings.

**Lane: full** (an optional field in the 1 v 1's protocol, stored items read). A fresh reviewer after you. A real game between two browsers with etched items on both sides, phone and computer; frames watched; `@perf` "the 1 v 1's scoresheet pops on a slow phone". All 8 key sizes, light and dark, six languages.
**Early look:** the pop, the tap card with a full load, the profile and the end page, phone 390x844 and the whole page at 1366x768, on `stills/etchings-in-game`; message me. Carry on meanwhile.
**Deliver:** key-size sheets, area page, decision note, PR body `notes/pr-body-etchings-in-game.md`, a message with the sha.
