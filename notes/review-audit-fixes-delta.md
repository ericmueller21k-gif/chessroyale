# Delta review: the fixes on the audit PRs #1243, #1244 and #1246 (Dec 4)

Fresh, read-only reviewer, full lane (sign-in, money, the engine server). I reviewed only the fix commits against the findings they
answer (brief: `notes/briefs/delta-review-audit-fixes.md`).

| PR | Fix commits | Verdict |
|---|---|---|
| #1244 accounts | 35bc19bb (R1-R6) | **merge** (D1 is an optional nit) |
| #1246 engine-small | 23d5a69f (E1, E2) | **merge** (E3, the container's redeploy, is still the director's at merge) |
| #1243 party pay | 192c3234, 32c869d3 | **fix first, docs and comments only** (D2, D3): no code change and no re-review needed |

## What I ran

Each fix head was checked out in its own scratch worktree.

- Typecheck: server (#1244); server and sim (#1246, since the sims import `engine-fake.ts`); core, server and app (#1243). All clean.
- `npx vitest run packages/server` on each head: #1244 140 files and 2,423 tests, #1246 140 files and 2,414 tests, #1243 140 files and
  2,412 tests. All pass. For #1243 I also ran `packages/core` with the app's `coin-screen`, `handbook`, `internal-handbook` and `tower-xp`
  tests: 42 files and 664 tests, all pass.
- Each fix reverted on its own, with just its new test run:
  - R1: `evasionAccount` passing `extra` back in place of `{ ...extra, link: false }`. The new `ban-sign-in` test fails because the
    evasion account is Cleo's own account.
  - R2: `link: !!email` in place of `googleVouches(…)`. The new R2 test fails because the old holder's Google account lands on Jo's account.
  - R3: a truthy `email_verified`. The R3 test fails because the string `"false"` links to Kim's account.
  - R4: `if (link)` in place of `if (kind === "google")`. The new race test fails because no `fairplay_identities` row exists for the
    Google id.
  - E1: main's `engine-fake.ts` with the new test. The test fails with 15 searches where 12 are expected.
  - #1243: `soloPayRoom` without the tower branch fails "SOLO_PAY's rooms" (`'party'` where `'tower'` is expected), and core's
    `play-coins.ts` from 6ad71b8a fails the strip's kinds test.
- A scratch script, not pushed, on the fake's `onQueue`, which the judges tests and sims use. Four 3-group requests at 0 give 4.05 s,
  8.1 s, 12.15 s out of time, and skipped. A fifth request at 12.5 s takes 4.05 s and is in time. A group starting exactly at
  `at + 12 s` is skipped and reported out of time (ms 12,000, `inTime: false`, which is what the `!skipped` term is for). A request whose
  first group starts 1 ms before the deadline runs that group and skips the other two.

## #1244 accounts (35bc19bb): merge

- **R1 is fixed at its cause.** The cause was that `signInBan` read the link from the browser's account while `evasionAccount` signed in
  from no account. Now `evasionAccount` passes `link: false`, so `googleLink` returns null there whatever `current` is. With `current`
  null, a guest merge can't happen either. That leaves two branches in `signInOnce`: a brand-new account, or `byIdentity`. `byIdentity`
  can only be found in a race with another tab signing in with the same Google id. That tab reads the same identities, so it is also
  refused (`banned`) or makes its own evasion account, and never makes an ordinary account. I walked all four kinds of `current`:
  - signed out, a guest, or an account with its own Google id: the link reaches the banned account, which is refused as itself;
  - an email-only account: no link, so `evades` and a new account.

  The admin's case is never rewritten. The email route passes `{}`, so it never links.
- **R2 (`googleVouches`) holds:**
  - Case: `cleanEmail` lowercases the address and `hd` is lowercased (tested with `Kim@Gmail.com` and `UNI.edu`).
  - Gmail spoofing: the `@` and the `$` anchor the domain, so `x@evilgmail.com` and `kim@gmail.com.evil.test` don't match.
  - Subdomains: `@` + `hd` must be the address's exact domain, so `jo@mail.uni.edu` with `hd` `uni.edu` doesn't link (tested).
  - `hd` that is missing, empty or not a string vouches for nothing.
  - Google's own guidance treats any verified address on a token that carries `hd` as authoritative. The rule here is stricter, and
    the decision note records that. A Workspace user whose address is on a secondary domain gets their own account, as on main.
  - It opens nothing an email code wouldn't. Gmail addresses aren't reused, and whoever runs a Workspace domain also receives its mail.
  - The `GOOGLE_ADDED` email follows `linking`, which now carries `link`, so nobody is emailed when nothing links (tested).
- **R3** is fixed as asked. See D1 for one remaining edge.
- **R4 is fixed.** `keptIdentities` now runs on every Google sign-in that lands on an existing account. I walked the retry: the link
  batch commits, the guest merge's guard fails, and the retry finds the account by its Google id and keeps the id. The extra cost is one
  small batch of `INSERT OR IGNORE … WHERE EXISTS (a banned or pooled case)`, which writes nothing for a clean account. The only path
  left without it is a retry that also fails (the request errors). The id is then kept at that Google id's next sign-in.
- **R5 and R6** are done. The comment and the area page name the third case, and the first error is logged once. D1 errors carry no
  addresses.
- Docs: `docs/areas/accounts.md` and the decision note match the code. `docs/rules/eric.md`'s ban rule is guarded by
  `ban-sign-in.test.ts`, which only gained a test. The existing sign-in-races tests gained `link: true` where they meant a vouched
  address. Their checks are unchanged, and one check was added (a verified address without `link` doesn't link).

### D1 (nit, optional; not needed to merge). `email_verified === true` reads a string `"true"` as unverified

`packages/server/src/api.ts:693`. Google's OpenID Connect reference types `email_verified` as a boolean in the ID token, and this route
reads the ID token from the token endpoint, so the code is right today. Google's tokeninfo endpoint and some of its doc samples use the
string `"true"`, though. If that form ever came here, every Google sign-in would read as unverified:
- no address would be adopted;
- nothing would link;
- `signInBan` would no longer see a banned account's address brought by a new Google account.

That last one fails open on ban evasion. Before R3, a string `"true"` counted as verified. `claims.email_verified === true ||
claims.email_verified === "true"` still refuses `"false"` and `1`, and costs nothing. The R3 test's `"true"` case would flip to
linking. This is the director's call; leaving it as it is would be fine.

## #1246 engine-small (23d5a69f): merge

- **E1 is fixed.** `ContainerQueue.search` now follows `engine/server.mjs` exactly:
  - The deadline applies only for a `within` above 0. The container's `typeof within === "number"` check matches the fake's
    `within !== undefined` for its type.
  - The cap is 120 s in both.
  - The boundary is the same: a search is skipped when its turn starts at or after the deadline, the fake's `start >= at + within`
    against the container's `Date.now() >= deadline`.
  - A skipped search takes no time on the queue, and `free` is left unchanged. That is also the moment the 503 goes out, which is how
    the test's mock container times it.
  - A search that starts in time runs to its end.

  The judge's real calls send `within: TIMEOUT_MS` (`ENGINE_SERVER.requestMs`), for one group (`serverScoreAt`) and for split groups
  (`serverJudgeAt`'s `Promise.all`). The fake hard-codes the same value in `onQueue`, so the rule is identical.
- **The "out of time" report matches too.** `onQueue` marks a request with a skipped group as not in time, including at the exact
  boundary. `serveAll` then answers null at `at + 12 s`, where the real Worker's race gives up and the 503 arrives later, unread. Once
  one group of a request is skipped, every group after it is skipped as well, as on the container. The new test also guards the
  Worker's side: if it stopped sending `within`, the mock container would search the fourth request and the test would fail.
- `Served.nodes` still lists a skipped request's groups. No sim adds those up as work done: `judge-marks.ts` reads only `groups` and
  `ms`. The sims typecheck with the new `number | null`.
- **E2:** 1.5 s gives B over 1.4 s of margin. The container test took 3.2 s here, well under its 20 s timeout.
- Docs: `docs/areas/engine.md`, the decision note and the fake's header say what the code does.

No new findings.

## #1243 party pay (192c3234, 32c869d3): fix first (docs and comments only)

- **P1 is fixed as suggested.** `soloPayRoom` answers `tower` for a tower party's floor, the room still wins over the tower, and `tower`
  gets its own kind and line.
- **Every user of `SoloPay` handles `tower`.** I searched server, app, core and anticheat:
  - `isSoloPay` (the stored read-back in `readPlayCoins`) knows it.
  - `COIN_NONE_LINES` is a `Record<CoinNone, …>`, and the typecheck enforces it.
  - `coinStripView` looks the line up by the kind.
  - The server reads `soloPay` only as true or false: `gameCoins`, xp.ts's `levelsWait` and its limit line, and lobby-do's boss-token
    skip (`!soloPayRoom(rec)`).
  - The app has no switch on the kinds.
  - anticheat's `"tower"` (in `boss-guard.ts`) is a `BossBattle` kind, a different type that this change doesn't touch.
- **The line is plain.** "Battle Tower floors don't earn coins." is a whole, plain sentence (`docs/rules/writing.md`). It's 37
  characters, under the strip's 44. It's true for every tower floor, because a solo floor is `device`. It matches the Handbook's new
  line.
- **P2 is done.** The decision note and `battle-tower.md` record Eric's Dec 4 call to keep the crates. The P3 pointer went into the
  decision note: "`soloPayRoom` and that test are where the rule flips back".
- **192c3234** changes "the host's device" to "one player's device" in `faq-content.ts`, and `docs/internal/handbook.md` changes with
  it. `internal-handbook.test.ts` and `handbook.test.ts` pass.

### D2 (docs, fix first). The accounts page still says a tower floor is `party` and lists four strip lines

`docs/areas/accounts.md:155` reads "a Boss Battle party's room and a Battle Tower party's floor (`party`)", and `:158-159` list the
strip's lines without "Battle Tower floors don't earn coins.". The PR edited this paragraph in 6ad71b8a, and the fix commit didn't
follow it. Scenario: whoever builds the solo-pay design's PR 3, where these rooms start paying again, reads the accounts page (each
area's truth). They take the tower to be `party` and look for that kind. They miss `tower`, which result rows store as
`coins.none: "tower"`, and the copy that now has its own line.

Fix: "…a Boss Battle party's room (`party`), a Battle Tower party's floor (`tower`)…", and add the fifth line to the list.

### D3 (comments, low; the same edit as D2). Two comments name the old kind

- `packages/core/src/play-coins.ts:13`, `SoloPay`'s doc comment: "(`party`: …; a Battle Tower party's floor too, Dec 4)".
- `packages/server/src/lobby-do.ts:994-995`, `soloPayRoom`'s comment: "a Battle Tower party's floor (`party` too)".

Both should say `tower`. They are the two places the P3 flip starts from.
