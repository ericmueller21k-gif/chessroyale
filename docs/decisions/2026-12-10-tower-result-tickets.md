# The tower's result: tickets in the XP's place (Eric, Dec 10)

Eric (Dec 10, mockup G): after "+110" flies into the XP bar, "XP EARNED" becomes "TICKETS EARNED", "+110" and "Win +50" go, the tickets
stack where "+110" was, and your total (a small ticket, "×0") shows where "Win +50" was; then the piles move and shrink into that ticket
with a bounce as each lands, the total counting up one at a time, and it stays. "Nothing on the page shifts, period."

What changed (`components/Ticket.tsx` `TicketsEarned`, `screens/TowerResult.tsx` `TowerTickets`, `tickets.css`):
- The tickets are drawn over the "XP EARNED" box (`EndRewards` `xpOver`), on its own rows, so no box moves at any step. The old row under
  the cards ("+30 You have N tickets.", the best-move line and "Next: floor 2 …") is gone, and a won floor has no line above its button.
- The quests are a cream card with a gold "QUESTS" ribbon on every end screen; the tower's button is the gold "◀ BACK TO THE TOWER" (its
  accessible name stays "Back to the Battle Tower", Nov 22). Pixel-type lines are centered on their letters (`pixel-type.ts`).

Calls made:
- **When:** the tickets still wait for the whole XP sequence (bar, coins, quests: Eric, Dec 7, "after the bar, never with it"), so
  "+110" rests in its slot as today until they come.
- **The best-move line goes** with the old row (the brief drops that row whole); the "+33" count beside the piles still includes them.
- **A party floor's total** is asked from the seal's card once (`towerApi.shop`), since the room pays it; with no answer it counts this
  floor's tickets from 0.
- **A won floor the server couldn't save** shows why in the XP's place, under the label, so nothing moves for it either.
- **A tick a ticket** (the quests' `questTick`) as each lands in your total; no new sound.

**Short phones (Dec 10, CI).** The quests card's ribbon made it 16 px taller on every end screen, and at 360 × 640 the last button
ended 9 px below the window. On a window 650 px tall or less the ribbon is 18 px and the rows 36 px with 2 px between them, so the card
gets about 12 px back and the rows stay clear of its frame. Taller screens are unchanged.
