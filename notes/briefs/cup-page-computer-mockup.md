# The Weekly Cup page on a computer: mockup (Dec 14)

Eric, Dec 13 (notes/ASKS.md): redo the Weekly Cup page for a computer. "No scroll, use the width"; a much bigger STARTS IN countdown;
the prizes drawn as piles of cash; the rules as a tall column on the right, up against the chat; the rest of the width the cup itself.
"I don't know how it looks" on the phone: check the phone too. Eric, Dec 14: "maybe the weekly cup rn". Agent `hub`, Opus, effort high.
**Mockup only: Eric approves before the build** (mockup first for anything new).

Build it for real on branch `claude/cup-page-computer` (the event's page: `packages/app/src/events/EventsUI.tsx`, `events.css`;
docs/areas/events.md "Where the code is") so the build reuses it. No server, protocol or settings change: same data, new layout.
- **Computer (every computer key size):** one screen, no page scroll. Left to right: the cup itself (the trophy art, the event's name,
  a much bigger STARTS IN countdown in seconds, sign-up, standings once it runs) taking the width; the prizes as piles of cash sized by
  place (draw them simply: CSS or one small SVG, reuse the coin art if it fits); the rules as a tall column on the right, against the chat.
  Every state keeps its size and place (before sign-up, signed up, running, done): greyed until it applies, nothing hidden or shifting.
- **Phone:** look at today's page in the 3 phone sizes first and send a before still. Change the phone only if something is clipped,
  overlapping or scrolls by accident, and say what in the README.
- Stills: the key-sizes sheet for each state (`node scripts/key-sizes.mjs <out.png> <path>` or `--scene`), plus one full computer still
  per state, dark and light. On orphan branch `stills/cup-page-computer` with a README of open questions (for example how big the piles
  get, whether the rules column scrolls on its own on a short window).
Read CLAUDE.md, notes/briefs/rules-common.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md, docs/areas/events.md and
hub.md first. Run `node scripts/impact.mjs` on the files you plan to change. Don't open a PR. Report in 5 lines with send_message to
"@parent". Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By.
