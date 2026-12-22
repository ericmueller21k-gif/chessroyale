# Brief: the small window (900 x 700) and the tower's header on phones (Dec 22)

From the layout watch (branch claude/layout-audit, layout/AUDIT.md: read its lines on these first) and the champions' sheets. All four are on main today.

1. **Nobody can start a Battle Tower climb at 900 x 700.** The town chat's box lies over the clerk: clicking him does nothing, and for a guest a click on his desk sign lands on the chat's
   sign-up button. After: the clerk, his sign and his bubble can be seen and tapped at every size, with the chat box in its own place.
2. **A raid or a tower party at 900 x 700:** the chat box is cut by the page's right edge (its Send button too; in a tower party it's a thin strip).
3. **The same screen:** the crowd's list lies over the champion's bubble and hides half his words (the God King's too).
   2 and 3 look like one cause: how the side panels are placed between 768 and 1023 px. Find the one fix.
4. **Battle Tower with a party, 360 and 390 px:** the hearts lie over "Floor 1" in the header. After: both whole, apart, on the same row. Smaller text before a bigger box.

**Pictures:** stills/champion-baboon (stills/sheet-tower-party.png, sheet-online-raid.png), stills/storm-wizard-2 (stills/sizes/sheet-raid.png).

**Rules:** containers keep their size and place at every other size (compare before and after at all 8 key sizes, plus 1536 x 730, 1280 x 720 and 800 x 700); nothing hidden behind a tap; figures
keep their size against each other. A figure over the board or a menu is fine (Eric, Nov 4). Check signed in, with the friends and chat panel showing, and as a guest.
Each fix gets one number check that fails without it, in an existing spec. Lane: light if it's only CSS, targeted otherwise. Read docs/areas/hub.md, screen-containers.md, tower's page,
docs/rules/eric.md and .claude/LESSONS.md first.

**Stay out of** Crowd.tsx's dock lines, TowerBar.tsx's figures and bubbles (#1618, branch claude/boss-banter) and the files of claude/play-fixes-layout; if a fix needs one of them, tell the director.
PR body: notes/pr-body-small-window.md. Stills: branch stills/small-window, before and after.
