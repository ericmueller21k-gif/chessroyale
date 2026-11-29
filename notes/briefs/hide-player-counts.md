# Hide every player count on the site while the player base grows (Eric, Nov 29). Opus, high. Light/targeted lane. About 1 hour.

high: screens with logic (what each count is) and one setting; a count missed is visible to everyone.

Eric, Nov 29, on the ladder's "SEASON 1 · 200 ranked players": "we want to scrub anywhere on the site right now that shows like number
of players like that while we're building a player base." Same as the home line on Nov 28 ("don't delete the code just hide it":
`LIVE_LINE.showOnline`).

Read CLAUDE.md, `.claude/LESSONS.md`, `notes/briefs/rules-common.md`, `docs/areas/hub.md`, `docs/areas/ranked.md`. Branch
`claude/hide-player-counts` from origin/main.
1. **Find every place a player sees how many players there are** (grep the app's text and the screens): the ladder's "N ranked players",
   "of N" after a rank or place, totals on profiles, the home/side panel, the queue's "in queue", online counts anywhere (friends'
   ONLINE · N is your friends: keep it), the town's head count if any, the FAQ or help text with numbers of players, the server's pages.
   Keep what a match needs to work: a lobby's seats filling ("33 / 100", bots included), a match's teams. List every place and what
   you did in the decision note.
2. **Hide, don't delete:** one setting `PLAYER_COUNTS: { show: false }` in `packages/core/src/settings.ts` (next to `LIVE_LINE`),
   read everywhere a count shows; `true` brings them all back. Nothing hidden, nothing shifts: where a count leaves a line, the line
   reads naturally without it (e.g. "SEASON 1"), no empty gap. The server keeps sending the numbers.
3. One focused check in the touched specs' existing tests (the ladder's header without a count; no "ranked players" / "online"
   totals on home), no new spec. One still (the ladder's header, phone) for the director. Run the touched specs locally.
Decision note (about five lines), the area pages. Commit AND push `.pr-body.md` (at most 30 lines) and `.done` (`git add -f`), check
`git ls-remote`, stop. No PRs, no comments. Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
