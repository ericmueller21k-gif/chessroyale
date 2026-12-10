# The God King's menu as Eric drew it, "Items", and the refilling Dice Block on his preview (Dec 9, 2026)

**Eric:** "icon on left, name on right, center center bold, description under, then stacked like this for all 3 items and way smaller";
"Items" instead of Your items; "give me infinite dice blocks in my inventory to test with, if I use one it just refreshes in my item menu
during the game". Mockup: director-notes `notes/assets/tower-menu-dec9/menu-mockup.png`.

- **The layout** (styles.css `.gk-command`): 150 px wide at its own size (176 before), each row the icon (16 px) and the bold name (8 px)
  centered as one, the note (6 px) centered under; his commands the same without an icon. A computer's bigger steps (`--gkm`) scale it.
  The menu's gold line and head moved from dice.css to styles.css beside the menu.
- **The switch** (`?unlimited=1`, remembered on the device; `?unlimited=0` off): only where the server has TEST_SWITCHES on (the preview,
  local, e2e), never an admin's on production, unlike the other switches. Our calls: the Dice Block only; solo only; once a roll lands Roll
  is live again and the next roll replaces it (its hold ends early); each roll is drawn afresh (DiceRoll's `n`); the device doesn't report
  its use, so the server keeps it for the next floor. No server or ledger change. Carrying none (a new guest; it unlocks after floor 5),
  the device adds one to the floor's carried items from floor 1 (App.tsx `withTestDice`, last in the list so a reload deals it in the same
  place): Roll is in his menu from the first move, and nothing is written anywhere (the director's ask, Dec 9).
