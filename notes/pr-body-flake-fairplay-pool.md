# fairplay.spec: one guest per page; the resident's pairing by the server's own measure

Fixes two flakes in `e2e/fairplay.spec.ts` (bloat sweep H3), one cause. Targeted lane (fairplay area); test-only, no app or server change.

**The cause.** The spec's own `myId` asked `/api/me` right after `goto`. When the app's first `/api/me` was still in flight, neither
request had a session cookie, so each made a guest, and the app's cookie landed last. The test's SQL (the pool's case, the resident flag,
the 40-game rating, the boss rating) went on the guest the page never played as. Every red run fits:
- silent pool :235, p1's first answer already had a `code`: p1 played as an honest account and met the honest one at once;
- silent pool :239 (main 47137670745), `ac` null: one of the two "pooled" players was honest, so they never met;
- boss guard :225 (main 46862960861), 0 of 12 "Boss alone" rows: the results went on the session's account, the case page was opened for the other.
`helpers.ts` already had the cookie-waiting `pageAccountId` (the town-chat story, 356dc03), but not exported, so specs wrote their own.

**What changed**
- `e2e/helpers.ts`: `pageAccountId` exported; fairplay.spec's `myId` is it.
- Silent pool, the resident part: the 4,766 ms against `< 4 s` (retry, :257) was the test's own clock: p3's 2.5 s hold
  (`CAPACITY.queue.holdMs`) plus four round trips on a loaded runner. The real promise is "no wait of its own": the resident's
  first ask is answered with the game, so the batch its arrival started paired them inside the server's hold.
- `.claude/LESSONS.md` (Tests), `docs/history/lessons.md`, `docs/decisions/2026-12-03-fairplay-two-guests.md`.

**Changed checks (old → new)**
- fairplay.spec "silent pool": `expect(Date.now() - started).toBeLessThan(4_000)` → `expect(c.code).toBeUndefined()`, `expect(r.code).toBeTruthy()`
  (the resident's first answer), `expect(await search(p3, c, 10_000)).toBe(r.code)` (was `search(…, 40_000)` for both, `rc === cc`).
- fairplay.spec, every `myId`: a bare `/api/me` in the page → `pageAccountId` (waits for the session cookie). No check removed.

**Tests (local, phone)**: silent pool 20/20 and boss guard 20/20 (`--repeat-each 20`, retries 0); typecheck clean. One boss-guard
fail in a 2-worker repeat was two copies of the same test sharing the file's admin email (`asServerAdmin`); CI never runs one file's
tests side by side, and on one worker it passed 20/20.

**For later (not swept here):** the same bare `/api/me` id read after `goto` is in friends.spec:23, public-profile.spec:59 and :738,
tower-party.spec:36, town-leave.spec:198, home-card.spec:47, account-delete.spec:13. Each should use `pageAccountId` when next touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRte9NrtQgEcR7kuF4Z
