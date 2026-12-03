# Mode ranks PR 5: the screens (mockups, Dec 3)

Stills only; no app code went to main. Every number is made up (a player "Hunter": 1 v 1 Gold III – 45, 50 v 50 Gold II – 45, Squads
Silver I – 62).

**How they were made (the honest version).** The real app, built from today's main, on the local server (`wrangler dev`), with a
throwaway patch (`harness/mockup.patch`, about 90 lines) that fills the places PR 5 would fill. Playwright then adjusted the server's
`/api/me`, `/api/profile/ID` and `/api/ladder?mode=` answers with the made-up ranks (`harness/shoot.ts`). The two results screens
can't be reached without playing a whole online match, so they come from a dev page (`harness/mode-ranks-preview.tsx`) that renders
the real components with a fake match: `EndHeadline`, `EndRewards` (its RP slot and bar, as the 1 v 1 uses them), `CrowdPodium`, and
Squads' real `SquadsResults`. The 50 v 50 page leaves out the stage table and chat below the podium. Phones at 2x, computers at 1x.

## The stills

| # | Still | What it shows |
| --- | --- | --- |
| 01 | `01-50v50-results-phone-390x844-light` (whole page) | The 50 v 50 end screen: RP EARNED +18 and the 1 v 1's rank bar with the emblem above XP, and the podium's own box (the greyed "— RP · ranks soon") filled: "+18 RP / Gold II – 45". |
| 02 | `02-50v50-results-computer-1366x768-dark` | The same on a laptop, dark. |
| 03 | `03-squads-results-phone-360x740-light` (whole page) | Squads' results, 2nd of 8: RP EARNED +15 and the bar, then XP, coins and the standings as today. |
| 04 | `04-squads-results-computer-2048x1152-light` | The same at 2048. |
| 05 | `05-results-every-case-phone-390x844-light` | The podium box in every case: a gain, a loss, a division up, a placement match (2/3), the placing match ("Placed!"), nobody to compare with ("0 RP / No other players") and the rank still being written ("… RP / Updating…"). |
| 06 | `06-profile-50v50-phone-430x932-dark` | The profile card with 50 v 50 picked in its menu: the emblem, Gold II, 45 RP, the peak, and 1st place rate, 1st places and matches in 1 v 1's three stat slots. Recent Matches show each 50 v 50 and Squads row's RP. |
| 07 | `07-profile-squads-computer-1366x768-light` | The same card with Squads picked, on a laptop. |
| 08 | `08-home-A-phone-390x844-light` | **Home, option A:** the line under your name reads the picked mode's rank, named ("50 v 50 · Gold II – 45"; "1 v 1 · …" when 1 v 1 or nothing is picked). |
| 09 | `09-home-B-phone-390x844-light` | **Home, option B:** each RANKED button shows your rank in that mode in place of its short description; the line under your name stays 1 v 1's. |
| 10 | `10-ladder-50v50-phone-360x740-light` | The ladder with its 50 v 50 tab live: the same rows and emblems; the record column reads 1st places "of" matches; your own row pinned at the foot (1,287th). |
| 11 | `11-ladder-squads-computer-1366x768-dark` | The Squads tab on a laptop: Matches, 1st % and 1st places in the 1 v 1's Games, Streak and W – L columns; you still in placements ("Play 2 more placement matches to join the ladder", 1/3). |
| 12 | `12-handbook-phone-430x932-light` | The Handbook's 50 v 50 section with its new line (lit here only to find it). |

The Handbook's two lines (numbers come from `MODE_RANKS` in the PR):

- 50 v 50: "**50 v 50 has a rank of its own,** on the same tiers as 1 v 1. Your place at the end and your score both count, measured
  against the other people in the match, so a low finish among strong players costs only a little. Your first 3 matches place you.
  Bots and your own party don't count, and a match with nobody else in it leaves your rank where it was."
- Squads: "**Squads has a rank of its own,** on the same tiers as 1 v 1. Only your squad's place counts, measured against the other
  squads with people in them, and everyone in the squad moves about the same. Your first 3 matches place you."

## Calls made

1. **Placements are 3 matches, not 5** (`MODE_RANKS.*.placements`; the brief's "N/5" was 1 v 1's), so "Placement 2/3" everywhere.
2. **The results reuse the 1 v 1's end screen as is:** `EndRewards` gets an `rp` (its RP slot, bar, emblem, division-up and
   placement cards come for free). The server's `ModeRankResult` gives the rank now and `rp`; the screen works out `before`
   (`after.ladder − rp`; a placement count one less) and "placed" (it counted, no `rp`, and the rank is no longer a placement).
3. **The podium's box keeps its size and place** and fills in: the change on top, the rank under it in its tier color. Long states
   use short words ("Updating…", "No other players") so the middle column never gets cut at 390 (it did with "Updating your rank…").
4. **The profile card** uses 1 v 1's layer for every mode, so the card is the same height in each (nothing shifts). 50 v 50 and
   Squads keep no losses or streaks, so their three stats are 1st place rate, 1st places and matches.
5. **The ladder's columns keep their slots** and change their words per mode (Games → Matches, Streak → 1st %, W – L → 1st). The
   tabs are all live; a mode whose rank is off for players (`MODE_RANKS_LIVE`) stays greyed as today.
6. **Home needs the two mode ranks in `/api/me`** (today only the public profile has them): `crowdRank` and `squadsRank`.

## Open questions for Eric

1. **Home: A or B?** A keeps each button's short description for new players and names the mode in one line under your name (it
   changes when you tap a mode, but nothing moves). B shows all three ranks at once, but loses the descriptions ("Crowd chess",
   "8 squads of 4"), and a new player sees "Unranked" three times. **We'd pick A.**
2. **The RP shows twice on the 50 v 50 results** (RP EARNED with its bar at the top, and the podium's box). Keep both (the box is
   your row's summary, as it was planned), or should the box show only your rank there?
3. **The ladder's 1st place column** for 50 v 50 and Squads: is 1st place the record you want ranked players compared on, or would
   you rather see top-3 finishes or average place (that needs a new stored count)?
