# 50 v 50's party, played hard: a lost tap, your party as you come back, and friends ringed in the cut

**Lane: targeted.** Branch `claude/party-crowd`, from main at `9484bd02`. Eric, Dec 30: "Send a helper to test parties in each mode …
have it make sure there's no bugs." Eight real browsers, each its own account; the report is `notes/party-test-crowd.md` on
`claude/director-notes`. No server change, stored data, money, odds or fair play. Signing out, or deleting the account, leaves the device's parties and the online game or lobby the page is in (`account.ts`).

**What players see**
- With your connection down, the party's screen says "Connecting…" and greys Find match and Cancel. It said nothing before, and a tap on
  Find match was lost. Find match is also greyed from the tap until the party answers; if the link drops first, or no answer comes in 10 s, the line says "Your search
  didn't start: tap Find match", and nothing is sent later. Squads' PLAY greys the same way.
- With every seat invited and not all in yet: "Wait for friends, or tap Find match". A full party reads "Your party is full: tap Find match". It still said to tap +, with no + left. Six languages.
- Coming back from a match shows your party at once. It showed "1 / 8" and "the leader starts the search" for a moment.
- Its own commit (`0c674abbc`), which can be left out: in the cut's grid your party's friends have the queue's dashed ring. Eric sees the stills first.

**Under the hood**
- `packages/app/src/squads.ts` (every party's client): a 50 v 50 party is remembered on the device as a Squads one was. It is only what the
  screen shows until the server answers, and only to the account that was in it. Leaving, finding it closed or signing out forgets it.
- The same file, for every kind of party: once you've left, the server's last word on its way is ignored. It used to make the party your
  current one again, so the next Party went back into it.
- `/sizes`: the queue and the 50 v 50 party are drawn inside home's frame, as players get them, and there's a new scene, `crowd-cut`.

**Checks**
- New: `e2e/friends.spec.ts`, the connection and the full party (fails on the old build, passes on this one), and the cut's rings;
  and Leave while a party connects; `parting-word.test.ts`, nine: leaving, a closed party, the rings, another account, a lost or
  unanswered Find match, signing out, the town's Join on a silent tower party;
  `account-load.test.ts`, what signing out forgets; `hidden-fight.test.ts`, signing out in the Hidden Boss's room leaves it; `signup.spec.ts`, signing out with a 50 v 50 party up, and from
  a Squads party's lobby (each fails on the old build).
- Changed: none. `party-line.test.ts`'s made-up party gained the two new fields, `live` and `down`. No guard test touched.

**Run here:** typecheck; every unit test folder; `squads-play.spec.ts`'s party tests on phone (6); `friends.spec.ts`'s 50 v 50 party tests on phone (7)
and desktop (6). Every key size, light and dark, on `stills/party-crowd`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu8hbixgj51qXkJSwY
