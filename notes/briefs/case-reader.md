# Build: the case reader, our own anti-cheat engine

Eric, Dec 31: "our own anti-cheat chess engine, which basically is like, hey, feed it data and it spits out … it sends it the data of the games that it played, and it's able to churn out just like the probability of their
like blatantly cheating, like cheating sporadically"; "I want to have the best anti-cheat chess system"; "a handful of helpers work together".

**What it is:** one program. In: a player's judged games (any mode, any number). Out: how likely each story is (an honest player at their level, one who has improved or was rated too low, one with prepared openings, engine on
nearly every move, engine now and then, engine only in hard moments, hiding behind 2nd and 3rd choices), the few games and moves that weigh most, and "not enough to say" when that's the truth. It must read a player as a whole:
today each mode has its own bars (`packages/anticheat`, `docs/areas/fairplay.md`), and evidence isn't summed across games, speeds and modes as well as it could be.

Read `rules-common.md`, `docs/areas/fairplay.md`, `packages/anticheat`, `reports/fairplay*.md`, `reports/anticheat-pool.md`, the sims in `packages/sim` and their area page (`ops.md`, "Batch jobs").

**Four helpers, one branch each**
1. **Lead, `claude/case-reader`:** the design (one page by message to the director first: what goes in per move and per game, the kind of model, why, where it runs, what it costs), then the model and its small service. Prefer the simplest
   model that wins; a trained one must beat a plain likelihood sum, not just look cleverer. Agrees the data format with the other two in the first half hour.
2. **People, `claude/case-people`:** real honest play to learn from and to test on: the Lichess open database (https://database.lichess.org, free to use), players with many games, across ratings 600 to 2800 and speeds, scored the
   way our judge scores. Split by PLAYER into learn / choose / exam. Names are dropped at once: a random number each, nothing about a real person in any file or message. Some of them cheated: say how that's handled.
3. **Test players and the exam, `claude/case-exam`:** simulated engine users of many kinds made from our own simulators and those honest games, some kinds kept back from the lead; the exam set is locked and only this helper runs
   it, a few times in all, each run written down.

4. **Second builder, `claude/case-reader-b`** (Eric: "is it not better if a few of them work together"): the same thing by a different way, learning from the data. The two builders share only the data format until each has had
   one exam run; then they swap everything, criticize each other's and build the best of both.

**Ask first, don't redo:** the ideas helper (session_01JuCWRsQqeitAY9iJ8E9GAB) already has a pipeline over public games and a list of ideas that died; the crowd helper session_01JuCWRsxLEWTcmfGWm5e5nJ and the 1 v 1 helper
session_01JuCWRroZbnvRLFgebHi6PR have today's best rules and numbers. The case reader is compared with THEIRS and with what's live.

**How it's judged**
- At the same honest rate as today or lower, counted per 1,000 honest players over 30, 60 and 90 games, on people it never saw; per rating band, speed and mode; new accounts, improvers, prepared players and very strong ones on their own rows.
- Then: games and judged moves until an engine user stands out, by kind.
- A percentage it gives must mean what it says: of the players it calls 90%, about 90% are, at several shares of engine users in the crowd (state the share assumed). Never "certain".
- If it doesn't beat today's rules, say so, and hand over whatever part did.

**Limits**
- It gives a reading. It changes nobody's status: first it runs beside today's rules and is only logged; what it may decide later is Eric's and the director's.
- Detection only. Nothing here tells anyone how to go unnoticed; since tonight (Eric) numbers and weak spots may stand on your lane's page in `notes/anticheat/`; the exam's kept-back kinds never do.
- (Rule changed Jan 1, Eric: everything found goes in a file on GitHub like all other work, numbers and weak spots included. Only passwords, keys and real people's names stay out.)
- No paid service, no API. Learning runs on GitHub's machines (8 at a time for the whole anti-cheat group: share the queue) or in your own container. Running it for a player: about a second on the residents' host; give the cost at 1,000 and 10,000 players a day.
- Licenses: data and any model used must allow it; list them. Maia stays a separate program as today (AGPL).
- Full lane, an independent review, and the director opens the PRs.
