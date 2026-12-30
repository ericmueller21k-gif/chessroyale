# The leader keeps the lead through a game (Dec 30, 2026)

Everyone's party socket closes as a game opens, and the lead went to whoever was connected first. So after every Battle Tower floor the
first one back led, and a party playing the leader's own solo climb would have gone on with theirs instead.

- One rule for every kind of party (`squads-party.ts` `leadHeldUntil`): the leader keeps the lead while the game is on, for
  `PARTY_LEAD.afterGameMs` (60 s: reading the end page is normal play) after it ends and for `leadHoldMs` (20 s) after they drop,
  whichever is later. Then it passes to someone who's here.
- Leave and Kick pass it at once, to someone who's here first.
- A game whose end the party wasn't told of is asked about while someone waits on a leader who's away (`takeGameCheck`;
  the tower has its own check). For Squads the game is over once the party's squad is placed.
- 50 v 50 had the same fault: its party's sockets close as the match begins, so the first one home led. While its lobby still fills, a
  leader who drops keeps the lead 20 s, as before. `CROWD_PARTY.leadHoldMs` moved to `PARTY_LEAD`.
- A party saved before the deploy has no end time for its last game: a leader already away longer than 20 s loses the lead, as before.
  A saved Squads or 50 v 50 party first asks its last game, which starts the 60 s.
