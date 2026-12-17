# The Forge's sword: three designs, and the moment without lightning (mockup only)

Dec 17, 2026. Eric (Dec 16 late): "we actually need a unique sword for this... it has like almost like a chess piece forge looking thing", with
a hand to hold it, never a piece's base; and no lightning ("It doesn't fit with the rest of it like I thought it would").
- Three pixel-art designs on a 32 × 96 grid (`packages/app/src/forge-swords.ts`): A, Rook's Guard; B, Knight's Hilt; C, Checkered Blade.
  The flow shows A unless the address has `?sword=knight|queen`. Each has a blade, a guard, a wrapped grip and a pommel; the chess look is in
  the guard, the pommel and the blade's marks.
- Call: A's pommel is a wheel with the king's cross engraved on its face, not a cross hanging below the grip, which read as an upside-down
  cross. Its cross is the metal's own dark shade: a red cross on gold read as a first-aid sign.
- The moment is the rank-up's light alone: the three strikes and their crack are gone; its timing is RankUp's.
- The quest is "Item Forger" (Play 5 games), first among the dailies, can't be rerolled (its button greyed in place); rewards +250 XP, a
  Forge and the Forge Crate, no coins. `QuestRow` is exported from QuestsOverlay.tsx so the mockup draws the real rows.
