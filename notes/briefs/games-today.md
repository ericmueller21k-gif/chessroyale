# The home line: "N games played today" (Eric, Nov 28). Opus, high. Targeted lane. About 1.5 hours.

high: a new number on the front door from stored data, on the hottest endpoint (`/api/live`, polled every few seconds by everyone).

Eric, Nov 28, on the home line "● 34 online · 0 matches running · 0 in queue": "let's change this now to say something like 'x games
played today' but let's just fudge it a bit to be the last 24 hours so it's a bit bigger and include all recorded matches, solos, each
battle tower, forfeits even, everything, we can dial this down later if we grow a player base."

Read CLAUDE.md, `.claude/LESSONS.md`, `notes/briefs/rules-common.md`, `docs/areas/hub.md` (the front door) and `docs/areas/accounts.md`
(stored data). The line: `packages/app/src/components/FrontDoor.tsx:181` and `FrontMenu.tsx:167`; the data: `GET /api/live`
(`packages/server/src/api.ts:255`, `packages/app/src/live.ts`). Branch `claude/games-today` from origin/main.
1. **The line becomes "● 34 online · 1,234 games played today"** (phone and computer, FrontDoor and FrontMenu; their aria labels too).
   "matches running" and "in queue" go from this line (they stay wherever else they're used, e.g. the queue screen). Thousands with a
   comma. One game: "1 game played today". Nothing hidden, nothing shifts: the line keeps its height before the number arrives.
2. **The number:** every match recorded on the server in the last 24 hours (a rolling window, not since midnight): solo boss battles,
   each Battle Tower floor, 1 v 1 (ranked and not), 50 v 50, Squads, town tables, friends' games, bot games, forfeits, resigns,
   aborted ones that were recorded: find every D1 table or log where a finished (or forfeited) match leaves a row, and count them all.
   Say in the decision note which tables and what isn't recorded anywhere (so can't be counted).
3. **Cheap on the hot path:** never a D1 count per `/api/live` call. Work it out at most every few minutes (the live hub's memory or a
   cached value with a timestamp, whichever already exists for the other numbers; simplest wins), and serve the cached number.
   Settings in `packages/core/src/settings.ts` (`GAMES_TODAY`: the window's hours 24, the refresh minutes) so Eric can dial it later.
4. Tests: a unit test for the count (each kind of match counted, older than the window not); the front door's existing e2e check of
   the line updated (one focused check, no new spec). One still for the director (phone home, top). Run the touched specs locally.
Decision note (about five lines), the area page. Commit AND push `.pr-body.md` (at most 30 lines: what changed, player-visible, changed
checks old → new) and `.done` (`git add -f`), check `git ls-remote`, stop. No PRs, no comments. Commits end ONLY with `Claude-Session:`
and your link (no Co-Authored-By, no model names). Never print a token or secret.
