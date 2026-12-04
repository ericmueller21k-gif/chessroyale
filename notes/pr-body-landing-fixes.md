## Review fixes (Dec 4; the review on `review/pr-1225`)

Fixed: M1, M2, M3, S1, S2, S3, S5, S6, S7, S8; S4 checked (no double count). Not done: M4 (the sounds PR and Eric's wording), S9, the Nits.
Decision note: `docs/decisions/2026-12-04-landing-review-fixes.md`. Stills: `stills/landing-overhaul`, `review-fixes/`.

### What a player sees
- **Short computer windows scroll** (M1): below the height the page needs (about 706 px at 1280 wide, 760 at 1024) the page scrolls, laid out as at that height. 1440 × 900, 1920 × 1080 and 1280 × 720 measure the same as before, box for box.
- **The links and credit never sit on the promises** (M2, 1024 × 768).
- **The age question comes before a way in is used** (S5): on a device that hasn't answered, a tap on Google or "Email me a code" asks first, and nothing is sent until the answer. **New, for the director and Eric to weigh:** "I already have an account" under the question goes on without it, which keeps Eric's Nov 12 rule (a fresh browser signs in to an account with no birthday). Dropping the link is one line. The question also has "Back", and the guest link stays (S1).
- **A too-young answer** keeps the box's size (S2), and when a code was waiting, the server deletes that code's record at once.
- **A returning device's "Email me a code"** moves nothing (M3). On 1280 × 720 that visitor's page scrolls by 54 px, as the box is 357 px with the email boxes.
- **Words:** "Everything you can buy is cosmetic." (landing and Handbook), "A real person reviews the case before anyone is banned.", "1 v 1 is plain chess on a real clock for a real rating.", the 1 v 1 slide "Ranked 1 v 1 is a full game of true chess against one opponent on a real clock.", and the code's button says "Continue" on the landing.
- **Light theme:** a darker Read more under Chess first, the credit and the idle dots (5.0:1, 6.0:1, 3.3:1).
- **Slow connections:** a clip that hasn't started in its slide's 5 s is dropped and the next slides show stills.

### Guard test touched (eric.md: needs Eric's OK)
- `e2e/fairplay.spec.ts`, "a ban means you can't sign in (Eric, Nov 13)": only its `emailSignIn` helper's steps. Old: Email me a code → the code → "Sign in". New: Email me a code → "I already have an account" → the code → "Continue". Every check of the ban is as it was.

### Changed checks, old → new
- `e2e/landing.spec.ts`, "landing on a computer": **added** 1366 × 650, 1280 × 650, 1100 × 620, 1024 × 768, 1024 × 600: no sideways scroll, nothing past the page's end, the promises at least 8 px under the links/credit and the caption, the last Read more and the credit reached with the mouse wheel. The fit sizes' checks are unchanged.
- `e2e/landing.spec.ts`, "Sign in's age question with the email boxes … keeps Sign in's box" (title lengthened): old: email → code → "Sign in" → the question, then Google's question, at 390, 320 (and 1280 × 800). New: the same two, reached through "I already have an account" and "Continue", **plus** the question asked before the send (nothing sent, the guest link visible, Back keeps the address), a too-young answer (box and everything under it the same), and a device that answered before (`age: "ok"`): the code's step keeps the box, at 390, 320, 1280 × 800 and 1280 × 720. `boxes()` now also reads where the demo and the promises sit.
- `e2e/landing.spec.ts`, the main landing test: old `LANDING_SLIDES[1].blurb` contains "full, true chess" → new contains "a full game of true chess". Old: Continue with Google goes to Google at once → new: the question shows, nothing went to Google, "I already have an account" goes on. **Added:** one tap on "Play as a guest" sends one count.
- `e2e/landing.spec.ts`, the two long-code tests: the code is reached through "I already have an account"; the button "Sign in" → "Continue".
- `e2e/landing.spec.ts`: **new** "a slow connection (S3)".
- `e2e/age-gate.spec.ts`, "under 13": old: email → code → "Sign in" → the question; `Email` field count 0; the box's words free of numbers. New: email → the question at once; no `/api/auth/email/start` request and no `email_codes` row; the `Email` field hidden (kept, unseen, for the answer); the guest link visible; the words check leaves out the guest link's note ("one 50 v 50 a day"), which now shows under the question.
- `e2e/age-gate.spec.ts`, "Sign up (a guest's profile) …": on the landing the question now comes before the code (answer, then code, then "Continue").
- `e2e/age-gate.spec.ts`, "Sign in on a fresh browser (Eric, Nov 12)": old: a known account signs in with `asked()` empty. New: the landing's question shows, "I already have an account" goes on, `asked()` is `[AGE_STEP_LINE]`, and still no answer is sent. The account from before the question is reached through the same link.
- `e2e/age-gate.spec.ts`, "Sign in, then the question, then the code no longer works": reached through "I already have an account" and "Continue".
- `e2e/age-gate.spec.ts`: **new** "too young after \"I already have an account\"": the answer carries the address and code, and the `email_codes` row is gone.
- `packages/server/test/age-gate.test.ts`: **new** group "too young with a sign-in by email waiting" (3 checks).
- `packages/server/test/funnel.test.ts`: **added** 30 POSTs count 30.
- `packages/app/test/age-gate.test.ts`: **new** "too young with a code waiting".

### Ran locally
`npm run typecheck`; unit: server `age-gate`, `funnel`, app `age-gate`, `handbook`; e2e (both projects): `landing`, `age-gate`, `account`, `handbook` (26 passed, 11 skipped by project) and `fairplay`'s ban test (2 passed).
