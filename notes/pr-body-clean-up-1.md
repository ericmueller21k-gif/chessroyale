Eric, Dec 31: "remove any code that's redundant … But I don't want us, removing lines that actually like have a purpose." Three sections of the ten, the big proven pieces only: about 3,580 lines and 4.4 MB out, 117 lines in. Nothing a player sees changes.

**What goes**
- **Files nothing names** (section 10): the root `public/engine/` (a second copy of the chess engine; the app's build copies its own from node_modules), `stills/boss-moments/`, `reports/screenshots/quick-chat/`, and three picture scripts that stop with an error today.
- **The boss tokens' shared drawing** (section 4): the coin, glint and painter stood word for word in 15 files; they're in `components/tokens/coin.ts` once.
- **Don Dough's second drawing** (section 3): `town/shops/zebra-rig.ts` was a copy of `characters/zebra-rig.ts`; `zebra-don.ts` is a few lines over the battle's figure. And the Hidden Boss's child's sitting and kneeling poses, which nothing plays since he stands.

**How each was proven** (by its helper, then read by a second helper or the director)
- 10: a clean install, the build and the whole unit suite without the files; the director searched for every name.
- 4: every frame of all 18 tokens (104) the same pixel for pixel, twice, by two helpers; the tokens' chunk is 12 KB smaller.
- 3: every animation that stays has the same pixels, timings and cues; the back room at 1366x768 has 0 pixels different on him; logs in the removed poses never fired in the town, the five tutorials, his room and his battle.
- Together: the typecheck of all packages and e2e. The unit suites and the whole e2e suite run here.

**Player-visible changes:** none.

**Changed checks (old → new):** none; no test is edited or removed.

Lane: whole suite (`full-e2e`), as it touches drawings used in many places. Decision: `docs/decisions/2026-12-31-clean-up-1.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
