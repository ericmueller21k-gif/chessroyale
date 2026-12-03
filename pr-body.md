# The landing page overhaul (Eric, Dec 3)

**Merges after the sounds PR (`claude/own-sounds-all`)**, which makes the footer's sound credit true.

## What players see
- The wordmark, larger and with no tagline. On a computer it is level with the top of the demo.
- A carousel of the modes: 50 v 50, 1 v 1, Squads, Boss Battle and Chess Town. Each slide is a short muted loop of the real game in the page's theme: square on a phone and 16:9 on a computer. The page has dots and takes a swipe, and it moves on every 5 s until a tap or swipe. Each slide has a one-line caption.
- One sign-in box, "Sign in or sign up", with Google and the emailed code. For someone new they ask the age question first. A quiet "Play as a guest" link sits under them.
- Chess first, HunChess AntiCheat and Rank Protection. Each has its badge, three points and Read more, which links to its heading in the Handbook.
- The footer has the Handbook and legal links, then the sound credit.
- Everything sits on the tan or dark background, with no white boxes. On a computer the page fits with no scroll.
- The FAQ and the old 25 s reel are gone. The Handbook's Chess first gets AntiCheat's two new points under its own headings.
- `/admin/ops` gains a "Front door" table: guest taps, sign-ups, and sign-ups after playing as a guest, for today and the last 7 days. These are counts per day only, stored in `meta`.

## Checks changed (old → new); none guards a rule in docs/rules/eric.md
- `landing.spec` "demo loop… FAQ" → "the mode carousel…". It checks the dots, the auto-advance and its stop, swipes, nothing moving, the texts against their sources, the guest link, one way in, and the sound credit.
- `landing.spec` computer: a 16:9 reel and a scrolling right column → a 16:9 demo, no page scroll at 1280/1440/1920, the wordmark level with the demo, and the promises under the caption.
- `landing.spec` "Sign up opens the box at Sign up" → opens the landing's one box. The age-question check no longer has the Sign up switch. The email boxes' Sign up half moves to a guest's profile.
- `age-gate.spec`: the under-13 flow now goes through one way in (a way in, then the question). The "Sign up: question first" check moves to a guest's profile. The fresh-browser check sees no Sign up.
- `age-gate`, `quests` and `landing` specs: the guest button "Play vs 99 bots as a guest" → "Play as a guest". `fairplay.spec`: the landing heading.
- `handbook.test`: Chess first's cap rises from 350 to 410 words, and the check also covers the two new points and two headings.
- New: `server/test/funnel.test.ts`.

## Tests
- Typecheck passes, and so do the app, core and server unit tests.
- e2e locally (phone and desktop): the changed tests in `landing`, `age-gate`, `quests` and `fairplay` pass (22 passed, 6 skipped by project). CI runs the landing area plus the smoke set.

Lane: **full** (`full-e2e` label, an independent review). The sign-up batch in accounts.ts gains a count, and one way in changes how a new player reaches the age question, which is sign-in and legal (CLAUDE.md). The screens alone would be targeted; the director decides. Decisions: docs/decisions/2026-12-03-landing-overhaul.md, -landing-one-way-in, -landing-guest-quiet, -landing-boiled-down.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvQDHcGsHjg3NG7b36
