# 1 v 1: how a game feels, from the press to the last position

Eric (Dec 30): "I want this mode to feel fucking flawless."

**What changes for players**
1. On a phone, a new premove takes the first one's place in the same press. A tap on an empty square still only cancels.
2. Every move in a live 1 v 1 makes its sound, a premove right behind its reply too. Fast replays stay quiet.
3. In another tab, the title says "Game found!" and then "Your move", and the found sound plays there. Guests and watchers get neither.
4. A move with no answer for 3 s is no longer left waiting. On a dead line the game reconnects and says it again. On a living line it says it again on the same connection first, then reconnects 6 s later, then 12 and every 24 s (the code report's finding 5). A server that takes up to 6 s to act causes no reconnect. The move's number keeps it from being played twice. The 1 v 1 only: 50 v 50 and Squads keep their timing. Lines of 800 ms, 2 s and 4 s there and back keep their one connection.
5. One low-time sound a game: at 10 s in Bullet, at 20 s in longer games.
6. One soft sound for the player who is offered a draw.
7. A drawn game holds its last position 1.2 s with the reason in the status line and a short sound, then its end page.
8. The king pressed onto its own rook castles in every normal game, premoved too, wherever the ordinary castling is legal.
9. A finger resting beside the board stops no tap. A computer's end page shows your own final time. No "Your move" after a stalemate.
10. A king in check glows red, on every mode's board (Eric: yes). In a 1 v 1, a move that gives check has its own sound in place of its knock.
11. Focus mode (#1906) has all of this too, with nothing more on its screen.

**New text** (six languages): "Game found!", "Draw by stalemate", "Draw by repetition", "Draw by 50-move rule", "Draw, no mate possible", "Draw agreed". Each was measured whole on one line in all 8 key sizes.

**Checks changed:** no assertion was edited or removed, and no guard test.
- Focus mode's rule for sounds, old → new: "only moves, captures and castling" → those plus a check, your low clock, and a draw offered or made. Its real-game check still passes as written.
- `focus-mode.spec.ts`: its `move()` helper is split in two (the taps, and the wait for the move); it does the same.
- `duel.test.ts`, the silent socket: its made-up server now answers the move. It never did, and that silence now reconnects.
- `duel-drops.test.ts`: its fixed 40 ms lag became a variable with the same value by default.

**Tests:** typecheck (every package) and the app's 5,377 unit tests pass on the merge with main. New browser checks are in `board-tools`, `castling`, `finisher-1v1` and `focus-mode`; the ones for items 1, 2, 3, 7, 8 and 9 (the finger) fail on the old code. The new link tests fail without the change. Run here, phone and desktop: all of `focus-mode` on this branch, and all of `board-tools`, `castling`, `finisher-1v1` and `ranked-1v1` on `claude/1v1-feel-2`, which holds this branch: all of those pass. The rest is CI's, the glow's effect on the other modes' specs included.

**Not done:** nobody has listened to the sounds in a real game on a phone. The frame-budget (`@perf`) specs were not run. Eric may still change the gap between the check sound's ticks (125 ms now; 105 and 145 are on the stills branch). `main` is merged in with #1904 and #1906; wake-fresh lands first, then one last merge.

**Lane:** targeted, plus one review pass of the link and its delta, both answered. Stills and sounds: `stills/1v1-feel`, 6d0999e51.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRvayg1kLGEcxgu4Fwx
