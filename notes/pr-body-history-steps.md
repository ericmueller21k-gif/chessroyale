Title: One history step per page: Back and the back gesture return to the page before

## What changed for players
- The back gesture on a menu page goes to the page before it instead of leaving HunChess. This covers Settings, the shop/locker, Friends, the ladder, the Events pages, the Handbook, every profile and Boss Battle.
- Each page's Back goes to where you came from. Profile → Settings → Back is Profile, Profile → locker → Back is Profile, and Friends → Private lobby → back is Friends.
- The back gesture closes home's Quests and Chat pop-ups.
- A reload on Boss Battle (new address `/boss`), Settings or the shop stays on that page. A boss battle reloaded mid-game comes back on Boss Battle (not home) with its "You have a game in progress" card, and Forfeit leaves you there.
- A page reached from a game (the Weekly Cup's "Back to the event", a computer's side menu out of a game) shows its own address, so a reload stays on it. Before the fix it kept `/` (#1216's red `events.spec.ts:37`).
- There's no new text.

## What stays the same
- Back from home on the first step leaves the site.
- A match, a queue, a game or the town adds no step, and a back there changes nothing on screen.
- Settings from the town still asks "Leave Chess Town?", because Eric's guard (`town-leave.spec.ts`, "a computer's side menu asks first") checks it. Opening it over the town needs his OK.
- A town boss's "Challenge alone" still opens Boss Battle at "/", which the same spec checks.

## How
- `packages/app/src/front-steps.ts` pushes each page's step as App.tsx draws it. The step stores the page and the page under it in `history.state`, so it survives a reload.
- App.tsx's single popstate asks layers first, then the town, then shows the step's page.
- PageLayer's step logic moved into `useBackStep` and `BackStep`, which home's Quests and Chat pop-ups now use too.
- `goHome`, the page openers, ProfilePage, Friends and the Handbook no longer write addresses themselves.
- The walkthrough opens the shop's Crates tab directly, still at `/shop?crates`.

## Checks
- Added one check to `e2e/home-layout.spec.ts`: "every page is a step in the history", on phone and computer.
- `e2e/areas.json` has a new area for `front-steps.ts`.
- Added: `packages/app/test/front-steps.test.ts` (3 unit tests), and in `e2e/ranked-1v1.spec.ts` "ranks in the game" on a computer, the side menu's Ladder out of the game lands on `/ladder` (it failed without the fix).
- Changed (no guard test among them; `town-leave.spec.ts:243` is untouched, waiting on Eric):
  - `xp.spec.ts:564` "a solo battle left mid-game": its helper started every battle from home's Boss Battle button → from Boss Battle itself when a reload brought it back there.
  - `xp.spec.ts:666` "a file dropped with no deploy": waited for any `framenavigated` (which fires for the `/boss` pushState, so START could hit the unloading page on CI) → waits for the new page's `load` and checks it's at `/boss`.
  - `front-steps.test.ts`: 3 more unit tests (opening Boss Battle pushes `/boss`, a reload there adds no step, each page's address opens it).
- Local runs: typecheck passed and the app's unit tests passed (3,348).
  - After the address fix: `events.spec.ts:37` and the history check, phone and computer, 4 passed; `ranked-1v1.spec.ts:564` on a computer passed; typecheck and the app's unit tests (3,365) passed.
  - After the reload fix: `xp.spec.ts:564` and `:666` (phone), `events.spec.ts:37`, the history check and `ranked-1v1.spec.ts:578`, phone and computer, 8 passed; a reload on Ladder, Settings, Boss Battle, the Handbook and past events, phone and computer, each came back on its page and its Back went home.

**Lane:** targeted. Decision: `docs/decisions/2026-12-03-history-steps.md`. Area page: `docs/areas/hub.md`, "Pages and the history".

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsP3VjhTmrBDosXaXQ
