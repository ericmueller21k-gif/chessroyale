# A new player's first hour on a phone

Reviewed Dec 3, 2026, on main `0a3ca68d`: the built app on a local server, Playwright at 390 × 844 and 360 × 740 with empty
storage, as a guest and as a new signed-in account, every move tapped. Sign-in was switched on in the app's config so the landing
showed. The local server didn't enforce guest limits, lobbies filled in 8 s (60 s in production), and every opponent was a bot.
Paths are under `packages/app/src/` unless they say otherwise. Stills are in `stills/`.

## 1. The biggest problems, worst first

1. **The landing asks for an email before it shows the game.** (`screens/Landing.tsx`; still 01.) The first screen is a sign-in
   form. The reel starts about 570 px down on an 844 px phone and 664 px down on a 740 px one, where none of it shows. The way to
   play without an account is a gray button, "Play vs 99 bots as a guest", which reads as the consolation prize. The FAQ under it
   says three things the game contradicts: coins are "never bought" (the Handbook has coin packs, prices and refunds), "We never
   send newsletters" (sign-up has two email boxes) and "Guests can still play the whole game" (they get three bosses and one
   50 v 50 a day).
2. **A first 50 v 50 confuses, then ends in "Defeat" inside five minutes.** (`screens/Vote.tsx`, `Crowd.tsx`, `Results.tsx`,
   `game.ts:92`, `core/src/votes.ts:361`; stills 04 to 08.) Three votes take 38 s before move 1, alone against bots. Bots vote at
   random, so most of my games came up Chaos picks or Freestyle, whatever I voted. In one I pushed my e-pawn to e4 on a shuffled
   back row and read "you e4 · best g4 · 8 forgiven", in red, at P50/50, under the cut line. Nothing says to tap a piece. The header
   reads "Move 1 · cut in 14 · P1/50 · 0.0 · CUT 0.0". I was cut at move 14, about four minutes in, then saw "Defeat", "82nd of
   100", "XP earned +0" (it counts up later) and "— RP · ranks soon". Home and Play again sit under the table of all 100 players
   (`Results.tsx:308`). This is the mode the landing sells, under a logo that says "Chess first".
3. **Up to 16 things stand between a new player and PLAY.** (`tutorial.ts`, `components/Walkthrough.tsx:239`; stills 02, 09.) The
   walkthrough is 13 slides that name buttons ("PLAY: Tap here to start a match") and teach nothing about the game. It returns on
   every visit unless the box on slide 13 is ticked: OK alone and Skip don't save. A signed-in player then gets the Weekly Cup
   pop-up (it needs a 7-day-old account with 10 ranked games, and its "Sign up" button reads as making an account), the Welcome
   Crate notice (a gift that can't be opened until level 5) and Daily Quests, in three visual styles.
4. **The best first game is the hardest to find.** (`screens/Home.tsx`; still 10.) Boss Battle starts in 3 s, the boss talks, and
   a power fires on move 1. It's a small card in the bottom row under "Other modes", beside Auto chess, a demo.
5. **A guest's home looks closed.** (Still 03.) Chess Town is gray, all but three boss tiles are gray or blacked out, quests and
   the shop are gray, and 1 v 1 and Squads answer "Sign in to play". A third of the screen is an empty pawn over "Player ·
   Unranked". Under the logo, "0 games played today" (`live.ts`) says nobody is here.
6. **The 1 v 1 queue is an empty stage for 45 s** (`RANKED_1V1.fewPlayersSeconds`), then offers a bot game that doesn't count
   toward the five placements. "Bullet" also means 1+1 here and 3+2 in 50 v 50.

## 2. Ideas worth doing

- **Small: a gold "Play now" at the top of the landing, sign-in under it.** Show the game before asking for anything, as Lichess
  and chess.com do. (Sign-in first was Eric's Dec 2 call; I'd reopen it.)
- **Small: correct the three FAQ lines.** A new player reads them minutes before the app shows otherwise.
- **Small: cut the walkthrough to three slides, closed for good by OK or Skip.** Settings keeps "Show the walkthrough again".
- **Small: no pop-up before the first finished game, and one per home visit after.** Open the Weekly Cup by itself only for
  accounts that can enter, with its button labeled "Enter".
- **Small: bots vote Strong and Normal in a player's first few bot games.** The first game is then ordinary chess.
- **Small: an early cut's result leads with "Out at move 14, 82nd of 100" and a gold Play again above the table.** Keep "Defeat"
  for a team that lost with you still in. Fall Guys says "Eliminated" and requeues in one tap.
- **Small: the live line shows its count only above a floor** (say 50 games). Its box stays, so nothing moves.
- **Small: offer "Play a bot while you wait" from the start of a 1 v 1 search,** with the search still running.
- **Medium: coach the first 50 v 50 in the status line that already says "Waiting…".** Three lines, no new panel: "Tap a piece,
  then a square. Your team's picks decide the move." "You picked d6. The best was d5. Closer to the best scores more." "The lowest
  16 on each side are cut after move 14." Say "forgiven" and "no allowance" in plain words. Clash Royale's training matches do this.
- **Medium: "Play now" goes straight into Ginger on Easy,** then home. The boss is the tutorial the game already has.
- **Medium: let guests walk Chess Town,** with its chat and shops asking for sign-up. It loads in 1.5 s and sells the account
  better than the prompt does. (Guests out of the town was Eric's Dec 2 call.)

## 3. What's built that players won't miss

- Walkthrough slides 5 to 13 (Profile, Settings, the Handbook, "Play anywhere").
- Majority and Chaos in the picks vote, Freestyle in 50 v 50, and the two votes during the game.
- The AVG, ELO and ⚡ columns of the scoreboard under a phone's board.
- Auto chess on home's front row while it's a demo.
- Four of the seven bot levels.
- The LADDER link and "RP" while ranks say "ranks soon".
- The reveal, capture and move sound pickers, and the milliseconds on the Weekly Cup countdown.

## 4. The one change I'd make first

Make the first minute a game. The landing's main button becomes "Play now" and drops the visitor into a boss battle against Ginger
on Easy; the walkthrough and every pop-up wait until that game ends. Everything it needs is already built.

## Stills

01 landing · 02 walkthrough, 1 of 13 · 03 a guest's home · 04 the first vote · 05 move 1 · 06 the reveal after e4 ·
07 the cut at move 14 · 08 the first result · 09 a signed-in player's pop-ups · 10 the boss battle
