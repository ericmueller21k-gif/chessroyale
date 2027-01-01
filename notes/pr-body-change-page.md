Part 3 of the Control Room, as a try-out Eric can use from his iPhone. It sends nothing and says so on the page.

**What it is**
- `/sizes?change`, admins only, with a link from the sizes page.
- Pick a screen, a size and light or dark. Draw with a pen, arrow or box, pin a note, type new words, and make a thing bigger, smaller, moved or hidden.
- Send shows what a helper would get. The draft stays on that device.

**For players** nothing changes. The page is its own chunk, loaded only from the sizes page with `?change`, and left off the service worker's list (`vite.config.ts`), so no player's device downloads it. `main.tsx` is untouched.

**How it works**
- The screen is the real one in a frame, with a sheet of glass over it that takes the drawing.
- A marked thing is remembered by its test id, class names, words and place in the page, so it can be looked up again.
- Under 1200 px wide the page goes step by step; above that it has three columns.

**Not done yet**
- Saving requests, starting a helper, and the Control Room's own address.
- Things drawn on a canvas can't be picked, only drawn over.
- Finding a thing again is not yet proved across two builds.
- Not tried on a real iPhone.

**Checks changed**
- `no-english.test.ts`, our own pages in English: `(dev|sizes)/` → `(change|dev|sizes)/`.
- New: `e2e/change-page.spec.ts` (refused to anyone not an admin; every kind of mark ends up in the request; the page isn't on the service worker's list).

**Tested** app and core 6380 passed, 4 skipped; server 4109 passed; typecheck; change-page e2e 6 passed. Looked at in the key sizes.

**Lane** targeted. Decision: `docs/decisions/2026-12-31-change-a-page.md`.
