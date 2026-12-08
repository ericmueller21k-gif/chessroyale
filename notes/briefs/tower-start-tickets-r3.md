# Tower start tickets, round 3: undo round 2's closed page (Opus, effort medium)

Branch `claude/tower-start-tickets` (head after the director's "Drop the stills" commit). Commit on it, no force.

**The director got round 2 wrong.** Eric named this page as his own exception to "nothing hidden" (Dec 7: "if it sees that you're not
currently in a run ... it shouldn't be showing you anything in the shop ... He can just say like, come back when you've started a run").
Round 1 (commit 87a3e647 and before) built exactly that. So:
1. Put the closed page back as round 1 had it: the seal alone, his box filling the page, "Come back once you've started a climb.", no
   shelf, item box, inventory, Buy or refresh. Take round 2's UI and CSS for the greyed closed page out (a0db7776's `SHOP_CLOSED` foot,
   the greyed shelf, and so on) and round 2's e2e assertions for it; the e2e checks round 1's version again (no shelf, Buy or inventory).
2. **Keep** round 2's server refusal (a buy or refresh outside a climb: 409 with why, nothing spent; `party: true` for a tower party's
   guests) and its server tests: the page sends none now, and a stray one shouldn't spend. Its message can stay "Start a climb to shop."
3. The decision note `docs/decisions/2026-12-08-tower-start-tickets.md` is 348 words: cut it under 250, keep Eric's words and name the
   closed page as Eric's exception. `notes/pr-body.md` is 45 lines: cut it to 40 at most (detail belongs on the area page). Update
   `docs/areas/battle-tower.md` to match.
4. Don't change the 100's rule (Eric is being asked about restarts).

Prove: typecheck, the server tower-shop tests, `npx playwright test e2e/battle-tower.spec.ts --grep seal --project phone`. One key-sizes
sheet of the closed page into `notes/assets/tower-start-tickets/closed-key-sizes.png` on the branch (the director moves it).
`node scripts/impact.mjs --since` before pushing. Push, send_message to session_01JuCWRuPpvjpkJLcU3sM3cR, stop. Commits end with only
`Claude-Session: <your session URL>`. American English.
