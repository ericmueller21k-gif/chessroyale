# Brief: a country flag after your name in 1v1 (hub lane, Opus, high)

Eric, Dec 5 (voice, with a screenshot of the 1v1 name row "HunChess" and the Placement chip):
"we can just have it as a setting ... turned on by default, but then they can turn it off if they don't want to display their flag
next to their name ... the only place it shows up should be 1v1 ... it really can be small ... It could go right to the right of it
... we can just use like the actual text versions of these flags ... one space basically after your name. And if your name's really
long, then it just gets cut off maybe ... a quick kind of fix ... later do a more revamp on the UI where like there's an actual
reserve spot for your flag."

Facts (checked on main, Dec 5): sign-up never asks for a country. The server knows the request's country from Cloudflare
(`countryOf` in packages/server/src/api.ts, `request.cf.country`), used for coin sales, Weekly Cup entry and the US updates tick;
Stripe reports the card's country on a purchase (`purchases.card_country`).

Director's calls (Eric can override; record them in one short note in docs/decisions/):
- The flag starts as the country you connect from (`cf.country`), saved on the account the first time it's seen. In Settings:
  "Show my flag" (on by default) and a country picker to change it. Only a player's own choice or that first guess is shown,
  never a live lookup per match (travel or a VPN doesn't change it).
- Guests: the same, kept on the device.
- It's the emoji flag (two regional-indicator letters) one space after the name in the 1v1 name rows only, same font size or a
  touch smaller; the name line ellipsizes with the flag kept visible. Windows doesn't draw flag emoji (shows "US"): load the small
  MIT flag font (country-flag-emoji-polyfill, only on systems that need it) or show nothing there. Pick the simpler, say which.
- The opponent's flag comes over the match's existing player info (an optional field). Off means no field sent.
- Privacy policy: one plain line (the country shown, where it comes from, how to turn it off). Download and erase include it.
- Mockup first: one still of the 1v1 name rows with flags at every key size (long name included), to the director before building.
Lane: targeted (an optional protocol field, a stored setting: if it needs a D1 column, that part is full lane: say so).

## Director's calls on the mockup (Dec 6 00:10)
- Mockup accepted (stills in notes/assets/country-flags/): flag after the name in DuelStrip only, D1 columns `country` + `flag_off`, Twemoji flag-only font hosted by us for Windows (attribution line on the credits/legal page), Settings "1 V 1" section with "Show my flag" (on) and "Country" (greyed when off).
- Fix before building: a short name must not be cut where it fits today. At 360 px "Ann" became "A…". Win the ~23 px back from the row (narrow the gap after the rank pill, or the pill's padding) so names that fit today still fit; only long names ellipsize (Eric: "if your name's really long, then it just gets cut off"). Check 360x640 and 900x700 in the key-size sheet.
- Face-off screen: no flags (Eric: "the only place it shows up should be 1v1" means the game's name rows).
- Build is full lane (D1 schema): xhigh, full-e2e label, independent review. Starts when the xhigh slot frees (after tower shop step 2).
