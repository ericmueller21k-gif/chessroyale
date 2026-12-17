# The walrus's Forge: mockup stills (Dec 16, round 2: Eric's forge animation)

Code: branch `claude/forge-mockup` (`packages/app/src/forge-mock.tsx`, `characters/sidekicks/walrus.ts`, the `forge` piece in
`town/shops/pawnshop-art.ts`). Calls made: `docs/decisions/2026-12-16-forge-mockup.md` there. Taken with `scripts/forge-mockup.mjs`.

**Videos (phone, real speed; no sound in the recordings):**
- `videos/forge-flow-transcendent.mp4`: the whole flow with a Transcendent sword. The walrus's card and Forge, then the dull sword struck by
  lightning and revealed as a shining Transcendent sword. Then the Pirate Hat, the sword coming down on it, and "Transcendent · Rook's Rampart".
- `videos/forge-flow-gold.mp4`: the same with a Gold sword onto the full Fire & Ice Crown, with "Pick one to replace", ending in
  "Gold · Rooks taken with a knight".
- `videos/forge-walrus-idle.mp4`: the walrus at his forge.

**Stills:** `sheets/` has each screen at a phone (390 × 844) and a computer (1366 × 768), light and dark. `key-sizes-forge-buy.png` (the
walrus's card) and `key-sizes-forge-pick.png` (the item pick) are at every key size. `phone/` and `computer/` hold each still alone.

| What | Stills |
|---|---|
| The walrus and his forge | `forge-room-*`, the idle video |
| His buy window: one buy, the odds (with "taken with" examples) | `forge-buy-*` |
| (1) The sword: lightning on the dull sword; Gold; Transcendent | `forge-sword-*`, `forge-sword-gold-*`, `forge-sword-transcendent-*` |
| (2) Pick the item (a Welcome ride greyed: "Welcome items can't be forged"); pick one to replace | `forge-pick-*`, `forge-replace-*` |
| (3) The sword comes down; the etching named | `forge-forging-*`, `forge-reveal-*` (Platinum · Queens taken with a pawn), `forge-reveal-gold-*`, `forge-reveal-grand-*` |
| The item card: 3/3; 4/3 | `forge-card-*`, `forge-card-four-*` |
| The end page's line and its popup | `forge-end-*`, `forge-end-open-*` |
| The 1 v 1's pop and a pawn's tap | `forge-duel-pop-*`, `forge-duel-tap-*` |
| The first quest (3/5), its rewards pop-up, the Starter Crate's reveal | `forge-first-quest-*`, `forge-first-done-*`, `forge-starter-crate-*` |

## Sword designs (Dec 17), folder `swords/`
- `sheet-rook.png`, `sheet-knight.png`, `sheet-queen.png`: designs A, B and C, each in dull, Silver, Gold, Platinum and Transcendent on the
  forge window's blue at the size the forge shows them, plus a big Gold close-up. C's pommel is now the king's crown upside down.
- `sheet-compare-gold.png`: the three Gold ones side by side.
- `moment-<design>-gold-phone.png`, `moment-<design>-transcendent-phone.png`: each design revealed in the forge moment (phone);
  `moment-queen-light-building-phone.png`: the light building on the dull sword (no lightning).
- `quest-item-forger-phone-light.png`: the Item Forger quest among the dailies (design C); `quest-item-forger-done-phone-light.png`: its
  finish; `forge-crate-reveal-phone-light.png`: the Forge Crate's reveal.
- `forge-buy-ready-{phone,computer}-light.png`, `forge-buy-greyed-{phone,computer}-light.png`: the buy window, Forge button at the bottom,
  and its greyed state (nothing forgeable) with the reason; the same size both ways.
- `videos/forge-flow-transcendent.mp4` is re-recorded (phone, real speed) with design C and no lightning.
