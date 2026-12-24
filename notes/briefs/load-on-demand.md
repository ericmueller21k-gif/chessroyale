# The champions, two boards, Santa's match and trades: loaded when needed (Dec 24)

Read first: `notes/briefs/rules-common.md`, `notes/briefs/wave2-common.md`, the bloat sweep (`notes/pipeline-audit-2026-12-24.md` here: helper PRs 1 and 2; and H3 in
`notes/pipeline-audit-2026-12-21.md`), `CLAUDE.md`, `docs/rules/eric.md`, the area pages of the champions and the match.
Branch: `claude/load-on-demand` from main. Targeted lane. Nothing a player sees changes, except that the first page loads faster.

**The fault:** the app's main chunk is 2,504 kB (881 gzip), up 22% in 3.5 days. Every visitor downloads the drawings, lines, sounds and effects of all seven
champions on the home screen, and `App.tsx` pulls in two boards, Santa's match and trades.

1. **Champions.** Names, prices, tips and what lists need stay in the main chunk; a champion's art, animations, lines and sounds load for the ones on the page: the one you
   wear, the ones others in your match wear, the shop's, the capsule's, a preview's. Behind the match's loading screen as `match-load.ts` does for the bosses' art. Reuse what
   loads the bosses or `lazyGroup`; no second way of loading.
   - The home screen shows your champion: his art should come early (preload once the account says who you wear), with no other figure and no empty jump before him: the room
     keeps its size, as today while the account loads.
   - A champion never shows as the God King, as a pawn or as nothing in between, on any page or in any mode, on a slow connection too. Try it with a 1.5 s delay on the new files.
   - A load that fails: what `lazyGroup` does today (one retry by itself, then its message where a page has one). A match never waits for good on a champion's file.
   - Sounds stay as they are: the first sound of a match must not come late.
2. **Two boards, Santa's match, trades**: loaded when opened, as the other screens are.
3. The next champion must not land in the main chunk by accident: a small check beside the ones that exist for chunks (look for one first; if none, a unit test that the main
   entry doesn't import a champion's art file).

**Measure:** main chunk before and after (min and gzip), the home page's downloads on a first visit, and time to the home screen on a 4x slowed phone with a slow connection,
before and after, three runs each. If the gain is under 150 kB, stop and tell me why before finishing.
**In flight:** sign-up (#1762: App.tsx, account.ts), #1786 (QuickChat, Play, Crowd, RaceTower), #1790 (end pages), layout fixes 20 (town rooms), all small in these files. Keep App.tsx
changes small.
**Hand in:** the full sha, `notes/pr-body-load-on-demand.md`, a decision note, stills only where something could look different (home, shop's Champions tab, a match's first frame) at
440x786 and 1886x959. Don't open the PR.
