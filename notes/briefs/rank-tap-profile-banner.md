# Tap your rank for the ranks; a "viewing public profile" tab on your own page (Eric, Dec 30)

Read `notes/briefs/rules-common.md` (this branch), `CLAUDE.md`, the front door's area page, `docs/decisions/2026-10-28-public-profile.md`, `2026-12-24-home-card-tutorial-button.md`, `docs/rules/writing.md`, `docs/rules/eric.md`. Branch: your
outcome branch, from main (bebc4b192 or newer). Another helper is on home's tutorial button and first visit (`tutorial-start.md`): keep out of those lines.

Eric, looking at his tag on home (icon, name, "Paragon IV – 23", View profile): "If you click on your actual rank, it pulls up the pop-up of the different ranks. And then on your public profile, when it's yourself viewing it, put a little
banner across the top right that connects from the top container, that says viewing public profile … not a pop-up, but something that is a bit popped out from the screen. Also, there's 3 dots here that do no good. … And somewhere under, not a
button but text that says view private profile, and you can click that to go to your private profile. It's going to be a bit confusing when people see they have a public and a private. The private one is fine, it shows View public profile."

1. **The rank on home** opens the ranks pop-up the 1 v 1 already has (`DuelRankPill.tsx`), for the mode whose rank is shown (1 v 1 or 50 v 50: show that mode's own list and where you are in it), "Unranked" and "Placement 2/5" too. The name and
   View profile keep doing what they do. Finger room: the rank and View profile are two lines close together, so each needs a fair share with no overlap, and nothing moves. It looks tappable no more than needed (Eric likes it plain).
   The same tap on the rank of your own two profile pages, if the rank there doesn't already open it. Back and Escape close the pop-up first.
2. **Your own public profile** (`PublicProfile.tsx`, only when it's yours):
   - The three dots go: for you they do nothing.
   - A tab joined to the top right of the page's top card, as a folder's tab or a ribbon grows out of it, so it reads as part of the card and stands a little proud of it: "Viewing public profile". Right by it, as a text link: "View private
     profile", which goes to your own page. If you came from there, that is one step back, not a new page on top (`back-steps.ts`, `pageBack`), so Back never bounces between the two.
   - Everything else is exactly what others see. Other people's pages don't change, dots included.
3. Six languages, no longer than the box at any key size; light and dark.

**Pictures first.** Two or three takes on the tab in the real page at 390x844 and 1366x768 (the whole screen), your pick named, on `stills/profile-tab`; message the director. Go on with your pick without waiting.
Lane: targeted. Tests: one focused check each in the specs that have home's tag and the public profile, Back included; every key size. A note of at most 250 words, the area page true.
Deliver: the sha, `notes/pr-body-rank-tap-profile-tab.md` (at most 40 lines, on this branch). Message the director. Don't open a PR.
