# E2E checks read the game's lines, not copies (Dec 13)

- **What:** e2e checks on boss, God King, Hollow, Sawyer, Zebra and Chess Town shop lines now import the game's own lists
  (`characters/*-lines.ts`, `godKing.ts`, `boss-select.ts`, `power-tips.ts`) and build their regexes with `anyOf` and `inText`
  in `e2e/helpers.ts`. A new line no longer breaks a check (#1399's new lines broke six specs).
- **Kept strict:** an exact check stays exact (`anyOf`); a "contains" check stays a contains (`inText`). Where a check expects one
  pair or one line, it reads that entry by index (e.g. `STRANGER_FLOOR_LINES[0]`).
- **Call:** Sawyer's split check also takes the power tip's line ("Measure once, cut twice!") from `TIPS`, since the game shows it in
  a first battle.
- **Left as copies:** the lists in `components/Hollow.tsx`, `Boingo.tsx` and `Grex.tsx`. e2e can't import a component (`Stranger.tsx`
  imports a `.webp`). Moving those three data lists into `.ts` modules is the fix; not done here.
- **Guard tests untouched:** `formats.spec.ts` (the Last Stand test, eric.md's end-card width guard) and `hollow.spec.ts` (its taunt and
  bulb checks, eric.md guards) still spell their lines. Changing them needs Eric's OK.
