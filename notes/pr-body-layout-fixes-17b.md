# Phones: Play again on the screen, a battle's chat you can read, a full PLAY for a party's leader

Findings 126 and 130 to 135 of the layout audit, and the admins' icons over the Chat tab.

**What players see** (phones, unless it says otherwise)
- **End pages:** Play again, or Back to the Tower, is on the screen at 440x786, 390x664 and 360x640 with two quests done: raids, boss
  battles with or without a Last Stand, a lost climb, the 50 v 50. The boss and your pawn shrink together, then text and gaps. On a short
  phone "Back to the Tower" stays in view over the climb card's last line while the page scrolls. Home can still need a scroll.
- **A raid's end page:** "Unranked: …" is under the buttons on a phone (it was above them).
- **A battle's Chat tab:** two messages show (8 px before). The second "Chat" title is gone and its "⋯" is at the end of the tabs' row.
- **Typing in a narrow chat:** the quick lines, the emoji and Send stay in place, typing or not, and are narrower. At 320 px, and in a tower
  party on a small phone, Send is an arrow (still "Send" to a screen reader). Letters in view: ten from 360 px up, six or more at 320 px
  (the field was 4 px wide), five in a party at 320 px.
- **The 50 v 50's chat** ends above the field, which used to cover half the newest message.
- **The reward card** holds three prizes, and "10/10 ✓" stays on one line. Both on computers too.
- **A Squads leader's card at 320x568:** PLAY is 56 px high (24 before) and Leave the party is on the screen.
- **Admins:** ⚡ and 🏆 stand under the champion or right of him, off the tabs.
- No new text. "11830" in the Players tab was already fixed on main.

**Checked**
- All of these at 440x786, 390x664, 360x640 and 320x568 (end pages not at 320), in a real raid and a tower party of two.
- End pages at 430x932, both tablet sizes and five computer windows, light and dark, against main: nothing moved, apart from the
  "Unranked" line, which the raid test page now shows as a real raid does.
- The app's 4,894 unit tests and the specs of the areas touched. Two desktop tests failed once and passed on two reruns each. With #1786 merged
  in locally the changed tests pass; `QuickChat.tsx` then conflicts on the Send button: keep both `aria-label` and `data-en`.
- The PR's first run found two faults, fixed here: a 1 v 1's chat "⋯" lay over Match options on a phone, and the shorter coin strip cut
  its words where the parts take two lines (now checked at 390x664 too).
- Known and left: a raid's Home is past the bottom on a tablet on its side (1024x768), as on main.
- Sheets: `end-light.png`, `end-dark.png`, `chat-light.png`, `chat-dark.png` on `stills/layout-fixes-17b`.

**Checks added** (each fails on main): `boss-result.spec.ts` (end pages), `boss-dock.spec.ts` (chat, field and its buttons, admins' icons),
`panel.spec.ts` (50 v 50 chat), `quests.spec.ts` (prizes, one line), `squads-play.spec.ts` (the leader's card), `ranked-1v1.spec.ts` (the chat's header).

**Checks changed:** `silly-fit.spec.ts`, his longest tip over the newest message: at most 0.5 px → 40 px at 320x568 only (it passed
because no message could be read). `xp.spec.ts`, on a phone up to 720 px tall: the coin strip 80 → 66 px, one quest's card 78 → 65 px.

**Lane:** targeted. No server or protocol change.
