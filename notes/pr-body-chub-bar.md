# Chub & Chirp's bar: the counts and his powers fit at every size

In a raid, or in a small window, Chub & Chirp's counts and powers ran left over his picture, his level and his health bar. On a 360 px phone the powers lay over his health bar.

**What players see**
- Computer: where one row doesn't fit, the counts ("Chub 64, You 64, Open 64") sit over the powers at 11 px. In the narrowest bars the icons go and the words stay. Where one row fits, as on Eric's laptop (1536 x 730), it stays one row.
- Phones under 390 px: the powers lose their icons. Under 360 px they show their words again, and his name is 12 px.
- Raid boards under 432 px: his bar is 61 px (it was 57), as Puddles' and Hollow's are.
- Raids 1100 to 1207 px wide, **every boss**: "Move 100" goes under the status, as #1626 does under 1100 px. It lay over the name.
- The powers' words are 11 px everywhere (they were 10), and nothing moves as the counts change.

No new text. Two CSS files, no logic. The Battle Tower (solo or party) has no Turf, so no counts, and the two-board match has no boss bar.

**Checks**
- New, in `e2e/hopper.spec.ts`: a solo raid at 320, 360 and 390 px, and at 900 x 600, 960 x 700, 1024 x 700, 1100 x 800 and 1207 x 800. With the longest words, nothing overlaps or is cut, no count or power is under 11 px, and nothing moves from "9" to "64". It fails without the fix on both projects.
- Changed or removed checks: none.
- Passed locally: typecheck, `hopper.test.ts`, the new check, the Turf test, `boss-bar.spec.ts` (every boss's bar), `match-challenges.spec.ts` and #1626's raid check.

**Stills:** branch `stills/chub-bar`, commit b33378783: before and after, and the key sizes for a two-player raid and Boss Battle.

Light lane. Merges after #1626, which it starts from. Decision: `docs/decisions/2026-12-22-chub-bar.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuTD5PdzfriSJSo8AU
