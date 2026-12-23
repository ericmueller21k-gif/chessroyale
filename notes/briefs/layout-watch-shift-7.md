# Layout watch, shift 7 (Dec 23, from about 08:30Z)

Read `notes/briefs/layout-watch.md` first: it holds as written. Your memory is `layout/AUDIT.md` on `claude/layout-audit` (no game code there: one worktree for it, one for the game).
Shifts 1 to 6 left their scripts and known-good pictures there: reuse them. You find, you don't fix.

**New things come first, a verdict the moment you have it ("MERGE" or the list), by branch and sha, in this order:**
1. **The Welcome Chest and its locker walk**, #1705, `ebffe1cfbea53640f436d59598fe3380d7c10f3b` (`claude/tutorial-chest`). Not started. Tool: `watch-tutorial` in layout/tools with TUT_PART=chest, then
   TUT_SLOW=1 (README there). Admins open it as the PR's text says. The Crates tab's row, the chest's page (locked, ready, opened), its opening and cards, the walk's steps through the locker (box, light, Skip), the Tutorials list in Settings and home's
   card, "Not tradeable" and the locker's filter; all nine sizes, light and dark, one run at real speed on a phone and a tablet.
2. **The Boss Battle tutorial's Lights Out steps**, `smashed` to `three`, from the new sha I send (#1704, main merged in): Hollow whole, his box clear of the Skip bar, the meter inside the window, the
   narrator's box at `two` no longer over Hollow's words on the small phone and the upright tablet.
3. **Layout fixes 9**, #1689, from the new sha: the boss's bar at 1023 x 710 (name and "Move 100"), finding 94 ("Bulb out · 9 left" at 360 x 640 with a bar at the top) if it's in.
4. **Finding 95's fix** (`claude/crowd-top-names`): names on the board's top row stay inside the board in 50 v 50.
5. **The Battle Tower tutorial** once it has main and the boss part in: a short look that nothing moved, and "Moo & Moon" whole in the open card on the small phone (#1693's fix, on main, not yet in the branch). Then **claude/tutorial-kit-2**: your side's light no longer off the window, the automatic
   start on home and in the tower.

**Your round between them:** the screens changed today on main (#1693, #1698, #1697, #1694) against their known-good pictures by numbers; retake the ones that changed on purpose. Then AUDIT.md, "What's next".

Before listing a finding: seen twice, on current main, not in AUDIT.md and not in `notes/STATUS.md`. Smaller text beats a bigger box (never under 11 px, the pixel font never under 8). Figures may overlap
the board or a menu; they may not cover words, buttons or numbers, or be cut by the page's edge. Look at every picture yourself, not only the numbers.
Push after each area. Report new findings only, worst first, at most ten lines. When your history gets long (about 5 hours), finish the page, push, and tell me it's time for shift 8.
Read `git show origin/claude/director-notes:notes/briefs/rules-common.md` before you start.
