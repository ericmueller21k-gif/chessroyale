# The Squads tutorial (Dec 23, 2026)

Part 4 of the tutorials: a scripted Squads tournament on the real screens, from the squad's waiting room to the bracket won, in 31 steps.

- **It runs the real rules.** The device holds a stand-in lobby with fixed picks, so the boards, the coin, the clocks and the bracket are what a
  real lobby would show, and a rule change shows up in its test.
- **No Mercenary.** Players see it as "Coming soon", so the lesson doesn't teach it.
- **The other squad is the one knocked out,** so one run reaches the final.
- **It ends on the bracket, not the results page,** which shows XP and rank the tutorial doesn't give.
- `Board` takes an optional `tut` name, because the board's row is wider than the board on a tablet and the light spilled past it.
