# A lone party's word in Squads: a server sample (Dec 17, 2026)

ROADMAP, "Launch readiness" 7: "a lone device's word where a reward rides on it: a server sample, or no extra reward". The main lobby's
half was done (a host scoring alone pays as a solo game, Nov 10; a lone judge's answer goes to the engine server, Dec 3). In Squads, a
party alone with bots is paid its placement crates (Eric, Nov 10) on its own app's word.

**The call: a sample, not "no reward"**, since taking the crates would reverse Eric's rule:

- `SQUADS_LOBBY.botWork.loneSample` (0.15) of the bot work settled on one party's answer, no other party's device up, also goes to the
  engine server, drawn from the lobby's seed and the job's id. It asks the answer's 8 moves and 3 of the server's quick look's it left
  out (`loneExtra`), so a hidden better move shows.
- `JUDGES.soloBlame` (60) points or more off, as the judges count: a strike on each device it rested on, no crates for the squads it
  moved (a queued reward too; no reason shown), and a watch case on each device's account. Under the line, or no answer: nothing.
- A reward waits for its squad's sample at most `fairHoldMs` (12 s).

Cost: about 0.03 cents a search, under 30 a lone lobby (an estimate), on the checks' row of the day (the audits'), never the match row.
