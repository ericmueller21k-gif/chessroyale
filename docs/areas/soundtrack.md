# The soundtrack

`/soundtrack` lists the game's songs as whole tracks: a cover, a name, a length, Play and a download each, one player at the top, and
"Download all" (a zip). It needs an account, Settings links to it beside the music switch, and it says nothing of songs a player hasn't met.

## How it works

- **The songs:** `packages/app/public/tracks/<id>.mp3` (128 kbps, tagged with title, artist, album, number and cover) and `<id>.jpg`, 71 MB
  in all. `packages/server/src/soundtrack-songs.json` lists them in album order with each one's length, bytes and CRC-32.
- **Accounts only** (Eric, Dec 14: guests cost the server nothing). A song's request goes through the same gates as every other, then needs an
  account (`packages/server/src/index.ts`, `soundtrackRoute`): without one it's 401, the same for every address, before any file is read. In
  the app a guest gets the sign-up prompt at home (`App.tsx`, `guestOut`), and Settings' row is greyed.
- **Rate limits** of its own (`CAPACITY.rateLimits.tracks`, `tracksPerIp`), so listening never uses up what a game's requests need.
- **Who gets what** (`packages/server/src/soundtrack.ts`): Cloudflare hands every `/tracks/` request to the Worker first (`wrangler.jsonc`,
  `run_worker_first`). A song with `"only": "admins"`, or whose id is in `BOSS_ADMIN_FIRST`, is an admin's alone; `"only": "dungeon"` opens
  with `HOLIDAY_DUNGEON.from`. For anyone else it isn't in `/tracks/list.json` or the zip, and its files answer 404.
  An admin with "See the game as a player" on gets a player's list, songs and zip (`playsAsAdmin`, by the device's cookie; `?as=player` too).
  Taking a boss out of `BOSS_ADMIN_FIRST` puts its song on everyone's page with no other change.
- **What that doesn't hide:** the game's own loops stay at `/music/` for anyone who knows a name, and this repo is public.
- **Seeking:** the Worker reads the Range header itself and answers 206 with that part (an iPhone plays nothing without it). No song is held
  whole in memory: lengths come from the list, and a file is sent as it's read (a part of up to 1 MB is gathered first).
- **"Network connection lost" in the logs** from `/tracks/` is a visitor who left in the middle of the zip (or of a long part), not a fault: Workers
  logs it for any body our code is still feeding. Whole songs never log it, and seeking rarely does (1 of 20 cuts).
- **The zip** is built as it's sent, each song stored as it is, from the lengths and CRCs in the list.
- **Never precached** by the service worker, and never kept by it (`vite.config.ts`, `sw-template.js`).
- **The page** (`packages/app/src/screens/Soundtrack.tsx`) has one `<audio>`. No music of the game's plays on the front door's pages.
  The song stops as the page goes (a match, the queue's stage, the town) and as a tutorial opens over it.

## Adding or changing a song

Put the finished song (`<id>.wav`) in a folder, add its line to `soundtrack-songs.json` (`id`, `name`, `n`, `only`), then
`npx tsx scripts/soundtrack.ts <folder> <id>`: it makes the MP3 and the cover from the game's art and fills in the numbers. Every
version committed stays in the repo's history, so commit a song once, when it's final. Never commit a WAV.

Tests: `packages/server/test/soundtrack.test.ts` (who gets what, Range, the zip, the files against the list), `e2e/soundtrack.spec.ts`.
