# Polish batch: statue quote cache, no old tags on the 3D town, Santa's reduced motion, the maze at 320 px, the locker's free boards while loading

## What changed
- **Town, statue quote (F4.3):** `Close3D` keeps its last quote layout (`{ i, fw, fh, lay }`), so a panel size where the biggest text doesn't fit isn't wrapped again every frame. `clear()` empties it. No look change.
- **Town, name tags (F6.9):** on the world engine's path, newcomers' tags aren't made for the old renderer's hidden canvas (`if (!eng) r.askTags(came)`); `pumpSoon()` and its service slice stay. The load's `askAhead` is left as is: it mixes the tags with pictures the 3D path uses. The engine's `forgetTags` now matches a tag by kind and name: before, a leaver who shared your name ("Player") kept their tag picture. `__townHere().pics` counts the engine's tags on the 3D path, so town-afk's "tag made, then let go" check reads the tags that are really made (the check is unchanged).
- **Santa's missing piece:** with reduced motion, his step back on a computer doesn't slide, and the thrown piece goes straight to its square with no spin or swell. (The mark that pulsed was removed on Dec 20.) `missingPiece` asks `landRefused` once, above the loop (same result).
- **Token maze (`/dungeon-tokens`):** below 604 px a card (the end card, the wall's, the golden present's) is as wide as the minimap's edge, so it covers the map whole. Under 360 px the bar's buttons and title are a little tighter (one line at 320×640), and the tray's gaps and heart a little smaller (the heart whole at 320). Key sizes: only the phone cards' width changes (360: 332 → 344 px; 390: 358 → 374; 430: 396 → 414). The bar and tray are unchanged at every key size (measured before and after).
- **Locker, free boards (#1569 nit 3):** while your account loads, the locker opens at once with its frame, tabs and the Boards tab's free three. The other tabs show the loading view until it comes. Once loaded, the same locker as before. Guests: unchanged.

## Player-visible
The maze's cards cover the minimap on phones; at 320 px the bar is one line and the heart shows whole. Santa's scene is calmer with reduced motion. The locker's free boards can be picked before the account answers. No new text.

## Checks (old → new)
- Added: `e2e/board-colors.spec.ts` "the locker's free boards show while the account is still loading, and pick at once". `e2e/town-afk.spec.ts:126` ("Ann's tag made in Bo's town", not a guard) keeps its text; what it reads changed: `__townHere().pics` counted only the old renderer's tag pictures → now those plus the engine's own tags for that person (the old count stays 0 for newcomers on the 3D path). Its "let go as she leaves" checks (pics 0) now cover the engine's tag too. No other check changed or removed; no guard test touched.

## Tests
Typecheck; `packages/chess/test/santa.test.ts` (13/13); the new board-colors check locally (phone). Key-size sheets on `stills/polish-dec21` (commit 4efb45c00): every key size plus 320×640, the end card and the maze at rest, and 320 before/after.

Lane: targeted (the Santa CSS is boss content; one small change, no boss kit run).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
