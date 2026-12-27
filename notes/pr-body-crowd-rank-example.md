Eric, Dec 27: the 50 v 50 tutorial should explain that your rank comes from how you play, with a few players from the losing team who gained points. Admins only, like all the tutorials.

**What players see**, after the XP on the end screen, in four taps (it was two):
1. "Your rank comes from how well you pick and how long you last, so you can gain points even when your team loses." (was "Your 50 v 50 rank depends on where you finish and how well you pick.")
2. "These three on Black lost the game, but they all gained points because they picked well."
3. "Tempo Tess was on the winning team, but got cut early and lost points."
4. "This game was only practice, so it doesn't change your XP or your rank." (was "This one was only practice, so…")

Lines 2 and 3 come with a card over the end screen, "Rank points for this game", tagged "Example":
- "Black, the losing team": Scotch Scotty 2nd +20 RP, Modern Molly 16th +15 RP, Rookery Rory 27th +12 RP
- "White, the winning team": Tempo Tess 91st −16 RP

The points are worked out by `crowdRankOf` from this match's places and points a move, with all 100 counted as real players settled at one rank. The real end page is unchanged.

**Changed checks (old → new)**
- `tutorial-crowd.test.ts`, every word is used: the steps' lines → also the card's four words
- `tutorial-crowd.test.ts`, every lit name is on a real screen: `screens/` and `components/` → also `RankExample.tsx`
- `tutorial-crowd.spec.ts`, the walk: must pass `rank` → also `rank-lost`, `rank-won`, `rank-practice`
- New unit tests: the four rows and the four lines word for word; the shown points equal `crowdRankOf`'s
- New e2e test: the card is whole on the screen, names whole, no text under 11 px, gone afterward
- No guard test of `docs/rules/eric.md` changed

**Not checked:** a real phone; languages other than English (the new words are in `en.json` only).

Lane: targeted. Key sizes looked at in light and dark (stills in 9145f9a8). Decision: `docs/decisions/2026-12-27-crowd-rank-example.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
