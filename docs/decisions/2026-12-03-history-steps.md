# One history step per page (Dec 3, 2026)

The flows review (`review/fable-flows`, problems 1 and 2) found that the phone's back gesture left HunChess from every menu page, and every page's Back went home.
Each front-door page now has its own history step (`front-steps.ts`), so Back and the back gesture return to the page before. Home's Quests and Chat pop-ups use PageLayer's step hook.
A page's step stores the page itself, because a reload keeps the history and the page has to come back from it. Boss Battle's new address is `/boss`.
Home's first step still leaves the site, and games add no steps. Settings from the town still asks before leaving, because Eric's guard test checks it.
More: [hub.md](../areas/hub.md), "Pages and the history".

**Eric's OK (Dec 3):** a town boss's "Challenge alone" opens Boss Battle at `/boss`, its own address, like every other way in. His
guard `town-leave.spec.ts` ("a boss's challenge from the town…") now expects `/boss`; its confirm and screen checks are unchanged.
Eric: "yes, I give my okay. That sounds like we should be utilizing that… especially if that makes it easier to turn into an app later."
