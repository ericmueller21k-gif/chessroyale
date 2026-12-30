# 1 v 1, played by hand: what a player would feel (Dec 30)

Real games between two browsers on a local server (main at `9484bd02`): an emulated phone (390 × 844, real touches) and a computer window (1366 × 768, mouse). Nothing was changed in the game. "Seen" means a script or a picture showed it; "read" means the code says so and I didn't watch it happen. Pictures: branch `stills/explore-1v1-play`, folder `stills/`, commit `327aa762`.

The base is strong: the moves, clocks, reconnects and endings all worked, and nothing broke a game. What's left is mostly premoves, sound and promotion.

## Findings, most felt first

1. **On a phone, dragging a second premove cancels the first and sets nothing.**
   - See it: on a phone, premove a piece, then drag another piece while the other player still thinks. The first premove goes away, the drag does nothing, and on your turn no move plays while your clock runs.
   - `packages/app/src/board/OwnBoard.tsx:515` cancels and returns, so the same press never picks the new piece up. `docs/areas/board.md:39` promises that a new one takes its place.
   - Sure: seen. Fix: cancel, then let that press carry on if it's on one of your own pieces. A tap on an empty square still only cancels. Size: minutes, plus a board test.

2. **A move that comes within 180 ms of the one before makes no sound.** Your premove plays silently, because it follows their move at once. A quick premoved answer from them is silent too.
   - `packages/app/src/components/Board.tsx:38` allows one knock every 180 ms, to quiet fast replays.
   - Sure: seen for your own premove on a computer (their move knocked, yours didn't) and for scripted answers under 180 ms. Fix: play it a moment later in a live game and keep the limit for replays. Size: minutes.

3. **Nothing tells you a game was found, or that it's your move, if you're in another tab.** Sound is off while the page is hidden, the tab's title stays "HunChess", and the found sound plays only when you're browsing inside the app. A missed first move is an aborted game that counts as leaving.
   - `packages/app/src/sound.ts:2663` (hidden is silent), `App.tsx:1111` (the found sound).
   - Sure: seen that the title never changes from the search to the moves; the silence is read. The page was told it was hidden; a real background tab wasn't tried. Fix: change the title ("Game found!", "Your move") and let the found sound alone play while hidden. Phones that freeze a hidden page would still miss it. Size: hours.

4. **When a connection dies silently, a move can wait up to 15 seconds.** This happens when a phone changes networks and the socket stays open with nothing getting through. In a test the move reached the server 15.0 s after it was made, a quarter of a Bullet clock. "Sending your move…" showed at 0.7 s and "Reconnecting…" at 14.7 s.
   - `DUEL_LINK` (`settings.ts:5115`): a ping every 5 s, given up on after 10 s.
   - Sure: seen, with the line made silent for 12 s. Fix: the server answers every move, so if a sent move has no answer after about 3 s, drop the socket and reconnect. Moves carry their number, so one sent again is never played twice. An 800 ms round trip stays well inside that. Size: hours.

5. **There is no low-time warning sound.** The clock turns red under 20 s and shows tenths under 10 s, and that's all. A Bullet player looking at the board can miss it.
   - Sure: seen (nothing in the sound log as clocks ran to zero) and read. The focus mode and new times briefs both speak of a low-time sound, but none exists. Fix: one short sound, once a game, as your own clock passes 10 s in Bullet and 20 s in the longer games. Size: hours, mostly choosing the sound.

6. **Promoting is slow when time is short.** The four pieces open across the middle of the board, far from the pawn: on a 1366 × 768 window the queen is about 290 pixels from a8 and 590 from h8. There is no "always queen" setting.
   - Sure: seen (`promo-phone.png`, `promo-desk.png`). Fix: open the picker on the pawn's file with the queen on the promotion square, so a second click there makes a queen, and add an "Always queen" switch in Settings → Board, off by default. Size: hours. A new look needs a mockup for Eric first.

7. **A draw offer arrives without a sound.** On a computer the Accept and Decline buttons appear beside the board, and a player watching the board may not see them before their next move turns the offer down.
   - Sure: seen (no sound on the receiver). Fix: one soft sound for the player offered. Size: minutes.

8. **Games that end in a draw end in silence, and on a phone the last position disappears at once.** A stalemate or a third repetition replaces the board with the end page 24 to 42 ms after the last move, so you don't see the move that did it. The board is further down the end page. A win or a loss gets about 4.3 s of finisher on the board.
   - Sure: seen (six endings, timed). Fix: hold the board for about 1.2 s with the reason on the status line, and play a short draw sound. Size: hours.

9. **Moving the king onto its own rook doesn't castle.** By taps it selects the rook; by dragging the king goes back. Chess.com and Lichess both accept it, so players who castle that way lose a second or two.
   - `gestureMoves` in `packages/app/src/board/logic.ts:148` already does this for Chess960. Sure: seen. Fix: accept the same gesture in normal chess, for premoves too. Size: minutes to an hour, with tests.

10. **You can't look back at earlier moves during a game.** There is no move list, no step back and no count of captured pieces. In a 10-minute game players check the last few moves often.
    - Sure: read (`screens/Duel.tsx` has the steps only on the end page). Fix: the arrow keys on a computer first, using the end page's steps, back to the live board on any new move. Buttons and captured pieces need room and a mockup. Size: hours for the keys, a day for the rest.

## Small ones

- No sound marks the start of play. The countdown is only seen.
- On a computer's end page, the move steps take your clock's place, so you see their final time and never your own.
- On a phone, a finger resting beside the board makes taps on the board do nothing (`OwnBoard.tsx:503`). Lichess's board is similar, as far as I know.
- On phones and the small window, a capture's scoresheet pop covers part of the player's rank while it shows (`sheet-play-dark.png`).
- After a stalemate on a computer, "Your move" shows for about 50 ms before the end page.

## Questions for Eric

1. **Should 1 v 1 show check?** Nothing marks it today: no glow on the king and no sound (`check-desk.png`: Black is in check, and the screen says "Your move"). The glow is built and switched off for the whole game (`BOARD.checkHighlight`). I'd turn it on in 1 v 1, with a check sound.
2. **When the other player is gone for good, should you wait out their whole clock?** That's the rule now. In a Bullet game I waited 60 s with a small "away" by their name; in a 10-minute game it could be 10 minutes. Lichess and Chess.com end it sooner. I'd let you claim the win after about 60 s away in the longer games.
3. **Should a slow connection cost clock time?** Each move is charged the full trip to the server and back: about 170 ms at 150 ms of delay, and 820 ms at 800. Not making up for it was our own launch decision (Oct 16). Lichess gives some of it back. In Bullet 1+1, 300 ms a move is about 12 s over 40 moves.

## Checked and good

- **Speed:** a tap or click shows on screen in 4 to 33 ms on the phone and 16 to 24 ms on the computer. With the phone's processor slowed four times it was 13 to 36 ms. These are browser timings on this machine; a real phone's screen adds its own.
- **Moves:** tap-tap, dragging, an illegal target, changing pieces, letting go off the board, a second finger mid-drag, a drag held while the other player moves, and castling by moving the king two squares. The page never scrolled under a finger.
- **Premoves:** several in a row on a computer; one no longer legal goes away cleanly; one set while disconnected still plays after the reconnect.
- **Clocks:** at 0, 150, 300 and 800 ms round trips, tenths ran with no jumps or skips on either screen, and reached 0.0 within 80 ms of the server ending the game. Time running out with the promotion picker open closes it and ends the game properly.
- **Connection lost for 3 and 20 s:** "Reconnecting…" within 0.4 s, the other player sees "away", and the waiting move goes through about 1 s after the line returns.
- **Reloads:** during the search, versus, the vote (your pick kept), the countdown, play, with a draw offer waiting, and on the end page. Each came back in about 0.2 to 0.3 s to the right place.
- **Two tabs:** the second opens the same game, a move in one shows in the other, and closing one doesn't mark you away.
- **Endings:** checkmate, resigning, time, an agreed draw, a declined draw ("Ann declined the draw"), repetition, stalemate, no first move, and the other player leaving. Titles and reasons were right on both screens. The finisher's sounds each played once, in order.
- **The walk from search to the end:** the board and both strips kept their place from the vote to the last move on 360 × 640, 390 × 844 and 1366 × 768. Play again is searching within 0.1 s.
- **All 8 key sizes:** play in light and dark, the vote in dark, and the win page in light. Everything fits; only the phones' end page scrolls.

## Not checked

- A real phone, a real sleeping phone, Safari and Firefox.
- A premove waiting when the page is reloaded, and time running out with a premove waiting.
- By eye, at all 8 sizes: the vote in light, the win page in dark, and low time.

## Pictures

`promo-phone.png`, `promo-desk.png` (the test's own clock, so it says "Bullet 10+0"), `check-desk.png`, `sheet-play-dark.png`, `sheet-play-light.png`, `sheet-vote-dark.png`, `sheet-win-light.png`.
