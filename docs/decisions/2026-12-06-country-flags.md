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
  it over "show nothing there" because Windows players are many, and it costs other systems nothing.
- **The room for it:** at 360 px the strip had no slack, so the flag would cut short names that fit before ("Ann" became "A…"). The strip's
  gaps (8 to 5 px, 6 to 4 inside the name area), the rank button's gap (3 to 1) and the pill's padding (6 to 3) give it back: at 360 px in
  placements (the widest common rank pill) every name that fit before still fits (measured: Ann, Noah, Owen and Hugo whole; Emma cut, as
  before). The empty emblem box in placements stays, because the box is there so the pill doesn't move when a rank arrives. The clock
  has no slack, because it already grows in its last ten seconds.
- **Storage:** `users.country` (two capital letters) and `users.flag_off` (1 off, NULL on). The country is the request's
  (`request.cf.country`) the first time GET or POST `/api/me` sees the account, saved once, so travel or a VPN never changes it. Cloudflare's
  non-countries (XX, T1) save nothing. Settings writes through POST `/api/me/flag {show?, country?}` (a country from core's
  `COUNTRY_CODES`, 249 ISO codes and XK).
- **Guests:** the same rows and route. A guest's account is the device's own (its cookie), so its choice is kept with the device, as the
  brief asks, with no second copy in the browser. That is one code path, and a guest who signs up in place keeps it. A guest merged into an
  existing account takes the account's flag. The route is open to a device that answered "too young" (a country is never a name).
- **Over the wire:** `DuelPlayerView.flag?` (optional), read from the account as the player joins the queue (`duelEntrant`) or a Cup round
  is paired (`flagsOf`). With "Show my flag" off, or no country known, the field isn't sent.
- **Privacy:** one item in the policy (what, from where, how to turn it off) and the flag added to "What other players see". The download's
  account row carries both columns, and Delete account removes the row.
