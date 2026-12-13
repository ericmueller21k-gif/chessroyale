# Small changes, part A: the end screen and the sideways tablet. Opus, high (screens with logic, animation timing). Targeted lane (the director decides per PR).

Eric said GO on the week's list (Dec 13). The list, with each item's exact words, screenshots described, leads and the files:
`notes/small-changes-week-2026-12-11.md` on `claude/director-notes`. Read the whole item for each one you build, and the "Eric, Dec 13
(late)" section at its end. The list is split in two parts so two helpers can build at once; this part's items:
- "Cut-off containers on the end screen" (all three parts)
- "End screen: RP and XP share one spot", built with mockup B for the bars (notes/mockups/end-screen-bars.html, option B; still: end-screen-bars-light.png)
- "Eric, Dec 13 (late)" picks: Play again black text in light mode; the rank bar filled with the rank's own color
- "1 v 1 end screen: the chat opens from a button"
- "The end screen's Home button a little darker"
- "Download a game's moves as PGN"
- "Sideways tablet = the laptop's screen exactly, with bars above and below" (and the 900 x 700 column floor)
- "The Ranks pop-up folds by rank"

Branch `claude/small-changes-a` from main; push at each real step. Write the PR body to
`notes/pr-body-small-changes-a.md` on `claude/director-notes` (what changed per item, player-visible changes, every changed
or removed check old -> new, which docs/rules/eric.md guards it touches). Each call you make: a ~5-line file in docs/decisions/. Area pages
updated in the same PR.
- Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md and .claude/LESSONS.md first. `node scripts/impact.mjs <files>` before
  starting, `--diff` before pushing.
- Every screen change: `node scripts/key-sizes.mjs` sheets, light and dark where colors change; check every cell by eye: nothing cut off,
  nothing overlapping, nothing shifting between states. Push sheets to branch `stills/small-changes-a`.
- Editing an eric.md guard test needs Eric's OK: don't; if an item seems to need it, build the rest and report it.
- Tests: typecheck, the unit tests of the packages you touched, the touched areas' e2e specs locally (Chromium at /opt/pw-browsers/chromium;
  a temp Playwright config can set launchOptions.executablePath). No sims, no fuzz runs.
- Report by send_message to the director (session_01JuCWRsjucXVmvWfxQAC7Dn): head sha, items done, anything left and why.
Rules: commit messages end with only the Claude-Session line; never force-push or rebase a pushed branch; never print env vars or secrets.
