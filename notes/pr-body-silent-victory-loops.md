Bosses: a victory's sounds play once; the Hidden Boss's loss row fits a small phone

**What changed for players**
- Fourteen bosses (Boingo, Ginger, Jefferson, Hollow, Alfil, Chub & Chirp, Smudgy, Moo, Gardener, Tiger, Timber, Dash, Don Dough, Birdie) played their victory sounds, and a haptic, on every cycle for as long as they were shown winning. Now each victory plays once with its sounds, then the same frames loop silently. The pixels and sizes are unchanged.
- The Hidden Boss's loss page on a 360 × 640 phone: his row was 228 px tall and pushed Home off the screen. It's now 115 px and Home is on screen. Every other key size is unchanged (sheet: branch claude/silent-victory-loops-stills).

**How**
- sprite.ts `cuedOnce` / `silentLoop`; each kit has `loops.victory: "victoryLoop"`, plus Moo's and Armored Birdie's `p_victoryLoop`.
- end-screen.css: the Hidden Boss's result box floor (172 px at 1.25) scales with his scale `--rd-k` (`--bc-box`).
- scene-views.tsx: the boss end-page scenes take `&boss=<id>` (test switches only).

**Changed checks (old → new)**
- New: boss-character.test.ts "winning, his victory's cues play once, and the loop after it is silent", for every kit (powered and staged too). It fails on main for the 14.
- New: boss-character.test.ts "his victory loop starts at its first frame as the one-shot ends" (every kit with a victory loop; fails on all 16 without the fix). The loop after a one-shot now starts at frame 0 (BossCharacter.tsx `showing`), so there's no jump when the victory hands off; Sawyer and Wrangler too.
- New: e2e/boss-result.spec.ts "the Hidden Boss's loss on a 360 × 640 phone": row < 130 px, Home inside the screen.
- test/bar-fit.ts NOT_REST: ["victory"] → ["victory", "victoryLoop"] (no barScale changes).
- moo-wired.test.ts powered loops: victory "p_victory" → "p_victoryLoop". moo.test.ts, smudgy.test.ts loop lists: "victory" → "victoryLoop". tiger.ts TIGER_ANIMS (tiger.test.ts's key order): adds "victoryLoop".

**Tests:** typecheck; app unit 3739/3739; boss kit 56/56; boss-smoke (phone) 20/20; the new boss-result check.
**Lane:** boss lane (boss animation and sound), plus a small CSS/layout fix.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
