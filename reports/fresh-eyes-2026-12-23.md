# Fresh eyes: the first hour as a new player (December 23, 2026)

I played on the local server at main `18911aa3` as brand-new accounts signed up by email, on a phone (390 x 844), a small phone (360 x 640)
and a computer (1886 x 959). I played sign-up, the walkthrough, all five tutorials, a boss battle, a crate, the shop, the town, a tower
floor, a ranked 1 v 1 to checkmate, a 50 v 50 against bots to my cut, and part of an online 50 v 50, Squads and Auto Chess. I read
`docs/rules/eric.md` after playing.

Two limits. In the longer games a script picked my moves at about 1500 strength with real taps, so what I say about how hard it feels is a
guess. The local server has the tutorials on for new accounts, and the live game doesn't yet (`TUTORIAL.live` is false).

The pictures are in `stills/` on the branch `stills/fresh-eyes`. **S** is a few lines in one or two files, and **M** is one piece of work
across a few files.

## The ten changes, best first

1. **Start with the boss.** The Boss Battle tutorial is the best thing in the game: the town at dusk, the silent guide, Hollow switching the
   lights off. It comes third, after 13 walkthrough slides, a 50 v 50 lesson of about 4.5 minutes and a 1 v 1 lesson of about 4. Many players
   won't get that far. *Smallest version:* put `boss` first in `TUTORIAL.parts`, move the "Welcome to HunChess" line to it, and hold the
   walkthrough until that part ends or is skipped. **S to M.** *Needs Eric:* he put the walkthrough first on December 8.
   Picture: `01-boss-first.png`.
2. **Let the first result show.** The Welcome Crate box opens over a new player's first Victory, in the tutorial and in a real battle. After my
   boss win the Daily reward box came next. In a Bots 50 v 50 the result of a cut is wrong too (bug 3). *Smallest version:* show the Welcome
   Crate's notice only on home, where pop-ups already take turns, and fix bug 3. **S.** Pictures: `02-first-victory-covered.png`, `12-cut-says-draw.png`.
3. **Cut the talking in the 1 v 1 tutorial.** After the funny illegal move come 12 to 15 boxes in a row, about 90 seconds, on cheating, reports
   and Rank Protection. This is where I would have quit. *Smallest version:* keep the illegal move and one line, "If something looks wrong,
   tap their name to report them." The Handbook can hold the rest. **S.** Picture: `03-one-on-one-talk.png`.
4. **Give a slower clock in the first games.** I started five 50 v 50 games with only bots beside me. Four became Bullet, with 10 seconds at most
   for a move, and one Rapid. On the 4th missed move you're removed. *Smallest version:* bots already vote Strong and Normal in a player's first
   3 games (`steadyVoteOption`), so have them vote Rapid there too. **S.** Picture: `13-first-clock.png`.
5. **Say what the tutorials pay.** They take about 20 minutes, and each result says "No XP" and "No coins". The Welcome Chest is a lovely prize,
   but only the Tutorials list mentions it. After part 4 the only button is "Finish later", and nothing says part 5 is in the
   Battle Tower. *Smallest version:* one line on every end card, "Finish all five to open your Welcome Chest", and on part 4's card a button
   that goes to the tower. **S.** Picture: `04-end-card-no-chest.png`.
6. **Open the crate you can open.** The first daily reward gives a Winter Crate and its key, but its button says "Go to inventory". There the
   first crate under "Ready to open" is the locked Welcome Crate, which needs level 5 (about the 10th game, by my count). *Smallest version:*
   when the player holds a key, the button reads "Open it now" and goes to that crate, and crates that can open are listed first. Eric's
   level 5 stays. **S.** Picture: `05-crate-you-can-open.png`.
7. **Move the Squads tips off the round's card.** The card that explains Relay shows for a few seconds, and at that moment the screen dims and
   a tip points at the settings gear. I never got to read how Relay works. *Smallest version:* start the three tips once the card has
   gone. **S.** Eric designed the tips on November 5, and only their start moves. Picture: `06-squads-tip.png`.
8. **Show ties as ties in the 50 v 50.** At move 4 all 50 of us had +0.00 and I was "P50/50". At move 8 first place and 34th place both had
   +1.26. In the tutorial I found the best move and got "+0.00" with no reason given. It feels like losing while playing well. *Smallest
   version:* equal points share the best place ("T1"), and a best move worth 0 says "Most of your team found it too." The order and the cuts
   stay the same. **S to M.** Picture: `08-ties.png`.
9. **Give the 50 v 50 queue something to do.** It's up to 60 seconds of an empty grid, then three votes. The 1 v 1 queue has a puzzle
   and "Random boss fight", and I enjoyed waiting there. *Smallest version:* put the same `SearchPuzzle` in this queue, with a "Play bots now"
   button. **M.** *Rule to keep:* nothing hidden, nothing shifts, so the puzzle needs its own place from the start. Picture: `07-queue.png`.
10. **Ask for a name.** Nobody asked me, so everyone is "Player". My ranked game was "Player" against "Player". *Smallest version:* one name
    box on the sign-up's last step, using the profile's name field and its filter, with "Player" if it's left empty. **M.** Picture:
    `09-player-v-player.png`.

None of the ten breaks a rule in `docs/rules/eric.md`. Number 1 reverses a call of Eric's, and number 9 has to be built within a rule.

**Just missed the ten**
- The town map has no names. Looking for the Battle Tower, I tapped the wrong building and walked to "The Walk-up"
  (`10-map-no-names.png`). A name over an icon when it's tapped would do.
- The tower clerk's card has a gray "START" above a gold "Start", and "Two lives: the third loss ends it" took me two reads.
- Chub & Chirp's bar said "Legs 32 Fuse 36 Hop 40" and nothing explained it in the battle.
- The Bot level box opens with nothing picked and OK gray. "My level" could be picked for you.
- The first Squads vote has one real choice beside two "Coming soon" cards.
- Auto Chess explains itself in one dense paragraph during the first fight. I lost round 1 to "Fight stalled" and didn't know why.
- "Est. rating" said 3008 and 2606 for moves of about 1500 strength against easy bosses.

## What's already great and mustn't be touched

- The landing page's live clips, and the spotlight opening with the mumbling narrator.
- A hundred pawns running into the vote boxes, and the cut with its falling name tags.
- "Why you went out": the board, the move that cost you, and what everyone else found. It's the best answer to a loss in the game.
- The whole boss tutorial, and the bosses' art, voices and banners.
- The town at night in the snow, and tapping the map to travel.
- The tower's lobby, and walking up to Puddles waiting at the board (`14-tower-floor.png`). I'd show a friend this one first.
- The 1 v 1 queue's puzzles, the crate's spin with its odds in plain sight, and the joke of the illegal move in the 1 v 1 lesson.

## Real bugs

1. **The Welcome Crate box covers the first tutorial's Victory screen.** Phone. Sign up, play part 1 to checkmate and wait a few seconds. The
   box opens under the narrator while he explains the results behind it. `02-first-victory-covered.png`. The tutorials' helper has it.
2. **Your pawn is drawn over "Skip this tutorial?".** All three sizes, all six openings I tried. In part 1's opening, tap Skip tutorial while
   the pawn stands in the beam. It hides the text and part of the buttons, which still work. `11-pawn-over-skip.png`. The tutorials' helper has it.
3. **Cut from a Bots 50 v 50, the result says "A draw. You left before the end."** Seen once, on the computer. Get cut, close "Why you went out", and tap
   "Skip to your result". Your place never shows. The December 3 decision says "Out at move 26" and your place. In
   `Results.tsx`, `outAt` needs `podium && !left`, and that button sets `left`. `12-cut-says-draw.png`.
4. **Small:** in the 50 v 50 tutorial's last move the narrator says "You have a checkmate", but only the lit one is accepted, though two
   others also mate. The review then says "best Rh7#" after the mate you were told to play.

"Ready to open" over a locked Welcome Crate looked like a bug, but the code says it's on purpose, so it's in change 6.

## As it happened

- **Sign-up:** quick and clear. After the 6th digit I still had to tap Continue.
- **Walkthrough:** "Tap here to start a match" and "Tap anywhere to continue" show together, and PLAY is gray when it ends.
- **50 v 50 lesson:** it opens with three rule votes before I know what a pick is. "0.6 not counted" and the two gray bolts went
  unexplained. The cut was a thrill.
- **1 v 1 lesson:** charming for two minutes, then a lecture.
- **Boss lesson:** I forgot I was in a tutorial.
- **Squads lesson:** clear. It ends by saying Auto Chess "isn't fully built yet", which is an odd goodbye.
- **First boss battle:** loads fast and is fun throughout. Then two pop-ups came before I could see my Victory.
- **Town:** beautiful, and I didn't know what to do in it. The biggest building says "Coming soon".
- **1 v 1:** a good game from the vote to mate, with a clear result.
- **50 v 50:** tense near a cut. One bad move took me from the middle of the table to -26.7 and out, which felt harsh.
- **Squads:** I made a move about every 20 seconds and watched the rest. Round 1 of 3 was still going after nearly 10 minutes, so it
  dragged between turns.
- **Tower floor 1:** a win in under 3 minutes that paid 30 tickets and 20 XP. It didn't count as the day's first game.
