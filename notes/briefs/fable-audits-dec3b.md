# Fable audits, round 2 (Dec 3 afternoon): ten more, one at a time

Eric, Dec 3 ~14:20: "Are there more fable audits we could queue? Blocks of code, or high level ideas, or trends, or remodeling any
design flows? ... we got a lot of usage to burn through in 12 hours I want to use it all on the boring stuff like this".

Same rules as round 1 (fable-audits-dec3.md): Fable, effort high, read-only, ONE at a time (start the next when the last reports; round 1
took about an hour each). Don't hand it our conclusions: code and docs only, never earlier review branches. `review.md` on orphan branch
`review/fable-<key>`, at most two pages, report in 5 lines. Start a background watcher on the review branch in the same step. Code audits'
findings become Opus fix briefs (Musts first); design/idea audits' findings go to Eric as a short list to pick from (nothing built
without his pick; mockup first for anything new).

## Order
Code audits (template A):
1. `squads`: Squads from party to bracket end: Relay, Pairs, the team vote, tokens and blocks, the party and lobby DOs, reconnects,
   leaving, results and what they pay. Pages: squads.md, matchmaking.md; code packages/chess/src/squads/, server squads-*.ts.
2. `events`: the Weekly Cup end to end: sign-up, check-in, Swiss pairing, rounds, byes, DQ, prizes and the prize hold, the secret chest,
   the legal page's promises. Pages: events.md, payments.md (prizes), fairplay.md (prize hold).
3. `bosses`: the boss battle's rules engine: the board layer, the powers' dispatcher, every boss's powers and how they combine on
   several-boss floors, the God King's calls, ends of game (mate, stalemate, repetition, move caps) under powers. Pages: bosses.md,
   god-king.md, board.md; code packages/chess/src (boss-powers, board-layer, each boss), the runner.
4. `ops`: running at 1,000 and 10,000 players: Durable Object hot spots, D1 growth and queries without indexes, Worker CPU and
   subrequest limits, alarms, the engine server's capacity and cost, backups and restore, monitoring and what nobody would notice
   breaking. Pages: ops.md, engine.md; wrangler.jsonc, migrations.
5. `chat`: chat and social safety: quick chat, lobby and global chat, the town chat, muting, blocking, reports, names and profile
   text, the age gate and young players, what a harasser can still do. Pages: chat.md, accounts.md, town-square.md; the legal pages.
6. `app`: the app's code health on a phone: load time and bundle size, memory over a long session, error handling and what a player
   sees when something fails, offline and a dropped connection, dead code, the biggest files. Pages: board.md, hub.md; packages/app.
Design and idea audits (template B):
7. `first-hour`: a new player's first hour on a phone, from the link to their third game: what they see, read, tap and understand;
   where they'd quit. Run the app (`npm run dev`, Playwright at 390 x 844 and 360 x 740) and take a few stills.
8. `economy`: coins, XP, levels, crates, keys, tokens, quests, the shop and prices as a whole system: where players earn and spend,
   what a free player and a paying one get after a day, a week, a month; what feels stingy, pay-to-win, or pointless. settings.ts, shop.md,
   payments.md, the Handbook.
9. `retention`: what brings a player back tomorrow and next week, against what's built (quests, events, ranked seasons, the tower, the
   town, friends), and what similar games and chess sites do now that HunChess doesn't.
10. `flows`: the menus and screens as one app: home, Boss Battle, the town, the tower, ranked, Squads, the locker and shop, settings,
   profiles. Which paths are long, inconsistent, or hidden, and which screens could merge. Run the app at the five sizes.

## Template A (code)
As round 1's brief (fable-audits-dec3.md), with <SYSTEM> and <SCOPE> from the list.

## Template B (design and ideas)
You're looking at one part of HunChess with fresh eyes: <SYSTEM>. HunChess is a chess game where real people play each other (1 v 1
ranked, a 100-player crowd mode where each side votes a move, 2 v 2 squads, raids and a tower against bosses, a town to walk around), on
Cloudflare, with a Preact app, phone-first. Start with CLAUDE.md, docs/rules/eric.md, docs/areas/README.md and the pages named here,
then the code and the app itself: <SCOPE>. Then, as a sharp outside game designer, answer in at most two pages:
1. The biggest problems a player would feel, worst first, each with where it shows (screen, file) and why it hurts.
2. Ideas worth doing, each sized (small, medium, big), with the one-line reason; what similar games do, where it applies.
3. What's built that players won't miss.
4. The one change you'd make first.
Respect Eric's standing rules (docs/rules/eric.md, CLAUDE.md: nothing hidden or shifting, simple beats flashy, phones portrait only).
Be blunt and specific. Don't change code outside your review branch. Write `review.md` (and stills, at most 10) to an orphan branch
`review/fable-<key>` and report in 5 lines. American English. Commits end with only `Claude-Session: <your session URL>`.
