# The bosses' art painted at import: make it lazy, and make the test see it (fix the cause)

Effort high (every boss's art loading; a slip shows a boss without a frame). Opus. Push WIP at each real step.

## Why
The match-chunk work (#1362, merged Dec 11) found about 16 files under packages/app/src/characters/ (Dash's figure, Folio, most of
characters/effects/*: Chub & Chirp, Ginger, Puddles, Smudgy, Grex, ...) that paint pixel art when the module is evaluated. That's
against the Nov 10 rule (docs/areas/bosses.md, "His art is made on first use"; docs/decisions/2026-11-10-lazy-boss-art.md): animations
in `lazyAnim`, parts through `lazyParts` (sprite.ts), timings never read at import. `test/lazy-boss-art.test.ts` guards it but counts only
lazyAnim builds, not parts or other canvases, so these slipped past. Today #1362 hides the cost by loading each file as its own task;
the art is still painted for every boss whenever the match's code loads, used or not. #1362's helper also found that one-file fixes can
just move the cost: making Dash's slam/fakeSmug/jkLaugh lazy moved 117 ms into dash-figure.ts, which shares his part cache.

## Job
1. Fix the test first (the cause of the slip): it must fail when importing a boss's art module paints anything (parts, canvases,
   ImageData, any pixel buffer), not only lazyAnim builds. Run it on main: it should name these files.
2. Make each named file paint on first use (lazyAnim, lazyParts, lazyAnimsTogether where frames share a cache), keeping every frame
   pixel-identical (compare before/after frames with the characters' tools: `npm run preview:characters`, or a hash per frame).
3. Load first, then show (Eric, RULES.md, Nov 27-28: "never lag on arrival ... a longer load is fine; lag after it shows is not"): a
   boss's art is painted before his battle shows, behind its loading step (where his figure is warmed today), never mid-battle. Check
   with a frames run (`npm run frames:boss`) on two bosses whose files change: no hitch at entrance.
4. Measure the match's code evaluating, before/after (the same trace kind as #1362's: phone, 4x CPU). Update `match-load.ts`'s FIGURES
   list if a figure no longer needs to be its own piece, and say so.

Before you start: run `node scripts/impact.mjs <the files you plan to change>` and read what it names (bosses.md, characters'
lessons). Before pushing, `node scripts/impact.mjs --diff`. In your report, say what it printed that you used, what it missed, and about
how long it saved or cost you.

Lane: boss lane (targeted + the boss kit). Branch: `git fetch origin main && git checkout -B claude/eager-art origin/main`. PR body at
most 40 lines, written to `notes/pr-body-eager-art.md` on claude/director-notes (never `.pr-body.md` or `.done` on your branch); then
report to the director, session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. A decision note of about five lines; bosses.md updated in
place. Stills/frames on a `stills/eager-art` branch. Read notes/briefs/rules-common.md (branch claude/director-notes) first. Locally run
only the tests you write or change plus the boss kit unit test. Commit messages end only with your Claude-Session line. American English.
