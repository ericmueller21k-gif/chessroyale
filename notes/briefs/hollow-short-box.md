# Hollow's "Find my…" box covers no words (finding 96, Dec 23)

Branch `claude/hollow-short-box` from main (237417693 or newer). Read `rules-common.md`, `docs/areas/bosses.md` (Hollow), Hollow's part of `docs/rules/eric.md`, `.claude/LESSONS.md`, finding 96 in `layout/AUDIT.md`
on `claude/layout-audit`; run `node scripts/impact.mjs` on the files you plan to change.

**What's wrong (live, since #1698 moved the box off the board):** during Lights Out his speech box (`.pm-line.lo-line`, `components/LightsOut.tsx`) stands on the board's top edge and grows upward. With two or
three pieces it covers "Hollow" and "LVL 27" in his own bar at every size, and "BOSS · move 2" on phones and the upright tablet, for 4 to 6 s a round.

**The rule:** a speech box never covers words, numbers or buttons, nor the squares you tap. Smaller text beats a bigger box, but the pixel font never goes under 8 px.

**My preference, the simplest one:** the whole list already stands in the row under the board (`lightsStatus`'s prompt; Eric, Oct 10: the round's prompt whole, on screen, for the whole round). So his box needs only
one short line in his voice, the same length each round, and the row keeps the list. First check that the row shows the whole list (not only the compact form) at every key size, solo, raid, tower and online; where it
doesn't, that comes first. If a short line still covers his name on some size, put the box where his other lines go. If you find something simpler with nothing lost, take it and say why.
The short line goes through `docs/rules/writing.md` and every language file the box uses. Remove the fit steps (`fit1` to `fit5`) nothing uses any more.

**Watch out:** the Boss Battle tutorial (#1704, claude/tutorial-boss, about to merge) plays Lights Out and lights these places; its narrator keeps off names given in a step's `clear`. Merge it in or main once it's
there, and run its spec. `e2e/hollow.spec.ts:375` and `:539` read `.lo-line`: if a check has to change, list it old → new; a check that guards a rule in eric.md needs my word first.

**Look at:** solo, a raid, the tower with Hollow alone and with a second boss, all eight key sizes and 1536 x 730, light and dark, all three rounds. One sheet, before and after, on `stills/hollow-short-box`.

Lane: targeted. One new check in `hollow.spec.ts` (in every round the box touches no word of the bar, the top line or the dock, at each key size; it fails on main), a note of at most 120 words in `docs/decisions/`,
`notes/pr-body-hollow-short-box.md` on claude/director-notes (at most 25 lines, first line `# <title>`). Hand back to the director (session_01JuCWRvS8s1R844zXALBNfq): the sha, the title, the sheet, what you left
out. Don't open the PR.
