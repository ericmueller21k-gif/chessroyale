Four small fixes in one run.

**1. A new boss's song plays right after an update.** Eric fought Bramble in silence until a refresh. After a deploy the page is the new game while the last version's service worker still answers its files, and it gave its own song list, without Bramble. The list is now asked for by its contents' hash. Replayed in a real browser: missing before, there after.

**2. The Shopkeeper is clear of the town's chat on a computer.** The chat box covered him as you walked in (15 of 18 shops at 1536 x 730), so a click on him opened typing. The room is now drawn lower as you walk in, and it's back in its place by the counter. Where he stands beside the box, nothing moves. Phones and upright tablets are unchanged. All 18 shops measured at six windows.

**3. Ginger's Freeze test** (guards Eric's rules; his OK Dec 28): its fifth move leaves a sixth after which the freeze can come. No check changed.

**4. Preview pictures go 2 days after their work merges**, was 7 (his OK Dec 28): `branch-cleanup.yml`.

Also: `match-load.ts` no longer leaves the Hidden Boss's effects out of its pieces, and a line break in `e2e/areas.json`.

**Test checks**
- New: the real service worker with an old list kept (`sw-versions.test.ts`); four shops at five computer windows and a real click on him (`town-chat-box.spec.ts`).
- Changed, `town-chat-box.spec.ts`: "a shop's view on a computer or a tablet is never lowered" (1024x768, 900x700, 768x1024, 1366x768) → "isn't lowered where the Shopkeeper stands beside the box" (768x1024, 1536x730, 1886x959 in Babur's shop). It asserted the old behavior.
- `sw-versions.test.ts`'s pretend cache tells two queries of one path apart, as a browser does.

Decisions: `2026-12-28-song-list-by-hash.md`, `-shopkeeper-clear-computer.md`, `-stills-two-days.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
