# Brief: independent review of the Weekly Cup (#1187)

Model Opus, effort xhigh (stored data, money-like prizes, fair play, a new Durable Object). Read-only: write nothing on the PR's branch.
PR #1187, branch `claude/weekly-tournament`. Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md,
docs/areas/events.md, docs/ideas/weekly-tournament.md (Eric's approved design), docs/decisions/2026-12-03-weekly-cup-build.md,
and the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1187 --jq .body`).

Eric's asks (Dec 2-3): Swiss, 7 rounds, Blitz 3+2, unrated, Saturdays 2 PM ET; prizes 24k/12k/6k/4k/3k/2k/1.5k/1k coins, paid places
1 per 4 checked-in players up to 8; secret chest = one random ride from the ones you don't own, one per account ever; US and Canada only;
the pop-up once a week (quests style, ms countdown, gold pile and chest, Sign up, View all payouts); home: Boss, Auto chess, Events;
tournament games in "games being played" with the final showcased; games still earn XP and coins.

Look hardest at, with a probe test for anything you claim:
1. Money: prizes and the chest paid exactly once (retries, two DO instances, a restart mid-payout, a cancelled week), never to a
   banned or held player, the fair-play hold, the ledger entries, the ride roll's fairness and the one-per-account rule.
2. Stored data: migration v8 (safe on the live DB, indexes, nothing that rewrites old rows), retention and the privacy page.
3. The Swiss: pairing correctness (no repeat pairs, byes once each, colors), tiebreaks, a player who leaves, joins late, or
   disconnects; the clock and round start (30 s first move, the 4 s poll); what happens with odd or tiny fields.
4. Region (US/Canada), sign-up/withdraw races, the check-in count that sets paid places.
5. Eric's standing rules (nothing hidden or shifting, phone-first, writing.md) on the new screens; e2e/areas.json mapping.
Output: review.md on an orphan branch `review/weekly-cup` (Musts, Shoulds, Nits; each with file:line and the probe), push it, and
report the verdict in a few lines. About 45 minutes; no fuzz marathons.
