# Mode ranks PR 5: the screens, MOCKUP FIRST (Eric, Dec 3: "why isn't 50v50 and squad rank built yet?")

Effort high (screens, design judgment). This step makes mockups only: no app code. The design: docs/ideas/mode-ranks.md (row 5:
"the podium's and Squads' rank line, the profile card's entries, home's line, the ladder's mode pick, the FAQ"); how it works today:
docs/areas/ranked.md, "Mode ranks" (recorded on test servers, off for players: MODE_RANKS_LIVE). Read CLAUDE.md, docs/rules/eric.md
(nothing hidden, nothing shifts; phones portrait), docs/rules/writing.md, .claude/LESSONS.md, docs/areas/hub.md and ranked.md.

Make stills of each place a mode rank shows, using the real screens where they exist (the 1 v 1 ladder, the profile card, the 50 v 50
podium, Squads' results, home): the 50 v 50 and Squads rank on the results (rank, RP change, placement N/5), the profile card's three
ranks, home's line, the ladder's mode tabs filled, and the Handbook's lines. Reuse the 1 v 1 rank's components and emblems; one option
per screen unless two are close (then two, labeled A and B). The five sizes (360 x 740, 390 x 844, 430 x 932, 1366 x 768, 2048 x 1152),
at most 12 stills in all; light and dark where it differs. The fastest honest way: a throwaway Playwright page over the real components
with made-up data, or `?mode=` on a test build; say which.

Push the stills and a one-page `notes/mockups/mode-ranks-pr5/README.md` (what each still shows, each choice made, open questions for
Eric) to claude/director-notes. Report in 5 lines. Commits end only with a `Claude-Session:` line (no Co-Authored-By).
