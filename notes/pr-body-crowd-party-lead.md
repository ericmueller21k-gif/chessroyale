Title: A 50 v 50 party no longer waits on a leader who has left the match

**What changed for players**
- In a 50 v 50 party, a friend who came back from the match before the others waited on the leader for as long as the match ran, even if
  the leader had closed the tab. Now the lead passes on 60 seconds after the match itself lets the leader go: they resigned, were taken
  out for missed moves, or have been away 2 minutes (cut or not).
- A leader still in the match, or cut and watching it, keeps the lead as before, and still has 60 seconds after the end.

**How**
- `crowdState` (the lobby's answer to a party whose leader isn't back) now takes the leader's account and answers "over, since then" once
  they're out of the match (`outOfMatchSince` in `lobby.ts`). The party's own rule (`PARTY_LEAD`) is unchanged.
- Decision: `docs/decisions/2026-12-30-crowd-party-lead.md`; `docs/areas/matchmaking.md`.

**Tested in three browsers, the leader closing the tab**

| Where | The next one leads after |
|---|---|
| In the party | 20 s |
| In line, before the lobby fills | 20 s, with Cancel working |
| At the results | 60 s after the match ended |
| In the match, one friend back, one playing on | 702 s before, 110 to 120 s now |
| In the match, both friends back | 180 s (the match closes at 120 s) |

**Checks**
- New: `lobby-life.test.ts` (who counts as out of the match, a leader really cut included), `crowd-party-do.test.ts` (the lead passes on with the match still on; it
  fails without the fix).
- Changed checks: none. The fake lobby in `crowd-party-do.test.ts` can now say its leader is out.
- Run here with party seats (#1941) merged in: typecheck; every server test (4,092); `friends.spec.ts`'s party tests (16) and the leader
  closing the tab in the party, in line and in the match, phone and desktop.

**Lane:** targeted. `lobby-do.ts` is a shared foundation, so CI runs every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu8hbixgj51qXkJSwY
