## One history step per page

From the flows review (`review/fable-flows`, problems 1 and 2). The phone's back gesture used to leave HunChess from every menu page, and every page's Back went home.

**What changed**
- Each front-door page now has its own step in the history: Settings, the shop, Friends, the ladder, the Weekly Cup's pages, the Handbook, every profile and Boss Battle. `packages/app/src/front-steps.ts` pushes the step as App.tsx draws the page, and the step carries the page (and the page under it) in `history.state`, so it comes back after a reload.
- A page's Back and the back gesture both go to the page before it. Profile → Settings → Back is Profile, and back again is home.
- Home's Quests and Chat pop-ups get a step through PageLayer's own hook (`useBackStep`, `BackStep`, taken out of `PageLayer`), so the back gesture closes them.
- New addresses: Boss Battle is `/boss`, with `?mode=raid` for the full screen. `/settings` and `/shop` are now written as they open, so a reload stays on the page. The walkthrough opens the shop's Crates tab directly instead of rewriting the address.
- `goHome`, the page openers, ProfilePage, Friends and the Handbook no longer write addresses themselves. Friends and the Handbook keep the step's state when they update their own address.

**What stays as before**
- Back from home on the first step leaves the site.
- No step is added in a match, a queue's stage, a game or the town. A back there changes nothing on screen.
- The town's own step and its layers work as before.
- A town boss's "Challenge alone" still opens Boss Battle at "/". A step with no page keeps its own address, and the guard in `town-leave.spec.ts` checks that.
- Settings from the town still asks "Leave Chess Town?". Eric's guard test (`town-leave.spec.ts`, "a computer's side menu asks first") checks exactly that, so changing it needs his OK.

**Player-visible changes**
- The back gesture on a menu page goes to the page before it instead of leaving the site.
- Back goes to where you came from. Profile → Settings → Back is Profile, Profile → locker → Back is Profile, and Friends → Private lobby → back is Friends.
- A reload on Boss Battle, Settings or the shop stays there.

**Lane:** targeted, though App.tsx means the front door's specs all run. Decision: `docs/decisions/2026-12-03-history-steps.md`. Area page: `docs/areas/hub.md`, "Pages and the history".

**Tests**
- Added one check to `e2e/home-layout.spec.ts`: "every page is a step in the history". It covers Profile → Settings, back to Profile and then home, a reload on Settings followed by its Back to Profile, and a town layer's back gesture, on phone and computer.
- `e2e/areas.json` has a new area for `front-steps.ts`, with the specs that cover pages and Back.
- Local runs: typecheck, the app's unit tests (3,348 passed), and handbook, walkthrough, town-leave and the new check, all green after the last fix (39 passed). Before that fix, home-layout, home-card, friends, public-profile, events, town-desktop and quests had all passed (150 passed); I didn't re-run them after it.
- No existing check was changed or removed. No guard test in `docs/rules/eric.md` covers today's Back.
