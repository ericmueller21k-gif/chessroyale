# A country flag after your name in 1 v 1 (Dec 6, 2026)

Eric, Dec 5: "we can just have it as a setting ... turned on by default, but then they can turn it off if they don't want to display their
flag next to their name ... the only place it shows up should be 1v1 ... it really can be small ... one space basically after your name.
And if your name's really long, then it just gets cut off." The director's calls (brief `notes/briefs/country-flags.md`, mockup accepted
Dec 6) are built as given; the calls below are ours.

- **Where it shows:** after the name in the 1 v 1 game's strips only (`DuelStrip`: ranked, the Weekly Cup's games, the town's and the bot
  game's, watching). Never on the face-off stage, profiles, lists or other modes.
- **What it is:** the emoji (two regional-indicator letters), 12 px beside the 16 px name, 2 px after it; the name is cut before it, the
  flag stays whole.
- **Windows** draws no flag emoji, so the Twemoji Country Flags font (country-flag-emoji-polyfill, MIT; the art CC BY 4.0, credited in
  `/licenses/third-party.txt`) is added by a one-pixel canvas check only where flags don't draw, and served by us (Vite's asset). We chose
  it over "show nothing there" because Windows players are many, and it costs other systems nothing: the service worker doesn't precache it
  (the review's M3), so only Windows fetches it, on first use, and the worker keeps it.
- **The room for it:** at 360 px the strip had no slack, so the flag would cut short names that fit before ("Ann" became "A…"). The strip's
  gaps (8 to 5 px, 6 to 4 inside the name area), the rank button's gap (3 to 1) and the pill's padding (6 to 3) give it back: at 360 px in
  placements (the widest common rank pill) every name that fit before still fits (measured: Ann, Noah, Owen and Hugo whole; Emma cut, as
  before). The empty emblem box in placements stays, because the box is there so the pill doesn't move when a rank arrives. The clock
  has no slack, because it already grows in its last ten seconds.
- **Storage:** `users.country` (two capital letters) and `users.flag_off` (1 off, NULL on). The country is the request's
  (`request.cf.country`) the first time GET or POST `/api/me` sees the account, saved once, so travel or a VPN never changes it. The answer is the
  country stored, so a load that lost the race to another (another tab) shows the one saved first (the review's m1). Cloudflare's
  non-countries (XX, T1) save nothing. Settings writes through POST `/api/me/flag {show?, country?}` (a country from core's
  `COUNTRY_CODES`, 249 ISO codes and XK).
- **Guests:** the same rows and route. A guest's account is the device's own (its cookie), so its choice is kept with the device, as the
  brief asks, with no second copy in the browser. That is one code path, and a guest who signs up in place keeps it. A guest who signs in to
  an existing account carries its "Show my flag" off, as an opt-out is always the player's own choice, and its country only where the
  account has none, as the account's own is its pick or its first-seen guess (the review's M2; the merge's batch in `accounts.ts`). The route is open to a device that answered "too young" (a country is never a name).
- **Residents** (the review's M1): the first-seen guess would have given every resident the residents' host's country, and a player in
  fair play's silent pool meets mostly residents, so one flag on nearly every opponent would tell them where they are. Each resident gets
  a country of its own instead: one of its home region's (`RESIDENTS.regions[].countries`, weights shaped like the players we expect), drawn
  from its name as the program's profile is (core's `residentCountry`; the region is the same draw), so its flag fits the hours it plays.
  The residents route saves it where the country is NULL, before the program's GET `/api/me`, so existing residents get theirs at their
  next sign-in and the guess never runs for one. The brief said "seeded by its slug": the name is what the program's profile is seeded by,
  and the slug comes from it, so it's the same resident either way. Turning residents' flags off was no fix, as nearly every real player
  shows one.
- **Over the wire:** `DuelPlayerView.flag?` (optional), read from the account as the player joins the queue (`duelEntrant`) or a Cup round
  is paired (`flagsOf`). With "Show my flag" off, or no country known, the field isn't sent.
- **Privacy:** one item in the policy (what, from where, how to turn it off) and the flag added to "What other players see". The download's
  account row carries both columns, and Delete account removes the row.
- **The legal basis** (the review's M4; the director's call, under CLAUDE.md's "legal calls are ours"): the flag stays on by default
  everywhere, as Eric asked, and for EU and UK players it rests on legitimate interest (GDPR Art. 6(1)(f)), which the policy now lists
  in "Why we're allowed to". The flag is on without the player doing anything and its country is guessed from the connection, so we
  weighed it, with Art. 25(2) in mind (by default, personal data isn't made available to an indefinite number of people without the
  person's own action):
  - It's the country only, never a city, a region or anything finer, and it's shown only after the name in 1 v 1 games, to the opponent
    and whoever watches.
  - The player sees their own flag in every 1 v 1 game, so it's never hidden from them, and one switch in Settings turns it off at any
    time; the policy says what it is, where it comes from and how to turn it off. A player who objects to it can turn it off themselves
    with that switch.
  - Guests and devices that answered "too young" can't play anyone online where sign-in is set up (`mayPlay`), so a child's flag never
    reaches another player; it shows only on their own screen.
  - The purpose is the game's own (players like seeing where an opponent is from), and the country goes to nobody else: no sharing, no
    ads, no profiling.
  We judge the default proportionate on these grounds. If it's ever judged too strong for EU and UK players, the alternative is off by
  default there, which reverses Eric's "on by default" and is his to approve.
