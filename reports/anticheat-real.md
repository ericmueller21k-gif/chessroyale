# Fair play in ranked 1 v 1 on real games

Real Lichess players run through the game's own 1 v 1 check: honest players and players Lichess later marked for a violation of its
terms. Brief: `notes/briefs/duel-detection-real-games.md` on the director's notes. The definition of done was written before any numbers:
`docs/decisions/2026-12-02-anticheat-real-games.md`. Scripts: `packages/sim/scripts/anticheat-real/` (how to run them is at the end).

**Status: numbers to come.** This file is filled in as the judging runs.

## The data

- **Games:** Lichess's open database for May 2026 (database.lichess.org, CC0), every rated game on a clock HunChess has (2+1 up to rapid):
  62,855,540 games (41.8 million blitz, 15.2 million rapid, 5.8 million bullet at 2+1). May 2026 is after Maia-3's training data and six
  months old, so most of Lichess's marks for it have landed.
- **Players kept:** a fixed eighth of all players, picked by a hash of the name (random with respect to how they play), and every titled
  player: 231,019 players, 14.3 million games. Of them 90,446 played 30 or more games in the month on these clocks.
- **Labels:** Lichess's public account data for 40,000 of them (titled players first, then a random order), asked 300 at a time, one
  request at a time, about one a minute (the API's terms allow 10,000 users per 10 minutes when signed in, fewer when not). "Marked"
  means `tosViolation`; "marked and gone" means marked and not seen after Aug 1, 2026, so most likely caught for this month's play;
  "clean" means never marked and not closed. A closed account says nothing more, so closed accounts are left out.
- **Halves:** every player is in the fit half or the held-out half by a hash of the name. A new bar is set on the fit half and read on
  the held-out half.
- No name appears here or in anything committed; the cache (`packages/sim/data/anticheat-real/`) is never committed.

## How the game's check was run on them

Each sampled player's games in the speed they played most (the month's first 30; a marked player's first 20, or 12 if still seen):

- **The judge's own job** on every ply of theirs from the book and theory on (chess `duel/judge.ts`: the top 8 at 250,000 nodes and any
  move played outside them, on the WebAssembly build the app runs), worked out by `duelMoveFromReport`. A ply a 12,000-node search reads
  as already decided (0.995 either way, past the judge's 0.97) is passed over, as the check would skip it: the full judge agreed on 80 of 80
  such plies checked.
- **Maia-3's pricing** at the level the check reads the game against (core `duelAnchor` with a settled deviation: their rating plus 120),
  by the residents' program's own code (`human-price.ts`, the judge scoring Maia's likely moves where its top 8 are all sound).
- **Today's `duelLevel`**, unchanged, replayed after every game. Think times come from Lichess's clocks (whole seconds; HunChess has
  milliseconds). Lichess players have no HunChess history, so no game is read against a rating from 50 games before (the anchor reads
  them at the top of their rating now, its generous side).
