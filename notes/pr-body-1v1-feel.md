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

**New text** (six languages): "Game found!", "Draw by stalemate", "Draw by repetition", "Draw by 50-move rule", "Draw, no mate possible", "Draw agreed". Each was measured whole on one line in all 8 key sizes.

**Checks changed:** no assertion was edited or removed, and no guard test.
- `duel.test.ts`, the silent socket: its made-up server now answers the move. It never did, and that silence now reconnects.
- `duel-drops.test.ts`: its fixed 40 ms lag became a variable with the same value by default.

**Tests:** typecheck and the app's unit tests pass (5,333, in two halves on a loaded machine: one unrelated test, the crumple's fallback, timed out there and passes alone). New browser checks are in `board-tools`, `castling` and `finisher-1v1`; the ones for items 1, 2, 3, 7, 8 and 9 (the finger) fail on the old code. The new link tests fail without the change. Run here, phone and desktop: `castling`, `board-tools`, the checkmate and stalemate finishers, the dropped socket and the reload in `ranked-1v1`: all pass. The rest is CI's, the glow's effect on the other modes' specs included.

**Not done:** the link's review is in and its findings are fixed; the reviewer still has to read the difference. Nobody has listened to the sounds in a real game on a phone. Eric may still change the gap between the check sound's ticks (125 ms now; 105 and 145 are on the stills branch). `claude/1v1-clocks` (#1904) and `claude/focus-mode` (#1906) land first, then main is merged in here.

**Lane:** targeted, plus one review pass of the link. Stills and sounds: `stills/1v1-feel`, 706045392.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
https://claude.ai/code/session_01JuCWRvayg1kLGEcxgu4Fwx
