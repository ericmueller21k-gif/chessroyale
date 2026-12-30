# The soundtrack page: every song to play and download at /soundtrack

Eric, Dec 30: the full soundtrack "somewhere where I don't need to keep asking for it". He wants the songs in his own Spotify as local files.

**What a player sees.** `/soundtrack` lists the songs: cover, name, length, Play and a download each. One player at the top stays in view, with a
slider to seek; the next song follows on. "Download all (40 MB)" is a zip. No sign-in needed. No menu links to it yet.

**The songs.** 27 whole tracks (73 minutes): intro, loop, a fade at the end; the town's with both piano solos, the Hidden Boss's as two. 128 kbps MP3s
with title, artist, album, number and cover, one loudness. 71 MB in the repo, committed once.

**Songs players haven't met.** The Hidden Boss, the Stranger, `BOSS_ADMIN_FIRST` bosses, and Santa and the Holiday Dungeon until it opens: an
admin's alone. For anyone else they're not in the list or the zip, and their song and cover answer 404. "See the game as a player" hides them too.
**What that doesn't hide:** this repo is public, `/music/` serves the game's own loops by name, and an oddly written address of a hidden song (`/%74racks/…`)
redirects to the plain one, which tells someone who already guessed the name that a file is there (never the song).

**Please review:** `packages/server/src/soundtrack.ts` (who gets a hidden song), `index.ts` (`askedByAdmin`), `wrangler.jsonc` (`/tracks/*` reaches the
Worker first). Signed-out visitors use the Worker here, outside the guest gate (which covers `/api/`): Eric's Dec 14 rule kept guests off our
servers, and the brief asked for no sign-in.

**New words** (all six languages): Soundtrack; The soundtrack didn't load.; Play, Pause, Download {song}; Download all ({n} MB); Place in the song.

**Changed checks (old → new):** none weakened. `languages.spec.ts` also measures `/soundtrack`; `playwright.config.ts` has an admin for the new spec.
New: `packages/server/test/soundtrack.test.ts` (5), `e2e/soundtrack.spec.ts` (2).

**Run locally, all green:** both new files on phone and desktop, the languages guard on this page, typecheck of app, server and e2e. At the eight sizes
and 1536 x 730: nothing cut or off screen, and a resized computer window matches a fresh one. **Not checked:** a real iPhone or WebKit (none here); nobody has listened.

Lane: full (it touches `wrangler.jsonc` and the Worker). Stills: branch `stills/soundtrack`. Decision note: `docs/decisions/2026-12-30-soundtrack.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtX2zoF2MLCEYdvu6E
