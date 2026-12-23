# Squads: the card and the bracket after a round have their own room, never over the board

On phones and upright tablets in Squads, the card and the bracket shown after a round were drawn over the board. "Queue again" and "Home" couldn't be tapped (layout audit, finding 83).

**Cause:** the panel under the board had no height of its own. In Relay the board's area shrank to make room for it. In Pairs and the final it ran off the bottom of a screen that doesn't scroll. In a 900 × 700 window it made the page taller than the window, so your next match in the bracket was cut off.

**What players see, on phones, upright tablets and windows 900 to 1099 px wide:**
- The panel has its own room (under the clocks on a phone, beside the board in a window) and scrolls inside itself. The board and the clocks keep their place and size.
- After a round the card comes first, with both buttons in sight, then the bracket, then the turn order (Relay) or the rules line (Pairs, the final).
- On phones and upright tablets that card stays in sight at the panel's top, 50 px tall, with its words beside its 44 px buttons. The bracket scrolls under it: once, just enough to show your squad's newest match whole under the card.
- "Pick with …" above the board stays on one line, a long name giving way, so the board no longer moves 8 px at 320 px wide (finding 88).
- On the small phone the "SQUAD FINAL" card shows ordinary names of up to 16 letters whole, in 11 px text (finding 87). A place such as "5th–8th" never breaks across two lines, on computers too. No text changed.
- Wider windows and a tablet on its side keep their layout.

**Code:** the turn order is now always in the panel, as it was on a computer. `Bracket` has a new `follow` prop for the scroll. The rest is CSS.

**Side effect:** in a window under 520 px tall, or 900 px or wider and under 600 px tall, a Relay page now scrolls as Pairs already did.

**Checks:** new in `e2e/squads-three-boards.spec.ts`, "after a round on a phone" and "after a round in a small window" (relay, pairs, final), at seven phone and tablet sizes and three windows. The phone ones fail on main. The window ones fail without the window part of this fix. The phone ones also check that the card and your newest match are both whole in sight at every key size, that the card holds every squad's name, and that the scroll happens once and never moves the page. It sets the end of the match in the page, so no real match was played to its end. "Long names" checks 87 and 88 and fails on the code before them. No existing check changed or removed.

**Left out:** at 360 × 560 and 320 × 568 (not key sizes) a Relay's room is 89 px, too small for the card and a whole match, so the card stays and the match is cut.

**Lane:** targeted. Specs: Squads, plus the ones the shared stylesheet brings in.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrWqHQHPpgGuc8Qjfq
