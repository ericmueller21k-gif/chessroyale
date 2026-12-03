# Probes

Written against `main` at `e3806d8`. They touch no code under review. Each test states what an outsider expects and fails today.

```sh
cp probes/probe-*.test.ts packages/server/test/
npx vitest run packages/server/test/probe-*
```

| File | Issue | What fails today |
| --- | --- | --- |
| `probe-stale-core.test.ts` | 1 | After a `chatPrefs` message whose D1 read was slow, the stored board has lost the move the round played (1 ply back to 0). |
| `probe-colluding-judges.test.ts` | 2 | Two judges' identical lie about their own pick is used as the score (true loss 29.2 points, used 0), with the engine server never asked. A pair claiming the top speed judges together 36% of jobs among 8 honest phones. |
| `probe-message-flood.test.ts` | 4 | 300 messages of an unknown type make 300 storage writes of 43 KB each. |

Issue 3 needs no new probe: `packages/server/test/judges.test.ts:318` already shows a lone liar's numbers used for the round.
