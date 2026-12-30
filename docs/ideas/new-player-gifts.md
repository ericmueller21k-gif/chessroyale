# After the tutorials: a board, an etching, and one of everything

A design with pictures (Eric, Dec 30). Nothing here is built. Pictures and clips: branch `stills/new-player-gifts`. The mock-up's code is
`assets/new-player-gifts-mockup.patch` (last section).

## Today's order

Times are measured on a phone-sized screen, for a reader who waits one second after each line and then taps.

| # | What the player gets or sees | Time |
|---|---|---|
| 1 | First visit: home's walkthrough. A Welcome Crate and a Champion Capsule arrive, locked until level 5 | not timed |
| 2 | 50 v 50 tutorial, then its free crate | 2 min 45 s |
| 3 | The walk through the locker, after the first crate only | about 45 s (estimate) |
| 4 | 1 v 1 tutorial, then its free crate | 1 min 55 s |
| 5 | Boss Battle tutorial, then its free crate | 3 min 50 s |
| 6 | Squads tutorial, then its free crate | 1 min 50 s |
| 7 | Battle Tower tutorial, then its free crate | 1 min 40 s |
| 8 | "Open your Welcome Chest": the chest's page, Open, four items and a champion, then the locker | about 15 s |
| 9 | After 5 games, where etchings are on: the Item Forger quest gives an etching and a Forge Crate | later |
| 10 | Level 5: the first Welcome Crate and the capsule open. After 25 games: the second Welcome Crate | later |

The five tutorials take about 12 minutes, plus about 10 seconds for each crate.

## The new order

1. The fifth tutorial ends and its free crate opens, as today.
2. The end card says "Open your Welcome Chest". One tap starts the chest's opening; its page is skipped.
3. Four items, one card each, then the champion.
4. The Chessboard Crate opens by itself and shows the board. The button says "Go to your boards".
5. The Boards tab: "Here's your new Starlight. Tap it to play on it." It goes on for White and for Black.
6. One line on the two places: "To use two boards, tap White or Black here, then the board you want for it."
7. "Your first etching is free. Pick an item for it." The first item that can take it is already picked.
8. The blacksmith hammers it, and the etching shows with "Wear it" and "Done".
9. Home.

From the first chest card to "Wear it" the mock-up took 50 seconds and 10 taps, with a Mythic board. Other boards open several seconds faster.

- **Leaving:** every stop can be left. The tutorials' list shows the three gifts side by side, greyed until each is due, and its button starts
  that stop again. What a stop gave is already on the account.
- **Matches:** nothing opens over a match. An opening closes as a match starts and waits on the list, as the free crates do today.

## The Chessboard Crate

20 boards. Classic, Green and Classic Gold are left out, because everyone has them.

| Tier | Chance | Boards | Each |
|---|---|---|---|
| Common | 50% | Walnut, Slate, Lagoon, Blossom, Graphite | 10% |
| Uncommon | 20% | Gold, Paragon, Illustrious, Sublime | 5% |
| Rare | 13.5% | Peppermint, Snow, Cranberry | 4.5% |
| Epic | 9% | Radiant, Pearlescent, Transcendent | 3% |
| Mythic | 7.5% | Starlight, Firefly Garden, Colosseum, Crown Jewels, Santa's Board | 1.5% |

**Fire and Ice, for Eric to choose:**
- **A (recommended):** only from the Stranger, with the table above. It stays the one board you have to find.
- **B:** in the crate at 0.5%, the rarest. Santa's Board goes to 1%, and everything else stays the same.

**Rules**
- A board from it can't be traded and is never one the player has. A board they own drops out, and its chance is shared by the rest of its tier.
  If a whole tier is owned, its chance is shared by the other tiers. A player who owns every board keeps the crate for the next new board.
- One an account, not sold, no key. The ledger op `board-crate:<crate id>:<account>` lets it in once.
- One switch turns it on. Its id is `boards-1`; to bring it back, give out `boards-2`.
- Its rare box says "Mythic". The other crates call that box "Transcendent", which is also a board's name.
- The rank boards are in it. Only the player sees their board, so nobody is shown a false rank.

## The free etching

- **The roll** is the normal one: 60%, 28%, 10% and 2%.
- **Which items:** the server refuses every Welcome Chest and tutorial item today (`forgeBlock`, "welcome"), so the new player has nothing to etch.
  Lift that for those two sources, for every etching. They can never be traded, so nothing leaks out. Letting in only the free one needs a second
  rule on the server and in the picker, and the player's next etching would be refused on the item that just took one. The gold Welcome Crate
  and the Weekly Cup stay as they are, and a tutorial crate still never comes with an etching already on its item.
- **The tier rule stays:** Legendary and Mythic items, and rides. The chest always gives at least one Legendary or Mythic item, so everyone can use
  it. In 60,000 simulated accounts, **80% had exactly one item to pick**, 18% had two and 2% had more. The picker shows all nine, the others
  greyed. If Eric wants a real choice for everyone, the free etching has to be allowed on any item. I recommend keeping the rule, so the first
  etching teaches how etchings work.
- **The Item Forger quest: keep both.** The free one shows what an etching is. The quest shows where the blacksmith works, and its Forge Crate
  gives a second item to etch. Players who skip the tutorials still get theirs. Its pop-up should say "another etching" to a player who had the free one.
- **What must be on:** `TUTORIAL.live`, `TRACKERS.enabled`, and the blacksmith's new flow (`claude/etchings-blacksmith`).
- **Until etchings are on:** the run ends after the boards, and the list shows two gifts. Nothing mentions etchings. On the day they're turned on,
  everyone who finished all five finds theirs waiting on the list.

## What a player has after all this

| Kind | Have one? | Shown where it is? |
|---|---|---|
| Head, face, skin, weapon | Yes | Yes, the locker walk |
| Champion | Yes | **No.** The boss tutorial says it's in the locker; nothing opens that tab |
| A champion's colors | Yes, one | No |
| Boards | New: yes | New: yes |
| Etchings | New: yes, once on | New: yes |
| Color and purity | Yes, on every item | **No.** Every card shows a purity, and only a crate's page explains it |
| Coins and the shop | 0 coins | **No.** The walkthrough's shop line is only about crates |
| Boss tokens and the town's shops | No | **No** |
| Quests | Yes | Yes, they open by themselves on home |
| Profile icon | Yes, a plain one | Home has "Edit icon" on it |
| Rides and riders | Mostly at level 5 | Left out on purpose |
| Trading | Off for players | Not needed yet |

**The gaps, best first**
1. **Champions:** after the two places, light the Champions tab with one more line: "Your champion is here."
2. **Coins:** in the shop's walkthrough line, say "You earn coins in every game. Spend them here on boards, champions and crates."
3. **Purity:** on the first locker walk, light the item's purity with one line: "The higher the purity, the cleaner the item looks."
4. **Boss tokens:** the first time a player wins tokens, the results say "Spend these at the boss's home in Chess Town."
5. **Duplicates:** half of all accounts get the same item twice, so let the tutorial crates and the chest skip items the player has.

## Openings that load properly

**What went wrong before:** on Dec 2 the page behind redrew during an opening, the first opening made its shapes while playing, and a box was
measured while still falling. On Dec 6 the Mythic crate's second strip started before its rides were in. On Dec 27 the free crate's beam showed before its card.

**What I tried:** each opening at normal speed, and with the processor slowed 4 times on a slow connection (1.6 Mbps, 300 ms delay), reading every
frame. A short stop seen only with the processor slowed isn't counted as a fault.

| Opening | Normal | Slow | Still wrong |
|---|---|---|---|
| Free crate | clean | nothing shown before it was ready; stops of up to 0.4 s, all but one while it says "Opening…" | nothing found |
| Champion Capsule | clean | 1.1 s of dark before the light comes up | nothing broken |
| Welcome Chest | the first card stops for 0.2 s as it appears | 6.5 s of "Opening…" with no picture, then a 0.6 s stop | see below |
| Chessboard Crate (mock-up) | clean | nothing shown before it was ready; five stops of 0.2 to 0.4 s | nothing found; watch the stops when it's built |

**The Welcome Chest is the one to fix.**
- It has no waiting step. Its first card comes up when the server answers and the champion's code is in, and nothing checks its pictures, letters,
  shapes or sounds. The free crate checks all of them.
- The chest never opens. The player taps a chest, and cards appear with no lid moving.
- The fix is the free crate's own start: the chest's picture on the gold beam, held until all four items and the champion's code are ready.

**Two more on the last end card:**
- "Open your Welcome Chest" and "Finish later" look the same, so nothing says which is next. The chest's should be the only dark one.
- If the parts are played out of order, the fifth one's card says "5 of 5" and offers "Next: Boss Battle", which is already done.

**How the new crate is held to it:** it uses the free crate's opening, which waits for all of that before the card shows (10 seconds at most). It
also waits for the drawn frames of the boards on its strip. Two tests, on the pattern in `e2e/tutorial-crates.spec.ts`: hold back a board's
picture, and check on every frame that nothing of the card shows until it's in; then check that the strip starts only when all its boards are drawn.
The Welcome Chest gets the first test too.

## Building it

1. **The chest and the end card:** the chest's opening on the beam, the end card's buttons, and the frame test. Worth doing first, by itself.
2. **The crate:** its boards, odds, switch, one-time op, art, page and Handbook odds. Stored items and odds, so the full lane. Needs
   `claude/board-per-color` and `claude/mythic-boards` merged.
3. **The run and the list:** the stops in order, the Boards walk, the three gifts on the list, and leaving and returning, in six languages.
4. **The etching:** the lifted rule, the free etching as a one-time op, and the picker's words. Full lane. Needs `claude/etchings-blacksmith` merged,
   and stays hidden until etchings are on.
5. **The gaps:** four short lines and the duplicates rule.

Parts 1 and 2 can be built at the same time. Part 3 follows 2, and part 4 follows 3.

## The mock-up

`assets/new-player-gifts-mockup.patch` applies on `claude/etchings-blacksmith` with `claude/board-per-color` and then `claude/mythic-boards` merged in (two small
conflicts: `prefs.ts` and `town/BoardKeeper.tsx`). Then `/?scene=gifts` plays the run (`&stop=chest|hero|crate|boards|etch|inside`, `&only`,
`&board=<id>`), and `/?gifts=none|chest|crate|etch|done` shows the list. The items, the champion and the board in it are made up. It's for
pictures only and has no server side.
