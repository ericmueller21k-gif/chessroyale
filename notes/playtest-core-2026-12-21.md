# A fresh play-through of 50 v 50 and Squads (Dec 21, 2026)

Played on origin/main (b5caff33) in a real browser with real taps, on the local server, no game code changed. Online matches with bots filling:
50 v 50 to the end on the small phone (360 × 640, played well, 2nd of 100) and the laptop (1366 × 768, played badly, out at move 14, watched to the podium);
Squads on the laptop to the bracket's end, and on the small phone (see "What was played" at the end). One 50 v 50 with two players at once. The first match of each mode on each device
had a reload and a lost connection. Every finding was seen at least twice, or once with the code that causes it read and named; the few seen once say so.

Stills: branch `stills/playtest-core`, folder `stills/` (commit 18e2827f7cd41d304d1147657330360b4fb118b3). The number after each finding is its still.

## Findings, worst first

### 1. 50 v 50: come back after your pick is in, and the game says you haven't picked (still 01)
- **Do:** pick a move, reload the page while others are still choosing. Twice (phone and laptop, move 4).
- **See:** "Move in. Waiting for other players" becomes "Waiting…", 0/50 picked, your clock running red and the big "ROUND END 3, 2, 1". Your pick did count: the reveal says "you d4 · best move". The server ignores a second pick (read in the code).
- **Cause:** a player who comes back is sent the round's first message again (`packages/server/src/lobby.ts:1121`, `1583`, `1659`), which has no picks in it, and the app clears your pick on it (`packages/app/src/net.ts:782`, `793`). Squads does this right: your move is back on the board after a reload.
- **Fix, small:** send your own pick and who has picked with the resent round, and set `myPick` from it. The bots' picks so far come with it, so the count is right too.

### 2. Neither mode says anything when the connection drops (still 08)
- **Do:** cut the connection for 20 s. Four clean cuts through a proxy that resets every connection (two in each mode, phone), and once in each full match.
- **See:** nothing at all for 20 s. The clock keeps running and the board looks playable. Both came back about 3.2 s after the network did (3.15 to 3.36 s; the wait between tries grows to 8 s).
- **Cause:** `net.ts:618` and `squads.ts:340` retry quietly. The 1 v 1 had the same finding on Dec 17 and was fixed: "Reconnecting…" and a heartbeat that notices a silent drop (`duel.ts:117`, `327`, `338`). These two modes have neither, so a drop the browser doesn't report stays frozen for as long as the browser takes: in one of my Squads matches the board stood still for 42 s after the network was back. That length is partly my test's own (it closed the socket while offline), so take the four clean cuts as the number.
- **Fix, medium:** the 1 v 1's `lost()`, heartbeat and "Reconnecting…" line shared by all three, and a try at once on the browser's `online` event.

### 3. 50 v 50's "Play again" doesn't play again
- **Do:** finish or resign an online 50 v 50, tap Play again. Three times (phone, laptop twice).
- **See:** Home, with no mode picked and PLAY greyed ("Tap a game mode to get started"): two more taps to play. In Squads and the 1 v 1 the same button puts you in the queue.
- **Cause:** `packages/app/src/App.tsx:3571`: an online match's `again` is `leave()`. It dates from October, before the other two modes had theirs (`squadsAgain`, `App.tsx:1919`).
- **Fix, small:** leave, then queue for 50 v 50 again.

### 4. The cut screen's numbers are wrong whenever ties go through (stills 02, 11)
- **Do:** play until a cut where players are tied at the line. Two matches, at least seven cuts.
- **See:** on one screen "12 out · 23 v 23 next", "31 a side still in" and "Still in: 31 v 25". On the phone, "You're through to the 34 v 34" with 70 still in. In the laptop's match White was losing, nearly every pick was the same, and the cuts stopped cutting: "Nobody out · 2 v 2 next" with 21 v 15 still in at move 40.
- **Cause:** the headline, your verdict and the vote's title use the plan's number (`versus(keep)`, `packages/app/src/screens/Crowd.tsx:987`, `1025`; `Vote.tsx:253`), and "a side still in" uses the bigger side (`Crowd.tsx:1170`). Only the "Still in" box counts both sides.
- **Fix, small:** the "Still in" box's words everywhere. **For the director or Eric:** whether a stage may still be called "2 v 2" with 36 in it. Ties going through is a decided rule, so I only report what it did here.

### 5. On a computer the side menu jumps at every cut and every end page (still 03)
- **Do:** play a 50 v 50 on a laptop to a cut. Every cut, both end pages and the resigned page.
- **See:** the menu is at the window's left edge in the match and moves right on the cut screen (83 px at 1366), then back. On the 50 v 50's end page it is 93 px in at 1366 and 294 px in at 1920; on Squads' end page 190 and 174 px. At 1024 it stays put.
- **Cause:** `.gm-frame` has no width (`packages/app/src/game-frame.css:24`) and `#app` centers what's in it (`styles.css:111`), so a narrow page shrinks the whole frame and centers it, menu included.
- **Fix, small:** `width: 100%` on `.gm-frame` (measured: the menu is at 0 on every page I tried, at 1024, 1366 and 1920), and the 50 v 50's end page centered in what's left, since it then sits at the left. Belongs with the "no container moves" audit in ASKS.md.

### 6. Squads: the "Knocked out" card is often drawn twice, and the daily reward covers it (stills 04, 05)
- **Do:** lose a Squads match. It happened in two of four knockouts (one on the laptop, one on the phone).
- **See:** the card fades in, and about a second later fades out and in again with the XP and coins already counted, so you never see them count. On the phone the daily reward's box then covered the card 1.3 s after it first showed, before you could read where you placed.
- **When not:** in the other two the XP counted up as it should and the reward came after it, because the view stayed on the same board.
- **Cause:** the card is drawn inside the match view, whose key is the match and board on show (`packages/app/src/screens/SquadsMatch.tsx:471`, `842`; `Squads.tsx:361`). If the view turns to another board as your match closes, the card is thrown away and made again. The new one finds its XP already run (`components/EndScreen.tsx:753`, `522`) and goes straight to the end, where the reward box opens.
- **Fix, small:** draw the card beside the match view, as Mercenary's shop is.

### 7. Squads: the same card's coin box covers the XP bar (still 06)
- **Do:** the same card, at any size. Seen in all four knockouts and measured at all eight key sizes.
- **See:** the coin box sits on the bottom of "50 / 500 XP" and its bar. The title and first line are at the left over a centered card (the card rule of Nov 20 is centered), and the first line says the title again.
- **Cause:** the rewards' gap is `var(--es-gap)` (`end-screen.css:20`), set only on `.es-screen`, which this card isn't: the gap is 0 there, and the coin box's frame reaches past its box.
- **Fix, tiny:** `--es-gap: 12px` and `text-align: center` on `.sq-out` (measured with 12 px: nothing touches, no scrolling at any key size). Drop "Rooks placed 5th–8th of 8 squads."

### 8. Reload once, and the breakdown forgets the moves before it (still 12)
- **Do:** make two picks, reload. Twice (phone and laptop): the game's list of your moves goes from 2 to 0.
- **See:** in the full match, my first three moves cost about 50 points. "Why you went out" then named a move that cost 1.90 as the costliest. The end page's best move, worst move and average loss leave the same moves out.
- **Cause:** the moves are kept only in the open page (`net.ts:172`, `1118`); a returning player isn't sent the earlier ones.
- **Fix, medium:** the server sends your own judged moves with the end result (or on return).

### 9. Away players aren't told the next miss removes them (still 09)
- **Do:** miss four turns in a row in a 50 v 50. Twice on the phone.
- **See:** "Missed: a safe pick (1 of 3)", "(2 of 3)", "Missed: a random pick (3 of 3)" for four seconds each. On the turn that removes you the status box says only "Waiting…". It says that on every turn of yours, which reads as if you were waiting for the others.
- **Cause:** `packages/app/src/game.ts:88` (the words), `components/SlotIdle.tsx:17` (the box on your own turn).
- **Fix, small:** on your turn, "Your move."; after the third miss, "Your move. Miss this one and you're out."

### 10. The end page after resigning or being removed (still 09)
- **Do:** resign, or be removed for missing turns. Resigned three times, removed twice.
- **See:** on the small phone the gear covers the last 39 px of the line's first row ("Out in 100th place of"), and "Play again" and "Home" are under everything: 748 px down on a 640 px phone and 791 px down on a 768 px laptop with an empty record, 881 px on the phone after being removed, and about 1,240 px there after seven moves.
- **Cause:** the line keeps no room for the gear (`screens/Results.tsx:259`; the title does, `end-screen.css:61`), and the buttons follow the chat, the tables and the boards (`Results.tsx:320` to `399`).
- **Fix, small:** the title's side room for the line, and the two buttons under the rewards, as on Squads' end page.

### 11. On a tablet held sideways the ⚡ row covers half of « and » (still 10)
- **Do:** open a 50 v 50 on a tablet across. Measured at 1024 × 768, 1180 × 820 and 1366 × 1024.
- **See:** the first and last ⚡ lie 16 px over the 44 px « and » buttons. With a mouse they overlap by 1 to 5 px at 1280 to 1920.
- **Cause:** touch screens get a 14 px gap (`styles.css:35464`) in a column that gives 44 px to the gear (`board-size.css:351`).
- **Fix, tiny:** 7 px gap in the side column on touch too (the tap boxes then meet at 33 px), or smaller arrows.

### 12. Squads: the first tip hides the rules a new player needs (still 07)
- **Do:** play your first Squads match. Twice (phone and laptop).
- **See:** the "Round 1 · Relay" card, the only place that explains the format, is dimmed and partly under "Tap here for settings, like Quick board jump" for its whole ten seconds.
- **Cause:** the tips may start at the intro (`SquadsMatch.tsx:694`), chosen on Dec 17 so they don't cover a turn.
- **Fix, tiny:** start them after the intro. The director's call, since it was chosen.

### 13. Small shifts and waits
- **The queue moves down 28 px** as bots fill on the small phone, when "Unranked: fewer than 30 real players" appears (`screens/Queue.tsx:371`). Two matches; not on the laptop. Tiny: keep the line's room from the start.
- **The clock reads "0 s"** for the whole five seconds the other team votes, whenever nobody real is on it (`lobby.ts:3774`: the deadline is "now"; the turn really ends at `3847`). Every such turn. Tiny: send that time.
- **"Play on or start over?" takes 15 s** when the only real player has already voted (10 s of vote, 5 s of result; `lobby.ts:2590`). Both votes of the phone's match. Small: close it once everyone who can vote has.
- **Squads' first vote has one choice** ("Classic", two "Coming soon") and takes about 13 s. Three matches. Small: skip it while there's one mode. A product call.

### 14. Words and small looks
- **"0.10 a move" on the podium** never says it's points lost, so the winner's 1.04 looks better than your 0.10 (`components/Podium.tsx:50`, `116`, `128`). "lost 0.10 a move" would do.
- **"+0.00 · best move"**: the best move often scores nothing because everyone found it. The coach says you score more the closer you get to the best move, so a new player can't tell why.
- **"No vote? You're with the crowd."** also shows to players who voted (`screens/Vote.tsx:401`).
- **Squads' end page says your place three times** in three lines ("5th–8th of 8", "Rooks · 5th–8th", "Rooks placed 5th–8th.").
- **Names on the board break mid-word on a phone** ("Skewe/r Sue", "Knight/mare"): six letters don't fit the 9 px tag with its 3 px sides (`styles.css:4243`). 1 px sides would fit most.
- **"YOUR POINTS" sits a few px higher** than its neighbors at 1366 × 768 and touches the window's top, because its number is bigger (`screens/Hud.tsx:130`).
- **In the 1 v 1** the words are still a team's: "Black team is choosing", "0/1 picked", "1 vote", "P1/1".
- **A two-digit streak's flame** touches the place number on the scoreboard.

## How long it takes
The phone's 50 v 50 took about 20 minutes, to move 60. In its first 7 minutes: lobby 10 s, votes 54 s, your turns 100 s, scoring 37 s, reveals 120 s (3.9 s each), the other team 80 s (5 s each), cuts 10 s.
In Squads' first round it was your turn for 27 to 37% of the time. The last matches ran while the computer was busy, so I took no scoring times from them.

## What was good
- The board, scoreboard and boxes held still through more than 40 moves on the phone.
- A reload lands back in the live match in about a second, in both modes.
- Two players at once: both saw the same board, counts and clock, and one resigning didn't disturb the other.
- The votes, the gavel and the podium are clear, and spectating works to the podium.
- Squads puts your move back on the board after a reload, and says plainly why your rank didn't change.
- No page errors, no failed requests, and every tap was taken, apart from the ones I cut off on purpose.

## What was played
- 50 v 50, phone: the whole match, to the podium. Laptop: out at move 14, spectated to the podium, breakdown, Play again.
- Squads, laptop: knocked out in round 1, spectated to the end page, Play again, home.
- Squads, phone: three matches. Two were stopped after the knockout because my own script got stuck on the daily reward's box. The third was played to the end: knocked out in round 1 after 6 minutes, spectated for 18, end page, Play again into the queue.
- 50 v 50 with two players at once (phone and laptop): one removed for missing turns, one resigned.
- Shorter checks: the four clean cuts, the knocked-out card at all eight key sizes, the menu on five screens at three widths, the ⚡ row at every key size, and the reload and Play again on both devices.

Not tried: a real phone, slow phones, Squads' Pairs and final as a player (I was knocked out in the first round each time, and watched the later ones), and a party.
