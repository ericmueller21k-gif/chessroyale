# Review: the emailed trade check (full lane, read-only)

Branch `claude/trade-check-in`, PR body `notes/pr-body-trade-check-in.md`, brief `notes/briefs/trade-check-in.md`, decision
`docs/decisions/2026-12-25-trade-check.md`. Read `notes/briefs/rules-common.md` first. You didn't write this: read the diff against
`origin/main` with fresh eyes. About 30 to 45 minutes. Change nothing on the branch.

What it should do: an account that received 18 items in trades and gifts in 7 days enters a code emailed to it before it receives more.
Giving is never stopped. The friend sees only "Not ready". Trading itself stays off (`TRADES.enabled`).

Check, by reading and by running a test of your own where reading doesn't settle it:
1. The rule holds at every step that can move an item (offer, Ready, confirm, the move's own batch), also when two trades finish at the same moment, when the
   other side changes the offer after the check, and when a trade is reversed. Nobody can end up with an item twice, and none is lost.
2. The code: its own row and email, never works for sign-in and the other way round; wrong tries, resends, expiry and reuse are limited as sign-in's are;
   nothing about it lands in logs or errors.
3. `code-mail.ts` (moved out of `api.ts`): sign-in's behavior and its email are exactly as before. Compare line by line.
4. The new table: the migration is safe on a live database and with the old code still running; it's in the download and the account deletion; it's cleaned up.
5. The page: nothing moves when the card comes or goes; a pure gift from you never shows it; an account with no confirmed email isn't stuck without a reason.
6. Every word a player sees: `docs/rules/writing.md`, American English. The privacy page and terms match what the code keeps.
7. Queries added per trade request: count them, and say if any reads a whole table.

Report by message to the director: findings in order of weight, each with file:line, what goes wrong for whom, and whether you proved it or read it. Say what you
didn't check. A weakness that works on the live site today goes in the message only, never in a file (the repo is public).

The commit to review: `513256fd4aa0d0f99aa5f6e406844057ea4d4074`.

**Second, a small one (10 minutes):** `notes/briefs/turnstile-room.patch.md`, a patch of mine on the sign-up box that isn't pushed yet (it applies on
`claude/gallant-hamilton-laoi45`). Cloudflare's check now runs unseen, shows over the main button only when it asks for a tap, and a line says when it can't
run. Read it for: a state where someone can't sign up or sign in and isn't told why; the button greyed or hidden for good; an error line that never comes back;
the same in "Confirm your email". The server isn't touched.
