# A drawn 50 v 50 or raid is no win on a scoresheet

**What changed**
- The first place of a drawn 50 v 50 counted a win on their scoresheet, and the first place of a drawn raid a win and a boss beaten. The end page, XP, coins and quests already called those games draws. A draw now counts its moves (captures, checks and the rest), and no win or boss. The Classic mode's win is still its first place.
- Santa's and the Snowman's matches are played alone, but their end page had the line for boss battles with friends. They pay exactly what they did.

**What a player sees**
- The coin strip after Santa's or the Snowman's match: "Boss battles with friends earn up to 30 coins a day." → "This boss fight earns up to 30 coins a day." It is an existing line (`results.earnRoom`).
- Scoresheets are off for players for now (`TRACKERS.enabled`), so the draw's change shows only to admins.

**Lane:** full (scoresheets, coins). It needs a second reader.

**Tests**
- `scoresheets-count.test.ts`: new, a drawn 50 v 50 and raid for the first place, and Classic's first and second places. It failed before the fix.
- `xp.test.ts`: two checks added, a refereed match pays as a room. They failed before the fix.
- No check changed or removed.
- Typecheck and the scoresheet, XP, play coins and Santa match tests pass here. No e2e run here.

**Docs:** `docs/areas/scoresheets.md`, `docs/areas/santa-match.md`, `docs/areas/match-challenges.md` (it said 15 challenges, there are 16), `docs/decisions/2026-12-24-a-draw-is-no-win.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRszeNx42VuNdKpCEXi
