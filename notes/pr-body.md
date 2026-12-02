## Guests: a small taste, then sign up; email choices at sign-up

Eric, Dec 2: "guests should be super limited, a few bosses unlocked, no ranked, 50v50 allowed but 1 game only per device per day, no
shop, no town", a sign-up pop-up, and two email boxes at sign-up. FULL lane (stored data, sign-in): label `full-e2e`.

**What changes (where sign-in is set up)**
- Guests play bots, the first 3 bosses (Ginger, Boingo, Grex) and one public 50 v 50 per device and guest per XP day (08:00 UTC).
- Locked and greyed in place, each tap opening the sign-up prompt: the other bosses (on the stage, START greyed, "Sign up to play this
  boss."), 50 v 50's Party, Squads, 1 v 1, the shop, Chess Town (and the Battle Tower in it). After today's game, Solo queue and PLAY
  grey with "Sign up to play more today".
- The prompt: "Sign up to play everything. It's free and takes a few seconds. We keep only what the game needs, and we never send you
  marketing emails unless you say yes." Sign up / Not now / "Have an account? Sign in". Also once on coming home after the first
  finished game. Never on a too-young device (it keeps bots and the 3 bosses only).
- Sign up shows two boxes under its ways in (account, fair play and game updates: ticked; events, sponsors and offers: not). Settings has
  an EMAIL section, greyed: "Email alerts are coming soon."
- Privacy and terms lines updated (email use, a guest's 50 v 50 record); the Handbook says what a guest can play.

**Server (each lock enforced)**: `guest-crowd.ts` (table `guest_crowd`, claimed in the 50 v 50 lobby's hello, one batch; a leave before
the start gives it back), `mayPlay`'s crowd path, 403 `{message, signUp}` for the shop's/locker's/buying's writes, `/api/town/here`,
`/api/tower*`, a guest's result against a locked boss. `users.email_updates`, `email_offers`; the protocol's `error` gets `signUp?`.

**Decisions**: `docs/decisions/2026-12-02-guest-limits.md`, `2026-12-02-email-choices.md` (the legal call: pre-ticked box 1 fine in the
US under CAN-SPAM; not offered in the EU/UK). Ranked 50 v 50 is the same public queue: a guest's seat is never read into mode ranks.

**Tests**: `server/test/guest-limits.test.ts` (each lock, the cap: a second game refused, the next XP day allowed, an account unaffected,
two tabs at once, the purge; email choices by code, Google and PATCH); e2e `landing.spec.ts` (guest home's locks and the prompt, phone
and computer; the cap; the server's refusal; the email boxes; the prompt once after a first game). Server, core and app units green.

**Changed checks (old → new)**: `e2e/landing.spec.ts` "landing: … guests play bots only …": a guest's 50 v 50 hint was "Solo vs 99 bots"
at once → Solo queue first, then Bots shows it; the hint's "Sign in to play online" opened the landing → opens the prompt, whose "Sign in"
opens it. `getByLabel("Email")` → `{ exact: true }` in `age-gate`, `landing` and `fairplay` specs (Sign up's boxes say "Email me…").
`server/test/account-data.test.ts`: pinned columns (+`guest_crowd`, +`users.email_*`). None guards an eric.md rule.
