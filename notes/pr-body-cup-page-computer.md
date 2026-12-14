Title: The Weekly Cup page on a computer: one screen, the cup, the prizes as coin piles, the rules column

**Mockup for Eric's OK first** (notes/briefs/cup-page-computer-mockup.md). Stills and open questions: branch `stills/cup-page-computer` (README).

## What changed for players
- **Computer, from 860 px wide (the 900 px window too):** the event's page is one screen with no page scroll (Eric, Dec 13: "no scroll, use
  the width"). Left to right:
  - The cup, taking the width: a trophy, "Weekly Cup", the start in your time, the countdown to the second in big tiles (the pop-up's tiles,
    about 40 px on a laptop and 96 px on 1920), and sign-up. Under it is one box with Who's in / Standings and Games: tabs below 1700 px,
    side by side from 1700 px.
  - The prizes: each place as a pile of coins sized by place, 1st with the secret chest, the winner and Paid at the end.
  - The rules ("How it works" and the link to the full rules), a tall column against the chat. On a short window its list scrolls inside it.
- Every box keeps its size and place in every state (before sign-up, signed up, running, done). Games is greyed until round 1, places past
  the paid ones are greyed, and the prizes and rules stay on screen while it runs.
- **Phone:** unchanged. Today's page in the 3 phone sizes had nothing clipped or overlapping (before sheets on the stills branch).
- No new player text except the tab lines "Signed up", "From round 1", "7 rounds", and "The round's games show here once the event starts."

## Checks
- Changed or removed checks: none. No guard test of docs/rules/eric.md touched.
- Local: typecheck; `packages/app/test/events.test.ts` (11 passed); `e2e/events.spec.ts`, phone and computer (8 passed).
- Lane: targeted (a screen's layout with a little markup logic: the lists' box, the greyed places).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuCaGNnZhkRvYPMRaH
