# Layout fixes 13: an etching's name whole, Squads' windows on the board, the weekly's XP clear of the edges

Findings 103 to 105 of the layout walk at Eric's sizes.

**What players see**
- **A crate's prize with an etching:** its name is whole ("Knights taken with the king", was "Knights taken …"). The cream box is as wide as
  its row needs, up to the card. On a phone under 424 px wide the name is 11 px (was 13), on two lines where one is still too short.
  The box is as tall as before at every size, so nothing under it moves.
- **Squads on a computer or a sideways tablet:** the Mercenary shop and "Knocked out" are on the board's middle (they were 60 to 177 px off).
  The round's black card is hidden while either is open. It comes back in its place, with the right time, in the same frame the shop is hidden.
- **Daily Quests:** the weekly's "+1,500 XP" is 13 px at every size (was 15, and 13 on the narrowest cards). It has at least 6 px on each
  side (was 1 at 440 px wide). The other rewards keep their size. On wider cards the weekly's row is 1 to 2 px shorter.

No new text. Before changing Squads I read the code, `squads.md`, the decisions and the history: the shop's place and the card were our
calls, not Eric's.

**Phones and upright tablets:** in Squads every box measured is where it was. So on some phones the shop or "Knocked out" still covers part of
the round's card, as before.

**How:** `useBoardOff` (`Squads.tsx`) writes how far the board's middle is from the window's, from 900 px wide up; the rest is CSS. The scene
`bonus-opening` now has one of the longest etching names.

**Checks changed:** none changed or removed, and no guard of a rule in eric.md is touched. Added, each seen failing on main's code:
- `crate-banner.spec.ts`: all 48 one-count etchings' names whole, 11 px or more, the box inside the card and as tall as ever, at six sizes.
- `squads-mercenary.spec.ts`: both windows within 1 px of the board's middle at four computer sizes, the card hidden, then back in the same
  frame with the right count.
- `quests.spec.ts`: 6 px or more on each side at five phone sizes.

**Tests run here:** typecheck; those three; the shop's whole flow on the phone, the end card on an upright tablet and the pages a match ends
on; `squads-reward-line.test.ts`. All green. No CI run yet: it starts with this PR.

**Looked at:** the eight key sizes, 440 x 786, 1886 x 959 and 1536 x 730, light and dark. Pictures: branch `stills/layout-fixes-13`
(`layout-fixes-13.png` is the before and after).

**Lane:** targeted (a small hook in `Squads.tsx`; the rest is CSS).
