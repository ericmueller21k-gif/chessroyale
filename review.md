# Review of PR #1225: the landing overhaul

Head `e1ed053b` against `origin/main` (`1d502f6b`), Dec 4, 2026. Read-only: no code changed, nothing posted on the PR.

**Counts: 4 Must, 9 Should, 8 Nit.**

How it was checked: the diff read whole (Landing.tsx, SignIn.tsx, landing-slides.ts, chess-first.ts, the landing's CSS, funnel.ts, accounts.ts,
api.ts, the specs); the built app on `wrangler dev`, signed out, in Chromium at 390 × 844, 320 × 568, 1024 × 600, 1024 × 768, 1100 × 620,
1280 × 650/720/800, 1366 × 650/657/768, 1440 × 760/900, 1536 × 730, 1600 × 760 and 1920 × 1080, light and dark; the sign-in walked with a
real local code (a new device, the age question, a too-young answer, and a device that had answered before); a throttled connection
(400 kbit/s, 400 ms); Tab order; contrast computed from the page's own colors. Not checked: Turnstile's widget and a real Google trip
(neither is set up locally), Safari, and a real phone.

Stills (in `stills/`): `phone-390-light`, `phone-390-dark`, `phone-320-light`, `pc-1440-dark`, `pc-1366x650-light` (M1),
`pc-1024x768-dark` (M2), `ageok-code-1280` (M3).

## Must

### M1. On a short computer window the promises are cut off and the page can't scroll
`packages/app/src/styles.css:31818-31823` (`height: var(--app-h); overflow: hidden`), and the sizes in `e2e/landing.spec.ts:46-54`.

A 1366 × 768 laptop's browser window is about 1366 × 650. Measured:

| Window | What is cut (no scroll to reach it) |
| --- | --- |
| 1366 × 657 | all three Read more links |
| 1366 × 650, 1280 × 650 | each promise's third point and all three Read more links |
| 1100 × 620 | 2 to 3 points of every promise and the Read more links |
| 1024 × 600 | every point, the Read more links and the sound credit |

Everything fits at 1280 × 720 and up, 1366 × 768, 1440 × 760, 1536 × 730. The spec only tries heights of 800, 900 and 1080 (and 720 by
the PR body), so it passes. This breaks "nothing hidden", and the links can't be reached by any means but the keyboard.

Suggested fix: below the height the page needs (about 700 px today), let the page scroll (`overflow-y: auto`, `height: auto`,
`min-height: var(--app-h)`) or fall back to the phone's stacked layout; add 1366 × 650 and 1280 × 650 to the computer check, asserting
every `.lp-more` and `.lp-credit` is inside the window or the page scrolls.

### M2. At 1024 × 768 the footer is drawn over the promises
`packages/app/src/screens/Landing.tsx:197-199` (`fitComputer`'s `--lp-lift`).

At 1024 × 768 (an iPad on its side, or a small window) the lift is 133 px. It is bounded only by the caption on the left, so the promises'
row slides up under the right column: "Handbook · Privacy · Terms · Copyright" and the sound credit sit on top of the HunChess AntiCheat
and Rank Protection headings and their first two points (`stills/pc-1024x768-dark.png`). Text over text, unreadable.

Suggested fix: bound the lift by the right column too: `lift = min(top − caption.bottom − gap, top − foot.bottom − gap)`. Add 1024 × 768
to the spec with a no-overlap check between `.lp-foot` and `.lp-promises`.

### M3. On a device that has answered the age question, "Email me a code" moves the whole page
`packages/app/src/components/SignIn.tsx:153-178` (`Reserve`'s copy for `after` has no email boxes); the guard `e2e/landing.spec.ts:395`
only tries a device new to us.

A returning player who signed out (the `age ok` cookie is set) gets the two email boxes under the ways in. The kept room doesn't include
them, so the code step is taller than anything reserved. Measured, email step → code step:

| Window | Sign-in box | What moves |
| --- | --- | --- |
| 390 × 844 | 372 → 389 px | the three promises and the footer, 17 px down |
| 320 × 568 | 390 → 465 px | the same, 75 px down |
| 1280 × 720 | 310 → 371 px | the demo and its caption 31 px down, the promises and footer 61 px down; the promises' third points and Read more are then cut off, and the sound credit touches the rule (`stills/ageok-code-1280.png`) |

A new device is steady at all three sizes (checked), so this is only the reserve's gap. It breaks "nothing shifts" (eric.md, Every
screen), on the commonest returning visitor.

Suggested fix: pass `age === "ok"` into `Reserve` and put `<EmailBoxes>` (inert, unlabeled) in its `after` copy. On a computer the box is
then 371 px from the start, which overflows 1280 × 720, so do it with M1's fix. Extend the 395 check to a device with the cookie, at 390,
320 and 1280 × 720.

### M4. The sound credit isn't true on this branch, and its last sentence can't be backed as worded
`packages/app/src/landing-slides.ts:54` (`SOUND_CREDIT`), shown at `Landing.tsx:282`.

1. **Merge order.** The PR body says it merges after `claude/own-sounds-all`. That branch (`bdb3ded9`, "the CC0 cuts, their credits and
   script deleted") is not in `main` and has no open PR. Until it lands, the game still ships CC0 cuts, so "Every sound … was made for the
   game by us" is false. Nothing but a sentence in the PR body holds the order.
2. **"None of it was made with AI."** The sounds are synthesized by scripts (`scripts/make-sounds.py`, `piece-sounds.py`,
   `crowd-sounds.py`, …) whose commits carry `Claude-Session` lines: the code that makes each sound was written in AI sessions. The
   Handbook's own credit (`handbook/content.ts`, Credits) makes the narrower claim that holds: "No AI music generators, and nothing copied
   from anyone else's music." A public, checkable claim on the front door that our own commit history contradicts is a consumer-law risk
   (legal calls are ours, Nov 30).

The line is Eric's, word for word, so changing it is his call. Suggested fix: don't merge before the sounds branch is in `main`; ask Eric,
with the fact above, whether the last sentence becomes the Handbook's ("No AI music generators were used.") or stays.

## Should

### S1. The age question on the landing has no way out, and "Play as a guest" disappears while it shows
`SignIn.tsx:131` (`{!ask && props.after?.()}`) and the switch row dropped for `oneWay` (`:132`, `:136`).

After the code (or Google) a new player sees only the question. Elsewhere the Sign in / Sign up switch drops the pending sign-in; here
there is none, and the guest link is gone, so the only ways out are answering or reloading. The link's room is already kept.
Suggested fix: keep `after` on screen during the question, and add a quiet "Use a different email" that calls `dropPendingSignIn()`.

### S2. A too-young answer shrinks the box and everything under it jumps
`SignIn.tsx:86-95` (the `age === "under"` return is outside `.signin-stack`, so the kept height is dropped).
Measured: the box 307 → 172 px at 390 (promises and footer 135 px up), 365 → 211 at 320, and on a computer the footer 121 px up.
Suggested fix: render the line and `after` inside the stack so the floor holds.

### S3. On a slow phone the clips never play, and the carousel keeps starting downloads
`Landing.tsx:33-46` (the 5 s timer) and `:106-124` (`SlideClip`).

At 400 kbit/s: no clip was playing during its own 5 s (one reached 0.1 s); each move to the next slide started the next clip's download
(five in 25 s, about 1.35 MB on a phone) and the second lap asked for `crowd-light.mp4` again (`Cache-Control: public, max-age=0,
must-revalidate`). The visitor sees stills only while the connection is spent on video. Typing an email doesn't stop the carousel either.
Suggested fix: start a slide's 5 s when its clip fires `playing` (with a cap, e.g. 8 s, after which auto-advance stops for the visit);
on unmount `v.removeAttribute("src"); v.load()` so a dropped clip stops downloading; give `/media/landing/*` a long cache (the names
change when re-encoded, or add a version to them).

### S4. The guest count can be run up by anyone
`packages/server/src/api.ts:1245-1248`. Thirty POSTs from one guest session counted 31 (measured); a double tap counts twice. The number
is the one Eric asked for to judge the guest route.
Suggested fix: count a guest account once (e.g. only when the guest account has never been counted: a nullable column or a `meta` key
is "who", so a session flag or the existing per-caller limiter is enough), and say "taps" or "guests" on `/admin/ops` to match.

### S5. One way in: an under-13 newcomer's email is now taken before the question, and stays after a too-young answer
`docs/decisions/2026-12-03-landing-one-way-in.md`; `packages/server/src/api.ts:548-555` (`/api/auth/age`), `accounts.ts:1003` (purge).

Before, a new player's natural path (Sign up) asked first. Now every newcomer types an email and is sent a code, or goes to Google, before
the question. After a too-young answer the `email_codes` row was still there (checked); it goes about an hour after the send (up to a day
with wrong codes). The decision note says only that no account is made. This is the screening-before-collection point of COPPA, and it is
ours to decide and write down.
Suggested fix: on a too-young answer the app sends the pending address so the server deletes its `email_codes` row at once; the note
records the reasoning (what is held, for how long, why this is acceptable) and the privacy page matches.

### S6. Two claims on the landing are looser than the code
`packages/app/src/handbook/chess-first.ts:23` and `:49`.
- "Nothing you can earn or buy changes a game." In Squads' Mercenary, coins a squad earns in a match buy items (move blocks among them)
  for the next match (`docs/areas/squads.md:9-12`). The Handbook's wording is the safer one: "Nothing is pay-to-win. Everything you can
  buy is cosmetic."
- "Only a real person can ban a player for cheating." True of bans (the automated reviewer can't ban). But AntiCheat's silent pool and
  the lock act with no person (`docs/areas/fairplay.md:18-41`), so "ban" is carrying the whole sentence. The Handbook's "A real person
  reviews the case before anyone is banned" promises the same thing with less to argue over.
The other points check out: the slow total reads games together; the 2nd/3rd check is 1 v 1's (`anticheat/src/duel-fairplay.ts:336`);
points back, new-account pairing and `lossToNew` are wired; the slides' numbers come from settings.

### S7. Words against writing.md
- `chess-first.ts:23`: "1 v 1 is plain chess on a real clock, for a real rating." The ending is the tag-on writing.md opens with
  ("Real clocks, a real rating"). Suggested: "In 1 v 1 you play plain chess on a real clock for a real rating."
- `landing-slides.ts:30`: "Ranked 1 v 1 is full, true chess on a real clock, with no power-ups, bosses or boosts." "Full, true chess" is
  for effect, and the page says the same point again two inches down (Chess first's first point). Suggested: "You play one opponent on a
  real clock for rank points." (or any line that says something the promise doesn't).
- `SignIn.tsx:100`: under "Sign in or sign up" the code's button says "Sign in" to someone signing up. "Continue" fits both.

### S8. Contrast in the light theme, and the gold badge in the dark one
Computed from the page: Chess first's "Read more" (gold on tan) 4.23:1; the sound credit (12 px) 4.45:1; an idle dot 2.69:1 (3:1 is the
bar for a control). Dark: the white pawn on the gold badge 1.68:1 (`LandingIcons.tsx:24`), the one badge whose mark is hard to see.
Everything else passes (points and blurbs 6.0:1 light, 9.7:1 dark).
Suggested fix: a darker `--lp-gold` in light, the credit in `--fd-sub`, darker idle dots, and the pawn in `--lp-ink` on gold in dark.

### S9. The age-gate spec now steps around a bug it names
`e2e/age-gate.spec.ts:177`: "a profile's own /api/me can overtake the sign-up and leave the browser a fresh guest, a separate bug." The
old check signed up from the Sign up view and reached the account; the new one answers the question in a guest's profile, then clears
the browser and finishes on the landing. So Sign up → code → account from the Sign up view (still offered in a guest's profile and
Settings) is checked nowhere, and a real player there can end up a guest again. It may be older than this PR, but this PR is where the
check went. Suggested fix: its own issue and decision note now; the check restored once fixed.

## Nit

- **N1. Leftover mockup CSS** nothing uses: `styles.css:31574` (`.lp-blurb strong`), `31617-31660` (`.lp-sheet`, `.lp-icon-sheet`,
  `.lp-icon-row`, `.lp-icon-opt`, `.lp-emblem`, `.lp-lead`).
- **N2. Stale bits in Landing.tsx:** the comment at `:260-261` ("Sign in first, then Sign up below it"); the `signUp` prop (`:220`) is
  declared and ignored while App.tsx still passes it; `media` imported at `:7` and shadowed by a local `media` at `:27`.
- **N3. The carousel for a screen reader and keyboard** (`Landing.tsx:82-100`): the dots are `role="tab"` with no tabpanel and no arrow
  keys (plain buttons with `aria-current` would be truer); a manual change is announced twice (`.lp-blurbs` and `.lp-sr` are both
  polite live regions); nothing says a tap on a dot stops the movement (WCAG 2.2.2 wants a way to pause what moves past 5 s).
- **N4. All five stills load at once** (`Landing.tsx:69`): `loading="lazy"` doesn't hold back slides parked beside the first, so about
  275 KB (phone) or 480 KB (computer) loads beside the first clip. Give only the slides next to the one on show a `src`.
- **N5. Weight in the repo:** 19 MB of media, 60 files. Every `.webm` is bigger than its `.mp4` (the town's wide one 2.4 MB against
  850 KB), and mp4 is listed first, so the webm is only a fallback. Re-encode the webm lower or drop it.
- **N6. The sign-up count rides in the sign-up's batch** (`accounts.ts:916`, `:923`), so a count that fails would fail the sign-up,
  against funnel.ts's own "it never stops a sign-in". Unlikely, but the two disagree.
- **N7. The kept height never comes back down** (`SignIn.tsx:78-84`): after a turn of the phone or a narrower window the box keeps the
  taller height, with empty space under the ways in.
- **N8. Tap size:** each dot is 38 × 44 px (`styles.css`, `.lp-dot`); 44 wide costs nothing here.

## What held

- Changing slides moves nothing (390, 320, 1280 × 720; all five slides, by the timer).
- A new device's steps (email → code → the age question) keep the box and everything under it, at 390, 320 and 1280 × 720.
- Only the slide on show loads a clip (`preload="none"`, played in view); the poster is the still, so no flash and no shift as it starts.
- Reduced motion: no movement, no video, a play button on the slide.
- Tab order follows the page (dots, Google, email, guest, the three Read more, the footer); nothing in the kept room takes focus.
- Read more opens the Handbook at its heading (`#hb-anticheat`, `#hb-rank-protection`), and Back returns to the landing, phone and computer.
- "Play as a guest" counts with the visitor's own guest session (it exists before the landing shows) and goes on to home.
- funnel.ts's day keys, the 7-day read and the tests match what the ops table says.
- The changed checks still guard what they did, apart from S9 and the sizes M1 to M3 name. None guards a rule in eric.md.
