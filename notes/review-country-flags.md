# Independent review: PR #1290, a country flag after your name in 1 v 1

Reviewed Dec 6, 2026, head `9b7ee27c` (branch `claude/country-flags`), full lane, effort xhigh, read-only. Brief:
`notes/briefs/review-country-flags.md`.

**Verdict: MERGE AFTER FIXES.** No blockers. Four majors, each a small change (two are a few lines of SQL or a filter, one is
writing). The stored data, the input checks, the protocol and the screens are sound.

What I ran: `country-flag.test.ts` and `account-data.test.ts` (28 passed); a throwaway test for M2 (below, not pushed); a production
build of the app to check the service worker (M3). I looked at every cell of the three key-size sheets in
`notes/assets/country-flags/build/` and zoomed the 360 × 640 and 900 × 700 strips. CI's full run was still going when I finished.

## Blocker

None.

## Major

### M1. Every resident takes the residents' host's country, which marks them out to a player in the silent pool

- Where: `packages/server/src/accounts.ts:1592-1599` (`profile` saves the request's country the first time it sees an account);
  `packages/server/src/residents.ts:286` (the route makes a resident with no country); `scripts/residents/resident.ts:103` (each
  resident calls GET `/api/me` from the residents' host every time it signs in).
- Failing case: the residents' host runs in one place, so after this deploys, the first GET `/api/me` of every resident saves that
  one country. A player in fair play's silent pool is paired only with other pooled players and residents
  (`docs/areas/fairplay.md:22`), so nearly every opponent they meet shows the same flag. With the host outside the US it's a plain
  tell ("every opponent is German now"); even in the US it's a pattern a careful cheater can spot. The pool only works while it's
  secret (Eric's first computing priority: never compromise the game).
- Fix (fairplay lane, small): give each resident a country of its own. The residents route sets `users.country` where it's NULL
  from a draw seeded by the resident's slug, over a spread like real players' (a short weighted list in `RESIDENTS` in settings.ts,
  or the countries real accounts hold). Do it before the resident's GET `/api/me`, so the first-seen guess never runs for it, and
  also for existing residents (their next sign-in). Turning residents' flags off instead is no fix: almost every real player shows one.
  Add a line to `docs/areas/fairplay.md` ("Residents").

### M2. A guest's "Show my flag" off is lost when the guest signs in to an existing account

- Where: `packages/server/src/accounts.ts:989-1022` (the merge batch: nothing of `country` or `flag_off` moves, and the guest's row is
  deleted at `:1021`). The decision note (`docs/decisions/2026-12-06-country-flags.md:25`) and the PR body record it as known.
- Failing case (confirmed with a throwaway test on the branch): an account was made earlier and its flag never touched. On a new device
  its owner plays as a guest, turns "Show my flag" off, then signs in. The account's row afterward is `{"country":"US","flag_off":null}`,
  so the flag shows to every opponent again, although the last thing the player did was turn it off. The brief (item 1) asks that the
  merge carry both fields and that a player's own pick wins.
- Fix: two statements in the batch, before `DELETE FROM users WHERE id = ?` (the guest):
  `UPDATE users SET flag_off = 1 WHERE id = ?owner AND (SELECT flag_off FROM users WHERE id = ?guest) = 1` (an opt-out always carries),
  and `UPDATE users SET country = (SELECT country FROM users WHERE id = ?guest) WHERE id = ?owner AND country IS NULL`. Add the case
  to `country-flag.test.ts` and change the decision note's line. Note: `account-data.test.ts` and the merge's own tests don't pin this.

### M3. The Windows flag font is downloaded by every device, not only where flags don't draw

- Where: `packages/app/vite.config.ts:148-153` (the service worker precaches every built file except pictures, media, music and a few
  others). The production build's `sw.js` lists `"/assets/TwemojiCountryFlags-Bymva2JV.woff2"`. That contradicts
  `packages/app/src/components/CountryFlag.tsx:8` ("Other systems never load it"), the decision note (`:14`, "it costs other systems
  nothing"), the PR body and the brief (item 5: "loaded only where flag emoji don't draw").
- Failing case: every phone, Mac and Linux computer that installs or updates the app fetches the 78 KB font, which only Windows
  ever uses.
- Fix: leave it out of the precache list, e.g. `.filter((f) => !/^\/assets\/TwemojiCountryFlags-[\w-]+\.woff2$/.test(f))`, with a
  one-line comment like the others. The worker already fetches a hashed `/assets/` file that isn't precached on demand and keeps it
  (`sw-template.js:250-262`), so Windows gets it on first use, and nothing else changes.

### M4. The legal reasoning for showing a guessed country by default isn't written down

- Where: `docs/decisions/2026-12-06-country-flags.md:29-30` ("Privacy"), and the privacy page's "Why we're allowed to"
  (`packages/app/src/screens/Legal.tsx:311-317`).
- The case: the flag is on by default (Eric's call) and its country is guessed from the connection, so a location (country level)
  goes to every opponent and every watcher without the player doing anything. For EU and UK players that needs a legal basis,
  and GDPR Art. 25(2) asks that, by default, personal data isn't made available to an indefinite number of people without the
  person's own action. The policy's bases are "needed to provide what you asked for" and fair-play and safety interests. A flag the
  player never set fits neither cleanly. CLAUDE.md's standing rule (Nov 30) says legal calls are made here with the reasoning written
  down, and the note has none.
- Fix (writing only, unless the director judges otherwise): add the reasoning to the decision note. The arguments for it as built:
  it's country level only, never a city or anything finer; the player sees their own flag in every 1 v 1 game, so it's never
  hidden from them; one switch in Settings turns it off; guests and devices that answered "too young" can't play anyone online (sign-in is
  needed where it's set up), so a child's flag never reaches another player; and the purpose is the game's own, with no sharing. Then add the
  flag to the legitimate interests in "Why we're allowed to" (one clause). If the director finds the default too strong for EU and
  UK players, the alternative (off by default there) reverses Eric's "on by default" and is his to approve.

## Minor

- **m1. The first-seen write can report a country it didn't save.** `accounts.ts:1595-1599`: `saved` is true whenever the UPDATE
  runs, even when `WHERE country IS NULL` matched nothing because another first load (another tab, from elsewhere) saved first. That
  response then shows the wrong country until the next load. Fix: read the row back, or use the statement's change count.
- **m2. The privacy line and Settings' line say "first played".** `Legal.tsx:145` ("The country you first played from") and
  `Settings.tsx:279` ("We guessed it from where you first played"): for every account made before this ships, it's where they
  connected from on their first visit after it ships, and for a new player it's their first visit, played or not. Suggest:
  "The country you were connecting from when we first saw your account, or the one you pick in Settings." Settings: "We guessed it
  from where you were connecting. Change it here if it's wrong." Also `Legal.tsx:146`'s parenthesis "(Show my flag)" is the kind of
  aside `docs/rules/writing.md` asks us to leave out: "and you can turn it off with Show my flag in Settings."
- **m3. hub.md's Settings order doesn't gain 1 V 1.** `docs/areas/hub.md:393-397` ("Settings, in order") is the Settings screen's
  area page; it's already behind (no THE APP, SQUADS, CHAT, EMAIL), and this PR adds a section without it. Bring the list up to date.

## Nits

- `packages/app/src/screens/Settings.tsx:254-296`: `countries`, `countryOptions` and `FlagChoice` sit between SettingsScreen's doc
  comment (`:248-253`) and `SettingsScreen` (`:298`), so that comment now documents `let countries`. Move the three above it.
- `packages/app/src/account.ts` `saveFlag`: if two quick changes both fail (offline), the rows go back to the state after the first
  change, which the server never saved. The next load corrects it.
- `packages/app/public/licenses/third-party.txt`: CC BY 4.0 asks us to say whether changes were made. TalkJS turned Twemoji's art
  into a font, and we serve that font unchanged. Say so ("converted into a font by TalkJS; we serve it unchanged") in place of "used
  unchanged".
- 900 × 700 (pre-existing, 12 px worse): with a long opponent name, the "…'s first move: 20 s" chip is cut at its end, so its
  countdown is what goes. The chip now gives way first. A follow-up could cut the name inside the chip and keep the seconds.
- "greyed" / "greys" in the new comments, docs and test names: CLAUDE.md asks for American spelling in new text ("grayed"), though
  eric.md itself still says "greyed". Nothing a player reads has it.

## Checked and fine

- **Migration:** both columns come through `COLUMNS` (ALTER TABLE ADD COLUMN for whichever is missing, read from `table_info`; the
  fingerprint covers COLUMNS). Existing rows read NULL (no country, flag on); no other column is rewritten and there's no backfill.
  The pinned column list in `account-data.test.ts` gains the two.
- **Saved once:** `UPDATE … WHERE country IS NULL`, and only GET/POST `/api/me` pass a country; XX, T1 and no `cf` save nothing
  (`cleanCountry`). Travel and a VPN never change it (tested). A pick in Settings overwrites it.
- **Input checks:** POST `/api/me/flag` accepts a boolean `show` and a `country` only from the 250-code list (anything else is a 400,
  nothing written); it needs a session (401 without); cross-site POSTs are refused by the origin check. Only `cleanCountry` values
  reach D1, and the server builds every `DuelPlayerView` itself (`duelEntrant` and the Cup's `flagsOf`; the matchmaker passes the
  ticket's server-made view through), so the client can't put a flag in another player's view.
- **Off means no field:** `shownFlag` returns null when `flag_off = 1` or no country; both call sites spread the field only when
  set (tested for the queue and the Cup).
- **Protocol:** `flag?` is optional; an old client ignores it; a new client with an old server shows no flag; the duel object
  stores the view and sends it as is.
- **Download and erase:** the download's account row is `SELECT *` (has both, tested); Delete account and the idle-guest purge
  remove the row. Closed accounts keep it until deleted, as the policy says.
- **Guests and "too young":** online 1 v 1 needs sign-in where it's set up (`mayPlay`), so a guest's or a child's flag shows only on
  their own screen (bot and town games, from the profile).
- **Screens:** the flag is only in `DuelStrip` (playing, watching, the review after); the face-off stage is untouched. At 360 × 640
  "Ann" is whole, and "Wolfgang Amadeus" is cut to "Wo…" with the flag whole; at 900 × 700 "Ann" is whole with the chip beside the name.
  Every key size in the sheets reads right. The Settings rows grey in place (the e2e measures the boxes), and both are greyed until the
  account loads. Nothing hidden or moving.
- **The font:** added only where the canvas check finds color emoji but no flags (Chromium on Windows; Firefox draws its own), from our
  own origin (Vite asset, the package's `exports` allows the path), with `unicode-range` limited to the flag code points. The app
  sends no CSP that would block the injected `<style>` (only the admin pages have one). The license file has MIT and CC BY 4.0 with
  links, and the credits link to it (handbook test).
- **Checks changed:** front-door's section order and the ranked-1v1 additions are as the PR lists; none guards an Eric rule;
  "two players: one tap to queue…" (the vote-zone guard) is untouched. The desktop column rule's spec was run by the author on the
  tighter gaps.
- **Not checked here:** the flag font in a native `<select>` dropdown on Windows (Chrome usually uses the select's font for its
  options). The strips are what matter; Eric's Windows computer would settle it if anyone asks.
