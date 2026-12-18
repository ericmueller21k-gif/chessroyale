# A lobby's core is never held across a wait that isn't storage (Dec 3, 2026)

The outside review of Dec 3 (`review/fable-online`, issue 1): `chatPrefs` built its `LobbyCore` (which restores its own MatchRunner from
the record) and then read D1. While D1 answered, the match went on through other events, and the late store put the old board back:
any reconnect with typed chat on could roll a live match back. The read now happens before the core is built, as hello and chat already
did. A sweep of every object (Lobby, SquadsLobby, SquadsParty, DuelGame) found no other core held across D1, KV or a fetch; `reportLive`'s
late store of the record now checks the lobby is still the same one, as `writeSome` does.

The cause is that each core holds a private copy of the board, so my call was to make the mistake harmless as well as fixing the path:
`persist()` refuses a core built before the last store (it counts `lobby.staleCore` and reports a server error) instead of storing it.
Caching one core for every event would remove the copy altogether, but it changes how every event builds its settings and runner, so
it's left as a possible follow-up. Test: `packages/server/test/lobby-do-stale-core.test.ts` (each message that waits on D1, held open
while a round plays its move, and the guard itself).
