# HunChess AntiCheat: faster and stronger

Eric, Dec 31: "maybe we should send a group of helpers now to look at our anti cheat systems and analyze it for improvement, slowness, how to make it even stronger, they can come up with some ideas and test it, explore never before done
methods or just things that would make sense. I know it's already strong but I wanna see if it can be even better. If it's an expensive thing we could enable additional controls and depth analysis on specifically players who get a report
for cheating above say X elo, to avoid low elo false reports".

Read: `notes/briefs/rules-common.md`, CLAUDE.md, `docs/areas/fairplay.md` (all of it, "Open items" twice), `docs/areas/engine.md` (judges, deep check), `reports/anticheat-real.md`, `anticheat-pool.md`, `anticheat-slow.md`,
`fairplay-duel.md`, `fairplay-release.md`, and the decisions they link. Much was tried already: a proposal says what's new against what's written there.

## Rules for everybody
- **The repo is public.** What gets past us today, how somebody could abuse something, and any number a cheater could tune against go to the director BY MESSAGE ONLY: never in a file, commit, branch name, PR body or these notes. Test scripts
  you push say what is measured, in neutral words. When in doubt, message.
- This is detection work with our own simulated players and public game records. Build no cheating tool, and don't look for ways into accounts, servers or the site.
- **A false accusation is the worst outcome.** Every idea is judged at the SAME share of honest players flagged as today (or fewer), on people it wasn't tuned on. Honest kinds always include: steep improvers, strong players, prepared
  openings, players back after a break, mixed speeds, and the settled record. Report flagged per 1,000 honest players beside caught per 1,000 of each kind of engine user, today → new, with how many of each.
- A ban stays a person's. Anything that acts by itself uses today's outcomes (watch, the silent pool).
- Nothing a player sees may give away that they're being looked at. No invasive device reading; the privacy page stays true.
- Money: work inside today's engine budget. An idea that needs more says how much a day at 1,000 and 10,000 daily players; Eric decides.
- Players' devices first, our servers when truly needed (CLAUDE.md, computing priorities).
- Sims: locally at 4 at once; on GitHub's machines (`batch.yml`) at most 8 shards at a time, since test runs need the rest.
- Build no change to the live rules. Prototype in `packages/sim` or a branch, measure, propose. The director picks, and the picked ones become one full-lane PR with its own review.

## Hand back
After about an hour a first message: what you found, three to six ideas ranked by (strength gained × certainty) ÷ (work + risk), and which you're testing. At the end (about three hours): a table per idea (today → new, the honest side too), what it
costs a day, how much code, what it would NOT catch, and your recommendation: build, not worth it, or needs real players first. Say plainly when an idea failed: that is a result.
