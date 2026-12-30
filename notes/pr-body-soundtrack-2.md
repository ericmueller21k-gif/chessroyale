**What changed:** when a listener leaves in the middle of a song, the server hardly ever logs "Uncaught Error: Network connection lost" now. Workers
logs it by itself for any response our own code is still feeding, whatever we catch, so where possible our code finishes before the first byte
is sent. Nothing a player sees changes.

- A part up to the song's end (what a browser asks for when a player seeks) is read up to where it starts, then Workers pipes the rest itself.
- A part of up to 1 MB is gathered, then sent in one piece.
- Nothing is written into the response by hand anymore, the zip's headers included.

| Connections cut, 20 of each | Errors before | Errors after |
|---|---|---|
| Whole song | 0 | 0 |
| Part up to the song's end | 8 to 12 | 1 |
| Part of 1 MB | 7 | 0 |
| Part of 3.9 MB that ends before the song does | 10 to 11 | 10 |
| Zip | 6 to 7 | 7 |

**What's left:** the zip and long parts that end early. Our code has to run while they're sent, so Workers can still log it. Measured on the local
server (`wrangler dev`), not in production.

**Tests:** `packages/server/test/soundtrack.test.ts` (8, two parts and a listener who leaves a seek added), `security-headers.test.ts`,
`e2e/soundtrack.spec.ts` (9 passed, phone and desktop), typecheck. Compared with the files byte for byte: nine parts, a whole song and a cover;
the zip passes `unzip -t`. No check of an existing rule changed. Lane: light, targeted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtX2zoF2MLCEYdvu6E
