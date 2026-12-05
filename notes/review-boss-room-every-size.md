# Review: #1262, every boss, every key size (branch claude/boss-room-every-size, head bd7597a0)

Reviewer: a fresh helper (Opus, high), read-only, Dec 5. Read: CLAUDE.md, docs/rules/eric.md, .claude/LESSONS.md, the brief, the PR body,
the diff against origin/main, and every sheet in notes/assets/boss-room-every-size/. I measured the phone corner cast on a local build
(wrangler, `?power=`) for Babur, Chub & Chirp, Hollow, Sawyer and Big Boy at 360, 390, 430 and 768, and computed every boss's
`castLeft` from its frames (tsx).

**Verdict: merge-ready.** No blockers. Two Minors are worth fixing in this PR (each about three lines). The rest can wait for the queue.
CI at review time: `check` (unit, chess) green and 13 of 15 e2e shards green, with shards 5 and 10 still running.

## What holds

- **The result row's fit rule** (`end-screen.css:847-879`, `ResultDuo.tsx:59-65`) is sound. With k = (100cqw − g) / ((l + r) + 68 × 1.8 / kmax),
  his drawing, the 17 px and your pawn's art box add up to exactly the row. `--rd-cb` keeps his drawing's left edge at 0 or more.
  `--rd-cp` keeps your pawn's right edge inside the row. Your pawn scales at 1.8 / 2.25 of him, so the pair keeps its ratio, which is
  Eric's Dec 4 rule. On the sheets, only Chandy (phones), the Stranger (360, 390) and Folio (360) shrink, and every cell is whole with
  nothing overlapping. Chandy at 360 now has his rifle in and room on both sides, which is what Eric asked for. His attack (`.rd-attack`)
  scales with the same `--rd-k`.
- **cqw inside custom properties.** `--rd-k` carries `100cqw` as unresolved tokens into `--bc-scale` and `--pk`, which resolve wherever
  they're used. No element between `.rd-room` and the sprite or pawn is a query container, so every use resolves against `.rd-room`. This
  is correct today (see Nit 1).
- **Cast** (`PowerParts.tsx:283-296`). The hand-tied throws still land. Babur (hoops) and Chub & Chirp (carrots) get a 0 px margin at
  360, 390, 430 and 768, because the phone board sits 14 to 37 px in from the window's edge. Hollow is nudged 0.8 px at 390 and 2.5 px at
  430 (Minor 2). Big Boy's and Sawyer's hand-set aspect ratios (78/92, 83/73) equal their frames, so nothing is squeezed. Chandy's
  `pm-fit` resets the margin.
- **sideHead** (`BossCharacter.tsx:667-680`). It measures the sprite's rest box relative to his own box, so the result doesn't move when
  the board resizes from `--bs-head` (no loop). `--bs-head` is written on `.arena`, and `.screen.game` inherits it where `--bs-reach`
  reads it. It runs only at 900 to 1099 px (`COMPUTER_LAYOUT` and not `SIDES`), on mount and on resize.
- **The new guard** (`e2e/boss-side.spec.ts:299-383`) is real. It checks every boss in BOSS_KITS at all eight key sizes, split across the
  two projects. It checks the drawn boxes of his rest frames from `renderFrame`, which keeps the ground shadow, so it is slightly stricter
  than what's drawn. It checks the God King and your pawn, and that nothing scrolls sideways. Per the PR, it fails on main for Timber and
  Chandy at 1024 × 768. On the result screen it projects idle, defeat and victory together, while the row only reserves room for the two
  that loss shows, so it is stricter than the layout there too.
- **Nothing hidden or shifting.** No container changes size or place on a tap, and the row's size depends only on the window.

## Minor

1. **Sawyer's saw cut moves 4 to 10 px for no reason.** This contradicts "only Timber moves". `styles.css:18720` `.pm-cut .pm-caster`
   still sets `left: -6%; top: -12%; width: 32%` directly. The new nudge (`styles.css:17195`) reads `--pm-left` and `--pm-width`, which
   for Sawyer are still the auto values (−9.4%, 35.9%). The nudge is therefore worked out for a box he isn't drawn in. Measured margin:
   0 at 360, **7.7 px at 390, 10.0 px at 430 and 4.5 px at 768**. On main his drawing already started about 3 px inside the window there.
   He stays whole, but his corner shifts, and the sheet doesn't show it as a change.
   *Fix:* make it like every `pm-by-*` rule: `.pm-cut .pm-caster { --pm-width: 32%; --pm-left: -6%; --pm-top: -12%; }`. Drop its
   `aspect-ratio`, since the vars give 83/73. Optionally do the same to `.pm-block .pm-caster` (Big Boy, 78/92, which is already equal).
2. **Hollow's darkness can leave 2.5 px from his chest.** The PR says the hand-tied throws "leave from boxes that didn't move", but
   Hollow's box does move. `.pm-hollow` gets the nudge (0.8 px at 390, 2.5 px at 430: his `darkCast` starts 16% into his frame), while
   `hollowCastFrom` (`Hollow.tsx:32-37`) still uses the fixed `HOLLOW_CASTER` box. It's hard to see, but it's the exact kind of drift
   the brief asked to rule out.
   *Fix (either):* `.pm-caster.pm-hollow { margin-left: 0 }`, which keeps main's 2.5 px past the edge at 430. Or shift `fromPt` by the
   same nudge. The first is simpler. The second also keeps him whole, per Eric's Nov 4 rule, so I'd take the second if it's cheap. Either
   way, correct the PR body and the decision's "only Timber's moves".
3. **An existing check now measures nothing.** In `e2e/boss-result.spec.ts:161-162`, "360 × 740: the row in its column" compares
   `.results-duo` with its `parentElement`, which is now the new `.rd-room` wrapper. The row is `width: 100%` of that wrapper, so `past`
   is always 0. The PR body says no check changed, but this one became a no-op. It isn't an eric.md guard, and `sideways` still catches
   real overflow.
   *Fix:* compare with `.closest(".es-rewards")` (or `.rd-room`'s parent), and list it under "checks changed".
4. **Corner-cast sizes still mix two scales (for the queue, not this PR).** The seven auto bosses are now at their bar's size against
   the board. The hand-set corners stay at their old widths, which differ from that size: Hollow −25% (30% vs 40.2%), Smudgy −22%,
   Folio −21%, Puddles −19%, Wrangler −16%, Timber −10%, Babur −9%, Moo +18%. Alfil and Chub & Chirp match. That's the Dec 4 "one scale
   per screen" idea, applied to the cast. Their throws are tied to those boxes, so changing them is a per-boss follow-up. It belongs with
   notes/briefs/boss-stage-center.md.

## Nits

1. `--rd-k`, `--rd-pk` and `--bc-scale` carry unresolved `cqw`. If anyone later adds `container-type` to `.boss-char`, `.you-pawn` or
   anything between them and `.rd-room`, the scale silently changes inside that container. A one-line warning in the end-screen.css comment
   would prevent it. Registering the properties with `@property` (`<number>`) would make it impossible.
2. `fitSides` clears `--bs-head` only below 1100 px. In the `SIDES` branch (`BossCharacter.tsx:701` is in the other branch), resizing
   from 1024 to 1366 leaves the old value on `.arena`. Today it's harmless, because `.arena .screen.game … { --bs-reach: 0 }` overrides it
   from 1100 px. Removing it there too costs one line. `if (!sx) return;` (line 676) also leaves a stale value: use
   `removeProperty` as on line 672.
3. "The row is the XP bar's width" (end-screen.css comment, the decision, the PR body) isn't exact. `.rd-room` is `min(100%, 420px)`,
   while the XP track is `min(--es-col, 100%)`: 340 px on a phone, and 520 px on the zoomed computer stack (`styles.css:444`). Say
   "at most 420 px", or tie it to `--es-col`.
4. Coverage: the guard and the sheets use a resign only, so a win's layout (his defeat, where Chandy's fall reaches furthest right) is
   never drawn in a test. The math guarantees it fits. One `?` switch for a win in the sheet script would let Eric see it. The guard also
   doesn't check the phone corner cast, which is this PR's largest visual change. That's fine for now (a moment is mid-motion), but worth
   one cell in a later sheet.
5. The cast sheet has no Wrangler or Hollow row, because `CAST` has no entry for `pig` or `hollow`. Their corner casts (Wrangler's warning,
   which plays `taunt`: by `castLeft` he is nudged about 24 px at 390, which brings him whole onto the screen; Hollow's `lightsout`) are
   the only hand-set corners not on the sheet. Add `pig: "showdown"` (the warning) and `hollow: "lightsout"`.

## Checks changed

None edited. One added (the key-size guard). One existing check, boss-result.spec's "row in its column", now measures nothing through
the new wrapper (Minor 3). No guard of docs/rules/eric.md was touched.
