# Scoresheets, part 2: the screens (Dec 17, 2026)

The approved mockups, built behind `TRACKERS.enabled` (off: admins).

**Calls made here:**
- **The walrus and his forge always show.** While the switch is off, his Forge button is greyed for players with "The forge isn't open yet."
- **Belgium is refused on the tap** with the server's line, as the crate shop's buys are: the app doesn't know the country.
- **A forge just bought plays the sword's moment; a held forge's Use goes straight to the picker.**
- **The server rolls the etching as you confirm**, and the anvil plays once its answer is in.
- **The picker shows each stored copy as its own tile** (no admin copies). Greyed tiles say "Can't be forged", except Welcome items and the
  Cup's prize, which say why.
- **On a Transcendent over forged etchings, or a single over a forged Transcendent, there's nothing to pick:** a confirm names what goes.
- **Profiles show the plate under each worn item; trades show the corner mark and, in Check your trade, each copy's plate.**
- **The end page** reads `GET /api/scoresheets` once the game's XP has come and compares it with the last read, as the quests do. It asks only when
  something you wear has an etching.
- **The players' Handbook section shows once the switch is on**, as Trades does.
- **The walrus is a room's second keeper only** (`characters/walrus.ts`, beside the tower's seal), so he has no baked town sheet.
