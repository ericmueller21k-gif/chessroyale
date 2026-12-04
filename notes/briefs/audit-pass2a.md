# Brief: the outside audit, pass 2a (auth, HTTP routing and gates; Dec 4): check each finding, fix the real ones

Same terms as notes/briefs/audit-pass1.md: Eric passed it along ("do nothing with it if nothing makes sense"), so each finding is a
claim to check against today's main first. Full lane (fair play, sign-in, stored data). Opus, xhigh.

The director's spot checks on main (Dec 4):
- 1 is real: `residents.ts:380`'s allowlist leaves out "/api/admin/residents/deep", and the `/deep` branch is at `:401`, so it can never
  be reached. Find out why no test caught it (fix the cause, not only the line), and check what the residents host does on the 404.
- 3 is real as written: `accounts.ts:1257` and `:1259` bind `r.team` and `r.avgScore` raw.

## The findings, as the auditor wrote them (shortened)
1. Critical. `residents.ts` `handleResidents`: the allowlist omits /api/admin/residents/deep, so GET and POST there return 404. So the
   1 v 1 deep checks (residentsDeepList, residentDeep) never run, and players pooled by 1 v 1 can't auto-release (decide.ts `poolRead`
   needs `g.deep` on solid pool games and waits while `deepWait` is pending). Fix: add the path; a test for GET and POST.
2. High. `api.ts` `withSecrets`: `.get().catch(() => undefined)` caches a failed Secrets Store read for 5 minutes over working values.
   With the Google or Resend keys missing, `signInRequired(env)` turns false on that instance, so `limitedGuest()` and `mayPlay()` let
   guests into ranked 1 v 1, Squads, the shop, the locker, the tower, the town and /api/engine/score; a failed ADMIN_EMAILS read locks
   admins out. Fix: keep the last good value per key, don't cache a failed read, and fail closed (503) on the gates.
3. High. POST /api/results checks only `placement` and `players`, then spreads the body into `recordResult`, which binds `team` and
   `avgScore` raw: up to 256 KB of text per row (JSON_BODY_MAX), 1,200 a minute a user. Fix: `team` only "w" or "b"; `avgScore` a finite
   number, clamped.
4. Medium. A cookieless GET /api/me makes a new user and session and runs `profile()` (about 10 reads), up to perIp 10,000 a minute,
   while `purgeIdleGuests` removes at most 100 every 15 minutes after 90 idle days. And `RateLimiter.prune()` in limits.ts scans every
   key on every new key once there are over 100,000 live in the window. Fix: a tight per-IP limit on new guests; bounded eviction or a
   throttled prune.
5. Medium. `index.ts` `squadsRoute`: /api/squads/party/:code and its /ws don't check `status.kind === "squads"`, unlike the boss, crowd
   and tower routes (index.ts:483), so another mode's party code works there, past its mode's pause check.
6. Medium. POST /api/engine/score parses an uncapped `request.json()` and runs `stockfishRefuses` before `engineCaller()` checks the
   caller; POST /api/1v1/judge reads all of `request.text()` before checking JUDGE_BODY_MAX. Fix: check the caller first and use
   body.ts's `readJson` / `readCapped`.
Also flagged for pass 2c: `duelRoute` passes `notBefore: Date.now() + delaySec * 1000` to `duelNext()` on every poll of
/api/1v1/play?ticket=…; check whether that resets a delayed player's wait each time.
