# Main's red of Dec 11 (the ban test's hang-up): the tests' own requests never reuse an idle connection

Main's run 48720161792 (on 47ddba861) was red only because `e2e/fairplay.spec.ts:74` [phone] passed on its retry. Its first try died
with `apiRequestContext.post: socket hang up` on `POST /api/e2e/sql` (`localSql`, line 108). The cause was in the test setup, not in the game; nothing player-visible changes.

## Cause
- **Not the ban gate:** the gate skips `/api/e2e/sql` (index.ts:270), a gate error lets the request through, and any thrown error becomes a
  plain 500. The Worker always answers and never closes a connection, so players can't hit this.
- **The local server closes a connection that has sat idle for 5 s** (workerd: measured at 5,000 ms three times, with no `Keep-Alive`
  header that says so). `page.request`, the `request` fixture and `route.fetch()` run in Node. In each worker they share one kept-alive
  pool, Playwright's `httpHappyEyeballsAgent`, which has no idle limit (Node honors a server's hint only when the agent has a timeout).
  A request written to a pooled connection just as the server closes it gets no answer. In CI's retry the same call came 5.07 s after
  the context's last request.
- **Reproduced:** a request sent 4,975–5,005 ms after the last one: 1 of 31 hung up (at 4,996 ms), with CI's exact error. Chromium's own
  fetch at the same gaps failed 0 of 42, because a browser sends such a request again on a new connection and Node doesn't.
- **Why it came back:** on Nov 14 the same race hit live-window's `route.fetch` (ECONNRESET), and got a retry in that one test only.

## Fix
- `playwright.config.ts` `noIdleReuse()`: turns keep-alive off on that agent in every process that loads the config (the runner and each
  worker). Each Node-side request now opens its own connection, which closes after its answer, so no idle connection is ever reused. If a
  future Playwright moves the agent, the run stops with a message instead of silently losing the fix.
- `e2e/live-window.spec.ts:114`: its retry for the same cause is removed. Docs: `docs/areas/ops.md` (CI e2e), `.claude/LESSONS.md` (the
  Nov 13 entry, rewritten in place) and `docs/decisions/2026-12-11-e2e-no-idle-reuse.md`.

## Changed checks (old → new)
- None. `e2e/fairplay.spec.ts` (a guard, `docs/rules/eric.md`) is untouched.
- `e2e/live-window.spec.ts:114`: `route.fetch(...).catch(() => route.fetch(...))` → `route.fetch(...)`. This removes a transport retry;
  every check in the test stays as it was.

## Proof (local, this container)
- Connections for 20 requests, gaps from 20 ms to 1 s: without the fix, 1 connection made and 19 requests on a reused one. With it,
  20 made, 0 reused, none left idle.
- Gap sweep with the fix, 4,985–5,005 ms, three passes: 0 of 63 hung up (1 of 31 without it).
- `fairplay.spec.ts:74` on both projects and `live-window.spec.ts:114` (computer): passed. e2e typecheck: passed.

Lane: targeted (test setup only; no change to the ban gate, sign-in or the server). The config is a shared foundation: every e2e spec runs.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtjfm7qdPjhr9EbJ6B
