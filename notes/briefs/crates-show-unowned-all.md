# Crates: "Show unowned" hides every crate you don't hold (Opus, medium; light lane)

**Eric, Dec 2** (screenshot of the Crates tab with the box unticked): "Why does it show these crates even though I don't have show
unowned [checked]? ... it shouldn't be showing all these grayed out crates, right?" Today (`packages/app/src/screens/Crates.tsx`, More
crates) the box covers only the boss crates (his Nov 24 exception to "nothing hidden"); the series crates you don't hold (Beta, Winter),
the Mythic Crate, the Coin Boost Crate with none and the Boss crate choice with none are always listed greyed. Eric is now naming the
exception for all of them: unticked, More crates lists only what you hold or can earn into (keep Welcome Crates still being earned,
since they fill as you play); ticked, it lists every crate as today. When nothing is left under More crates, one line says so and
points to the box (reuse `NO_BOSS_CRATES_LINE`'s style, words per `docs/rules/writing.md`, e.g. "Check Show unowned to see every
crate."). The box's state is remembered as now. Record Eric's words in a short decision note, update `docs/rules/eric.md`'s exceptions
list if it keeps one, and the area page (`docs/areas/shop.md`). One focused check in the existing crates spec (unticked: no unowned
series, Mythic, boost or pick rows; ticked: all of them), phone and computer. Change any existing check that asserted the always-listed
rows, listing it old → new in the PR body. One still per platform (unticked), on `stills/crates-show-unowned`.
Branch `claude/crates-show-unowned` from origin/main. Typecheck. PR body to `notes/pr-body.md`. Don't open PRs or wait on CI. Commits end
with only `Claude-Session: <your session URL>`. American English. Report in 3 lines.
