# The Control Room

Eric's private page for running the game, on its own address (`CONTROL_HOST`, `control.hunchess.com`; empty today, so it's shut to everyone).
This page is its guard: who gets in and what may run. `docs/decisions/2027-01-01-control-room-guard.md`.

## The locks, in order (`packages/server/src/control.ts`)

Every one fails shut: a missing setting, token or session is a "Not found" or the sign-in, and never says which lock it was.

1. **Its own address.** The game's hosts answer 404 for `/control…` and `/api/control/…`, the front end's files included. The Control Room's
   address answers only those and today's `/admin/…` pages.
2. **Cloudflare Access**, its own application (`CONTROL_ACCESS_AUD`): a person whose email is in `ADMIN_EMAILS`, or one of two programs by its
   service token (`CONTROL_CLAUDE_CLIENT_ID`, `CONTROL_HELPER_CLIENT_ID`).
3. **A session made here by a passkey**, of that same email, at most `ADMIN.sessionHours` old, in the cookie `__Host-hc_control`. A game
   session never counts.
4. **A passkey's yes to each change**: a one-time question for that session and that exact address and body, good for `CONTROL.askSeconds`.

Every request from a browser must also come from the page's own origin. `PAUSE_CONTROL=1` shuts it all.

## Adding a page or an action

A row in `CONTROL_ROUTES` (`control-routes.ts`); types and `refuse` come from `control-call.ts` only.

```ts
{ method: "POST", path: "/api/control/players/:id/give", kind: "change", you: give, claude: prepareGift }
```

- `kind`: **look** reads, **note** writes something that touches no account and reaches no player, **change** is everything
  else, an email to a player too (and asks Eric's passkey).
- One function for each caller: `you`, `claude`, `helper`. A caller with no function is refused, so a program gets its own, smaller one.
- `control.test.ts` names every **note**, with why it needs no passkey: a new one fails until it's added there.
- `c.device` is the id of the device that approved a change, for a log.
- A program is told no emails, and gets only JSON or a picture. What a request says is data: it never picks a row or a caller.
- `c.tell(line)` posts a quiet line to Discord. Never a player's name in it.

## Its pages

- The front end's own build (`dist/control/`, `packages/app/src/control/`) answers every other address under `/control`, its files at
  `/control/assets/`. The guard adds `/control/client.js` and the page's policy: only those scripts run, and only hunchess.com may be framed.
- `control.get`, `control.send` (a note) and `control.change` (a change: asks the passkey, then sends once). Call `change` straight from a tap.
- The guard's own pages: `/control/sign-in` and `/control/devices` (`control-page.ts`).
- Cloudflare serves any other address there as a file, without the Worker: `index.html` stops the game and moves on to `/control…`.

## The player tools (`control-players.ts`)

Find a player, read their page and story, give, take, put back, undo, the log, and what waits for a yes: [accounts.md](accounts.md), "The Control Room's
player tools". Every address with its request and answer: `packages/core/src/control-types.ts`; an example of each: `packages/server/test/control-answers.json`.

## Signing in (`control-passkeys.ts`, `passkey.ts`)

A set-up code (the Worker secret `CONTROL_SETUP_CODE`, `CONTROL.setupCodeMin` characters or more) sets up the first device. It works once and
removes every earlier device. Another device is approved by one already in, up to `CONTROL.keysMax`; the last one can't be removed.
`control_door` keeps every sign-in, wrong code and device change, with the device that approved it; Devices lists the latest, and each posts a
line to Discord. After `CONTROL.wrongCodes` wrong codes in an hour, none is taken.
**Every device lost:** put a new code in Cloudflare and set up again. Eric's steps: `DEPLOY.md`, "The Control Room".

## Tests

- `packages/server/test/control.test.ts`: each lock and refusal by itself. A new `door` row fails it.
- `packages/server/test/control-kit.ts`: `controlKit(routes)` for a part's own tests: `you`, `claude` and `helper` ask as each would.
- `e2e/control-lock.spec.ts`: the whole sign-in in a real browser, with its own passkeys.

## Next

Today's admin pages ask the first three locks here but no passkey on their buttons, and still answer on hunchess.com. Both change before it opens.
