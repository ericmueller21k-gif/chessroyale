# The Forge's sword: three designs, and the moment without lightning (mockup only)

Dec 17, 2026. Eric (Dec 16 late): "we actually need a unique sword for this... it has like almost like a chess piece forge looking thing", with
a hand to hold it, never a piece's base; and no lightning ("It doesn't fit with the rest of it like I thought it would").
- Three pixel-art designs on a 32 × 96 grid (`packages/app/src/forge-swords.ts`): A, Rook's Guard; B, Knight's Hilt; C, Checkered Blade.
  The flow shows C, Eric's favorite ("This is a great design"), unless the address has `?sword=rook|knight`. Each has a blade, a guard, a wrapped grip and a pommel; the chess look is in
  the guard, the pommel and the blade's marks.
- Call: A's pommel is a wheel with the king's cross engraved on its face, not a cross hanging below the grip, which read as an upside-down
  cross. Its cross is the metal's own dark shade: a red cross on gold read as a first-aid sign.
- C's pommel (Eric, Dec 17): the king piece's crown upside down, its cross pointing down at the hilt's very end, in place of the queen's
  coronet ("make it an upside down king piece instead"). Kept to 12 pixels wide so it reads as a pommel, not a base.
- The buy window (Eric, Dec 17): his line, then which items can be forged (italic, smaller, lighter), the odds, and the Forge button at
  the very bottom. With nothing forgeable (mockup: `?forgeable=0`) or too few coins, the button stays in place, greyed, with the reason
  under it; otherwise that line shows your coins, so the window keeps its size.
- The moment is the rank-up's light alone: the three strikes and their crack are gone; its timing is RankUp's.
- The quest is "Item Forger" (Play 5 games), first among the dailies, can't be rerolled (its button greyed in place); rewards +250 XP, a
  Forge and the Forge Crate, no coins. `QuestRow` is exported from QuestsOverlay.tsx so the mockup draws the real rows.
