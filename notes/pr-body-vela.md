# The Stargazer is named Vela, and her hair no longer sits behind her eye

Eric kept the look she has on main and chose her name, Vela, after the constellation of the Sails.

- **Her name:** "Vela" in the shop, the odds, the capsule's opening, the locker, the Handbook and the battle. Texts say "Vela" with no "the", as they do for Reina. The name stays in English letters in every language, as every champion's does.
- **Her hair:** the lock on our left is a pixel or two further from her eye, and a strand falls over that eye's outer corner. The other eye's lash goes under the hair beside it. Her head's height, dress, stance and poses are the same.
- **What stays:** the id `stargazer`, the file names and everything stored, so nobody's champion changes. None of her lines or the bosses' lines used the old name.

**Changed checks, old to new** (the name only)
- `e2e/boss-dock.spec.ts`, the champion's name in the battle: "Stargazer" to "Vela".
- `e2e/champion-capsule.spec.ts`, the last of the twelve names in the odds: "Stargazer" to "Vela".
- `packages/app/test/handbook.test.ts`, the end of the champions' list: "Octopus or Stargazer." to "Octopus or Vela."

**Looked at**
- All 169 different frames of her animations and all 26 color looks: no broken outline. Compared with main, no pixel outside her head changed in any of the 296 frames.
- The battle, the Champions tab, the capsule's opening and the finisher at all eight key sizes. Stills: branch `stills/stargazer-look`, `stills/vela-*.png`.

**Tested here:** typecheck and the unit tests of `app`, `server` and `core` (10,309 passed). One more failed because my temporary stills script was in `e2e/` during that run; its file passes with the script gone. The two changed e2e specs' tests for her and the capsule pass on phone and desktop. Boss lane: the quick review pass is still to do, and the CI result has not been read.

The branch's history holds three drafts of outfits Eric turned down. Nothing of them is in the diff.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsYvp71ncg1HMro2wD
