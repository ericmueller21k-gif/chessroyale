# 50 v 50's party, played hard: a lost tap, your party as you come back, and friends ringed in the cut

**Lane: targeted.** Branch `claude/party-crowd`, from main at `9484bd02`. Eric, Dec 30: "Send a helper to test parties in each mode …
have it make sure there's no bugs." Eight real browsers, each its own account; the report is `notes/party-test-crowd.md` on
`claude/director-notes`. No stored data, money, odds, sign-in or fair play touched, and no server change.

**What players see**
- With your connection down, the party's screen says "Connecting…" and greys Find match and Cancel. It said nothing before, and a tap on
  Find match was lost.
- A full party reads "Your party is full: tap Find match". It still said to tap +, with no + left. Six languages.
- Coming back from a match shows your party at once. It showed "1 / 8" and "the leader starts the search" for a moment.
- The last commit, which can be left out: in the cut's grid your party's friends have the queue's dashed ring. Eric sees the stills first.

**Under the hood**
- `packages/app/src/squads.ts` (every party's client): a 50 v 50 party is remembered on the device as a Squads one was. It is only what the
  screen shows until the server answers. Leaving, or finding the party closed, forgets it.
- The same file, for every kind of party: once you've left, the server's last word on its way is ignored. It used to make the party your
  current one again, so the next Party went back into it.
- `/sizes`: the queue and the 50 v 50 party are drawn inside home's frame, as players get them, and there's a new scene, `crowd-cut`.

**Checks**
- New: `e2e/friends.spec.ts`, the connection and the full party (fails on the old build, passes on this one), and the cut's rings;
  `parting-word.test.ts`, four on leaving, a closed party and the rings (the leaving one fails without the fix).
- Changed: none. `party-line.test.ts`'s made-up party gained the two new fields, `live` and `down`. No guard test touched.

**Run here:** typecheck; the unit tests above with the party, scene and language ones; `friends.spec.ts`'s 50 v 50 party tests on phone (7)
and desktop (6). Every key size, light and dark, on `stills/party-crowd`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu8hbixgj51qXkJSwY
