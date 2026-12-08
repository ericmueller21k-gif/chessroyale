# Battle Tower beside the board, round 2: what #1329 missed (Opus, effort high: shared layout and figure placement)

New branch `claude/tower-side-r2` from main. Read notes/briefs/tower-side-panel.md (Eric's Dec 7 asks) and
docs/decisions/2026-12-08-tower-side-panel.md (what #1329 did). Two of Eric's Dec 7 asks were NOT done, and he had to ask again.
**Eric, Dec 8 (floor 1, his computer; stills notes/assets/tower-side/eric-dec8-a.png, -b.png on claude/director-notes):**
"I'm just repeating myself... go back in my notes first, because I feel like I'm crazy asking these things again."
1. **Layering.** "The move list should be behind the pawn and the king. He raised the sword and it shows behind it." Your pawn and
   the God King (every beat: sword raise, strike, charges, bubble) draw OVER the Moves box. Drop #1329's call "the God King's tallest
   beat may cross the Moves box's foot" in favor of this.
2. **The Moves box fits the space it has.** "I do like how it's bigger to fit, but ... moving in accordance to how much space is
   available ... if we're in a group of 4 here, then it should get pushed up." It fills the free height at every size and gives way
   when a party's teammates (4 players) or anything else shares the column; never under or over another part. Sheet: solo and party of 4.
3. **No box around the God King** (asked Dec 7, missed): "when I click him, it still has this soft rectangle around him ... it just looks
   sloppy" (eric-dec8-b: the rounded gold box when his menu opens). Find what draws it (focus ring, a selected style, the menu's
   anchor) and remove it: no box, no ring. Keyboard focus may show only as the menu itself.
4. **The God King is cut off on the right** (asked Dec 7; #1329 said fixed; still cut in both stills). "Is that something that Chrome
   blocks us from using, or what? ... why aren't we making him fit there?" Find what's to his right and what clips him (an ancestor's
   `overflow`, the column's width, his box narrower than his drawing, his cape or sword past his box). Nothing in Chrome stops us:
   say exactly what clipped him in the decision note, and why #1329's check didn't see it. Fix it so his whole drawing shows, using
   the space there, in every beat (idle, sword raised, menu open). Reproduce at Eric's windows first (1360x948 and 1440x900 at DPR 2),
   then all KEY_SIZES. Add one e2e check that FAILS before the fix: his drawn pixels' box (canvas alpha, as boss-side.spec's head check)
   sits inside the window and inside every clipping ancestor, menu open and sword up.
5. **The Play move / Strike menu about twice as big** ("this move thing should be like bigger ... like twice as big"): box, title and
   line text about 2x, whole on screen at every size, his figure and the menu never covering each other. (Director's read: Eric means
   this menu; the Moves box is already about twice as tall.)
Rules: docs/rules/eric.md (nothing hidden or shifting; every key size; figures keep their size against each other), .claude/LESSONS.md.
Key-size sheets: menu open with sword up, solo and party of 4, for the tower and for one boss alone. Look at every cell.
`node scripts/impact.mjs` first and `--diff` before the last push. Decision note under 250 words. Area pages. Lesson: "a fix is
checked against the screenshot it answers" if that's why it slipped. PR body (40 lines max, checks old -> new) in notes/pr-body.md.
Push, send_message session_01JuCWRuPpvjpkJLcU3sM3cR, stop. Lane: targeted. Commits end with only `Claude-Session: <URL>`.
