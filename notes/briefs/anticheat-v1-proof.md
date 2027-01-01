# Brief: prove version 1 of the anti-cheat, end to end

Read `notes/briefs/rules-common.md`, `notes/anticheat/VERSION-1.md`, the end of `notes/anticheat/duel.md`, and on the code side `docs/areas/fairplay.md`.

**Eric's ask:** something "actually all wired together, that's working". Every part has its own tests; nobody has yet watched one made-up cheater go through the whole real server from sign-up to the cheater queue. That's your job.

**Build on** `claude/anticheat-duel` (the two-game rule; its helper is session_01JuCWRroZbnvRLFgebHi6PR, still making review fixes: start from its newest push, merge its later ones). Your branch: `claude/anticheat-v1-proof`.

1. **A test that runs the real server** (the repo's local Worker with its Durable Objects and database, or the closest the repo already has to it: look first at the e2e suite's ranked specs, `fairplay-duel-detection.test.ts` and the residents' program in `scripts/residents/`). Made-up accounts sign up, queue for ranked 1 v 1, play whole games through the real messages, and send their scores as real devices do; our own program answers the deep checks and prices. No step may be written into the database by hand except clocks.
2. **Who plays:** a cheater who plays the engine's best move; one who plays any of the top 3 at random; one who plays only 2nd and 3rd choices; two honest players (moves from public games already in the repo's data, or Maia at 1500); one honest player put in the cheater queue on purpose, who then plays like a person.
3. **What it must show, each by itself with nobody pressing anything:** noticed after game 1; moved before game 3 when the two games cross the bar; from then on paired only with others in that queue; off everyone else's leaderboards; the prize hold; the wrongly moved player getting out; the honest two never touched; no message, page or server answer to the player that gives any of it away.
4. **Report every gap you find** between what the pages say and what the server does. Fix a small one on your branch with its own test; tell me a big one before you build.
5. **One page,** `docs/areas/anticheat-v1.md` (60 lines at most): the steps in order, what acts by itself and what waits for a person, the numbers and their limits, which modes have what. Link it from `docs/areas/fairplay.md` and `docs/areas/README.md`.

Keep the lasting test short enough for CI (a few minutes); the longer play-through can be a script. Defensive work on our own server with simulated players only: nothing against the live site, no cheating tools. Push as you go, American English, no model names. Send me: the sha, a table of each step (happened / didn't / after how many games), the gaps, the PR body.
