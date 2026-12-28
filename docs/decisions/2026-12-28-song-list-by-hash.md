# A new boss's song plays right after an update (Dec 28, 2026)

Eric fought Bramble on the live site and heard no music; a refresh fixed it. "If that happens again, then we're going to have to look into it."

**The cause.** After a deploy, the first page you open is already the new game, but the last version's service worker still answers its files
until the new one has taken over. The song list (`music/themes.json`) has one name in every version, so the old worker gave the list it had
kept, without Bramble. The page reads the list once, so the battle stayed silent until a reload. Any new boss's song would have done the same.

**The fix.** The game asks for the list by its contents' hash (`themes.json?v=…`, `THEMES_URL` in `music.ts`). A list the old version kept is under
another address, so the old worker fetches the new one. When the list hasn't changed, it still comes from the device.

**Left alone:** a song replaced under the same file name can play its old version once, right after an update.

Test: `packages/app/test/sw-versions.test.ts`, the real worker with an old list kept.
