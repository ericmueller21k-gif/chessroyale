# The leader keeps the lead through a game (Dec 30, 2026)

Everyone's party socket closes as a game opens, and whoever was back first led. A party on its leader's own climb went
on with theirs.

- One rule for every kind of party (`squads-party.ts` `leadHeldUntil`): the leader keeps the lead while the game is on, for
  `PARTY_LEAD.afterGameMs` (60 s) after it ends and for `leadHoldMs` (20 s) after they drop,
  whichever is later. Leave and Kick pass it at once.
- While someone waits on an away leader, the party asks the game's room whether it's over, and since when (a room
  already closed can't say, so the 60 s count from the answer).
- A game never holds the lead for good: a room out of reach for `missesMs` (5 minutes), or a game past `gameMaxMs` (3 hours), counts as over. A
  START whose room isn't there after `startMaxMs` is dropped. A boss or tower room that never began closes 20 s after its last player left, or
  two minutes after START if nobody came.
- While a 50 v 50 lobby still fills, the hold is 20 s, as before.
- Of a member's two tabs, the one that pressed READY or START goes to the floor (both went).
- A party saved before the deploy has no end time for its last game: a leader away longer than 20 s loses the lead. Squads and 50 v 50 first ask their last game.
