# Scoresheets, part 2: the screens (Dec 17, 2026)

The approved mockups, built behind `TRACKERS.enabled` (off: admins). Calls made here:
- **The walrus always shows.** While the switch is off, players see his Forge greyed: "The forge isn't open yet."
- **Belgium is refused on the tap** with the server's line, as crate buys are.
- **A bought forge plays the sword's moment; a held forge's Use opens the picker.**
- **The server rolls the etching on confirm**; the anvil plays once it answers.
- **The picker shows each stored copy as a tile**, no admin copies; greyed ones say "Can't be forged" (Welcome items and the Cup's prize
  say why).
- **With nothing to pick** (a Transcendent over forged etchings, a single over a forged Transcendent), a confirm names what goes.
- **Profiles show the plate under worn items; trades show the mark and, in Check your trade, the plate.**
- **The end page** compares `GET /api/scoresheets` with its last read once the XP comes, as quests do.
- **The Handbook section shows once the switch is on**, as Trades does.
- **The walrus is only a room keeper** (`characters/walrus.ts`, like the seal): no baked town sheet.
