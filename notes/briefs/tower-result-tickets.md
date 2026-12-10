# Brief: the Battle Tower result screen, tickets in the XP's place (Eric, Dec 10)

Mockup: notes/assets/tower-result-mock/mock-g.png (the flow), mock-d.png / c.html (quests card, button, spacing). Eric said go (Dec 10). Eric, verbatim (Dec 10): "So when that, see how it says like plus 110? Because then that disappears. And then when it says
win plus 50, that should be disappearing too ... the 110 goes into, like there's that animation. So then after that, then we have that free
space. So then we can put the ticket pile starts stacking up after the XP flies away. And then change from XP earned, it should say tickets
earned. And then the tickets start stacking up ... underneath it, we don't even need that container that's around the ticket ... underneath
the tickets, it would say your total tickets ... right now you're at 0, and then it would then like do the animation where it's kind of like
moves and shrinks them into that and does like the kind of bounce effect as they like hit the little ticket, and then they accumulate, and
then that stays on the screen until you close out of it ... where you're seeing the plus 110 right now is kind of where the tickets would be.
Where you're seeing the win plus 50 is where the little ticket times 0, like your total accumulation, would be replacing in roughly. And
then where it says XP earned would change to like tickets earned."

1. Tower result only: after the XP number flies into the bar (today's), "XP EARNED" becomes "TICKETS EARNED", "+110" and "Win +50" go,
   the piles (TicketStack, reused) stack where "+110" was, and under them a plain ticket and your total (×0, no box) where "Win +50" was.
   Then the piles move and shrink into that ticket, a bounce as each lands, the total counting up; it stays. A floor that pays none: as today.
2. The old tickets row goes: the piles at the bottom, "+30 You have N tickets." and "Next: floor 2 · 2 bosses · rating 620".
3. The quests card as mockup C/D's cream card with the gold QUESTS ribbon (every result screen). The tower's button: the gold arcade
   "◀ BACK TO THE TOWER". Spacing: XP, coins and quests cards the same gap as XP to coins today; the button a little more.
4. The pixel-font lines centered on their letters (the font leaves blank space after the last letter, most after "!": Victory! sits
   ~4 px left). Every result screen.
5. The pawn's feet on the boss's feet line (one floor line for both figures).
Every key size; a party floor too (each member's own tickets).

Eric's go, verbatim (Dec 10): "make sure when we do this, nothing on the page shifts, period. Everything stays where it is, like that's
below that ticket line and everything. So it should never be pushing anything down ... the ticket times 0 should appear first, right, as the
others go away ... it should appear right as the tickets start flying in ... when there's 30 tickets, it would say like 1, 2, like the
counter for up, it goes up to 30 or 50 or however many tickets you get. It actually like counts it up, right? It doesn't just say plus what,
like 30 hard set ... I think we already kind of have the animation done, right? So it's just kind of moving stuff around."

6. Nothing shifts, ever: the XP lines' room is the tickets' room (the same box, its size fixed from the first frame); nothing below moves at
   any step. Eric's standing rule (docs/rules/eric.md); the e2e check measures the cards' and button's places through every step.
7. Order: as "+110" and "Win +50" go, the ticket and ×0 (your total before this floor) appear first, as the tickets start flying in; then the
   piles stack; then they shrink into the ticket, the total counting up one at a time (×1, ×2 … ×30, or ×N+30 from a balance N) to the new
   total. Reuse TicketStack's toss and riffle, the end screen's es-land pop and the XP's fly-in; no new animation system.
Lane: targeted (result screens, shared components). Locally: typecheck, the app's unit tests you touch, the specs for the tower's result and
the end screen; @perf only if the frame loop changes (it shouldn't: CSS). Key-sizes sheet of the three moments. Short decision note; area
pages (battle-tower.md, and the end screen's). Work on claude/fix-tower-menu-dice (PR #1349, not merged), new commits on top.
