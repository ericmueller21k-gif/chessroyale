# Sign up with Google or a username and a password (Eric, Dec 24)

Branch `claude/signup-password`. **Before it merges:** `PASSWORD_KEY` in Cloudflare (`DEPLOY.md` has the steps).

**What a player sees**
- **Create your account:** Google, or Username, Password and an optional Email. No birthday. Everything through Play fits every key size.
- **Email:** confirmed by a code. Only ranked 1 v 1 and trades need one. Adding one, or a first password, takes the password or a sign-in in the last 15 minutes. The two email boxes are in Settings, off.
- **Forgot the password:** a code signs in and sets a new one. If the email was never confirmed, "Get back in" asks for the username.
- **Names** are unique and change once. Google and emailed-code accounts pick theirs first.
- **Trades** (off for players still): "To trade, your account needs a confirmed email. You can set one up in Settings." and "Maya needs to confirm an email in Settings before trading.", right with no email added or one not confirmed yet. The Handbook: "To trade, you need a confirmed email on your account."
- **Coins:** the birthday question stays at the first Buy and asks back. Under 13 (14 in Quebec), the account closes and is deleted 7 days later.
- **A closed account** shows a support code once the right sign-in is given; support asks for it and the username, never the password. The ban screen is as on main.
- **Languages:** every new line goes through `t()`; Settings' new rows are translated, the sign-up box is English until its files are written. Its buttons and titles shrink to fit a longer language, and so do the first Buy's two buttons.

**Data stored now that wasn't**
- `passwords`: a salted slow hash sealed with `PASSWORD_KEY`, and which key. Never the password. `password_tries`: wrong ones this hour.
- `typed_emails`: an email typed and not confirmed. `email_claims` (10 minutes) and `claim_tries` (10 wrong usernames a day): the way back in by it.
- `name_keys`: names in use. On `users`: `pass_at`, `name_changed_at`, `pick_name`. Cookies `hc_claim` and `hc_support` (the code above, readable by the page), 10 minutes each.
- The privacy policy, Download my data and Delete account cover them. The "old enough" answer (`age_ok_at`) is no longer written or read.

**If `PASSWORD_KEY` is missing,** signing up and in by password are off and the box says so; Google and emailed codes work. If it's lost later, saved passwords stop working and those players need a code. A hash takes 74 ms locally; `password-leaks.test.ts` looks for leaks.

**Changed checks (old → new)**
- Gone with the age gate: `age-gate.spec.ts`, the app's and server's `age-gate.test.ts`, and the parts about a device marked too young in `town-chat`, `global-chat` (specs), `account-load`, `town-chat-net`, `typed-match-chat`, `internal-handbook`, `autochess-do`, `chat-report`, `country-flag`, `duel-do`, `global-chat`, `lobby-do-chat`, `town-chat`, `problems`, `sign-in-races` and `accounts-audit`. Core's `age-gate.test.ts` → `player-age.test.ts`. New: `age-closing.test.ts`.
- `landing.spec`: the age question's two tests and the email boxes' → the new box at every key size, and the boxes in Settings. Promises 30 px under the caption → under the caption or the links, whichever is lower. Swipes 120 → 50 px, up-drag 100 → 50 (the picture is smaller).
- `ban-sign-in`: the age step's route and its "asked first, nothing made" part are gone, signup, password and claim join its routes, a closed account answers `closed: true`. `funnel`, `throwaway-emails`, `scoresheets`, `autochess-route`, `purchases`: no age cookie or `age_ok_at` in their set-up (`purchases` checks it's cleared). `body`, `hidden-room`, `town-here`: no `tooYoung`. `account-data`: the new tables and columns.
- `fairplay-admin`: 7 → 8 forms (support code). `handbook`: the closed account's sentence. `autochess-online.spec`: a name of its own per test. `i18n`: the age question's lines out, sign-up's in. `languages.spec`: the landing page's entry → 9 sign-up screens.
- Eric's rules' guards (the director OK'd them): `fairplay.spec` signs in through the new box, and its ban test clears the storage and sets its cookie from a plain page, then opens the app once (the clear moved, the reload → that opening, no check removed: a late answer could take the cookie away, and a second load could cut the ban answer off); `town-chat.spec` loses its too-young device.
- `guest-limits`: email boxes as ticked at sign-up, first one on in the US → both off; the trial's end names the new ways in. `payments`: under 13 → no band.
- `chat-mod.spec`: `.fd-note` → `.edit-name-line`. `profile.spec`: Buy asks back. `testers.spec`: picks a username. `signup.spec` (new here), changed since the review: "address. Not confirmed." on one line → on two; the address's title → its whole text shown.
- `server-lines`: out, six lines the server no longer sends (the age gate's two, a guest's name, read-only chat, and the age lines on reporting chat and on challenging). In, five of sign-up's (closed for age, ranked needs a confirmed email, name change used, name taken, no @). `no-english`: its exception for sign-up's "you@example.com" is out. `account-load`: its test for a device marked too young is out. `permissions-table`: the age step's row → six rows for sign-up's routes; a profile save's name is a new one, the same each time for one player (one name change). `account-gone` and `ban-stands`: sign-up's writes join them, the way back in also with a second account on the same address. `trade-confirm`, `trades.spec`: the friend's email line, "needs to add an email address" → "needs to confirm an email".
- `accounts`: the config has `minAge`. `payments-admin`, `refunds`: `closedSignIn` true/false → the row or null. `closed-accounts`: `pastKeep` takes the days. `alerts`: "past their 90 days" → "past their days". `friends`: index `users_name_signed` → `users_name_account`.

**Local, with main 332353159 (#1831, #1833) merged in:** typecheck clean; all unit tests of the server, the app and the core (9,606) pass; `signup`, `account`, `trades` and `languages-coins` pass (phone, and the trades screens on computer too; the first two run on the phone only by design). The trade page's boxes measure the same with the old and new lines at all 8 key sizes. Pictures: branch `stills/signup-password`. Note: `docs/decisions/2026-12-24-sign-up.md`. **Lane:** full (sign-in, stored data).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtKr3hkpj4iNUsJNDE
