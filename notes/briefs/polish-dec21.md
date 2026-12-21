# Brief: polish batch (Dec 21, Eric's queue job 4)

Fresh helper. Opus, effort high (small screen fixes, one renderer cache, reduced-motion paths; no stored data). New branch
`claude/polish-dec21` from main. Targeted lane. Read `notes/briefs/rules-common.md` (every rule there holds), `CLAUDE.md`,
`.claude/LESSONS.md`, and the area pages `node scripts/impact.mjs <files>` names before you change anything.

## Do
1. **Town, statue quote (F4.3).** `packages/app/src/town/close3d.ts:283-300`: `layout()` caches only a size that fits, so every
   too-big size is re-wrapped each frame (about 2 ms a frame at 4x CPU, with garbage). Add one slot in `Close3D`,
   `{ i, fw, fh, lay }` (lay may be null): return it when `i`, `fw`, `fh` match; else compute and store. Empty it in `clear()`.
   Details: `notes/review-town-swarm.md` on claude/director-notes. `town.spec.ts`'s statue tests cover it; add one unit check if
   there's an existing close3d test file, else none.
2. **Town, name tags (F6.9).** `Town.tsx:~4212`: on the 3D path `others()` calls `r.askTags(came)` for the old renderer's hidden
   canvas. Make it `if (!dressLater && !eng) r.askTags(came)` (check the real names) and keep `pumpSoon()`. Do NOT remove the
   `r.svc.pump` slice: the old service still makes the chips' faces and your dressed pawn (`Town.tsx:~1989-1993`). If `askAhead`
   at load does the same for the 3D path, guard it the same way only if it's equally clear.
3. **Santa's missing-piece moment (from #1576's review).** Santa's mark pulse and step-back ignore reduced motion: honor it the
   way his other animations do. `santa.ts:~96`: move `landRefused` above the loop (same result, computed once).
4. **The token maze's end card and header (older maze, `/dungeon-tokens` screens).** (a) The end card leaves a sliver of the
   minimap showing at its right edge: the card covers it fully. (b) At 320×640 the header buttons wrap: they stay on one line.
   (c) The heart in the token bar is clipped on the right at 320×640: it shows whole. Fix the cause (sizes, not hiding). Check every
   key size (`node scripts/key-sizes.mjs <out.png> <path>` or `--scene <id>`): the sheet goes in the PR, nothing else changes size
   or place (docs/rules/eric.md, "Nothing hidden, nothing shifts").
5. **Boards nit 3 (from #1569's review).** The free boards need an account loaded before the locker shows them: they show for a
   signed-in player as soon as the locker opens (no flash of "missing"). Guests: unchanged (feedback: guests get nothing stored).
6. **Boards nit 4: look only.** "An equipped 'board' row is kept after a trade." Find whether it's real and what the fix is. If the
   fix touches trades or stored data, DON'T do it here: write it up (what happens, the fix, the files) in your report; it goes to a
   full-lane job. If it's purely a display read on the client, fix it here with a test.

## Prove
Typecheck; the unit tests of the packages you touched; the touched specs' 1-3 tests locally; push and let CI run the areas.
Key-size sheet for item 4 (and item 5 if the locker moves). `node scripts/impact.mjs --diff` before your last push.

## Deliver
Push `claude/polish-dec21`. Write the PR title and body to `notes/pr-body-polish-dec21.md` on claude/director-notes (what
changed, player-visible changes, changed checks old → new, lane: targeted; one decision note only if you made a call, under 120
words). Stills on `stills/polish-dec21`. Wait for your CI to finish green (rules-common). Report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: what you fixed, nit 4's finding, the CI result. About an hour.
