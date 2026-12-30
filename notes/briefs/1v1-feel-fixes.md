# 1 v 1: the feel fixes

Read `rules-common.md`, CLAUDE.md, `docs/areas/ranked.md`, `board.md`, and the report these come from: `notes/explore-1v1-play.md` (each number below is its number there, with file and line). Branch `claude/1v1-feel`, from main.
Eric (Dec 30): "I want this mode to feel fucking flawless."

**Build these** (each with a test that fails before and passes after; one commit each):
1. (1) A premove dragged or tapped onto another of your pieces takes the first one's place in the same press. A tap on an empty square still only cancels.
2. (2) Every move in a live game makes its sound, a premove's too, even right after the other. Fast replays stay quiet as now.
3. (3) In another tab: the title says "Game found!" and then "Your move" (five translations), back to normal once you look; the found sound alone may play while the page is hidden. Never in a guest's or a watcher's page.
4. (4) A move sent with no answer after about 3 s drops the socket and reconnects. The link (`link.ts`) is shared with 50 v 50 and Squads: decide whether they get it too, and prove a move is never played twice. Say what a slow but living connection (800 ms, 2 s) sees.
5. (5) One low-time sound, once a game, as your own clock passes 10 s in Bullet and 20 s in longer games. Short, tight, not scary. Make three takes and put them on the stills branch as .mp3; build in your pick.
6. (7) One soft sound for the player who's offered a draw.
7. (8) A game that ends in a draw holds the last position about 1.2 s with the reason in the status line and a short draw sound, then the end page. Nothing shifts.
8. (9) The king onto its own rook castles, in 1 v 1 and every normal game, for premoves too, wherever the ordinary castling move is legal. Never when that press means picking the rook instead (tap king, tap rook with castling not legal: the rook is picked, as today).
9. Small ones: a finger resting beside the board doesn't stop taps on it; a computer's end page shows your own final time too, if it fits without moving anything; no "Your move" flash after a stalemate.

**Draw these, don't build them:** stills on `stills/1v1-feel`, phone 390x844 and the whole page at 1366x768, today's beside the new one:
- (6) **Promotion:** the four pieces open on the pawn's own file, the queen on the promotion square itself, the others next to it in the usual order, big enough for a thumb on a 360 px phone and never off the board, for both colors and every file. And the "Always queen" switch in Settings, Board.
- (Question 1) **Check:** the king's square glowing red when in check, as built (`BOARD.checkHighlight`), on the free boards and two bought ones; and one short check sound (.mp3).
- (10) **Looking back during a game:** arrow keys on a computer and the smallest honest way on a phone.

**Take care:** the focus mode helper (`claude/focus-mode`) is moving pieces out of `Duel.tsx` into shared files and builds a second screen on the same session. Put what you can in the session, the board, the link and the sounds, so both screens get it, and keep your lines in `Duel.tsx` few. Another helper looks at the same code and may send me
faults: I'll pass on what belongs to you. No guard test's check changes. All 8 key sizes where something is seen. Run the board's and 1 v 1's specs you touch.
Lane: targeted, with one review pass (the link).
**Deliver:** area pages, one decision note, PR body `notes/pr-body-1v1-feel.md`, a message when the drawings are up, and one with the sha.
