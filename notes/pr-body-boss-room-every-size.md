# Every boss, every key size, with your pawn (Eric, Dec 5)

Brief G (`notes/briefs/boss-room-every-size.md`). Targeted lane (characters, drawing and layout); `end-screen.css` is a shared
foundation, so CI runs the whole suite.

Eric, Dec 5, on Chandy's result screen: *"he clearly could be moved over to the right a bit, which means we haven't actually audited
and gone and looked at every boss on every different screen size with a pawn."*

## The audit

`node scripts/stills-boss-room.mjs <dir>`: every boss (21) × every key size (8) on the battle screen (his bar or his side, the God King
and your pawn), a phone's corner cast (a power brought at once) and the result screen after a resign. It writes a sheet per screen and
lists every figure past the window. Before:

- **The result screen:** Chandy cut off at 360, 390 and 430 (his rifle 45 px past the left edge at 360, and the page scrolled sideways);
  Timber at 360 and 390 (his saw); Folio at 360 (a wing tip).
- **A phone's corner cast:** Timber at 390, 430 and 768 (his saw). Every boss without a hand-set corner box was squeezed into Boingo's
  72:94 box: Ginger, Jefferson, Big Boy, Sawyer, Birdie, the Stranger and Don Dough. This is the same squeeze as Chandy's in Eric's
  playtest.
- **The battle:** at a tablet held across (1024 × 768), Timber's saw was 9 px past the left edge, and so was one of Chandy's rest frames
  (the guard found that one).

Everything else was whole at every size.

## What changed (one rule each, from the drawings, no number per boss)

- **The result screen** (`ResultDuo.tsx`, `end-screen.css`): the row is the XP bar's width. His whole drawing (the figures this result
  shows: idle, plus his victory or defeat, props included) is centered in the left half and your pawn in the right half. Each moves only as
  far as keeping him whole and 16 px between them needs. Where that doesn't fit, the pair is drawn smaller together, your pawn at the same
  ratio to him as before. After a loss that's Chandy on every phone (1.74 to 2.12), the Stranger at 360 and 390, and Folio at 360. Everyone
  else stays at 2.25.
- **A phone's corner cast** (`PowerParts.tsx` `Cast`, `styles.css` `.pm-caster`): every boss is drawn in his own frame's shape. A boss
  without a hand-set corner is sized from his bar's size against Boingo's, with his feet where Boingo's stand. Any boss is nudged right
  only as far as his drawing needs to start inside the window's edge (only Timber moves). The hand-set corners and the throws tied to them
  (carrots, hoops, brush, darkness) don't move.
- **Beside the board from 900 to 1099 px** (`BossCharacter.tsx` `sideHead`): the window's room left of the board is worked out from
  each boss's drawing. This replaces Folio's hand-set 14 px.
- **Facing:** at the corner every boss faces the board, as before. Chandy alone stands on the far side facing the piece (`castFit`): the
  other bosses' throws start from the top-left corner. Decision: `docs/decisions/2026-12-05-boss-room-every-size.md`.

## Player-visible

- Chandy, Timber and Folio are whole on the result screen at every phone size. On the smaller phones Chandy (and at 360 the Stranger and
  Folio) is drawn a little smaller, with your pawn smaller to match.
- Seven bosses' phone casts are no longer squeezed, and they're drawn at their bar's size against the board. Timber's cast is whole.
- On a tablet held across, the board leaves room for Timber's and Chandy's whole drawing.

## Sheets (on `claude/director-notes`, `notes/assets/boss-room-every-size/`)

- `fixes-before-after.png`: the still for Eric, every fixed cell before and after.
- `before-*.jpg`, `after-*.jpg`: the battle, the cast and the result, every boss × every key size. The after sheets were taken before a
  final 1 px change to the result row's gap (16 → 17 px with rounding), which doesn't show at this size.

## Tests

- New guard, `e2e/boss-side.spec.ts`, "every key size (Eric, Dec 5): <boss> whole in the window in the battle and on the result screen,
  with the God King and your pawn". It runs for every boss: the phone project at 360 × 640, 390 × 844, 430 × 932, 768 × 1024 and
  1024 × 768; the computer project at 900 × 700, 1366 × 768 and 1920 × 1080. On main's code it fails for Timber and Chandy (1024 × 768).
- Run locally: the new guard for six bosses, both projects (12 passed); `boss-result.spec.ts` and `formats.spec.ts` (11 passed); `hopper`,
  `timber`, `smudgy`, `boss-character`, `chandy`, `tiger`, `zebra` specs (49 passed). App unit tests 3404 passed; typecheck clean.
- Watched frame by frame: Chandy's result attack at 390 (`frames-boss-result.mjs`). It stays inside the window (leftmost 16 px), and his
  blow never passes your pawn.
- **Checks changed or removed:** none. One check added (above). No guard of `docs/rules/eric.md` was edited.

## Left as found (not boss placement, for the queue)

- At 360 × 640 the God King's opening line covers your pawn in the dock until the line clears.
- On the result screen at 360 px the title runs under the gear button.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuPpvjpkJLcU3sM3cR
