# Back never opens something you closed

Eric, Dec 30: "I just went to auto chess, hit back … it keeps bringing up a pop-up of the friend code … when we do back buttons, we need to make sure like the back
button is taking us back to the screen we were just on. … I had already X'd out of it. So clearly it … is reloading something I've already exited out of."
His rule (docs/rules/eric.md, "Back goes one screen back, everywhere"). Read `notes/briefs/rules-common.md` first, `docs/areas/hub.md` and `docs/decisions/2026-12-21-back-one-step.md`.

## Part 1, right away, its own branch `claude/back-reopens` (off main), sha to the director as soon as it's ready
The cause, read by the director: `homeIntent` in `packages/app/src/App.tsx` (:666, set by the side menu's Play with friends and Daily Quests and by /bosses) is never cleared
once Home has acted on it. Home reads it as it mounts (`screens/Home.tsx` :766, :808, :857, :1014), so every way back to home (Auto Chess's Back, a game's end, the town, a
page over it) opens the friends, quests or boss window again, closed long ago. Reproduce it first with real taps (phone and computer: Play with friends → X → Auto Chess → Back).
Fix the cause: an intent is used once. Whatever you choose, a window still open when its screen goes stays as today's rules say.
A test on phone and computer: each kind (friends, quests, boss) opened from the menu, closed by its X, by a tap outside, by Back; then Auto Chess, the shop, the town, a solo battle's
Home, and back: nothing opens by itself. It must fail on main.

## Part 2, the sweep, branch `claude/back-sweep` (off part 1)
Walk every screen a player can reach and every window on it, on phone and computer: open it, close it each way it closes (X, OK, a tap outside, Escape, the top Back, the browser's
Back), go somewhere else, come back by the top Back AND the browser's Back. Two questions each time: is this the screen I was on just before, and did anything open that I had
closed? Write a script that walks it (state read from the page), not only by hand; run it on real sizes (390x844 and 1366x768). Include: Auto Chess entered from home, the shop,
the profile and the side menu; the locker's tabs; the crate openings; settings' windows; friends' add-by-code, invites, the party windows; the Handbook at a section; events; the
ladder → a profile → locker; the town's shops; the end pages; a reload in the middle of each. Fix what's wrong at its cause; anything that would change a rule in
docs/rules/eric.md or a guard test comes to the director first. Report a table: screen, how closed, where Back went, right or wrong, fixed or not.
Lane: targeted. No new texts expected. PR bodies `notes/pr-body-back-reopens.md` and `notes/pr-body-back-sweep.md`.
