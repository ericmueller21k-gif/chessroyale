# 1 v 1 detection: opening theory isn't cheating (Opus, xhigh; `fairplay` with `engine`; FULL lane; ASAP)

**Found by #1127's sim:** honest players who play engine-checked opening preparation are reviewed **753 per 1,000 at 2100** and 107 at
2600 (true on main too): a strong player's prepared lines really are engine moves. **Eric, Dec 1:** "a big database? for opening moves?
how is it big lol, they are all known openings, lets get that built asap".

Branch `claude/duel-detection-theory` **from `origin/claude/duel-detection-simplify`** (PR #1127, in review; merge it in again if it
moves). Read `CLAUDE.md`, `docs/rules/writing.md`, `docs/areas/fairplay.md`, #1127's PR body (`gh api repos/ericmueller21k-gif/chessroyale/
pulls/1127 --jq .body`), `reports/fairplay-duel.md`, and how the judge decides where counting starts today ("after the book": find it;
our named-openings library is `packages/chess/data/openings.json`).

**The job: theory moves are never evidence, with the simplest data that does it.**
- A move counts as theory when the position it's played in is well known: our named openings, plus positions real rated players reach
  often. Build a compact theory set (positions, e.g. as hashed FENs) from public data: the Lichess masters explorer
  (explorer.lichess.ovh/masters; respect its rate limits: slow, cached, a few thousand positions) and/or lichess-org/chess-openings
  (CC0, on GitHub). A depth and a "played at least N times" bar, chosen by data; say what the set covers and its size (aim: a few MB at
  most, shipped where the judge and our residents' program read it, never fetched at game time).
- Also: a player repeating the same position-and-move across their own games is preparation, not evidence (cheap, from games already
  stored), if the sim shows it helps beyond the set.
- Engine users must not hide behind it: a move only counts as theory while the game is still in a known position; once out of theory,
  everything counts. Check the catch rates don't drop.
- Fix the sim's prep kind to play real theory lines (from the set) then the engine's moves for the rest of its prep, and report it.

The honest numbers lead the PR body (held out, the prep kind at 1500/2100/2600, the other kinds unchanged with ranges), then engine
users. Prove it: unit tests (theory move not counted; out of theory counted; repeats), one sim run, typecheck, `fairplay.spec.ts`. Push at
each real step; PR body to `notes/pr-body.md` (< 40 lines). Don't open PRs or wait on CI. Run `npm run typecheck` before every push.
Commits end with only `Claude-Session: <your session URL>`. American English. Report in 8 lines.
