# Party tests: everything else (Dec 30)

Branch `claude/party-rest`; stills on `stills/party-rest`. Played in real browsers on a local server; "simulated" players are the load test's (real accounts and sockets, no screen).

## Where people can be together
Private lobbies (50 v 50; a raid only from the `?mode=raid` test link), Auto Chess with a friend, the town's street, its tables, its shops (nobody else is shown inside), the Weekly Cup, friend trades (admins only for now), invites, watching a game. The Colosseum has bots only.

## What was played
| Place | People | Sizes and themes | Result |
| --- | --- | --- | --- |
| Private 50 v 50 lobby | 2, 6, 100; a 101st refused | lobby at 8 sizes light, match on laptop and phone | whole match with 6 and with 2, both draws at a short move limit; both screens agree |
| Private raid lobby | 50 | lobby at 8 sizes, dark | started; stopped at move 1 |
| Its people | 3 | computer and phones | reload in the lobby and at 6 stages of the match, a 6 s drop in the lobby, a 60 s one from the first vote (back in the live match, nobody held up), maker's tab closed, Start pressed twice, a friend arriving after Start ("This match has already started."), Play again at once |
| Town street | 2, 10, 40 | 40 at 8 sizes by day; phone at night and dusk; 12 at a shop's door | see fixes |
| Town tables | 8 seated | phone, computer | right; riders sit on foot. Two real players' ranked game, watched by a third: `town-ranked.spec.ts`, passes on the phone |
| Auto Chess, a friend | 2 | 8 sizes, light and dark | to round 2, not to its end; no errors |
| Weekly Cup | its own spec | phone | `events.spec.ts`, 7 pass. No 8-person cup played |
| Invite notice | 2 | phone, computer | shows on home, shop, profile, settings, Handbook, ladder, events, Boss Battle, Auto Chess; town and tower checked on a phone |

## Found and fixed
1. Many different riders froze the town, then kept its loading card up. Now 12 different rides at most, made a few ms a frame.
2. Name tags were drawn in the order people joined, so yours could be hidden under everyone's.
3. A private lobby's maker lost Start for good by reloading.
4. A private lobby's list pushed the chat and Start down with each friend.
5. No invite notice in the Colosseum; a long name cut the notice's line.

## Left, for the director
- **Play again after a private lobby** sends each friend home alone: a new lobby and new invites each time. A 50 v 50 party goes back together.
- **Joining a private raid by its code**, the lobby says "empty seats fill with bots" and "Start with 50 players + 50 bots"; the raid has none. The app takes the mode from its own device, not the lobby. Only the test link makes such a raid, and the fix adds a field to the protocol.
- Auto Chess cuts a 16-letter name with "…" in the small window in light; phones wrap it.
- In the phone's shop the invite notice took over 45 s once. The docs say up to about a minute away from home.

## Not tested
The maker's phone going to another app, a win or loss to the end in a private lobby, XP and rank paid (my matches were test games, which pay none), a private lobby's match in dark, trades beyond reading their specs, and real phones.

## A correction
I first reported that "FRIENDS ›" moves when its "1 new" badge appears. It doesn't: measured at the same pixels before and after. Nothing was changed.

## Checks run
Typecheck clean. Unit tests of app and server: 9,300 pass; one failed only because my local test files had no area in `e2e/areas.json`, and passes with them gone. Specs run: town-tags (both), town-looks' rides, town-ranked, events, lobby-chat's private lobby (phone), friends (three runs), the new Colosseum check (both), the town's `@perf`. The rest is CI's.
