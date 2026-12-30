# The soundtrack: every song in one place (/soundtrack), and a set ready for Spotify

Read `notes/briefs/rules-common.md` first. Eric, Dec 30: "Have a helper build the full game soundtrack somewhere where I don't need to
keep asking for it, an artifact never works, it always bugs how can I download the tracks to Spotify or put them on the website under
/soundtrack or both". Answer: both. Outcome branch `claude/soundtrack`.

## Step 1. The songs as whole tracks (report to me as soon as you have it)
- The game's pieces are in `packages/app/public/music/` (`themes.json`, `README.md`); the scripts that make them are
  `scripts/reel/music/song_*.py` on `claude/trailer-v2`, with later ones elsewhere (`claude/stranger-own`, `design/trailer-music`…).
  Find where each song's own newest script is; the game's file is the truth for how it must sound.
- One track per song: its intro, its loop once or twice (about 2 to 4 minutes in all) and a real ending or a clean fade. No click at a join,
  no silence at the front, one loudness across the set. The town's track carries its two solos. The Hidden Boss's pieces become one or two
  whole tracks. Prefer rendering from the script; where a render doesn't match the game's file, build from the game's file and say so.
- Lossless masters: 16-bit 44.1 kHz WAV (or FLAC). Listening copies: MP3 at 256 kbps with title, artist HunChess, album, track number, cover.
- **Whose music it is, song by song, in a table** (`notes/soundtrack-rights.md` on the notes branch): is every tune original; does any quote
  an existing one (look hard at Santa, the Holiday Dungeon, Ginger, Hollow) and is that one public domain; are there any recorded samples or
  voices (the Stranger's singing, `claude/stranger-voice-raw`) and what license do they carry. Read scripts and decision notes; don't
  guess. A song you can't clear stays off the Spotify set and you tell me why.

## Step 2. The page `/soundtrack`
- A plain list: cover, song name, length, a play button, a download button; one player at a time; "Download all" (a zip). Works on an
  iPhone: a real `<a download>` link to a real file from our own site, range requests working so it can be scrubbed. It plays through one
  `<audio>` element, and the game's own music is quiet meanwhile.
- **Never give away what a player hasn't met** (Eric, message 103): the Hidden Boss, the Stranger and any boss still in
  `BOSS_ADMIN_FIRST` show to admins only. Everyone else sees the list without them and no hint that anything is missing. Say in your report
  how well that holds, given the files' addresses.
- No sign-in needed for the page itself. No link to it from the menus yet: propose one place, don't build it.
- The page says nothing about how the music was made.
- Where the files live: work out the total first. The repo must not grow by hundreds of MB. Compare (a) MP3s in `public/`, (b) the page
  joining the game's own intro and loop files with a fade, so only downloads need new files, (c) a store outside the repo. Pick the least
  code that sounds right and tell me the size **before** committing any audio. Lossless masters never go in the repo's history.
  Create nothing in Cloudflare: tell me what you'd need.
- Never precached by the service worker. New words through `t()` with five translations; song names stay English. Eight key sizes, light and
  dark, the layout watch's own check at every size, `e2e/areas.json`, one short spec, `docs/areas/`, a decision note.
- Targeted lane. PR body at `notes/pr-body-soundtrack.md`; stills on `stills/soundtrack`: phone and whole computer page.

## Step 3. Ready for Spotify
- A folder with the cleared WAVs, a 3000 x 3000 cover (JPG) and a text sheet: album name, track order, titles, lengths, instrumental or
  not, original or public-domain tune. The cover is drawn from the game's own art in code (your pawn, the bosses anyone can meet);
  two versions for Eric to pick from. Nothing from outside, no generated pictures.
- Boss names as players see them. Never the Hidden Boss's inner name; no spoiler in a title.
- Tell me the folder's size: I'll decide how it reaches Eric. Don't sign up anywhere and don't upload anything to a music service.
