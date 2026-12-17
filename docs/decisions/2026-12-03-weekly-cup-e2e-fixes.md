# The Weekly Cup's e2e fixes (Dec 3, 2026)

- **Where Events goes:** the computer's side menu, under Ladder (the approved design). A phone gets no top-bar button: home's Events card
  is its entry, and the top bar must hold one row at 320 px. The two specs that list the menu's items now list Events.
- **Home's row:** Eric's approved design ("scrunch boss and auto chess and put a reserved button to the far right") makes it three equal
  cards, so `home-layout.spec.ts`'s check moves from two half cards to three. It measures as strictly as before. The design notes that no
  check on this row guards a rule in `docs/rules/eric.md`.
- **A short window (700 px tall or less):** menu rows go from 42 px to 40 px, and the column's top and bottom padding from 24 px to 16 px,
  so eleven items fit at 1280 x 600 with 5 px to spare. The screen doesn't grow and nothing gets cut off.
