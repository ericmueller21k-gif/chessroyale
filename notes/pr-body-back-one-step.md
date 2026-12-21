Title: Back goes one screen back: a crate's page and other views inside a page are history steps

**Lane:** targeted (navigation shared by every screen's top Back; a standing rule added). Branch `claude/back-one-step`.

**What changed for players** (Eric, Dec 21, on the shop with a crate open: "This back button should always go one screen back, right now it goes back to homepage")
- A view opened inside a page that takes its place is now a step of its own. The top Back and the phone's back gesture close it first, and the next Back leaves the page to where you came from.
- Screens whose Back changed:
  - Shop & crates, Crates tab: a crate's page (series, Mythic, Claus, boss crates), the boss crate choice and a Welcome Crate's page. Back shows the Crates list (it went home, or to the page before the shop). Its "‹ Crates" is unchanged.
  - The same inside the inventory layer and Chess Town's shop layer: Back closes the crate's page, then the layer.
  - Friends → "Requests sent and blocked": the back gesture now returns to Friends (it left Friends). Its "Back to friends" is unchanged.
- Unchanged, already one step back since Dec 3 (`pageBack`): Settings, Handbook, Friends, Ladder, the Weekly Cup's pages, profiles, Boss Battle. Queue and Squads' leave buttons, the town's Back (still asks first) and pop-ups keep their own close.
- Tabs (Shop / Crates / Locker) are not steps: Back from any tab leaves the shop.
- No layout or text change.

**How**
- `packages/app/src/back-steps.ts` (new; PageLayer.tsx's step code moved there unchanged and re-exported, so a screen can use it without importing the shop): `useInnerStep(onClose)` is a page layer's history step marked as an inner view. `closeInner()` closes the top step when it's an inner view's (never a layer's or pop-up's over it).
- `BackButton` (FrontDoor.tsx) runs `closeInner() || onClick()`, so every top Back gets the rule with no per-screen wiring.
- `syncStep` (front-steps.ts): a page opened while an inner view's or pop-up's step is on top replaces that step instead of pushing over it, so Back never has a dead step to take twice (e.g. home's Quests → a page, then Back, then Back).
- `e2e/areas.json`: `back-steps.ts` joins "the front door's pages in the history".

**Checks** (none changed or removed; added only)
- New guard for Eric's new rule (docs/rules/eric.md, "Back goes one screen back, everywhere"): `e2e/home-layout.spec.ts` "Back is one screen back (Eric, Dec 21)": home → Shop → Crates → a crate, Back is the list, again home; Profile → Open locker → Crates → a crate, the back gesture and Back close it to the list, then Back is Profile, then home.
- `packages/app/test/front-steps.test.ts`: a page over an inner view's step replaces it (no push).
- Local: typecheck; front-steps and friends unit tests; the new guard, "every page is a step in the history (Dec 3)" and shop "a crate page (Dec 2)" on phone and desktop, all green.

Decision: `docs/decisions/2026-12-21-back-one-step.md` (103 words). Area page: `docs/areas/hub.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
