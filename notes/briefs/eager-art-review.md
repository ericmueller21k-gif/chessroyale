# Review: PR #1369, art painted on first use (boss lane's one quick review pass)

Effort high. Opus. Read-only: about 30 minutes, no fuzz marathons, no fix rounds. You push nothing to claude/eager-art.

PR #1369 (branch claude/eager-art) moves 52 art modules (characters/, effects/, sidekicks/) from painting at import to painting on first
use (lazyParts, partsOnUse/onUse in sprite.ts, lazyAnim, lazyTable), adds packages/app/test/lazy-art-paint.test.ts (V8 coverage count
per module), makes BossCharacter's warm-up and prewarmBoss also paint each animation's parts in 4 ms slices (artSteps/paintAnim), and
drops match-load's FIGURES list. The author hashed every export and frame against main (2,270 animations, 0 changed). The director
merged main in (c11b13e5; BossCharacter.tsx conflict with #1367's bossSounds/powerEffects).

Look for what that hash check can't see: an animation or part first painted mid-play (a stall where the warm-up misses it: a raid's
boss, a random pick, the God King, sidekicks, effects only some powers use, the rank set, portraits, the town); a lazy value read before
it's made (undefined, a blank frame, a wrong size); something painted twice or kept per call; module cycles that the old import order
hid; the lazy-art test's threshold being too loose or easy to dodge. Check the merge resolution in BossCharacter.tsx.

Write findings (file:line, what breaks, how sure) to `notes/review-eager-art.md` on claude/director-notes, then report to the director,
session_01JuCWRsjucXVmvWfxQAC7Dn, by send_message. Read notes/briefs/rules-common.md (branch claude/director-notes) first. American English.
