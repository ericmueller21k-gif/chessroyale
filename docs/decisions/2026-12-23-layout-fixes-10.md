# Four layout fixes from the audit (Dec 23, 2026)

- **Doors (79):** in most bosses' houses your pawn arrived hidden behind the door. Now every room's door is see-through while you're
  under it, as at Jefferson's, by one rule (`goesThru`, `town/shops/room.ts`): a new house has it without a setting. The rest of a
  room's furniture keeps its own list.
- **Tower names (80):** smaller text before a bigger box (Eric), 11 px at the least. Boingo's name on a small phone doesn't fit even
  there, so only his "60 moves left" takes two rows.
- **1 v 1's end page (81):** "Item scoresheets" sits on a cream box in both themes, so its ink is dark in both.
- **1 v 1's rank emblem (82):** it keeps its 48 px and sharp pixels, and beside a small pawn it moves inward, off the crown.
