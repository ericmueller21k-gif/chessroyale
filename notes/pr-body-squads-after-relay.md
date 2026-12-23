On phones and upright tablets in Squads, the card and the bracket shown after a round were drawn over the board. "Queue again" and "Home" couldn't be tapped (layout audit, finding 83).

**Cause:** the panel under the board had no height of its own. In Relay the board's area shrank to make room for it. In Pairs and the final it ran off the bottom of a screen that doesn't scroll. In a 900 × 700 window it made the page taller than the window, so your next match in the bracket was cut off.

**What players see, on phones, upright tablets and windows 900 to 1099 px wide:**
- The panel has its own room (under the clocks on a phone, beside the board in a window) and scrolls inside itself. The board and the clocks keep their place and size.
- After a round the card comes first, with both buttons in sight, then the bracket, then the turn order (Relay) or the rules line (Pairs, the final).
- The card is shorter: 44 px buttons and a 14 px title.
- On phones and upright tablets the panel scrolls once to your squad's newest match in the bracket. Where that and the buttons don't both fit, the buttons stay in sight. On the smaller sizes this scrolls past the "Through!" message, which has no buttons.
- No text changed. Wider windows and a tablet on its side keep their layout.

**Code:** the turn order is now always in the panel, as it was on a computer. `Bracket` has a new `follow` prop for the scroll. The rest is CSS.

**Side effect:** in a window under 520 px tall, or 900 px or wider and under 600 px tall, a Relay page now scrolls as Pairs already did.

**Checks:** new in `e2e/squads-three-boards.spec.ts`, "after a round on a phone" and "after a round in a small window" (relay, pairs, final), at seven phone and tablet sizes and three windows. The phone ones fail on main. The window ones fail without the window part of this fix. The phone ones also check the scroll: it happens once, never moves the page and never undoes a player's own scroll. It sets the end of the match in the page, so no real match was played to its end. No existing check changed or removed.

**Left out:** at 320 px wide, a long partner name wraps "Pick with …" above the board and moves the board 8 px. It was there before and has another cause.

**Lane:** targeted. Specs: Squads, plus the ones the shared stylesheet brings in.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrWqHQHPpgGuc8Qjfq
