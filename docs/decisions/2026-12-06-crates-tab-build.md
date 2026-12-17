# The Crates tab redesign, built (Dec 6, 2026)

Eric, Dec 6, on the mockups (`docs/ideas/crates-tab-redesign.md`, branch `claude/crates-tab-mockup`): "take C, change the background to
that cool kind of purple background that B uses, because the problem with B is that it has this white container behind the blue
containers ... use B's top part where it shows like the XP boost and the number of keys ... put that on C. Lastly, center boss tokens
text, center the ready to open, center the container that has like the keys and the boosts in it as well ... that red exclamation ...
should be moved to the top little circular style oval container that has your coins. Put it all the way over to the right ... for the
crates at the bottom ... bring both of those a little closer together in the center ... maybe even you could just build both" (purple
and the blue we used before).

**What changed:** C's layout on B's purple, with no white cards; B's scoreboard (keys, coin boost, bonus level-ups) at the top, centered;
"Ready to open" and "Boss tokens" centered; token counts as red badges on a wooden plank; the gambling "!" inside the coins pill at its
right end; "More crates" and "Show unowned" spaced evenly in from the sides; the lines the mockup removed are gone. Two backgrounds:
`CRATES_TAB.background` in settings.ts ("purple") and `?cratesbg=blue|purple` in the address.

**Calls made:**
- C's shelf is kept as the wooden plank only. Its cream panel would be a light container behind a section, which Eric's note rules out.
- The "!" keeps its meaning, tap target and message. It moves only on the Crates tab (a portal into the shop's head). A crate's own page
  keeps its ring in its corner, since Eric spoke about the tab.
- The background covers the tab's list only. A crate's page keeps the crate room as before.
- The head (back button, coins, the three tabs) keeps its font, because it is shared by all three tabs and a font change would move it
  when you switch tabs. The tab's own content uses Archivo and the pixel headings.
- On blue, the head, the tabs and the computer's friends and chat column take dark mode's colors in light mode too, as the crate room
  does, so the text stays readable. The coins pill and the side menu keep theirs.
- "Check Show unowned to see the crates you don't have." is removed, as the mockup Eric picked listed. That edits a check in the guard test
  of his "Show unowned" exception (`e2e/shop.spec.ts`); his pick of that mockup is the OK, and eric.md says so.
- The coin boost cell shows its minutes ("120 min") while on, or "Off" greyed. The bonus cell shows the level-ups left, greyed at 0.

**Eric's Dec 6 follow-up:** "we don't need the extra line ... I don't even know what's this big orange bar that's underneath the tokens
... move show unowned to the top right next to ready to open, and ... have the end of show unowned sit flush with the right side of the
containers for the crates". The wooden plank under the tokens is gone (the red badges stay), "Show unowned" sits in Ready to open's row at
the right, its right edge on the crate rows', and the More crates heading and its row are gone.

**Calls made (follow-up):** "Ready to open" stays centered in a three-column row and moves left only where the box needs more than its
half. The Welcome Crates still to earn stay under the tokens whether or not the box is ticked, since they were never behind it. The list
under the tokens keeps its "More crates" label for screen readers and takes no room when empty, so the page keeps one gap there.
