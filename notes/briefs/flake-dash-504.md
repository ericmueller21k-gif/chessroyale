# Brief: flake at e2e/dash.spec.ts:504 (phone), Dec 21

Fresh helper. Opus, effort high (timing in a test/boss flow). New branch `claude/flake-dash-504` from main. `notes/briefs/rules-common.md`.

Seen once on PR #1597 (6a306f97, a server-only trade change, unrelated), run 50846789212, project phone, passed on retry:
"the pop-off: three smacks and 'I gotta pop off', ten fast smacks and a love line, while he thinks; your clock starts after it",
`expect(received).toBe(expected) · Expected: 3 · Received: 2` at dash.spec.ts:552.

Find the cause (the test's timing assumption or a real race in Dash's pop-off/smack counting), fix it at the cause, never by widening a
wait or retrying. If it's a real game bug, fix the game. Prove: the spec 20× locally with --repeat-each under the shared e2e lock (phone)
and once on CPU throttle if it reads timing. Push; PR body to notes/pr-body-flake-dash-504.md on claude/director-notes (light or
targeted lane, say which). Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message. About 45 minutes.
