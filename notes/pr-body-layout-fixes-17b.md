# Phones: Play again on the screen, a battle's chat you can read, a full PLAY for a party's leader

Findings 126 and 130 to 135 of the layout audit, and the admins' icons over the Chat tab.

**What players see** (phones, unless it says otherwise)
- **End pages:** Play again, or Back to the Tower, is on the screen at 440x786, 390x664 and 360x640 with two quests done. The gaps, the
  coin strip and the quests give up room first. The boss and your pawn come last, by only the px still missing: main's size
  at 440x786, 65 to 100% of it at 390x664, bigger than main at 360x640. A lost climb's figures are main's size at 440x786, 81% at
  390x664 and 61% at 360x640, so its row of beaten bosses is above the button. A plain boss battle at 360x640 keeps Home on the screen;
  elsewhere Home can still need a scroll. A boss's words are in a wider box, so his longest lines cover the XP lines less often.
- **A raid's end page:** "Unranked: …" is under the buttons on a phone (it was above them).
- **A battle's Chat tab:** two messages show (8 px before). The second "Chat" title is gone and its "⋯" is at the end of the tabs' row.
  The open quick lines scroll, the emoji are one row, and the typing row stays under them (it was past the panel). Messages give way on small phones.
- **Typing in a narrow chat:** the quick lines, the emoji and Send stay in place, typing or not, and are narrower. At 320 px, and in a tower
  party on a small phone, Send is an arrow (still "Send" to a screen reader). Letters in view: ten from 360 px up, six or more at 320 px
  (the field was 4 px wide), five in a party at 320 px.
- **The 50 v 50's chat** ends above the field, which used to cover half the newest message.
- **The reward card** holds three prizes (smaller text on a window up to 600 px tall), and "10/10 ✓" stays on one line. Computers too.
- **A Squads leader's card at 320x568:** PLAY is 56 px high (24 before), Leave the party on the screen. **Squads' end page:** the place is clear of the gear. **Admins:** ⚡ and 🏆 are off the tabs.

**Checked**
- All of these at 440x786, 390x664, 360x640 and 320x568 (end pages not at 320), in a real raid and a tower party of two.
- End pages at 430x932, both tablet sizes and five computer windows, light and dark, against main: nothing moved, apart from the
  "Unranked" line, which the raid test page now shows as a real raid does. A raid's Home is still past the bottom at 1024x768.
- The app's 4,896 unit tests, and the specs of the areas touched. Main (#1786 and later) is merged in.
- CI and the layout watch found four faults, fixed here: a 1 v 1's "⋯" over Match options and its end page's gaps, coin words cut, messages over the quick lines.
- Sheets: `end-light.png`, `end-dark.png`, `end-key-sizes.png`, `chat-light.png`, `chat-dark.png` on `stills/layout-fixes-17b`.

**Checks added** (each fails on main): `boss-result.spec.ts` (end pages), `sizes.spec.ts` (Squads' place), `boss-dock.spec.ts` (chat, a tap on a quick line, field, admins' icons),
`panel.spec.ts` (50 v 50 chat), `quests.spec.ts` (prizes, one line), `squads-play.spec.ts` (the leader's card), `ranked-1v1.spec.ts` (the chat's header).

**Checks changed:** `silly-fit.spec.ts`, his longest tip over the newest message: at most 0.5 px → 40 px at 320x568 only (it passed
because no message could be read). `xp.spec.ts`, on a phone up to 720 px tall: the coin strip 80 → 66 px, one quest's card 78 → 65 px.
`boss-result.spec.ts`, the Hidden Boss's row at 360x640: under 130 px → no taller than Gingerbread's (143 and 151 px), Home still on the screen.
This PR's own check, the raid's boss at 360x640: at least 80 → 54 px. With #1811 Home fits whole there and comes first (he is 59 px). **Lane:** targeted. No server or protocol change.
