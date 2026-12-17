# A lone party's word in Squads: a server sample (Dec 17, 2026)

ROADMAP, "Launch readiness" 7: "a lone device's word where a reward rides on it: a server sample, or no extra reward". The main lobby's
half was done (a host scoring alone pays as a solo game, Nov 10; a lone judge's answer goes to the engine server, Dec 3). Squads' half
was open: a party alone with bots is paid its placement crates (Eric, Nov 10), so its own app moved every bot it played.

**The call: a sample, not "no reward".** Taking the crates would reverse Eric's rule, so the engine server checks a share of the lone
party's word instead:

- `SQUADS_LOBBY.botWork.loneSample` (0.15) of the bot work settled on one party's answer with no other party's device up is searched on
  the engine server too, drawn from the lobby's seed and the job's id (an app can't tell which). It asks the answer's 8 moves and 3 of
  the server's quick look's it left out (`loneExtra`), so a hidden better move shows.
- `JUDGES.soloBlame` (60) points or more off, as the judges count: a strike on each device it rested on (one, or a party's two that agreed), no crates for the squads it moved (a reward
  still queued too; no reason shown), and a watch case on its account. Under the line, or no answer: nothing.
- A reward waits for its squad's sample at most `fairHoldMs` (12 s), as it waits for fair play's picks.

Cost: about 0.03 cents a search; under 30 samples a lone lobby (an estimate).
