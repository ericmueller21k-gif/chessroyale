# A country flag after your name in 1 v 1

Branch `claude/country-flags`. **Full lane** (D1 schema: two `users` columns): add the `full-e2e` label; an independent review. Brief
`notes/briefs/country-flags.md`; decision note `docs/decisions/2026-12-06-country-flags.md`.

## What changed
- **Stored:** `users.country` (two capital letters, core's `COUNTRY_CODES`: the 249 ISO codes and XK) and `users.flag_off` (1 off, NULL
  on). Added through `COLUMNS` (ensureSchema), no backfill. The country is the request's (`cf.country`) the first time GET or POST
  `/api/me` sees the account, written once (`WHERE country IS NULL`), so travel or a VPN never changes it. XX, T1 and no `cf` save nothing.
- **Route:** POST `/api/me/flag {show?, country?}` (400 on a country off the list, or nothing to change). Any account's, a guest's too, and
  a device that answered "too young" (a country is never a name). Cross-site POSTs are refused by index.ts's origin check, as for every
  POST. GET `/api/me` answers `flag: {country, show}`.
- **Protocol:** `DuelPlayerView.flag?` (optional): set by `duelEntrant` (the queue) and the Weekly Cup's pairing (`flagsOf`) only while
  the flag is on and a country is known. Off means no field is sent.
- **The strip** (`DuelStrip` only, `components/CountryFlag.tsx`): the emoji at 12 px, 2 px after the name, whole; the name ellipsizes
  before it. Your own in a bot or town game comes from your profile. It's never on the face-off stage.
- **The room for it** (the director's fix): the strip's gap 8 → 5 px, the name area's 6 → 4, the rank button's 3 → 1, the pill's padding
  6 → 3. At 360 px in placements every name that fit before still fits (measured on the real game: Ann, Mia, Luca, Noah, Owen, Hugo whole;
  Emma cut, as before). The empty emblem box stays, because it's there so the pill doesn't move when a rank arrives at the end of the
  fifth placement game.
- **900 × 700:** the mockup's "A…" was the first-move chip, not the flag. While a long-named opponent has the first move, "Ann" was cut to 20 px
  before this change too (measured in one game with and without the flag). The chip now gives way first (`flex-shrink: 1000`): Ann is
  whole and the chip's ellipsized text loses 12 px.
- **Windows:** the Twemoji Country Flags font (country-flag-emoji-polyfill 0.1.10, MIT; art CC BY 4.0) is added by a one-pixel canvas
  check only where flags don't draw, served by us (a Vite asset, 78 KB), and not precached by the service worker, so only Windows fetches
  it. Credited in `/licenses/third-party.txt`.
- **Settings → 1 V 1** (after BOARD): "Show my flag" (on) and "Country" (the picker, "🇺🇸 United States", grayed in place while off; both
  grayed until the account loads). A guest's choice is on its own account (the device's cookie); there's no second copy in the browser
  (the decision note says why).
- **Privacy policy:** a "Your country" item (what, from where, how to turn it off, kept until deletion), and the flag in "What other
  players see"; its date is now December 6. The download's account row has both columns; Delete account removes the row.
- Docs: `docs/areas/accounts.md` ("The 1 v 1 flag"), `docs/areas/ranked.md` ("Country flags", the protocol), the decision note.

## Player-visible changes
- Your country's flag after your name in 1 v 1 games, and your opponent's (unless either turned it off).
- Settings has a new 1 V 1 section with "Show my flag" and "Country".
- 1 v 1 strips are a little tighter: 3 px narrower gaps and a narrower rank pill.
- On a computer, the "…'s first move" chip is cut before your name.
- The privacy policy has the new item and date.

## Checks changed (old → new)
- `e2e/front-door.spec.ts`, "settings: the sections in order": the expected labels gain "1 V 1" after "BOARD" (both lists). Nothing else.
- `e2e/ranked-1v1.spec.ts`, "ranks in the game": **added** Bo turns his flag off first; on both pages Ann's 🇺🇸 is 0–4 px after her name
  and before her rank, and no flag shows for Bo. The emblem and Ranks checks are unchanged. **New test** "Settings' 1 V 1" (phone): on by
  default with US, off grays Country in place (rows the same size) and the server keeps it, JP picked stays after a reload. This file guards
  Eric's vote-zone rule (eric.md:94) through "two players: one tap to queue…": **that test is untouched**.
- `packages/server/test/account-data.test.ts`: the pinned `users` columns gain `country flag_off`.
- `packages/app/test/handbook.test.ts`, the credits: the third-party file must also name country-flag-emoji-polyfill, Twemoji and CC BY 4.0.
- New `packages/server/test/country-flag.test.ts` (10 tests since the fix round): the helpers, the first country saved once (travel, XX, T1), the route (on, off,
  the country, refusals, a too-young device), `duelEntrant` (no field when off or unknown), `flagsOf`, the download and erase.
- `e2e/areas.json`: `components/CountryFlag.tsx` under Ranked 1 v 1. Nothing removed.

## Run locally
- Typecheck green. Unit tests: core, server and app, 426 files and 6528 tests, green after the pinned-columns update (chess changed only
  a type).
- e2e: "ranks in the game" (phone and desktop), "Settings' 1 V 1" (phone), front-door "settings: the sections in order" (phone and desktop),
  all green. `desktop-board.spec.ts` (Eric's "one top line" guard, as the strip's gaps changed): 22 passed (the other 22 skipped by
  project tags), green.

## Stills (director-notes, `notes/assets/country-flags/build/`)
- `name-rows-key-sizes.png`: the real game at all eight key sizes (Ann 🇺🇸, Wolfgang Amadeus 🇩🇪). Ann is whole everywhere. Wolfgang is
  cut with his flag whole at 360 and 390, and whole from 430 up.
- `settings-1v1-on.png`: the Settings section at every key size, light, on (the picker shows "🇺🇸 United States" whole at every size).
- `settings-1v1-dark-off.png`: the same, dark, with the flag off (Country grayed in place).
- Scripts: `notes/tools/flags-sheet.mjs` (two real players meet at each size; `COMPARE=1` measures today's CSS in the same game) and
  `notes/tools/flags-settings-sheet.mjs`.

## Known, not changed here
- At 320 px (below the key sizes) the longest rank pill ("Transcendent – 1199") was already clipped by 54 px in the strip; with the flag it's
  55. The name is 0 px either way.
- 900 × 700 (from before this PR): with a long opponent name, the "…'s first move" chip is cut at its end, so its countdown is what goes.
  A follow-up could cut the name inside the chip and keep the seconds.

## Fix round (the independent review, `notes/review-country-flags.md`; commits 59ffa1d0, 4adc5f4f, 61b2aedc)
- **M1, residents' flags:** each resident gets a country of its own: one of its home region's (`RESIDENTS.regions[].countries` in
  settings.ts, short weighted lists shaped like the players we expect), drawn from its name, as the program's profile is (core's
  `residentCountry`; the region is the same draw, now shared: core's `residentRegion` and `hashString`, used by
  `scripts/residents/profiles.ts`, every resident's profile unchanged, checked over all 200). So a resident's flag fits the hours it plays.
  The residents route saves it where the country is NULL, before the program's first GET `/api/me`, so the host's country is never taken
  and existing residents get theirs at their next sign-in. Over the 200: 28 countries, US 83, IN 18, CA 12, AU 11, GB 10. A line in
  `docs/areas/fairplay.md`, "Residents"; the decision note says why the name seeds it (the slug comes from the name).
- **M2, the guest merge:** the review's two statements, before the guest's row is deleted: the guest's "Show my flag" off always carries,
  and its country only where the account has none. The case in `country-flag.test.ts` (fails without the fix); the decision note's line.
- **M3, the font:** left out of the service worker's precache (`vite.config.ts`, with a comment like the others). The production build's
  `sw.js` no longer lists `TwemojiCountryFlags-*.woff2` (0 matches; 109 other `/assets/` files still listed); the font is still built,
  and Windows fetches it on first use and the worker keeps it.
- **M4, the legal basis:** on by default everywhere (Eric's call), on legitimate interest. The decision note's "The legal basis" weighs it
  with Art. 25(2) in mind: country level only, the player sees their own flag, one switch turns it off (and objecting is that switch),
  guests and "too young" devices can't reach other players, the game's own purpose and no sharing; off by default for EU and UK is
  named as the alternative, Eric's to approve. The privacy page's "Why we're allowed to" lists showing the flag among the legitimate
  interests (one clause).
- **m1:** the first-seen write is `UPDATE … SET country = COALESCE(country, ?) … RETURNING country`, so a load that lost the race answers
  with the country stored. Tested.
- **m2:** privacy: "The country you were connecting from when we first saw your account, as Cloudflare reports it, or the one you pick in
  Settings. … you can turn it off with Show my flag in Settings." Settings: "We guessed it from where you were connecting. Change it here
  if it's wrong."
- **m3:** hub.md's "Settings, in order" brought up to date: THE APP · THEME · SOUND · BOARD · 1 V 1 · SQUADS · CHAT · QUICK CHAT · FRIENDS ·
  HOW TO PLAY · HELP · ACCOUNT · EMAIL · TESTING.
- **Nits:** Settings' flag code moved above SettingsScreen's doc comment; `saveFlag` goes back to the flag the server last had (two quick
  changes that both fail end where they started); the license file says TalkJS converted Twemoji's art into the font and we serve it
  unchanged; "greyed"/"greys" in the PR's new text are "grayed"/"grays" (eric.md untouched). The 900 × 700 chip is skipped (from before
  this PR; under "Known").
- **Checks changed in the fix round (old → new):** `e2e/ranked-1v1.spec.ts`, "Settings' 1 V 1": only its title and a comment ("greys" →
  "grays"). Added: `country-flag.test.ts` "a guest signing in to an existing account" (M2) and "a load that lost the race" (m1);
  `residents.test.ts` "gives each its own country before its first GET /api/me" (M1: two differ, each stable, the host's XK never taken, a
  resident with none gets its own at its next sign-in); `residents-program.test.ts` "each show a country of their home region" (every
  code valid, each in its region's list, more than 15 countries, US under half). Nothing removed; no Eric guard touched.
- **Run:** typecheck green; `country-flag`, `account-data`, `accounts`, `residents`, `residents-program` and the app's `handbook` tests,
  156 passed; the production build's `sw.js` checked; e2e "Settings' 1 V 1" (phone) green.
- **Still:** `notes/assets/country-flags/fix-round/settings-1v1-key-sizes.png`, Settings' 1 V 1 at all eight key sizes with the new
  Country line (four short lines at 360 px; "🇺🇸 United States" whole everywhere).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtxQioaa2EAkaHjtJ4
