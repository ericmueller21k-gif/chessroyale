# Seven layout faults in the tower with friends and the match chat

Findings 111 to 116 and 118 of the layout audit. Lane: targeted. No server or protocol change.

**What players see**
- **A party's floor (111):** the invite page no longer flashes up. The floor's room stays on screen until the battle's first picture. Everyone
  joins as the room's zoom starts, and if someone is slow it zooms back out until they're in. A reload there shows the loading picture.
- **While that room waits:** after 2 seconds a line over the lives says who for ("Waiting for Bo."). Back, and the way down's card, leave the
  floor's match for the clerk, still in the party.
- **The phone's players' list (112):** the best rating's flame no longer pushes it onto the power-ups ("19420"). Ratings are 11 px in the small lists.
- **A party floor's end page (113, 114):** "Back to the tower" is above the chat, as a raid's buttons are, and the line on ranking is gone.
- **Match, lobby and end page chat (115):** wherever the feed scrolls, a message wraps and is read whole. The feed keeps its size, with the newest
  line in view.
- **Chat fields:** the match's and the global chat's stop at the server's 80 letters. They took 200, and a longer message was refused and lost.
- **Names (116):** the clerk's four seats show long names whole, on two rows if needed. Over the board a name breaks only between words; a long
  word is drawn smaller (8 px at the least, 9 before), then ends in dots.
- **The tower shop's title (118)** lines up with the back button and the purse.

No new words.

**Checked:** three players into a floor, every frame logged: phone, computer, a slow connection, a reload. The end page at every key size, 440 x 786,
1886 x 959 and 1536 x 730, light and dark. The list, the names, the match's chat, the seats and the shop's title at the same sizes, in one theme each.
The waiting line and Back: a friend and the host, one player gone; the line at the same sizes with one name and three.
Sheets: branch `stills/layout-fixes-15`.

**Calls for the director**
- "Bartholomew" still ends in dots on phone boards, and "Maximilian" at 390 px and under. They'd need under 8 px.
- The small chat feed that doesn't scroll (a raid's on a phone, a window under 1100 px) keeps one row a line. Wrapped, a long line dropped out of
  sight. Its ⤢ opens the whole chat.

**Checks added (none changed or removed)**
- `tower-party.spec.ts`, "a party of two": every frame from Start to the first move goes from the room to the battle; 4 px or more between ratings
  and power-ups, the ratings in one line.
- `tower-party.spec.ts`, new: "a party floor's end page" (the button, no ranking line, the longest message whole, the feed's size, the newest line).
- `tower-party.spec.ts`, new: "a party floor waiting for someone who's gone" (the line, nothing moving for it, Back to the clerk), phone and computer.
- `lobby-chat.spec.ts`, "typed chat": the field stops at the server's limit.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRscmFm8LApVPTyP11a
