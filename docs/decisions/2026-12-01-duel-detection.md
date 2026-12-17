# Ranked 1 v 1: every game checked, a flag for a person (Dec 1, 2026)

Eric (Dec 1): "1v1 is exactly where we need the biggest scrutiny." Then, on "engine every move: flagged within 10 games, median 5":
"A cheater using every engine move should be flagged in about 25 moves, not 10 games." Numbers: `reports/fairplay-duel.md`; settings
`FAIRPLAY.duel`; how it works: [fairplay.md](../areas/fairplay.md), "1 v 1".

**Calls (the first round):**
- **Devices first:** both players' devices score the finished game. A player's moves come from the other's device;
  their own only checks it (deterministic: they must match).
- **The engine server** takes disputed, missing or suspicious games in order (tiers below), at most 250 of the day's 500 searches: one
  or two games a day. The rest keep the devices' numbers.
- **The score over the games:** evidence against an honest player of the strength the player's *other* games show, over the strongest
  run of the newest 5+ games; accuracy, results and an unexplained rise never flag alone. Review at evidence 12, score 14.
- **No clock signal:** 1 v 1 doesn't mark premoves, and nothing shows it separates.
- **Never a ban or the pool:** a review (rank held); a person decides.

**The fix round (the review of #1120; the director's calls in the brief):**
- **M1, disputes are evidence:** two honest devices match exactly, so a player's own device disputing the other's numbers for their
  moves means one lied. The side goes to the engine server at tier 0; disputes against 2 different opponents (`disputeWatch`) are a
  watch on their own (2, not 3: it's only a watch, and the engine build is the same file everywhere).
- **M2, one device alone never carries a review:** a move only the other device scored counts toward a watch, at most 6 evidence a
  game (`aloneCap`, evidenceMin / 2). A review, on either path, reads only agreed moves (both devices, the residents' program, the
  server). A flag that would rest on unverified or unscored moves sends those games to the server first (tier 0) and the player to
  watch; once the server confirms them, the flag follows.
- **M3, residents' games:** every ranked game must be checked, and a person who queues meets a resident within seconds. By the
  computing priorities (players' devices first, then ours, the engine server last): the person's own device can't check itself, and
  the engine server at about 4.5¢ a game side and 250 searches a day can't take them all, so **the residents' program scores the
  person's moves** on its own Stockfish process (the same WebAssembly build as the app: deterministic, so its numbers are as good as
  agreed). About 0.4 s a ply: 10 to 20 s of one vCPU a game, at most $0.0004 (Containers' $0.00002 a vCPU-second): 1,000 games a day
  is $0.20 to $0.40 a day on the host it already runs on; past about 3,000 a day it needs `standard-3`. The person's device isn't
  asked (nothing to add, battery saved). A game it hasn't scored waits 24 h (`residentWaitHours`), then the engine server: never
  dropped. The program asks the server what's waiting (oldest first), so a restart loses nothing.
- **S1** the server's partial check sits beside the devices', which stand until it's done. **S2** a failing search is passed over;
  failures count only when the server answered another side that run; 3 and it stops waiting. **S3** the tier lives on the row
  (`server_wait` = tier + 1) and runs read by tier; watch is tier 0, reported first within it. **S4** settling runs until 400 of D1's
  queries a run, not 10 games; the daily digest's 1 v 1 line warns when the oldest game waits 6 h past its time. **S5** two accounts
  on one device: every ply disputed, tier 0. **S6** the sim adds a held-out honest rate and a mix with missing plies, one device
  alone and games up to 36 counted moves. **N1** the e2e posts through `/api/1v1/judge`. **N2** the post answers `{ settled }` only.
  **N3** a level back to none while the case still holds them: a note for a person.

**The fast path (Eric's 25 moves):**
- One game's evidence over its agreed counted moves (12 or more), **11 or more**, or the newest two in a row **15 or more**: a
  review at once. Each game is measured against an honest player at the top of the rating the account had going in (rating plus two
  deviations: a new account's 1500 ± 350 reads as a 2200), so a strong player needs more evidence. Forced, only, book and decided
  moves don't count, hard positions weigh more, positions with several near-best moves little (the per-move model the main score uses).
- **The bars keep honest people's false flags close to where they were** (the brief; real-length games, 500 a kind): **1.1 per 1,000
  honest players** reviewed within 30 games (before: 0.2), the worst kind 10 per 1,000 (a 2700-strength newcomer; before 2). Held out
  (the honest model fitted on the other half) 0.3; the mix with missing plies and one device alone 1.2. With Maia's likeliest move
  every time (a stress case no person plays) 16.7 per 1,000 (before 2.4), the worst kind 140 (Maia 2400; before 20). A review is a
  person's look with the rank held, never a ban.
- **What it catches** (real-length games, an engine user on every move, reviewed after game 1 / 2 / 3, median games): settled at 1200
  26% / 64% / 79%, 2; at 1500 20% / 50% / 68%, 3; at 1800 13% / 37% / 52%, 3; at 2100 7% / 29% / 42%, 4; at 2400 3% / 16% / 25%, 5;
  a brand-new account 6% / 32% / 44%, 4 (before: median 5 at every rating, 64% within 5 games). Our own engine's top move every move
  69% after game 1, 99% after 2. Everyone on every move by game 10 (99%), as before.
- **"Most cases after the first game" isn't reachable on these numbers**, and I didn't buy it with false flags. One game of about 24
  counted moves carries about 6 evidence for an engine user (the judge's numbers tell about 0.3 nats a move), and an honest strong
  player's best games reach 8 to 14. From the tuning grid (200 a kind): bars 10 / 14 catch a 1500 settled engine user after game 1
  about a third of the time (1200: 40%) for 2.3 honest people per 1,000 (32 with the stress case); bars 8 / 12 about half (1200: 58%)
  for 24 per 1,000 (97). Either is one line in settings if Eric wants faster at that price.
- **The lever:** what an honest player at that rating would play in *this* position. Richer features from the judge's own numbers
  (near-best count, the gap, the winning margin, legal moves) add 3%; the exact per-position chances carry up to three times the
  information in the sim (an upper bound: its honest players are shallow searches). A human model per position (Maia's move chances at
  the player's rating, already on the residents' host and in the app as its own worker) is the next step; not built here.

Partial engine use (20-40% of moves) plays like a stronger person: not caught. Refit `honest`, `cheat` and `expect` from real cleared
players once there are some.
