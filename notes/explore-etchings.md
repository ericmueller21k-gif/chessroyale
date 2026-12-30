# The etching blacksmith: what's there, and what to do with it (Dec 30)

Played on main at `9484bd02` with `TRACKERS.enabled` on in a local copy: a phone (390 wide) and a computer window (1280 × 800). No game code
was changed. **Seen** means I watched it happen or have a still. **Read** means the code says so and I didn't watch it. Numbers like #20 are
the labels on the stills listed at the end.

## Recommendation: keep and polish

Counting what you do on an item you love is a good reason to keep wearing it, and the path from buying to the item card works on phone and
computer. It feels half done for three reasons: a new player's first Forge can lead to an empty screen, the shop never says what an etching
does, and the etching you pay for never shows in a match. Leave the switch off until changes 1 to 4 below are in and Eric has decided 5.

## What already works

- Buying, the sword, picking an item, the anvil, the reveal, the Locker mark, the item card, replacing one, and an etching from a crate. Seen.
- The sword and the reveal look good (#4, #7). The odds are shown before you buy (#3). The warning when you replace one is clear (#8).
- "It came with a Silver etching!" on a crate item is the clearest line in the whole feature (#17).

## Broken or a dead end

1. **A new player's first Forge can lead to an empty screen (#20).** The Item Forger quest gives a Forge and a closed Forge Crate. Its window
   says to take the Forge to the blacksmith. If you own nothing that can be forged yet, the picker asks "Which item should it go on?" over an
   empty screen, with Forge greyed and only Later to press. The item you need is in the crate you haven't opened, and nothing says so. Seen on
   both. `packages/app/src/scoresheets/ItemForger.tsx:14`, `Forge.tsx:302`.
2. **"Go there" stops at the shop door (#1).** You still have to spot the walrus in the far corner and tap him. Seen.
3. **A Forge you keep for later isn't where the game says.** The screen says it "waits in your inventory" (#4), but only the walrus's window
   lists it. The Locker shows nothing. Seen, and `Forge.tsx:150` is the only place that reads it.
4. **"Bosses beaten" can't grow for an ordinary player today.** It needs a won raid with another player in it
   (`packages/server/src/lobby-do.ts:1157`). The buttons that find one are only on the `?mode=raid` test link
   (`packages/app/src/screens/Home.tsx:1185`). Its words say only "Counts the bosses you beat while wearing it." Read.
5. **Etching an item stops you trading it for 30 days, and nothing says so before you pay.** The Handbook has the line (`content.ts:702`), and
   the trade screen says it afterward. `packages/core/src/settings.ts:6056`. Read.

## Unclear

- **The walrus never says that an etching counts something.** "Buy a forge and I'll etch a scoresheet onto one of your items. The fire decides
  how good it is." (#3, `Forge.tsx:58`). That line is also English only, by design, so the other five languages get no explanation.
- **"Forge" means too many things:** the place, the walrus's tag, the window, the button, the act, a crate, and the thing you buy, which is
  drawn as a sword. The result is an "etching", a "scoresheet" or "etched", depending on the screen (#3, #5, #7, #10).
- **Opposites read alike.** "Queens taken" is about their queen, and "Queen captures" is about yours. Every piece has this pair.
- **Only online games against people count.** The reveal says "your next online game" (#7), so a player who faces bots sees 0 and no reason.
- **The item counts only while you wear it, and the reveal has no Wear button (#7).** The crate reveal has one (#17).
- **The "In game" tag isn't explained** (#10). The picker says "0/3 etched" but doesn't say which etchings an item already has (#5).

## Worth 500 coins?

500 coins is about 14 games at 35 coins each, or about the $4.99 pack. It also buys a random champion, or 5 Crate Keys.

- **What you get:** a random etching from 52: Silver 60%, Gold 28%, Platinum 10%, Transcendent 2%.
- **Who sees it:** mostly you. The match shows only the etching that came with a crate item (#13, #14), which was Eric's choice on Dec 16. A
  forged one shows on your item card, in a trade, behind "View all" on your profile (#11, #12), and behind a small link on the end page (#15).
- **On a phone the match pop is only a small mark and a number (#14).** A computer has room for the words.

**How fast they grow.** I ran 2,513 real rated Lichess games (October 2026, 3 to 15 minutes, both players 1000 to 1700) through the game's own
counting code. This is the average over 35 one-on-one games, about 5 a day for a week:

| Tier | Middle etching | Fastest | Slowest |
|---|---|---|---|
| Silver | 17 | Pawns taken 122, captures with a pawn 70, Knights taken 51 | Bishops by a rook 4.7, Knights by a rook 4.5 |
| Gold | 6 | Pieces taken 267, captures with a bishop 50, with a knight 46 | Promotions 2.8, Bishops by the king 2.5, Knights by the king 1.6 |
| Platinum | 1.7 | Queen captures 48, King captures 13 | En passant 0.5, Underpromotions 0.05, Bosses beaten 0 |
| Transcendent | 41 to 50 captures and 145 to 198 moves | Knight's moves 198 | Checks 12 to 37 |

- **Better luck mostly gives you a deader counter.** The middle Platinum adds nothing in 95% of games. Gold adds nothing in 82%, Silver in 63%.
- **About 4 Forges in 10 give one that grows by fewer than 10 a week.** Underpromotions moves about once in 1,000 games.
- **The dull ones are the 30 "X taken with Y".** Knights and bishops taken with a rook or a queen feel almost the same.
- 50 v 50 and Squads must be slower, because only some of the moves are yours. I have no real games to measure them. Bots, solo games, the
  Battle Tower and private lobbies count nothing.

## Unfinished or cheap

- **The walrus leaves his own scene.** The anvil screen is a plain anvil with a sword coming down on your item (#6). He already has a hammer
  animation and three lines, and players never see the lines, because the Forge window replaced his talk card (`ShopRoom.tsx:790`).
- **His idle hammering is silent.** The animation marks each hit, but the room gives it no sound (`ShopRoom.tsx:1855`). Read.
- **Two reveals in a row.** First a sword and a tier (about 5 seconds), then the anvil and the etching.
- **The sounds are borrowed** from other moments, and the match pop has none. Read, and I didn't judge any sound by ear.
- **Small looks:** "Forge" sits over the sword's handle on the quest card (#19), the three quest rewards leave a hole in their grid, row names
  start at different places (#10), and on a computer your pawn stands in front of the walrus while the window opens away from him.

## Eight changes, most helpful first

S is a few hours, M is about a day.

1. **Fix the first etching (S).** The quest window says "Open the crate" first and the blacksmith second. An empty picker says why it's empty
   and has a button that opens the Forge Crate. `mock-3-first-etching.jpg`
2. **Say what it does, with one word for it (M, six languages).** "I etch a counter onto your item. It keeps count of one thing you do in your
   games.", an example with a number, and a button that reads "Etch an item". Use "etching" everywhere, and translate his line. **Needs Eric's
   OK**, because he picked "Scoresheet" on Dec 14. `mock-1-window.jpg`
3. **Tell people the terms before they pay (S).** Add the 30 days without trading and "Counts online games against people", and put "Wear it"
   on the reveal. `mock-2-forging.jpg`
4. **Clean up the 52 before players own any (S).** Stop giving out Underpromotions, and Bosses beaten until raids are open to all. Drop the
   dullest "taken with" ones. Rename the look-alikes, for example "Captures with a queen". The odds text must change with it.
5. **Let people see what you paid for (M). Eric's call,** since he chose crate-only. The pop stays as it is, and tapping a player's pawn shows
   every etching on what they wear. The profile's item gets the small mark the Locker already uses.
6. **The walrus does the work (M).** He hammers your item on his anvil with the animation he already has, his lines and a hammer sound.
   `mock-2-forging.jpg`
7. **A reason to look a week later (M).** The end page names your best count ("Rook captures 1,235, +2") in place of the plain link, and round
   numbers such as 100, 500 and 1,000 get a short moment.
8. **Tidy the small looks above (S).**

## Before the switch goes on for everyone

- Changes 1 to 4, and Eric's answer on 5. The switch itself is his (`docs/launch-checklist.md:53`).
- The full test lane, because it touches odds, coins and stored items.
- A look at the Handbook section, which appears with the switch, and at the five other languages.

## Stills

Six pictures, kept out of git as the repo's rules ask. They are attached in the helper's session and meant for the branch `stills/etchings-look`.

- Today: `today-1-walrus-phone.jpg` (#1 to #8), `today-2-where-it-shows-phone.jpg` (#9 to #20), `today-3-computer.jpg`.
- Mock-ups, today beside new, phone and computer: `mock-1-window.jpg`, `mock-2-forging.jpg`, `mock-3-first-etching.jpg`. They are edits over the
  real running screens. The crate in the empty picker stands in for the real art.

## Not checked

- The live site, a real phone, and any sound by ear.
- A real match played through to its end page. #15 and #16 are the game's own test scenes.
- The other five languages by eye.
- An etched crate item on a computer: my script failed there, and I didn't find out why. It worked on the phone.
