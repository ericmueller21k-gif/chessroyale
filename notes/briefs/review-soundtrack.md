# Review: the soundtrack page (short, about 30 minutes)

Branch `claude/soundtrack` at e7fb5840b, against origin/main. You read and try; you change nothing. First `notes/briefs/rules-common.md`, then `docs/areas/soundtrack.md`
on the branch and `notes/pr-body-soundtrack.md`. (Don't download the songs one by one into your notes: they're 71 MB, already on the branch.)

1. **Who gets in:** `packages/server/src/index.ts` (`hasAccount`, `askedByAdmin`) and `soundtrack.ts`: guests, no cookie, an old or made-up cookie, a banned account, a device the site gate stops, the database down;
   odd addresses (`//tracks/`, `%2e%2e`, capitals, a trailing slash, `/tracks/x/../stranger.mp3`), other methods. A song a player hasn't met must never play, be named or counted for them.
2. **`run_worker_first` now has `/tracks/*`:** nothing else that was a plain file goes through the Worker; the service worker (`sw-template.js`) never keeps a song, and a Range answer isn't cached wrongly.
3. **Range and the zip** under real `wrangler dev`: a whole song, parts, the last bytes, past the end; the zip opens with `unzip -t` for a player and for an admin, its size as promised; a download broken off halfway leaves nothing
   running; two at once. Is a file read whole into memory for each part a problem for the Worker's 128 MB when many ask at once?
4. **The page** on a phone and a computer: play, seek, next song by itself, a failed song, no connection, Back, leaving the page, a search started from it, keyboard and screen reader names, light and dark.
5. **Costs:** what one listener and one whole download cost us on Cloudflare (requests, CPU), from their own docs.

Weaknesses someone could use: to the director only, by message (the repo is public).
**Report** by message to the director AND the author (session_01JuCWRtX2zoF2MLCEYdvu6E): blockers first, then small ones, then what held. Don't wait on CI.
