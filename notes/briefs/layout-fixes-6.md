# Brief: layout fixes 6, five small ones (Dec 22)

Branch `claude/layout-fixes-6`, from main f9f2531d3 or later. The findings, their pictures and likely causes are in `layout/AUDIT.md` on `claude/layout-audit`
(`git show origin/claude/layout-audit:layout/AUDIT.md`): the causes there are readings of the code, not proven. See each one yourself on main first, then fix its cause.

1. **61, Squads, Mercenary's list of squads** (Eric's laptop, desktop): "Round 2 · v Bisho…" is cut, with 30 empty px to the right of the clock.
2. **62, the Squads bracket** (tablet across, Eric's laptop): the last heading is cut, "Final · Team v…".
3. **49, 50 v 50 with chat off** (tablet across): "Turn on chat to read." is cut.
4. **50, the 1 v 1 in dark** (all sizes): the black player's pawn beside the name is black on an almost black page. White's is fine. Look at how the game already shows a black piece on a dark
   page elsewhere (the Moves list, the boards' own pieces' light line) and use that, not something new. Check the same little pawn on the 1 v 1's end page and queue.
5. **26, the raid's and the 50 v 50's count of who has picked** starts again from 0 when you come back in the same turn (a reload: "44/50 picked" → "0/50"). `progress.ts`: a turn that began
   in the past must count the bots' picks from then. A unit test holds it.
6. **Test only:** the Cyclone test in `e2e/stranger.spec.ts` has no excuse at all for a page that draws nothing for a while. Use what #1667 did for Soul Blade (`stepsDrawn`, the time read once the
   frame is drawn; docs/decisions/2026-12-22-steps-by-their-frame.md). Prove both ways: a stall over a step passes; a step hidden with no stall fails.

**Rules that decide it:** smaller text over a bigger box (Eric), normal text never under 11 px; nothing moves or changes its place; every key size and 1536 x 730, light and dark; a name's end may be
cut only where a 20-letter name can't fit at 11 px. No new words for players without asking me.
**Not yours, open in other branches:** BossDock, DockWords, KingAttack, Crowd.tsx, two-boards.css, boss bars (claude/layout-battle); App.tsx and dungeon-tokens/ (claude/dungeon-in-the-frame);
town/ (claude/pawn-true-size); the Hidden Boss's lines and the shop preview (claude/champion-words-preview). If a fix leads there, stop and tell me.

One check for each in an existing spec, seen failing on main first. Light lane: no sims, typecheck, the changed specs. PR body (at most 40 lines) to `notes/pr-body-layout-fixes-6.md`; a before/after
sheet to `notes/sheets/layout-fixes-6.png`. One push when all six are done, then the sha to me and to the layout watch (session_01JuCWRu7VBPuoGq9pCztUtj).
