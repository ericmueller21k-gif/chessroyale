# Brief: a fresh look at looking back and promotion in the 1 v 1 (Dec 30)

Read-only. `rules-common.md` first, then `notes/pr-body-1v1-feel-2.md`. Branch `claude/1v1-feel-2` 744bd7b32 (on `claude/1v1-feel` f5f5d2112). Nobody but its author has looked at it, and a bug here costs a ranked game. Hardest look first:
1. **Looking back never costs you anything:** your clock, your premove, the other's move arriving, a draw offer, a check, mate or time running out while you look back; a reconnect or a phone waking in the middle; the end of the game; Back.
2. **No move can go out from an old position,** by tap, drag, premove, promotion picker or keyboard, and the board always shows the true position on return.
3. **Promotion:** every mode's board, both colors, turned boards, captures at the edge files, a premoved promotion, the picker open as time runs out or the other moves.
4. Focus mode and the normal screen; arrow keys with a text box, the picker or a pop-up open.
5. Tests: which of these has none. Run what you need for a doubt, one spec at a time; no full suite, no waiting on CI.

Report to the director by send_message: MERGE, or MERGE AFTER FIXES with a ranked list (file:line, what happens, how you made it happen, the smallest fix). About 40 minutes. Anything someone could abuse: by message only.
