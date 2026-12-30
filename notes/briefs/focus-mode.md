# Focus mode for 1 v 1

Read `rules-common.md`, CLAUDE.md, `docs/areas/ranked.md`, `docs/rules/eric.md`, `docs/rules/writing.md`. Branch `claude/focus-mode`, from main.

Eric (Dec 30): "in the search queue for 1v1 add a toggle with a ! Or ? Next to it with info for a mode called focus mode (ranked) … when enabled it makes the entire 1v1 screen total
barebones, no chat, no pawn or champion at all, champion can still show up in end game screen tho, no notifications allowed during game, nothing. Can also be toggled in normal settings
too". The board: "it keeps theirs" (the board the player picked stays).

**What's on screen in a game with it on:** the board, both names with their ranks, the clocks, whose turn it is, and what you need to play (draw, resign, the menu, the connection's
state, an offered draw). That's all.
- **Gone during the game:** chat (the panel, the bubble, the unread dot, quick chat, the other player's lines, talk over the board), both pawns with their outfits, rides and pets, both champions with their
  speech, effects and voices, etchings and their pop-ups, flags if they crowd the strip (your call), hints and tips.
- **The start too:** the versus screen, the vote on the time and the countdown stay (you need them) but without figures. The vote's picks are shown plainly (whose pick is whose must be clear).
- **No notifications:** nothing pops up over the game from anywhere: friend requests, invites, party, trades, quest and level pop-ups, town, updates. They wait and show once the game is over. An invite that
  runs out meanwhile is simply gone. The one exception: a message the game itself must give (connection lost, the server is closing the game). Find every way something can pop up (one list, one gate), and put
  the gate in one place, so a future pop-up is held too.
- **Sounds:** moves, captures, check, low time and the end stay. Everything else is quiet.
- **The end page is the normal one**, with the pawns, the champion's finisher and rewards. Chat there as today.
- With the figures gone the board may use the freed room, but keep one layout: same strips, nothing jumping when it's switched.
- It changes only your own screen. The other player notices nothing except that you don't chat; nobody is told, no server change. If they write to you, those lines aren't shown and aren't counted as unread.
- Works in every real 1 v 1 game on this screen (ranked, the Weekly Cup, a town game, a game against a bot), a reload in the middle and the way back into a game. Never in the tutorial or when watching.

**How it's built (Eric, Dec 30: "when 1v1 match loads have it load new focus version so it's a clean separate code for it stripped of the extras"):** its own small screen, chosen once as the match loads, never importing
pawns, champions, chat, etchings or the finisher. The session, clock, premoves, board and confirms stay shared and single. No reload of the site.

**The switch:** off to begin with, remembered. On the 1 v 1 search screen (the stage), always in the same place, with a "?" beside it that opens a small box with one plain sentence. The same switch in
Settings' "1 V 1" section. Both show the same state at once. It can be changed until the game starts; a change in Settings during a game applies at the next one. Decide device or
account the way the neighboring settings do, and don't add a stored column just for this. Reuse the game's own switch and info box.

**Take care:** Eric's rules on the 1 v 1 layout and the guard tests in `rules-common`/`eric.md` hold with it off; add tests, change none. All 8 key sizes, light and dark, six languages (five
translations for each new word). Real games between two browsers, one with it and one without: phone and computer. Another helper is adding a board for each color (`claude/board-per-color`), and two are looking over 1 v 1:
stay out of the board's color code.
**There's a small Focus mode already** (Settings, "1 V 1"; `scoresheets/focus.ts`, `brc.focusMode`, per device, off): today it only stops the etchings' pop-ups. Grow that one switch into this; whoever has it on keeps it on. The tap view
of a pawn's etchings goes too, as there's no pawn. Update its words and `docs/areas/scoresheets.md`.
Lane: targeted.

**Early look:** as soon as the search screen's switch and the bare game stand, push stills to `stills/focus-mode` (search screen with the switch and the info box open; mid-game with it on beside it off; the vote; phone 390x844
and the whole page at 1366x768) and message me. Eric sees them before it goes live. Carry on meanwhile.
**Deliver:** the key-sizes sheets, `e2e/focus-mode.spec.ts` (placed in `e2e/areas.json`), area page, decision note, PR body `notes/pr-body-focus-mode.md`, a message with the sha.
