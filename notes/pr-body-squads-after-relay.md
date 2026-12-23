On phones and upright tablets in Squads, the card and the bracket shown after a round were drawn over the board. "Queue again" and "Home" couldn't be tapped (layout audit, finding 83).

**Cause:** the panel under the board had no height of its own. In Relay the board's area shrank to make room for it. In Pairs and the final it ran off the bottom of a screen that doesn't scroll.

**What players see, on phones and upright tablets:**
- The panel has all the room under the clocks and scrolls inside itself. The board and the clocks keep their place and size.
- After a round the card comes first, with both buttons in sight, then the bracket, then the turn order (Relay) or the rules line (Pairs, the final).
- The card is shorter: 44 px buttons and a 14 px title.
- No text changed. Computers and a tablet on its side keep their layout.

**Code:** the turn order is now always in the panel, as it was on a computer. The rest is CSS.

**Side effect:** in a window under 520 px tall, or 900 px or wider and under 600 px tall, a Relay page now scrolls as Pairs already did.

**Checks:** new in `e2e/squads-three-boards.spec.ts`, "after a round on a phone (relay, pairs, final)", at seven phone and tablet sizes. All three fail on main and pass here. It sets the end of the match in the page, so no real match was played to its end. No existing check changed or removed.

**Lane:** targeted. Specs: Squads, plus the ones the shared stylesheet brings in.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrWqHQHPpgGuc8Qjfq
