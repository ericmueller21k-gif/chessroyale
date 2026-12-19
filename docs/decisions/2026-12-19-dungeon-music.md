# The Holiday Dungeon's walking music (Dec 19, 2026)

Eric, Dec 19, to the music helper: "It's good now, Santa and the dungeon music are both good send to director".

- The loop goes in as `dungeon-holiday-loop.mp3` (re-encoded to 128 kbps like every theme; same length, lined up at 0, at `pad` and at the loop's end) with its `themes.json` entry under the music helper's key, `dungeon-holiday`.
- The token maze plays it through `roomMusic`, the way a boss's room plays its theme: no new player code. It fades out as you leave or a minion's fight starts, and comes back from its top when you return.
- Santa's fight theme goes in with Santa (Duet's `claude/dungeon-santa-music`), not here.
