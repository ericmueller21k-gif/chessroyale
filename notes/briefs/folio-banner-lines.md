# Job I: every power banner in the approved look; Folio's lines said once, and more of them (Dec 5)

Model Opus, effort high (boss lane: banner art and wiring, lines, timing across screens). Branch `claude/folio-banner-lines` from main.
Read CLAUDE.md, `.claude/LESSONS.md`, `docs/rules/eric.md`, `docs/rules/writing.md`, `docs/areas/bosses.md`, `docs/areas/town-square.md` first.

## Eric's words (Dec 5, on his iPhone; still: `notes/assets/eric-dec5/folio-revision-banner.jpg` on claude/director-notes)

> This looks like the second version of the banner message that I said was shit that got changed without my permission, and then
> we were supposed to revert it back to what it used to be, but it looks like this boss got leaked through, so now we got to check
> every boss, because I'm pretty sure that this looks... I am sure that this is not the right text that we are using for the other
> bosses, so maybe there's more now that look like this. Also, he says the same line like 4 times about like every game is a draft,
> right one, like when he's outside the town, when he goes into the building, and then right when the game starts. Like, he should
> only say that once. He needs more lines, or like

(The message ends there.) The still is Folio's REVISION banner: "Folio" in the pixel face, REVISION in heavy italic with a ghost
copy behind it, BOTH MOVES CROSSED OUT under it, on Folio's blue lined band.

## Part 1: the banners

History: Nov 28 (`docs/decisions/2026-11-28-banner-consistent.md`) moved every power banner to one face (Archivo); Eric rejected
it; Nov 29 (`2026-11-29-banner-old-look.md`) put the old faces, colors and capitals back and kept Nov 28's fit. Eric says Folio's
banner still reads like the rejected version and other bosses' banners differ from it.

1. Find out what is actually different. Render every power banner of every boss (PowerParts.tsx `PowerBanner`, the tones in
   styles.css `.fight-banner.power-cut.*`) at a phone's board and a computer's board, beside the God King's and a boss that Eric
   has seen and liked since Nov 29 (look in git log / `docs/decisions/` for the stills he approved on Nov 29). Compare the name, the
   title, the line: face, size, color, outline, shadow (the ghost copy of REVISION in his still), letter case, spacing. Check
   whether any boss's banner (Folio's REVISION, DRAFT, CREASE..., and every other boss) is built on a Nov 28 piece, a per-boss
   override, or its own banner component instead of the shared one.
2. Fix the cause so every power banner uses the same text styles (the Nov 29 look); per-boss band colors/patterns stay, they're
   the boss's theme. If a boss has its own banner code path, move it onto the shared one rather than copying styles.
3. If the ghost REVISION is the 5px shadow of the shared title (so every boss has it), say so with a side-by-side and don't change
   the shared look without asking: the director brings that to Eric.
4. One sheet for Eric: every boss's banners, phone and computer, labeled (`notes/assets/banners-dec5/`). Every key size check per
   CLAUDE.md for the screens you change.

## Part 2: lines said once, and more of them

1. Trace where a boss's `entrance` line (and SELECT_LINES in boss-select.ts, and any town/building greeting) is said: the town
   outside, entering the building, the select screen, the game's start. Folio has one entrance line (`folio-lines.ts`), so every
   one of those says "Every game's a draft. Write one?". Fix the cause: one visit (town → building → game) says a given line at
   most once, for every boss, and each place that speaks picks a line not yet said this visit. Write the rule in
   `docs/areas/bosses.md` and add one focused check to an existing test.
2. Write more lines for Folio in its voice (the header of folio-lines.ts: a paper crane, calm, honest, a little unsettling, "it",
   never "he"): at least 4 entrance lines and 2-3 per other beat that has one, plus town/select lines if those are separate
   pools. Follow `docs/rules/writing.md` (whole plain sentences, no slogans).
3. List every boss whose pool for a beat that can repeat in one game or one visit has a single line (count them: e.g. birdie and
   chandy entrance have 2, recluse 0). Add lines where a single line would repeat; record which you added in the decision note.

## Done

Lane: boss lane (targeted, plus the boss kit). Decision note in `docs/decisions/2026-12-05-banners-and-lines-once.md` (short).
Push work in progress at each real step. Finish with: the PR body in `notes/pr-body-folio-banner-lines.md` on claude/director-notes
(what changed, player-visible changes, checks changed old → new), the sheet, and the new lines listed so the director can show
Eric. Don't open the PR.
