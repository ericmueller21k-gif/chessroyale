# Brief: independent review of the Snowman as a champion (Dec 27)

Opus at high, read-only, a fresh pair of eyes. Branch `claude/champion-snowman` (its PR's text says what it does); the brief it was built from: `notes/briefs/snowman-champion.md`; Eric's words: `notes/briefs/eric-dec27-new-figures.md`. Read docs/areas/snowman-quest.md, docs/areas/shop.md (champions) and `docs/decisions/2026-12-27-snowman-champion.md`.

About 45 minutes. Look for what's really wrong, in this order:
1. **The prize.** One champion per account from the win, ever, in the same all-or-nothing op as the golden present, behind the same hold; nothing half given on a retry, two tabs, two server moments, a released or refused hold, an account that already won before this change (say what happens to it), one closed or erased. The color drawn on the server; a color he already owns. `no_trade` everywhere: trades, the forge, selling, gifts, the scoresheet. The admin button: admins only, once, never touches the real prize. `applyWithHim` in snowman-quest.ts above all.
2. **Stored data:** the new table's migration on a database that already has rows, the export, the erase, the clean-up.
3. **He's never sold and in no odds:** the capsule, the chest, the tutorials' crates, the shop's champion buy by a direct request, the odds shown and the Handbook. Who can see that he exists: the Champions tab, the Handbook, any list the server sends to a player without him.
4. **The seven others and the God King unchanged:** `ChampionOpen.tsx`, `champion-load.ts`, `champion-voices.ts`, `abominable-snowman.ts` (the dungeon's own match must look and play as before).
5. **What players see:** every new line read for American English, docs/rules/writing.md and truth; the stills in `stills/champion-snowman` (`stills/sizes/`) for anything cut, covered or moved.

Don't wait for CI, don't edit the branch, no fuzz runs. Report to the director (session_01JuCWRvS8s1R844zXALBNfq) by send_message: each finding with file:line, how it happens, how bad, and the fix you'd make; then MERGE, MERGE AFTER FIXES or DON'T MERGE. Anything someone could abuse goes only in that message, never in a file or on GitHub.
