# The soundtrack page: every song to play and download at /soundtrack

Eric, Dec 30: the full soundtrack "somewhere where I don't need to keep asking for it". He wants the songs in his own Spotify as local files.

**What a player sees.** `/soundtrack` lists the songs: cover, name, length, Play and a download each. One player at the top stays in view, with a
slider to seek; the next song follows on. "Download all (40 MB)" is a zip. Settings has a "Soundtrack" row under the music switch. It needs an
account: a guest gets the sign-up prompt, and the row greyed. A song stops as a match, the town or a tutorial starts.

**The songs.** 27 whole tracks (73 minutes): intro, loop, a fade at the end; the town's with both piano solos, the Hidden Boss's as two. 128 kbps MP3s
with title, artist, album, number and cover, one loudness. 71 MB in the repo, committed once.

**Songs players haven't met.** The Hidden Boss, the Stranger, `BOSS_ADMIN_FIRST` bosses, and Santa and the Holiday Dungeon until it opens: an
admin's alone. For anyone else they're not in the list or the zip, and their song and cover answer 404. "See the game as a player" hides them too.
**What that doesn't hide:** this repo is public, `/music/` serves the game's own loops by name, and an oddly written address of a hidden song (`/%74racks/…`)
redirects to the plain one, which tells someone who already guessed the name that a file is there (never the song).

**Please review:** `packages/server/src/index.ts` (`soundtrackRoute`: a song's request goes through the same gates as every other, with a rate limit of its
own; without an account, the same 401 for every address, before any file is read), `soundtrack.ts` (who gets a hidden song; songs are sent as they're
read, never held whole), `wrangler.jsonc` (`/tracks/*` reaches the Worker first).

**New words** (all six languages): Soundtrack; The soundtrack didn't load.; Play, Pause, Download {song}; Download all ({n} MB); Place in the song; Settings' Soundtrack ›.

**Changed checks (old → new):** none weakened. `languages.spec.ts` also measures `/soundtrack`; `playwright.config.ts` has an admin for the new spec.
New: `packages/server/test/soundtrack.test.ts` (8), `e2e/soundtrack.spec.ts` (6: two show a song stops under a tutorial, the town and a found 1 v 1).

**Run locally, all green:** all of `packages/app/test` and `packages/server/test`, the soundtrack spec, the Settings, guest, install and languages checks, typecheck.
At the eight sizes and 1536 x 730 nothing is cut or off screen; Settings' new row moves only what's under it, by its own height. **Not checked:** a real iPhone or WebKit (none here); nobody has listened.

Lane: full (it touches `wrangler.jsonc` and the Worker). Stills: branch `stills/soundtrack`. Decision note: `docs/decisions/2026-12-30-soundtrack.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtX2zoF2MLCEYdvu6E
