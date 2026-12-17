# Scoresheets, part 2: the screens (Dec 17, 2026)

The approved mockups, built behind `TRACKERS.enabled` (off: admins).

**Calls made here:**
- **The walrus always shows.** While the switch is off, his Forge button is greyed for players: "The forge isn't open yet."
- **Belgium is refused on the tap** with the server's line, as crate buys are (the app doesn't know the country).
- **A forge just bought plays the sword's moment; a held forge's Use goes straight to the picker.**
- **The server rolls the etching as you confirm**; the anvil plays once its answer is in.
- **The picker shows each stored copy as its own tile**, no admin copies. Greyed tiles say "Can't be forged", or why for Welcome items and
  the Cup's prize.
- **When nothing is left to pick** (a Transcendent over forged etchings, a single over a forged Transcendent), a confirm names what goes.
- **Profiles show the plate under each worn item; trades show the corner mark and each copy's plate in Check your trade.**
- **The end page** compares `GET /api/scoresheets` with the last read once the XP has come, as quests do, only when you wear an etching.
- **The players' Handbook section shows once the switch is on**, as Trades does.
- **The walrus is only a room's keeper** (`characters/walrus.ts`, beside the tower's seal), so no baked town sheet.
