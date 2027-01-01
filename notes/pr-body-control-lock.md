# The Control Room's guard: its own address, three sign-in locks, and a passkey for every change

Part 4 of the Control Room (Eric, Dec 31: "it would have to be very well protected"). Parts 1 to 3 put their pages and actions behind it.
**Players see no change.** Its settings are empty, so as merged it's shut to everyone and every address of it answers "Not found".

**What's here** (`docs/areas/control-room.md`)
- `control.ts`, the only way in, in order: its own address, Cloudflare Access's signed token, a session made by a passkey, and a passkey's yes
  to each exact change. Anything missing is a refusal. The game's own address answers 404 for all of it.
- `control-routes.ts`, the list: one row for each page or action, with a function for each caller (Eric, Claude's key, a request's helper). A caller
  with no function is refused.
- `passkey.ts` and `control-passkeys.ts`: passkeys on the platform's own crypto with no new package, the set-up code, devices, signing out and a record.
- The front end's build, when part 1 adds it, is served behind the same locks, under a policy that runs only its own files.
- `access.ts`: the token check is shared, and also reads who a person is. `viaAccess` answers as before.
- Four new tables (`control_keys`, `control_asks`, `control_door`, `control_codes`), covered by Delete account and Download my data.
- `index.html`: on an address that starts with `control.`, the game doesn't start and goes on to `/control…`. The service worker leaves the Control Room's build out.

**Eric's clicks: none before this merge.** They come before and after the small PR that opens it: `DEPLOY.md`, "The Control Room".

**Not yet:** today's `/admin` pages get their own passkey step after parts 2 and 3, before it opens.

**Checks changed (old → new)**
- `permissions.test.ts`: every address the code names has a row in its table → the same but `/api/control/…`, whose own list (`CONTROL_ROUTES`) is
  asked instead: each row must answer 404 to every kind of player on the game's address.
- `account-data.test.ts`: the four new tables' columns added. `plays-as-admin.test.ts`: `control.ts` added to the places that ask the account alone.
- `cloudflare-workers.ts` (the tests' stand-in): one more empty class. `theme.test.ts`: its stand-in page
  has a `location`, which `index.html`'s first script now reads. None removed; no guard test of `docs/rules/eric.md` changed.

**Tested:** the typecheck, and every unit test of the server (4,164). Core's and the app's ran in full before the review's fixes, then the ones they touch.
`control.test.ts` tries each lock and refusal alone. `control-lock.spec.ts` sets up, signs in, approves a change, and adds and removes a device in
a real browser. Not tried: a real iPhone, and Cloudflare's own Access, which needs the address to exist.

**Full lane:** please add `full-e2e`. Independent review: no way past a lock found; its fixes are in.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtHTfzhpXsjDhN57St
