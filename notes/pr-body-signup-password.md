# Sign up with Google or a username and a password (Eric, Dec 24)

Branch `claude/signup-password`. **Before it merges:** `PASSWORD_KEY` in Cloudflare (`DEPLOY.md` has the steps) and languages 2.

**What a player sees**
- **Create your account:** Google, or Username, Password and an optional Email. No birthday. Everything through Play fits every key size.
- **Email:** confirmed by a code. Only ranked 1 v 1 needs one. Adding one takes the account's password. The two email boxes are in Settings, off.
- **Forgot the password:** a code by email signs in and sets a new one. If the email was never confirmed, "Get back in" asks for the
  username (10 wrong a day) and never shows it. "Make a new account" moves the email to it.
- **Names** are unique and change once. Google and emailed-code accounts pick theirs first.
- **Coins:** the birthday question stays at the first Buy and asks back. Under 13 (14 in Quebec), the account closes and is deleted 7 days later.

**Data stored now that wasn't**
- `passwords`: a salted slow hash sealed with `PASSWORD_KEY`, and which key. Never the password. `password_tries`: wrong ones this hour.
- `typed_emails`: an email typed and not confirmed. `email_claims` (10 minutes) and `claim_tries` (a day): the way back in by it.
- `name_keys`: names in use. On `users`: `pass_at`, `name_changed_at`, `pick_name`. Cookie `hc_claim`, 10 minutes.
- The privacy policy, Download my data and Delete account cover them. The "old enough" answer (`age_ok_at`) is no longer written or read.

**If `PASSWORD_KEY` is missing,** signing up and in by password are off and the box says so; Google and emailed codes work. If it's lost
later, saved passwords stop working and those players need a code. A hash takes 74 ms locally; `password-leaks.test.ts` looks for leaks.

**Changed checks (old → new)**
- Gone with the age gate: `age-gate.spec.ts`, the app's and server's `age-gate.test.ts`, and the parts about a device marked too young in
  `town-chat`, `global-chat` (specs), `account-load`, `town-chat-net`, `typed-match-chat`, `internal-handbook`, `autochess-do`,
  `chat-report`, `country-flag`, `duel-do`, `global-chat`, `lobby-do-chat`, `town-chat`, `problems`, `sign-in-races` and `accounts-audit`.
  Core's `age-gate.test.ts` → `player-age.test.ts`. New: `age-closing.test.ts`.
- `landing.spec`: the age question's two tests and the email boxes' → the new box at every key size, and the boxes in Settings. Promises 30 px
  under the caption → under the caption or the links, whichever is lower. Swipes 120 → 50 px, up-drag 100 → 50 (the picture is smaller).
- Eric's rules' guards (the director OK'd them): `fairplay.spec` signs in through the new box; `town-chat.spec` loses its too-young device.
- `guest-limits`: email boxes as ticked at sign-up, first one on in the US → both off. The trial's end: "sign up with an email address" → a
  username and a password, or Google. `payments`: the youngest band takes any age → under 13 is no band.
- `chat-mod.spec`: `.fd-note` → `.edit-name-line`. `profile.spec`: Buy asks back. `testers.spec`: picks a username.
- `accounts`: the config has `minAge`. `payments-admin`, `refunds`: `closedSignIn` true/false → the row or null. `closed-accounts`:
  `pastKeep` takes the days. `alerts`: "past their 90 days" → "past their days". `friends`: index `users_name_signed` → `users_name_account`.

**Local, on main merged in:** typecheck clean. 8,970 app, core, server and fair-play unit tests: 2 failed, both fixed and passing since. `landing`,
`signup`, `testers`, `global-chat`, `chat-mod` and `fairplay` specs pass. No CI run yet: it starts with this PR.
Pictures: branch `stills/signup-password`. Note: `docs/decisions/2026-12-24-sign-up.md`. **Lane:** full (sign-in, stored data).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtKr3hkpj4iNUsJNDE
