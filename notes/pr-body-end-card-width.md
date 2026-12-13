## The Last Stand card is the end screen's box width

Eric, Dec 13, on a boss Victory screen on a computer: the God King's Last Stand card should be the same width as the other boxes on the
end screen ("just like that's our normal rule").

### What changed
- `.ls-card` (`packages/app/src/styles.css`) now takes `min(var(--es-col, 340px), 100%)`, the width the XP bar, the coins box, the QUESTS
  box and the XP plate already use, with `box-sizing: border-box` so its border sits inside it. `--es-col` is the shared variable, so no
  new one was added: all four boxes already read it.
- `docs/rules/eric.md`, "Every screen": the end screen's boxes are all the same width, guarded by the Last Stand test.
- `docs/decisions/2026-12-13-end-card-width.md`: the decision note.
- A new sizes scene, `boss-win-stand` (`packages/app/src/scenes.ts`, `bossWinStand` in `scene-views.tsx`): a boss win with a Last Stand
  card, since no end scene had one.

### What players see
On a phone, a computer, and every size between: the Last Stand card is the same width as the XP bar, the coins and the QUESTS box, no
longer wider (440 px on a computer and a larger phone).

### Checks changed (old → new)
- `e2e/formats.spec.ts`, "the God King's Last Stand (solo raid, ?laststand=1)": the skip was phone-only (plus RESULT_SHOTS); now the
  phone and the computer both run it. Added one check: the `.ls-card` box's left and right edges are the XP card's
  (`[data-testid="es-plate"]`), within 1 px. No other check was changed or removed.
- Ran locally: the test passes on phone and desktop with the fix; it fails on the old CSS (`left edge … (1 px)`). Typecheck passes; the
  `packages/app/test/scenes.test.ts` unit test passes (5 of 5).
- Guard rule: `docs/rules/eric.md` ("The end screen's boxes are all the same width"). No guard test was edited to fit this change.

### Cost note
The computer project now runs the whole Last Stand test (about 45 s locally, roughly the phone's run). Drop the `desktop` line from its
skip if CI time matters more.

### Sizes sheet
`notes/sheets/end-card-width.png` on `claude/director-notes` (made with `node scripts/key-sizes.mjs <out> --scene boss-win-stand`): all
nine key sizes. The card matches the coins and QUESTS box width in each cell.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
