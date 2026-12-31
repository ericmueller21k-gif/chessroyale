# Three more anti-cheat lanes (Dec 31)

Read `notes/anticheat/README.md` first (this branch), then `rules-common.md`, `docs/areas/fairplay.md`, `docs/areas/ranked.md`. All detection from our own records and simulated players; nothing plays on any site, nothing touches the live site, and you
don't look for ways into accounts, the server or the shop. A finding goes to the director by message first, with a proposal and its numbers; build after a yes. Keep your own page in `notes/anticheat/`.

**A. Not engines (`claude/anticheat-not-engines`).** Unfair play without an engine: two players trading wins, one feeding the other rank points, losing on purpose to meet weaker people, a strong player on a second account, the same few accounts always finishing
together in 50 v 50. What do our stored games already show (who meets whom, how often, how games end, move quality against a player's own usual)? Which of it exists (`LEAVES`, `RANK_PROTECTION`, linked accounts, matchmaking's own limits)? One simple rule each,
where one is worth it, with the honest look-alikes simulated: two friends who play every evening, a small player base at 4 am where the same two always meet, someone on a losing streak, a family sharing a device. "Not worth a rule yet" is a fine answer.

**B. A whole season (`claude/anticheat-season`).** Every rule was tuned by itself. Build one simulation of the whole: 1,000 to 10,000 players over 90 days, ranked 1 v 1 and 50 v 50, honest people of every level and a small share (try 1, 3, 10%) of engine users of each kind,
through watch, review, pool, release, lock with the server's own code where it can run. Report: games spoiled by an engine user per 100 honest games; days until each kind is out of honest people's way; honest players ever in the pool, for how long, and how many locked;
how crowded the pool is, how long its searches wait, how many cases reach a person a day; the host's and engine's load. For today's rules first, then with each finished new one, then all together. Reuse packages/sim (the pool sim) rather than starting anew.

**C. Modes without a check of their own (`claude/anticheat-modes`).** For each mode where winning gives something that lasts (Squads, raids, the Hidden Boss's room, the Battle Tower, the dungeon, Auto chess, the Weekly Cup, the Colosseum): what is read today, by which rule, with what data behind it; what an
engine user gains there; whether it matters (a shared win against a boss isn't a stolen rank). Then: does Squads need its own numbers, and what's the cheapest honest way to get them; and the Weekly Cup, where prizes go out at a finish: are its games read BEFORE prizes are given, fast enough, and what if they aren't?
A table first, by message; build only what I pick.
