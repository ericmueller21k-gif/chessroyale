## First hour, PR 1: what's wrong today

Five small fixes from the first-hour review (`review/fable-first-hour`), per the brief `notes/briefs/first-hour-fixes.md`. Targeted lane.
The calls are in `docs/decisions/2026-12-03-first-hour-fixes.md`; `docs/areas/hub.md`, `crowd.md` and `events.md` follow them.

**What a player sees change**
1. **The landing's FAQ says what's true.** A guest plays bots, the first 3 bosses and one 50 v 50 a day. Coins are earned and can be
   bought ("you'll also be able to buy them" while `PAYMENTS.live` is off). We send account and fair-play emails, and anything else only
   if its box was ticked at sign-up.
2. **The walkthrough's OK and Skip close it for good.** The last slide keeps Eric's OK and "Don't show me this again" (Nov 7), with the
   box now ticked from the start; Skip saves too. Settings' "Show the walkthrough again" brings it back. Nothing on the slide moves.
3. **Home's pop-ups wait for a first finished game, then one a visit** (`packages/app/src/first-games.ts`). The Welcome Crate's notice,
   Daily Quests and the Weekly Cup don't open by themselves before the player has finished a game (this device's count or the account's
   `locker.welcome.games`). After that, the first to open takes the home visit and the others stay due. Taps always open theirs. The
   Weekly Cup's pop-up opens by itself only for an account that can enter (the list's `refusal` is null), and its button reads "Enter".
4. **In a player's first 3 games with no other people, the bots vote Strong and Normal** (`FIRST_HOUR.steadyBotGames`), so the first
   games are ordinary chess. This covers the Bots game (solo) and an online Solo queue the bots filled: the app says `firstGames` in its
   hello (optional), and a lobby steers its bots only when every person in it said so. The clock vote is unchanged.
5. **The live line shows its count only from 50 games today** (`LIVE_LINE.minGames`); below it, "● You can start a game any time" in
   the same box.

**Lane:** targeted, but `packages/server/src/lobby.ts`, `lobby-do.ts` and the protocol's hello are a shared foundation in
`e2e/areas.json`, so CI runs the whole e2e suite on this PR. The protocol change is one optional field in `hello`.

**Checks changed (old → new).** None guards a rule in `docs/rules/eric.md`.
- `e2e/walkthrough.spec.ts`: "unticked, OK closes it for now" → "the box starts ticked, so OK closes it for good (Dec 3); unticked, OK
  closes it for now" (it unticks first). "Skip on an earlier slide closes it for now: it shows again next visit" → "Skip … closes it for
  good: it doesn't show again next visit". `packages/app/test/tutorial.test.ts`: one test's name.
- `e2e/events.spec.ts`: "the pop-up opens by itself … and Sign up opens the event's page" → "… only if it can enter (Dec 3), and Enter
  opens the event's page" (a refused account gets no pop-up; the same answer with no refusal does).
- `e2e/front-door.spec.ts`: the live line's words accept the floor's line; new: a faked 3 and 1,234 games, the line's words and its
  box equal to 1 px. The computer column's line the same.
- `e2e/helpers.ts`: every context starts past the first games (`hunchess.gamesFinished` = 99); a test of a new player sets
  `test.use({ newPlayer: true })`.
- Added: `e2e/landing.spec.ts` (the FAQ's words), `e2e/quests.spec.ts` ("a new player's first visits": no pop-up before a first game,
  one after), `packages/app/test/events.test.ts` (a refusal holds the pop-up), `packages/core/test/votes.test.ts` (steered bot votes),
  `packages/server/test/crowd-midgame.test.ts` ("a new player's first games online").

**Proof:** `npm run typecheck`; the app's unit tests (233 files, 3,345 tests); core's votes, server's crowd-midgame and the app's events
and tutorial tests; e2e locally, both projects: `landing`, `walkthrough`, `quests`, `events`, `front-door` (63 passed; one desktop
Settings check saw an "EMAIL" section once and passed on its re-run).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtzG6pHPCn56K6FfKu
