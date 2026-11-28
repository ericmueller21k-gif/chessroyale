# Every boss: a strike, a defeat collapse and a nervous loop (Eric, Nov 28). characters, Opus high. Boss lane. Split if over ~3 hours.

high: animation and character art Eric reviews.

Eric, Nov 28: "When the God King does a save, they have an animation for attacking ... some bosses are missing that, and it just does
the default slash still. So every boss needs to have an attack animation to strike. Every boss needs to have a defeat animation where
they kind of collapse [the end screen when you beat them; Ginger has one] ... [the cheetah] looks nervous when you're about to beat
him ... we should be adding that for every boss to be consistent ... persistent for a few turns, or keep it unless the position shifts."

Read CLAUDE.md, `.claude/agents/characters.md`, `.claude/LESSONS.md`, `notes/briefs/rules-common.md`, `docs/areas/bosses.md`, and
`packages/app/src/characters/boss-beats.ts` (`mood`: rattled at 3+ pawns down, back when it recovers: keep that rule; it is what Eric
asked for). Branch `claude/boss-moments` from origin/main.
1. **Audit first (push it as `.audit.md` within ~30 minutes, then go on):** one table, every boss on the roster Eric meets (BOSS_ROSTER
   ids gingerbread..stranger; skip the Hidden Boss's own system and the old raid bosses unless they show in play): for each, the
   `strike` beat (its own animation, or the default slash), the end screen's `defeat` (a collapse, or none), and `rattled` (a loop, or
   none). Known from the sprite list: Big Boy, Sawyer, Wrangler (pig), Chandy have no rattled/defeat; The Stranger isn't in
   CHARACTERS (check how he's drawn). Check the strike mapping in every kit.
2. **Build what's missing**, one boss a commit, in the boss's own style and frames (reuse his existing poses: a strike from his attack
   or capture, a collapse from his hurt; simple beats flashy). Nervous: his rattled loop under the same `mood` rule; for a boss whose
   art can't take a loop cheaply, his rattled line instead (say which).
3. The boss kit (`packages/chess/test/boss-kit.test.ts`, `e2e/boss-smoke.spec.ts`) and, if the kit can, a check that every roster
   boss has the three. `npm run frames:boss` / `npm run preview:characters` for stills: one sheet per boss built (strike, defeat,
   rattled), on an orphan `stills/boss-moments` branch.
Decision note (about five lines), the area page. Commit AND push `.pr-body.md` (at most 40 lines) and `.done` (`git add -f`), check
`git ls-remote`, stop. No PRs, no comments. Commits end ONLY with `Claude-Session:` and your link (no Co-Authored-By, no model names).
