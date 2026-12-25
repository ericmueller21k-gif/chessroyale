# Accounts and sign-in

Lane: `hub`. What a profile shows is on [hub.md](hub.md).

## How it works today

- **A guest has no account where sign-in is set up** (Dec 14; [guests play only the bosses](../decisions/2026-12-14-guests-bosses-only.md),
  replacing Dec 2's limits): no `users` row and no session. GET/POST `/api/me` answers an empty profile made without the database
  (`guest-profile.ts`, id `guest`, name "Guest"); signing out answers the same. Where sign-in isn't set up (local, the e2e, staging) the
  first visit makes a guest account with a session cookie (`hc_session`, HttpOnly, 365 days), as before, with a profile and stats.
- **What a guest may play** (Dec 14): the first `GUEST.bosses` (3) bosses on the device alone, for a trial of `GUEST.trialMinutes` (15)
  counted on the device (app `trial.ts`, `brc.guestTrial`; `?trial=SECONDS` its test switch), then the trial-ended screen
  (`components/TrialEnded.tsx`), mid-battle too. Everything else shows greyed with the sign-up prompt (`signup-prompt.ts`), and a guest's
  end screen is one line, "Sign in to see your results.", with Sign up and Sign in. **The guest gate** (`guest-gate.ts`, in `index.ts`
  after the ban gate, before every `/api/*` route and WebSocket): a request without a signed-in session reaches only what core's
  `guestMayCall` names (`/api/auth/…`, `/api/me`, `/api/status`, `/api/problems` with errors only, an invite's GET `/api/lobby/CODE`) and
  the machines' routes (Stripe's webhook, `/api/admin/…`); every other answers 403 `{message: GUEST_LINES.account, signUp: true}`. Its
  session read is the ban gate's, kept (`ban-gate.ts` `sessionSignedIn`). The app asks nothing else (`account.ts` `api`), never polls the
  live line or calls the engine server for a guest, and never sends or keeps a guest's result. A guest session from before Dec 14 is
  refused the same way and ended by its next `/api/me`; the idle guests' purge erases its row.
  **Email choices** ([note](../decisions/2026-12-02-email-choices.md)): two boxes wherever the next step can make an account (the ways in
  once the age is answered, the question a sign-in waits on), sent with the code's check or Google's start, the first ticked only in the
  US (`/api/auth/config`'s `updatesTicked`); kept in `users.email_updates`, `email_offers` (NULL reads as no); Settings changes them for a
  signed-in account. Tests: `server/test/guest-limits.test.ts` (the gate, each locked route, nothing stored), app `guest-trial.test.ts`,
  `e2e/landing.spec.ts`.
- **The guest mark** (Dec 14, [note](../decisions/2026-12-14-guest-signup-count.md)): POST `/api/auth/guest-start`'s answer ("Play as a
  guest", not from a signed-in account) sets `hc_guest=1` (api.ts `GUEST_COOKIE`, HttpOnly, `GUEST.markDays` 30). A new account made while
  it's there, by email or Google, also counts `signupAfterGuest` in its INSERT batch (`SignInExtra.afterGuest`); every sign-in (`signInAs`)
  clears it. An unverified mark: it feeds only that count. Never set or read in the EU, the EEA, the UK, Switzerland or France's overseas territories, nor where the
  country is unknown (`GUEST.markNotIn`, `request.cf.country`: api.ts `guestMarkHere`; consent rules for device storage). Tests:
  `funnel.test.ts`, `sign-in-races.test.ts`, `e2e/landing.spec.ts`.
- **Every sign-in gets a new session** (Dec 3, the accounts audit; [note](../decisions/2026-12-03-new-session-at-sign-in.md)): the
  browser's old session ends at every sign-in, whatever account it lands on, so a cookie copied before someone signs in is worth nothing.
  **Sign out everywhere** (Settings → ACCOUNT, POST `/api/auth/logout/everywhere`) ends every session of a signed-in account, this
  browser's too (it becomes a new guest); a guest sees it greyed.
- **Two ways to sign in:** Google, and a code sent by email (Resend). No passwords. A code works for 10 minutes and once, needs 30 s
  between resends and 5 sends an hour per address (`SIGN_IN`). One statement checks a code and uses a right one up, so checks at once
  can't share a code or get extra guesses. Likewise one statement checks the resend gap and the hour's count and records the send, so
  starts at once send one email ([docs/decisions/2026-10-16-integrity-followups.md](../decisions/2026-10-16-integrity-followups.md)).
  **Since Dec 3** (the accounts audit, [note](../decisions/2026-12-03-signin-codes.md); its review,
  [note](../decisions/2026-12-03-long-codes.md)): while a code is live a request emails the same code again, never a new one, and the
  hour's fifth send keeps it working until the hour is up (asked again, the answer is `{ok, sent: false, message}`: no email, the app asks
  for the code). A code has no tries of its own: **10 wrong codes an address a day** are all a 6-digit code may be tried with, and the
  10th ends the live one. For the rest of that day every code emailed is **long** (10 of Crockford's 32 letters, emailed as `ABCDE-FGHJK`,
  `code_long`; the start answers `long: true` and the app's field takes it, pasted or typed), and a wrong code never ends a long one (it
  isn't even written). The 6-digit code the 10th ended is replaced at the next request whatever the hour's count. So nothing a stranger
  does locks the owner out. A guess at a 6-digit code is about 1 in 100,000 a day per address; a long code's guesses are bounded only by
  the request rate (about 1 in 1.1×10^15 each), and each refused one is counted for ops (`signin.longWrong`, a log line per 1,000:
  `longCodeRefused`). The code field takes either form (a letter, or more than 6 characters, reads as long), a refused check answers
  `long: true` while the live code is long, and the code view has "Send a new code" (greyed for `resendSeconds` after a send). 5 requests a minute per caller's address at the
  edge (`SIGNIN_LIMIT`, never stored; staging has no sign-in, so none there); Turnstile on the start once `TURNSTILE_SITE_KEY` and
  `TURNSTILE_SECRET_KEY` are set (off until then; DEPLOY.md), its token solved on this site (siteverify's `hostname`); `PAUSE_SIGNIN`
  rests every way in. **Throwaway addresses** (Dec 17; [note](../decisions/2026-12-17-throwaway-emails.md); `throwaway-emails.ts`): an
  address at a domain on the bundled disposable-email-domains list (`throwaway-domains.ts`, 11,752 domains, written by
  `scripts/throwaway-domains.mjs`), or under one, that no account has yet gets no code: the start answers 400 with "We don't accept
  throwaway email addresses. Please use another email address." (after the caller's limit and Turnstile), and a check of a code sent
  before that answers the same, spends the code and makes nothing. So no new account, and no new way in, by a code to one; an account
  that has one keeps signing in with it. The domain is read as a host name (`mailDomain`: a look-alike spelling such as a fullwidth
  letter, an ideographic full stop or a trailing dot is the same domain), and every sign-in takes a plain address only (`cleanEmail`
  refuses `( ) < > [ ] \ , ; : "`: Resend reads "Name <address>", so "x<y@mailinator.com>" would be one address here and another there). **Privacy
  relays are never refused** (`PRIVACY_RELAYS`: Apple's Hide My Email, DuckDuckGo, Firefox Relay, Proton Pass, SimpleLogin), whatever
  a refreshed list says. Google isn't checked: a Google account made with a throwaway address makes its account and brings that address
  (`adoptGoogleEmail`, the one other place an account gets an email), one account per Google account. Tests:
  `server/test/throwaway-emails.test.ts`; `e2e/age-gate.spec.ts`, "a throwaway address (Dec 17)…" (a code from before the block refused
  by the real server, a look-alike spelling too, the line in the sign-in box). Codes are stored as an HMAC under `SIGNIN_KEY` (else `RESEND_API_KEY`) with the seed that makes them again (only
  with the key); session tokens as SHA-256 (random 32 bytes: nothing to guess). Google's ID token comes straight from Google's token
  endpoint over TLS; `aud` is checked and the email used only when Google marks it verified. **A Google account added** to an account
  that signs in by email emails its owner (`GOOGLE_ADDED`); Sign out everywhere doesn't remove it (removing a way in from Settings is
  still to come). **Google after an email sign-up** (Dec 4, the outside audit's finding 4,
  [note](../decisions/2026-12-04-audit-accounts.md)): a Google account new to us whose verified email is an account's with no Google
  account yet signs in to that account and is linked to it (`googleLink`; the owner is emailed as above), when it signs in signed out, as a
  guest or from an account that has a Google account of its own (the same as signing out first). Before, it made a second account. It
  links only when Google is the address's authority: a Gmail address, or one in the Workspace domain the token's `hd` names
  (`googleVouches`, the review of #1244). A Google account made with any other address (a school's, Yahoo's) gets its own account as
  before, because that address may have changed hands since Google checked it, and an email code would catch that. The address counts as
  verified only when Google sends a real `true`. Signed in to an account without Google, adding one still attaches it to that account, and
  an account that has a Google account keeps it (another Google account with its address is its own account). `signInBan` checks the
  account a link would reach as the one signing in, and the account evasion makes (`evasionAccount`) never links, so a banned account's
  admin ban is never written over as evasion. **A guest never signs up in place** since Dec 14: the API passes only a signed-in account to a sign-in (`joining`), so a guest's new
  email or Google id makes a new account, counted as a sign-up. signInOnce's guest branch (its session delete and its
  `signupAfterGuest` count) is deleted ([note](../decisions/2026-12-14-guest-signup-in-place-deleted.md)); a signed-in account adding its
  first email or Google id keeps its other devices' sessions. **Two tabs at once** (Dec 4): adding an email or Google account only fills an empty one (each
  batch starts with a guard on the row, `stillSo`); a sign-in whose batch fails runs once more on the row as it is now, as if it had
  come second (`sign-in-races.test.ts`, "two tabs adding two different Google accounts…" and "…email addresses to a Google account…").
- **The age gate** (Oct 16; [docs/decisions/2026-10-16-age-gate-and-real-money.md](../decisions/2026-10-16-age-gate-and-real-money.md);
  since Nov 12, [2026-11-12-signin-without-age.md](../decisions/2026-11-12-signin-without-age.md)): 13 or older for an account
  (Eric). The sign-in box has **Sign in** first, with no question, and **Sign up** below it, which asks "when were you born?"
  (a month and a year, nothing chosen, no age mentioned) before the account is made.
  - The app works the answer out (`oldEnough` in `packages/core/src/age-gate.ts`, whole months) and posts only
    `{oldEnough}` to POST `/api/auth/age`. The birth date is never sent or stored.
  - **Old enough:** the cookie `hc_age=ok` lets this device make an account (or sign in to one that never answered) once,
    within `AGE_GATE.answerMinutes`. Each sign-in's start (an emailed code, the trip to Google) gives an answer that time
    again, so it can't run out halfway. The sign-in uses it up and sets `users.age_ok_at` (the first time only).
  - **No answer on the device:** the server decides once it knows who is signing in (the code checked, or Google's callback).
    An account that has answered (`age_ok_at` set; or, for an identity new to us, the signed-in account it would join) signs
    in with no question. Anything else (an email or Google account with no account yet, an account from before the question)
    is asked first, with nothing made, moved or signed in: the email's check answers 403 `{askAge, message: AGE_STEP_LINE}`
    and keeps the code live (`verifyEmailCode(…, keep)`); Google's callback sends the page back with `?signin=age-google`. The
    box asks; the answer finishes it: the same code sent again (nothing typed again), or Google once more (one more pick of the
    account; nothing about the Google account is kept before the answer). `signInIfAnswered`, `answeredSignIn` in
    `accounts.ts`; the app's `pending` sign-in in `account.ts`.
  - **The landing's one box (Dec 4; [2026-12-04-landing-review-fixes.md](../decisions/2026-12-04-landing-review-fixes.md)):** on a
    device that hasn't answered, a tap on Google or "Email me a code" shows the question before anything is sent (`SignIn`'s
    `askFirst`; the ways in stay drawn, unseen, so the email typed is kept). Old enough: the code is sent or Google opens. "I already
    have an account" under it goes on without the question, as Sign in does (the server asks later if there's no account). Settings
    and a guest's profile keep Sign in and Sign up.
  - **Too young with a code waiting** (the question the server asked after the code): the app posts `{oldEnough: false, email, code}`
    and the server deletes that `email_codes` row at once, only when the code is the address's live one (`forgetEmailCode`); the
    answer is the same whatever it finds. Tests: `server/test/age-gate.test.ts`, "too young with a sign-in by email waiting";
    `e2e/age-gate.spec.ts`, "too young after …".
  - **Too young:** `hc_age=under` (HttpOnly, `AGE_GATE.tooYoungDays`) and the app's `brc.tooYoung` flag, each putting
    the other back. Every sign-in step refuses that device (email start and verify, Google start and callback), and no
    later answer replaces it. Any `hc_age=under` in a request counts (`ageAnswer`), however many `hc_age` it carries.
  - **Its guest:** the default name and icon (reset at the answer; a guest's PATCH `/api/me` refused; "Edit name &
    icon" hidden). No sign-in prompts: the landing says "Online play needs an account". The feedback sheet sends a bug
    report with no note (`problems.ts` drops a guest's). Someone already signed in on that browser keeps all of these
    (`youngGuest` in the app).
  - "Delete account" keeps the flag.
- **Buying coins has its own age question** (Nov 26, payments PR 6; [payments.md](payments.md), "Who may buy"): not the gate's. At the
  first Buy the device asks a birth month and year and posts only the band (`users.buy_band`: under-16, 16-17, 18+; `buy_band_at`):
  under 16 never buys, 16-17 at most $50 a month, an under-18 band asked again after 6 months. A closed account (`closed_at`) can't
  buy; its sign-in refusal comes with PR 9 (a TODO in `api.ts`).
- **Nothing of a guest's carries to an account** (Dec 14): a sign-in joins only a signed-in account (`api.ts` `joining`): a new identity
  attaches to the account you're signed in to, or makes a new one; one that already belongs to an account switches you to it. A guest
  session (from before Dec 14, or where sign-in isn't set up) signs in as if signed out: the browser gets the account's session, and the
  guest's row is left alone, nothing of it moved (the idle guests' purge erases it). **The guest merge is deleted** (Dec 14;
  [2026-12-14-guest-merge-deleted.md](../decisions/2026-12-14-guest-merge-deleted.md)): until #1415 it moved a guest's results, items,
  coins, crates, tokens, ranks, climbs, reports and fair-play and chat files to the account it signed in to, in one batch, and deleted
  the guest. Rows it wrote stay as they are (the ledger's `merge` ops, which `owedLevels` still reads so a level is never paid twice;
  fair play's "guest …" and chat's "merged" log lines). Tests: `accounts.test.ts`, "signing in: attaches to the guest, or switches to the
  existing account as if signed out…"; `sign-in-races.test.ts`, "signed up by email, then Google…"; `rewards.test.ts`, "level rewards after
  a guest's merge from before Dec 14…".
- **Beta testers** (Dec 23, [note](../decisions/2026-12-23-beta-testers.md)): an admin adds an email on `/admin/testers` with its coins
  (`TESTERS`) and a note; the account with exactly that address is marked and paid once ever, at once or as it signs in (`joinTester` in
  `signInAs`; a failure never stops the sign-in, and the next one tries again). The mark is in `testers` alone, never in a player's answers
  or download; all it opens is Auto chess against people (`isTester`, asked at each search). Remove or deleting the account leaves a paid row's hash only. Tests: `testers.test.ts`, `e2e/testers.spec.ts`.
- **Sign-in buttons appear only once their secrets are set** (`/api/auth/config`): `GOOGLE_CLIENT_ID` /
  `GOOGLE_CLIENT_SECRET` for Google, `RESEND_API_KEY` for email. They live in the account's Secrets Store (bound in
  `wrangler.jsonc`, `secrets_store_secrets`); `withSecrets()` reads them from the store or as Worker secrets.
- **The database** is Cloudflare D1. The schema is made at runtime (`CREATE TABLE IF NOT EXISTS`, once per Worker
  instance; later columns by `ALTER TABLE` migrations that tolerate re-runs), so a deploy needs no migration step. One
  run per instance (requests meanwhile wait for it), in 4 round trips after a schema change, 1 on a current database
  (`ensureSchema`; `schema-fast.test.ts`; [2026-11-10-schema-fast.md](../decisions/2026-11-10-schema-fast.md)). Only "no such
  table" on the version read means a fresh database: any other failure there fails the request, and the one-at-a-time fallbacks run
  only for a statement D1 refused (`refusedStatement`, Dec 18; [2026-12-18-schema-run-overload.md](../decisions/2026-12-18-schema-run-overload.md)). Check
  new SQL on the local D1 too: it refuses some that node:sqlite takes (more than 5 UNION terms, `pragma_table_info(col)`).
- **Results.** The server records online matches when a lobby reaches results, for every connected player with an
  account (`results.ranked` says whether it counts for ranking). The browser posts solo matches (`online = 0`): the
  browser's word, so they never count for ranking (even the ones from before Oct 7, stored with `ranked` NULL) nor
  toward "Boss tiers beaten" (docs/decisions/2026-10-16-server-side-rating.md). Each
  result keeps whether its player had the eval bar on (`results.eval_bar`, NULL from older apps; see [hub.md](hub.md)).
  A fight against the Hidden Boss keeps how many of his forms it beat (`results.forms_beaten`, 0 to 3 in RECLUSE_FORMS' order; Nov 26):
  the forms that fell, by core's one rule `recluseFormsAt` (the form he's in, plus one once it has fallen: a leaver in the child's fall
  beat 1), set where the result is made (lobby.ts `formsBeaten`; solo `soloFormsBeaten`, called by App.tsx `soloResult`), held by
  `recordResult` to what the row can be (won: 3; else at most 2); NULL on every other row and his older ones (an abandoned or forfeited
  solo fight too). Tests: `accounts.test.ts`, `recluse-online.test.ts`, `app/test/solo-forms.test.ts`.
  Each online fight against him is also one row of its own (`recluse_fights`, naming nobody) with its people beside it
  (`recluse_fighters`: account, seat, rating at the start; Dec 14, [bosses.md](bosses.md), "His measuring stick"): the download's
  `hiddenBoss` lists the player's fights, deleting the account deletes its `recluse_fighters` rows (the fight's own row stays, its
  numbers naming nobody). A guest gets no `recluse_fighters` row and nothing of it carries to an account (Eric, Dec 14:
  [no guest carry-over](../decisions/2026-12-14-no-guest-carryover.md)).
- **A solo game left after `SOLO_ABANDON.minMoves` (10) of your own moves is a loss** (Nov 22; [2026-11-22-solo-abandon.md](../decisions/2026-11-22-solo-abandon.md)): the app says so once at that move (`POST /api/xp/solo/real`; never a tower floor or a test game); a real `solo_games` row with no result is written as a loss (last place, `abandoned`, no XP or rewards: `xp.ts abandonStatements`) at the next solo start (a second tab's, a tower floor's too: one open solo game per account; an email sign-in in a second tab too), the app's load (`POST /api/me?settle=1` since Dec 3: never a GET, which a link from another site can send; unless another tab played it in the last `liveMinutes`) or any profile read `staleHours` after it began. A guest joining an account has its real game recorded first (accounts.ts `signIn`).
  Once per game (`results.solo_game` guards the loss and a late result); the mark is sent again at each turn until answered. A finished game's result is kept on the device (`brc.soloUnsent`) from the moment it's decided (`SoloMatch.decided`, worked out at every update once the runner has placed everyone, or you in Classic once you're out: before any end moment, a boss's fall, the final's last move, phase 2's end; the page going once a boss battle or a 50 v 50 is over but not yet ended (a deciding move's reveal, a strike due after it, his last move shown) ends it first: `endOnHide`), posted (`keepalive`) at the result screen and kept until a 2xx or a 4xx other than 429; sent again (`resent`: no time XP) at the next start, load, sign-in or sign-out, or before another game's result takes its place, and named to every read and start (`unsent`) so none records it as left.
  Its `at` marks a post maybe on its way (none once one fails): the load and a start don't send it again under `resendAfterMs` (15 s). A start waits for the last result's post. Tests: `server/test/solo-abandon.test.ts`, `app/test/{solo-abandon,solo-decided,solo-cut-out,account-load}.test.ts`, `e2e/xp.spec.ts`.
- **Resume or Forfeit** (Nov 22, step 2; [2026-11-22-solo-resume.md](../decisions/2026-11-22-solo-resume.md)): a solo boss battle (Boss alone, a Solo raid; not the Hidden Boss or a test game) is kept on the device as a tower floor is (`solo-kept.ts`, `brc.soloKept`: the snapshot, your moves, your turn's time, the account, the game and battle ids) from your first move to its decision, with your move as it's accepted (in a Solo raid with the bots' picks planned by then, `pending.picks`: a rejoin plays the crowd already on screen), a power-up as it's used and a timed moment's time and your inputs (the Dodge, the Rush, Lights out: `KeptGame.moment`): kept before they show, at every update and each beat a moment shows by the clock (keep before show, `SoloMatch.show`: the third review of #885). The load names it (`POST /api/me?settle=1&resume=<id>`: never settled unless stale; `soloOpen` says if it's still open), and the card (`GameInProgress.tsx`, on the load and as Boss Battle opens) offers **Resume** (the same game id, checked again) or **Forfeit** (`POST /api/xp/solo/forfeit`, a loss past 10 moves, and a life in the dungeon for a minion's fight, Dec 22; under it, dropped). A start with one kept asks "Forfeit your game in progress?" (a tower floor's at the clerk). Two tabs: the kept game names the tab playing it (`tab`); a Resume claims it at the tap (`takeKeptSolo`: the game as kept then), a tab that lost it stops ("Played in another tab.") at its next keep, before it shows anything new (a resign keeps first), and Resume and Forfeit are refused once its result waits unsent (never for another tab's live note: a page killed without `pagehide` leaves one behind); a card on screen follows other tabs' `storage` events. A battle decided any way (`noteEnded`) drops its kept game. A Resume tap starts the game or says why: a load that fails says "Couldn't load the game.", a second tap meanwhile is the same Resume, and a reload `stale.ts` makes for a missing file goes on in the page it loads (`noteResuming`, this tab's `brc.resuming`, taken once within a minute: never the card again; [2026-11-23-resume-race.md](../decisions/2026-11-23-resume-race.md)). Tests: `app/test/solo-resume.test.ts`, `app/test/stale.test.ts`, the server's `solo-abandon.test.ts`, `e2e/xp.spec.ts`.
- **XP and levels** (Nov 9; [2026-11-09-xp-rules.md](../decisions/2026-11-09-xp-rules.md), [storage](../decisions/2026-11-09-xp-storage.md),
  [the box](../decisions/2026-11-09-xp-box.md)): every counted game's XP is decided on the server (`server/xp.ts` `grantXp`, the rules in
  core's `xp.ts`, the numbers `XP` in settings.ts) and granted through the ledger (asset kind `xp`, the wallet's `xp` column), once per game
  per player. 10 XP a whole minute you played (up to 30), +50 a win, from 10 of your own moves (every turn you took: a pick, a
  turn you called the God King to play, a turn Hollow's dark ended at your last wrong try; never a missed one: core's `ownMoves` on a
  device, the match room's `lock` online, Nov 21: [2026-11-21-xp-king-turns.md](../decisions/2026-11-21-xp-king-turns.md)); none for leaving, a test game, a banned
  account, or a guest where sign-in is set up. Your level is 1 + XP ÷ 500 (`levelOf`; 1,000 until Nov 20: [2026-11-20-levels-500.md](../decisions/2026-11-20-levels-500.md)). Each result row keeps the game's `play_ms`,
  `moves` and its XP (`xp_before`, `xp_parts`, `xp_none`); a solo game is timed by the server between `POST /api/xp/solo/start` and its
  `POST /api/results` (table `solo_games`); a solo result it never timed earns nothing, a solo win needs 5 of its minutes, and solo time
  XP is capped at `XP.soloMinutesPerDay` (120) minutes an XP day. **Since Dec 3 a solo result pays only on a game the server replays**
  (the money review's issue 1; [2026-12-03-solo-check.md](../decisions/2026-12-03-solo-check.md); chess's `checkSoloLog`, `SOLO_CHECK`):
  the start names its mode (`solo_games.mode`; a mark keeps it), the result carries `log` (SoloMatch's `soloLog`: your turns, and for a
  50 v 50 or a boss battle every board it was played on and your side), and the server pays nothing ("No XP: we couldn't check this
  game.", `XpNone` "unchecked": no XP, coins, daily reward, levels, quests, and a result row with 0 moves, so no Welcome Crate) unless every
  move is legal, no move follows the board's game's end (the third repetition, fifty moves, too little material; in a Chess960 game as
  `gameEnd960` ends it), no power's change brings back a position the game had, no base leaves the pieces and the side to move as they
  were (a pass keeps the repetition count going through it), the mode is the start's and the server's clock allows
  `SOLO_CHECK.minMsPerTurn` a turn. Your moves count where a board holds their position (one turn a position); a win stands where a
  board shows your mate or the battle's move cap (a 50 v 50's limit, after Black's move 60 counted from the plies played), a power's
  change never counted as a move. Classic has no boards: no position may come three times among its turns, and it never pays a win (the
  review of #1192: [2026-12-03-solo-check-tied.md](../decisions/2026-12-03-solo-check-tied.md); its delta review:
  [2026-12-03-solo-check-delta.md](../decisions/2026-12-03-solo-check-delta.md)). **Still open:** the check stops a record that isn't
  shaped like a game, and any record that passes, made up or recorded from a real game, can be sent again; so since Dec 3 a solo result
  pays only a small allowance of coins (none Dec 3 to 5) and its levels wait (`SOLO_PAY`, below). A test server's `?xpgame` game keeps the device's move count. Fair play's
  boss results guard keeps what the device said. A friends' lobby's win pays once an XP day per opponent, and since Dec 23 a private room's time XP is capped at `XP.roomMinutesPerDay` (240) minutes an XP day ("Daily limit"; its time legs' source is `room`; [2026-12-23-pvp-pay.md](../decisions/2026-12-23-pvp-pay.md)). A match that rested on one device's word (Nov 10: a host scoring alone, a boss move nobody checked) pays as a solo game, under both solo caps; in the Hidden Boss's phase 2 online, a move of his from a device or the server's quick move does so for its board players only (`phase2Unvouched`, Nov 13). A Squads squad on its own party's devices' word (a lobby of one party and bots) isn't solo-capped for XP: since Nov 25 only its coins go the solo way (the review's m2; Play coins, below). Merging a guest adds its XP; deleting closes it in the ledger; the download has it all.
- **Play coins** (Nov 25; [2026-11-25-play-coins.md](../decisions/2026-11-25-play-coins.md); the rules in core's `play-coins.ts`
  `gameCoins`, the numbers `PLAY_COINS`; the payments design's section 6): every counted game pays coins with its XP, in `grantXp`'s
  own batch (`server/play-coins.ts`): `coins:<game>:<ledger id>` (reason `play`: 1.8 of XP's minutes, at least 1 online, until the XP
  day's 300) and `coinsbonus:<game>:<ledger id>` (reason `play-bonus`: a win 15, a ranked draw 5, a 50 v 50 team's top 3 +10, Squads
  40/25/15/5, by the day's steps: full to 150 earned, half to 350, a quarter to 550, none past; 600 a day at most from these games, and games on one device's word add up to 30 more: SOLO_PAY below). Each op's guard
  reads the XP day's totals in the same statement (the ledger's own sums, from `xpDayStart`, no table of their own), the play op the
  day's 300, the bonus op the day's paid bonus as read and, with a win, XP's win op (its friends'-lobby rule); one refused (a game
  landing at the same moment) is worked out again and tried alone (up to 4 tries in all with these guards, then one more with the bonus
  held to the day's 300 only, then logged): never past 300; in a burst of many games of one account at once, some may be paid at an
  earlier step and the last ones may get nothing. A D1 failure settling them throws, so the room tries the grant again, paying once
  (ranked: 3 tries at once, then the room's retry from its kept ranks; Squads and 50 v 50: held up to `MATCH_SAVE.strictMinutes`). A
  game the code before Nov 25 paid coins for (`ranked:<duel id>:<color>`, a Squads reward's coins leg) pays none again. XP's eligibility, plus none while fair play holds the
  player (review or banned: `held`). Solo (and an online game on one device's word, a Squads squad on its own party's devices' word
  too): the minutes XP paid under its solo cap, no minimum, no bonus. **A game whose pay rests on one device's word pays from a small
  allowance only** (Dec 3, Eric's option 2, none; Dec 5, Eric, up to `SOLO_PAY.coinsPerDay` 30 a day: `SOLO_PAY` in settings.ts,
  `XpGame.soloPay`; [2026-12-03-solo-pays-little.md](../decisions/2026-12-03-solo-pays-little.md),
  [2026-12-05-solo-coins-small.md](../decisions/2026-12-05-solo-coins-small.md)):
  every result `POST /api/results` takes (`device`: Solo, a Solo raid, Boss alone, a boss in his home, a tower floor played alone), a
  Boss Battle party's room (`party`), a Battle Tower party's floor (`tower`), the Hidden Boss's room (`room`, Dec 4: until our server plays his
  first phase; the outside audit's finding 1, [2026-12-04-audit-party-pay.md](../decisions/2026-12-04-audit-party-pay.md)) and a boss raid
  whose seats were all one account's (`alone`; lobby-do.ts `soloPayRoom`, keyed to the room's kind, never to `unvouched` in general). All
  these kinds share one allowance: `coins:<game>:<ledger id>` with reason `play-solo` (apart from the day's 300), the solo rule's coins
  (1.8 of the minutes XP paid, no minimum, no bonus) held to what's left of the XP day's 30, its guard reading the day's `play-solo` sum
  in the same statement (and, where XP's solo cap timed it, its XP time op); never boosted, so no boost minutes go. Its coins answer
  `soloPay` with the kind and `today.solo` (the day's allowance used). The strip shows the count with "Solo games earn up to 30 coins a
  day." ("Boss battles with friends …", "Boss raids on your own …", "Battle Tower floors …", "This boss fight …") in the parts' place,
  or, once the day's are used (the game that uses them up shows its count with it), "You've earned today's 30 coins from solo games."
  ("… 30 coins, shared with solo games." for the rooms), each with an (i) whose tap (the whole strip) opens the app's normal card (`fd-sheet su-card`, never the blue window): coins can be bought with real money and
  such a game can't be checked, so it pays a little (core `SOLO_COIN_LINES`, `soloCoinInfo`; `CoinStrip.tsx` `SoloCoinInfo`). 0 turns it
  off: the coins answer `none` with the kind and the strip's Dec 3 lines ("Games on your device don't earn coins.", …), with the (i)
  in its "don't earn coins" form (so does a row saved Dec 3 to 5). A game that paid none with the day not full (under a counted
  minute) says "This game was too short to earn coins.", with no (i), and Santa's and the Snowman's matches have none (`refereed`).
  XP, the daily reward and quests as before. `tokensPerDay` is 0 and only 0 is built (`satisfies 0` in boss-tokens.ts fails the typecheck
  on any other number until its guard is written). The grant answers `XpGrant.coins` (core's `PlayCoins`: play, bonus, the bonus's parts as earned, the step, the
  day's totals, or why none) and the result row keeps it (`results.coins`, JSON; NULL before Nov 25 and while rewards are paused), so
  `GET /api/xp` answers it. Ranked's own coins and Squads' placement coins are gone ([ranked.md](ranked.md), [squads.md](squads.md)).
- **The coin boost and the Crate Bonus** (Nov 26; server `coin-boost.ts`; [shop.md](shop.md)): the wallet's `boost_crates`, `boost_minutes`, `crate_bonus`, moved only by the ledger (kinds `boost_crate`, `boost_min`, `crate_bonus`; erased and downloaded with the wallet). A daily's completion op carries its drop's leg (rolled from the op's key); `boost-open:<ledger id>:<request>` opens a crate; `boost:<game>:<ledger id>` (reason `coin-boost`, after the game's coins settle, guarded by the minutes left and the coin ops' amounts; refused, worked out again up to 3 times) pays a game's extra once; `lvlbonus:<level>:<ledger id>` (reason `crate-bonus`) doubles a paying level's crates beside its `lvl:` op. The grant answers `PlayCoins.boost` and `XpRewards.doubled` / `QuestPaid.boost`, `crateBonus`.
- **The Battle Tower's Tickets** (Dec 5; server `tower-shop.ts`; [battle-tower.md](battle-tower.md), "Tickets and the seal's shop"): the wallet's
  `tickets` and the items you carry (`tower_items`, a count per item), moved only by the ledger (kinds `tickets`, `tower_item`; erased
  and downloaded with the wallet and the tower's store). `tower-tickets:<floor's fight id>:<ledger id>` (reason `tower-floor`) pays a floor won
  once (the seal's counter, `tower_shop.roll`, moves with every floor's end since v2, Dec 7, outside the ledger, and so do the spots bought
  at it, `tower_shop.shelf`, Dec 8); `tower-buy:<ledger id>:<request>` (reason `tower-shop`) is a buy and `tower-sell:<ledger
  id>:<request>` (reason `tower-sell`) a sale back to the seal for half its price, only in a climb (Dec 8). `tower-start:<run id>` (reason `tower-start`, Dec 8) pays a climb's
  `TOWER_SHOP.startTickets` once, on the first visit to the seal once it has won a floor (server tower.ts `payStartTickets`): keyed by the
  run, so a climb is never paid twice. `tower-end:<run id>` (reason `tower-end`, Dec 8)
  takes the tickets and `tower-end:<run id>:<item>` each item held when that climb ends, however it ends, in the batch that ends it (server
  tower.ts `endHoldings`; ledger.ts `zeroStatements`, `zeroItemStatements`: one leg of minus the balance as the statement reads it, none when
  it's 0), so tickets and items last for one climb.
- **The day streak** (Dec 3; `core/streak.ts`, `server/rewards.ts` `payStreak`, `STREAK` in settings; [decision](../decisions/2026-12-03-day-streak.md)): the XP days in a row
  with a `daily:` op, one miss in any 7 forgiven, two in a row end it; no table of its own. Read oldest first (`streakDays`, Dec 6, the audit's
  item 10): a second miss inside a week ends the streak, and the next day played starts a new one at 1. Day 3 of each week pays a crate key, day 7 a boss crate pick
  (`streak:<day>:<ledger id>`, reason "streak", one op a day), right after the game that paid that day's daily reward, so never twice. `/api/me` sends
  `streak` (today's and the longest; one read beside the others), the public profile `bestStreak`; the result's rewards `streak` (its days, key, pick).
  A day a game on one device's word paid (SOLO_PAY) counts, but its prize waits like its levels: games that earn full coins pay those owed, oldest
  first, `SOLO_PAY.waitingPerGame` a game (`payStreak`; the device card's `streak.wait`, via `streakWaiting`); only days from `STREAK.prizesFrom`
  owe one ([decision](../decisions/2026-12-03-streak-prizes-wait.md)). Tests: `server/test/streak.test.ts`, `core/test/streak.test.ts`.
- **The daily reward and level rewards** (Nov 9, phase 2; `server/rewards.ts`, decisions `2026-11-09-xp-phase2-*.md`): the XP day's first
  counted game with `XP.dailyMinMoves` (15) of your own moves (solo: also 3 minutes of the server's time) pays +200 XP ("Daily reward
  +200" in the box) and a Winter Crate, once a day (`daily:<day>:<ledger id>`), and a game pays at most one: its guard looks for a
  daily reward naming the game, so a grant tried again on the next XP day (a ranked room's retry, a Squads reward written again) pays
  none and answers the one it paid (Nov 25, the delta review's N1). Every other level reached (2, 4, 6, …; `XP.levelRewardEvery`, since Nov 20's levels of 500) pays a Winter Crate and a crate key
  (`XP.levelCrates`, 2 until Nov 18), every 20th (`XP.bossCrateEvery`, 10 before Nov 20) also a boss crate to pick (`wallets.boss_picks`),
  once per level (`lvl:<n>:<ledger id>`): a counted game pays the paying levels it reached and `SOLO_PAY.waitingPerGame` (2) owed from
  before it, lowest first, less what it paid already (a replay pays nothing more; the review of #1204, S2, Dec 3; at most 20 a game).
  **Levels wait** after a game whose pay rests on one device's word (`SOLO_PAY.levelsWait`, Dec 3): its grant doesn't call `payLevels`, so
  they stay owed for the games that earn full coins (not those on one device's word, though they pay a few coins since Dec 5), and its rewards name the paying levels it reached (`XpRewards.wait`: `waitingLevels`, read
  as they stand), which the card shows as its title and "The crate and key from leveling up come with your next game that earns full coins."
  (core's `waitLine`), or "within your next N games" when more wait than a game pays (`wait.games`). The ledger's older
  `level:<n>` ops are levels of 1,000: counted as today's by reward, the nth crate and key and the nth pick (`paidLevels`), so none is
  paid again ([2026-11-20-levels-500.md](../decisions/2026-11-20-levels-500.md)). Both go through the ledger in the game's XP grant; what a game paid is kept on its result
  (`results.xp_rewards`) and shown on a card once the end screen's sequence ends (`components/RewardBox.tsx`; on the end screen only the crates and keys: the bar shows the level and the rows the quests, Nov 20). Since Nov 22 the card is centered in the crate screens' blue window and pops in as a crate's reveal, the crate and key big with their counts, and waits for you: **OK** (Escape, a tap outside) and **Go to inventory** (with a crate on the card and a key held, **Open it now**, at that crate's page: Dec 23), which opens your inventory (the shop screen's own Crates, Locker and Shop tabs, `components/InventoryLayer.tsx`) as a layer over the screen you're on: nothing under it unmounts (a Battle Tower run, a party), its Back, Escape or the phone's back gesture return you there, and if that screen moves on, the layer goes with it ([2026-11-22-inventory-layer.md](../decisions/2026-11-22-inventory-layer.md)). `PAUSE_REWARDS` grants
  nothing ("Rewards are paused for a moment."). Deleting closes the crates and picks; the download has them. A level
  a guest merged in before Dec 14 was paid counts as paid for the account (`owedLevels` reads the old merge's ledger legs; Nov 10: it was paid again).
- **Quests** (Nov 9, phase 3; `server/quests.ts`, the rules in core's `quests.ts`, the numbers and pool `QUESTS` in settings.ts; decisions
  `2026-11-09-quests-*.md`): 2 dailies a day and a weekly a week, dealt lazily on the day's first read (GET /api/quests or a game's XP grant)
  from a seed of the account and the day, once (`quest_days`' nonce claim). Unfinished dailies carry over, topped up to 3 at most; the weekly
  resets on Mondays (08:00 UTC). A game paid after the day turned never deals the old day again, and home left open reads the new day's quests by itself ([Dec 24](../decisions/2026-12-24-days-turn.md)). One free reroll a day per daily (POST /api/quests/reroll; Nov 10): the replacement keeps the slot and is marked `quests.rerolled_day`, so it can't be rerolled again that day; two tabs reroll a quest once. Progress (`quest_progress`, one row per quest per game, only from the attempt that first counted the game:
  `quest_games`) and
  completion (op `quest:<kind>:<quest id>:<ledger id>`: 300 XP a daily, some a Winter Crate; the weekly 1,500 XP, a crate and a key) go in the
  game's own XP batch, only for a counted game (online by the room's facts; solo only "finish games" quests and, for a solo Boss Battle (the result's `mode: "boss"`, quest mode `soloBoss`, Nov 10), the boss quests (with solo's party's bots, `party`, quest mode `soloParty`, Dec 17: never "bossWin"), with 3 of the server's minutes and only while its time XP is paid (not past the day's solo minutes); a
  win only when its win XP went in), so each quest pays once. Its XP is a part of the box ("Quest +300") and can level you up; the quests are in
  the result's rewards (`XpRewards.quests`). Nothing while `PAUSE_REWARDS` is on. Deleting removes
  them; the download has them (store `quests`). The screens: [hub.md](hub.md) (the overlay opens by itself only on the day's first visit, at most once per 48 hours, `QUESTS.autoOpenGapHours`, Nov 24 and Dec 17; a moved quest shows a green dot on the Quests button).
  **The Item Forger** (Dec 17, `QUESTS.forger`, behind `TRACKERS.enabled`): a quest of its own (`quests.period` 'once') every account
  gets once, first among the dailies until it's done; it pays a Forge and the Forge Crate besides its XP: [scoresheets.md](scoresheets.md).
- **Squads' placements** (unranked): a result with mode "squads" (placement 1, 2, 3 or 5 of 8 squads) and its reward: crates (Winter
  Crates since Nov 9, in `series_crates`; before, counted in `wallets.crates`; `grantReward`). Its
  coins since Nov 25 are play coins and the placement's bonus, with its XP (above).
- **Admins** are the emails in `ADMIN_EMAILS` (a Worker variable or secret, never in the repo): the fair-play review
  page (chat moderation included), the boss battle's "Trigger ultimate (testing)" button, and the test switches in the
  address (`?debug`, `?rounds=`, …; [ops.md](ops.md), "Test switches").
- **Test accounts** (Nov 10; `test-accounts.ts`, [the decision](../decisions/2026-11-10-cheater-demo.md)): `/api/admin/test-accounts` (an admin,
  a script through Access with the one service token `TEST_ACCOUNTS_CLIENT_ID` names in `wrangler.jsonc`'s `vars` (empty: no token gets in;
  emptied before launch, ROADMAP.md), or the e2e's key): POST `{name}` makes `<name>@test.hunchess` (`users.test` = 1; a real account's
  address: 409) and signs a script in as it (not an admin's own browser), GET lists their fair play, DELETE removes them all as any deleted
  account (results re-keyed, ledger kept), fair play's file too. They play as anyone (nothing granted), are left out of the "Top N%" and 1 v
  1's top places, and their reports never count toward a review. `scripts/cheater-demo.ts` plays with them ([fairplay.md](fairplay.md)).
- **An admin's 1 v 1 test ladder** (Dec 12; `test-ladder.ts`, [ranked.md](ranked.md)): `users.test_ladder` 1 while an admin has it on for their own
  account (`GET`/`POST /api/admin/test-ladder`, `/reset`: an admin's fresh session, as every admin route); off clears it and their 1 v 1 rank.
- **Residents** (Nov 25; `residents.ts`, [the decision](../decisions/2026-11-25-residents-server.md)): `/api/admin/residents` (an admin, the e2e's
  key, or Access with `RESIDENTS_CLIENT_ID`'s token, or `TEST_ACCOUNTS_CLIENT_ID`'s until PR 3): POST `{name, look?}` makes `<slug>@resident.hunchess`
  (`users.resident` = 1; new: its look and 0-3 common items, op `resident-seed:<ledger id>`) and signs the program in (its live cookie kept, else a
  new session ending its others); GET reports; POST `/beat` keeps the heartbeat in `meta`. Unlike test accounts they count in search; since Dec 3 they're off the 1 v 1 ladder and its top tiers' counts. Their
  1 v 1 games are rated for everyone, and the Handbook and the terms say the queue includes computer practice players we run ([ranked.md](ranked.md), "Rules").
- **Bans** (from [fairplay.md](fairplay.md), "A ban means you can't sign in"; Eric, Nov 13): a banned account can't sign in at all.
  Each sign-in's finish (the emailed code checked, Google's callback, a test account's script) asks `signInBan` before anything is
  made or switched: refused with the ban line, no session. The Worker's ban gate (`ban-gate.ts`) gives a banned session the ban
  answer on every `/api/*` route, ends that session and marks the browser; the app then shows only the ban screen (the line). The
  whole device is banned (Eric, Nov 13): a marked browser gets the ban answer on every route, sign-in's included, whatever session
  it carries (another account's is ended). The sign-in routes run without a session. A lifted ban signs in as before.
- **A closed account** (payments PR 9, the 2nd chargeback; [payments.md](payments.md)): its sessions end as it closes, and its sign-in is
  refused after the ban's check (`closedSignIn`): by email, 403 with "This account is closed. Questions: support@hunchess.com"; by
  Google, back with `?signin=closed` and the same line. Unlike a ban, the device isn't marked: another account signs in on it. A closed
  account's session counts for nothing anywhere: `userFromToken` and presence's `cachedUserId` (the town chat's reader, friends online,
  the online count, a bug report's tag) read only an open account's (`closed_at IS NULL` in each one's read), so a sign-in that passed
  the check just before the closing batch, an admin's test account or a resident never gets past it. (A Worker instance that read a
  session before the closing keeps it for presence until its one-minute cache ends (`CAPACITY.presence.sessionCacheMs`; 10 minutes until Dec 3), as after a sign-out; those are reads, never coins.) It can't reach
  Settings, so the privacy page says it emails support for its data; an admin's **Download data** and **Erase** (the Payments tab and fair
  play's case page, for a closed or banned account; Dec 2) give support the file "Download my data" gives, or erase it as Delete account
  does. Others see a closed account as a deleted one (no profile, in nobody's friends lists or search, off the ladders, "Deleted account"
  in 1 v 1 games), and after `PAYMENTS.closed.keepDays` (90) days the Worker's schedule erases it as Delete account erases it
  (`eraseClosed`; [payments.md](payments.md)). **Reopen** (PR 10, the admins' Payments tab; [payments.md](payments.md)):
  within `PAYMENTS.closed.keepDays` (90) days of the closing, an admin clears `closed_at` and `closed_reason`, so the account signs in
  again by email and Google (nothing else to undo: its sessions ended as it closed). Its chargebacks stay counted, so another one closes it
  again; after the 90 days the button shows greyed with the closing's date.
- **The default pawn color** (Nov 7; `users.pawn_color`, NULL: white): PATCH `/api/me` `{pawn}` (only "white" or "black"); shown on the profile and
  in the town's presence (`town-here.ts`). A guest keeps it on the device (`brc.pawnColor`, `prefs.ts`). See `core/src/pawn-color.ts`.
- **The 1 v 1 flag** (Dec 6; [2026-12-06-country-flags.md](../decisions/2026-12-06-country-flags.md)): `users.country` (two capital
  letters, core's `COUNTRY_CODES`) and `users.flag_off` (1 off; NULL on, the default). The country is the request's (`countryOf`,
  Cloudflare's) the first time GET or POST `/api/me` sees the account (`profile`'s `country`), saved once, so travel or a VPN never changes
  it; XX and T1 save nothing. Settings → 1 V 1 ("Show my flag", "Country", grayed while off) posts `/api/me/flag {show?, country?}`, any
  account's, a guest's and a too-young device's too. GET `/api/me` answers `flag: {country, show}` (the country stored, even when another
  load saved first). A resident's country is its own (`residentCountry`, saved by the residents route first: [fairplay.md](fairplay.md),
  "Residents"). Others see it only in 1 v 1's strips ([ranked.md](ranked.md)). The download's account row has both; deleting removes the
  row. Tests: `server/test/country-flag.test.ts`, `residents.test.ts`, `residents-program.test.ts`.
- **Names** pass the server's name filter (since Dec 3 chat's list, and no invisible characters or direction overrides:
  [chat.md](chat.md), "Moderation"; one check, `accounts.ts` `checkName`): a profile can't take such a name, and a lobby or Squads
  seat asked for with one is "Player N". A moderator can reset a name and icon from the player's page on fair play's review page,
  and the reset holds (`users.name_held`, Dec 3): the player can't change either until a moderator lets them. A lobby seat takes its
  account's name as the player joins.
  **"HunChess" and staff's words in a name are staff's only** (Eric, Nov 27 and Dec 3; `isReservedName`, read as the filter reads
  names: Moderator, Admin, Mod, Staff, Support, System): a non-admin's profile change to one is refused, a new guest under one is
  "Player", a non-admin's lobby seat under one is "Player N". Admins keep them.
- **Download my data and Delete account** (Settings → ACCOUNT, for guests too;
  [docs/decisions/2026-10-15-delete-my-account-and-download-my-data.md](../decisions/2026-10-15-delete-my-account-and-download-my-data.md)):
  - **The download:** GET `/api/me/data` answers a JSON file of everything kept about the account (every store's rows,
    the global chat's lines from the live hub). It leaves out who has blocked them, fair play's detection records and our
    notes on beta testers (on request, by email). Ranked's marks for leaving early (`ranked_conduct`, Nov 9) are in its `ranked1v1` part as
    `leaves`; deleting erases them ([ranked.md](ranked.md), "Leaving early").
  - **Deleting:** POST `/api/me/delete` `{confirm: "delete"}`, from the site's own origin, as JSON, after the app's
    confirmation. It removes everything personal in every store, in one batch (one transaction), and signs the
    account out on every device. The live hub forgets it (online, global chat lines). The app clears its local
    storage and starts afresh.
  - **What stays:**
    - results, written again under the shared account id `deleted` with new ids, only their day, and without their
      lobby code, rating, best move or eval-bar flag;
    - fair play's file if banned or in review (case, log, hashed identities, device markers, under the old id, shown
      on the review page as "Deleted player"). A new account with the identity is banned again, or goes to review. A paid beta tester's hashed email stays too.
  - **A lobby or a reward that finishes later** records nothing for a deleted account: its writes say `WHERE EXISTS`
    the account.
  - **Boss tokens** (store `bossTokens`: `boss_tokens`, `boss_token_drops`, `solo_battles`; crate keys in `wallets.crate_keys`;
    [shop.md](shop.md), "Boss tokens"): the download has the counts, each drop (boss, when, its battle) and an open solo battle's
    start; deleting removes all three. Drops older than 30 days go on the Worker's schedule.
  - **Ranked 1 v 1** (store `ranked1v1`: `ranked_1v1`, `ranked_1v1_games`; [ranked.md](ranked.md), "Data stored"):
    the download has the rank and the player's kept games (the opponent by name); deleting removes the rank and makes
    the player "deleted" in their opponents' games, and their side's rank points and hidden rating (`pre`) go once a game is slim
    (at once in one already slim; Dec 2, the delta review of #1143).
  - **The ledger** (store `ledger`: `ledger`, `ledger_accounts`; `ledger.ts`, Nov 6): the download has every change to the balances;
    deleting closes each balance in it and drops the account's random ledger id, so its rows stay naming nobody (append-only).
  - **Purchases** (store `purchases`: `purchases`, `refunds`; `purchases.ts`, Nov 26; [payments.md](payments.md)): the download has
    every purchase and refund (the refund's comment too), and the account's buying columns (`buy_band`, `buy_band_at`, `refund_count`, `hold_until`,
    `chargebacks`, `closed_at`, `closed_reason`, `held_taps`) in `account`. Deleting keeps both tables' rows as the shared `deleted`
    account's (sales records, for tax), their unspent coins closed in the ledger, a refund's comment erased, and with no key left that
    joins them to the ledger (a purchase's `ref` set to NULL, a refund given a random op id). A guest can't buy. (Nothing is sold yet; the privacy page's lines come with PR 8.)
  - **An erase that isn't the player's** (Dec 2): an admin's Erase of a closed or banned account and the schedule's erase of a closed one
    after its 90 days run the same `deleteAccount`, with an `EraseBy`: its `payments_log` row first in the batch, which refuses the whole
    batch if the account no longer qualifies or its fair-play case changed since the read; fair play's log names the admin or `schedule`.
  - **Every table is accounted for:** each is in a store in `ACCOUNT_STORES` (`account-data.ts`) or listed in
    `NO_ACCOUNT_DATA`. `account-data.test.ts` fails on a table in neither, from the schema or any `CREATE TABLE` in
    the server. It also pins every table's columns (`SCHEMA_COLUMNS`), so any schema change means checking the two
    lists first.
- **Sign-in code records** go an hour after their code was sent, or a day after the address's first wrong code (the Worker's 15-minute
  schedule, `purgeEmailCodes`). **Expired sessions** go there too (`purgeSessions`, at most `SIGN_IN.sessionPurgePerRun` a run), and so
  do **idle guests** (Dec 3, the accounts audit; [note](../decisions/2026-12-03-purges.md)): a guest (no email, no Google; not a test account
  or a resident) unused `GUEST.idleDays` (90) days is erased as Delete account erases an account (`purgeIdleGuests`: its sessions and device
  links go, its results stay under `deleted`, a fair-play file only if banned or in review), at most `GUEST.purgePerRun` (100) a run, each
  batch refused by its guard if the guest came back meanwhile. A new account is called "Player" until its owner picks
  a name (never a Google name or the start of an email).
- **The privacy policy, terms and copyright page** (`/privacy`, `/terms`, `/copyright`, `screens/Legal.tsx`) are drafts
  written from the code, with the decisions still to make at the top. They list every kind of personal data the game keeps, why and for how long:
  a PR that stores something new, or keeps it for a different time, changes the policy in the same PR. Linked from the
  landing page's footer and the Handbook.
- **Friends and invites** (Oct 15; [docs/decisions/2026-10-15-friends-and-invites.md](../decisions/2026-10-15-friends-and-invites.md)): signed-in accounts only where signing in is
  set up. Add a friend from their profile (any name opens it); they accept or decline. Invite anyone to your private
  lobby or Squads party (and a friend, by a member, to your 50 v 50 party: [hub.md](hub.md)), as their setting allows (everyone, the default; friends only; no one); an invite lasts
  `FRIENDS.inviteMinutes` (by the server's clock: `now` in the answer, Dec 24). Block ends a friendship and keeps the other's requests (kept unseen), invites (refused with
  the same words as a setting) and chat lines (hidden in the app) away. "Show when I'm online" off hides online and
  last seen on your profile and in friends' lists, for everyone, and others get only the day of your recent matches. Not while banned (requests and invites). Switched off
  for everyone by the Worker variable `PAUSE_FRIENDS` ("1"). The screens are on [hub.md](hub.md).
- **Round trips (Nov 10, [load regression](../decisions/2026-11-10-load-regression.md)):** every D1 read from the Worker is a round trip
  (about 40 ms), so a route reads what it can at once (`Promise.all`): `/api/me` in 4 (5 with the D1 touch; it was 28 one after another),
  `/api/quests` in 3 and `/api/friends` in 2 (Dec 23). `packages/server/test/me-round-trips.test.ts` counts them on a fake D1; keep new reads beside
  the others, not after them. In front of every route, the ban gate (Nov 13, [fairplay.md](fairplay.md)) adds one read for a request
  with a session, at most once per session per Worker instance every `FAIRPLAY.banCheckMs` (60 s); none without a session.

## Data stored by friends (for the privacy page and account deletion)

Every row is about two accounts; `deleteSocial(sql, userId)` (`friends.ts`) deletes an account's rows on both sides.
Deleting an account runs its statements (`socialDeletes`, `account-data.ts`, whose
download has the account's own rows: friends, requests sent and received, blocks made, invites, the caps' counts). The privacy
policy's "Friends" entry (`screens/Legal.tsx`) says the same in plain words.

| Table / column | What | Kept |
| --- | --- | --- |
| `friends` (user_id, friend_id, since) | A friendship, one row per side | Until either removes it, blocks, or deletes their account |
| `friend_requests` (from_id, to_id, at) | A request waiting for an answer | Until answered or taken back; unanswered, `FRIENDS.requestDays` (30) |
| `blocks` (user_id, blocked_id, at) | Who you've blocked | Until you unblock (or either account is deleted) |
| `invites` (from_id, to_id, kind, code, at, expires_at) | An open invite: the lobby's mode, "squads", "crowdparty", "tower" (a Battle Tower party, Nov 20) or "autochess" (a game of it, Dec 23: made by its queue alone, [autochess.md](autochess.md)), and its code | `FRIENDS.inviteMinutes` (10), then pruned within 10 minutes; one per pair. Declined, it's kept, expired: a declined invite counts for the 30-second wait (`FRIENDS.reinviteMs`) |
| `friend_limits` (user_id, kind, window_start, n) | Requests sent today, invites sent this hour (the caps) | A day |
| `users.allow_invites` | Who may invite you: NULL everyone, "friends", "none" | With the account |
| `trades` (id, a, b, status, version, a_ready, b_ready, a_ok, b_ok, nonce, created_at, updated_at, ended_at, ended_by), `trade_items` (trade_id, item_id, from_user, def, color) | Friend trades (Dec 16, [shop.md](shop.md) "Friend trades"; `trades.ts`): who with, each copy and its giver, how it ended | Open: until done, canceled, or `TRADES.openHours` (72) unchanged; a record `TRADES.keepDays` (400) after it ends. Deleting an account cancels its open trades and leaves its records naming nobody (`tradeErase`); the privacy policy's "Trades" entry |
| `users.way_in_at`, `items.got_at` | When an email or Google account was last added (trading waits `TRADES.wayInDays`); when a trade brought a copy (it waits `TRADES.receivedDays` to move on) | With the account; with the copy |
| `users.hide_online` | 1: online and last seen hidden from everyone | With the account |
| `users.dnd` | 1: Do Not Disturb (Streamer mode since Dec 3): no invites or friend requests reach you, and join codes show as dots until tapped | With the account |

Nothing else is stored: no friend codes, no chat between friends. The friends page's player search (Nov 11) reads names through an
index on `users.name` (`users_name`, any case: a prefix is a range, never a scan; `searchPlayers` in `friends.ts`), nothing new kept.
Who's online, who's in a match and what they're doing (`?doing=`) stay in the live hub's memory (never written).

- **When your account doesn't load** (Nov 20, [decision](../decisions/2026-11-20-account-load-fail.md); Eric's Profile sat on "Loading…"):
  the load (`loadAccount`) knows why, as `account().failed`: `"offline"` (no answer, or none within `FRONT_DOOR.accountTimeoutMs`; the
  splash waits only `FRONT_DOOR.splashWaitMs`, 4 s, then shows home as offline while the load carries on and fills the account in if it
  answers; every other `api()` request has `FRONT_DOOR.apiTimeoutMs`, 15 s, unless it passes its own `signal`: Dec 3,
  [decision](../decisions/2026-12-03-never-wait-forever.md)),
  `"server"` (our error, after the profile's one retry), or `"gate"` (before launch, signed out of the site's Cloudflare Access: every
  `/api/*` answered by a 302 to its login). `api()` asks with `redirect: "manual"`, so the gate's redirect reads as the gate
  (`site-gate.ts`, `gateAnswered`; also a 401/403 naming `Cloudflare-Access`) instead of failing like offline. The app plays on without
  an account; Profile's card and Settings' ACCOUNT say why (`AccountTrouble.tsx`) with **Try again**, and for the gate **Sign in
  again** (a reload: the service worker passes the gate's redirect through). Signed out of the gate, one notice floats over the app
  (`SiteGateNotice.tsx`, `.fd-notice`), also noticed by the minute's `/api/status` poll, and it goes once a request gets through
  (the account then loads by itself; back online after an offline failure too, and, Dec 24, asked again every `FRONT_DOOR.askAgain`, 10 s
  doubling to a minute, for as long as the page is on screen: `ask-again.ts`, which the friends, ladder, event and profile pages use too). Answers write in load order (`loadedBy`, the newest load
  that succeeded): a success writes unless a later load has already succeeded, and a failure only if it comes from the latest load with
  nothing loaded since it began. A load that stops returns a promise that waits on the latest one's (Dec 6, audit C, item 29: a stale first
  load's failure once showed a signed-in account as offline; a stale load's success still fills the account in while a Try again is out).

## Where the code is

| What | Where |
| --- | --- |
| Accounts, sessions, identities, profiles, results (D1, behind a tiny SQL interface) | `packages/server/src/accounts.ts` |
| The profile's shared reads, one statement a table (`readTogether`), and an overload's "busy" answer (`orElse`: a part's fallback, never on an overload) | `packages/server/src/reads.ts` |
| The session's read: the ban gate's brings the account for its own request, once (`userOfRequest`, Dec 22, [note](../decisions/2026-12-22-session-read-once.md)); else `userFromToken`'s own. Tests: `arrival.test.ts` | `accounts.ts`, `ban-gate.ts` |
| The account API (`/api/me`, `/api/auth/*`, `/api/profile/*`, `/api/results`, …) | `packages/server/src/api.ts`, routed from `index.ts` |
| Throwaway email addresses: the bundled list and its refresh, the check (`throwawayAddress`, `newThrowaway`, `THROWAWAY_LINE`), the relays never refused (`PRIVACY_RELAYS`) | `packages/server/src/throwaway-domains.ts` (`scripts/throwaway-domains.mjs`), `throwaway-emails.ts`; used by `api.ts`'s email start and check |
| Beta testers: the mark and the coins; the admins' tab | `packages/server/src/testers.ts`, `testers-admin.ts` |
| App side: your account, signing in | `packages/app/src/account.ts`, `components/SignIn.tsx` |
| App side: the account not loading (why, Try again), signed out of the site's gate | `account.ts` (`failed`, `retryAccount`; `inLine`: a sign-in waiting on busy servers, said in the sign-in box), `site-gate.ts`, `components/AccountTrouble.tsx`, `components/SiteGateNotice.tsx` |
| The age gate: its rule and lines (core), the answer's route and checks (`ageAnswer`, `ageRefusal`, POST `/api/auth/age`), the app's question and flag (`answerAge`, `tooYoung`) | `packages/core/src/age-gate.ts`, `packages/server/src/api.ts`, `packages/app/src/account.ts`, `components/SignIn.tsx` |
| The privacy policy, terms and copyright page | `packages/app/src/screens/Legal.tsx` |
| The tutorials an account started and finished: the `tutorials` table ([tutorial.md](tutorial.md)) | `packages/server/src/tutorial.ts` |
| Download my data and deleting an account: every store's part (`ACCOUNT_STORES`), the routes `/api/me/data` and `/api/me/delete` | `packages/server/src/account-data.ts`, `api.ts`; the live hub's part `live-hub.ts` (`accountData`, `forgetAccount`) |
| Purchases, refunds and the account's buying columns (D1): the checkout, the credit, earned-first spending, refundable | `packages/server/src/purchases.ts`, `ledger.ts`; [payments.md](payments.md) |
| App side: Settings → ACCOUNT's download link and delete confirmation | `packages/app/src/components/AccountData.tsx`, `account.ts` (`deleteMyAccount`) |
| Fair play's tables (made with the rest of the schema) | `packages/server/src/fairplay-schema.ts` |
| The Battle Tower's climbs, bests and bosses unlocked there (`tower_runs`, `tower_best`, `boss_unlocks`), `/api/tower*`, the download and deleting | `packages/server/src/tower.ts`, routed from `api.ts`; [battle-tower.md](battle-tower.md) |
| The Holiday Dungeon's saved runs (`dungeon_runs`, Dec 18), `/api/dungeon/run`, the download and deleting | `packages/server/src/dungeon.ts`, routed from `api.ts`; [dungeon-tokens.md](dungeon-tokens.md) |
| Friends: requests, blocks, invites, settings, caps (D1); the API (`/api/friends`, its kill switch) | `packages/server/src/friends.ts`, `friends-api.ts`; shared types `packages/core/src/friends.ts` |
| App side: the friends list, actions, the toast for an invite, a request or your request accepted, who's blocked | `packages/app/src/friends.ts`; screens on [hub.md](hub.md) |

## Settings

Worker variables and secrets (see `DEPLOY.md`): `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `RESEND_API_KEY`,
`EMAIL_FROM`, `ADMIN_EMAILS`, `PAUSE_FRIENDS`, `PAUSE_SIGNIN`, `SIGNIN_KEY` (optional), `TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY`
(both, or Turnstile stays off); the D1 binding `DB`; the rate limit binding `SIGNIN_LIMIT`. Sign-in codes: `SIGN_IN`. Rate limits on the API: `CAPACITY.rateLimits` (its
`friends` burst limit); friends' caps and expiries: `FRIENDS`. The age gate: `AGE_GATE` (the minimum age, the years
offered, how long each answer lasts).

## Tests

- Quests: `packages/core/test/quests.test.ts` (what counts, the pool, seeded picks, the cap, countdowns, the toast's lines),
  `packages/server/test/quests.test.ts` (dealing, resets, carry-over, the reroll, progress per mode, paid once under replays and races,
  the weekly, the pause, download and delete, the API); `e2e/quests.spec.ts`.
- Purchases (Nov 26): `packages/server/test/purchases.test.ts` (the migration on a copy of the schema from before, the credit once,
  earned first, the races, refundable, the download and deleting), `packages/core/test/payments.test.ts`; [payments.md](payments.md).
- Play coins: `packages/core/test/play-coins.test.ts` (each rule, the steps, the day's 300, the 600 ceiling, solo, the reasons for none,
  the stored JSON), `packages/server/test/play-coins.test.ts` (once, replays and races, the day's caps with games at once, the XP day's
  boundary, held, the bonus's facts and the friends' lobby rule, the 50 v 50 scoreboard's top places), coins in `xp.test.ts`,
  `ledger.test.ts`, `ledger-do.test.ts` (a Squads lobby's, once after D1 was down), `duel-do.test.ts`; `e2e/xp.spec.ts` (a counted solo
  game's 22). The report: `npx tsx packages/sim/scripts/coin-report.ts` → `reports/coin-report.md`.
- XP: `packages/core/test/xp.test.ts` (the rules, the fill), `packages/server/test/xp.test.ts` (granted once, races, the caps, each "No
  XP" reason, the result row, the solo clock, download and delete, each match room's facts); your own moves counting God King
  turns: `packages/app/test/tower-keep.test.ts` (solo) and `packages/server/test/boss-powers-lobby.test.ts` (online); `e2e/xp.spec.ts`.
- The Battle Tower: `packages/server/test/tower.test.ts` (the routes, a floor's result once, the download and deleting).
- Unit: `packages/server/test/accounts.test.ts` (an in-memory SQLite, `memory-db.ts`); `ban-sign-in.test.ts` (each sign-in refused
  for a banned account and ban evasion, no session; [fairplay.md](fairplay.md)); `age-gate.test.ts` (Sign up behind the
  answer; Sign in with no question into an account that answered; asked first, with nothing written, for an unknown email or
  Google account and an account from before the question, and the finish; a too-young device refused with every kind of
  account; the kept code's limits; between steps, two tabs, a replayed callback; the guest's defaults; nothing but the answer
  kept), with the rule's in `packages/core/test/age-gate.test.ts` and the app's in `packages/app/test/age-gate.test.ts` (the
  waiting sign-in and its finish); `account-data.test.ts` (every
  table covered, the download, deleting in every store, a kept ban, the API, the live hub's part); `friends.test.ts` (requests,
  blocks, invites and the settings, the caps, expiry, hidden status, `deleteSocial`, the API and its kill switch, the
  live board's news and "in a match"); `packages/app/test/friends.test.ts` (the list, the toast, hiding blocked chat,
  inviting from the front door).
- e2e: `e2e/age-gate.spec.ts` (Sign up's question, the under-13 path into guest play, the 13+ path making an account, a
  fresh browser signing in with no question and an account from before it asked once), `landing.spec.ts` (Sign in first;
  Sign up and back move nothing),
  `e2e/account.spec.ts`, `account-delete.spec.ts` (download, the confirmation, deleting; reads the local D1),
  `profile.spec.ts`, `legal.spec.ts` (the privacy policy, terms and copyright page),
  `friends.spec.ts` (two players: request, accept, online, the invites setting, an invite joined from its toast, a
  block).

## Rules for this area

- Every `/api/*` route and admin page has a row in `packages/server/test/permissions-table.ts` (who may use it, what each field may
  hold) and is tested from it; a route without a row fails `permissions.test.ts`. The rooms' messages: `permissions-messages.test.ts`.
- Secrets never in the repo or in output; Eric does sign-ups and purchases.
- A profile others can see never shows an email, a sign-in method or anything not on the approved list.
- Every way to sign in is refused for a banned account (`signInBan`, once the identity is proven, before the age question; Eric,
  Nov 13), and every request passes the Worker's ban gate first.
- Every way to sign in goes through `ageRefusal` (a device that's too young is refused at every step, Sign in included) and
  finishes only through `signInWithIdentity` after an "old enough" answer or `signInIfAnswered` without one; a guest under the
  gate gets nothing that takes typed text or lets others reach them (the decision file's guest audit). A new way to sign in, or
  a new place to type, checks the age answer in the same PR. No account is made, and none that never answered signs in,
  without this device's answer (Nov 12).
- A new insert that names an account asks that it's still there (`ACCOUNT_THERE`, ledger.ts): a request or a room can cross its deletion.
  Add it to `account-gone.test.ts`, which deletes the account before each of the write's database calls.
  The account hunt (`account-hunt.test.ts`: random play with a tally beside it; `ACCOUNT_HUNT=0:300` for more) fails on a row left behind.
  A query over everyone's rows is kept or names its index (`account-scale.test.ts`).
  [2026-12-24-account-hunt.md](../decisions/2026-12-24-account-hunt.md).
- A new table goes in `ACCOUNT_STORES` (`account-data.ts`: its part of the download, and what deleting does to it)
  with its line in the privacy policy, or in `NO_ACCOUNT_DATA` with why it holds nothing about anyone, in the same PR.
- The app's `api()` (`account.ts`) never takes an answer it couldn't read for one: a 2xx that isn't a JSON object fails like a server
  error (502, asked again where a server error is), so a cut-off `/api/me` never becomes a profile without its `user` (Nov 11:
  every screen reading `profile.user` threw). `account-load.test.ts`.
- No screen waits on the account for good (Nov 20): a failed load sets `failed`, and whatever shows the account shows why with Try
  again. `api()` keeps `redirect: "manual"` (our API never redirects a script's request). Tests: `account-load.test.ts` (each failure
  kind, the timeout, Try again), `sw-versions.test.ts` (a page's redirect passed on, the saved app only offline), `e2e/profile.spec.ts`,
  "your account not loading".
- Any request to our API gets that time limit, `api()`'s or not (`guardGuestRequests`), and a tap the server didn't save says why: `sayWhy`
  (`said.ts`), a line over the foot of any screen, where the place has no line of its own (Dec 24, [decision](../decisions/2026-12-24-comes-back-by-itself.md)).
- Nor on the friends list (Dec 21): the account's first list is asked for a second time by itself, and both failing, the friends page says
  why with Try again (`friendsTrouble`); a list on screen asks again each `FRIENDS.refreshMs`. `friends.spec.ts`, "never stays on". `useFriends` listens in a layout
  effect, so a list that comes just as a screen is drawn shows too (Dec 23; "lands just as the page is drawn").
